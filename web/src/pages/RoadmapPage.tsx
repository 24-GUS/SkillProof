import { useEffect, useState } from "react";

type RoadmapResponse = {
  learnerId: string;
  roleId: string;
  weeklyHours: number;
  preferredLanguage: string;
  lowDataPreferred: boolean;
  gapSummary: { met: number; gap: number; blockedByPrereq: number };
  skills: {
    skillId: string;
    name: string;
    current: number;
    required: number;
    status: "met" | "gap" | "blocked_by_prereq";
    blockedBy: string[];
  }[];
  weeks: {
    week: number;
    plannedMinutes: number;
    items: {
      resourceId: string;
      title: string;
      skillId: string;
      skillName: string;
      type: string;
      minutes: number;
      dataUse: string;
      language: string;
      languageFallback: boolean;
      fallbackBadge: string | null;
      source: string;
    }[];
  }[];
};

export function RoadmapPage({
  learnerId,
  roleId,
  lang,
}: {
  learnerId: string;
  roleId: string;
  lang: "en" | "kn" | "hi";
}) {
  const [data, setData] = useState<RoadmapResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    fetch("/api/roadmap/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ learnerId, roleId, preferredLang: lang }),
    })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d: RoadmapResponse) => setData(d))
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load roadmap"));
  }, [learnerId, roleId, lang]);

  if (error) return <div style={{ color: "#991b1b", fontSize: 13 }}>Error: {error}</div>;
  if (!data) return <div style={{ fontSize: 13, color: "#64748b" }}>Loading gap map & roadmap…</div>;

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <div style={card}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between" }}>
          <strong>Role {data.roleId} Gap Map ({data.preferredLanguage})</strong>
          <span style={{ fontSize: 12, color: "#475569" }}>
            Budget: {data.weeklyHours}h/week {data.lowDataPreferred ? "· Low-data prioritized" : ""}
          </span>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 8, fontSize: 12 }}>
          <span style={{ ...pill, background: "#dcfce7", color: "#166534" }}>Met: {data.gapSummary.met}</span>
          <span style={{ ...pill, background: "#fee2e2", color: "#991b1b" }}>Gap: {data.gapSummary.gap}</span>
          <span style={{ ...pill, background: "#fef3c7", color: "#92400e" }}>Blocked: {data.gapSummary.blockedByPrereq}</span>
        </div>
        <div style={{ marginTop: 10, display: "grid", gap: 6 }}>
          {data.skills.map((s) => (
            <div key={s.skillId} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, borderTop: "1px solid #f1f5f9", paddingTop: 6 }}>
              <span>
                <strong>{s.skillId}</strong> {s.name}
                {s.blockedBy.length > 0 && (
                  <small style={{ color: "#92400e" }}> (prereq: {s.blockedBy.join(", ")})</small>
                )}
              </span>
              <span style={{ fontSize: 12 }}>
                L{s.current} / L{s.required} · <em>{s.status.replace(/_/g, " ")}</em>
              </span>
            </div>
          ))}
        </div>
      </div>

      {data.weeks.map((w) => (
        <div key={w.week} style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
            <strong>Week {w.week}</strong>
            <small style={{ color: "#64748b" }}>{w.plannedMinutes} min planned</small>
          </div>
          <div style={{ display: "grid", gap: 8 }}>
            {w.items.map((item) => (
              <div key={item.resourceId} style={{ background: "#f8fafc", padding: 8, borderRadius: 6, border: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{item.title}</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4, fontSize: 11, color: "#475569" }}>
                  <span>{item.skillName}</span>
                  <span>· {item.type}</span>
                  <span>· {item.minutes} min</span>
                  <span>· data: {item.dataUse}</span>
                  <span>· {item.language}</span>
                  {item.languageFallback && item.fallbackBadge && (
                    <span style={{ ...pill, background: "#fef3c7", color: "#92400e" }}>{item.fallbackBadge}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

const card: React.CSSProperties = {
  border: "1px solid #e2e8f0",
  borderRadius: 8,
  padding: 12,
  background: "#fff",
};
const pill: React.CSSProperties = {
  padding: "2px 8px",
  borderRadius: 999,
  fontSize: 11,
  fontWeight: 600,
};
