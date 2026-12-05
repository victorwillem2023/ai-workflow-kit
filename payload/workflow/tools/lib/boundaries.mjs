// Layer rules: which folders may not import which. Existing exceptions live in a baseline
// (a list of violation keys); only a violation not in the baseline fails the gate.
// `reach: true`: not even through other files. The imports are followed file by file (what a file loads only later, `import()`,
// is not, nor what it imports only for types, `import type`: neither is loaded with it; the file's own imports all count, as without
// reach, but a package loaded only later is not counted for any file, as a project file loaded later is not followed), and a
// violation names the chain that gets there.
import { matchesAny } from './glob.mjs';

/** The files `from` reaches through its imports, lazy loads and type-only imports left out: file -> the chain from `from` to it (shortest first). */
export function reachedFrom(graph, from, stop = () => false) {
  const chain = new Map([[from, [from]]]);
  const queue = [from];
  while (queue.length) {
    const f = queue.shift();
    const later = graph.lazy?.get(f), types = graph.types?.get(f);
    for (const to of graph.imports.get(f) ?? []) {
      if (chain.has(to) || later?.has(to) || types?.has(to)) continue;
      chain.set(to, [...chain.get(f), to]);
      if (!stop(to)) queue.push(to);
    }
  }
  return chain;
}

export function findViolations(graph, rules) {
  const out = [];
  for (const rule of rules) {
    for (const file of graph.files.keys()) {
      // `except`: files the rule does not apply to, named on purpose (the start file that loads a dev-only page, say)
      if (!matchesAny(file, [rule.from]) || matchesAny(file, rule.except ?? [])) continue;
      const add = (target, chain) => out.push({ rule: rule.name, file, target, key: `${rule.name}|${file}|${target}`, ...(chain && chain.length > 2 ? { chain } : {}) });
      // with `reach`, every file it gets to counts as imported, with its chain; without, only its own imports
      const seen = rule.reach ? reachedFrom(graph, file, (to) => matchesAny(to, rule.allow ?? [])) : new Map([[file, [file]], ...(graph.imports.get(file) ?? []).map((to) => [to, [file, to]])]);
      // with reach, the file's own type-only imports still count, as they do without it (only what is behind them is not loaded)
      const ownTypes = new Set();
      for (const to of rule.reach ? graph.types?.get(file) ?? [] : []) if (!seen.has(to)) { seen.set(to, [file, to]); ownTypes.add(to); }
      const said = new Set();
      for (const [to, chain] of seen) {
        // `allow`: files inside a forbidden folder that may still be imported (its front door: `index.ts`, the seam's interface)
        if (to !== file && matchesAny(to, rule.forbid ?? []) && !matchesAny(to, rule.allow ?? [])) add(to, chain);
        // (one step deep: only the file's own uses; with reach, an allowed front door's uses are its own too)
        if (to !== file && (!rule.reach || ownTypes.has(to) || matchesAny(to, rule.allow ?? []))) continue;
        // `forbidUse`: things from outside the project a folder may not name (`std::fs`, `express`), and what is under them
        // (with reach, a name another file only imports for its types is not loaded: `import type { Map } from 'maplibre-gl'`)
        // (and with reach, a name loaded only later, `import('maplibre-gl')`, is no more loaded at start than a project file loaded later)
        const notNow = (use) => rule.reach && ((to !== file && graph.typeUses?.get(to)?.has(use)) || graph.lazyUses?.get(to)?.has(use));
        for (const use of rule.forbidUse ? graph.uses?.get(to) ?? [] : []) {
          if (!said.has(use) && !notNow(use) && rule.forbidUse.some((p) => use === p || use.startsWith(p + '::') || use.startsWith(p + '/'))) { said.add(use); add(use, [...chain, use]); }
        }
        for (const mod of rule.forbidNode ? graph.nodeImports.get(to) ?? [] : []) if (!said.has(mod) && !notNow(mod)) { said.add(mod); add(mod, [...chain, mod]); }
      }
    }
  }
  return out;
}

/** A violation in words: the file and what it imports, or the chain that reaches it. */
export const violationLine = (v) => (v.chain ? `${v.rule}: ${v.chain.join(' -> ')}` : `${v.rule}: ${v.file} imports ${v.target}`);

export function newViolations(all, baselineKeys) {
  const ok = new Set(baselineKeys);
  return all.filter((v) => !ok.has(v.key));
}
