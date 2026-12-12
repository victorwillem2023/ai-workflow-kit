#!/usr/bin/env node
// The kit's stop points, held by agent hooks instead of by the skills' wording alone (.claude/settings.json, .agents/hooks.json):
// a commit waits for the owner's own "done" and a push for the owner's own "push".
//   node workflow/scripts/stop-points.mjs --prompt       (Claude Code UserPromptSubmit) note the owner's words
//   node workflow/scripts/stop-points.mjs --tool         (Claude Code PreToolUse, Bash) refuse commit/push without that word (exit 2)
//   node workflow/scripts/stop-points.mjs --edit         (Claude Code PreToolUse, Edit/Write) refuse code in main / owner files (exit 2)
//   node workflow/scripts/stop-points.mjs --agy-prompt   (Antigravity PreInvocation) note lastUserInput on invocationNum 0; stdout {}
//   node workflow/scripts/stop-points.mjs --agy-tool     (Antigravity PreToolUse, run_command) exit 0 with { decision: "allow" } or { decision: "deny", reason }
//   node workflow/scripts/stop-points.mjs --agy-edit     (Antigravity PreToolUse, edit/write tools) exit 0 with { decision: "allow" } or { decision: "deny", reason }
//   node workflow/scripts/stop-points.mjs --status       what is noted now
// Where the owner's words are read: in Claude Code, from the chat's own transcript (`transcript_path` in the hook's input: the
// person's messages as Claude Code recorded them, never a tool's output), so a file the agent writes cannot say "done" for the
// owner. The note in git's own folder (one entry per chat) is only for agents that give no transcript (OpenCode's plugin).
// What this is: a stop for an agent that would commit by mistake or take a shortcut, not a lock against one that sets out to
// get around it with the same shell; the lock for that is on GitHub (branch protection, a required review: workflow/tools/README.md).
// A refused command says why, so the agent stops and asks; the owner's own terminal is never held.
import '../tools/lib/nowindow.mjs'; // no console window per child process on Windows (lib/nowindow.mjs): first, before anything starts one
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NOTE } from './notes.mjs';

/** How long the owner's word holds: a "done" said this morning does not commit tonight's next feature. */
export const HOLDS_MS = 3 * 60 * 60 * 1000;

