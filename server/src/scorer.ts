// Identity-blind open-answer scorer (0-4 rubric from scoring_guide.md).
// Single entry point: scoreOpenAnswer(promptId, answerText, lang)
// NEVER accepts learnerId, name, gender, college_tier, or marks_percent.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { z } from "zod";
import { DATA_DIR, pool } from "./db.js";

export type SupportedLang = "en" | "hi" | "kn";

export interface OpenAnswerResult {
  rubricScore: number; // 0..4
  reasoning: string;
  evidenceQuotes: string[];
  criterionMet: string;
  missingForNext: string;
  scorerMode: "llm" | "fallback";
  cached: boolean;
}

const RUBRIC_VERSION = "v1-scoring-guide";
const SCORING_GUIDE = readFileSync(`${DATA_DIR}/answers/scoring_guide.md`, "utf8");

type SampleRow = {
  answer_id: string;
  prompt_id: string;
  language: string;
  human_score_0_to_4: string;
  answer_text: string;
};

const ALL_SAMPLES: SampleRow[] = parse(
  readFileSync(`${DATA_DIR}/answers/sample_answers.csv`, "utf8"),
  { columns: true, skip_empty_lines: true, bom: true, trim: true }
);

// Few-shot anchor subset (includes EN, HI, KN); remaining rows held out for validation
const ANCHOR_IDS = new Set(["A001", "A003", "A004", "A006", "A007", "A008", "A009", "A015"]);
const ANCHORS = ALL_SAMPLES.filter((r) => ANCHOR_IDS.has(r.answer_id));

const LlmResponseSchema = z.object({
  score: z.number().int().min(0).max(4),
  reasoning: z.string().min(1).max(600),
  evidence_quotes: z.array(z.string()).max(4).default([]),
  criterion_met: z.string().max(240).default(""),
  missing_for_next: z.string().max(240).default(""),
});

function normalizeText(s: string): string {
  return s.trim().replace(/\s+/g, " ");
}

function makeCacheKey(promptId: string, answerText: string, lang: SupportedLang): string {
  return createHash("sha256")
    .update(`${promptId}|${normalizeText(answerText).toLowerCase()}|${lang}|${RUBRIC_VERSION}`, "utf8")
    .digest("hex");
}

function verifyQuotesVerbatim(quotes: string[], answerText: string): string[] {
  const lower = answerText.toLowerCase();
  return quotes
    .map((q) => q.trim())
    .filter((q) => q.length >= 4 && lower.includes(q.toLowerCase()))
    .slice(0, 3);
}

// Deterministic rule-based fallback scorer (used when LLM key absent, timeout >8s, or invalid JSON)
function fallbackScore(promptId: string, answerText: string): Omit<OpenAnswerResult, "cached"> {
  const clean = normalizeText(answerText);
  const lower = clean.toLowerCase();

  if (!clean || clean.length < 8 || /^(i do not know|idk|don't know|na|none|nothing|ಗೊತ್ತಿಲ್ಲ|पता नहीं)$/i.test(clean)) {
    return {
      rubricScore: 0,
      reasoning: "No attempt or no relevant content provided (fallback rubric scorer).",
      evidenceQuotes: clean ? [clean.slice(0, 80)] : [],
      criterionMet: "Level 0: No relevant evidence",
      missingForNext: "Add a basic explanation of the concept in your own words.",
      scorerMode: "fallback",
    };
  }

  const conceptSets: Record<string, string[]> = {
    P1: ["index", "book", "contents", "page", "fast", "search", "row", "find", "lookup", "shortcut", "ಪುಸ್ತಕ", "ಪುಟ", "ಪಟ್ಟಿ", "ವೇಗ", "ಹುಡುಕಾಟ", "किताब", "पन्ना", "सूची", "तेज़", "ढूँढना"],
    P2: ["check", "drop", "week", "product", "channel", "city", "website", "error", "checkout", "stock", "price", "competitor", "data", "ads", "ಬೆಲೆ", "ಡೇಟಾ", "वेबसाइट", "कीमत", "डेटा"],
    P3: ["built", "project", "my part", "i built", "i wrote", "i made", "wrong", "bug", "error", "fixed", "learn", "problem", "failed", "ಬಗ್", "ತಪ್ಪು", "प्रोजेक्ट", "गलती"],
  };
  const reasoningMarkers = [
    "because", "so ", "therefore", "means", "like a", "for example", "first", "then", "if ",
    "ಆದರೆ", "ಅದರಿಂದ", "ಇದ್ದಂತೆ", "ಏಕೆಂದರೆ",
    "लेकिन", "पर ", "उससे", "क्योंकि", "जैसा", "अगर",
  ];
  const tradeoffMarkers = [
    "cost", "trade-off", "tradeoff", "extra storage", "more space", "slower", "writes", "only what",
    "narrows", "cheaply", "before i guess", "instead", "checked", "fixed it", "learned",
    "ಜಾಗ", "ವೆಚ್ಚ", "थोड़ी जगह", "नुकसान", "फ़ायदा", "सीखा",
  ];

  const concepts = (conceptSets[promptId] ?? []).filter((k) => lower.includes(k));
  const hasReasoning = reasoningMarkers.some((m) => lower.includes(m));
  const hasTradeoff = tradeoffMarkers.some((m) => lower.includes(m));
  const wordCount = clean.split(/\s+/).length;

  let score = 1;
  let criterionMet = "Level 1: Vague or memorised wording with limited understanding.";
  let missingForNext = "Explain how it works in your own words with a clear reason or example.";

  if (concepts.length >= 2 && hasReasoning && hasTradeoff && wordCount >= 22) {
    score = 4;
    criterionMet = "Level 4: Clear explanation with trade-offs or self-checking.";
    missingForNext = "Top level achieved.";
  } else if (concepts.length >= 2 && (hasReasoning || hasTradeoff)) {
    score = 3;
    criterionMet = "Level 3: Clear and correct with reasoning, analogy, or example.";
    missingForNext = "Include trade-offs, limitations, or how you would verify/check your choice.";
  } else if (concepts.length >= 1) {
    score = 2;
    criterionMet = "Level 2: Basic and partly correct, little reasoning or no trade-off.";
    missingForNext = "Add a concrete analogy/example and explain why it works.";
  }

  // Extract up to 2 short verbatim sentences/clauses as evidence quotes
  const parts = clean
    .split(/[.!?।]+/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 6);
  const evidenceQuotes = parts.slice(0, 2).map((p) => p.slice(0, 140));

  return {
    rubricScore: score,
    reasoning: `Deterministic fallback rubric matched ${concepts.length} core concept signal(s), reasoning=${hasReasoning}, trade-off/check=${hasTradeoff}.`,
    evidenceQuotes,
    criterionMet,
    missingForNext,
    scorerMode: "fallback",
  };
}

async function callAnthropic(
  promptId: string,
  promptText: string,
  answerText: string,
  lang: SupportedLang
): Promise<Omit<OpenAnswerResult, "cached"> | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) return null;

  const anchorBlock = ANCHORS.map(
    (a) =>
      `[${a.prompt_id} | ${a.language} | human_score=${a.human_score_0_to_4}] ${a.answer_text}`
  ).join("\n");

  const systemPrompt = [
    "You are an impartial, identity-blind skill evaluator.",
    "Evaluate ONLY the thinking and evidence in the answer, never language fluency, accent, or length.",
    "A short correct answer in Kannada or Hindi can score 3.",
    "Use this exact rubric:\n" + SCORING_GUIDE,
    "Calibration anchors:\n" + anchorBlock,
    "Respond ONLY with valid JSON matching:",
    '{"score":0,"reasoning":"...","evidence_quotes":["exact substring from answer"],"criterion_met":"...","missing_for_next":"..."}',
  ].join("\n\n");

  const userPrompt = JSON.stringify({
    prompt_id: promptId,
    question: promptText,
    language: lang,
    answer: answerText,
  });

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL ?? "claude-3-5-haiku-latest",
      max_tokens: 400,
      temperature: 0,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) return null;
  const data = (await res.json()) as { content?: { type: string; text?: string }[] };
  const rawText = data.content?.find((c) => c.type === "text")?.text ?? "";
  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;

  const parsed = LlmResponseSchema.safeParse(JSON.parse(jsonMatch[0]));
  if (!parsed.success) return null;

  return {
    rubricScore: parsed.data.score,
    reasoning: parsed.data.reasoning,
    evidenceQuotes: verifyQuotesVerbatim(parsed.data.evidence_quotes, answerText),
    criterionMet: parsed.data.criterion_met || `Level ${parsed.data.score}`,
    missingForNext: parsed.data.missing_for_next,
    scorerMode: "llm",
  };
}

