/**
 * Type declarations for optional jieba Chinese segmentation dependencies.
 * These are optional and may not be installed — the code gracefully falls back.
 */
declare module "@node-rs/jieba" {
  export class Jieba {
    constructor();
    cut(text: string): string[];
    cutAll(text: string): string[];
    cutForSearch(text: string): string[];
    cutAsync(text: string): Promise<string[]>;
    tag(text: string): Array<{ word: string; tag: string }>;
    loadDict(dict: Buffer): void;
  }
}

declare module "@node-rs/jieba/dict" {
  export const dict: Buffer;
  export const idf: Buffer;
}

declare module "nodejieba" {
  export function cut(text: string, hmm?: boolean): string[];
  export function cutAll(text: string): string[];
  export function cutForSearch(text: string, hmm?: boolean): string[];
  export function cutHMM(text: string): string[];
  export function tag(text: string): Array<{ word: string; tag: string }>;
  export function load(dict?: string): void;
}
