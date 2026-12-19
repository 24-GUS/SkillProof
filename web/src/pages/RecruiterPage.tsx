import { useEffect, useRef, useState } from "react";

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

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Request failed";
}

function formatTimelineDate(value: string | null, dataOrigin: string): string {
  if (!value) return dataOrigin === "synthetic_seed" ? "Baseline · date unavailable" : "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleDateString();
}

export function RecruiterPage() {
  const [presets, setPresets] = useState<Preset[]>([]);
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [selectedGrowth, setSelectedGrowth] = useState<GrowthData | null>(null);
  const [presetsLoading, setPresetsLoading] = useState(true);
  const [presetError, setPresetError] = useState<string | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [growthLoadingId, setGrowthLoadingId] = useState<string | null>(null);
  const [growthError, setGrowthError] = useState<string | null>(null);
  const searchRequestId = useRef(0);
  const growthRequestId = useRef(0);

  async function runSearch(preset?: Preset) {
    const requestId = ++searchRequestId.current;
    growthRequestId.current += 1;
    setSearchLoading(true);
    setSearchError(null);
    setCandidates([]);
    setSelectedGrowth(null);
    setGrowthError(null);
    setGrowthLoadingId(null);
    const params = new URLSearchParams();
    if (preset?.filter?.roleId) params.set("roleId", preset.filter.roleId);
    if (preset?.filter?.lang) params.set("lang", preset.filter.lang);
    if (preset?.filter?.skills?.length) params.set("skills", preset.filter.skills.join(","));
    params.set("limit", "10");
    try {
      const res = await fetch(`/api/recruiter/search?${params.toString()}`);
      if (!res.ok) throw new Error(`Search failed (HTTP ${res.status})`);
      const data = (await res.json()) as { candidates?: unknown };
      if (!Array.isArray(data.candidates)) throw new Error("Search response is invalid");
      if (requestId === searchRequestId.current) setCandidates(data.candidates as Candidate[]);
    } catch (error) {
      if (requestId === searchRequestId.current) {
        setSearchError(errorMessage(error));
      }
    } finally {
      if (requestId === searchRequestId.current) setSearchLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadPresets() {
      setPresetsLoading(true);
      setPresetError(null);
      try {
        const res = await fetch("/api/recruiter/presets", { signal: controller.signal });
        if (!res.ok) throw new Error(`Could not load recruiter presets (HTTP ${res.status})`);
        const data = (await res.json()) as { presets?: unknown };
        if (!Array.isArray(data.presets)) throw new Error("Recruiter presets response is invalid");
        if (!active) return;
        const list = data.presets as Preset[];
        setPresets(list);
        if (list[0]) {
          setActivePreset(list[0].query_id);
          void runSearch(list[0]);
        }
      } catch (error) {
        if (active) setPresetError(errorMessage(error));
      } finally {
        if (active) setPresetsLoading(false);
      }
    }

    void loadPresets();
    return () => {
      active = false;
      controller.abort();
      searchRequestId.current += 1;
    };
  }, []);

  async function loadGrowth(learnerId: string) {
    const requestId = ++growthRequestId.current;
    if (selectedGrowth?.learnerId === learnerId) {
      setSelectedGrowth(null);
      setGrowthError(null);
      return;
    }
    setGrowthLoadingId(learnerId);
    setGrowthError(null);
    setSelectedGrowth(null);
    try {
      const res = await fetch(`/api/learners/${encodeURIComponent(learnerId)}/growth`);
      if (!res.ok) throw new Error(`Could not load growth timeline (HTTP ${res.status})`);
      const data = (await res.json()) as GrowthData;
      if (!Array.isArray(data.summary) || !Array.isArray(data.timeline)) {
        throw new Error("Growth response is invalid");
      }
      if (requestId === growthRequestId.current) setSelectedGrowth(data);
    } catch (error) {
      if (requestId === growthRequestId.current) setGrowthError(errorMessage(error));
    } finally {
      if (requestId === growthRequestId.current) setGrowthLoadingId(null);
    }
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
          {presetsLoading && <div role="status" style={status}>Loading recruiter presets…</div>}
          {presetError && <div role="alert" style={error}>{presetError}</div>}
          {!presetsLoading && !presetError && presets.length === 0 && (
            <div style={status}>No recruiter presets are available.</div>
          )}
          {presets.map((p) => (
            <button
              key={p.query_id}
              type="button"
              disabled={presetsLoading}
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
          {searchLoading ? "Searching blind view…" : `Top ${candidates.length} Blind Matches`}
        </div>
        {searchError && <div role="alert" style={{ ...error, marginBottom: 8 }}>{searchError}</div>}
        <div style={{ display: "grid", gap: 8 }}>
          {candidates.map((c) => {
            const topSkills = Object.entries(c.verifiedLevels).slice(0, 4);
            return (
              <button
                key={c.learnerId}
                type="button"
                onClick={() => void loadGrowth(c.learnerId)}
                aria-expanded={selectedGrowth?.learnerId === c.learnerId || growthLoadingId === c.learnerId}
                aria-controls="recruiter-growth-timeline"
                style={{
                  width: "100%",
                  textAlign: "left",
                  font: "inherit",
                  border: selectedGrowth?.learnerId === c.learnerId ? "1px solid #0f172a" : "1px solid #e2e8f0",
                  background: "#f8fafc",
                  borderRadius: 6,
                  padding: 10,
                  cursor: "pointer",
                  color: "inherit",
                }}
              >
                <span style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 6 }}>
                  <strong style={{ fontSize: 13 }}>{c.handle}</strong>
                  <span style={{ fontSize: 12, fontWeight: 600, color: "#0f766e" }}>
                    Match: {Math.round(c.matchScore * 100)}%
                  </span>
                </span>
                <span style={{ display: "block", fontSize: 11, color: "#475569", marginTop: 3 }}>
                  Target: {c.targetRole} · Lang: {c.preferredLanguage} · {c.weeklyHours}h/wk
                </span>
                {topSkills.length > 0 && (
                  <span style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 6 }}>
                    {topSkills.map(([sid, lvl]) => (
                      <span key={sid} style={badge}>
                        {sid}: L{lvl}
                      </span>
                    ))}
                  </span>
                )}
                {growthLoadingId === c.learnerId && (
                  <span role="status" style={{ display: "block", fontSize: 11, marginTop: 6 }}>
                    Loading growth timeline…
                  </span>
                )}
              </button>
            );
          })}
          {!presetsLoading && !presetError && presets.length > 0 && !searchLoading && !searchError && candidates.length === 0 && (
            <div style={status}>No blind matches found for this query.</div>
          )}
        </div>
      </div>

      {growthError && <div role="alert" style={error}>{growthError}</div>}

      {selectedGrowth && (
        <div id="recruiter-growth-timeline" style={{ ...card, borderColor: "#0f766e", background: "#f0fdfa" }}>
          <strong style={{ fontSize: 13 }}>Skill Growth Timeline — {selectedGrowth.handle}</strong>
          <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>{selectedGrowth.note}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
            {selectedGrowth.summary.map((s) => (
              <span key={s.stage} style={badge}>
                {s.stage}: {s.avgLevel !== null ? `avg L${s.avgLevel} (${s.count} skills)` : "no attempts yet"}
              </span>
            ))}
          </div>
          {selectedGrowth.timeline.length > 0 ? (
            <div style={{ display: "grid", gap: 4, marginTop: 8 }}>
              {selectedGrowth.timeline.map((row, idx) => (
                <div key={`${row.skill_id}-${idx}`} style={{ fontSize: 12, display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 4, borderTop: "1px solid #ccfbf1", paddingTop: 4 }}>
                  <span>
                    <strong>{row.skill_id}</strong> {row.skill_name}
                  </span>
                  <span style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    <strong>L{row.level}/4</strong>
                    <em>{row.data_origin === "synthetic_seed" ? "baseline (seed)" : "live session"}</em>
                    <time dateTime={row.created_at ?? undefined}>
                      {formatTimelineDate(row.created_at, row.data_origin)}
                    </time>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ ...status, marginTop: 8 }}>No skill growth entries are available yet.</div>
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
const status: React.CSSProperties = {
  padding: 8,
  borderRadius: 6,
  background: "#f8fafc",
  color: "#475569",
  fontSize: 12,
};
const error: React.CSSProperties = {
  padding: 8,
  borderRadius: 6,
  border: "1px solid #fecaca",
  background: "#fef2f2",
  color: "#991b1b",
  fontSize: 12,
};