/**
 * Single identity-blind entry point for open-answer scoring.
 */
export async function scoreOpenAnswer(
  promptId: string,
  answerText: string,
  lang: SupportedLang = "en"
): Promise<OpenAnswerResult> {
  const safeLang: SupportedLang = lang === "kn" || lang === "hi" ? lang : "en";
  const cacheKey = makeCacheKey(promptId, answerText, safeLang);

  // 1. Check deterministic cache
  const cachedRow = await pool.query(
    `SELECT rubric_score, reasoning, evidence_quotes, criterion_met, missing_for_next, scorer_mode
     FROM score_cache WHERE cache_key = $1`,
    [cacheKey]
  );
  if (cachedRow.rows[0]) {
    const r = cachedRow.rows[0];
    return {
      rubricScore: r.rubric_score,
      reasoning: r.reasoning,
      evidenceQuotes: Array.isArray(r.evidence_quotes) ? r.evidence_quotes : [],
      criterionMet: r.criterion_met ?? "",
      missingForNext: r.missing_for_next ?? "",
      scorerMode: r.scorer_mode,
      cached: true,
    };
  }

  // 2. Fetch prompt text (no learner data touched)
  const promptRow = await pool.query(
    "SELECT prompt_text FROM prompts WHERE prompt_id = $1",
    [promptId]
  );
  const promptText = promptRow.rows[0]?.prompt_text ?? promptId;

  // 3. Call LLM with 8s timeout, else deterministic fallback
  let result: Omit<OpenAnswerResult, "cached"> | null = null;
  try {
    result = await callAnthropic(promptId, promptText, answerText, safeLang);
  } catch {
    result = null;
  }
  if (!result) {
    result = fallbackScore(promptId, answerText);
  }

  // 4. Persist to cache for determinism
  await pool.query(
    `INSERT INTO score_cache
       (cache_key, prompt_id, lang, rubric_score, reasoning, evidence_quotes, criterion_met, missing_for_next, scorer_mode)
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9)
     ON CONFLICT (cache_key) DO NOTHING`,
    [
      cacheKey,
      promptId,
      safeLang,
      result.rubricScore,
      result.reasoning,
      JSON.stringify(result.evidenceQuotes),
      result.criterionMet,
      result.missingForNext,
      result.scorerMode,
    ]
  );

  return { ...result, cached: false };
}

export function getSampleValidationMeta() {
  return {
    totalRows: ALL_SAMPLES.length,
    anchorCount: ANCHORS.length,
    holdoutCount: ALL_SAMPLES.length - ANCHORS.length,
  };
}

export function getHoldoutSamples(): SampleRow[] {
  return ALL_SAMPLES.filter((r) => !ANCHOR_IDS.has(r.answer_id));
}
