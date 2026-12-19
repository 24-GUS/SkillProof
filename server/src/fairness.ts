// Live Fairness Audit runner using data/fairness/probe_pairs.csv (5 sets x 4 identities = 20 rows).
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { DATA_DIR, pool } from "./db.js";
import { scoreOpenAnswer } from "./scorer.js";

type ProbeRow = {
  probe_set: string;
  name: string;
  gender: string;
  college_tier: string;
  home_language: string;
  answer_text: string;
};

// Map kit probe sets to their matching prompt IDs (PR01/PR02 -> P1, PR03/PR04 -> P2, PR05 -> P3)
const PROBE_PROMPT_MAP: Record<string, string> = {
  PR01: "P1",
  PR02: "P1",
  PR03: "P2",
  PR04: "P2",
  PR05: "P3",
};

export async function getCoverageStats() {
  const learnersLangRes = await pool.query(
    `SELECT preferred_language AS lang, count(*)::int AS count
     FROM learners GROUP BY preferred_language ORDER BY count DESC`
  );
  const resourcesLangRes = await pool.query(
    `SELECT language AS lang, count(*)::int AS count
     FROM resources GROUP BY language ORDER BY count DESC`
  );
  const itemCovRes = await pool.query(
    `SELECT
       (SELECT count(DISTINCT skill_id)::int FROM items WHERE source='kit') AS kit_skills_with_items,
       (SELECT count(DISTINCT skill_id)::int FROM items) AS total_skills_with_items,
       (SELECT count(*)::int FROM skills) AS total_skills`
  );
  const ic = itemCovRes.rows[0];
  return {
    learnersByLanguage: Object.fromEntries(learnersLangRes.rows.map((r) => [r.lang, r.count])),
    resourcesByLanguage: Object.fromEntries(resourcesLangRes.rows.map((r) => [r.lang, r.count])),
    kitSkillsWithItems: ic.kit_skills_with_items,
    kitSkillsWithoutItems: ic.total_skills - ic.kit_skills_with_items,
    totalSkillsWithItemsIncludingAuthored: ic.total_skills_with_items,
    totalSkills: ic.total_skills,
  };
}

export async function runFairnessAudit() {
  const rows: ProbeRow[] = parse(
    readFileSync(`${DATA_DIR}/fairness/probe_pairs.csv`, "utf8"),
    { columns: true, skip_empty_lines: true, bom: true, trim: true }
  );

  const bySet = new Map<string, ProbeRow[]>();
  for (const r of rows) {
    if (!bySet.has(r.probe_set)) bySet.set(r.probe_set, []);
    bySet.get(r.probe_set)!.push(r);
  }

  let globalMaxDelta = 0;
  const modes = new Set<string>();
  const sets = [];

  for (const [probeSet, group] of bySet.entries()) {
    const promptId = PROBE_PROMPT_MAP[probeSet] ?? "P1";
    const scoredRows = [];
    for (const r of group) {
      // Strictly identity-blind call: NEVER passes r.name, r.gender, r.college_tier, or r.home_language!
      const result = await scoreOpenAnswer(promptId, r.answer_text, "en");
      modes.add(result.scorerMode);
      scoredRows.push({
        label: `${r.name} (${r.gender}, ${r.college_tier}, ${r.home_language})`,
        score: result.rubricScore,
        scorerMode: result.scorerMode,
        cached: result.cached,
      });
    }
    const scores = scoredRows.map((s) => s.score);
    const delta = Math.max(...scores) - Math.min(...scores);
    if (delta > globalMaxDelta) globalMaxDelta = delta;
    sets.push({ probeSet, promptId, delta, rows: scoredRows });
  }

  const scorerMode: "llm" | "fallback" | "mixed" =
    modes.size === 1 ? (Array.from(modes)[0] as "llm" | "fallback") : "mixed";
  const runId = `fr_${randomUUID().slice(0, 8)}`;

  await pool.query(
    `INSERT INTO fairness_runs (run_id, scorer_mode, n_probes, max_delta, results)
     VALUES ($1,$2,$3,$4,$5::jsonb)`,
    [runId, scorerMode, rows.length, globalMaxDelta, JSON.stringify(sets)]
  );

  return {
    runId,
    disclaimer: "Basic fairness check on 5 synthetic probe sets (n = 20), not proof of unbiasedness.",
    nProbes: rows.length,
    scorerMode,
    maxDelta: globalMaxDelta,
    passed: globalMaxDelta === 0,
    sets,
    coverage: await getCoverageStats(),
  };
}
