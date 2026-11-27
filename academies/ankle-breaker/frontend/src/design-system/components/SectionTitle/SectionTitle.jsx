import { cx } from "../../utils";

/** SectionTitle — 구역 제목(카드 밖 위 제목 줄): 제목(h2) · 옆 보조 글(meta) · 오른쪽 행동(actions). 글 시작은 아래 카드 안 글 시작선 — props 는 d.ts */
export function SectionTitle(props) {
  return <SectionHead as="h2" {...props} />;
}

/** 제목 줄 — SectionTitle(h2) 과 List 카드 밖 제목(h3)이 같이 쓴다(글 값 · 자리가 한 곳) */
export function SectionHead({
  as: H = "h2",
  title,
  meta,
  actions,
  className,
  ref,
  ...rest
}) {
  const hasMeta = meta != null && meta !== false && meta !== "";
  return (
    <div ref={ref} {...rest} className={cx("ds-section-title", className)}>
      {(title || hasMeta) && (
        <div className="ds-section-title__text">
          {title && <H className="ds-section-title__title">{title}</H>}
          {hasMeta && <span className="ds-section-title__meta">{meta}</span>}
        </div>
      )}
      {actions && <div className="ds-section-title__acts">{actions}</div>}
    </div>
  );
}
