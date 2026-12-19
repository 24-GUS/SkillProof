// Rasch / IRT-lite adaptive engine + advisory anti-cheat signals.
import { pool } from "./db.js";

export function raschProb(theta: number, difficulty: number): number {
  return 1 / (1 + Math.exp(-(theta - difficulty)));
}

export function updateTheta(theta: number, difficulty: number, correct: boolean, step = 0.6): number {
  const y = correct ? 1 : 0;
  const p = raschProb(theta, difficulty);
  const next = theta + step * (y - p);
  return Math.max(-3.0, Math.min(3.0, Number(next.toFixed(3))));
}

/** Recall/predict-output items are strictly capped at Level 2 (Working). */
export function recallThetaToLevel(theta: number, correct: boolean): number {
  if (!correct && theta < -0.5) return 0;
  if (theta >= 0.35 && correct) return 2;
  if (theta >= -0.4 || correct) return 1;
  return 0;
}

export function checkRecallCorrectness(userAnswer: string, answerKey: string): boolean {
  const a = userAnswer.trim().toLowerCase().replace(/\s+/g, " ");
  const k = answerKey.trim().toLowerCase().replace(/\s+/g, " ");
  if (!a || !k) return false;
  return a === k || a.includes(k);
}

/** Advisory AI-usage flag ONLY triggers extra follow-ups; NEVER lowers a score. */
export function evaluateAdvisoryAntiCheat(
  answerText: string,
  signals?: { dwellMs?: number; tabBlurCount?: number; pasteCount?: number }
): { aiAdvisoryFlag: boolean; reason: string | null } {
  const pasteCount = signals?.pasteCount ?? 0;
  const dwellMs = signals?.dwellMs ?? 999999;
  const tabBlurCount = signals?.tabBlurCount ?? 0;
  if (pasteCount >= 1 && dwellMs < 8000 && answerText.trim().length >= 60) {
    return {
      aiAdvisoryFlag: true,
      reason: "Fast paste detected — asking a quick ownership follow-up (does not lower your score).",
    };
  }
  if (tabBlurCount >= 4 && dwellMs < 15000 && answerText.trim().length >= 80) {
    return {
      aiAdvisoryFlag: true,
      reason: "Multiple tab switches detected — asking a quick ownership follow-up (does not lower your score).",
    };
  }
  return { aiAdvisoryFlag: false, reason: null };
}

export async function selectNextStep(learnerId: string, roleId?: string) {
  const learnerRes = await pool.query(
    "SELECT learner_id, handle, preferred_language, target_role, theta FROM learners WHERE learner_id = $1",
    [learnerId]
  );
  if (!learnerRes.rows[0]) return null;
  const learner = learnerRes.rows[0];
  const targetRole = roleId || learner.target_role || "J01";
  const theta = Number(learner.theta ?? 0);

  // Count live attempts in this session
  const liveRes = await pool.query(
    `SELECT item_id, prompt_id, correct FROM attempts
     WHERE learner_id = $1 AND data_origin = 'live_session'`,
    [learnerId]
  );
  const attemptedItemIds = new Set(liveRes.rows.map((r) => r.item_id).filter(Boolean));
  const attemptedPromptIds = new Set(liveRes.rows.map((r) => r.prompt_id).filter(Boolean));

  // Also skip kit past_attempts items when picking fresh items if enough remain
  const pastRes = await pool.query(
    "SELECT DISTINCT item_id FROM attempts WHERE learner_id = $1 AND item_id IS NOT NULL",
    [learnerId]
  );
  const allAttemptedItems = new Set([
    ...attemptedItemIds,
    ...pastRes.rows.map((r) => r.item_id),
  ]);

  // After >= 3 live items, escalate to an open-answer prompt so learner can reach Level 3-4
  const liveItemCount = liveRes.rows.filter((r) => r.item_id).length;
  if (liveItemCount >= 3 && !attemptedPromptIds.has("P1")) {
    const pRes = await pool.query("SELECT prompt_id, skill_id, prompt_text, source FROM prompts WHERE prompt_id = 'P1'");
    if (pRes.rows[0]) {
      return { kind: "open_answer" as const, theta, roleId: targetRole, followupReason: null, prompt: pRes.rows[0] };
    }
  }

  // Pick unattempted role-relevant item closest to theta
  const roleItemsRes = await pool.query(
    `SELECT i.item_id, i.skill_id, i.type, i.prompt, i.difficulty, i.max_level, i.source
     FROM items i
     LEFT JOIN role_skills rs ON rs.skill_id = i.skill_id AND rs.role_id = $1
     ORDER BY (rs.skill_id IS NOT NULL) DESC, ABS(i.difficulty - $2) ASC`,
    [targetRole, theta]
  );

  const nextItem =
    roleItemsRes.rows.find((i) => !allAttemptedItems.has(i.item_id)) ??
    roleItemsRes.rows.find((i) => !attemptedItemIds.has(i.item_id));

  if (nextItem) {
    return { kind: "item" as const, theta, roleId: targetRole, item: nextItem };
  }

  // Fallback to remaining open-answer prompt
  const pRes = await pool.query("SELECT prompt_id, skill_id, prompt_text, source FROM prompts ORDER BY prompt_id");
  const nextPrompt = pRes.rows.find((p) => !attemptedPromptIds.has(p.prompt_id)) ?? pRes.rows[0];
  return { kind: "open_answer" as const, theta, roleId: targetRole, followupReason: null, prompt: nextPrompt };
}
