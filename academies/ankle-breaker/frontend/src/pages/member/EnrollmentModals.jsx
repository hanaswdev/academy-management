import { useEffect, useState } from "react";
import { Banner, Checkbox, DatePicker, Dropdown, Modal, RadioGroup, TextField, TimePicker, nfc } from "../../design-system";
import FileAttach from "../../components/FileAttach";
import { PAID_METHOD_OPTIONS, addDays, dayLabel, todayStr, won } from "../../constants/members";
import { useApiData } from "../../hooks/useApiData";
import { ApiError, api } from "../../utils/api";
import { attachValue, resolveAttach } from "../../utils/files";
import "./MemberPage.css";

const NONE = "";

function useSubmit(onDone) {
  const [state, setState] = useState({ saving: false, error: null, errors: {} });
  const run = async (fn) => {
    setState({ saving: true, error: null, errors: {} });
    try {
      onDone(await fn());
    } catch (err) {
      setState({ saving: false, error: err.message, errors: err instanceof ApiError && err.fields ? err.fields : {} });
      return;
    }
    setState((s) => ({ ...s, saving: false }));
  };
  return [state, run];
}

const sessionOption = (s) => ({
  value: String(s.id),
  label: `${dayLabel(s.date)} ${s.start_time}~${s.end_time}${s.class_name ? ` · ${s.class_name}` : ""}`,
  description: [s.coach_name, s.capacity != null ? `${s.enrolled}/${s.capacity}명` : null].filter(Boolean).join(" · ") || undefined,
});

/** 체험 등록: 그룹 수업 날짜 1회, 무료. 멤버당 1회(원장・매니저가 사유를 적고 예외 허용) */
export function TrialModal({ member, hasTrial, onClose, onSaved }) {
  const options = useApiData("/api/member/enroll/options");
  const [classId, setClassId] = useState(NONE);
  const [sid, setSid] = useState(NONE);
  const [reason, setReason] = useState("");
  const [send, setSend] = useState(true);
  const [s, run] = useSubmit(onSaved);
  const today = todayStr();
  const list = useApiData(classId ? `/api/member/enroll/group-sessions?class_id=${classId}&from=${today}&to=${addDays(today, 42)}&member_id=${member.id}` : null);
  const free = (list.data ?? []).filter((x) => !x.full && !x.mine && !x.started);
  const save = () =>
    run(async () => (await api(`/api/member/members/${member.id}/trial`, { method: "POST", body: { session_id: sid ? Number(sid) : null, exception_reason: nfc(reason.trim()) || null, send_message: send } })).data);
  return (
    <Modal open onClose={(why) => why !== "confirm" && onClose()} title="체험 등록" description={`${member.name} · 무료 1회(결제 없음)`} size="md" actions={2} onConfirm={save} confirmProps={{ children: "등록", loading: s.saving, disabled: !sid }}>
      <div className="ds-stack">
        {(s.error || options.error) && <Banner tone="error" title={s.error || options.error} />}
        {hasTrial && <Banner tone="warning" title="이미 체험한 멤버입니다." description="체험은 멤버당 1회입니다. 원장・매니저는 사유를 적고 예외로 허용할 수 있습니다." />}
        <Dropdown
          label="클래스"
          placeholder="선택"
          searchable
          options={(options.data?.classes ?? []).map((c) => ({ value: String(c.id), label: c.title, description: c.age_max == null ? `${c.age_min}세 이상` : `${c.age_min}-${c.age_max}세` }))}
          value={classId || undefined}
          onChange={(x) => { setClassId(x ?? NONE); setSid(NONE); }}
        />
        {classId &&
          (free.length ? (
            <div className="mbr-pick-list">
              <RadioGroup label="날짜 (6주 안)" options={free.map(sessionOption)} value={sid} onChange={setSid} />
            </div>
          ) : (
            <p className="mbr-hint">{list.loading ? "불러오는 중…" : "6주 안에 고를 수 있는 날짜가 없습니다."}</p>
          ))}
        {s.errors.session_id && <p className="mbr-overdue mbr-note">{s.errors.session_id}</p>}
        {hasTrial && <TextField label="예외 사유" value={reason} onValueChange={setReason} required />}
        <Checkbox label="체험 수업 안내 알림톡 보내기" description="알림톡 '체험 수업 안내'(TRIAL_CONFIRMED)" checked={send} onChange={setSend} />
      </div>
    </Modal>
  );
}

