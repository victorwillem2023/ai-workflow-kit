export function pageProblem(method: string, params: any, urls?: Map<string, string>): string | null;
export function outsideHost(url: string): string | null;
export function watchPage(b: { on(method: string, fn: (p: any) => void): () => void; send(method: string, params?: Record<string, unknown>): Promise<any> }, o?: { local?: string; allow?: string[] }): Promise<{ problems(): string[]; stop(): void }>;
