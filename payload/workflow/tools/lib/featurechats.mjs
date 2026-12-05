// What the chats that worked on one feature say, read from Claude Code's own records (lib/sessionfiles.mjs) and counted by
// lib/chatwork.mjs: shipped.mjs --record keeps it, and the hand-over says the third round from it. Reads only.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { chatWork } from './chatwork.mjs';
import { shippedRecords } from './codestate.mjs';
import { recordFiles } from './sessionfiles.mjs';

const gitOut = (cwd, ...a) => { try { return execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }).trim(); } catch { return ''; } };

/** When session `topic` started: the oldest line of its branch's own history ("<topic>@{<date>}", the newest first); null when unknown. */
export function sessionStart(main, topic) {
  return /\{(.+)\}/.exec(gitOut(main, 'reflog', 'show', '--date=iso-strict', '--format=%gd', topic).split('\n').filter(Boolean).at(-1) ?? '')?.[1] ?? null;
}

/**
 * What the chats that worked on a feature say (lib/chatwork.mjs): { tokens, tokenParts, turns, chatTurns, tokensWhy, rounds, reviewed }. `main`: the main
 * folder; `dir`: the session folder; `since`: when it started (a Date; 30 days back without one).
 */
export function featureChats(main, { topic, dir, cards = [], prefix, since = null }) {
  const from = since ?? new Date(Date.now() - 30 * 86_400_000);
  // the other session folders: those there now (git's list) and those of the features shipped before (their folders are gone)
  const there = gitOut(main, 'worktree', 'list', '--porcelain').split('\n').filter((l) => l.startsWith('worktree ')).map((l) => basename(l.slice(9).trim()));
  const others = [...new Set([...there.filter((n) => n !== basename(main)), ...shippedRecords(main).map((r) => `${prefix}-${r.topic}`)])];
  const chats = recordFiles(main, from).map((f) => {
    const lines = [];
    for (const text of readFileSync(f, 'utf8').split('\n')) { if (/"type":\s*"(assistant|user)"/.test(text)) try { lines.push(JSON.parse(text)); } catch { /* a line being written */ } }
    return { side: /[\\/]subagents[\\/]/.test(f), lines };
  });
  return chatWork(chats, { topic, folder: basename(dir), others, prefix, dir, cards, since: from, until: new Date() });
}
