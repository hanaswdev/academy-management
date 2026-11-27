import { useLayoutEffect, useRef, useState } from "react";
import {
  LuChevronLeft,
  LuChevronRight,
  LuChevronsLeft,
  LuChevronsRight,
} from "react-icons/lu";
import { cx, mergeRefs } from "../../utils";
import { Dropdown } from "../Dropdown/Dropdown";

/** size · shape 는 페이지 번호 · 화살표 · 안 Dropdown(쪽 크기)에 물려주고 pageSizeProps 가 Dropdown 설정을 덮음 · ‹ = 이전 묶음의 끝 쪽 · › = 다음 묶음 첫 쪽 · « » = 처음 · 끝 (묶음 5쪽 · 칸이 좁으면 들어가는 만큼으로 줄임) — props 는 d.ts */
export function Pagination({
  size = "sm",
  shape = "corner",
  page,
  total,
  pageSize = 10,
  onChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50],
  showTotal = true,
  pageSizeSelect = true,
  pageSizeProps,
  group = 5,
  variant = "primary",
  className,
  style,
  ref,
  ...rest
}) {
  const n = Math.max(1, Math.ceil(total / pageSize));
  const p = Math.min(Math.max(1, page), n);
  const wrap = useRef(null),
    nav = useRef(null),
    probe = useRef(null);
  // 놓인 칸 폭에 들어가는 페이지 번호 수 — group 보다 좁으면 줄인다(지금 쪽은 늘 그 묶음 안이라 보인다)
  const [fit, setFit] = useState(group);
  useLayoutEffect(() => {
    const w = wrap.current,
      v = nav.current,
      pr = probe.current;
    if (!w || !v || !pr) return;
    const measure = () => {
      const gap = parseFloat(getComputedStyle(v).columnGap) || 0;
      const arrows = [...v.querySelectorAll(".ds-pg__ar")].reduce(
        (a, el) => a + el.offsetWidth + gap,
        0,
      );
      // 가장 긴 페이지 번호(끝 쪽 · 지금 쪽 굵기) 칸 폭 — 숨은 견본으로 잰다
      const cell = pr.offsetWidth;
      const k = Math.floor((w.clientWidth - arrows + gap) / (cell + gap));
      setFit(Math.max(1, Math.min(group, k)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    // 칸 · 화살표 크기만 바뀌는 경우(모바일 · 좁은 칸 규칙)도 다시 잰다
    [w, pr, v.querySelector(".ds-pg__ar")].forEach((el) => ro.observe(el));
    return () => ro.disconnect();
  }, [group, n]);
  const g = Math.min(group, fit);
  const b0 = Math.floor((p - 1) / g) * g + 1;
  const nums = [];
  for (let i = b0; i <= Math.min(n, b0 + g - 1); i++) nums.push(i);
  // 마지막 묶음이 짧아도 화살표 자리가 그대로이게 빈 칸으로 채움(쪽이 한 묶음보다 많을 때만)
  const pad = n > g ? g - nums.length : 0;
  return (
    <div
      ref={mergeRefs(ref, wrap)}
      {...rest}
      className={cx("ds-pg-wrap", className)}
      style={style}
    >
      <nav
        ref={nav}
        className={`ds-pg ds-pg--${variant} ds-pg--${size}`}
        data-shape={shape}
        aria-label="페이지"
      >
        <span ref={probe} className="ds-pg__n ds-pg__probe" aria-hidden="true">
          {n}
        </span>
        <PgArrow
          to={1}
          icon={LuChevronsLeft}
          label="처음"
          dis={p === 1}
          onChange={onChange}
        />
        <PgArrow
          to={Math.max(1, b0 - 1)}
          icon={LuChevronLeft}
          label="이전 묶음"
          dis={b0 === 1}
          onChange={onChange}
        />
        {nums.map((x) => (
          <button
            key={x}
            type="button"
            className="ds-pg__n"
            aria-current={x === p ? "page" : undefined}
            onClick={() => onChange?.(x)}
          >
            {x}
          </button>
        ))}
        {Array.from({ length: pad }, (_, i) => (
          <span
            key={`pad${i}`}
            className="ds-pg__n ds-pg__pad"
            aria-hidden="true"
          />
        ))}
        <PgArrow
          to={Math.min(n, b0 + g)}
          icon={LuChevronRight}
          label="다음 묶음"
          dis={b0 + g > n}
          onChange={onChange}
        />
        <PgArrow
          to={n}
          icon={LuChevronsRight}
          label="끝"
          dis={p === n}
          onChange={onChange}
        />
      </nav>
      {(showTotal || pageSizeSelect) && (
        <div className="ds-pg__meta">
          {showTotal && (
            <span>
              {total.toLocaleString()}건 중 {(p - 1) * pageSize + 1}–
              {Math.min(total, p * pageSize)}
            </span>
          )}
          {pageSizeSelect && (
            <div className="ds-pg__size">
              <Dropdown
                size={size}
                shape={shape}
                aria-label="쪽당 줄 수"
                {...pageSizeProps}
                value={String(pageSize)}
                onChange={(v) => onPageSizeChange?.(Number(v))}
                options={pageSizeOptions.map((x) => ({
                  value: String(x),
                  label: `${x}개씩`,
                }))}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PgArrow({ to, icon: I, label, dis, onChange }) {
  return (
    <button
      type="button"
      className="ds-pg__n ds-pg__ar"
      disabled={dis}
      aria-label={label}
      title={label}
      onClick={() => onChange?.(to)}
    >
      <I size={16} />
    </button>
  );
}
