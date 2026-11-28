// The step back is a stop (/work step 1): a part that keeps coming back gets its reshape before the next fix there. The owner
// may skip it for one card with a written reason (board --skip-step-back <n> "<why>"): kept on the card as a comment and here,
// in git's common folder (workflow-stepback-skips.jsonl, a line each), so --show says it was skipped and npm run health counts
// the skips. No commit, one file for every session folder.
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const FILE = 'workflow-stepback-skips.jsonl';

/** The skips in a file's text, oldest first: [{ at, card, part, reason }]. */
export const parseSkips = (text) => String(text ?? '').split(/\r?\n/).flatMap((l) => { try { const r = JSON.parse(l); return r?.card && r.reason ? [r] : []; } catch { return []; } });

/** The owner's skip for this card, the latest, or null. */
export const skipOf = (skips, card) => skips.findLast((s) => s.card === Number(card)) ?? null;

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
/** Keeps one skip. */
export function addSkip(root, { card, part = null, reason, at = new Date() }) {
  const f = fileOf(root);
  if (f) appendFileSync(f, JSON.stringify({ at: new Date(at).toISOString(), card: Number(card), part, reason }) + '\n');
}
