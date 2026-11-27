import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";

/** 언어 고르기 항목 — 글자만 주면 value = label */
export type CodeLanguage = string | { value: string; label: string };

export interface CodeBlockProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "title" | "defaultValue" | "onCopy" | "className" | "style"
> {
  ref?: Ref<HTMLDivElement>;
  /** 코드 글(제어) — 안 주면 defaultValue 로 시작해 안에서 들고 있음 */
  value?: string;
  defaultValue?: string;
  /** 고친 글 — editable 일 때 */
  onValueChange?: (value: string) => void;
  /** 고칠 수 있는 칸(기본 false — 읽기 전용). Tab 들여쓰기 · Shift+Tab 내어쓰기 · Esc 다음 Tab 은 칸을 빠져나감 */
  editable?: boolean;
  /**
   * 지금 언어 — 주면 그 문법으로 색칠한다. 서비스가 설치할 것은 없다.
   * 되는 언어(별칭): markup(html · xml · svg) · css · scss · javascript(js) · jsx · typescript(ts) · tsx · json · bash(sh · shell) · powershell · python(py) · java · kotlin(kt) · c · cpp · csharp(cs) · go · rust · swift · dart · ruby(rb) · php · sql · yaml(yml) · toml · markdown(md) · graphql · diff · docker(dockerfile) — 언어 고르기 목록의 언어 · 목록에 없는 언어는 색 없이 글자 그대로.
   * highlight 에도 넘기는 값 · 박스에 data-language 로 붙음
   */
  language?: string;
  /** 헤더 오른쪽 언어 고르기 목록 — 주면 언어 이름 칸(Dropdown sm · 회색 면)이 생기고, 8개를 넘으면 목록에 검색 필드 */
  languages?: CodeLanguage[];
  onLanguageChange?: (language: string) => void;
  /**
   * 색칠을 직접 — 주면 DS 안 강조기 대신 이것(다른 강조기 · 넣지 않은 언어). 안 주면 language 로 DS 안 강조기가 칠한다.
   * 요소를 돌려주면 그대로 그리고, 글(string)을 돌려주면 HTML 로 넣는다(Prism.highlight 꼴 — 믿을 수 있는 강조기의 결과만).
   * 강조기가 붙인 클래스(Prism `.token.*` · highlight.js `.hljs-*`)는 CodeBlock 이 코드 색(톤 글자색 · --color-code-function · 주석 --color-text-secondary-strong)으로 칠한다 — 강조기 테마 CSS 는 넣지 않는다
   */
  highlight?: (code: string, language?: string) => ReactNode | string;
  /** 헤더 왼쪽 이름(파일 이름 · 「요청 예」) — collapsible 이면 접는 버튼의 글 */
  title?: ReactNode;
  /** 수정 칸 · 복사 버튼 이름 — 없으면 title 글 · 「코드」 */
  label?: string;
  /** 헤더 버튼으로 접고 펴기 */
  collapsible?: boolean;
  /** 펼침(제어) · 기본 펼침 defaultOpen(true) */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** 복사 버튼(기본 true) — 복사되면 잠깐 ✓ · 거부되면 글을 골라 두고 알림 */
  copyable?: boolean;
  onCopy?: (ok: boolean) => void;
  /** 긴 줄을 칸 안에서 줄바꿈(기본 false — 가로 스크롤) · 복사되는 글은 그대로 */
  wrap?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** CodeBlock — 코드 박스. 읽기 전용이 기본 · 복사 · 접기 · 언어 고르기 · 고치기 · 문법 강조(language 만 주면 색칠) */
export declare function CodeBlock(props: CodeBlockProps): JSX.Element;
