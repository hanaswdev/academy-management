import { useEffect, useRef, useState } from "react";
import { LuChevronLeft, LuEllipsis } from "react-icons/lu";
import { useIsPhone, useScrolled } from "../../hooks";
import { cx, mergeRefs } from "../../utils";
import { useShell } from "../PageShell/shellContext";
import { Button, IconButton } from "../Button/Button";
import { HomeButton, Lead, hasHome } from "../AppHeader/headerParts";
import { TitleToggle, useHeaderPanelState } from "../AppHeader/headerPanel";

/** PageHeader — 내용 위 제목 줄. 폰에서는 주 버튼만 남고 나머지는 ⋯ 로 · 고정 바는 불투명(blur 를 주면 서리 유리) — props 는 d.ts */
export function PageHeader({
  title,
  description,
  onBack,
  actions = [],
  onMore,
  sticky: stickyProp,
  largeTitle = false,
  scrollRef: refProp,
  lead,
  trail,
  onHome,
  atHome = false,
  homeSide = "end",
  surface,
  lift: liftProp,
  blur = false,
  panel,
  open,
  defaultOpen,
  onOpenChange,
  panelLabel,
  panelTrigger,
  closeOnNavigate,
  className,
  style,
  ref,
  ...rest
}) {
  const shell = useShell();
  const phone = useIsPhone();
  // 넓은 화면은 본문 맨 위 제목 덩어리 — 위 바는 AppHeader 하나뿐이라 붙지 않는다 · 폰은 이것이 위 바(붙음)
  const sticky = phone && (stickyProp ?? true);
  const scrollRef = refProp ?? shell.scrollRef;
  // 바탕 — 넓은 화면 기본은 화면 바탕(none) · 폰 바 기본은 카드 면(card)
  const plain = (surface ?? (phone ? "card" : "none")) === "none";
  // 화면 바탕과 이어진 면(none)은 들림이 옅어짐(fade) · 선으로 나뉘는 카드 면은 선 + 그림자(STYLE 9.6)
  const lift = liftProp ?? (plain ? "fade" : "shadow");
  const lifted = useScrolled(scrollRef, sticky && lift !== "none");
  const [p, setP] = useState(0);
  useEffect(() => {
    if (!(phone && largeTitle)) return;
    const el = scrollRef?.current ?? window;
    const f = () =>
      setP(Math.min(1, (el === window ? window.scrollY : el.scrollTop) / 48));
    f();
    el.addEventListener("scroll", f, { passive: true });
    return () => el.removeEventListener("scroll", f);
  }, [phone, largeTitle, scrollRef]);
  const own = useRef(null);
  const hp = useHeaderPanelState({
    panel,
    open,
    defaultOpen,
    onOpenChange,
    panelLabel,
    panelTrigger,
    closeOnNavigate,
    id: rest.id,
    title,
    phone,
    headerRef: own,
  });
  const [main, ...more] = actions;
  const cls = cx(
    "ds-pagehead",
    plain && "ds-pagehead--plain",
    sticky && "is-sticky",
    sticky && blur && "is-blur",
    lifted && !hp.open && "is-lifted",
    sticky && lift === "fade" && "is-edge-fade",
    hp.headerClass,
    className,
  );
  const hRef = mergeRefs(ref, own);
  const onClick = hp.onHeaderClick
    ? (e) => {
        rest.onClick?.(e);
        hp.onHeaderClick(e);
      }
    : rest.onClick;
  const titleText = (t) =>
    hp.titleTrigger ? <TitleToggle ctx={hp.ctx}>{t}</TitleToggle> : t;
  const homeEl = hasHome(onHome, atHome) && (
      <HomeButton onHome={onHome} atHome={atHome} />
    ),
    homeL = homeSide === "start";
  if (phone)
    return (
      <>
        <hp.Provider value={hp.ctx}>
          <header
            ref={hRef}
            {...rest}
            className={cx(cls, "ds-pagehead--phone")}
            style={style}
            onClick={onClick}
          >
            <Lead lead={lead} onBack={onBack} />
            {homeL && homeEl}
            {hp.titleTrigger ? (
              <TitleToggle
                ctx={hp.ctx}
                className="ds-header__title"
                style={largeTitle ? { opacity: p } : undefined}
              >
                {title}
              </TitleToggle>
            ) : (
              <b
                className="ds-header__title"
                style={largeTitle ? { opacity: p } : undefined}
                aria-hidden={largeTitle && p < 1 ? true : undefined}
              >
                {title}
              </b>
            )}
            <span className="ds-header__sp" />
            {trail}
            {main && (
              <Btn a={{ ...main, variant: main.variant ?? "primary" }} small />
            )}
            {more.length > 0 && (
              <IconButton
                icon={LuEllipsis}
                label={`더 보기 — ${more.map((a) => a.label).join(", ")}`}
                onClick={onMore}
              />
            )}
            {!homeL && homeEl}
            {hp.panelEl}
          </header>
        </hp.Provider>
        {largeTitle && (
          <div className="ds-pagehead__large">
            <h1>{title}</h1>
            {description && <p>{description}</p>}
          </div>
        )}
      </>
    );
  return (
    <hp.Provider value={hp.ctx}>
      <header
        ref={hRef}
        {...rest}
        className={cls}
        style={style}
        onClick={onClick}
      >
        {lead && <div className="ds-pagehead__top">{lead}</div>}
        <div className="ds-pagehead__main">
          <div className="ds-pagehead__text">
            {/* 뒤로 ‹ 는 제목 왼쪽 같은 줄(제목 글 높이 가운데) · 메뉴 ≡(lead)는 제목 위 줄 */}
            <div className="ds-pagehead__title">
              {onBack && !lead && (
                <IconButton
                  className="ds-pagehead__back"
                  icon={LuChevronLeft}
                  label="뒤로"
                  onClick={onBack}
                />
              )}
              <h1>{titleText(title)}</h1>
            </div>
            {description && <p>{description}</p>}
          </div>
          {(actions.length > 0 || trail) && (
            <div className="ds-pagehead__acts">
              {trail}
              {[...more].reverse().map((a, i) => (
                <Btn key={i} a={a} />
              ))}
              {main && (
                <Btn a={{ ...main, variant: main.variant ?? "primary" }} />
              )}
            </div>
          )}
        </div>
        {hp.panelEl}
      </header>
    </hp.Provider>
  );
}

function Btn({ a, small }) {
  return (
    <Button
      variant={a.variant ?? "outline"}
      size={small ? "sm" : "md"}
      icon={a.icon}
      onClick={a.onClick}
    >
      {a.label}
    </Button>
  );
}
