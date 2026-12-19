import { useEffect, useState } from "react";
import { AssessmentPage } from "./pages/AssessmentPage";
import { RoadmapPage } from "./pages/RoadmapPage";

type Tab = "assess" | "roadmap" | "fairness";
type Lang = "en" | "kn" | "hi";

type FairnessReport = {
  runId: string;
  disclaimer: string;
  nProbes: number;
  scorerMode: string;
  maxDelta: number;
  passed: boolean;
  sets: { probeSet: string; promptId: string; delta: number; rows: { label: string; score: number }[] }[];
  coverage?: {
    learnersByLanguage: Record<string, number>;
    resourcesByLanguage: Record<string, number>;
    kitSkillsWithItems: number;
    kitSkillsWithoutItems: number;
  };
};

export default function App() {
  const [tab, setTab] = useState<Tab>("assess");
  const [lang, setLang] = useState<Lang>("en");
  const [learnerId, setLearnerId] = useState("L001");
  const [roleId, setRoleId] = useState("J01");
  const [status, setStatus] = useState("checking API…");
  const [lastCred, setLastCred] = useState<{ id: string; evidenceDigest: string } | null>(null);
  const [fairness, setFairness] = useState<FairnessReport | null>(null);
  const [runningFairness, setRunningFairness] = useState(false);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setStatus(`API ok · ${d.skills} skills · ${d.items} items · llm=${d.llmConfigured}`))
      .catch(() => setStatus("API not reachable"));
  }, []);

  async function runAudit() {
    setRunningFairness(true);
    try {
      const res = await fetch("/api/fairness/run", { method: "POST" });
      setFairness((await res.json()) as FairnessReport);
    } finally {
      setRunningFairness(false);
    }
  }

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", maxWidth: 680, margin: "0 auto", padding: "12px", background: "#f1f5f9", minHeight: "100vh" }}>
      <header style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8, alignItems: "center", marginBottom: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 20 }}>SkillProof</h1>
          <small style={{ color: "#475569" }}>{status}</small>
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          {(["en", "kn", "hi"] as Lang[]).map((code) => (
            <button
              key={code}
              onClick={() => setLang(code)}
              style={{
                padding: "4px 8px",
                fontSize: 12,
                borderRadius: 6,
                border: lang === code ? "1px solid #0f172a" : "1px solid #cbd5e1",
                background: lang === code ? "#0f172a" : "#fff",
                color: lang === code ? "#fff" : "#334155",
                cursor: "pointer",
              }}
            >
              {code === "en" ? "EN" : code === "kn" ? "ಕನ್ನಡ" : "हिन्दी"}
            </button>
          ))}
        </div>
      </header>

      <nav style={{ display: "flex", gap: 6, marginBottom: 12 }}>
        {(["assess", "roadmap", "fairness"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              padding: "6px 12px",
              fontSize: 13,
              borderRadius: 6,
              border: "none",
              background: tab === t ? "#0f172a" : "#e2e8f0",
              color: tab === t ? "#fff" : "#0f172a",
              cursor: "pointer",
              textTransform: "capitalize",
            }}
          >
            {t}
          </button>
        ))}
      </nav>

      {tab === "assess" && (
        <AssessmentPage
          learnerId={learnerId}
          setLearnerId={setLearnerId}
          roleId={roleId}
          setRoleId={setRoleId}
          lang={lang}
          onIssued={(c) => setLastCred({ id: c.id, evidenceDigest: c.evidenceDigest })}
        />
      )}

      {tab === "roadmap" && <RoadmapPage learnerId={learnerId} roleId={roleId} lang={lang} />}

      {tab === "fairness" && (
        <section style={{ border: "1px solid #e2e8f0", borderRadius: 8, padding: 12, background: "#fff", display: "grid", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <strong>Live Probe Fairness Audit</strong>
            <button onClick={runAudit} disabled={runningFairness} style={{ padding: "6px 12px", borderRadius: 6, border: "none", background: "#0f172a", color: "#fff", fontSize: 12, cursor: "pointer" }}>
              {runningFairness ? "Running…" : "Run Audit (n=20)"}
            </button>
          </div>
          {fairness && (
            <>
              <div style={{ fontSize: 12, color: "#475569" }}>{fairness.disclaimer}</div>
              <div style={{ fontSize: 13 }}>
                Result: <strong>{fairness.passed ? "PASS" : "CHECK"}</strong> · maxDelta=<strong>{fairness.maxDelta}</strong> · mode=<code>{fairness.scorerMode}</code> · n={fairness.nProbes}
              </div>
              <div style={{ display: "grid", gap: 6 }}>
                {fairness.sets.map((s) => (
                  <div key={s.probeSet} style={{ border: "1px solid #e2e8f0", borderRadius: 6, padding: 8, fontSize: 12 }}>
                    <strong>{s.probeSet}</strong> ({s.promptId}) — delta={s.delta}
                    <div style={{ marginTop: 4, display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {s.rows.map((r, i) => (
                        <span key={i} style={{ background: "#f8fafc", padding: "2px 6px", borderRadius: 4 }}>
                          {r.label}: <strong>{r.score}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          <small style={{ color: "#64748b" }}>
            Mount points reserved for teammates: Akanksha&apos;s VerifyPage &amp; RecruiterPage (`client/src/pages/`). Last issued credential: {lastCred ? lastCred.id : "none yet"}.
          </small>
        </section>
      )}
    </main>
  );
}
