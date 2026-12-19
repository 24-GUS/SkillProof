import { useEffect, useRef, useState } from "react";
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

  function resetSignals() {
    startTimeRef.current = Date.now();
    blurCountRef.current = 0;
    pasteCountRef.current = 0;
  }

  async function loadNext(forceOpenPromptId?: string) {
    setLoading(true);
    setError(null);
    setResult(null);
    setAnswer("");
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
    try {
      const res = await fetch("/api/assess/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientResponseId,
          learnerId,
          itemId: step.kind === "item" ? step.item?.item_id : null,
          promptId: step.kind === "open_answer" ? step.prompt?.prompt_id : null,
          answerText: answer,
          lang,
          signals: {
            dwellMs: Date.now() - startTimeRef.current,
            tabBlurCount: blurCountRef.current,
            pasteCount: pasteCountRef.current,
          },
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setResult((await res.json()) as AnswerResult);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Submit failed");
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
      <div style={card}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <label style={{ fontSize: 12 }}>
            Learner:{" "}
            <input
              value={learnerId}
              onChange={(e) => setLearnerId(e.target.value.trim() || "L001")}
              style={{ width: 64, padding: "4px 6px", border: "1px solid #cbd5e1", borderRadius: 4 }}
            />
          </label>
          <select
            value={roleId}
            onChange={(e) => setRoleId(e.target.value)}
            style={{ flex: 1, minWidth: 160, padding: "5px 6px", border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 12 }}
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
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
              <button type="button" onClick={() => loadSample("en")} style={samplePill}>{t.load_sample_en}</button>
              <button type="button" onClick={() => loadSample("kn")} style={samplePill}>{t.load_sample_kn}</button>
              <button type="button" onClick={() => loadSample("hi")} style={samplePill}>{t.load_sample_hi}</button>
            </div>
          )}

          <textarea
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
        <div style={{ ...card, borderColor: "#0f766e", background: "#f0fdfa" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", marginBottom: 6 }}>
            <strong style={{ fontSize: 14 }}>
              {t.levels[String(result.awardedLevel) as "0" | "1" | "2" | "3" | "4"]}
            </strong>
            <span style={badge}>
              scorer: {result.scorerMode === "llm" ? "Live LLM" : result.scorerMode === "fallback" ? "Deterministic" : "Exact"}
              {result.cached ? " (cached)" : ""}
            </span>
            {result.maxLevelCap === 2 && <span style={badge}>capped at L2 (recall)</span>}
            {result.idempotentReplay && <span style={badge}>idempotent replay</span>}
          </div>
          <p style={{ margin: "4px 0", fontSize: 13 }}>{result.reasoning}</p>
          {result.evidenceQuotes?.length > 0 && (
            <div style={{ fontSize: 12, color: "#0f172a", marginTop: 6 }}>
              <strong>Evidence quotes:</strong>
              <ul style={{ margin: "4px 0 0 18px", padding: 0 }}>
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
