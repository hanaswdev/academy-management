import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  LuArrowRight,
  LuCheck,
  LuChevronDown,
  LuChevronLeft,
  LuChevronRight,
  LuUndo2,
} from "react-icons/lu";
import {
  isComposing,
  lastInputWasKey,
  moveDay,
  refocus,
  useDismiss,
  useFloating,
  useMedia,
  usePresence,
  useScrollEdges,
} from "../../hooks";
import {
  cx,
  fromISO,
  toISO,
  pad2,
  tokenMs,
  MOTION_GRACE,
  WEEK,
} from "../../utils";
import { Chip } from "../Chip/Chip";
import { Collapse } from "../Collapse/Collapse";
import { TimeWheel, minToTime, timeToMin } from "../TimePicker/TimeWheel";
import { TimeInput } from "../TimePicker/TimeInput";
import { TimeNote, useTimeNote } from "../TimePicker/TimeNote";
import { TimePanel } from "../TimePicker/TimePanel";

const asRange = (v) => (typeof v === "object" ? v : undefined);
const asText = (v) => (typeof v === "string" ? v : undefined);
/** 'YYYY-MM-DD' → Date — 빈 글이 아니면 늘 Date */
const day = (s) => fromISO(s);
/** 'HH:MM' → 분 — 형식이 아니면 0(비교 · 뺄셈에서 null 과 같은 값) */
const mins = (t) => timeToMin(t) ?? 0;
export const addDays = (d, n) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** 그 주 첫날 — ws 0 일요일(일 ~ 토) · 1 월요일(월 ~ 일) */
const weekHead = (d, ws) => addDays(d, -((d.getDay() - ws + 7) % 7));
export const isPeriod = (mode) =>
  mode === "month" || mode === "quarter" || mode === "year";
export const isRange = (mode) => mode === "range" || mode === "range-time";
/* 칸 글 — 값이 없으면 자리 글(시작일 · 종료일 · 날짜) — 칸 안에 따로 이름을 두지 않는다 */
const lab = (d, empty = "선택") =>
  d ? `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]})` : empty;

/** Calendar — 달력만 (DatePicker 안에서 씀, 화면에 바로 둘 수도 있음) — props 는 d.ts */
export function Calendar({ className, style, ref, ...all }) {
  // 달력 props 밖의 속성(id · data-* · aria-* …)과 ref · className · style 은 달력 맨 바깥 요소로
  const {
    mode = "day",
    value,
    onChange,
    holidays,
    onViewChange,
    min,
    max,
    onDone,
    minuteStep,
    weekStart,
    weekendColor,
    presets,
    layout,
    label,
    footClear, // DatePicker 가 아래 버튼 줄에 「지우기」를 둘 때(안쪽 「지우기」를 그리지 않음 · 공개 props 아님)
    dial, // PC 패널 — 줄의 시각을 누르면 팝오버 다이얼 · { side 연 줄, set, shape 확인 버튼 모서리 } — 연 줄은 DatePicker 가 가짐(공개 props 아님)
    ...html
  } = all;
  const props = {
    mode,
    value,
    onChange,
    holidays,
    onViewChange,
    min,
    max,
    onDone,
    minuteStep,
    weekStart,
    weekendColor,
    presets,
    layout,
    label,
    footClear,
    dial,
    root: { ref, style, className, ...html },
  };
  if (mode === "week") return <DayGrid {...props} />; // 주는 따로 달력
  if (isPeriod(mode) && layout === "list") return <PeriodList {...props} />;
  return <Levels {...props} />;
}

