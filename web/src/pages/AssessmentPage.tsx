import { useCallback, useEffect, useRef, useState } from "react";
import translations from "../i18n/translations.json";
import type { Lang } from "../components/Navbar";

type NextPayload = {
  kind: "item" | "open_answer";
  theta: number;
  roleId: string;
  followupReason?: string | null;
  item?: {
    item_id: string;
    skill_id: string;
    type: string;
    prompt: string;
    difficulty: number;
    max_level: number;
    source: string;
  };
  prompt?: {
    prompt_id: string;
    skill_id: string;
    prompt_text: string;
    source: string;
  };
};

type AnswerResult = {
  idempotentReplay: boolean;
  skillId: string | null;
  newTheta: number;
  awardedLevel: number;
  maxLevelCap?: number;
  correct: boolean | null;
  scorerMode: string;
  cached?: boolean;
  criterionMet?: string;
  missingForNext?: string;
  reasoning: string;
  evidenceQuotes: string[];
  aiAdvisoryFlag: boolean;
  advisoryReason?: string | null;
  followupPromptId?: string | null;
  source?: string;
};

type IssuedCred = {
  id: string;
  verifyUrl: string;
  evidenceDigest: string;
  dataOrigin: string;
  jws: string;
};

type QueuedSubmission = {
  clientResponseId: string;
  learnerId: string;
  itemId: string | null;
  promptId: string | null;
  answerText: string;
  lang: Lang;
  signals: { dwellMs: number; tabBlurCount: number; pasteCount: number };
  queuedAt: string;
};

const QUEUE_KEY = "sp_offline_queue";

const ROLES = [
  { id: "J01", label: "J01 · Junior Software Developer" },
  { id: "J02", label: "J02 · Web Developer (trainee)" },
  { id: "J03", label: "J03 · Data Analyst (junior)" },
  { id: "J04", label: "J04 · QA Tester" },
  { id: "J05", label: "J05 · IT Support Executive" },
  { id: "J06", label: "J06 · Tech Support Associate" },
  { id: "J07", label: "J07 · Business Analyst (trainee)" },
  { id: "J08", label: "J08 · Backend Trainee" },
];

// Demo answers drawn directly from data/answers/sample_answers.csv (A001, A008, A007)
const SAMPLE_ANSWERS: Record<"en" | "kn" | "hi", string> = {
  en: "Think of the index at the back of a textbook. Without it you read every page to find a topic. With it you jump straight to the page. A database index is the same: a sorted shortcut so searches over lakhs of orders are quick. The cost is a bit more space and slower writes, so we index only what we search often, like customer phone.",
  kn: "ಇಂಡೆಕ್ಸ್ ಎಂದರೆ ಪುಸ್ತಕದ ಹಿಂದಿನ ಪಟ್ಟಿ ಇದ್ದಂತೆ. ಅದರಿಂದ ನಮಗೆ ಬೇಕಾದ ಪುಟ ನೇರವಾಗಿ ಸಿಗುತ್ತದೆ. ಡೇಟಾಬೇಸ್‌ನಲ್ಲಿ ಹುಡುಕಾಟ ವೇಗವಾಗುತ್ತದೆ, ಆದರೆ ಸ್ವಲ್ಪ ಹೆಚ್ಚು ಜಾಗ ಬೇಕಾಗುತ್ತದೆ.",
  hi: "इंडेक्स किताब के पीछे की सूची जैसा होता है। उससे हमें सीधे सही पन्ना मिल जाता है, पूरी किताब नहीं पढ़नी पड़ती। डेटाबेस में भी यही होता है, ढूँढना तेज़ हो जाता है, पर थोड़ी जगह ज़्यादा लगती है।",
};

const SPEECH_LOCALE: Record<Lang, string> = {
  en: "en-IN",
  kn: "kn-IN",
  hi: "hi-IN",
};

type BrowserSpeechRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => BrowserSpeechRecognition;
  webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
};

