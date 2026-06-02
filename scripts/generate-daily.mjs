/* Worldle+ daily lineup generator.
 *
 * Curates ONE pick per mode (flag / silhouette / language / food) for today,
 * loosely tied to a theme. Picks are always chosen FROM the verified datasets —
 * Claude only selects which real item appears, it never invents geography facts.
 *
 * - With ANTHROPIC_API_KEY set: Claude curates a themed lineup.
 * - Without a key (or on any failure): deterministic, seeded fallback curation.
 *
 * Output:
 *   public/daily.json          today's lineup { date, theme, blurb, modes }
 *   public/daily-archive.json  { "YYYY-MM-DD": lineup, ... } for dedup/history
 */
import { writeFileSync, readFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { COUNTRIES } from "../src/data/countries.js";
import { LANGUAGES, FOODS } from "../src/data/culture.js";

const __dir = dirname(fileURLToPath(import.meta.url));
const pubDir = join(__dir, "..", "public");
const outFile = join(pubDir, "daily.json");
const archiveFile = join(pubDir, "daily-archive.json");

const today = new Date().toISOString().slice(0, 10); // UTC date, matches midnight-UTC rollover

const COUNTRY_NAMES = COUNTRIES.map((c) => c.name);
const LANGUAGE_NAMES = LANGUAGES.map((l) => l.language);
const DISH_NAMES = FOODS.map((f) => f.dish);

/* ---------- archive / recent ---------- */
function loadArchive() {
  try { return JSON.parse(readFileSync(archiveFile, "utf8")); } catch { return {}; }
}
function recentValues(archive, modeKey, days = 8) {
  const dates = Object.keys(archive).sort().reverse().slice(0, days);
  return new Set(dates.map((d) => archive[d]?.modes?.[modeKey]).filter(Boolean));
}

/* ---------- deterministic seeded fallback ---------- */
function dayNumber() {
  const base = Date.UTC(2024, 0, 1) / 86400000;
  return Math.floor(Date.now() / 86400000 - base);
}
function pickSeeded(list, salt, recent) {
  const n = dayNumber();
  let seed = (n * 2654435761 + salt * 40503) >>> 0;
  seed = (seed ^ (seed >>> 15)) * 2246822507 >>> 0;
  seed = (seed ^ (seed >>> 13)) * 3266489909 >>> 0;
  seed = (seed ^ (seed >>> 16)) >>> 0;
  for (let i = 0; i < list.length; i++) {
    const cand = list[(seed + i) % list.length];
    if (!recent.has(cand)) return cand;
  }
  return list[seed % list.length];
}
function fallbackLineup(archive) {
  return {
    date: today,
    theme: "Daily mix",
    blurb: "A fresh spin around the globe.",
    modes: {
      flag: pickSeeded(COUNTRY_NAMES, 1, recentValues(archive, "flag")),
      silhouette: pickSeeded(COUNTRY_NAMES, 2, recentValues(archive, "silhouette")),
      language: pickSeeded(LANGUAGE_NAMES, 3, recentValues(archive, "language")),
      food: pickSeeded(DISH_NAMES, 4, recentValues(archive, "food")),
    },
    source: "seeded",
  };
}

/* ---------- Claude curation ---------- */
async function curateWithClaude(archive) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  let Anthropic;
  try { ({ default: Anthropic } = await import("@anthropic-ai/sdk")); }
  catch { console.warn("@anthropic-ai/sdk not installed — using fallback."); return null; }

  const client = new Anthropic({ apiKey });
  const recent = {
    flag: [...recentValues(archive, "flag")],
    silhouette: [...recentValues(archive, "silhouette")],
    language: [...recentValues(archive, "language")],
    food: [...recentValues(archive, "food")],
  };

  // The full verified pools go in a cached system block (stable across days).
  const system = [
    {
      type: "text",
      text:
        "You are the daily puzzle curator for Worldle+, a geography guessing game. " +
        "Each day you choose ONE item per mode from the fixed lists below, loosely tied to a theme. " +
        "You may ONLY return values that appear verbatim in these lists. You never invent countries, " +
        "languages, dishes, or facts.\n\n" +
        `COUNTRIES (for "flag" and "silhouette"):\n${COUNTRY_NAMES.join(", ")}\n\n` +
        `LANGUAGES (for "language"):\n${LANGUAGE_NAMES.join(", ")}\n\n` +
        `DISHES (for "food"):\n${DISH_NAMES.join(", ")}`,
      cache_control: { type: "ephemeral" },
    },
  ];

  const user =
    `Curate today's lineup (${today}). Pick a light theme (e.g. an idea, region, or vibe) and one ` +
    `item per mode that fits it. The four picks may differ from each other; coherence with the theme ` +
    `matters more than relating to one another.\n\n` +
    `Avoid these recently used picks where possible:\n` +
    `- flag: ${recent.flag.join(", ") || "none"}\n` +
    `- silhouette: ${recent.silhouette.join(", ") || "none"}\n` +
    `- language: ${recent.language.join(", ") || "none"}\n` +
    `- food: ${recent.food.join(", ") || "none"}\n\n` +
    `Respond with ONLY a JSON object, no prose:\n` +
    `{"theme":"...","blurb":"one short sentence","modes":{"flag":"<country>","silhouette":"<country>","language":"<language>","food":"<dish>"}}`;

  const resp = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 400,
    system,
    messages: [{ role: "user", content: user }],
  });

  const text = resp.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
  const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  const parsed = JSON.parse(json);

  // Validate every pick against the verified pools; fall back per-field if invalid.
  const fb = fallbackLineup(archive);
  const valid = (v, list) => (list.includes(v) ? v : null);
  return {
    date: today,
    theme: typeof parsed.theme === "string" ? parsed.theme : fb.theme,
    blurb: typeof parsed.blurb === "string" ? parsed.blurb : fb.blurb,
    modes: {
      flag: valid(parsed.modes?.flag, COUNTRY_NAMES) || fb.modes.flag,
      silhouette: valid(parsed.modes?.silhouette, COUNTRY_NAMES) || fb.modes.silhouette,
      language: valid(parsed.modes?.language, LANGUAGE_NAMES) || fb.modes.language,
      food: valid(parsed.modes?.food, DISH_NAMES) || fb.modes.food,
    },
    source: "claude",
  };
}

/* ---------- main ---------- */
async function main() {
  if (!existsSync(pubDir)) mkdirSync(pubDir, { recursive: true });
  const archive = loadArchive();

  let lineup;
  try {
    lineup = (await curateWithClaude(archive)) || fallbackLineup(archive);
  } catch (e) {
    console.warn("Claude curation failed, using fallback:", e.message);
    lineup = fallbackLineup(archive);
  }

  archive[today] = lineup;
  writeFileSync(outFile, JSON.stringify(lineup, null, 2) + "\n");
  writeFileSync(archiveFile, JSON.stringify(archive, null, 2) + "\n");

  console.log(`[${lineup.source}] ${today} — "${lineup.theme}"`);
  console.log("  flag:", lineup.modes.flag);
  console.log("  silhouette:", lineup.modes.silhouette);
  console.log("  language:", lineup.modes.language);
  console.log("  food:", lineup.modes.food);
}

main();
