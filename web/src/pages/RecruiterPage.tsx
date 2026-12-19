import { useEffect, useState } from "react";

type Preset = {
  query_id: string;
  need: string;
  filter: { roleId: string; skills: string[]; lang?: string } | null;
};

type Candidate = {
  learnerId: string;
  handle: string;
  preferredLanguage: string;
  targetRole: string;
  weeklyHours: number;
  theta: number;
  verifiedLevels: Record<string, number>;
  matchScore: number;
  dataOrigin: string;
};

type GrowthData = {
  learnerId: string;
  handle: string;
  targetRole: string;
  note: string;
  summary: { stage: string; dataOrigin: string; avgLevel: number | null; count: number }[];
  timeline: {
    skill_id: string;
    skill_name: string;
    level: number;
    evidence_type: string;
    data_origin: string;
    created_at: string | null;
  }[];
};

export function RecruiterPage() {
  const [presets, setPresets] = useState<Preset[]>([]);
  const [activePreset, setActivePreset] = useState<string>("Q1");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [selectedGrowth, setSelectedGrowth] = useState<GrowthData | null>(null);
  const [loading, setLoading] = useState(false);

  async function runSearch(preset?: Preset) {
    setLoading(true);
    setSelectedGrowth(null);
    const params = new URLSearchParams();
    if (preset?.filter?.roleId) params.set("roleId", preset.filter.roleId);
    if (preset?.filter?.lang) params.set("lang", preset.filter.lang);
    if (preset?.filter?.skills?.length) params.set("skills", preset.filter.skills.join(","));
    params.set("limit", "10");
    try {
      const res = await fetch(`/api/recruiter/search?${params.toString()}`);
      const data = await res.json();
      setCandidates(data.candidates ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetch("/api/recruiter/presets")
      .then((r) => r.json())
      .then((d) => {
        const list = (d.presets ?? []) as Preset[];
        setPresets(list);
        if (list[0]) void runSearch(list[0]);
      })
      .catch(() => {});
  }, []);

  async function loadGrowth(learnerId: string) {
    const res = await fetch(`/api/learners/${encodeURIComponent(learnerId)}/growth`);
    if (res.ok) setSelectedGrowth((await res.json()) as GrowthData);
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <div style={card}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 6, marginBottom: 8 }}>
          <strong style={{ fontSize: 14 }}>Blind Recruiter Discovery</strong>
          <span style={{ ...pill, background: "#dcfce7", color: "#166534" }}>
            0 PII · No college / marks / gender
          </span>
        </div>
        <div style={{ display: "grid", gap: 6 }}>
          {presets.map((p) => (
            <button
              key={p.query_id}
              onClick={() => {
                setActivePreset(p.query_id);
                void runSearch(p);
              }}
              style={{
                textAlign: "left",
                padding: "7px 10px",
                borderRadius: 6,
                fontSize: 12,
                cursor: "pointer",
                border: activePreset === p.query_id ? "1px solid #0f172a" : "1px solid #e2e8f0",
                background: activePreset === p.query_id ? "#0f172a" : "#f8fafc",
                color: activePreset === p.query_id ? "#fff" : "#0f172a",
              }}
            >
              <strong>{p.query_id}:</strong> {p.need}
            </button>
          ))}
        </div>
      </div>

      <div style={card}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
          {loading ? "Searching blind view…" : `Top ${candidates.length} Blind Matches`}
        </div>
        <div style={{ display: "grid", gap: 8 }}>
          {candidates.map((c) => {
            const topSkills = Object.entries(c.verifiedLevels).slice(0, 4);
            return (
              <div
                key={c.learnerId}
                onClick={() => void loadGrowth(c.learnerId)}
                style={{
                  border: selectedGrowth?.learnerId === c.learnerId ? "1px solid #0f172a" : "1px solid #e2e8f0",
                  background: "#f8fafc",
                  borderRadius: 6,
                  padding: 10,
                  cursor: "pointer",
                }}
              >
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 6 }}>
                  <strong style={{ fontSize: 13 }}>{c.handle}</strong>
                  <span style={{ fontSize: 12, fontWeight: 600, color: "#0f766e" }}>
                    Match: {Math.round(c.matchScore * 100)}%
                  </span>
                </div>
                <div style={{ fontSize: 11, color: "#475569", marginTop: 3 }}>
                  Target: {c.targetRole} · Lang: {c.preferredLanguage} · {c.weeklyHours}h/wk
                </div>
                {topSkills.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 6 }}>
                    {topSkills.map(([sid, lvl]) => (
                      <span key={sid} style={badge}>
                        {sid}: L{lvl}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {selectedGrowth && (
        <div style={{ ...card, borderColor: "#0f766e", background: "#f0fdfa" }}>
          <strong style={{ fontSize: 13 }}>Skill Growth Timeline — {selectedGrowth.handle}</strong>
          <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>{selectedGrowth.note}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
            {selectedGrowth.summary.map((s) => (
              <span key={s.stage} style={badge}>
                {s.stage}: {s.avgLevel !== null ? `avg L${s.avgLevel} (${s.count} skills)` : "no attempts yet"}
              </span>
            ))}
          </div>
          <div style={{ display: "grid", gap: 4, marginTop: 8 }}>
            {selectedGrowth.timeline.map((row, idx) => (
              <div key={idx} style={{ fontSize: 12, display: "flex", flexWrap: "wrap", justifyContent: "space-between", borderTop: "1px solid #ccfbf1", paddingTop: 4 }}>
                <span>
                  <strong>{row.skill_id}</strong> {row.skill_name}
                </span>
                <span>
                  L{row.level} · <em>{row.data_origin === "synthetic_seed" ? "baseline (seed)" : "live session"}</em>
                </span>
              </div>
            ))}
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
const pill: React.CSSProperties = {
  padding: "2px 8px",
  borderRadius: 999,
  fontSize: 11,
  fontWeight: 600,
};
const badge: React.CSSProperties = {
  fontSize: 11,
  padding: "2px 6px",
  borderRadius: 999,
  border: "1px solid #cbd5e1",
  background: "#fff",
  color: "#334155",
};
