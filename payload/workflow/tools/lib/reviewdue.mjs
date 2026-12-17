// Whether a change asks for a fresh review, and whether a session with no spec has outgrown the light route (no I/O here; the
// gate's --ship prints the review: line, every gate run the outgrew: line). The size of the change decides beside its label:
// a third of the cards have no effort label and others carry the wrong one, so the label alone missed most big changes.

const n = (x) => Number(x).toLocaleString('en-US');
const files = (k) => `${n(k)} file${k === 1 ? '' : 's'}`;
/** "1,132 lines in 12 files". */
export const sizeWords = (size) => `${n(size.lines)} line${size.lines === 1 ? '' : 's'} in ${files(size.files)}`;

/** The size of a change from its parsed numstat ([{ file, lines }], lib/shipped.mjs parseNumstat): { lines, files }. */
export function changeSize(rows) {
  const counted = rows.filter((r) => r.lines > 0);
  return { lines: counted.reduce((t, r) => t + r.lines, 0), files: counted.length };
}

/** A threshold in words: "800 lines or 25 files", "500 lines", "30 files". */
const atWords = (at) => [at.lines != null && `${n(at.lines)} lines`, at.files != null && files(at.files)].filter(Boolean).join(' or ');

/** True when the size reaches the threshold ({ lines, files }, either one is enough); never with no threshold. */
export const over = (size, at) => Boolean(at) && ((at.lines != null && size.lines >= at.lines) || (at.files != null && size.files >= at.files));

/** Whether the spec's "Security triggers" section answers yes anywhere (a "...? yes" line). */
export function securityYes(spec) {
  const part = /^##\s*Security triggers[^\n]*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/m.exec(String(spec ?? ''))?.[1] ?? '';
  // "? yes" answers; the template's own "? yes/no" is not an answer yet
  return part.split('\n').some((l) => /\?\s*\**\s*yes\b(?!\s*\/)/i.test(l));
}

/**
 * Whether a fresh review is due: { due, why: [reason] }. `label`: the card's effort label is reviewed by the phase's rule
 * (lib/levels.mjs needs); `at`: the size from which any change is reviewed (levels.reviewAt; none: the label alone);
 * `back`: changed files that keep coming back (lib/shipped.mjs comingBack); `security`: the spec's triggers say yes;
 * `sensitive`: changed files under sensitive.paths.
 */
export function reviewDue({ size, effort = null, label = false, at = null, back = [], security = false, sensitive = [], names = [], shared = [] }) {
  const why = [];
  // Unknown extensions can carry behaviour. Limit the exemption to ordinary prose and styles.
  if (shared.length) why.push('shared rule or interface: ' + shared.slice(0, 3).join(', '));
  else if (names.some(f => !/\.(md|txt|rst|css|scss|less)$/i.test(f) || /(^|\/)(workflow|\.claude|\.agents)\/|(^|\/)(AGENTS|CLAUDE)\.md$/i.test(f)))
    why.push('changes executable code, tests, configuration or a functional asset');
  if (over(size, at)) why.push(`${sizeWords(size)}, from ${atWords(at)} a change is reviewed`);
  if (label) why.push(`a ${effort ?? 'medium'} card${effort ? '' : ' (no effort label: counts as medium)'}`);
  if (back.length) why.push(`it changes ${back.slice(0, 3).join(', ')}${back.length > 3 ? ` and ${back.length - 3} more` : ''}, which keep${back.length === 1 ? 's' : ''} coming back`);
  if (security) why.push("the spec's security triggers say yes");
  if (sensitive.length) why.push(`${sensitive.slice(0, 3).join(', ')} ${sensitive.length === 1 ? 'is' : 'are'} sensitive`);
  return { due: why.length > 0, why };
}

/** The gate's one line: "review: due (...; the label says medium)" or "review: not due (...)". */
export function reviewLine(result, { size, effort = null } = {}) {
  const label = effort ? `the label says ${effort}` : 'no effort label';
  return result.due
    ? `review: due (${result.why.join('; ')}; ${label})`
    : `review: not due (${sizeWords(size)}; ${label})`;
}

/**
 * The line when a session with no spec has outgrown the light route: over the size, a source file deleted, or a dependency
 * taken out. null when it has a spec or none of those holds. Advice only: it never fails the gate.
 */
export function outgrewLine({ size, at, spec = false, deleted = [], removed = [] }) {
  if (spec) return null;
  const what = [];
  if (over(size, at)) what.push(sizeWords(size));
  if (deleted.length) what.push(`${deleted.slice(0, 2).join(', ')}${deleted.length > 2 ? ` and ${deleted.length - 2} more` : ''} deleted`);
  if (removed.length) what.push(`${removed.join(', ')} taken out of the dependencies`);
  return what.length ? `outgrew: ${what.join(', ')} and no spec: say the plan to the owner before going on (/work, step 3)` : null;
}
