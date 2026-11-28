export function wideFolders(paths: string[], opts?: { max?: number; include?: string[] }): Record<string, number>;
export function widened(wide: Record<string, number>, baseline?: Record<string, number>): { folder: string; now: number; was: number | null }[];