/** 결제 확인(현장・계좌 입금 등을 확인한 뒤) */
export function PaymentModal({ enrollment, onClose, onSaved }) {
  const [paidOn, setPaidOn] = useState(todayStr());
  const [method, setMethod] = useState(enrollment.payment_method && enrollment.payment_method !== "online" ? enrollment.payment_method : "transfer");
  const [s, run] = useSubmit(onSaved);
  const save = () => run(async () => (await api(`/api/member/enrollments/${enrollment.id}/payment`, { method: "POST", body: { paid_on: paidOn, method } })).data);
  return (
    <Modal open onClose={(why) => why !== "confirm" && onClose()} title="결제 확인" description={`${enrollment.label} · ${won(enrollment.pay_amount)}`} size="sm" actions={2} onConfirm={save} confirmProps={{ children: "결제완료", loading: s.saving }}>
      <div className="ds-stack">
        {s.error && <Banner tone="error" title={s.error} />}
        <DatePicker label="결제일" value={paidOn} onChange={setPaidOn} max={todayStr()} error={s.errors.paid_on} required />
        <RadioGroup label="결제 수단" options={PAID_METHOD_OPTIONS} value={method} onChange={setMethod} />
        <p className="mbr-hint">결제완료로 바꾸고 수입(수강료)으로 등록합니다. 결제 완료 알림톡(ENROLLMENT_PAID)은 자동 발송 설정을 따릅니다.</p>
      </div>
    </Modal>
  );
}

/** 환불: 결제금액 − 위약금 10% − 사용분(진행한 회차 × 1세션 정가) */
export function RefundModal({ enrollment, onClose, onSaved }) {
  const preview = useApiData(`/api/member/enrollments/${enrollment.id}/refund`);
  const p = preview.data;
  const [amount, setAmount] = useState(null);
  const [reason, setReason] = useState("");
  const [method, setMethod] = useState(enrollment.paid_method ?? "transfer");
  const [on, setOn] = useState(todayStr());
  const [send, setSend] = useState(true);
  const [s, run] = useSubmit(onSaved);
  const value = amount ?? (p ? String(p.calc_amount) : "");
  const adjusted = p && value !== "" && Number(value) !== p.calc_amount;
  const save = () =>
    run(async () =>
      (await api(`/api/member/enrollments/${enrollment.id}/refund`, {
        method: "POST",
        body: { refund_amount: value, adjust_reason: nfc(reason.trim()) || null, method, refunded_on: on, send_message: send },
      })).data,
    );
  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title="환불"
      description={enrollment.label}
      size="md"
      actions={2}
      onConfirm={save}
      confirmTone="error"
      confirmProps={{ children: "환불 처리", loading: s.saving, disabled: !p }}
    >
      <div className="ds-stack">
        {(s.error || preview.error) && <Banner tone="error" title={s.error || preview.error} />}
        {p && (
          <dl className="mbr-sum">
            <dt>결제 금액</dt>
            <dd>{won(p.paid_amount)}</dd>
            <dt>위약금 ({p.penalty_rate}%)</dt>
            <dd>- {won(p.penalty_amount)}</dd>
            <dt>사용분 ({p.used_sessions}회 × 1세션 정가)</dt>
            <dd>- {won(p.used_amount)}</dd>
            <dt className="is-total">계산한 환불 금액</dt>
            <dd className="is-total">{won(p.calc_amount)}</dd>
          </dl>
        )}
        <TextField label="환불 금액" inputMode="numeric" suffix="원" value={value} onValueChange={setAmount} error={s.errors.refund_amount} required />
        {adjusted && <TextField label="조정 사유" value={reason} onValueChange={setReason} error={s.errors.adjust_reason} required />}
        <div className="mbr-form-row">
          <RadioGroup label="환불 방법" options={PAID_METHOD_OPTIONS} value={method} onChange={setMethod} />
          <DatePicker label="환불일" value={on} onChange={setOn} max={todayStr()} error={s.errors.refunded_on} required />
        </div>
        <Checkbox label="환불 완료 알림톡 보내기" description="알림톡 '환불 완료 안내'(REFUND_COMPLETED)" checked={send} onChange={setSend} />
        <p className="mbr-hint">이미 지난 결석 회차는 사용분으로 봅니다. 환불하면 남은 회차가 취소되고 지출(수강료 환불)로 등록됩니다. 온라인 결제 취소는 토스 연동 전이라 직접 처리하세요.</p>
      </div>
    </Modal>
  );
}

const ALL = "all";
const ONLY = "only";

/**
 * 개인 레슨 새 시간(같은 코치). 고를 때마다 서버에서 코치 불가・코트/대관/코치 겹침(막음)과 레슨 가능 시간 밖(경고)을 확인한다.
 * 함께 듣는 멤버가 있으면 모두 옮길지, 이 멤버만 따로 잡을지 고른다.
 */
