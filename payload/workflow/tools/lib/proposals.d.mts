import type { ModuleMap } from './modules.mjs';
export interface Proposal { path: string; number: number; title: string; state: 'waiting' | 'approved' | 'declined'; day: string | null; modules: string[]; map: ModuleMap | null }
export function proposalText(p: { number: number; title: string; day: string; map: ModuleMap | null }): string;
export function readProposal(path: string, text: string): Proposal;
export function setState(text: string, state: string): string;
export function fitLines(o: { map: ModuleMap | null; proposals?: Proposal[]; baseline?: { modules?: string[] }; today: string; days?: number; bent?: number; bentAll?: number }): string[];
