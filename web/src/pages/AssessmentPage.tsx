import { useEffect, useRef, useState } from "react";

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

const LEVEL_LABEL: Record<number, string> = {
  0: "0 · None",
  1: "1 · Beginner",
  2: "2 · Working",
  3: "3 · Strong",
  4: "4 · Advanced",
};

export function AssessmentPage({
  learnerId,
  setLearnerId,
  roleId,
  setRoleId,
  lang,
  onIssued,
}: {
  learnerId: string;
  setLearnerId: (v: string) => void;
  roleId: string;
  setRoleId: (v: string) => void;
  lang: "en" | "kn" | "hi";
  onIssued: (cred: IssuedCred) => void;
}) {
  const [step, setStep] = useState<NextPayload | null>(null);
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<IssuedCred | null>(null);

  // Advisory anti-cheat signals (never lowers score)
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

  async function loadNext() {
    setLoading(true);
    setError(null);
    setResult(null);
    setAnswer("");
    try {
      const res = await fetch("/api/assess/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ learnerId, roleId, preferredLang: lang }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as NextPayload;
      setStep(data);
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
      setIssued(cred);
      onIssued(cred);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Issue failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <div style={card}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <label style={{ fontSize: 12 }}>
            Learner (Demo):{" "}
            <input
              value={learnerId}
              onChange={(e) => setLearnerId(e.target.value.trim() || "L001")}
              style={{ width: 72, padding: "4px 6px", border: "1px solid #cbd5e1", borderRadius: 4 }}
            />
          </label>
          <select
            value={roleId}
            onChange={(e) => setRoleId(e.target.value)}
            style={{ flex: 1, minWidth: 180, padding: "4px 6px", border: "1px solid #cbd5e1", borderRadius: 4 }}
          >
            {ROLES.map((r) => (
              <option key={r.id} value={r.id}>{r.label}</option>
            ))}
          </select>
          <button onClick={loadNext} disabled={loading} style={btnPrimary}>
            {step ? "Next Item" : "Start Assessment"}
          </button>
          <button onClick={issueCredential} disabled={loading} style={btnSecondary}>
            Issue Credential
          </button>
        </div>
        {step && (
          <div style={{ marginTop: 8, fontSize: 12, color: "#475569" }}>
            Adaptive ability θ: <strong>{step.theta.toFixed(2)}</strong> · Recall items cap at Level 2; open answers unlock Level 3–4.
          </div>
        )}
      </div>

      {error && <div style={{ ...card, borderColor: "#dc2626", color: "#991b1b" }}>Error: {error}</div>}

      {step && (
        <div style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
            <span style={{ fontWeight: 600, fontSize: 13 }}>
              {step.kind === "item"
                ? `${step.item?.item_id} · ${step.item?.skill_id} (${step.item?.type}, b=${step.item?.difficulty})`
                : `${step.prompt?.prompt_id} · Open Answer (${step.prompt?.skill_id})`}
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
            }}
          >
            {step.kind === "item" ? step.item?.prompt : step.prompt?.prompt_text}
          </pre>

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
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
            <small style={{ color: "#64748b" }}>
              Signals: blurs={blurCountRef.current}, pastes={pasteCountRef.current} (advisory only)
            </small>
            <button onClick={submitAnswer} disabled={loading || !answer.trim()} style={btnPrimary}>
              {loading ? "Scoring…" : "Submit Answer"}
            </button>
          </div>
        </div>
      )}

      {result && (
        <div style={{ ...card, borderColor: "#0f766e", background: "#f0fdfa" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", marginBottom: 6 }}>
            <strong>{LEVEL_LABEL[result.awardedLevel] ?? `Level ${result.awardedLevel}`}</strong>
            <span style={badge}>scorer: {result.scorerMode}{result.cached ? " (cached)" : ""}</span>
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

      {issued && (
        <div style={{ ...card, borderColor: "#1d4ed8", background: "#eff6ff", fontSize: 12 }}>
          <strong>Signed Ed25519 JWS Issued:</strong> <code>{issued.id}</code>{" "}
          <span style={badge}>{issued.dataOrigin === "demo_synthetic" ? "Demo data" : "Live session"}</span>
          <div style={{ marginTop: 4, wordBreak: "break-all", color: "#334155" }}>
            Digest: <code>{issued.evidenceDigest}</code>
          </div>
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
  fontSize: 13,
  cursor: "pointer",
};
const btnSecondary: React.CSSProperties = {
  padding: "6px 12px",
  borderRadius: 6,
  border: "1px solid #cbd5e1",
  background: "#fff",
  color: "#0f172a",
  fontSize: 13,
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
