export function answers(url: string): Promise<boolean>;
export function freePort(): Promise<number>;
export function startApp(command: string, options?: { port?: number; env?: Record<string, string>; named?: string }): Promise<{ base: string; stop: () => void }>;