function readQueue(): QueuedSubmission[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQueue(q: QueuedSubmission[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
  } catch {
    // ignore storage quota errors
  }
}

export function AssessmentPage({
  learnerId,
  setLearnerId,
  roleId,
  setRoleId,
  lang,
  onLangChange,
  onIssued,
}: {
  learnerId: string;
  setLearnerId: (v: string) => void;
  roleId: string;
  setRoleId: (v: string) => void;
  lang: Lang;
  onLangChange: (l: Lang) => void;
  onIssued: (cred: IssuedCred) => void;
}) {
  const t = translations[lang];
  const [step, setStep] = useState<NextPayload | null>(null);
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Offline-resilient queue state
  const [queue, setQueue] = useState<QueuedSubmission[]>(() => readQueue());
  const [syncing, setSyncing] = useState(false);

  // Voice input state
  const [listening, setListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  const SpeechCtor =
    typeof window !== "undefined"
      ? (window as SpeechWindow).SpeechRecognition ?? (window as SpeechWindow).webkitSpeechRecognition
      : undefined;
  const speechSupported = Boolean(SpeechCtor);

  const startTimeRef = useRef<number>(Date.now());
  const blurCountRef = useRef<number>(0);
  const pasteCountRef = useRef<number>(0);

  useEffect(() => {
    const onBlur = () => {
      blurCountRef.current += 1;
    };
    window.addEventListener("blur", onBlur);
    return () => window.removeEventListener("blur", onBlur);
  }, []);

  const syncQueue = useCallback(async () => {
    const current = readQueue();
    if (current.length === 0) return;
    setSyncing(true);
    const remaining: QueuedSubmission[] = [];
    let lastResult: AnswerResult | null = null;
    for (const item of current) {
      try {
        const res = await fetch("/api/assess/answer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientResponseId: item.clientResponseId,
            learnerId: item.learnerId,
            itemId: item.itemId,
            promptId: item.promptId,
            answerText: item.answerText,
            lang: item.lang,
            signals: item.signals,
          }),
        });
        if (!res.ok) {
          remaining.push(item);
          continue;
        }
        lastResult = (await res.json()) as AnswerResult;
      } catch {
        remaining.push(item);
      }
    }
    writeQueue(remaining);
    setQueue(remaining);
    if (lastResult && remaining.length === 0) {
      setResult(lastResult);
    }
    setSyncing(false);
  }, []);

  useEffect(() => {
    const onOnline = () => {
      void syncQueue();
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [syncQueue]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  function resetSignals() {
    startTimeRef.current = Date.now();
    blurCountRef.current = 0;
    pasteCountRef.current = 0;
  }

  function toggleVoice() {
    if (!SpeechCtor) return;
    setSpeechError(null);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    try {
      const rec = new SpeechCtor();
      rec.lang = SPEECH_LOCALE[lang];
      rec.continuous = true;
      rec.interimResults = true;
      const baseText = answer ? `${answer.trim()} ` : "";
      rec.onresult = (ev) => {
        let transcript = "";
        for (let i = 0; i < ev.results.length; i++) {
          transcript += ev.results[i][0]?.transcript ?? "";
        }
        setAnswer(baseText + transcript.trim());
      };
      rec.onerror = (ev) => {
        setSpeechError(ev.error ? `Mic error: ${ev.error}` : "Voice recognition error.");
        setListening(false);
      };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setSpeechError("Could not start microphone.");
      setListening(false);
    }
  }

  async function loadNext(forceOpenPromptId?: string) {
    setLoading(true);
    setError(null);
    setResult(null);
    setAnswer("");
    setSpeechError(null);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
    }
    try {
      const res = await fetch("/api/assess/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          learnerId,
          roleId,
          preferredLang: lang,
          ...(forceOpenPromptId ? { forceOpenPromptId } : {}),
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setStep((await res.json()) as NextPayload);
      resetSignals();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load next item");
    } finally {
      setLoading(false);
    }
  }

  async function submitAnswer() {
    if (!step) return;
    setLoading(true);
    setError(null);
    const clientResponseId =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`;
    const payload: QueuedSubmission = {
      clientResponseId,
      learnerId,
      itemId: step.kind === "item" ? step.item?.item_id ?? null : null,
      promptId: step.kind === "open_answer" ? step.prompt?.prompt_id ?? null : null,
      answerText: answer,
      lang,
      signals: {
        dwellMs: Date.now() - startTimeRef.current,
        tabBlurCount: blurCountRef.current,
        pasteCount: pasteCountRef.current,
      },
      queuedAt: new Date().toISOString(),
    };

    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        throw new TypeError("Offline");
      }
      const res = await fetch("/api/assess/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientResponseId: payload.clientResponseId,
          learnerId: payload.learnerId,
          itemId: payload.itemId,
          promptId: payload.promptId,
          answerText: payload.answerText,
          lang: payload.lang,
          signals: payload.signals,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setResult((await res.json()) as AnswerResult);
    } catch (e) {
      // Queue idempotently on offline / network TypeError
      if ((typeof navigator !== "undefined" && !navigator.onLine) || e instanceof TypeError) {
        const nextQueue = [...readQueue(), payload];
        writeQueue(nextQueue);
        setQueue(nextQueue);
      } else {
        setError(e instanceof Error ? e.message : "Submit failed");
      }
    } finally {
      setLoading(false);
    }
  }

  async function issueCredential() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/credentials/issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ learnerId, roleId }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const cred = (await res.json()) as IssuedCred;
      onIssued(cred);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Issue failed");
    } finally {
      setLoading(false);
    }
  }

  function loadSample(sampleLang: Lang) {
    onLangChange(sampleLang);
    setAnswer(SAMPLE_ANSWERS[sampleLang]);
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      {queue.length > 0 && (
        <div
          style={{
            ...card,
            borderColor: "#d97706",
            background: "#fffbeb",
            color: "#92400e",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            fontSize: 12,
          }}
        >
          <span>
            Offline — {queue.length} answer{queue.length === 1 ? "" : "s"} queued locally. Will auto-sync when online.
          </span>
          <button
            type="button"
            onClick={() => void syncQueue()}
            disabled={syncing}
            style={{
              padding: "4px 10px",
              borderRadius: 6,
              border: "1px solid #d97706",
              background: "#fff",
              color: "#92400e",
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {syncing ? "Syncing…" : "Sync Now"}
          </button>
        </div>
      )}

      <div style={card}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <label htmlFor="learner-id-input" style={{ fontSize: 12, fontWeight: 600 }}>
            Learner:{" "}
            <input
              id="learner-id-input"
              name="learnerId"
              value={learnerId}
              onChange={(e) => setLearnerId(e.target.value.trim() || "L001")}
              style={{ width: 68, padding: "5px 7px", border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 13 }}
            />
          </label>
          <select
            id="target-role-select"
            name="roleId"
            aria-label="Target role"
            value={roleId}
            onChange={(e) => setRoleId(e.target.value)}
            style={{ width: "100%", boxSizing: "border-box", padding: "7px 8px", border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 13, background: "#fff" }}
          >
            {ROLES.map((r) => (
              <option key={r.id} value={r.id}>{r.label}</option>
            ))}
          </select>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
          <button onClick={() => loadNext()} disabled={loading} style={btnPrimary}>
            {step ? t.next_item : t.start_assessment}
          </button>
          <button onClick={() => loadNext("P1")} disabled={loading} style={btnAccent}>
            {t.try_open}
          </button>
          <button onClick={issueCredential} disabled={loading} style={btnSecondary}>
            {t.issue_credential}
          </button>
        </div>

        {step && (
          <div style={{ marginTop: 8, fontSize: 11, color: "#475569" }}>
            Adaptive θ: <strong>{step.theta.toFixed(2)}</strong> · Recall items cap at Level 2; open explanations unlock Level 3–4.
          </div>
        )}
      </div>

      {error && <div style={{ ...card, borderColor: "#dc2626", color: "#991b1b", fontSize: 13 }}>Error: {error}</div>}

      {step && (
        <div style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
            <span style={{ fontWeight: 600, fontSize: 13 }}>
              {step.kind === "item"
                ? `${step.item?.item_id} · ${step.item?.skill_id} (${step.item?.type}, b=${step.item?.difficulty})`
                : `${step.prompt?.prompt_id} · Open Explanation (${step.prompt?.skill_id})`}
            </span>
            <span style={badge}>
              source: {step.kind === "item" ? step.item?.source : step.prompt?.source}
            </span>
          </div>

          <pre
            style={{
              whiteSpace: "pre-wrap",
              background: "#f8fafc",
              padding: 10,
              borderRadius: 6,
              border: "1px solid #e2e8f0",
              fontFamily: step.kind === "item" && step.item?.type === "predict_output" ? "ui-monospace, monospace" : "inherit",
              fontSize: 14,
              margin: "0 0 10px 0",
              overflowX: "auto",
            }}
          >
            {step.kind === "item" ? step.item?.prompt : step.prompt?.prompt_text}
          </pre>

          {step.kind === "open_answer" && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8, alignItems: "center" }}>
              <button type="button" onClick={() => loadSample("en")} style={samplePill}>{t.load_sample_en}</button>
              <button type="button" onClick={() => loadSample("kn")} style={samplePill}>{t.load_sample_kn}</button>
              <button type="button" onClick={() => loadSample("hi")} style={samplePill}>{t.load_sample_hi}</button>
              <button
                type="button"
                onClick={toggleVoice}
                disabled={!speechSupported}
                title={
                  speechSupported
                    ? `Voice input (${SPEECH_LOCALE[lang]})`
                    : "SpeechRecognition is not supported in this browser (try Chrome or Edge)."
                }
                style={{
                  ...samplePill,
                  borderColor: listening ? "#dc2626" : "#0f766e",
                  background: listening ? "#fef2f2" : "#f0fdfa",
                  color: listening ? "#991b1b" : "#0f766e",
                  fontWeight: 600,
                  opacity: speechSupported ? 1 : 0.55,
                  cursor: speechSupported ? "pointer" : "not-allowed",
                }}
              >
                {listening ? `Stop Mic (${SPEECH_LOCALE[lang]})` : "Speak Answer (Mic)"}
              </button>
            </div>
          )}

          {speechError && (
            <div style={{ fontSize: 11, color: "#991b1b", marginBottom: 6 }}>{speechError}</div>
          )}

          <textarea
            id="assessment-answer-input"
            name="answerText"
            aria-label="Assessment answer"
            rows={step.kind === "open_answer" ? 4 : 2}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            onPaste={() => { pasteCountRef.current += 1; }}
            placeholder={
              step.kind === "open_answer"
                ? "Explain in your own words (English / ಕನ್ನಡ / हिन्दी)…"
                : "Type your answer…"
            }
            style={{ width: "100%", boxSizing: "border-box", padding: 8, borderRadius: 6, border: "1px solid #cbd5e1", fontSize: 14 }}
          />
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 6, marginTop: 8 }}>
            <small style={{ color: "#64748b" }}>
              Signals: blurs={blurCountRef.current}, pastes={pasteCountRef.current} (advisory only)
            </small>
            <button onClick={submitAnswer} disabled={loading || !answer.trim()} style={btnPrimary}>
              {loading ? t.scoring : t.submit_answer}
            </button>
          </div>
        </div>
      )}

      {result && (
        <div style={{ ...card, borderColor: "#0f766e", borderLeft: "4px solid #0f766e", background: "#f0fdfa" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 8 }}>
            <strong style={{ fontSize: 15, color: "#0f172a", background: "#ccfbf1", padding: "3px 10px", borderRadius: 6 }}>
              {t.levels[String(result.awardedLevel) as "0" | "1" | "2" | "3" | "4"]}
            </strong>
            <span style={badge}>
              scorer: {result.scorerMode === "llm" ? "Live LLM" : result.scorerMode === "fallback" ? "Deterministic" : "Exact"}
              {result.cached ? " (cached)" : ""}
            </span>
            {result.maxLevelCap === 2 && <span style={badge}>capped at L2 (recall)</span>}
            {result.idempotentReplay && <span style={badge}>idempotent replay</span>}
          </div>
          <p style={{ margin: "4px 0", fontSize: 13.5, color: "#1e293b", lineHeight: 1.45 }}>{result.reasoning}</p>
          {result.evidenceQuotes?.length > 0 && (
            <div style={{ fontSize: 13, color: "#0f172a", marginTop: 10, paddingLeft: 10, borderLeft: "3px solid #14b8a6" }}>
              <strong>Evidence quotes:</strong>
              <ul style={{ margin: "4px 0 0 18px", padding: 0, fontWeight: 500, lineHeight: 1.5 }}>
                {result.evidenceQuotes.map((q, i) => (
                  <li key={i}>“{q}”</li>
                ))}
              </ul>
            </div>
          )}
          {result.aiAdvisoryFlag && (
            <div style={{ marginTop: 8, padding: 8, borderRadius: 6, background: "#fef3c7", fontSize: 12, color: "#92400e" }}>
              Advisory: {result.advisoryReason} (Never lowers your score.)
            </div>
          )}
        </div>
      )}
    </section>
  );
}

const card: React.CSSProperties = {
  border: "1px solid #e2e8f0",
  borderRadius: 8,
  padding: 12,
  background: "#fff",
};
const btnPrimary: React.CSSProperties = {
  padding: "6px 12px",
  borderRadius: 6,
  border: "none",
  background: "#0f172a",
  color: "#fff",
  fontSize: 12,
  fontWeight: 600,
  cursor: "pointer",
};
const btnAccent: React.CSSProperties = {
  padding: "6px 10px",
  borderRadius: 6,
  border: "1px solid #0f766e",
  background: "#f0fdfa",
  color: "#0f766e",
  fontSize: 12,
  fontWeight: 600,
  cursor: "pointer",
};
const btnSecondary: React.CSSProperties = {
  padding: "6px 10px",
  borderRadius: 6,
  border: "1px solid #cbd5e1",
  background: "#fff",
  color: "#0f172a",
  fontSize: 12,
  cursor: "pointer",
};
const samplePill: React.CSSProperties = {
  padding: "3px 8px",
  borderRadius: 999,
  border: "1px solid #cbd5e1",
  background: "#f8fafc",
  color: "#334155",
  fontSize: 11,
  cursor: "pointer",
};
const badge: React.CSSProperties = {
  fontSize: 11,
  padding: "2px 6px",
  borderRadius: 999,
  border: "1px solid #cbd5e1",
  background: "#f8fafc",
  color: "#334155",
};
