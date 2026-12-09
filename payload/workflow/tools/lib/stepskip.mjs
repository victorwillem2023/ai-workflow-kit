// The step back is a stop (/work step 1): a part that keeps coming back gets its reshape before the next fix there. The owner
// may skip it with a written reason (board --skip-step-back <n> "<why>"), at most MAX_SKIPS times a part before its shape is
// looked at (the short round, then anatomy --kept or a reshape card): kept on the card as a comment and here,
// in git's common folder (workflow-stepback-skips.jsonl, a line each), so --show says it was skipped and npm run health counts
// the skips. No commit, one file for every session folder. A shape the owner kept after the short round (anatomy --kept) is
// kept there too ({ at, part, short: true }): after a skip or a kept shape a part stays quiet (quietParts) until a new repair.
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const FILE = 'workflow-stepback-skips.jsonl';

/** The skips in a file's text, oldest first: [{ at, card, part, reason }]. */
export const parseSkips = (text) => String(text ?? '').split(/\r?\n/).flatMap((l) => { try { const r = JSON.parse(l); return r?.card && r.reason ? [r] : []; } catch { return []; } });

/** The owner's skip for this card, the latest, or null. */
export const skipOf = (skips, card) => skips.findLast((s) => s.card === Number(card)) ?? null;

/** The times a part was looked at or let go, from the same text: the skips and the kept shapes ({ at, part, card }), oldest first. */
export const parseSeen = (text) => String(text ?? '').split(/\r?\n/).flatMap((l) => { try { const r = JSON.parse(l); return r?.part && r.at && (r.reason || r.short) ? [{ at: r.at, part: r.part, card: r.card ?? null }] : []; } catch { return []; } });

/** A part as the step back and the records name it, case and slashes aside: an area's name or a file's path. */
export const partKey = (part) => String(part ?? '').replace(/^area:\s*/i, '').replace(/\\/g, '/').trim().toLowerCase();
/** A ship that repairs: a bug, or a code health one (its area: the project's health label, board.health). */
const repairs = (r, health) => r.type === 'bug' || (r.areas ?? []).some((a) => partKey(a) === partKey(health));
/** Whether a ship touches a part: its area (named without "area:") or a file it changed. */
const touches = (r, key) => [...(r.files ?? []), ...(r.areas ?? [])].some((p) => partKey(p) === key);

/**
 * The parts the step back stays quiet on (as partKey names them): skipped by the owner or kept after the short round (`seen`,
 * parseSeen), with no repair (a bug or code health ship from shipped.jsonl, or a closed bug card as { at, type: 'bug', areas },
 * `records`) touching the part after the last of those. The card it was for is no news: a skip names it and is left out; a
 * kept shape names none, so the first repair after it (the card at hand) is let through and the second speaks. A repair is
 * known by its cards, else its topic: a bug shipped without --card and its card closed by hand count as two. Asking again after
 * every card on a part the owner just looked at teaches the owner to skip it; a new repair there is news, so it speaks again.
 */
export function quietParts(seen, records, { health = 'area: Code health' } = {}) {
  const last = new Map();
  const time = (at) => Date.parse(at ?? '') || 0;
  for (const s of seen) { const k = partKey(s.part); if (!last.has(k) || time(s.at) >= last.get(k).at) last.set(k, { at: time(s.at), card: s.card }); }
  // each repair once, by its card (a shipped bug and its closed card are one) or its topic
  const whose = (r) => (r.cards?.length ? r.cards.map(Number) : [r.topic ?? r.at]);
  return new Set([...last].filter(([k, { at, card }]) => {
    // a ship of the skip's card is that card, whatever else shipped with it
    const news = records.filter((r) => repairs(r, health) && time(r.at) > at && touches(r, k) && !(card != null && (r.cards ?? []).map(Number).includes(card)));
    const after = new Set(news.flatMap(whose));
    return after.size <= (card == null ? 1 : 0);
  }).map(([k]) => k));
}

/** How many times a part's step back may be skipped before its shape is looked at: then the next card there waits for it. */
export const MAX_SKIPS = 3;

/**
 * The cards whose step back on one part was skipped since its shape was last looked at, oldest first, the latest skip each
 * (a second skip of a card, a better reason, is the same card): from the file's text. A kept shape (anatomy --kept) and a
 * code health ship touching the part (a reshape, from shipped.jsonl: `records`) start the count again.
 */
export function skipsSinceLook(text, part, records = [], { health = 'area: Code health' } = {}) {
  const key = partKey(part);
  const time = (at) => Date.parse(at ?? '') || 0;
  const reshaped = Math.max(0, ...records.filter((r) => r.type !== 'bug' && repairs(r, health) && touches(r, key)).map((r) => time(r.at)));
  const out = new Map();
  for (const l of String(text ?? '').split(/\r?\n/)) {
    let r;
    try { r = JSON.parse(l); } catch { continue; }
    if (!r?.part || partKey(r.part) !== key) continue;
    if (r.short) out.clear();
    else if (r.card && r.reason && time(r.at) > reshaped) { out.delete(Number(r.card)); out.set(Number(r.card), r); }
  }
  return [...out.values()];
}

/** The skips of the last `days` days, newest first. */
export const recentSkips = (skips, { days = 56, now = new Date() } = {}) => skips.filter((s) => now - new Date(s.at) <= days * 864e5).reverse();

const fileOf = (root) => {
  try { return join(resolve(root, execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }).trim()), FILE); } catch { return null; }
};
/** The skips kept for this project ([] when none). */
export function readSkips(root) {
  const f = fileOf(root);
  try { return f ? parseSkips(readFileSync(f, 'utf8')) : []; } catch { return []; }
}
/** The skips and kept shapes for this project ([] when none). */
export function readSeen(root) {
  const f = fileOf(root);
  try { return f ? parseSeen(readFileSync(f, 'utf8')) : []; } catch { return []; }
}
/** The skips of one part since its shape was last looked at, for this project (skipsSinceLook). */
export function readSkipsSinceLook(root, part, records = [], o = {}) {
  const f = fileOf(root);
  try { return f ? skipsSinceLook(readFileSync(f, 'utf8'), part, records, o) : []; } catch { return []; }
}
/** Keeps that the owner kept a part's shape after its short round (anatomy --kept): the step back stays quiet there until a new repair. Whether it was kept. */
export function addShortRound(root, { part, at = new Date() }) {
  const f = fileOf(root);
  if (!f || !part) return false;
  appendFileSync(f, JSON.stringify({ at: new Date(at).toISOString(), part, short: true }) + '\n');
  return true;
}
/** Keeps one skip. */
export function addSkip(root, { card, part = null, reason, at = new Date() }) {
  const f = fileOf(root);
  if (f) appendFileSync(f, JSON.stringify({ at: new Date(at).toISOString(), card: Number(card), part, reason }) + '\n');
}
