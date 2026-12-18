// Per-request budget for Pi's OpenAI-compatible and Anthropic payloads.
export function withBudget(payload, cap) {
  const key = ['max_tokens', 'max_completion_tokens', 'max_output_tokens'].find(k => Object.hasOwn(payload, k));
  if (!key || !Number.isSafeInteger(cap) || cap <= 0) throw Error('Unsupported Pi output budget');
  return { ...payload, [key]: cap };
}

export default function budget(pi) {
  pi.on('before_provider_request', event => withBudget(event.payload, Number(process.env.KIT_PI_CAP)));
}
