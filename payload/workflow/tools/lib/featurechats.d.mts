export function sessionStart(main: string, topic: string): string | null;
export function featureChats(main: string, o: { topic: string; dir: string; cards?: number[]; prefix: string; since?: Date | null }): { tokens: unknown; tokensWhy: string | null; rounds: number | null; reviewed: boolean };
