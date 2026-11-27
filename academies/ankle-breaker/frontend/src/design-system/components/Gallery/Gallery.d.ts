import type { JSX, CSSProperties, Ref, HTMLAttributes } from "react";

/** 그림 한 장 — alt 는 필수(그림이 무엇인지 한 줄) */
export interface GalleryImage {
  src: string;
  alt: string;
}

export interface GalleryProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "className" | "style"
> {
  ref?: Ref<HTMLDivElement>;
  images: GalleryImage[];
  /** 지금 장(0 부터) — 주면 바깥에서 정함 · 없으면 스스로 기억 */
  index?: number;
  onIndexChange?: (index: number) => void;
  /** 그림을 누르면(Enter 도) — 크게 보기는 쓰는 쪽이 Modal 로 */
  onOpen?: (index: number) => void;
  /** 패널 비율 가로:세로 — 1:1(기본) · 4:3 · 16:9 · 3:4. 폭은 놓는 칸이 정하고(줄이려면 칸 폭 · className 의 max-width) 높이는 비율로 */
  ratio?: "1:1" | "4:3" | "16:9" | "3:4";
  className?: string;
  style?: CSSProperties;
}

/**
 * Gallery — 그림 넘겨 보기(패널 비율 ratio · 기본 정사각 · 잘라 채움). 한 장이면 화살표 · 점 없음 · 여섯 장 넘으면 점 대신 「n / 전체」 · ← → 키 ·
 * 넘김은 브라우저 가로 스크롤 맞춤(scroll-snap) — 폰 쓸기 · 트랙패드 가로 쓸기 · 관성은 브라우저 · 빠르게 쓸어도 한 장씩 멈춤 · 화살표 · 점 · 키는 부드러운 스크롤로 옮김(동작 줄이기면 바로) · 지금 장은 멈춘 스크롤 자리
 */
export declare function Gallery(props: GalleryProps): JSX.Element;
