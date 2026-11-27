import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LuCheck, LuChevronDown, LuMinus, LuSearch, LuX } from "react-icons/lu";
import {
  isComposing,
  lastInputWasTouch,
  matchShortcut,
  isTypeAheadKey,
  refocus,
  typeAhead,
  useDismiss,
  useFieldVariant,
  useFloating,
  useId,
  usePresence,
} from "../../hooks";
import { cx, mergeRefs, nfc } from "../../utils";
import { Chip } from "../Chip/Chip";
import { FieldHint } from "../TextField/FieldHint";
import { ScrollArea } from "../ScrollArea";

/** Dropdown (Select · Combobox) — props 는 d.ts */
export function Dropdown({
  shape = "corner",
  label,
  hint,
  error,
  required = false,
  className,
  style,
  options = [],
  value,
  defaultValue,
  onChange,
  multiple = false,
  display: displayMode = "summary",
  clearable = false,
  searchable = false,
  size = "md",
  placeholder = "선택",
  disabled = false,
  allLabel = "전체",
  shortcut = true,
  onClick,
  "aria-label": ariaLabel,
  id: idProp,
  name,
  variant,
  ref,
  ...rest
}) {
  const fieldVariant = useFieldVariant(variant);
  const gen = useId("dd");
  const id = idProp ?? gen;
  const hidden = useRef(null);
  // 값은 multiple 에 따라 string[] · string — 안에서는 둘 다 받는 꼴로 다룬다
  const [inner, setInner] = useState(defaultValue ?? (multiple ? [] : ""));
  const val = value ?? inner;
  const commit = (nv) => {
    if (value === undefined) setInner(nv);
    onChange?.(nv);
  };
  // 폼 reset — 바깥이 값을 쥐지 않으면(defaultValue) 처음 값으로
  useEffect(() => {
    const form = hidden.current?.form;
    if (!form || value !== undefined) return;
    const f = () => setInner(defaultValue ?? (multiple ? [] : ""));
    form.addEventListener("reset", f);
    return () => form.removeEventListener("reset", f);
  }, [value, defaultValue, multiple]);
  const sel = multiple ? val : [val].filter((x) => x !== "" && x != null);
  // 고르기 칸(onClick) — 목록이 없으니 value 글을 그대로 칸 글로
  const labelOf = (v) =>
    options.find((o) => o.value === v)?.label ?? (onClick ? v : undefined);
  // 칸 글 — 여럿 고르기에서 고를 수 있는 것을 모두 골랐으면 allLabel(목록 「전체」 줄과 같은 글) · 일부면 「A 외 n」
  const every =
    multiple &&
    sel.length > 1 &&
    options.filter((o) => !o.disabled).every((o) => sel.includes(o.value));
  const display = sel.length
    ? every
      ? allLabel
      : sel.length > 1
        ? `${labelOf(sel[0])} 외 ${sel.length - 1}`
        : labelOf(sel[0])
    : null;

  return (
    <div
      className={cx(
        "ds-field",
        `ds-field--${fieldVariant}`,
        `ds-field--${size}`,
        error && "is-error",
        disabled && "is-disabled",
        className,
      )}
      style={style}
      data-shape={shape}
    >
      {label && (
        <span className="ds-field__label" id={`${id}-l`}>
          {label}
          {required && <em aria-hidden="true">*</em>}
        </span>
      )}
      <Picker
        {...{
          id,
          options,
          sel,
          multiple,
          searchable,
          disabled,
          placeholder,
          display,
          chips: multiple && displayMode === "chips",
          clearable,
          labelOf,
          label,
          allLabel,
          ariaLabel,
          shortcut,
          onPick: onClick,
          described: error || hint ? `${id}-h` : undefined,
          invalid: !!error,
          root: { ...rest, ref },
        }}
        onCommit={(arr) => commit(multiple ? arr : (arr[0] ?? ""))}
      />
      {name &&
        (sel.length ? sel : [""]).map((v) => (
          <input
            key={v}
            ref={hidden}
            type="hidden"
            name={name}
            value={v}
            disabled={disabled}
          />
        ))}
      <FieldHint id={`${id}-h`} hint={hint} error={error} />
    </div>
  );
}
const group = (opts) => {
  const m = new Map();
  opts.forEach((o) => {
    const g = o.group ?? "";
    if (!m.has(g)) m.set(g, []);
    m.get(g)?.push(o);
  });
  return [...m];
};

