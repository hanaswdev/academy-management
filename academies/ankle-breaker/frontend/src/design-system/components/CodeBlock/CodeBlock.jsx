import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { LuCheck, LuChevronRight, LuCopy } from "react-icons/lu";
import { cx } from "../../utils";
import { isComposing, useId } from "../../hooks";
import { IconButton } from "../Button/Button";
import { Collapse } from "../Collapse/Collapse";
import { Dropdown } from "../Dropdown/Dropdown";
import { copyText, selectIn } from "./copy";
import { indentText } from "./indent";
import { ScrollArea } from "../ScrollArea";
import Prism from "../../vendor/prism/prism.js";

const LANG_SEARCH = 8; // 언어가 이보다 많으면 고르기 목록에 검색 필드

const UNIT = "  "; // 들여쓰기 한 단 — tab-size 2 와 같은 폭

/** CodeBlock — 코드 박스. 본문 글꼴 + tabular-nums · 긴 줄은 가로 스크롤 · 읽기 전용이 기본 — props 는 d.ts */
export function CodeBlock({
  value,
  defaultValue = "",
  onValueChange,
  editable = false,
  language,
  languages,
  onLanguageChange,
  highlight,
  title,
  label,
  collapsible = false,
  open: openProp,
  defaultOpen = true,
  onOpenChange,
  copyable = true,
  onCopy,
  wrap = false,
  className,
  style,
  ref,
  ...rest
}) {
  const id = useId("code");
  const [inner, setInner] = useState(defaultValue);
  const code = value ?? inner;
  const [openInner, setOpenInner] = useState(defaultOpen);
  const open = collapsible ? (openProp ?? openInner) : true;
  const [copied, setCopied] = useState(null); // null · "ok" · "fail"
  const pre = useRef(null);
  const area = useRef(null);
  const esc = useRef(false);
  const caret = useRef(null);
  const timer = useRef(0);

  const setCode = (next) => {
    if (value === undefined) setInner(next);
    onValueChange?.(next);
  };
  const setOpen = (next) => {
    if (openProp === undefined) setOpenInner(next);
    onOpenChange?.(next);
  };

  // 들여쓰기로 바꾼 뒤 고른 자리를 되돌림(값이 그려진 다음)
  useLayoutEffect(() => {
    const c = caret.current;
    if (!c || !area.current) return;
    caret.current = null;
    area.current.setSelectionRange(c.start, c.end);
  });

  const copy = async () => {
    clearTimeout(timer.current);
    const ok = await copyText(code);
    setCopied(ok ? "ok" : "fail");
    onCopy?.(ok);
    if (ok) timer.current = setTimeout(() => setCopied(null), 1500);
    else {
      if (collapsible && !open) setOpen(true);
      requestAnimationFrame(() => selectIn(area.current ?? pre.current));
    }
  };

  // Tab 들여쓰기 · Shift+Tab 내어쓰기 — Esc 다음 Tab 은 칸을 빠져나감(포커스가 갇히지 않게)
  const onKeyDown = (e) => {
    if (isComposing(e)) return;
    if (e.key === "Escape") {
      esc.current = true;
      return;
    }
    if (e.key !== "Tab" || e.altKey || e.ctrlKey || e.metaKey || esc.current) {
      esc.current = false;
      return;
    }
    e.preventDefault();
    const el = e.currentTarget;
    const r = indentText(el.value, el.selectionStart, el.selectionEnd, {
      outdent: e.shiftKey,
      unit: UNIT,
    });
    // 되돌리기(⌘Z) 기록에 남도록 insertText 로 바꿈 — 안 되는 브라우저는 값을 직접 바꿈
    el.setSelectionRange(r.from, r.to);
    let done = false;
    try {
      done =
        r.insert === "" && r.from === r.to
          ? true
          : document.execCommand("insertText", false, r.insert);
    } catch {
      done = false;
    }
    if (!done)
      setCode(el.value.slice(0, r.from) + r.insert + el.value.slice(r.to));
    caret.current = { start: r.start, end: r.end };
  };

  // 색칠 — highlight 를 주면 그것 · 아니면 DS 안 prism(넣은 언어만 · 목록에 없는 언어는 글자 그대로). prism 은 글을 이스케이프한 HTML 을 돌려준다
  const grammar = !highlight && language ? Prism.languages[language] : null;
  const shown = useMemo(
    () =>
      highlight
        ? highlight(code, language)
        : grammar
          ? Prism.highlight(code, grammar, language)
          : code,
    [highlight, grammar, code, language],
  );
  const colored = !!highlight || !!grammar;
  // 마지막 줄이 비면 pre 높이가 한 줄 모자라므로 빈칸 하나를 더해 그린다
  const tail = code.endsWith("\n") || code === "" ? " " : null;
  const body =
    typeof shown === "string" && colored ? (
      <pre
        ref={pre}
        className="ds-code__pre"
        aria-hidden={editable || undefined}
        dangerouslySetInnerHTML={{ __html: shown + (tail ?? "") }}
      />
    ) : (
      <pre
        ref={pre}
        className="ds-code__pre"
        aria-hidden={editable || undefined}
      >
        {shown}
        {tail}
      </pre>
    );
  const name = label ?? (typeof title === "string" ? title : "코드");
  const copyBtn = copyable && (
    <IconButton
      size="sm"
      icon={copied === "ok" ? LuCheck : LuCopy}
      label={copied === "ok" ? "복사됨" : `${name} 복사`}
      onClick={copy}
    />
  );
  // 언어 고르기 — 헤더의 언어 이름(회색 면 sm) · 8개를 넘으면 검색 필드
  const langPick = languages?.length > 0 && (
    <Dropdown
      size="sm"
      variant="soft"
      searchable={languages.length > LANG_SEARCH}
      aria-label="언어"
      className="ds-code__lang"
      options={languages.map((l) =>
        typeof l === "string" ? { value: l, label: l } : l,
      )}
      value={language ?? ""}
      onChange={(v) => onLanguageChange?.(v)}
    />
  );
  const head = (collapsible || title || langPick) && (
    <div className={cx("ds-code__head", collapsible && "is-fold")}>
      {collapsible ? (
        <button
          type="button"
          className="ds-code__toggle"
          aria-expanded={open}
          aria-controls={`${id}-b`}
          onClick={() => setOpen(!open)}
        >
          <LuChevronRight size={16} aria-hidden="true" />
          <span>{title ?? "코드"}</span>
        </button>
      ) : (
        title && <span className="ds-code__title">{title}</span>
      )}
      <span className="ds-code__acts">
        {langPick}
        {copyBtn}
      </span>
    </div>
  );
  const scroll = (
    <ScrollArea
      axis="x"
      className="ds-code__sa"
      viewportClassName="ds-code__scroll"
    >
      <div className="ds-code__stack">
        {body}
        {editable && (
          <textarea
            ref={area}
            className="ds-code__input"
            aria-label={name}
            aria-describedby={`${id}-k`}
            value={code}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            wrap={wrap ? "soft" : "off"}
            rows={1}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={onKeyDown}
          />
        )}
      </div>
    </ScrollArea>
  );
  return (
    <div
      ref={ref}
      {...rest}
      className={cx(
        "ds-code",
        editable && "is-editable",
        colored && "is-highlight",
        wrap && "is-wrap",
        !head && "is-bare",
        className,
      )}
      style={style}
      data-language={language || undefined}
    >
      {head}
      {collapsible ? (
        <Collapse open={open} id={`${id}-b`}>
          {scroll}
        </Collapse>
      ) : (
        scroll
      )}
      {!head && copyBtn}
      {editable && (
        <span id={`${id}-k`} className="ds-sr">
          Tab 들여쓰기 · Shift+Tab 내어쓰기 · Esc 다음 Tab 으로 칸을 빠져나감
        </span>
      )}
      <span className="ds-sr" role="status" aria-live="polite">
        {copied === "ok"
          ? "복사했습니다"
          : copied === "fail"
            ? "복사하지 못했습니다 — 선택된 글을 직접 복사합니다"
            : ""}
      </span>
      {copied === "fail" && (
        <p className="ds-code__note">
          복사하지 못했습니다 — 선택된 글을 직접 복사합니다
        </p>
      )}
    </div>
  );
}
