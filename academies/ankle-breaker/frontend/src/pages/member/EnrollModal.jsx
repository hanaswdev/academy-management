import { useEffect, useMemo, useState } from "react";
import { LuPlus, LuTrash2 } from "react-icons/lu";
import {
  Banner,
  Button,
  Checkbox,
  DatePicker,
  Dropdown,
  IconButton,
  Modal,
  PeriodNav,
  RadioGroup,
  SectionTitle,
  Table,
  Tabs,
  TextField,
  TimePicker,
  nfc,
} from "../../design-system";
import { CLASS_KIND_OPTIONS, PAYMENT_METHOD_OPTIONS, STUDENT_OPTIONS, addDays, dayLabel, todayStr, won } from "../../constants/members";
import { useApiData } from "../../hooks/useApiData";
import { ApiError, api } from "../../utils/api";
import MonthGrid from "./MonthGrid";
import "./MemberPage.css";

const NONE = "";
const lastDay = (ym) => {
  const [y, m] = ym.split("-").map(Number);
  return `${ym}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;
};
const addMin = (hm, n) => {
  const [h, m] = hm.split(":").map(Number);
  const t = h * 60 + m + n;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

/** 결제 정보 확인(견적) */
function QuoteBox({ quote, error, kind }) {
  if (error) return <Banner tone="warning" title={error} />;
  if (!quote) return <p className="mbr-hint">날짜를 고르면 금액을 계산합니다.</p>;
  const rows = [
    ["1세션 정가", won(quote.unit_price)],
    [`정가 합계 (${quote.sessions}회)`, won(quote.list_amount)],
    [`세션 할인 ${quote.session_discount_rate}%${quote.prepay_applied ? " (3개월 선등록)" : ""}`, `- ${won(quote.session_discount_amount)}`],
    ...(quote.family_discount_amount ? [["가족 할인", `- ${won(quote.family_discount_amount)}`]] : []),
    ...(quote.manual_discount_amount ? [["추가 할인", `- ${won(quote.manual_discount_amount)}`]] : []),
  ];
  return (
    <div className="ds-stack ds-stack--item">
      {quote.age_warning && <Banner tone="warning" title={quote.age_warning} />}
      {quote.slot_blocked?.length > 0 && <Banner tone="error" title="코치 불가 시간이 있어 등록할 수 없습니다." description={quote.slot_blocked.join(" ")} />}
      {quote.slot_warnings?.length > 0 && <Banner tone="warning" title="코치의 레슨 가능 시간이 아닌 회차가 있습니다. 확인 후 등록하세요." description={quote.slot_warnings.join(" ")} />}
      {quote.capped && <Banner tone="info" title={`할인 합계가 최대 할인율 ${quote.max_discount_rate}%를 넘어 줄였습니다.`} />}
      <dl className="mbr-sum">
        {rows.map(([k, val]) => (
          <div key={k} style={{ display: "contents" }}>
            <dt>{k}</dt>
            <dd>{val}</dd>
          </div>
        ))}
        <dt className="is-total">{kind === "private" && quote.students > 1 ? "1인 금액" : "총 금액"}</dt>
        <dd className="is-total">{won(quote.total_amount)}</dd>
        {kind === "private" && quote.students > 1 && (
          <>
            <dt className="is-total">결제 금액 (× {quote.students}명, 대표 일괄 결제)</dt>
            <dd className="is-total">{won(quote.pay_amount)}</dd>
          </>
        )}
      </dl>
      {quote.months?.length > 1 && <p className="mbr-hint">첫 수업일부터 한 달씩 센 세션 수: {quote.months.map((m) => `${m.sessions}회(${m.rate}%)`).join(" · ")}</p>}
      <p className="mbr-hint">
        기간 {quote.start_date} ~ {quote.end_date}
      </p>
    </div>
  );
}

/** 그룹: 월간 달력에서 그 수업이 배치된 날짜만 고른다. */
function GroupPicker({ classId, memberId, picked, setPicked }) {
  const [month, setMonth] = useState(todayStr().slice(0, 7));
  const [weeks, setWeeks] = useState("4");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const list = useApiData(classId ? `/api/member/enroll/group-sessions?class_id=${classId}&from=${month}-01&to=${lastDay(month)}&member_id=${memberId}` : null);
  const byDate = useMemo(() => {
    const m = {};
    for (const s of list.data ?? []) (m[s.date] ??= []).push(s);
    return m;
  }, [list.data]);
  const toggle = (s) => {
    if (s.full || s.mine || s.started) return;
    setPicked((p) => {
      const next = { ...p };
      if (next[s.id]) delete next[s.id];
      else next[s.id] = s;
      return next;
    });
  };
  const quick = async () => {
    const anchor = Object.values(picked).sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time))[0];
    if (!anchor) {
      setNote("먼저 시작할 날짜를 하나 고르세요.");
      return;
    }
    setBusy(true);
    setNote(null);
    try {
      const n = Math.min(52, Math.max(1, Number(weeks) || 1));
      const { data } = await api(`/api/member/enroll/group-sessions?class_id=${classId}&from=${anchor.date}&to=${addDays(anchor.date, n * 7 - 1)}&member_id=${memberId}`);
      const wd = new Date(`${anchor.date}T00:00`).getDay();
      const same = data.filter((s) => new Date(`${s.date}T00:00`).getDay() === wd && s.start_time === anchor.start_time);
      const ok = same.filter((s) => !s.full && !s.mine && !s.started);
      setPicked((p) => ({ ...p, ...Object.fromEntries(ok.map((s) => [s.id, s])) }));
      if (ok.length < n) setNote(`${n}주 중 ${ok.length}회만 골랐습니다(정원・배치 없음・이미 등록한 날짜 제외).`);
    } catch (err) {
      setNote(err.message);
    } finally {
      setBusy(false);
    }
  };
  if (!classId) return <p className="mbr-hint">클래스를 먼저 고르세요.</p>;
  return (
    <div className="ds-stack ds-stack--item">
      <div className="mbr-toolbar">
        <PeriodNav label="달" mode="month" value={month} onChange={setMonth} today />
        <span className="mbr-inline">
          <TextField size="sm" aria-label="주 수" inputMode="numeric" suffix="주" value={weeks} onValueChange={setWeeks} style={{ width: "calc(var(--spacing-3xl) * 2)" }} />
          <Button variant="outline" size="sm" onClick={quick} loading={busy}>
            매주 같은 요일로 선택
          </Button>
        </span>
      </div>
      <MonthGrid
        month={month}
        label="수업 날짜"
        day={(d) => {
          const ss = byDate[d];
          if (!ss) return { disabled: true };
          const free = ss.filter((s) => !s.full && !s.mine && !s.started);
          const isPicked = ss.some((s) => picked[s.id]);
          return {
            disabled: !free.length && !isPicked,
            picked: isPicked,
            full: !free.length && !isPicked,
            sub: ss[0].start_time,
            label: ss.map((s) => `${s.start_time} ${s.enrolled}/${s.capacity ?? "-"}${s.full ? " 정원 마감" : ""}${s.mine ? " 등록함" : ""}`).join(", "),
          };
        }}
        onPick={(d) => (byDate[d] ?? []).forEach(toggle)}
      />
      {note && <p className="mbr-note">{note}</p>}
      <p className="mbr-hint">
        고른 날짜 {Object.keys(picked).length}회. 정원이 찬 날짜・이미 등록한 날짜는 고를 수 없습니다.
      </p>
    </div>
  );
}

/** 개인: 날짜・시간(50분)・코트를 더한다. 코치・코트가 겹치면 저장할 때 막는다. */
function PrivatePicker({ coachId, courts, slots, setSlots }) {
  const [date, setDate] = useState(addDays(todayStr(), 1));
  const [time, setTime] = useState("18:00");
  const [court, setCourt] = useState(courts[0] ? String(courts[0].id) : NONE);
  const [repeat, setRepeat] = useState("1");
  const weekFrom = addDays(date, -new Date(`${date}T00:00`).getDay());
  const busy = useApiData(coachId ? `/api/member/enroll/coach-busy?coach_id=${coachId}&from=${weekFrom}&to=${addDays(weekFrom, 6)}` : null);
  // 코치 일정(23)의 레슨 가능・불가 시간
  const avail = useApiData(coachId ? `/api/coach/schedule/availability?coach_id=${coachId}&from=${weekFrom}&to=${addDays(weekFrom, 6)}` : null);
  const add = () => {
    const n = Math.min(26, Math.max(1, Number(repeat) || 1));
    const more = Array.from({ length: n }, (_, i) => ({ date: addDays(date, i * 7), start_time: time, court_id: Number(court) }));
    setSlots((s) => {
      const keys = new Set(s.map((x) => `${x.date} ${x.start_time}`));
      return [...s, ...more.filter((x) => !keys.has(`${x.date} ${x.start_time}`))].sort((a, b) => `${a.date} ${a.start_time}`.localeCompare(`${b.date} ${b.start_time}`));
    });
  };
  const courtName = (id) => courts.find((c) => c.id === id)?.name ?? "-";
  const dayBusy = (busy.data ?? []).filter((b) => b.date === date);
  const dayAvail = (avail.data?.days ?? []).find((x) => x.date === date);
  const span = (x) => (x.all_day ? "하루 종일" : `${x.start}~${x.end}`);
  // 고른 시간(50분)이 코치 일정・불가 시간과 겹치면 추가를 막는다
  const end = time && addMin(time, 50);
  const overlaps = (s, e) => time && s.slice(0, 5) < end && time < e.slice(0, 5);
  const dayOff = dayAvail?.unavailable.find((x) => x.all_day);
  const clash = coachId && time && !dayOff
    ? dayBusy.find((b) => overlaps(b.start_time, b.end_time))
      ?? dayAvail?.unavailable.find((x) => overlaps(x.start, x.end))
    : null;
  const dateError = coachId && dayOff ? `코치 불가일: 하루 종일${dayOff.memo ? ` (${dayOff.memo})` : ""}` : null;
  const timeError = clash
    ? clash.start_time
      ? `코치 일정과 겹침: ${clash.start_time.slice(0, 5)}~${clash.end_time.slice(0, 5)} ${clash.title}`
      : `코치 불가 시간: ${span(clash)}${clash.memo ? ` (${clash.memo})` : ""}`
    : null;
  return (
    <div className="ds-stack ds-stack--item">
      <div className="mbr-slot-add">
        <DatePicker label="날짜" value={date} onChange={setDate} min={todayStr()} error={dateError} />
        <TimePicker label="시작 시간" minuteStep={10} value={time} onChange={setTime} error={timeError} />
        <Dropdown label="코트" options={courts.map((c) => ({ value: String(c.id), label: `${c.parent_id ? "└ " : ""}${c.name}` }))} value={court} onChange={(x) => setCourt(x ?? NONE)} />
        <span className="mbr-inline">
          <TextField size="md" aria-label="반복 주 수" inputMode="numeric" suffix="주" value={repeat} onValueChange={setRepeat} style={{ width: "calc(var(--spacing-3xl) * 2)" }} />
          <Button variant="secondary" icon={LuPlus} onClick={add} disabled={!date || !time || !court || !!dateError || !!timeError}>
            추가
          </Button>
        </span>
      </div>
      <p className="mbr-hint">
        50분 수업. {time && `${time}~${addMin(time, 50)}`} · 반복 주 수만큼 매주 같은 요일・시간으로 더합니다.
        {coachId && (dayBusy.length ? ` ${dayLabel(date)} 코치 일정: ${dayBusy.map((b) => `${b.start_time}~${b.end_time} ${b.title}`).join(", ")}` : ` ${dayLabel(date)} 코치 일정 없음`)}
        {dayAvail?.unavailable.length > 0 && ` · 불가(선택 불가): ${dayAvail.unavailable.map((x) => `${span(x)}${x.memo ? ` ${x.memo}` : ""}`).join(", ")}`}
        {avail.data?.has_available &&
          (dayAvail?.free.length
            ? ` · 레슨 가능(남은 시간): ${dayAvail.free.map(span).join(", ")}`
            : " · 이날 레슨 가능 시간 없음(고르면 경고)")}
      </p>
      <Table
        label="개인 수업 시간"
        columns={[
          { key: "seq", label: "회차", align: "right", render: (r) => r.i + 1 },
          { key: "date", label: "날짜", render: (r) => dayLabel(r.date) },
          { key: "time", label: "시간", render: (r) => `${r.start_time}~${addMin(r.start_time, 50)}` },
          { key: "court", label: "코트", render: (r) => courtName(r.court_id) },
          { key: "del", label: "", align: "right", render: (r) => <IconButton icon={LuTrash2} size="sm" label={`${r.i + 1}회차 빼기`} onClick={() => setSlots((s) => s.filter((_, j) => j !== r.i))} /> },
        ]}
        rows={slots.map((s, i) => ({ ...s, i }))}
        rowKey={(r) => `${r.date} ${r.start_time}`}
        empty="수업 시간을 더하세요."
      />
    </div>
  );
}

/** 수강 등록 (19): group / private */
export default function EnrollModal({ member, onClose, onSaved }) {
  const options = useApiData("/api/member/enroll/options");
  const others = useApiData(`/api/member/members/search?exclude=${member.id}`);
  const [kind, setKind] = useState("group");
  const [classId, setClassId] = useState(NONE);
  const [picked, setPicked] = useState({});
  const [coachId, setCoachId] = useState(NONE);
  const [students, setStudents] = useState("1");
  const [coMembers, setCoMembers] = useState([]);
  const [slots, setSlots] = useState([]);
  const [prepay, setPrepay] = useState(false);
  const [family, setFamily] = useState(NONE);
  const [manualPolicy, setManualPolicy] = useState(NONE);
  const [manualRate, setManualRate] = useState("");
  const [manualAmount, setManualAmount] = useState("");
  const [manualReason, setManualReason] = useState("");
  const [method, setMethod] = useState("transfer");
  const [memo, setMemo] = useState("");
  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const o = options.data;
  const policies = o?.policies ?? [];
  const coach = o?.coaches.find((c) => String(c.id) === coachId);
  const cls = o?.classes.find((c) => String(c.id) === classId);

  const body = useMemo(() => {
    const common = {
      class_kind: kind,
      payment_method: method,
      manual_policy_id: manualPolicy ? Number(manualPolicy) : null,
      manual_rate: manualRate || null,
      manual_amount: manualRate ? null : manualAmount || null,
      manual_discount_reason: nfc(manualReason.trim()) || null,
      memo: nfc(memo.trim()) || null,
    };
    if (kind === "group") {
      return { ...common, group_class_id: classId ? Number(classId) : null, session_ids: Object.keys(picked).map(Number), prepay, family_policy_id: family ? Number(family) : null };
    }
    return { ...common, coach_id: coachId ? Number(coachId) : null, students_per_coach: Number(students), co_member_ids: coMembers.map(Number), slots };
  }, [kind, method, manualPolicy, manualRate, manualAmount, manualReason, memo, classId, picked, prepay, family, coachId, students, coMembers, slots]);

  const ready = kind === "group" ? body.group_class_id && body.session_ids.length : body.coach_id && body.slots.length && body.co_member_ids.length === Number(students) - 1;
  useEffect(() => {
    if (!ready) return undefined;
    const t = setTimeout(() => {
      api(`/api/member/members/${member.id}/quote`, { method: "POST", body })
        .then(({ data }) => {
          setQuote(data);
          setQuoteError(null);
        })
        .catch((err) => {
          setQuote(null);
          setQuoteError(err instanceof ApiError && err.fields ? Object.values(err.fields)[0] : err.message);
        });
    }, 300);
    return () => clearTimeout(t);
  }, [body, ready, member.id]);

  const pickPolicy = (id) => {
    setManualPolicy(id ?? NONE);
    const p = policies.find((x) => String(x.id) === id);
    setManualRate(p?.rate != null ? String(p.rate) : "");
    setManualAmount(p?.amount != null ? String(p.amount) : "");
  };

  const save = async () => {
    setSaving(true);
    setFormError(null);
    try {
      const { data } = await api(`/api/member/members/${member.id}/enrollments`, { method: "POST", body });
      onSaved(data);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const coachPrices = coach ? STUDENT_OPTIONS.map((s) => ({ ...s, disabled: coach.prices[s.value] == null, label: `${s.label}${coach.prices[s.value] != null ? ` · ${won(coach.prices[s.value])}` : ""}` })) : STUDENT_OPTIONS;
  const studentLabel = `학생 수 : 코치 = ${students}:1`;

  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title="수강 등록"
      description={`${member.name}${member.age != null ? ` (만 ${member.age}세)` : ""}`}
      size="xl"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: "저장(입금대기)", loading: saving, disabled: !ready || !quote || quote.slot_blocked?.length > 0 }}
      dirty={Boolean(Object.keys(picked).length || slots.length)}
    >
      <div className="ds-stack">
        {(formError || options.error) && <Banner tone="error" title={formError || options.error} />}
        <Tabs variant="segment" label="클래스 타입" items={CLASS_KIND_OPTIONS} value={kind} onChange={(k) => { setKind(k); setQuote(null); setQuoteError(null); }} />
        {kind === "group" ? (
          <>
            <Dropdown
              label="클래스"
              placeholder="선택"
              searchable
              options={(o?.classes ?? []).map((c) => ({
                value: String(c.id),
                label: c.title,
                description: `${c.age_max == null ? `${c.age_min}세 이상` : `${c.age_min}-${c.age_max}세`} · 정원 ${c.capacity}명 · ${c.unit_price != null ? `1세션 ${won(c.unit_price)}` : "가격 없음"}`,
              }))}
              value={classId || undefined}
              onChange={(x) => { setClassId(x ?? NONE); setPicked({}); }}
              error={errors.group_class_id}
              required
            />
            {cls && member.age != null && (member.age < cls.age_min || (cls.age_max != null && member.age > cls.age_max)) && (
              <Banner tone="warning" title={`나이(만 ${member.age}세)가 클래스 연령을 벗어납니다. 그래도 등록할 수 있습니다.`} />
            )}
            <GroupPicker key={classId} classId={classId} memberId={member.id} picked={picked} setPicked={setPicked} />
            {errors.session_ids && <p className="mbr-overdue mbr-note">{errors.session_ids}</p>}
          </>
        ) : (
          <>
            <div className="mbr-form-row">
              <Dropdown
                label="코치"
                placeholder="선택"
                options={(o?.coaches ?? []).map((c) => ({ value: String(c.id), label: c.name }))}
                value={coachId || undefined}
                onChange={(x) => { setCoachId(x ?? NONE); setStudents("1"); setCoMembers([]); }}
                error={errors.coach_id}
                required
              />
              <Dropdown label="수업 인원" hint={studentLabel} options={coachPrices} value={students} onChange={(x) => { setStudents(x ?? "1"); setCoMembers([]); }} error={errors.students_per_coach} disabled={!coach} />
            </div>
            {Number(students) > 1 && (
              <Dropdown
                label={`함께 듣는 멤버 (${Number(students) - 1}명)`}
                hint="2명 이상 수업은 이 멤버가 대표로 일괄 결제합니다. 회차・출석은 멤버마다 따로 기록됩니다."
                multiple
                searchable
                options={(others.data ?? []).map((m) => ({ value: String(m.id), label: `${m.name}${m.age != null ? ` (${m.age})` : ""}` }))}
                value={coMembers}
                onChange={(x) => setCoMembers((x ?? []).slice(0, Number(students) - 1))}
                error={errors.co_member_ids}
              />
            )}
            {o && <PrivatePicker coachId={coachId} courts={o.courts.filter((c) => c.is_active !== false)} slots={slots} setSlots={setSlots} />}
            {errors.slots && <p className="mbr-overdue mbr-note">{errors.slots}</p>}
          </>
        )}

        <div className="ds-stack ds-stack--item">
          <SectionTitle title="할인" meta="세션 할인은 자동 적용(14 할인 순서: 세션 → 가족 → 추가)" />
          {kind === "group" && (
            <div className="mbr-form-row">
              <Checkbox label="3개월 선등록" description="3개월 이상 한 번에 결제하면 각 달 구간의 선등록 할인율" checked={prepay} onChange={setPrepay} />
              <Dropdown
                label="가족 할인"
                options={[{ value: NONE, label: "적용 안 함" }, ...policies.filter((p) => p.discount_type === "family").map((p) => ({ value: String(p.id), label: p.title, description: p.condition_text ?? undefined }))]}
                value={family}
                onChange={(x) => setFamily(x ?? NONE)}
                hint={member.family?.length ? `가족: ${member.family.map((f) => f.name).join(", ")}` : "가족으로 묶인 멤버가 없습니다."}
              />
            </div>
          )}
          <div className="mbr-form-row mbr-form-row--3">
            <Dropdown
              label="추가 할인"
              options={[{ value: NONE, label: "적용 안 함" }, ...policies.filter((p) => p.discount_type === "manual").map((p) => ({ value: String(p.id), label: p.title }))]}
              value={manualPolicy}
              onChange={pickPolicy}
            />
            <TextField label="추가 할인율" inputMode="decimal" suffix="%" value={manualRate} onValueChange={(x) => { setManualRate(x); if (x) setManualAmount(""); }} error={errors.manual_rate} />
            <TextField label="추가 할인 금액" inputMode="numeric" suffix="원" value={manualAmount} onValueChange={(x) => { setManualAmount(x); if (x) setManualRate(""); }} error={errors.manual_amount} />
          </div>
          {(manualRate || manualAmount) && !manualPolicy && (
            <TextField label="추가 할인 사유" value={manualReason} onValueChange={setManualReason} error={errors.manual_discount_reason} required />
          )}
        </div>

        <div className="ds-stack ds-stack--item">
          <SectionTitle title="결제 정보 확인" />
          <QuoteBox quote={ready ? quote : null} error={ready ? quoteError : null} kind={kind} />
        </div>
        <RadioGroup label="결제 방법" options={PAYMENT_METHOD_OPTIONS} value={method} onChange={setMethod} />
        <p className="mbr-hint">
          저장하면 입금대기로 등록되고 시간표에 자리가 잡힙니다. 결제는 결제를 받은 뒤 &quot;결제 확인&quot;으로 처리합니다(온라인 결제 연동 전). 온라인을 고르면 결제 안내 알림톡을 보냅니다. 셔틀 등록은 셔틀 기능(21)을 만들 때 더합니다.
        </p>
        <TextField label="메모" value={memo} onValueChange={setMemo} />
      </div>
    </Modal>
  );
}