function Picker({
  id,
  options,
  sel,
  multiple,
  searchable,
  disabled,
  placeholder,
  display,
  chips,
  clearable,
  labelOf,
  label,
  allLabel,
  ariaLabel,
  shortcut,
  described,
  invalid,
  root,
  onPick,
  onCommit,
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(sel);
  const [q, setQ] = useState("");
  const [act, setAct] = useState(-1);
  const trg = useRef(null),
    pop = useRef(null),
    list = useRef(null),
    qRef = useRef(null);
  // 폰도 칸 바로 아래에 펼침 · 여럿 고르기는 아래 버튼 줄이 들어가는 폭
  const style = useFloating(trg, pop, open, {
    maxHeight: 340,
    minWidth: multiple ? 256 : 0,
  });
  const pres = usePresence(open, "fast");
  const shown = useMemo(() => {
    const k = nfc(q.trim()).toLowerCase();
    return k
      ? options.filter((o) => nfc(o.label).toLowerCase().includes(k))
      : options;
  }, [q, options]);
  const enabled = shown.filter((o) => !o.disabled);
  // 찾는 글이 바뀌면 처음 고를 수 있는 항목을 강조 — Enter 로 바로 고름
  useEffect(() => {
    if (open && q) setAct(shown.findIndex((o) => !o.disabled));
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const openIt = () => {
    if (disabled) return;
    setDraft(sel);
    setQ("");
    setOpen(true);
    const i = shown.findIndex((o) => sel.includes(o.value));
    setAct(i >= 0 ? i : shown.findIndex((o) => !o.disabled));
  };
  const close = (apply = true) => {
    if (!open) return;
    setOpen(false);
    if (apply && multiple) onCommit(draft);
    refocus(trg.current);
  };
  useDismiss(open, [trg, pop], (why) =>
    close(why !== "esc" || !multiple ? true : false),
  );
  // 검색 필드는 키보드 · 마우스로 열 때만 바로 친다 — 손가락으로 열면 화면 자판이 목록을 덮으므로 목록에(칸을 누르면 친다)
  useEffect(() => {
    if (open && searchable && !lastInputWasTouch()) qRef.current?.focus();
    else if (open) list.current?.focus({ preventScroll: true });
  }, [open]); // eslint-disable-line
  useEffect(() => {
    list.current
      ?.querySelector(".is-active")
      ?.scrollIntoView({ block: "nearest" });
  }, [act]);

  // 칸 쪽 지우기(✕ · 칩 ✕) — 패널이 열려 있으면 패널의 고름(draft)도 함께 바꿔 닫을 때 다시 적용되지 않게 한다
  const remove = (vs) => {
    const rest = vs ? sel.filter((x) => !vs.includes(x)) : [];
    setDraft((d) => (vs ? d.filter((x) => !vs.includes(x)) : []));
    onCommit(rest);
    refocus(trg.current);
  };
  const pick = (o) => {
    if (!o || o.disabled) return;
    if (multiple)
      setDraft((d) =>
        d.includes(o.value) ? d.filter((x) => x !== o.value) : [...d, o.value],
      );
    else {
      onCommit([o.value]);
      setOpen(false);
      refocus(trg.current);
    }
  };
  const move = (dir) => {
    if (!enabled.length) return;
    let i = act;
    do {
      i = (i + dir + shown.length) % shown.length;
    } while (shown[i].disabled);
    setAct(i);
  };
  // 글자 찾기(검색 필드 없는 목록) — 0.5초 안에 이어 친 글자를 모아 그 글자로 시작하는 줄로
  const ta = useRef({ q: "", t: 0 });
  const key = (e) => {
    // 검색 필드에서 글자를 조합하는 중(한글)이면 Enter · ↑ ↓ 등은 조합 확정에 양보한다
    if (isComposing(e)) return;
    if (!searchable && isTypeAheadKey(e)) {
      e.preventDefault();
      clearTimeout(ta.current.t);
      ta.current.q += e.key;
      ta.current.t = setTimeout(() => (ta.current.q = ""), 500);
      const i = typeAhead(shown, act, ta.current.q);
      if (i >= 0) setAct(i);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      move(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      move(-1);
    } else if (e.key === "Home") {
      e.preventDefault();
      setAct(shown.findIndex((o) => !o.disabled));
    } else if (e.key === "End") {
      e.preventDefault();
      for (let i = shown.length - 1; i >= 0; i--)
        if (!shown[i].disabled) {
          setAct(i);
          break;
        }
    } else if (e.key === "Enter" || (e.key === " " && !searchable)) {
      e.preventDefault();
      // 여럿 고르기 적용 · 닫기 — mod+Enter(Mac ⌘ · Windows Ctrl)
      if (multiple && shortcut && matchShortcut(e, "mod+Enter")) close();
      else pick(shown[act]);
    } else if (e.key === "Tab") close();
  };
  const allOn =
    multiple &&
    options.filter((o) => !o.disabled).every((o) => draft.includes(o.value));
  const someOn = multiple && !allOn && draft.length > 0;

  const body = (
    <div
      ref={pop}
      id={`${id}-pop`}
      className={cx(
        "ds-pop",
        pres.closing && "is-closing",
        pres.entered && "is-in",
      )}
      style={style}
      onKeyDown={key}
    >
      {searchable && (
        <div className="ds-pop__search">
          <LuSearch size={16} aria-hidden="true" />
          <input
            ref={qRef}
            value={q}
            placeholder="찾기"
            aria-label="찾기"
            aria-controls={`${id}-list`}
            aria-activedescendant={act >= 0 ? `${id}-o${act}` : undefined}
            onChange={(e) => setQ(e.target.value)}
            onCompositionEnd={(e) => setQ(nfc(e.currentTarget.value))}
          />
          {q && (
            <button
              type="button"
              className="ds-field__clear"
              aria-label="지우기"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                const had = document.activeElement === e.currentTarget;
                setQ("");
                if (had) qRef.current?.focus();
              }}
            >
              <LuX size={14} />
            </button>
          )}
        </div>
      )}
      {multiple && !q && (
        <label className="ds-pop__all">
          <input
            type="checkbox"
            className="ds-cb-native"
            checked={allOn}
            ref={(el) => {
              if (el) el.indeterminate = someOn;
            }}
            onChange={() =>
              setDraft(
                allOn
                  ? []
                  : options.filter((o) => !o.disabled).map((o) => o.value),
              )
            }
          />
          <span
            className={cx("ds-check", (allOn || someOn) && "is-on")}
            aria-hidden="true"
          >
            {someOn ? <LuMinus size={14} /> : <LuCheck size={14} />}
          </span>
          {allLabel}
        </label>
      )}
      <ScrollArea
        className="ds-pop__scroll"
        fade={multiple}
        viewportRef={list}
        viewportClassName="ds-pop__list"
        viewportProps={{
          id: `${id}-list`,
          role: "listbox",
          "aria-multiselectable": multiple || undefined,
          tabIndex: -1,
          "aria-activedescendant":
            !searchable && act >= 0 ? `${id}-o${act}` : undefined,
          "aria-label": label ?? placeholder,
        }}
      >
        {shown.length === 0 && (
          <div className="ds-pop__empty">결과가 없습니다</div>
        )}
        {group(shown).map(([g, l]) => (
          <div
            key={g || "_"}
            role={g ? "group" : undefined}
            aria-label={g || undefined}
          >
            {g && <div className="ds-pop__group">{g}</div>}
            {l.map((o) => {
              const i = shown.indexOf(o),
                on = (multiple ? draft : sel).includes(o.value);
              return (
                <div
                  key={o.value}
                  id={`${id}-o${i}`}
                  role="option"
                  aria-selected={on}
                  aria-disabled={o.disabled || undefined}
                  className={cx("ds-opt", i === act && "is-active")}
                  onPointerMove={() => !o.disabled && setAct(i)}
                  onClick={() => pick(o)}
                >
                  {multiple && (
                    <span
                      className={cx("ds-check", on && "is-on")}
                      aria-hidden="true"
                    >
                      <LuCheck size={14} />
                    </span>
                  )}
                  {o.leading && (
                    <span className="ds-opt__lead">{o.leading}</span>
                  )}
                  <span className="ds-opt__text">
                    <span>{hl(o.label, q)}</span>
                    {o.description && <small>{o.description}</small>}
                  </span>
                  {!multiple && on && (
                    <LuCheck
                      className="ds-opt__tick"
                      size={16}
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </ScrollArea>
      {multiple && (
        <div className="ds-pop__foot">
          <button
            type="button"
            className="ds-btn ds-btn--ghost ds-btn--sm"
            onClick={() => setDraft([])}
          >
            <span className="ds-btn__in">선택 해제</span>
          </button>
          <button
            type="button"
            className="ds-btn ds-btn--primary ds-btn--sm"
            onClick={() => close(true)}
          >
            <span className="ds-btn__in">
              적용{draft.length ? ` ${draft.length}` : ""}
            </span>
          </button>
        </div>
      )}
    </div>
  );
  return (
    <>
      <div
        {...root}
        ref={mergeRefs(root.ref, trg)}
        role="combobox"
        tabIndex={disabled ? -1 : 0}
        className={cx("ds-field__box ds-dd", chips && "ds-dd--chips")}
        aria-disabled={disabled || undefined}
        aria-haspopup={onPick ? "dialog" : "listbox"}
        aria-expanded={onPick ? undefined : open}
        aria-controls={open ? `${id}-pop` : undefined}
        aria-labelledby={label ? `${id}-l ${id}-v` : undefined}
        aria-label={label ? undefined : ariaLabel}
        aria-describedby={described}
        aria-invalid={invalid || undefined}
        onClick={() => (onPick ? onPick() : open ? close() : openIt())}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (
            (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) ||
            e.key === "Enter" ||
            e.key === " "
          ) {
            e.preventDefault();
            if (onPick) {
              if (e.key === "Enter" || e.key === " ") onPick();
            } else open ? close() : openIt();
          }
        }}
      >
        {chips && sel.length ? (
          <span id={`${id}-v`} className="ds-dd__chips">
            {sel.map((v) => (
              <Chip
                key={v}
                variant="input"
                size="xs"
                disabled={disabled}
                onRemove={(e) => {
                  e.stopPropagation();
                  remove([v]);
                }}
              >
                {labelOf(v)}
              </Chip>
            ))}
          </span>
        ) : (
          <span
            id={`${id}-v`}
            className={cx("ds-dd__value", !display && "is-placeholder")}
          >
            {display ?? placeholder}
          </span>
        )}
        {clearable && sel.length > 0 && !disabled && (
          <button
            type="button"
            className="ds-field__clear"
            aria-label="지우기"
            onClick={(e) => {
              e.stopPropagation();
              remove();
            }}
          >
            <LuX size={16} />
          </button>
        )}
        <LuChevronDown className="ds-dd__chev" size={16} aria-hidden="true" />
      </div>
      {pres.mounted && createPortal(body, document.body)}
    </>
  );
}
function hl(t, q) {
  const k = nfc(q.trim());
  if (!k) return t;
  const i = nfc(t).toLowerCase().indexOf(k.toLowerCase());
  if (i < 0) return t;
  return (
    <>
      {t.slice(0, i)}
      <mark>{t.slice(i, i + k.length)}</mark>
      {t.slice(i + k.length)}
    </>
  );
}
