import { relative, resolve, sep } from 'node:path';
import { assertSafePath } from './buildstate.mjs';

// Per-request budget for Pi's OpenAI-compatible and Anthropic payloads.
export function withBudget(payload, cap) {
  const key = ['max_tokens', 'max_completion_tokens', 'max_output_tokens'].find(k => Object.hasOwn(payload, k));
  if (!key || !Number.isSafeInteger(cap) || cap <= 0) throw Error('Unsupported Pi output budget');
  return { ...payload, [key]: cap };
}

export function taskGuard(files, cwd, event) {
  if (['read', 'ls', 'grep', 'find'].includes(event.toolName)) return;
  if (['edit', 'write'].includes(event.toolName) && typeof event.input?.path === 'string') {
    const rel = relative(cwd, resolve(cwd, event.input.path)).split(sep).join('/');
    if (files.includes(rel)) {
      try { assertSafePath(cwd, rel); return; } catch { /* unsafe path */ }
    }
  }
  return { block: true, reason: 'This task may only edit ' + files.join(', ') + '. Other tasks are handled separately.' };
}

export default function budget(pi) {
  const files = JSON.parse(process.env.KIT_PI_FILES ?? 'null');
  if (files) pi.on('tool_call', event => taskGuard(files, process.cwd(), event));
  pi.on('before_provider_request', event => withBudget(event.payload, Number(process.env.KIT_PI_CAP)));
}
