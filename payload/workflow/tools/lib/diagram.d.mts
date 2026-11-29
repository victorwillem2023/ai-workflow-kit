export interface FlowNode { id: string; lines: string[]; shape: string; cls: string[]; href?: string; style?: { stroke?: string; width?: number; dash?: string } }
export interface FlowEdge { from: string; to: string; label: string; dashed: boolean; thick: boolean; arrow: boolean; style: { stroke?: string; width?: number; dash?: string } }
export function parseFlowchart(text: string): { dir: 'LR' | 'TD'; nodes: Map<string, FlowNode>; edges: FlowEdge[] } | null;
export function diagramSize(text: string): { boxes: number; words: number };
export function diagramsIn(md: string): { line: number; text: string }[];
export const MAX_BOXES: number;
export const MAX_WORDS: number;
export function diagramProblems(docs: Map<string, string> | [string, string][], opts?: { known?: Set<string> }): string[];
export function diagramSvg(text: string): string | null;
