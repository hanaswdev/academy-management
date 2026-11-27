import { LuChevronDown } from "react-icons/lu";
import { cx } from "../../utils";
import { Button } from "../Button/Button";

/** ShowMore — 목록 아래 가운데 「더 보기」(이어 받기 · 펼치기) · 펼친 뒤 「접기」 — props 는 d.ts */
export function ShowMore({
  onMore,
  onLess,
  expanded = false,
  loading = false,
  count,
  unit = "건",
  variant = "outline",
  size = "md",
  label,
  className,
  style,
  ref,
  ...rest
}) {
  const less = expanded && onLess;
  const text = less
    ? "접기"
    : (label ?? (count > 0 ? `${count}${unit} 더 보기` : "더 보기"));
  return (
    <div {...rest} ref={ref} className={cx("ds-more", className)} style={style}>
      <Button
        className={cx(less && "is-less")}
        variant={variant}
        size={size}
        icon={LuChevronDown}
        iconPosition="end"
        loading={!less && loading}
        aria-expanded={onLess ? !!less : undefined}
        onClick={less ? onLess : onMore}
      >
        {text}
      </Button>
    </div>
  );
}
