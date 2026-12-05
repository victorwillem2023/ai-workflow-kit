// The project's names for the pages the owner reads (workflow/names.json): a file, a part (its folder), a setting or a
// yes-or-no function to the words the owner reads for it, at most four, no brackets and no comma.
// A name is said like a noun, because the page puts it at the start of a sentence ("Map around the start now goes from
// 3 km to 10 km"): "Map around the start", not a caption like "Map loaded round start".
//   { "src/web/controller/warm-map.ts": "The map warmer", "src/service": "Planning service",
//     "WARM_WAIT_MS": "Pause before loading", "isBike": "Bike rides" }
// The builder adds the ones a hand-over asks for (picture.mjs --built lists them); they stay, so the next change reuses
// them and the owner learns one vocabulary.

export const NAMES_FILE = 'workflow/names.json';
export const MAX_NAME_WORDS = 4;

/** What is wrong with a name, or '' when it fits: at most four words, no bracket, no comma. */
export function nameProblem(t) {
  const n = (String(t ?? '').match(/\S+/g) ?? []).length;
  if (!n) return 'is empty';
  if (n > MAX_NAME_WORDS) return 'has ' + n + ' words, at most ' + MAX_NAME_WORDS;
  if (/[()[\]{},;]/.test(t)) return 'has a bracket or a comma';
  return '';
}

/** The names file as read: { names: Map key -> name, problems: [line] }. No file: no names. A name that does not fit is
 * still used (never cut), and said. */
export function readNames(text) {
  const names = new Map(), problems = [];
  if (text == null) return { names, problems };
  let o;
  // a byte-order mark first (PowerShell 5.1 writes one) is no part of the JSON
  try { o = JSON.parse(String(text).replace(/^\u{FEFF}/u, '')); } catch (e) { problems.push(NAMES_FILE + ' is not JSON: ' + String(e.message).split('\n')[0]); return { names, problems }; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) { problems.push(NAMES_FILE + ' is not { "key": "name", ... }'); return { names, problems }; }
  for (const [k, v] of Object.entries(o)) {
    if (typeof v !== 'string') { problems.push('"' + k + '": its name is not text'); continue; }
    const p = nameProblem(v);
    if (p) problems.push('"' + k + '": "' + v + '" ' + p);
    // an empty name is no name: the fallbacks stay, and the hand-over asks again
    if (v.trim()) names.set(k, v.trim());
  }
  return { names, problems };
}

/** A text that may stand as a name: itself when it fits, else ''. */
export const asName = (t) => (t && !nameProblem(t) ? t : '');
