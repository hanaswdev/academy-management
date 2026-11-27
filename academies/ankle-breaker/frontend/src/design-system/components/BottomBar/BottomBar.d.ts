import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";
import type { Tone } from "../../types";

export interface BottomBarProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "className" | "note" | "children" | "tone" | "icon" | "style"
> {
  ref?: Ref<HTMLDivElement>;
  className?: string;
  note?: ReactNode;
  children?: ReactNode;
  /** note 색 — neutral 보조 글(기본) · warning 주의 */
  tone?: Extract<Tone, "neutral" | "warning">;
  /** tone="warning" note 앞 「!」 아이콘(기본 true) */
  icon?: boolean;
  style?: CSSProperties;
}

/**
 * BottomBar — 아래 행동 줄. 폰: 화면 바탕 띠 + 꽉 찬 알약 버튼(52) · 기기 안전 영역 위 · 화면 키보드가 올라오면 그 위로 · 내용이 밑에 깔리면 띠 위 가는 선
 * 넓은 화면(640~): 본문 끝 오른쪽 버튼 줄(떠 있지 않음 · 주 버튼은 오른쪽 끝). PageShell 의 bottom 에 두면 본문을 가리지 않는다
 * @param note  버튼 위 한 줄(가운데)
 */
export declare function BottomBar(props: BottomBarProps): JSX.Element;
