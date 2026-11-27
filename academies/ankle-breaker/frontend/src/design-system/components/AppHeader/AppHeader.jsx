import { useRef } from "react";
import { LuChevronDown, LuEllipsis, LuSearch } from "react-icons/lu";
import {
  ariaShortcut,
  shortcutLabel,
  useIsPhone,
  useScrolled,
  useShortcut,
} from "../../hooks";
import { cx, mergeRefs } from "../../utils";
import { useShell } from "../PageShell/shellContext";
import { Avatar } from "../Avatar/Avatar";
import { Breadcrumb } from "../Breadcrumb/Breadcrumb";
import { Button, IconButton } from "../Button/Button";
import { Lead } from "./headerParts";
import { TitleToggle, useHeaderPanelState } from "./headerPanel";

/** AppHeader — 화면 맨 상단 바. 맨 위에서는 선 · 그림자 없음, 내용이 밑으로 지나갈 때만 생김 · 고정 바도 불투명(bg-primary) — props 는 d.ts */
export function AppHeader({
  title,
  breadcrumb,
  onBack,
  onSearch,
  actions = [],
  trail,
  user,
  sticky: stickyProp,
  scrollRef: refProp,
  onMore,
  lift = "shadow",
  shortcut = true,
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
  const sticky = stickyProp ?? true;
  const scrollRef = refProp ?? shell.scrollRef;
  const phone = useIsPhone();
  const lifted = useScrolled(scrollRef, sticky && lift !== "none");
  // 찾기 mod+K · / — 입력 필드 안에서는 양보
  useShortcut(["mod+KeyK", "Slash"], () => onSearch?.(), {
    enabled: !!onSearch && shortcut,
  });
  const keys = shortcut
    ? `${ariaShortcut("mod+KeyK")} ${ariaShortcut("Slash")}`
    : undefined;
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
  const shown = phone ? actions.slice(0, 1) : actions,
    more = phone && actions.length > 1;
  const titleEl = hp.titleTrigger ? (
    <TitleToggle ctx={hp.ctx} className="ds-header__title">
      {title}
    </TitleToggle>
  ) : (
    <b className="ds-header__title">{title}</b>
  );
  return (
    <hp.Provider value={hp.ctx}>
      <header
        ref={mergeRefs(ref, own)}
        {...rest}
        className={cx(
          "ds-header",
          sticky && "is-sticky",
          lifted && !hp.open && "is-lifted",
          lift === "fade" && "is-edge-fade",
          hp.headerClass,
          className,
        )}
        style={style}
        onClick={
          hp.onHeaderClick
            ? (e) => {
                rest.onClick?.(e);
                hp.onHeaderClick(e);
              }
            : rest.onClick
        }
      >
        <Lead onBack={onBack} />
        <div className="ds-header__where">
          {!phone && breadcrumb ? (
            <>
              <Breadcrumb items={breadcrumb} />
              {hp.titleTrigger && (
                <IconButton
                  icon={LuChevronDown}
                  label={panelLabel ?? "메뉴"}
                  className="ds-header__toggle"
                  {...hp.ctx.toggleProps}
                />
              )}
            </>
          ) : (
            titleEl
          )}
        </div>
        <span className="ds-header__sp" />
        {trail}
        {onSearch &&
          (phone ? (
            <IconButton
              icon={LuSearch}
              label="찾기"
              onClick={onSearch}
              aria-keyshortcuts={keys}
            />
          ) : (
            <button
              type="button"
              className="ds-search-btn"
              onClick={onSearch}
              aria-keyshortcuts={keys}
            >
              <LuSearch size={16} aria-hidden="true" />
              <span>찾기 · 이동</span>
              {shortcut && <kbd>{shortcutLabel("mod+KeyK")}</kbd>}
            </button>
          ))}
        {shown.map((a, i) =>
          a.icon ? (
            <IconButton
              key={i}
              icon={a.icon}
              label={a.label}
              badge={a.badge}
              onClick={a.onClick}
              {...(a.variant && { variant: a.variant })}
            />
          ) : (
            <Button
              key={i}
              variant={a.variant ?? "ghost"}
              size="sm"
              onClick={a.onClick}
            >
              {a.label}
            </Button>
          ),
        )}
        {more && (
          <IconButton
            icon={LuEllipsis}
            label={`더 보기 — ${actions
              .slice(1)
              .map((a) => a.label)
              .join(", ")}`}
            onClick={onMore}
          />
        )}
        {user && !phone && (
          <button
            type="button"
            className="ds-header__me"
            aria-label="계정 메뉴"
            onClick={user.onClick}
          >
            <Avatar name={user.name} src={user.src} size="sm" />
            <LuChevronDown size={16} aria-hidden="true" />
          </button>
        )}
        {hp.panelEl}
      </header>
    </hp.Provider>
  );
}
