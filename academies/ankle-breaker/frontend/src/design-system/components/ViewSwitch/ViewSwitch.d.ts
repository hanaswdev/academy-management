import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";

export interface ViewSwitchProps<
  V extends string | number = string,
> extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "className" | "style" | "onChange" | "children"
> {
  ref?: Ref<HTMLDivElement>;
  /** 지금 보기 — 바뀌면(탭 누름 · 버튼 · 쓸기 어느 쪽이든) 방향을 따라 전환 */
  value: V;
  /** 차례가 정해진 보기(탭 · TabBar 화면) — 방향 · 앞 · 다음이 이 차례 */
  order?: readonly V[];
  /** order 와 함께 — 쓸어 넘길 때 다음 값 */
  onChange?: (value: V) => void;
  /** 끝없는 차례(날짜 · 주) — order 대신. 없는 쪽은 끝(조금만 끌림) */
  onPrev?: () => void;
  onNext?: () => void;
  /** 계층 깊이(조직도처럼 단으로 오가는 보기) — 주면 order · 값 비교 대신 깊이로 방향: 커지면 새 보기가 오른쪽에서 · 작아지면 왼쪽에서 · 같거나 null 이면 옅게 */
  depth?: number | null;
  /**
   * 전환 꼴 — slide(기본) 같은 층 차례(밑줄 탭 · 날짜 · 주 · TabBar 화면): 나가는 보기와 새 보기가 붙어서 폭 전체 옆으로 ·
   * push 화면 넘어감(목록 → 상세 · 단계): 들어가면 새 보기가 덮으며 들어오고 나가는 보기는 30% 뒤로 옅어짐, 돌아오면 위 보기가 빠짐 ·
   * fade 같은 자리 바꿈(세그먼트 탭 · 보기 방식): 나가는 보기가 옅어지고 반 늦게 새 보기가 나타남
   */
  motion?: "slide" | "push" | "fade";
  /**
   * 높이 바뀜 — auto(기본) 놓인 곳을 보고 가름: 카드 · 리스트 카드 · 모달 · 시트 · 드로어 · 팝오버처럼 아래 끝이 보이는 틀 안이면 틀 높이가 넘기며 같이 늘고 줆(smooth) ·
   * 화면 · 페이지 본문(PageShell 본문 · 틀 없음 — 폰 화면 · 탭으로 바꾸는 쪽 · 날짜 넘김 본문)이면 높이는 바로 바뀌고 넘김 · 옅어짐만 움직임(instant) · smooth · instant 로 덮음
   */
  heightMotion?: "auto" | "smooth" | "instant";
  /** 폰(터치)에서 쓸어 넘김 — 기본 true · PC 는 늘 쓸기 없음 · push 는 돌아오기 쪽만 · fade 는 쓸기 없음 · false 면 손짓 구역(페이지 본문 · 패널 몸통)도 잡지 않음 */
  swipe?: boolean;
  /** 보기 이름 — 주면 role="tabpanel"(aria-labelledby 로 탭과 묶어도 같음) */
  label?: string;
  /** 쌓기 · 배치 클래스(ds-stack ds-stack--card 등) — 간격 · 방향은 안쪽 내용 사이에 걸린다 */
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

/**
 * ViewSwitch — 같은 자리에서 바뀌는 보기(탭 내용 · 날짜 · 화면 사이). 값만 넘기면 움직임은 컴포넌트가 맡는다.
 * 꼴(motion)은 PC · 폰 같음 — 바뀌는 동안 나가는 보기의 그림(복제 · 누를 수 없음)을 같은 자리에 겹쳐 새 보기와 함께 움직이고, 옆으로는 품은 패널(본문 줄 · 카드 · 모달 · 시트)의 안쪽 끝까지 보인다.
 * 높이는 틀(카드 · 떠 있는 패널) 안이면 넘기며 같이(꼴의 토큰 — slide · push --transition-sheet · fade --transition-normal) · 페이지 본문이면 바로(heightMotion) · 보기 위끝이 헤더 밑으로 지나가 있으면 새 보기 위끝이 헤더 바로 아래로 · push 로 돌아오면 들어가기 전 스크롤 자리로.
 * 폰: 가로로 쓸어 넘김 — 6px 에서 방향을 잠그고 세로면 스크롤에 놓아 줌 · 60px 넘게 또는 빠르게(0.5px/ms) · 놓은 자리에서 이어서 넘어감 · iOS 왼쪽 40px 은 뒤로 쓸기 몫 · 입력 · 표 · 코드 · 가로 밀림 칸([data-hscroll])에서 시작한 손짓은 받지 않음 · 모달 · 시트가 떠 있으면 맨 위 패널 안의 ViewSwitch 만 받음(아래 깔린 화면 · 패널은 받지 않음).
 * 손짓을 받는 구역은 페이지 본문(PageShell) · 모달 · 시트 · 드로어 몸통 전체(목록 아래 빈 곳에서도) · 다른 ViewSwitch 안이면 그 보기 안에서 가장 가까운 [data-swipe-area] 칸(없으면 이 박스) — 손가락이 닿은 곳에서 가장 안쪽 구역의 ViewSwitch 가 받음 · 움직이는 것은 이 안 내용뿐(카드 · 탭 · 헤더는 제자리).
 * 동작 줄이기면 바로(옅어짐 · 높이도 없음) · 이웃 보기는 미리 그리지 않음 · 같은 일을 하는 탭 · 버튼을 함께 둔다
 * @param order  차례 — 탭이면 탭 items 의 value 차례
 * @param onPrev  날짜처럼 끝없는 차례는 order 대신 onPrev · onNext
 */
export declare function ViewSwitch<V extends string | number = string>(
  props: ViewSwitchProps<V>,
): JSX.Element;