const LEVELS = ["year", "month", "day"];
/** 달력 단계 — 헤더를 누르면 위 단계(날짜 → 달 → 해 · 분기 → 해)로 · 고르면 아래로 · 맨 아래 단계(mode)가 고르는 값 */
function Levels(props) {
  const { mode = "day", value } = props;
  const low =
    mode === "year" || mode === "month" || mode === "quarter" ? mode : "day";
  const chain =
    low === "quarter"
      ? ["year", "quarter"]
      : LEVELS.slice(0, LEVELS.indexOf(low) + 1);
  const [cur, setCur] = useState(() => {
    const T = new Date();
    if (low === "day") {
      const d =
        fromISO(
          isRange(mode) ? asRange(value)?.start : asText(value)?.slice(0, 10),
        ) ?? T;
      return { y: d.getFullYear(), m: d.getMonth() };
    }
    const p = parsePeriod(low, asText(value));
    return {
      y: p?.y ?? T.getFullYear(),
      m: low === "month" && p ? (p.n ?? 0) - 1 : T.getMonth(),
    };
  });
  const [view, setView] = useState(low);
  const [moved, setMoved] = useState(false); // 단계를 옮긴 뒤에만 나타남 움직임
  const above = (v) => chain[chain.indexOf(v) - 1];
  const to = (v) => {
    setMoved(true);
    setView(v);
  };
  const anim = moved ? "is-level" : undefined;
  if (view === "day")
    return (
      <DayGrid
        key={`d${cur.y}-${cur.m}`}
        {...props}
        className={anim}
        initialMonth={new Date(cur.y, cur.m, 1)}
        onUp={
          above("day")
            ? (d) => {
                setCur({ y: d.getFullYear(), m: d.getMonth() });
                to(above("day"));
              }
            : undefined
        }
      />
    );
  if (view === "quarter")
    return (
      <PeriodGrid
        key={`q${cur.y}`}
        {...props}
        mode="quarter"
        className={anim}
        initialYear={cur.y}
        onUp={(b) => {
          setCur((c) => ({ ...c, y: b }));
          to("year");
        }}
      />
    );
  if (view === "month") {
    const navOnly = low !== "month";
    return (
      <PeriodGrid
        key={`m${cur.y}`}
        {...props}
        mode="month"
        className={anim}
        nav={navOnly}
        initialYear={cur.y}
        value={navOnly ? `${cur.y}-${pad2(cur.m + 1)}` : value}
        onNav={(it) => {
          setCur({ y: it.y, m: (it.n ?? 0) - 1 });
          to("day");
        }}
        onUp={
          above("month")
            ? (b) => {
                setCur((c) => ({ ...c, y: b }));
                to(above("month"));
              }
            : undefined
        }
      />
    );
  }
  const navOnly = low !== "year";
  return (
    <PeriodGrid
      key={`y${cur.y}`}
      {...props}
      mode="year"
      className={anim}
      nav={navOnly}
      initialYear={cur.y}
      value={navOnly ? String(cur.y) : value}
      onNav={(it) => {
        setCur((c) => ({ ...c, y: it.y }));
        to(chain[chain.indexOf("year") + 1] ?? low);
      }}
    />
  );
}