// A sentence that asks, or says "when you are done", is not the owner's word; a short yes is (the skills ask and wait for it:
// /setup's "on yes, one commit", /ship's subject). The word counts only when nothing about other work follows it: "done, looks
// good" and "done, push it" count; "done reading the plan", "done with lunch" and "a commit button" do not. Quoted text never counts.
const QUESTION = /^(?:what|how|why|is|are|was|does|do|did|can|could|should|would|will|when|where|which|who|have|has)\b/;
const CONDITION = /\b(?:if|when|whenever|once|after|before|until|unless|as soon as)\b/;
const NOT = /\b(?:not|don'?t|do not|never|no|isn'?t|aren'?t|wait|hold on|stop)\b/;
const YES = /^(?:y|yes|yep|yeah|ok|okay|sure|go|go ahead|do it|please do|sounds good|lgtm|approved|yes please|ok go)(?:\s*,?\s*(?:please|thanks|thank you|go ahead|do it|commit(?: it)?))?$/;
const DONE = /\b(?:done|finish(?:ed)? it|commit(?: it| this| that| them| the change| the work)?|ship it|land it|merge it)\b/;
const PUSH = /\bpush(?:ed)?\b/;
// what may follow the word: nothing, a comma or a stop, small words, or "and" with the next stop point or other work ("finish it
// and make a card"); work that must come first ("and fix the header first", "and ... before you commit") takes it back (saidAt)
const ENDS = /^\s*(?:(?:now|then|please|thanks|thank you|already|too|here|for real|it|this|that|them)\b[\s,]*)*(?:$|[,!:)–-]|and\b|so (?:commit|ship|push)\b)/;
const PUSH_ENDS = /^\s*(?:(?:it|this|that|them|now|please|too|as well)\b[\s,]*)*(?:$|[,!:)–-]|and\b|the (?:branch|change|changes|commit|commits|work|code|session|pr)\b|to (?:origin|the remote|remote|main|github|the branch)\b)/;
const NOUN_BEFORE = /\b(?:a|an|the|this|that|my|your|each|every|last|first|one)\s*$/;
const unquoted = (text) => text.replace(/["“”][^"“”]*["“”]/g, ' ').replace(/(^|\s)'[^'\n]*'(?=[\s.,!?;]|$)/g, '$1 ');
const sentences = (text) => text.split(/(?<=[.!?;\n])/).map((s) => s.trim()).filter(Boolean);

// what may stand before the word in its part of the sentence: nothing, or a short approving lead-in ("ok,", "yes", "it's",
// "that's all", "we're", "looks", "go ahead and", "please"). A description has more in front ("mark a ride as done", "rides
// that are done", "rename the button to commit"), and that is a feature, not the owner's word.
const LEAD = /^\s*(?:(?:ok|okay|yes|yeah|yep|great|good|perfect|nice|cool|thanks|thank you|lgtm|it works|works|looks good)\b[\s,!.]*)*(?:(?:it|that|this|we|i|everything|all|the change|the feature)(?:'s|'re|'m| is| are| am)?\s+)?(?:(?:all|looks|seems|really|now|finally|totally|so)\s+)?(?:(?:please|now|then|go ahead and|you can|you may|feel free to)\s+)?(?:(?:commit|done|finish it|ship it|merge it)\s+(?:and|then|and then)\s+)?$/;

function saidIn(sentence, word, ends) {
  const plain = sentence.replace(/[.!;\s]+$/, '');
  if (sentence.endsWith('?') || QUESTION.test(plain)) return false;
  // every place the word stands, until one is the owner's word ("once it is done, commit and push" has two)
  return [...plain.matchAll(new RegExp(word.source, 'g'))].some((m) => saidAt(plain, m, ends));
}

function saidAt(plain, m, ends) {
  const before = plain.slice(0, m.index);
  if (!LEAD.test(before.split(/[,;:–-]/).pop() ?? '')) return false;
  if (/^commit/.test(m[0]) && NOUN_BEFORE.test(before)) return false; // "the commit", "a commit button": a thing, not the act
  const after = plain.slice(m.index + m[0].length);
  return ends.test(after) && !CONDITION.test(before) && !NOT.test(before.split(',').pop() ?? '')
    && !/\b(?:not|isn'?t|aren'?t) (?:yet )?done\b|\bnot finished\b/.test(plain)
    // "done, but the footer is still wrong": the rest takes it back
    && !/^[\s,;:–-]*(?:but|except|though|although|however|only|still|yet)\b|\b(?:but|except|still)\b.*\b(?:wrong|broken|off|missing|fix|change|left)\b/.test(after)
    // "finish it and fix the header first": the other work comes before the finish, so it is not the word yet
    && !/\band\b.*\b(?:first|before|beforehand)\b/.test(after)
    // "well done", "you said it was done", "I thought it was done": praise or someone else's word, not the owner's
    && !/\b(?:well|nicely|said|says|told me|thought|think|claimed|was|were)\s+(?:(?:it|that|this)\s+)?(?:(?:was|is)\s+)?$/.test(before);
}

/** What the owner's message allows: { commit, push, clear } (clear: they said wait or not yet, which takes an earlier word back). */
export function saidInPrompt(prompt) {
  const text = String(prompt ?? '').toLowerCase().replace(/[‘’]/g, "'").trim();
  // a slash command's arguments are a topic or a description (/spec let riders mark a ride as done, /ship done-button), never
  // the owner's approval: the skill asks for that, and the answer is its own message
  if (text.startsWith('/')) return { commit: false, push: false, clear: false };
  const parts = sentences(unquoted(text));
  const commit = YES.test(text.replace(/[.!\s]+$/, '')) || parts.some((s) => saidIn(s, DONE, ENDS));
  const push = parts.some((s) => saidIn(s, PUSH, PUSH_ENDS));
  const clear = !commit && !push && /^(?:wait|stop|hold on|not yet|not done|no\b|don'?t (?:commit|push)|do not (?:commit|push))/.test(text);
  return { commit, push, clear };
}

/** What a shell command would do that waits for the owner: 'commit', 'push' or null. */
export function needsWord(command) {
  const c = String(command ?? '');
  // git's own subcommand, also by its full path (/usr/bin/git, git.exe) and after any options before it (git -C <dir> -c x=y
  // commit); not the word in a path or a message
  const sub = (name) => new RegExp(`(?:^|[\\s;&|(/\\\\"'])git(?:\\.exe)?["']?(?:\\s+(?:-[Cc]\\s+\\S+|--?[\\w-]+(?:=\\S+)?))*\\s+${name}(?![\\w-])`).test(c);
  // the session script by its file or through npm (npm run session -- x --finish)
  const session = (flags) => new RegExp(`\\bsession(?:\\.mjs)?\\b[^|;&\\n]*--(?:${flags})\\b`).test(c);
  if (sub('push') || session('push') || /\bgh(?:\.exe)?\s+pr\s+merge\b/.test(c)) return 'push';
  // every git command that makes a commit: commit and merge, and cherry-pick, revert, am and rebase (stopping one is free)
  if (['commit', 'merge', 'cherry-pick', 'revert', 'am', 'rebase'].some((n) => sub(`${n}(?!\\s+--(?:abort|quit))`)) || session('finish|merge|commit-notes')) return 'commit';
  return null;
}

// the owner's own files: the sign-off record, its signers, and this script's note; each by where it lives, so a glob is judged
// by whether it could name it there
const OWN_AT = { 'SIGNOFFS.md': 'docs/company/SIGNOFFS.md', 'SIGNERS.md': 'docs/company/SIGNERS.md', 'workflow-said.json': '.git/workflow-said.json', 'levels.json': 'workflow/levels.json', 'loosened-ok.json': 'workflow/loosened-ok.json' };
const OWN = Object.keys(OWN_AT);
// a command that writes files it names (a redirect is judged by where it points: reading the record into /tmp is fine)
const WRITES = /(?:\btee\b|\bsed\s+(?:-\w*i|--in-place)|\bperl\s+-\w*i|\b(?:cp|mv|rm|truncate|dd|install|ln)\b|\b(?:write|append)File(?:Sync)?\b|\bcreateWriteStream\b|\bopen\s*\([^)]*['"][wa]|\bSet-Content\b|\bAdd-Content\b|\bOut-File\b|\bgit\s+(?:checkout|restore|apply|am)\b)/;
// one path segment of a glob as a pattern (`**` any number of segments, `*` and `?` within one; everything else literal)
const segRe = (s) => (s === '**' ? '.*' : s.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]'));

/**
 * Whether a glob could name the owner's file at `at` (its path in the project): its last segments against the file's last ones.
 * A glob of wildcards alone and no folder (a lone star or two: a code comment's, a multiplication, a CSS rule) names no file
 * of its own; `workflow/*`, `*.json` and `**` + `/levels*` do.
 */
function globNames(word, at) {
  const segs = word.replace(/\/+$/, '').split('/').filter((s, i) => s || i === 0);
  if (segs.length === 1 && /^[*?]*$/.test(segs[0])) return false;
  const file = at.split('/');
  const tail = segs.slice(-file.length);
  return new RegExp(`(?:^|/)${tail.map(segRe).join('/')}$`, 'i').test(at);
}

/** The names of the owner's files a command reaches, also through a glob (SIGN*.md, workflow-s*, workflow/*). */
function ownNamed(command) {
  const words = String(command ?? '').split(/[\s"'`;&|<>()=,]+/).filter(Boolean).map((w) => w.replace(/\\/g, '/'));
  return OWN.filter((name) => words.some((w) => (/[*?]/.test(w) ? globNames(w, OWN_AT[name]) : basename(w).toLowerCase() === name.toLowerCase())));
}

/**
 * The owner's own files, which no agent writes whatever the owner said: a shell command that writes the sign-off record, its
 * signers or this script's note (the settings deny only the Edit and Write tools there). Its reason, or null.
 */
export function ownersOnly(command) {
  const c = String(command ?? '');
  // where each redirect writes: refused when that is one of the owner's files (`grep done SIGNOFFS.md > /tmp/o` only reads it)
  const redirected = [...c.matchAll(/(?<![\d&])>>?\s*(["']?)([^\s"'`;&|<>()]+)\1/g)].map((m) => m[2]);
  const intoOwn = ownNamed(redirected.join(' '));
  const named = intoOwn.length ? intoOwn : WRITES.test(c) ? ownNamed(c) : [];
  if (!named.length) return null;
  // say what was seen: a command that only reads the file but writes another one (sed -i on a source file) is refused as well
  const seen = intoOwn.length ? 'a redirect (>) into it' : `"${c.match(WRITES)?.[0]}" and the file's name in one command`;
  if (named.includes('levels.json')) return `this command looks like it writes workflow/levels.json (it has ${seen}). That file is the owner's: how strict the gate is. If the command only reads it, run that part on its own and the write as another command; if it means to change it, propose the change and let the owner make it`;
  if (named.includes('loosened-ok.json')) return `this command looks like it writes workflow/loosened-ok.json (it has ${seen}). That file is the owner's: the rule loosenings they accepted, written by npm run gate -- --ok-loosened in their own terminal`;
  return named.includes('workflow-said.json') ? 'the stop points\' note is written only by the hook, from what the owner types'
    : `${named.join(' and ')} ${named.length === 1 ? 'is' : 'are'} written only by \`npm run signoff\`, in the owner's own terminal`;
}

/** Splits a shell command into segments on ;, &, | and newlines outside single/double quotes. */
function shellSegments(command) {
  const out = [];
  let cur = '', quote = '';
  const s = String(command ?? '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) {
      cur += ch;
      if (ch === '\\' && quote === '"' && i + 1 < s.length) cur += s[++i];
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === "'" || ch === '"') { quote = ch; cur += ch; continue; }
    if (/[;&|\n]/.test(ch)) { if (cur.trim()) out.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

const binRe = (names) => new RegExp(`^(?:"[^"]*(?:${names})(?:\\.(?:exe|cmd))?"|'[^']*(?:${names})(?:\\.(?:exe|cmd))?'|(?:[^\\s]*[/\\\\])?(?:${names})(?:\\.(?:exe|cmd))?)(?=\\s|$)`, 'i');
const GIT_CMD = binRe('git');
const NPM_CMD = binRe('npm');
const NODE_CMD = binRe('node');
const INFRA_CMD = binRe('tofu|terraform');
const PULUMI_CMD = binRe('pulumi');
const ENV_PRE = /^(?:[\w.]+=[^\s]+\s+)*/;

/**
 * Shell commands no agent may run whatever the owner said (mirrors .claude/settings.json's deny list for agents without
 * settings.json permission enforcement, such as Antigravity): skipping the push guard, force-pushing, sign-offs, --ok-loosened,
 * and applying or destroying infrastructure. Returns the reason, or null.
 */
export function deniedShell(command) {
  for (const raw of shellSegments(command)) {
    const seg = raw.replace(ENV_PRE, '');
    if (!seg) continue;
    if (GIT_CMD.test(seg)) {
      const rest = seg.replace(GIT_CMD, '');
      // parse pre-subcommand git options so a flag or "config core.hooksPath" inside a commit message or grep never triggers
      const m = /^((?:\s+(?:-[Cc]\s+(?:"[^"]*"|'[^']*'|\S+)|--?[\w-]+(?:=(?:"[^"]*"|'[^']*'|\S+))?))*)\s+([\w-]+)(.*)$/.exec(rest);
      if (m) {
        const [, opts, sub, args] = m;
        if (/(?:^|\s)-c\s+["']?core\.hooksPath\b/i.test(opts)) return 'changing git core.hooksPath is refused (it bypasses the push guard)';
        if (sub === 'config' && /\bcore\.hooksPath\b/i.test(args)) return 'changing git core.hooksPath is refused (it bypasses the push guard)';
        if (sub === 'push' && /(?:^|\s)(?:--no-verify|--force|-f)(?=\s|$)/.test(args)) return 'force-pushing or skipping the push guard (--no-verify, --force, -f) is refused';
      }
      continue;
    }
    const npmRest = NPM_CMD.test(seg) ? seg.replace(NPM_CMD, '').trim() : null;
    const nodeRest = NODE_CMD.test(seg) ? seg.replace(NODE_CMD, '').trim() : null;
    if ((npmRest && /^run\s+signoff\b/i.test(npmRest)) || (nodeRest && /\bsignoff\.mjs\b/i.test(nodeRest))) {
      return '`npm run signoff` runs only in the owner\'s own terminal';
    }
    if ((npmRest && /^run\s+gate\b[^\n]*--ok-loosened\b/i.test(npmRest)) || (nodeRest && /\bgate\.mjs\b[^\n]*--ok-loosened\b/i.test(nodeRest))) {
      return '`--ok-loosened` runs only in the owner\'s own terminal';
    }
    if ((npmRest && (/^run\s+infra-apply\b/i.test(npmRest) || /^run\s+infra-plan\b[^\n]*--allow-destroy\b/i.test(npmRest)))
      || (nodeRest && /\binfraplan\.mjs\b[^\n]*(?:--apply\b|--allow-destroy\b)/i.test(nodeRest))
      || (INFRA_CMD.test(seg) && /^\s+apply\b/i.test(seg.replace(INFRA_CMD, '')))
      || (PULUMI_CMD.test(seg) && /^\s+up\b/i.test(seg.replace(PULUMI_CMD, '')))) {
      return 'applying or destroying infrastructure runs only in the owner\'s own terminal';
    }
  }
  return null;
}

/** The verdict on a command, given what the owner said and when: { ok, why }. */
export function verdict(command, noted, now = Date.now()) {
  const mine = ownersOnly(command);
  if (mine) return { ok: false, why: `Refused: ${mine}. It is the owner's to write: tell them what it waits for, or what you would change and why (a sign-off: workflow/guides/SENSITIVE.md). (workflow/scripts/stop-points.mjs)` };
  const denied = deniedShell(command);
  if (denied) return { ok: false, why: `Refused: ${denied}. (workflow/scripts/stop-points.mjs)` };
  const word = needsWord(command);
  if (!word) return { ok: true };
  const at = noted?.[word];
  if (at && now - at <= HOLDS_MS) return { ok: true };
  const say = word === 'push' ? '"push"' : '"done" (or "commit", "finish it")';
  return { ok: false, why: `Stop point: this ${word === 'push' ? 'push' : 'commit'} waits for the owner. They have not said ${say} in this chat in the last ${HOLDS_MS / 3600000} hours. Hand the change over as the skill says and ask; do not try another way to ${word}. (workflow/scripts/stop-points.mjs)` };
}

/**
 * The verdict on an agent's Edit or Write of `file` (absolute) in a project whose main folder is `main`: null when it may, else
 * why not. Owner-only files (SIGNOFFS.md, SIGNERS.md, workflow/levels.json, workflow/loosened-ok.json, .git/workflow-said.json)
 * are refused everywhere, even in a session folder or with mainEdits. Other code is written only in a session folder; the main
 * folder takes docs and settings (notes.mjs). A file outside the main folder, one git ignores, or `session.mainEdits: true` passes.
 */
export function editVerdict(main, file, { ignored = false, mainEdits = false, worktree = '', worktrees = [] } = {}) {
  if (!file) return null;
  const norm = (p) => p.replace(/\\/g, '/').replace(/\/+$/, '');
  const at = norm(file);
  const relIn = (dir) => {
    if (!dir) return null;
    const r = norm(dir);
    return at.toLowerCase().startsWith(`${r.toLowerCase()}/`) ? at.slice(r.length + 1) : null;
  };
  if (/(?:^|\/)\.git\/workflow-said\.json$/i.test(at)) {
    return 'Refused: the stop points\' note (.git/workflow-said.json) is written only by the hook, from what the owner types. (workflow/scripts/stop-points.mjs)';
  }
  for (const dir of [...worktrees, worktree, main]) {
    const r = relIn(dir)?.toLowerCase();
    if (!r) continue;
    if (r === 'docs/company/signoffs.md' || r === 'docs/company/signers.md') return `Refused: ${relIn(dir)} is written only by \`npm run signoff\`, in the owner's own terminal. (workflow/scripts/stop-points.mjs)`;
    if (r === 'workflow/levels.json') return 'Refused: workflow/levels.json is the owner\'s (how strict the gate is). Propose the change and let the owner make it. (workflow/scripts/stop-points.mjs)';
    if (r === 'workflow/loosened-ok.json') return 'Refused: workflow/loosened-ok.json is the owner\'s (the rule loosenings they accepted, written by `npm run gate -- --ok-loosened` in their own terminal). (workflow/scripts/stop-points.mjs)';
  }
  if (!main || mainEdits || ignored) return null;
  const rel = relIn(main);
  if (!rel || NOTE.test(rel)) return null;
  return `Refused: ${rel} is code in the main folder. Code is written only in a session folder (\`node workflow/scripts/session.mjs <topic>\`, then every path under ../<prefix>-<topic>); the main folder takes docs and settings only. If you are building in this chat, write the same file under the session folder instead. (workflow/scripts/stop-points.mjs; a project that edits code here sets "session": { "mainEdits": true } in workflow/config/sessions.json)`;
}

const unescaped = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
/**
 * The owner's words in a project thread's message the platform relays: Claude Code marks the turn the person's (`origin: human`)
 * and the project's (`projectsUserTurn`), fields a tool's output cannot write, and the server's <wake> envelope holds the owner's
 * message as the trigger from the principal. Only those messages count: not one shown for context, the project assistant's,
 * another member's, or a session's <relay> note about what the owner said. null when there is none.
 */
function relayedWords(entry, text) {
  if (entry.origin?.kind !== 'human' || entry.projectsUserTurn !== true || !/^\s*<wake\b/.test(text)) return null;
  const own = [...text.matchAll(/<message\b([^>]*)>([\s\S]*?)<\/message>/g)]
    .filter(([, attrs]) => /\btrigger="true"/.test(attrs) && /\bfrom="human"/.test(attrs) && /\btrust="principal"/.test(attrs));
  return own.length ? own.map(([, , body]) => unescaped(body)).join('\n') : null;
}

/** The text a person typed, from one line of a transcript (Claude Code or Antigravity); null for anything else. */
export function typedText(entry) {
  // Antigravity's transcript: explicit user turns carry type 'USER_INPUT' and source 'USER_EXPLICIT', with the text in <USER_REQUEST>
  if (entry?.type === 'USER_INPUT') {
    if (entry.source !== 'USER_EXPLICIT' || typeof entry.content !== 'string') return null;
    const req = /<USER_REQUEST>\r?\n?([\s\S]*?)\r?\n?<\/USER_REQUEST>/.exec(entry.content);
    return req ? req[1].trim() : entry.content.trim();
  }
  if (entry?.type !== 'user' || entry.message?.role !== 'user') return null;
  // what the harness writes as a user turn: a summary after /compact, a subagent's own chat, meta lines
  if (entry.isMeta || entry.isCompactSummary || entry.isSidechain || entry.isVisibleInTranscriptOnly) return null;
  // Claude Code says who made each user turn: { kind: 'human' } for the person, 'task-notification' and others for the harness
  if (entry.origin && entry.origin.kind !== 'human') return null;
  const c = entry.message.content;
  if (Array.isArray(c) && c.some((b) => b?.type === 'tool_result')) return null;
  const text = typeof c === 'string' ? c : Array.isArray(c) ? c.filter((b) => b?.type === 'text').map((b) => b.text ?? '').join('\n') : '';
  if (/^\s*<(?:wake|relay)\b/.test(text)) return relayedWords(entry, text);
  // a slash command the person typed is recorded as its name and arguments: what they typed was "/name args"
  const name = /<command-name>\/?([\w:-]+)<\/command-name>/.exec(text)?.[1];
  if (name) return `/${name} ${/<command-args>([\s\S]*?)<\/command-args>/.exec(text)?.[1] ?? ''}`.trim();
  return /^\s*<(?:command-|local-command|system-reminder|task-notification|user-prompt-submit-hook|bash-)/.test(text)
    || /^\s*(?:This session is being continued from a previous conversation|Caveat: The messages below)/.test(text) ? null : text;
}

/** A short fingerprint of what someone typed (spaces and case aside), as the prompt hook notes it and the tool hook checks it. */
export const typedPrint = (text) => createHash('sha256').update(String(text ?? '').toLowerCase().replace(/\s+/g, ' ').trim()).digest('hex').slice(0, 20);

/**
 * What the owner said in a transcript (JSONL text), as the note would hold it: { commit, push } times, a "wait" clearing them.
 * Only the person's own turns count: the ones Claude Code marks `origin: human`, or, in a transcript without that mark, the ones
 * the prompt hook saw (`typed`: the fingerprints it noted; it runs on what the person types and on nothing else). A summary, a
 * task notice or a hook's message in the transcript can never say "done" for them.
 */
export function notedFromTranscript(jsonl, typed = new Set()) {
  let noted = {};
  for (const line of String(jsonl ?? '').split('\n')) {
    if (!line.trim()) continue;
    let entry;
    try { entry = JSON.parse(line); } catch { continue; }
    const text = typedText(entry);
    // the harness's own mark that the person typed it is enough (Claude Code origin: human, Antigravity USER_EXPLICIT; the recorded
    // text can differ from what the prompt hook saw: an image, an @file); a turn without that mark needs its fingerprint
    const human = entry.origin?.kind === 'human' || (entry.type === 'USER_INPUT' && entry.source === 'USER_EXPLICIT');
    if (text == null || !(human || typed.has(typedPrint(text)))) continue;
    const at = Date.parse(entry.timestamp ?? entry.created_at ?? '') || 0;
    const said = saidInPrompt(text); // a slash command ("/ship done-button") is never the word: saidInPrompt says so
    if (said.clear) noted = {};
    if (said.commit) noted.commit = at;
    if (said.push) noted.push = at;
  }
  return noted;
}

const noteFile = (cwd) => {
  try { return join(resolve(cwd, execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()), 'workflow-said.json'); } catch { return null; }
};
const readNote = (file) => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return {}; } };

/** Whose word it is: the chat (its session id), else the folder; one chat's "done" never commits another chat's work. */
export function noteKey(input, cwd) {
  if (input?.session_id) return `session:${input.session_id}`;
  try {
    return `folder:${execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()}`;
  } catch { return `folder:${resolve(cwd)}`; }
}

/** The note after the owner's message: their words set, a "wait" clears, and notes older than the hold are dropped. */
export function nextNote(all, key, said, now = Date.now(), print = null) {
  const fresh = (v) => Math.max(v.commit ?? 0, v.push ?? 0, ...(v.typed ?? []).map((t) => t.at ?? 0)) > now - HOLDS_MS;
  const kept = Object.fromEntries(Object.entries(all ?? {}).filter(([, v]) => v && typeof v === 'object' && fresh(v)));
  // what the person typed, by its fingerprint, for the tool hook to check the transcript against (the last few hours, at most 200)
  const typed = [...(kept[key]?.typed ?? []).filter((t) => t.at > now - HOLDS_MS), ...(print ? [{ h: print, at: now }] : [])].slice(-200);
  const words = said.clear ? {} : { commit: kept[key]?.commit, push: kept[key]?.push, ...(said.commit ? { commit: now } : {}), ...(said.push ? { push: now } : {}) };
  const mine = Object.fromEntries(Object.entries({ ...words, ...(typed.length ? { typed } : {}) }).filter(([, v]) => v != null));
  if (Object.keys(mine).length) kept[key] = mine; else delete kept[key];
  return kept;
}

function worktreesOf(dirs) {
  for (const d of dirs) {
    if (!d || !existsSync(d)) continue;
    try {
      const out = execFileSync('git', ['worktree', 'list', '--porcelain'], { cwd: d, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      const list = out.split(/\r?\n/).filter((l) => l.startsWith('worktree ')).map((l) => l.slice('worktree '.length).trim()).filter(Boolean);
      if (list.length) return list;
    } catch { /* try next candidate directory */ }
  }
  return [];
}

function checkEdit(cwd, target) {
  if (!target) return null;
  const file = resolve(cwd, target);
  // try cwd, the hook's own repo root (in case input.cwd is a multi-repo parent folder), and the target file's existing ancestor
  const hookRoot = basename(process.cwd()) === '.agents' ? resolve(process.cwd(), '..') : process.cwd();
  let ancestor = resolve(file, '..');
  while (ancestor && !existsSync(ancestor)) { const p = resolve(ancestor, '..'); if (p === ancestor) break; ancestor = p; }
  const worktrees = worktreesOf([cwd, hookRoot, ancestor]);
  const main = worktrees[0] ?? null;
  if (!main) return editVerdict('', file); // still catches .git/workflow-said.json outside any discovered repo
  const hasSessions = existsSync(join(main, 'workflow', 'scripts', 'session.mjs'));
  let mainEdits = !hasSessions;
  if (hasSessions) {
    // read here, not through lib/config.mjs: the hook loads nothing it can do without, since a hook that cannot start lets
    // everything through (mainEdits has no kit default, so the project's own file is the whole answer)
    for (const at of ['workflow/config/sessions.json', 'workflow/config.json']) {
      try { mainEdits = JSON.parse(readFileSync(join(main, at), 'utf8')).session?.mainEdits === true; break; } catch { /* the next, else the default */ }
    }
  }
  let ignored = false;
  try { execFileSync('git', ['check-ignore', '-q', file], { cwd: main, stdio: 'ignore' }); ignored = true; } catch { /* not ignored, or outside */ }
  return editVerdict(main, file, { ignored, mainEdits, worktrees });
}

// Antigravity's PreToolUse must answer with a decision: {} is taken as a refusal. "allow" still leaves its own approval rules in force
const AGY_ALLOW = { decision: 'allow' };
const agyReply = (obj) => { process.stdout.write(`${JSON.stringify(obj)}\n`); process.exit(0); };

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  let mode = process.argv[2];
  const agy = mode === '--agy-prompt' || mode === '--agy-tool' || mode === '--agy-edit';
  let input = {};
  try { input = mode === '--status' ? {} : JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { /* no input: nothing to hold */ }
  // the folder the agent says the command runs in, else the hook's own (Antigravity runs hooks from .agents/, so step up when cwd is omitted)
  const cwd = input.cwd && existsSync(input.cwd) ? input.cwd : agy && basename(process.cwd()) === '.agents' ? resolve(process.cwd(), '..') : process.cwd();
  if (mode === '--codex') {
    const refuse = (why) => { process.stderr.write(why + '\n'); process.exit(2); };
    if (!input.session_id) refuse('Missing Codex session id.');
    if (input.hook_event_name === 'UserPromptSubmit') {
      mode = '--prompt';
      // Skill arguments are topics, never approval. Store only the session note.
      if (/^\s*\$/.test(input.prompt)) input.prompt = '/skill';
    } else if (input.tool_name === 'apply_patch') {
      const paths = [...String(input.tool_input?.command).matchAll(/^[ \t]*\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/gm)];
      if (!paths.length) refuse('Unable to verify Codex patch paths.');
      for (const [, path] of paths) {
        const why = checkEdit(cwd, path.trim());
        if (why) refuse(why);
      }
      process.exit(0);
    } else if (input.tool_name === 'Bash' && typeof input.tool_input?.command === 'string') {
      mode = '--tool';
      // Codex rollouts differ from Claude transcripts. Use the UserPromptSubmit note for this session.
      delete input.transcript_path;
    } else refuse('Unsupported Codex hook input.');
  }
  if (mode === '--edit' || mode === '--agy-edit') {
    const args = agy ? (input.toolCall?.args ?? {}) : (input.tool_input ?? {});
    const target = agy ? (args.Path ?? args.TargetFile ?? args.file_path ?? args.path) : (args.file_path ?? args.notebook_path);
    const why = checkEdit(cwd, target);
    if (agy) agyReply(why ? { decision: 'deny', reason: why } : AGY_ALLOW);
    if (why) { process.stderr.write(`${why}\n`); process.exit(2); }
    process.exit(0);
  }
  // Antigravity PreInvocation fires on every model call in a turn; only invocation 0 carries a new user turn
  if (mode === '--agy-prompt' && input.invocationNum != null && input.invocationNum !== 0) agyReply({});
  const file = noteFile(cwd) ?? noteFile(process.cwd());
  if (!file) { if (agy) agyReply(mode === '--agy-tool' ? AGY_ALLOW : {}); process.exit(0); } // not in a git repository: nothing to hold
  const all = existsSync(file) ? readNote(file) : {};
  const key = noteKey(agy ? { session_id: input.conversationId } : input, cwd);
  if (mode === '--prompt' || mode === '--agy-prompt') {
    const prompt = agy ? input.lastUserInput : input.prompt;
    if (!agy || (typeof prompt === 'string' && prompt.trim())) {
      // every message is noted by its fingerprint (the tool hook counts only those in the transcript); its words, when it has some
      writeFileSync(file, `${JSON.stringify(nextNote(all, key, saidInPrompt(prompt), Date.now(), typedPrint(prompt)))}\n`);
    }
    if (agy) agyReply({});
    process.exit(0);
  }
  if (mode === '--tool' || mode === '--agy-tool') {
    // Claude Code & Antigravity: the owner's words from the chat's transcript; another agent (no transcript): the note its hook/plugin wrote
    const tpath = agy ? input.transcriptPath : input.transcript_path;
    const transcript = tpath && existsSync(tpath) ? readFileSync(tpath, 'utf8') : null;
    const typed = new Set((all[key]?.typed ?? []).map((t) => t.h));
    const command = agy ? (input.toolCall?.args?.CommandLine ?? input.toolCall?.args?.command) : input.tool_input?.command;
    const v = verdict(command, transcript != null ? notedFromTranscript(transcript, typed) : all[key]);
    if (agy) agyReply(v.ok ? AGY_ALLOW : { decision: 'deny', reason: v.why });
    if (!v.ok) { process.stderr.write(`${v.why}\n`); process.exit(2); }
    process.exit(0);
  }
  if (mode === '--status') {
    const age = (t) => (t ? `${Math.round((Date.now() - t) / 60000)} minutes ago` : 'not said');
    const rows = Object.entries(all).map(([k, v]) => `${k}: commit ${age(v?.commit)}; push ${age(v?.push)}`);
    console.log(`${rows.length ? rows.join('\n') : 'nothing noted'}\n(each holds ${HOLDS_MS / 3600000} hours, for its own chat only; in Claude Code and Antigravity the hook reads the chat's transcript instead)`);
    process.exit(0);
  }
  console.error('usage: node workflow/scripts/stop-points.mjs --prompt | --tool | --edit | --agy-prompt | --agy-tool | --agy-edit | --status');
  process.exit(1);
}
