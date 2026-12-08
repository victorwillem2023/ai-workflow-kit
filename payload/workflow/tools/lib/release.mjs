// A release of a package other apps use (project.surfaces: package): the next version, the version line rewritten in
// package.json and package-lock.json, and for each app that uses it the line in its package.json to change. No I/O here.

const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** The version after `v` for "patch", "minor" or "major", or `kind` itself when it is a version (x.y.z) above `v`; else null. */
export function nextVersion(v, kind) {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(String(v ?? ''));
  if (/^\d+\.\d+\.\d+$/.test(kind ?? '')) {
    const [x, y] = [kind, m?.[0] ?? '0.0.0'].map((s) => s.split('.').map(Number));
    const above = (x[0] - y[0] || x[1] - y[1] || x[2] - y[2]) > 0;
    return above ? kind : null;
  }
  if (!m) return null;
  const [a, b, c] = m.slice(1).map(Number);
  return { patch: `${a}.${b}.${c + 1}`, minor: `${a}.${b + 1}.0`, major: `${a + 1}.0.0` }[kind] ?? null;
}

/**
 * package.json or package-lock.json text with the package's own version set to `to`, the rest as it was: the first "version"
 * (the file's own, whatever stands between it and the name) and, in a lock file, the one of its packages[""] entry.
 * The caller reads the file back to check it took.
 */
export function withVersion(text, from, to) {
  const v = `("version"\\s*:\\s*")${esc(from)}"`;
  return text.replace(new RegExp(v), `$1${to}"`).replace(new RegExp(`("packages"\\s*:\\s*\\{\\s*""\\s*:\\s*\\{[\\s\\S]*?)${v}`), `$1$2${to}"`);
}

/**
 * The lines of an app's package.json that take this package, each with what it becomes for version `to`: [{ dep, from, to }].
 * Found by the package's name or its repo ("github:owner/name#v0.1.1", "owner/name", a git URL ending in owner/name.git).
 * A GitHub or git line gets the new tag after "#", a plain version (0.1.1, ^0.1.1, ~0.1.1) the new one with its sign; any
 * other (a folder, "latest", a range with two ends) is left to the owner: `to` is null. A line already on it: `to` equals `from`.
 * `repo` is owner/name: a bare name would also match someone else's repo of that name, so it is not looked for then.
 */
export function appLines(appPkg, { name, repo, to }) {
  const out = [];
  const ofRepo = /^[^/]+\/[^/]+$/.test(repo ?? '') ? new RegExp(`(?:^|[:/])${esc(repo)}(?:\\.git)?(?:#|$)`, 'i') : null;
  for (const field of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
    for (const [dep, spec] of Object.entries(appPkg?.[field] ?? {})) {
      const s = String(spec);
      const byRepo = ofRepo?.test(s);
      if (dep !== name && !byRepo) continue;
      const plain = /^([\^~]?)\d+\.\d+\.\d+$/.exec(s);
      const next = byRepo ? `${s.replace(/#.*$/, '')}#v${to}` : plain ? `${plain[1]}${to}` : null;
      out.push({ dep, from: s, to: next });
    }
  }
  return out;
}