/** 해 · 분기 · 달 ✓ 목록 — 이번 기간부터 거꾸로(최근 먼저) · 고르면 닫힘(조회 기간 고르기) */
function PeriodList({ mode, value, onChange, min, onDone, label, root }) {
  const T = useMemo(() => new Date(), []);
  const MIN = min ? day(min) : new Date(T.getFullYear() - 5, 0, 1);
  const yr = mode === "year",
    qt = mode === "quarter";
  const items = [];
  for (let i = 0; i < (yr ? 6 : qt ? 8 : 12); i++) {
    const q0 = Math.floor(T.getMonth() / 3) - i,
      d = new Date(T.getFullYear(), T.getMonth() - i, 1);
    const it = yr
      ? { y: T.getFullYear() - i }
      : qt
        ? {
            y: T.getFullYear() + Math.floor(q0 / 4),
            n: (((q0 % 4) + 4) % 4) + 1,
          }
        : { y: d.getFullYear(), n: d.getMonth() + 1 };
    if (
      (yr
        ? new Date(it.y, 11, 31)
        : qt
          ? new Date(it.y, (it.n ?? 0) * 3, 0)
          : new Date(it.y, it.n ?? 0, 0)) < MIN
    )
      break;
    items.push(it);
  }
  const key = (it) =>
    yr ? String(it.y) : qt ? `${it.y}-Q${it.n}` : `${it.y}-${pad2(it.n ?? 0)}`;
  const pick = (k) => {
    onChange?.(k);
    onDone?.();
  };
  return (
    <div {...root} className={cx("ds-cal ds-cal--list", root?.className)}>
      <b className="ds-cal__list-title">
        {label ?? (yr ? "연도 선택" : qt ? "분기 선택" : "달 선택")}
      </b>
      <div
        role="listbox"
        aria-label={label ?? (yr ? "연도 선택" : qt ? "분기 선택" : "달 선택")}
      >
        {items.map((it, i) => {
          const k = key(it),
            on = value === k;
          return (
            <div
              key={k}
              role="option"
              aria-selected={on}
              tabIndex={0}
              className="ds-opt"
              onClick={() => pick(k)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  pick(k);
                }
              }}
            >
              <span className="ds-opt__text">
                <span>
                  {yr
                    ? `${it.y}년`
                    : qt
                      ? `${it.y}년 ${it.n}분기`
                      : `${it.y}년 ${it.n}월`}
                </span>
                {i === 0 && (
                  <small>{yr ? "올해" : qt ? "이번 분기" : "이번 달"}</small>
                )}
              </span>
              {on && (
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
    </div>
  );
}

/** 해 · 분기 · 달 칸 — 값 'YYYY' · 'YYYY-Q1' · 'YYYY-MM' · 해는 10년 + 앞뒤 한 해(흐리게) */
function parsePeriod(mode, v) {
  if (!v) return null;
  const mm =
    mode === "year"
      ? /^(\d{4})$/.exec(v)
      : mode === "quarter"
        ? /^(\d{4})-Q([1-4])$/.exec(v)
        : /^(\d{4})-(\d{2})$/.exec(v);
  return mm ? { y: +mm[1], n: mm[2] ? +mm[2] : 0 } : null;
}
function PeriodGrid({
  mode,
  value,
  onChange,
  min,
  max,
  onDone,
  nav,
  initialYear,
  onNav,
  onUp,
  onViewChange,
  className,
  root,
}) {
  const T = useMemo(() => new Date(), []);
  const MIN = min ? day(min) : new Date(T.getFullYear() - 5, 0, 1),
    MAX = max ? day(max) : new Date(T.getFullYear() + 2, 11, 31);
  const yr = mode === "year",
    qt = mode === "quarter";
  const sel = parsePeriod(mode, asText(value));
  const [base, setBase] = useState(() => {
    const y0 = initialYear ?? sel?.y ?? T.getFullYear();
    return yr ? y0 - (y0 % 10) : y0;
  });
  const [dir, setDir] = useState("");
  // 달 · 분기 보기는 보는 해의 1월로 알림 · 해 보기(10년)는 한 해가 아니라 알리지 않음
  useEffect(() => {
    if (!yr) onViewChange?.(base, 1);
  }, [base]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (n) => {
    setDir(n > 0 ? "from-r" : "from-l");
    setBase((b) => b + n * (yr ? 10 : 1));
  };
  const items = yr
    ? Array.from({ length: 12 }, (_, i) => ({
        y: base - 1 + i,
        n: 0,
        out: i === 0 || i === 11,
      }))
    : Array.from({ length: qt ? 4 : 12 }, (_, i) => ({ y: base, n: i + 1 }));
  const span = (it) => {
    const n = it.n ?? 0;
    return yr
      ? [new Date(it.y, 0, 1), new Date(it.y, 11, 31)]
      : qt
        ? [new Date(it.y, (n - 1) * 3, 1), new Date(it.y, n * 3, 0)]
        : [new Date(it.y, n - 1, 1), new Date(it.y, n, 0)];
  };
  const key = (it) =>
    yr ? String(it.y) : qt ? `${it.y}-Q${it.n}` : `${it.y}-${pad2(it.n ?? 0)}`;
  const now = {
    y: T.getFullYear(),
    n: yr ? 0 : qt ? Math.floor(T.getMonth() / 3) + 1 : T.getMonth() + 1,
  };
  const pick = (it) => {
    if (nav) {
      onNav?.(it);
      return;
    }
    onChange?.(key(it));
    onDone?.();
  }; // nav = 위 단계 — 값 대신 아래 단계로
  const title = yr ? `${base} – ${base + 9}` : `${base}년`;
  return (
    <div
      {...root}
      className={cx("ds-cal ds-cal--period", className, root?.className)}
      role="group"
      aria-label={yr ? "연도 선택" : qt ? "분기 선택" : "달 선택"}
    >
      <div className="ds-cal__head">
        {onUp ? (
          <button
            type="button"
            className="ds-cal__up"
            aria-live="polite"
            aria-label={`${title} · 연도 고르기`}
            onClick={() => onUp(base)}
          >
            {title}
            <LuChevronDown size={16} aria-hidden="true" />
          </button>
        ) : (
          <b aria-live="polite">{title}</b>
        )}
        <div className="ds-cal__nav">
          <button
            type="button"
            className="ds-cal__today"
            onClick={() => pick(now)}
          >
            {yr ? "올해" : qt ? "이번 분기" : "이번 달"}
          </button>
          <button
            type="button"
            className="ds-ib ds-ib--sm"
            aria-label={yr ? "이전 10년" : "이전 해"}
            disabled={new Date(base, 0, 0) < MIN}
            onClick={() => go(-1)}
          >
            <LuChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="ds-ib ds-ib--sm"
            aria-label={yr ? "다음 10년" : "다음 해"}
            disabled={new Date(yr ? base + 10 : base + 1, 0, 1) > MAX}
            onClick={() => go(1)}
          >
            <LuChevronRight size={18} />
          </button>
        </div>
      </div>
      <div
        key={base}
        className={cx("ds-cal__cells", qt && "ds-cal__cells--q", dir)}
      >
        {items.map((it) => {
          const k = key(it),
            [a, b] = span(it),
            on = sel && key(sel) === k;
          return (
            <button
              key={k}
              type="button"
              disabled={b < MIN || a > MAX}
              aria-pressed={!!on}
              className={cx(
                "ds-cal__cell",
                on && "is-selected",
                k === key(now) && "is-now",
                it.out && "is-outside",
              )}
              onClick={() => pick(it)}
            >
              {yr ? (
                it.y
              ) : qt ? (
                <>
                  {it.n}분기
                  <small>
                    {(it.n ?? 0) * 3 - 2} – {(it.n ?? 0) * 3}월
                  </small>
                </>
              ) : (
                `${it.n}월`
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** 날짜 칸(하루 · 주 · 기간) — 주는 일요일 시작 줄을 고르고 값은 그 주 일요일 */
function DayGrid({
  mode = "day",
  value,
  onChange,
  holidays = [],
  min,
  max,
  onDone,
  minuteStep = 10,
  weekStart = "sun",
  weekendColor = true,
  presets,
  initialMonth,
  onUp,
  onViewChange,
  footClear,
  dial,
  className,
  root,
}) {
  const T = useMemo(() => {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return t;
  }, []);
  const MIN = min ? day(min.slice(0, 10)) : new Date(T.getFullYear() - 5, 0, 1),
    MAX = max ? day(max.slice(0, 10)) : new Date(T.getFullYear() + 2, 11, 31);
  const rv = asRange(value), // 기간 값
    sv = asText(value); // 날 · 주 · 날+시각 값
  const rng = isRange(mode),
    wk = mode === "week",
    dt = mode === "day-time";
  const vDay = dt ? sv?.slice(0, 10) : sv,
    tm = (dt && sv?.slice(11, 16)) || "09:00",
    minT =
      dt && min && min.length > 10 && vDay === min.slice(0, 10)
        ? min.slice(11, 16)
        : undefined; // day-time — 고른 날이 min 날이면 시각도 min 부터
  const s0 = fromISO(rng ? rv?.start : vDay),
    e0 = rng ? fromISO(rv?.end) : wk && sv ? addDays(day(sv), 6) : null;
  const [view, setView] = useState(() => {
    const b = initialMonth ?? s0 ?? T;
    return new Date(b.getFullYear(), b.getMonth(), 1);
  });
  const [act, setAct] = useState(s0 && !e0 ? "e" : "s");
  const [dir, setDir] = useState("");
  const H = useMemo(
    () => Object.fromEntries(holidays.map((h) => [h.date, h.name])),
    [holidays],
  );
  const y = view.getFullYear(),
    m = view.getMonth(),
    ws = weekStart === "mon" ? 1 : 0,
    off = (new Date(y, m, 1).getDay() - ws + 7) % 7;
  const tot = Math.ceil((off + new Date(y, m + 1, 0).getDate()) / 7) * 7;
  useEffect(() => {
    onViewChange?.(y, m + 1);
  }, [y, m]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (n) => {
    setDir(n > 0 ? "from-r" : "from-l");
    setView(new Date(y, m + n, 1));
  };
  const same = (v) => !!v?.start && v.start === v.end;
  const fixEnd = (v) =>
    same(v) && mins(v.endTime ?? "18:00") < mins(v.startTime ?? "09:00")
      ? { ...v, endTime: v.startTime ?? "09:00" }
      : v; // 같은 날이면 종료는 시작보다 이를 수 없음
  const withTimes = (v) =>
    mode === "range-time"
      ? {
          ...v,
          startTime: v.startTime ?? "09:00",
          endTime: v.endTime ?? "18:00",
        }
      : v; // 칸에 보이는 시각이 늘 값에도 있게
  // 기간 값은 고르는 동안 end 가 비어 있을 수 있다 — 꼴은 DateRange 로 넘긴다
  const emit = (patch) =>
    onChange?.(rng ? fixEnd(withTimes({ ...rv, ...patch })) : patch.start);
  const [own, setOwn] = useState(null);
  // 시각 휠 · 다이얼을 연 줄 — 's' · 'e' · null(PC 패널 다이얼은 DatePicker 가 가짐 — 뜬 동안 패널의 바깥 누름 · Esc 를 다이얼에 넘김)
  const [tSide, setTSide] = dial ? [dial.side, dial.set] : [own, setOwn];
  const snap = useRef(value); // 다이얼을 연 때 값 — Esc 는 이 값으로
  // 손으로 친 시각을 범위 · 단계에 맞췄을 때 까닭 한 줄(잠시 보임)
  const [note, setNote] = useTimeNote();
  const lastSide = useRef("s");
  if (tSide) lastSide.current = tSide;
  const pick = (d) => {
    if (d < MIN || d > MAX) return;
    if (d.getMonth() !== m) setView(new Date(d.getFullYear(), d.getMonth(), 1));
    if (dt) {
      const iso = toISO(d),
        lo =
          min && min.length > 10 && iso === min.slice(0, 10)
            ? min.slice(11, 16)
            : null;
      onChange?.(`${iso}T${lo && mins(tm) < mins(lo) ? lo : tm}`);
      return;
    } // 시각을 고를 수 있게 열어 둠
    if (!rng) {
      emit({ start: toISO(wk ? weekHead(d, ws) : d) });
      onDone?.();
      return;
    }
    if (act === "s" || !s0) {
      emit({ start: toISO(d), end: e0 && e0 >= d ? rv?.end : "" });
      setAct("e");
    } else if (d < s0) {
      emit({ start: toISO(d), end: rv?.start });
      setAct("s");
    } else {
      emit({ end: toISO(d) });
      setAct("s");
    }
  };
  const today = () => {
    setView(new Date(T.getFullYear(), T.getMonth(), 1));
    pick(T);
  };
  // 날 칸은 한 칸만 Tab 순서(roving) — 키로 옮긴 날 → 보이는 달의 고른 날 → 오늘 → 그 달 첫 고를 수 있는 날
  const [cur, setCur] = useState(null);
  const moved = useRef(false);
  const inView = (k) => {
    const d = k && day(k);
    return (
      !!d && d.getFullYear() === y && d.getMonth() === m && d >= MIN && d <= MAX
    );
  };
  const firstOk = () => {
    for (let i = 1; i <= 31; i++) {
      const d = new Date(y, m, i);
      if (d.getMonth() !== m) break;
      if (d >= MIN && d <= MAX) return toISO(d);
    }
    return null;
  };
  const tabDay = [cur, s0 && toISO(s0), toISO(T)].find(inView) ?? firstOk();
  // ← → 하루 · ↑ ↓ 한 주 · Home End 주 처음 · 끝 · PageUp/Down 한 달 · Shift+PageUp/Down 한 해(APG 날짜 격자)
  const gridKey = (e) => {
    if (isComposing(e) || e.altKey || e.metaKey || e.ctrlKey) return;
    const from = e.target.dataset?.day;
    if (!from) return;
    const to = moveDay(from, e.key, { shift: e.shiftKey, weekStart: ws });
    if (!to) return;
    e.preventDefault();
    const d = day(to),
      c = d < MIN ? MIN : d > MAX ? MAX : d;
    if (c.getFullYear() !== y || c.getMonth() !== m) {
      setDir(c > view ? "from-r" : "from-l");
      setView(new Date(c.getFullYear(), c.getMonth(), 1));
    }
    moved.current = true;
    setCur(toISO(c));
  };
  const gridRef = useRef(null);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    gridRef.current?.querySelector(`[data-day="${cur}"]`)?.focus();
  }, [cur, y, m]);
  const cells = [];
  for (let i = 0; i < tot; i++) {
    const d = new Date(y, m, 1 - off + i),
      k = toISO(d),
      oth = d.getMonth() !== m,
      wd = d.getDay(),
      hol = H[k];
    const isS = s0 && +d === +s0,
      isE = e0 && +d === +e0,
      inR = (rng || wk) && s0 && e0 && d >= s0 && d <= e0,
      out = d < MIN || d > MAX;
    cells.push(
      <button
        key={k}
        type="button"
        disabled={out}
        data-day={k}
        tabIndex={k === tabDay ? 0 : -1}
        onClick={() => {
          setCur(k);
          pick(d);
        }}
        aria-pressed={!!(isS || isE)}
        aria-label={`${lab(d)}${hol ? ` ${hol}` : ""}${+d === +T ? " 오늘" : ""}`}
        title={hol}
        className={cx(
          "ds-cal__day",
          oth && "is-outside",
          ((weekendColor && wd === 0) || hol) && "is-red",
          weekendColor && wd === 6 && !hol && "is-blue",
          +d === +T && "is-today",
          (isS || isE) && "is-selected",
          inR && "is-in",
          inR && isS && "is-start",
          inR && isE && "is-end",
        )}
      >
        <span>{d.getDate()}</span>
      </button>,
    );
  }
  const time = (k, t) => {
    // 같은 날 시작을 종료 뒤로 옮기면 종료도 같은 길이만큼 따라감
    let next = { ...rv, [k]: t };
    if (
      k === "startTime" &&
      same(next) &&
      mins(next.endTime ?? "18:00") < mins(t)
    ) {
      const dur = Math.max(
        0,
        mins(rv?.endTime ?? "18:00") - mins(rv?.startTime ?? "09:00"),
      );
      next = {
        ...next,
        endTime: minToTime(Math.min(mins(t) + dur, 23 * 60 + 59)),
      };
    }
    onChange?.(fixEnd(withTimes(next)));
  };
  const tk = lastSide.current === "e" ? "endTime" : "startTime";
  const presetRef = useRef(null),
    edges = useScrollEdges(presetRef);
  const presetList = useMemo(() => {
    // 기간 빠른 선택 — true 면 기본 묶음 · 배열이면 그대로({ label, start, end }) · 고를 수 있는 범위 밖은 뺌
    if (!rng || !presets) return [];
    const y0 = T.getFullYear(),
      m0 = T.getMonth();
    const list = Array.isArray(presets)
      ? presets
      : [
          ["오늘", T, T],
          ["1주일", addDays(T, -6), T],
          ["1개월", addDays(new Date(y0, m0 - 1, T.getDate()), 1), T],
          ["3개월", addDays(new Date(y0, m0 - 3, T.getDate()), 1), T],
        ].map(([label, a, b]) => ({ label, start: toISO(a), end: toISO(b) }));
    return list.filter((p) => day(p.start) >= MIN && day(p.end) <= MAX);
  }, [rng, presets, T]); // eslint-disable-line react-hooks/exhaustive-deps
  const applyPreset = (p) => {
    emit({ start: p.start, end: p.end });
    const e = day(p.end);
    setView(new Date(e.getFullYear(), e.getMonth(), 1));
    setAct("s");
  };
  const wheelRef = useRef(null),
    reduce = useMedia("(prefers-reduced-motion: reduce)");
  // 휠을 펴면 팝업 · 창 안에서 휠까지 보이게 — 펼침(--transition-fold)이 끝난 뒤(PC 패널 다이얼은 따로 뜨는 패널이라 휠 칸이 없음)
  useEffect(() => {
    if (!tSide) return undefined;
    const t = setTimeout(
      () =>
        wheelRef.current?.scrollIntoView({
          block: "nearest",
          behavior: reduce ? "auto" : "smooth",
        }),
      reduce ? 0 : tokenMs("fold") + MOTION_GRACE,
    );
    return () => clearTimeout(t);
  }, [tSide, reduce]);
  // 시각 휠 값 — 날짜 하나는 그 시각(날짜가 없으면 시각만으로 값을 내지 않음) · 기간은 마지막으로 연 줄(시작 · 종료)의 시각
  const wp = dt
    ? {
        value: tm,
        onChange: (t) => vDay && onChange?.(`${vDay}T${t}`),
        min: minT,
      }
    : {
        value: rv?.[tk] ?? (tk === "endTime" ? "18:00" : "09:00"),
        onChange: (t) => time(tk, t),
        min:
          tk === "endTime" && same(rv) ? (rv?.startTime ?? "09:00") : undefined,
      };
  // 날짜를 지우면(날짜 하나 + 시각) 시각 휠 · 다이얼을 닫음 — 날짜를 다시 고르면 다시 연다
  useEffect(() => {
    if (dt && !vDay) setTSide(null);
  }, [vDay]); // eslint-disable-line react-hooks/exhaustive-deps
  // 기간 지우기(달력 안 버튼) — 꺼지며 잃는 포커스는 달력 날 칸(Tab 칸)으로(누른 버튼이 포커스를 가졌을 때)
  const clear = (e) => {
    const had = document.activeElement === e.currentTarget;
    onChange?.({ ...rv, start: "", end: "" });
    setAct("s");
    if (had)
      requestAnimationFrame(() =>
        refocus(gridRef.current?.querySelector('[data-day][tabindex="0"]')),
      );
  };
  const trg = useRef(null);
  // Esc 는 연 때 값으로 · 확인 · Enter · 바깥 누름 · 밖으로 간 포커스는 고른 시각 그대로(고르는 대로 줄에 보였으므로)
  const closeDial = (why) => {
    if (why === "esc") onChange?.(snap.current);
    setTSide(null);
  };
  // 시각 휠 하나 — PC 패널은 줄의 시각 누름 칸 아래 팝오버 다이얼 · 폰 창 · 화면에 둔 달력은 아래 줄 밑에 펼침
  const below = dial ? (
    <Dial
      key={tk}
      anchor={trg}
      open={!!tSide}
      onClose={closeDial}
      shape={dial.shape}
      aria-label={dt ? "시각" : tk === "endTime" ? "종료 시각" : "시작 시각"}
      minuteStep={minuteStep}
      {...wp}
    />
  ) : (
    <Collapse open={!!tSide}>
      <div className="ds-cal__wheel" ref={wheelRef}>
        <TimeWheel key={tk} {...wp} onNote={setNote} minuteStep={minuteStep} />
      </div>
    </Collapse>
  );
  // 줄의 시각 — PC 패널은 누르면 다이얼이 뜨는 누름 칸(Enter · Space) · 폰 창 · 화면에 둔 달력은 글자로도 치는 칸(누르면 아래 휠)
  const rowTime = (k, name, t, put, lo, off) => {
    const on = tSide === k,
      toggle = () => {
        setAct(k);
        if (!on) snap.current = value;
        setTSide(on ? null : k);
      };
    return dial ? (
      <button
        type="button"
        ref={k === lastSide.current ? trg : undefined}
        className="ds-cal__row-time"
        disabled={off}
        aria-haspopup="dialog"
        aria-expanded={on}
        aria-label={`${name} ${t}`}
        onClick={toggle}
      >
        {t}
      </button>
    ) : (
      <TimeInput
        className="ds-cal__row-time"
        disabled={off}
        aria-expanded={on}
        aria-label={name}
        value={t}
        minuteStep={minuteStep}
        min={lo}
        onChange={put}
        onToggle={toggle}
        onNote={setNote}
      />
    );
  };
  return (
    <div
      {...root}
      className={cx("ds-cal", className, root?.className)}
      role="group"
      aria-label="날짜 선택"
    >
      <div className="ds-cal__head">
        {onUp ? (
          <button
            type="button"
            className="ds-cal__up"
            aria-live="polite"
            aria-label={`${y}년 ${m + 1}월 · 달 고르기`}
            onClick={() => onUp(view)}
          >
            {y}년 {m + 1}월<LuChevronDown size={16} aria-hidden="true" />
          </button>
        ) : (
          <b aria-live="polite">
            {y}년 {m + 1}월
          </b>
        )}
        <div className="ds-cal__nav">
          {!presetList.length && (
            <button type="button" className="ds-cal__today" onClick={today}>
              {wk ? "이번 주" : "오늘"}
            </button>
          )}{" "}
          {/* 빠른 선택에 「오늘」이 있으면 헤더 버튼은 겹쳐서 뺌 */}
          <button
            type="button"
            className="ds-ib ds-ib--sm"
            aria-label="이전 달"
            disabled={new Date(y, m, 0) < MIN}
            onClick={() => go(-1)}
          >
            <LuChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="ds-ib ds-ib--sm"
            aria-label="다음 달"
            disabled={new Date(y, m + 1, 1) > MAX}
            onClick={() => go(1)}
          >
            <LuChevronRight size={18} />
          </button>
        </div>
      </div>
      {presetList.length > 0 && (
        <div
          ref={presetRef}
          className={cx(
            "ds-cal__presets",
            edges.l && "is-more-l",
            edges.r && "is-more-r",
          )}
          role="group"
          aria-label="기간 빠른 선택"
        >
          {presetList.map((p) => (
            <Chip
              key={p.label}
              size="xs"
              selected={rv?.start === p.start && rv?.end === p.end}
              onClick={() => applyPreset(p)}
            >
              {p.label}
            </Chip>
          ))}
        </div>
      )}
      <div className="ds-cal__week">
        {[...WEEK.slice(ws), ...WEEK.slice(0, ws)].map((w) => (
          <span
            key={w}
            className={
              !weekendColor
                ? ""
                : w === "일"
                  ? "is-red"
                  : w === "토"
                    ? "is-blue"
                    : ""
            }
          >
            {w}
          </span>
        ))}
      </div>
      <div
        key={`${y}-${m}`}
        ref={gridRef}
        className={cx("ds-cal__grid", dir)}
        onKeyDown={gridKey}
      >
        {cells}
      </div>
      {mode === "range" && (
        <div className="ds-cal__range">
          <button
            type="button"
            className={cx("ds-cal__side", act === "s" && "is-on")}
            aria-label={`시작일 ${lab(s0, "")}`}
            onClick={() => setAct("s")}
          >
            <b className={s0 ? "" : "is-none"}>{lab(s0, "시작일")}</b>
          </button>
          <LuArrowRight
            className="ds-cal__arrow"
            size={16}
            aria-hidden="true"
          />
          <button
            type="button"
            className={cx("ds-cal__side", act === "e" && "is-on")}
            aria-label={`종료일 ${lab(e0, "")}`}
            onClick={() => setAct("e")}
          >
            <b className={e0 ? "" : "is-none"}>{lab(e0, "종료일")}</b>
          </button>
          {!footClear && (
            <button
              type="button"
              className="ds-cal__clear"
              disabled={!s0 && !e0}
              onClick={clear}
            >
              <LuUndo2 size={14} />
              지우기
            </button>
          )}
        </div>
      )}
      {dt && ( // 날짜 하나 + 시각 — range-time 과 같은 줄 · 칸 오른쪽 끝 시각 → 휠(PC 패널은 다이얼) · 줄이 하나라 편집 중 링(is-on)를 켜지 않음
        <div className="ds-cal__rows">
          <div className="ds-cal__side ds-cal__side--row">
            <span className="ds-cal__side-hit">
              <b className={s0 ? "" : "is-none"}>{lab(s0, "날짜")}</b>
            </span>
            {rowTime("s", "시각", tm, wp.onChange, minT, !s0)}
          </div>
          <TimeNote note={note} />
          {below}
        </div>
      )}
      {mode === "range-time" && ( // 기간(range)과 같은 시작 · 종료 칸을 세로로 · 칸 오른쪽 끝에 시각 — 고른 칸이 달력이 바꿀 쪽
        <div className="ds-cal__rows">
          {[
            ["s", "시작일", s0, "startTime", "09:00"],
            ["e", "종료일", e0, "endTime", "18:00"],
          ].map(([k, l, d, tk2, t0]) => (
            <div
              key={k}
              className={cx(
                "ds-cal__side",
                "ds-cal__side--row",
                act === k && "is-on",
              )}
            >
              <button
                type="button"
                className="ds-cal__side-hit"
                aria-label={`${l} ${lab(d, "")}`}
                onClick={() => {
                  setAct(k);
                  setTSide(null);
                }}
              >
                <b className={d ? "" : "is-none"}>{lab(d, l)}</b>
              </button>
              {rowTime(
                k,
                `${l.slice(0, 2)} 시각`,
                rv?.[tk2] ?? t0,
                (t) => time(tk2, t),
                k === "e" && same(rv) ? (rv?.startTime ?? "09:00") : undefined,
              )}
            </div>
          ))}
          <TimeNote note={note} />
          {below}
          {!footClear && (
            <button
              type="button"
              className="ds-cal__clear"
              disabled={!s0 && !e0}
              onClick={clear}
            >
              <LuUndo2 size={14} />
              지우기
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * PC 패널 시각 다이얼 — 줄의 시각 누름 칸 아래 · 오른끝을 누름 칸 오른끝에 맞춘 팝오버(달력 패널 밖으로 나가지 않음 · 넘치면 뒤집음 · useFloating) · 고르는 대로 줄에 보임
 * TimePicker PC 패널 · 확인 하나(고른 시각 그대로 다이얼만 닫음 — 값은 달력의 확인이 냄) · 바깥 누름 · Esc 는 다이얼만 닫음(뜬 동안 달력 패널은 받지 않음 — DatePicker) · 휠 칸의 Enter 도 확인 · 키보드로 열면 시 칸 · 닫으면 누름 칸으로
 */
function Dial({ anchor, open, onClose, ...panel }) {
  const el = useRef(null);
  const style = useFloating(anchor, el, open, {
    matchWidth: false,
    minWidth: 0,
    maxHeight: 9999,
    align: "end",
  });
  const pres = usePresence(open, "fast");
  const close = (why) => {
    const inside = el.current?.contains(document.activeElement);
    onClose(why);
    if (why !== "outside" || inside) refocus(anchor.current);
  };
  useDismiss(open, [anchor, el], close);
  // 포커스가 다이얼 · 누름 칸 밖(달력 · 페이지)으로 가도 닫음 — 뜬 동안 값은 다이얼만 바꾼다(Esc 가 연 때 값으로 되돌림)
  useEffect(() => {
    if (!open) return undefined;
    const on = (e) =>
      !el.current?.contains(e.target) &&
      e.target !== anchor.current &&
      onClose("outside");
    document.addEventListener("focusin", on);
    return () => document.removeEventListener("focusin", on);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps -- 바깥으로 닫기는 연 줄만 비움(DatePicker setDial)
  useEffect(() => {
    if (open && lastInputWasKey())
      el.current
        ?.querySelector(".ds-wheel__col")
        ?.focus({ preventScroll: true });
  }, [open]);
  return (
    pres.mounted &&
    createPortal(
      <TimePanel
        {...panel}
        ref={el}
        className={cx(pres.closing && "is-closing", pres.entered && "is-in")}
        style={style}
        onOk={() => close("ok")}
        onKeyDownCapture={(e) => {
          // 다이얼은 body 끝에 뜨므로 Tab 이 다이얼(시 · 분 · 확인)을 벗어날 때는 누름 칸 자리에서 이어감 — 고른 시각 그대로 닫고 Shift+Tab 은 누름 칸 · Tab 은 그다음 칸(누름 칸에서 브라우저가 옮김)
          const f = el.current.querySelectorAll(
            ".ds-wheel__col, .ds-time__foot .ds-btn",
          );
          if (
            e.key === "Tab" &&
            e.target === f[e.shiftKey ? 0 : f.length - 1]
          ) {
            if (e.shiftKey) e.preventDefault();
            close("ok");
            return;
          }
          // 친 숫자는 칸을 벗어나며 넣음(휠 onBlur) · ⌘Enter 는 달력 전체 확인으로 넘김
          if (
            e.key === "Enter" &&
            !e.metaKey &&
            !e.ctrlKey &&
            !isComposing(e) &&
            e.target.classList.contains("ds-wheel__col")
          ) {
            e.preventDefault();
            close("ok");
          }
        }}
      />,
      document.body,
    )
  );
}