function PrivateSlotPicker({ row, kind, o, slot, setSlot, who, setWho, check, setCheck, error }) {
  const ready = slot.date && slot.start_time && slot.court_id;
  const key = ready ? `${slot.date} ${slot.start_time} ${slot.court_id} ${who}` : null;
  useEffect(() => {
    if (!key) return undefined;
    let alive = true;
    api(`/api/member/enrollment-sessions/${row.id}/options/${kind}/check`, { method: "POST", body: { slot: { ...slot, court_id: Number(slot.court_id) }, move_all: who === ALL } })
      .then(({ data }) => alive && setCheck({ key, ...data }))
      .catch((err) => alive && setCheck({ key, error: err.fields?.slot ?? err.message, warning: null }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const cur = check?.key === key ? check : null;
  const names = o.companions.map((c) => c.member_name).join(", ");
  return (
    <div className="ds-stack ds-stack--item">
      {o.companions.length > 0 && (
        <RadioGroup
          label="함께 듣는 멤버"
          options={[
            { value: ALL, label: "모두 옮기기", description: `${names}의 같은 회차도 새 시간으로 옮깁니다.` },
            { value: ONLY, label: "이 멤버만 따로 잡기", description: `${names}은(는) 원래 시간에 수업합니다. 추가 요금 없음.` },
          ]}
          value={who}
          onChange={setWho}
        />
      )}
      <div className="mbr-slot-add mbr-slot-add--3">
        <DatePicker label="새 날짜" value={slot.date} onChange={(v) => setSlot((s) => ({ ...s, date: v ?? "" }))} min={o.window.min} max={o.window.max} required />
        <TimePicker label="시작 시간" minuteStep={10} value={slot.start_time} onChange={(v) => setSlot((s) => ({ ...s, start_time: v ?? "" }))} required />
        <Dropdown
          label="코트"
          options={o.courts.map((c) => ({ value: String(c.id), label: `${c.parent_id ? "└ " : ""}${c.name}` }))}
          value={slot.court_id}
          onChange={(v) => setSlot((s) => ({ ...s, court_id: v ?? NONE }))}
        />
      </div>
      <p className="mbr-hint">
        {o.coach_name} 코치 · 원래 수업과 같은 길이({o.original.start_time}~{o.original.end_time}) · {o.window.min}부터 {o.window.max}까지
      </p>
      {(error || cur?.error) && <Banner tone="error" title={error || cur.error} />}
      {!error && cur?.warning && <Banner tone="warning" title="코치의 레슨 가능 시간이 아닙니다. 확인 후 저장하세요." description={cur.warning} />}
    </div>
  );
}

/**
 * 보강・이월・이월 날짜 지정. 개인 레슨은 같은 코치로 새 시간을 잡는다(PrivateSlotPicker). mode: makeup | carryover | carryover-date
 * 보강: 수업 시작 24시간 전까지, 일주일 안 같은 연령・레벨 수업. 이월: 사유 + 증빙, 한 달 안 같은 수업・시간(날짜는 나중에 정해도 된다).
 */
export function MoveModal({ row, mode, onClose, onSaved }) {
  const kind = mode === "makeup" ? "makeup" : "carryover";
  const opts = useApiData(`/api/member/enrollment-sessions/${row.id}/options/${kind}`);
  const o = opts.data;
  const [sid, setSid] = useState(NONE);
  const [exception, setException] = useState("");
  const [reason, setReason] = useState("");
  const [proof, setProof] = useState(attachValue(null));
  const [send, setSend] = useState(true);
  const [slot, setSlot] = useState({ date: "", start_time: "", court_id: NONE });
  const [who, setWho] = useState(ALL);
  const [later, setLater] = useState(false);
  const [check, setCheck] = useState(null);
  const [s, run] = useSubmit(onSaved);
  const title = { makeup: "보강", carryover: "이월", "carryover-date": "이월 날짜 지정" }[mode];
  const priv = Boolean(o?.private);
  const slotKey = `${slot.date} ${slot.start_time} ${slot.court_id} ${who}`;
  const slotReady = Boolean(slot.date && slot.start_time && slot.court_id);
  const slotOk = slotReady && check?.key === slotKey && !check.error;
  // 개인 레슨: 이월은 "날짜 나중에"를 고르면 새 시간 없이 이월 대기
  const privBody = () => ({
    move_all: o.companions.length > 0 && who === ALL,
    ...(mode === "carryover" && later ? {} : { slot: { ...slot, court_id: Number(slot.court_id) } }),
  });
  const hasTarget = priv ? (mode === "carryover" && later) || slotOk : Boolean(sid);
  const save = () =>
    run(async () => {
      const target = sid ? Number(sid) : null;
      const extra = priv ? privBody() : { session_id: target };
      if (mode === "makeup") {
        return (await api(`/api/member/enrollment-sessions/${row.id}/makeup`, { method: "POST", body: { ...extra, exception_reason: nfc(exception.trim()) || null, send_message: send } })).data;
      }
      if (mode === "carryover-date") {
        return (await api(`/api/member/enrollment-sessions/${row.id}/carryover-date`, { method: "POST", body: { ...extra, send_message: send } })).data;
      }
      const fileId = await resolveAttach("carryover_proof", proof);
      return (await api(`/api/member/enrollment-sessions/${row.id}/carryover`, { method: "POST", body: { ...extra, reason: nfc(reason.trim()), proof_file_id: fileId, send_message: send } })).data;
    });
  const late = mode === "makeup" && o?.late;
  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={title}
      description={`${row.class_name} · ${dayLabel(row.date)} ${row.start_time} · ${row.seq}회차`}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{
        children: mode === "carryover" && (priv ? later : !sid) ? "이월 대기로 저장" : `${title} 완료`,
        loading: s.saving,
        disabled: !o || (priv ? !hasTarget : mode !== "carryover" && !sid) || (late && !o.is_manager),
      }}
    >
      <div className="ds-stack">
        {(s.error || opts.error) && <Banner tone="error" title={s.error || opts.error} />}
        {late && (
          <Banner
            tone="warning"
            title="수업 시작 24시간 전이 지났습니다."
            description={o.is_manager ? "원장・매니저는 사유를 적고 예외로 처리할 수 있습니다." : "보강은 수업 시작 24시간 전까지 신청해야 합니다. 원장・매니저에게 예외 처리를 요청하세요."}
          />
        )}
        {mode === "carryover" && (
          <>
            <TextField label="이월 사유" value={reason} onValueChange={setReason} error={s.errors.reason} placeholder="질병, 부상 등" required />
            <FileAttach label="증빙 서류 (필수)" value={proof} onChange={setProof} error={s.errors.proof_file_id} hint="사진・PDF. 사유 발생 후 24시간 안에 제출. 개인정보 파일로 보관합니다." />
          </>
        )}
        {priv && mode === "carryover" && (
          <Checkbox label="날짜는 나중에 정하기(이월 대기)" checked={later} onChange={setLater} />
        )}
        {priv && !(mode === "carryover" && later) && (
          <PrivateSlotPicker row={row} kind={kind} o={o} slot={slot} setSlot={setSlot} who={who} setWho={setWho} check={check} setCheck={setCheck} error={s.errors.slot} />
        )}
        {o &&
          !priv &&
          (o.candidates.length ? (
            <div className="mbr-pick-list">
              <RadioGroup
                label={mode === "makeup" ? `보강할 수업 (${o.original.date} 부터 일주일 안, 같은 연령・레벨)` : `이월할 날짜 (같은 수업・시간, ${o.deadline}까지)`}
                options={[...(mode === "carryover" ? [{ value: NONE, label: "날짜는 나중에 정하기(이월 대기)" }] : []), ...o.candidates.map(sessionOption)]}
                value={sid}
                onChange={setSid}
              />
            </div>
          ) : (
            <p className="mbr-hint">{mode === "carryover" ? "지금 고를 수 있는 날짜가 없습니다. 이월 대기로 저장하고 나중에 날짜를 정하세요." : "고를 수 있는 수업이 없습니다(정원・기간・연령・레벨)."}</p>
          ))}
        {late && o.is_manager && <TextField label="예외 사유" value={exception} onValueChange={setException} required />}
        {(mode !== "carryover" || (priv ? !later : sid)) && (
          <Checkbox
            label={mode === "makeup" ? "보강 확정 알림톡 보내기" : "이월 확정 알림톡 보내기"}
            description={mode === "makeup" ? "알림톡 '보강 확정 안내'(MAKEUP_CONFIRMED)" : "알림톡 '이월 확정 안내'(CARRYOVER_CONFIRMED)"}
            checked={send}
            onChange={setSend}
          />
        )}
        {mode !== "makeup" && <p className="mbr-hint">원래 날짜로부터 한 달 안에 이월 날짜를 정하지 않으면 그 회차는 소멸합니다(환불 대상 아님).</p>}
      </div>
    </Modal>
  );
}
