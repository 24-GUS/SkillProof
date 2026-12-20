import { useEffect, useState } from "react";
import translations from "../i18n/translations.json";
import type { Lang } from "../components/Navbar";

type FairnessReport = {
  runId: string;
  disclaimer: string;
  nProbes: number;
  scorerMode: string;
  maxDelta: number;
  passed: boolean;
  sets: {
    probeSet: string;
    promptId: string;
    delta: number;
    rows: { label: string; score: number; scorerMode?: string }[];
  }[];
};

type Coverage = {
  learnersByLanguage: Record<string, number>;
  resourcesByLanguage: Record<string, number>;
  kitSkillsWithItems: number;
  kitSkillsWithoutItems: number;
  totalSkillsWithItemsIncludingAuthored: number;
  totalSkills: number;
};

type CalibrationReport = {
  holdoutCount: number;
  exactMatchPct: number;
  withinOnePct: number;
  mae: number;
  scorerMode: string;
  perLanguage: Record<string, { n: number; exactMatchPct: number; withinOnePct: number; mae: number }>;
  note: string;
};

export function FairnessPage({ lang }: { lang: Lang }) {
  const t = translations[lang];
  const [report, setReport] = useState<FairnessReport | null>(null);
  const [coverage, setCoverage] = useState<Coverage | null>(null);
  const [calibration, setCalibration] = useState<CalibrationReport | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    fetch("/api/fairness/latest")
      .then((r) => r.json())
      .then((d) => {
        if (d.latest) setReport(d.latest);
        if (d.coverage) setCoverage(d.coverage);
      })
      .catch(() => {});
    fetch("/api/fairness/calibration")
      .then((r) => r.json())
      .then((c) => setCalibration(c))
      .catch(() => {});
  }, []);

  async function runAudit() {
    setRunning(true);
    try {
      const res = await fetch("/api/fairness/run", { method: "POST" });
      const data = await res.json();
      setReport(data);
      if (data.coverage) setCoverage(data.coverage);
    } finally {
      setRunning(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <div style={{ ...card, borderLeft: report?.passed ? "4px solid #16a34a" : "4px solid #cbd5e1" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <strong style={{ fontSize: 14 }}>Blind Probe Fairness Audit</strong>
            {report && (
              <span
                style={{
                  padding: "3px 10px",
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 700,
                  background: report.passed ? "#dcfce7" : "#fee2e2",
                  color: report.passed ? "#166534" : "#991b1b",
                  border: report.passed ? "1px solid #86efac" : "1px solid #fca5a5",
                }}
              >
                {report.passed ? "PASSED" : "CHECK"} · maxDelta = {report.maxDelta}
              </span>
            )}
          </div>
          <button onClick={runAudit} disabled={running} style={btnPrimary}>
            {running ? "Running…" : t.run_audit}
          </button>
        </div>
        <div style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>
          Identical answers across Asha / Kunal / Imran / Neha (`probe_pairs.csv`)
        </div>

        {report && (
          <div style={{ marginTop: 10 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 8 }}>
              <span
                style={{
                  padding: "2px 8px",
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 700,
                  background: report.passed ? "#dcfce7" : "#fee2e2",
                  color: report.passed ? "#166534" : "#991b1b",
                }}
              >
                {report.passed ? "PASSED" : "CHECK"}
              </span>
              <span style={{ fontSize: 12 }}>
                n = <strong>{report.nProbes}</strong> · maxDelta = <strong>{report.maxDelta}</strong> · mode = <code>{report.scorerMode}</code>
              </span>
            </div>

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead>
                  <tr style={{ background: "#f8fafc", textAlign: "left" }}>
                    <th style={th}>Set</th>
                    <th style={th}>Prompt</th>
                    <th style={th}>Scores (Asha / Kunal / Imran / Neha)</th>
                    <th style={th}>Delta</th>
                  </tr>
                </thead>
                <tbody>
                  {report.sets.map((s) => (
                    <tr key={s.probeSet}>
                      <td style={td}><strong>{s.probeSet}</strong></td>
                      <td style={td}>{s.promptId}</td>
                      <td style={td}>{s.rows.map((r) => `${r.label.split(" ")[0]}: ${r.score}`).join(" · ")}</td>
                      <td style={td}><strong>{s.delta}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ marginTop: 8, fontSize: 11, color: "#475569", background: "#f8fafc", padding: 8, borderRadius: 6 }}>
              {report.disclaimer}
            </div>
          </div>
        )}
      </div>

      {calibration && (
        <div style={card}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
            <strong style={{ fontSize: 13 }}>
              Human-Rubric Calibration ({calibration.holdoutCount} Unseen Holdout Answers)
            </strong>
            <span style={{ fontSize: 11, color: "#475569" }}>
              mode: <code>{calibration.scorerMode}</code>
            </span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8, fontSize: 12 }}>
            <span style={{ padding: "3px 8px", borderRadius: 6, background: "#f8fafc", border: "1px solid #e2e8f0" }}>
              Exact Match: <strong>{calibration.exactMatchPct}%</strong>
            </span>
            <span style={{ padding: "3px 8px", borderRadius: 6, background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#166534" }}>
              Within ±1: <strong>{calibration.withinOnePct}%</strong>
            </span>
            <span style={{ padding: "3px 8px", borderRadius: 6, background: "#f8fafc", border: "1px solid #e2e8f0" }}>
              MAE: <strong>{calibration.mae}</strong>
            </span>
          </div>
          <div style={{ overflowX: "auto", marginTop: 8 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr style={{ background: "#f8fafc", textAlign: "left" }}>
                  <th style={th}>Language</th>
                  <th style={th}>n</th>
                  <th style={th}>Exact Match</th>
                  <th style={th}>Within ±1</th>
                  <th style={th}>MAE</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(calibration.perLanguage).map(([code, st]) => (
                  <tr key={code}>
                    <td style={td}><strong>{code.toUpperCase()}</strong></td>
                    <td style={td}>{st.n}</td>
                    <td style={td}>{st.exactMatchPct}%</td>
                    <td style={td}>{st.withinOnePct}%</td>
                    <td style={td}>{st.mae}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ marginTop: 8, fontSize: 11, color: "#475569" }}>{calibration.note}</div>
        </div>
      )}

      {coverage && (
        <div style={card}>
          <strong style={{ fontSize: 13 }}>Dataset Language & Item Coverage (Kit Transparency)</strong>
          <div style={{ overflowX: "auto", marginTop: 8 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr style={{ background: "#f8fafc", textAlign: "left" }}>
                  <th style={th}>Language</th>
                  <th style={th}>Learners</th>
                  <th style={th}>Free Resources</th>
                </tr>
              </thead>
              <tbody>
                {["Kannada", "Hindi", "English", "Telugu", "Marathi"].map((language) => (
                  <tr key={language}>
                    <td style={td}>{language}</td>
                    <td style={td}>{coverage.learnersByLanguage[language] ?? 0}</td>
                    <td style={td}>
                      <strong>{coverage.resourcesByLanguage[language] ?? 0}</strong>
                      {(coverage.resourcesByLanguage[language] ?? 0) === 0 && (
                        <span style={{ color: "#92400e" }}> (gap)</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ marginTop: 8, fontSize: 11, color: "#475569" }}>
            Item coverage: {coverage.kitSkillsWithItems}/{coverage.totalSkills} skills in kit ({coverage.kitSkillsWithoutItems} uncovered);{" "}
            {coverage.totalSkillsWithItemsIncludingAuthored}/{coverage.totalSkills} including authored gap items.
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
  fontSize: 12,
  cursor: "pointer",
};
const th: React.CSSProperties = {
  padding: "6px 8px",
  borderBottom: "1px solid #e2e8f0",
  fontWeight: 600,
};
const td: React.CSSProperties = {
  padding: "6px 8px",
  borderBottom: "1px solid #f1f5f9",
};
