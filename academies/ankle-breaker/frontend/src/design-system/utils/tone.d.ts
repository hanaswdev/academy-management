import type { Tone } from "../types";

/** 값 → tone — 서비스가 한 번 만든 표로 값의 색을 정한다 · 표에 없는 값은 fallback(기본 gray). Tag · Status 의 tone 에 넣는다 */
export declare function statusTone(
  map: Record<string, Tone> | undefined,
  value: unknown,
  fallback?: Tone,
): Tone;
