// The end-state line of an approved spec: every plan says what the best version is before it picks one (/spec step 2). A spec
// whose "End state:" line is missing, empty or still the template's placeholder fails; a spec that is a step toward the end
// state but says neither a card nor "no card" for the rest gets an advice line. Specs not yet approved are still being written: not read. Pure.

/** The text after "End state:", or null when the spec has no such line. */
export function endStateOf(spec) {
  const m = /^End state:[ \t]*(.*)$/m.exec(String(spec ?? ''));
  return m ? m[1].trim() : null;
}

/** The text after "On the phone:", or null when the spec has no such line. */
export const phoneLineOf = (spec) => /^On the phone:[ \t]*(.*)$/m.exec(String(spec ?? ''))?.[1].trim() ?? null;

/** True when the spec says the owner approved it ("Owner approval: approved on ..."). */
export const isApproved = (spec) => /^Owner approval:\s*approved\b/im.test(String(spec ?? ''));

/** A line still as the template wrote it: empty, or the best version itself still in <angle brackets>. */
const unfilled = (line) => !line || /^<[^>]*>/.test(line) || /^\.?$/.test(line.replace(/This spec:.*$/i, '').trim());

/**
 * { fails, advice } for the approved specs given as [name, text] pairs: a missing or unfilled End state line fails; a spec
 * that is "a step" toward it with no card number (#n) for the rest is advice.
 */
export function endStateProblems(specs) {
  const fails = []; const advice = [];
  for (const [name, text] of specs) {
    if (!isApproved(text)) continue;
    const line = endStateOf(text);
    if (line == null || unfilled(line)) {
      fails.push(`workflow/specs/${name}: the "End state:" line is ${line == null ? 'missing' : 'empty'}: say the best version in one sentence, and whether this spec is it or a step toward it (.claude/skills/spec/SKILL.md, step 2)`);
      continue;
    }
    const thisSpec = /This spec:(.*)$/i.exec(line)?.[1] ?? '';
    // the rest becomes a card only on the owner's yes (/spec step 4): its number, or "no card", on the line
    if (/\bstep\b/i.test(thisSpec) && !/#\d+|\bno card\b/i.test(thisSpec)) {
      advice.push(`advice: workflow/specs/${name} is a step toward its end state and does not say what becomes of the rest: ask the owner whether it becomes a card, then put its number, or "no card", on the End state line`);
    }
  }
  return { fails, advice };
}

/**
 * The "On the phone:" line of the approved specs, when people use the product on a phone: { fails, advice }. Left as the
 * template wrote it (empty, or in <angle brackets>) fails: the plan says what the phone shows before anything is built, so the
 * phone's view is not built a second time. A spec without the line (written before the template had it) gets an advice line.
 */
export function phoneLineProblems(specs, phone) {
  const fails = []; const advice = [];
  if (!phone) return { fails, advice };
  for (const [name, text] of specs) {
    if (!isApproved(text)) continue;
    const line = phoneLineOf(text);
    if (line == null) advice.push(`advice: workflow/specs/${name} has no "On the phone:" line: say what the phone shows of this change before it is built (the spec template has the line)`);
    else if (!line || /^<[^>]*>/.test(line)) fails.push(`workflow/specs/${name}: the "On the phone:" line is empty: say what the phone shows of this change, what it leaves off and why, or "the same as on the computer" (.claude/skills/spec/SKILL.md)`);
  }
  return { fails, advice };
}
