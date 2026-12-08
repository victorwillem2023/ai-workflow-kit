// The project's main branch: `git.main` in workflow/config/project.json ("trunk", "master", "develop"), else main. The gate, the sessions,
// the retro and the stage read it from here, so a project whose main branch has another name works the same way.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readConfig } from './config.mjs';

function mainBranch() {
  try {
    const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return readConfig(root).git?.main || 'main';
  } catch {
    return 'main';
  }
}

/** The main branch's name, and its copy on origin. */
export const MAIN = mainBranch();
export const ORIGIN_MAIN = `origin/${MAIN}`;

/**
 * Where this change starts (`git(...args)` gives git's answer, null when it fails). On a branch: where it left main, the local
 * one or GitHub's copy, whichever is newer, so neither finished work waiting on the local main for a push nor what others pushed
 * since is counted as this change. On main itself: where it left GitHub's copy, so the change is what is not pushed yet.
 * Each falls back to the other; null when neither is there.
 */
export function changeBase(git, { main = MAIN, origin = `origin/${main}` } = {}) {
  const fromOrigin = git('merge-base', 'HEAD', origin);
  if (git('rev-parse', '--abbrev-ref', 'HEAD') === main) return fromOrigin ?? git('merge-base', 'HEAD', main);
  const fromMain = git('merge-base', 'HEAD', main);
  if (!fromMain || !fromOrigin) return fromMain ?? fromOrigin;
  // the newer one: the one the other comes before (git says so with no output, '' and not null)
  return git('merge-base', '--is-ancestor', fromOrigin, fromMain) !== null ? fromMain : fromOrigin;
}
