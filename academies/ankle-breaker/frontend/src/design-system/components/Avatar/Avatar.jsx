import { useState } from "react";
import { LuUserRound } from "react-icons/lu";
import { cx } from "../../utils";

/** 아이콘 그림 — 아바타 지름의 절반(목록 앞 칸 아이콘 원과 같은 값) · xs 는 14 */
const AV = { xs: 14, sm: 16, md: 18, lg: 20, xl: 22 };
// 두 글자 복성 — 이름 글자(initial="given")에서 성으로 뺀다
const DOUBLE = ["남궁", "독고", "제갈", "선우", "황보", "사공", "서문", "동방"];
/** 아바타 글자 — family 성(첫 글자) · given 한글 이름이면 성을 뺀 이름(2 ~ 3자 이름 → 두 글자 · 외자는 한 글자) · 한글이 아니면 첫 글자 */
function initialOf(name, initial = "family") {
  const n = name.trim();
  if (initial !== "given" || !/^[가-힣]{2,}$/.test(n)) return n[0];
  const given = n.slice(DOUBLE.includes(n.slice(0, 2)) && n.length > 2 ? 2 : 1);
  return given.slice(0, 2);
}
/**
 * @param size  sm 32 · md 36 · lg 40 · xl 44(조작 크기 단계) · xs 24
 */
export function Avatar({
  name,
  src,
  icon: Icon,
  size = "md",
  status = "none",
  initial = "family",
  className,
  style,
  ref,
  ...rest
}) {
  const [bad, setBad] = useState(false);
  const text = name ? initialOf(name, initial) : "";
  return (
    <span
      ref={ref}
      {...rest}
      className={cx(
        "ds-avatar",
        `ds-avatar--${size}`,
        !name && !Icon && "is-icon",
        Icon && !(src && !bad) && "is-mark",
        text.length > 1 && !(src && !bad) && !Icon && "is-two",
        className,
      )}
      style={style}
      title={name}
      aria-label={name ?? "사용자"}
      role="img"
    >
      {src && !bad ? (
        <img src={src} alt="" onError={() => setBad(true)} />
      ) : Icon ? (
        <Icon size={AV[size]} aria-hidden="true" />
      ) : name ? (
        text
      ) : (
        <LuUserRound size={AV[size]} aria-hidden="true" />
      )}
      {status !== "none" && (
        <i
          className={cx("ds-avatar__status", `is-${status}`)}
          aria-label={
            { online: "자리에 있음", away: "자리 비움", offline: "오프라인" }[
              status
            ]
          }
        />
      )}
    </span>
  );
}
export function AvatarGroup({
  people,
  max = 3,
  size = "md",
  onClick,
  children,
  className,
  style,
  ref,
  ...rest
}) {
  const L = people.slice(0, max),
    extra = people.slice(max);
  // 누름이 있으면 버튼 — 올림 · 누름 면 · 포커스는 그룹이 맡음(아바타 · 뒤 글을 함께 감쌈)
  const Tag = onClick ? "button" : "span";
  return (
    <Tag
      ref={ref}
      {...(onClick && { type: "button", onClick })}
      {...rest}
      className={cx(
        "ds-avatar-group",
        `ds-avatar-group--${size}`,
        onClick && "is-tap",
        className,
      )}
      style={style}
    >
      {L.map((p, i) => (
        <Avatar key={i} {...p} size={size} />
      ))}
      {extra.length > 0 && (
        <span
          className={cx("ds-avatar", `ds-avatar--${size}`, "is-more")}
          title={extra.map((p) => p.name).join(", ")}
        >
          +{extra.length}
        </span>
      )}
      {children != null && (
        <span className="ds-avatar-group__text">{children}</span>
      )}
    </Tag>
  );
}
