import { useMemo, useState } from "react";
import { LuPencil, LuPlus, LuSend } from "react-icons/lu";
import { Banner, Button, Card, Checkbox, DescriptionList, Menu, PeriodNav, SectionTitle, Status, Switch, Table, Tabs, Tag, useToast } from "../../design-system";
import {
  AGREE_METHODS,
  ENR_STATUSES,
  ENR_STATUS_TONES,
  GENDERS,
  MEMBER_STATUSES,
  MEMBER_STATUS_TONES,
  PAID_METHODS,
  PAYMENT_METHODS,
  SOURCES,
  dayLabel,
  dt,
  num,
  pct,
  tel,
  todayStr,
  won,
} from "../../constants/members";
import { api } from "../../utils/api";
import { formatDate } from "../../utils/format";
import { MoveModal, PaymentModal, RefundModal, TrialModal } from "./EnrollmentModals";
import EnrollModal from "./EnrollModal";
import MemberFormModal from "./MemberFormModal";
import MemberLessons from "./MemberLessons";
import MemberShuttle from "./MemberShuttle";
import MonthGrid from "./MonthGrid";
import "./MemberPage.css";
import { UNIFORM_STATUSES, UNIFORM_STATUS_TONES, uniformText } from "../../constants/uniform";

const TABS = [
  { value: "info", label: "정보" },
  { value: "calendar", label: "캘린더" },
  { value: "enrollments", label: "수강" },
  { value: "history", label: "이력" },
];
const MOVED = ["makeup", "carryover", "extended"];
const OUT = ["makeup_out", "carryover_out", "cancelled_out", "carryover_pending", "extend_pending", "expired"];
const COMP_TYPES = { tournament: "대회", match: "시합" };
const RENTAL_STATUSES = { pending: "예약대기", confirmed: "예약완료", completed: "이용완료", cancelled: "취소" };
const RENTAL_PURPOSES = { game: "게임", filming: "촬영" };
const FEE_STATUSES = { waiting: "입금대기", completed: "납부", exempt: "면제" };

const sessionTone = (r) => (MOVED.includes(r.kind) && r.status === "active" ? "purple" : OUT.includes(r.status) ? "amber" : r.attendance === "absent" ? "red" : "blue");

function sentToast(toast, sent, okText) {
  if (sent?.error) toast({ tone: "warning", message: `${okText} 메시지는 보내지 못했습니다: ${sent.error}` });
  else toast({ tone: "success", message: okText });
}

/** 회차 표 + 보강・이월 버튼 */
function SessionsTable({ rows, onMove, label }) {
  return (
    <Table
      label={label}
      columns={[
        { key: "seq", label: "회차", align: "right", render: (r) => r.seq },
        { key: "class_name", label: "수업이름" },
        { key: "date", label: "날짜", render: (r) => r.date ?? "-" },
        { key: "time", label: "요일 시간", render: (r) => (r.date ? `${r.weekday} ${r.start_time}` : "-") },
        { key: "state", label: "상태", render: (r) => <Tag size="sm" tone={sessionTone(r)}>{r.state}</Tag> },
        { key: "note", label: "비고", render: (r) => r.note ?? "" },
        {
          key: "act",
          label: "",
          align: "right",
          render: (r) => (
            <span className="mbr-inline">
              {r.can_makeup && (
                <Button size="sm" variant="ghost" onClick={() => onMove(r, "makeup")}>
                  보강
                </Button>
              )}
              {r.can_carryover && (
                <Button size="sm" variant="ghost" onClick={() => onMove(r, "carryover")}>
                  이월
                </Button>
              )}
              {r.can_schedule_carryover && (
                <Button size="sm" variant="ghost" onClick={() => onMove(r, "carryover-date")}>
                  날짜 지정
                </Button>
              )}
            </span>
          ),
        },
      ]}
      rows={rows}
      rowKey={(r) => r.id}
      empty="회차가 없습니다."
    />
  );
}

function EnrollmentCard({ e, onAction, onMove }) {
  const [open, setOpen] = useState(false);
  const items = [];
  if (e.is_payer && e.status === "waiting_payment" && !e.is_trial) {
    items.push({ label: "결제 확인", onClick: () => onAction("pay", e) });
    items.push({ label: "결제 안내 보내기", onClick: () => onAction("payment-message", e) });
  }
  if (e.can_renew) items.push({ label: e.renewal ? "재등록 안내 다시 보내기" : "재등록 안내 보내기", onClick: () => onAction("renewal-message", e) });
  if (e.is_payer && e.status === "paid" && !e.is_trial) {
    items.push({ label: "결제 확인 취소", onClick: () => onAction("unpay", e) });
    items.push({ label: "환불", danger: true, onClick: () => onAction("refund", e) });
  }
  if (e.is_payer && (e.status === "waiting_payment" || (e.is_trial && e.status === "paid" && e.remaining > 0))) {
    items.push({ label: e.is_trial ? "체험 취소" : "등록 취소", danger: true, onClick: () => onAction("cancel", e) });
  }
  const discount = [
    `세션 할인 ${e.session_discount_rate}% (${num(e.session_discount_amount)})${e.prepay_applied ? " · 선등록" : ""}`,
    e.family_discount_amount ? `가족 할인 ${num(e.family_discount_amount)}` : null,
    `추가 할인 ${num(e.manual_discount_amount)}${e.manual_discount_reason ? ` (${e.manual_discount_reason})` : ""}`,
  ].filter(Boolean);
  return (
    <Card
      title={
        <span className="mbr-inline">
          <Tag size="sm" tone={e.class_kind === "private" ? "green" : "blue"}>
            {e.class_kind}
          </Tag>
          {e.label}
          <Status tone={ENR_STATUS_TONES[e.display_status]}>{e.is_trial ? "체험" : ENR_STATUSES[e.display_status]}</Status>
        </span>
      }
      description={`${e.start_date} ~ ${e.end_date} · ${e.session_count}회 · 진행 ${e.done}/${e.session_count} · 출석률 ${pct(e.attendance_rate)}${e.time_text ? ` · ${e.time_text}` : ""}`}
      actions={items.length ? <Menu trigger={<Button size="sm" variant="outline">관리</Button>} items={items} /> : undefined}
    >
      <div className="ds-stack ds-stack--item">
        {!e.is_trial && (
          <p className="mbr-note">
            1세션 정가 {won(e.unit_price)} · 정가 합계 {won(e.list_amount)} · {discount.join(" · ")} · <span className="mbr-strong">총 {won(e.total_amount)}</span>
            {e.members.length > 1 && ` · ${e.members.map((m) => m.name).join("・")} 함께 (대표 ${e.members[0].name} 일괄 결제 ${won(e.pay_amount)})`}
            {" · "}
            {e.paid_on ? `결제 ${e.paid_on} ${PAID_METHODS[e.paid_method] ?? ""}` : `결제 방법 ${PAYMENT_METHODS[e.payment_method] ?? "-"}`}
            {e.refund && ` · 환불 ${won(e.refund.refund_amount)} (${e.refund.refunded_on})`}
            {e.renewal && ` · 재등록 안내 ${formatDate(e.renewal.sent_at)}${e.renewal.new_enrollment_id ? " (재등록 신청)" : ""}`}
          </p>
        )}
        <span>
          <Button size="sm" variant="ghost" onClick={() => setOpen((x) => !x)}>
            {open ? "회차 접기" : `회차 보기 (${e.sessions.length})`}
          </Button>
        </span>
        {open && <SessionsTable rows={e.sessions} onMove={onMove} label={`${e.label} 회차`} />}
      </div>
    </Card>
  );
}

const clock = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
// 셔틀 실제 운행 기록(예정은 표시하지 않음, 2026-11-27 결정)
const rideText = (x) =>
  [x.status_label, clock(x.boarded_at) && `탑승 ${clock(x.boarded_at)}`, clock(x.dropped_at) && `하차 ${clock(x.dropped_at)}`, x.location, x.driver_name && `운전 ${x.driver_name}`]
    .filter(Boolean)
    .join(" · ");

function CalendarTab({ m, onMove }) {
  const [month, setMonth] = useState(todayStr().slice(0, 7));
  const [selected, setSelected] = useState(todayStr());
  const byDate = useMemo(() => {
    const out = {};
    const push = (d, item) => (out[d] ??= []).push(item);
    for (const e of m.enrollments) {
      if (e.status === "cancelled") continue;
      for (const r of e.sessions) if (r.date) push(r.date, { type: "class", e, r });
    }
    for (const c of m.competitions) {
      for (let d = c.start_date; d <= c.end_date; d = new Date(new Date(`${d}T00:00`).getTime() + 86400000).toISOString().slice(0, 10)) push(d, { type: "competition", c });
    }
    for (const r of m.rentals) if (r.status !== "cancelled") push(r.date, { type: "rental", r });
    for (const u of m.uniforms ?? []) if (u.delivered_on) push(u.delivered_on, { type: "uniform", u });
    for (const x of m.shuttle_rides ?? []) push(x.date, { type: "shuttle", x });
    return out;
  }, [m]);
  const items = byDate[selected] ?? [];
  return (
    <div className="ds-stack ds-stack--card">
      <div className="mbr-toolbar">
        <PeriodNav label="달" mode="month" value={month} onChange={setMonth} today />
        <span className="mbr-legend">
          <span><span className="mbr-dot" data-tone="blue" />수업</span>
          <span><span className="mbr-dot" data-tone="purple" />보강・이월・연장</span>
          <span><span className="mbr-dot" data-tone="amber" />결석・휴강</span>
          <span><span className="mbr-dot" data-tone="green" />시합・대회</span>
          <span><span className="mbr-dot" data-tone="teal" />렌탈</span>
          <span><span className="mbr-dot" data-tone="pink" />유니폼 수령</span>
          <span><span className="mbr-dot" data-tone="gray" />셔틀</span>
        </span>
      </div>
      <MonthGrid
        month={month}
        label="멤버 캘린더"
        day={(d) => {
          const its = byDate[d] ?? [];
          return {
            selected: d === selected,
            dots: its.map((it) => ({ tone: it.type === "class" ? sessionTone(it.r) : it.type === "competition" ? "green" : it.type === "uniform" ? "pink" : it.type === "shuttle" ? "gray" : "teal" })),
            label: its.length ? `일정 ${its.length}개` : undefined,
          };
        }}
        onPick={setSelected}
      />
      <SectionTitle title={dayLabel(selected)} />
      {items.length ? (
        <div className="ds-stack ds-stack--item">
          {items.map((it, i) =>
            it.type === "class" ? (
              <Card key={i} variant="subtle" title={`${it.r.class_name} · ${it.r.start_time}~${it.r.end_time}`} description={`${it.r.seq}/${it.e.session_count}회차 · ${it.r.state}${it.r.note ? ` · ${it.r.note}` : ""}${it.r.court_name ? ` · ${it.r.court_name}` : ""}`}
                actions={
                  <span className="mbr-inline">
                    {it.r.can_makeup && <Button size="sm" variant="outline" onClick={() => onMove(it.r, "makeup")}>보강</Button>}
                    {it.r.can_carryover && <Button size="sm" variant="outline" onClick={() => onMove(it.r, "carryover")}>이월</Button>}
                    {it.r.can_schedule_carryover && <Button size="sm" variant="outline" onClick={() => onMove(it.r, "carryover-date")}>날짜 지정</Button>}
                  </span>
                }
              />
            ) : it.type === "competition" ? (
              <Card key={i} variant="subtle" title={`${COMP_TYPES[it.c.type]} · ${it.c.name}`} description={`${it.c.start_date}${it.c.end_date !== it.c.start_date ? ` ~ ${it.c.end_date}` : ""} · ${it.c.venue ?? "-"} · 경기 ${it.c.games}회 · 순위 ${it.c.result_rank ?? "-"} · 참가비 ${won(it.c.fee)}`} />
            ) : it.type === "shuttle" ? (
              <Card key={i} variant="subtle" title={`셔틀 ${it.x.direction_label} ${it.x.depart_time} · ${it.x.vehicle_label}`} description={rideText(it.x)} />
            ) : it.type === "uniform" ? (
              <Card key={i} variant="subtle" title={`유니폼 수령 · ${it.u.label}`} description={uniformText(it.u)} />
            ) : (
              <Card key={i} variant="subtle" title={`렌탈 · ${it.r.court_name} ${it.r.start_time}~${it.r.end_time}`} description={`${RENTAL_PURPOSES[it.r.purpose]} · ${it.r.headcount ?? "-"}명 · ${won(it.r.total_amount)} · ${RENTAL_STATUSES[it.r.status]}${it.r.note ? ` · ${it.r.note}` : ""}`} />
            ),
          )}
        </div>
      ) : (
        <p className="mbr-hint">이 날짜에 일정이 없습니다.</p>
      )}
      <p className="mbr-hint">오늘 이후 수업에서 보강・이월을 할 수 있습니다. 환불은 수강 탭의 등록마다 있습니다.</p>
    </div>
  );
}

/** 멤버 상세 (Drawer 안): 정보 / 캘린더 / 수강 / 이력 */
/** 마지막 동의 요청 안내: 보낸 날짜, 만료 여부 */
function consentRequestText(req) {
  if (!req) return "아직 요청을 보내지 않았습니다.";
  const expired = new Date(req.expires_at) < new Date();
  return `${dt(req.sent_at)} 요청${expired ? " · 링크 만료" : ""}`;
}

export default function MemberDetail({ data, reload, onChanged }) {
  const toast = useToast();
  const [tab, setTab] = useState("info");
  const [dialog, setDialog] = useState(null); // {type, ...}
  const [showAll, setShowAll] = useState(false);
  const m = data;
  const t = m.totals;
  const waiting = m.enrollments.filter((e) => e.is_payer && e.status === "waiting_payment" && !e.is_trial);
  const hasTrial = m.enrollments.some((e) => e.is_trial && e.status !== "cancelled");
  const done = (msg, sent) => {
    setDialog(null);
    if (msg) sentToast(toast, sent, msg);
    reload();
    onChanged();
  };

  const act = async (type, e) => {
    if (["pay", "refund"].includes(type)) return setDialog({ type, e });
    try {
      if (type === "payment-message") {
        await api(`/api/member/enrollments/${e.id}/payment-message`, { method: "POST" });
        toast({ tone: "success", message: "결제 안내를 보냈습니다." });
        return;
      }
      if (type === "renewal-message") {
        const { data } = await api(`/api/member/enrollments/${e.id}/renewal-message`, { method: "POST" });
        sentToast(toast, data, "재등록 안내를 보냈습니다.");
        reload();
        return;
      }
      if (type === "unpay") await api(`/api/member/enrollments/${e.id}/payment`, { method: "DELETE" });
      if (type === "cancel") await api(`/api/member/enrollments/${e.id}/cancel`, { method: "POST" });
      done(type === "unpay" ? "결제 확인을 취소했습니다." : "등록을 취소했습니다.");
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
    return undefined;
  };
  const sendPayments = async () => {
    try {
      for (const e of waiting) await api(`/api/member/enrollments/${e.id}/payment-message`, { method: "POST" });
      toast({ tone: "success", message: `결제 안내 ${waiting.length}건을 보냈습니다.` });
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const sendConsent = async () => {
    try {
      const { data } = await api(`/api/member/members/${m.id}/consent-request`, { method: "POST" });
      if (data?.error) toast({ tone: "error", message: data.error });
      else toast({ tone: "success", message: "동의 요청 알림톡을 보냈습니다." });
      reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const setChannel = async (joined) => {
    try {
      await api(`/api/member/members/${m.id}/channel`, { method: "PUT", body: { joined } });
      reload();
      onChanged();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const onMove = (row, mode) => setDialog({ type: "move", row, mode });
  const shown = showAll ? m.enrollments : m.enrollments.filter((e) => !["cancelled", "refunded"].includes(e.status) && (e.remaining > 0 || e.status === "waiting_payment"));

  return (
    <div className="ds-stack ds-stack--card">
      <div className="ds-stack ds-stack--item">
        <span className="mbr-inline">
          <Status tone={MEMBER_STATUS_TONES[m.status]}>{MEMBER_STATUSES[m.status]}</Status>
          <span className="mbr-note">
            {GENDERS[m.gender]} · {m.birth_date} (만 {m.age}세){m.school ? ` · ${m.school}${m.grade ? ` ${m.grade}` : ""}` : ""}
          </span>
        </span>
        <span className="mbr-inline">
          <Button variant="primary" size="sm" icon={LuPlus} onClick={() => setDialog({ type: "enroll" })}>
            수강등록
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setDialog({ type: "trial" })}>
            체험 등록
          </Button>
          <Button variant="outline" size="sm" icon={LuSend} onClick={sendPayments} disabled={!waiting.length}>
            결제 메시지 보내기
          </Button>
          <Button variant="outline" size="sm" icon={LuPencil} onClick={() => setDialog({ type: "edit" })}>
            정보 수정
          </Button>
        </span>
      </div>
      <Tabs variant="underline" label="멤버 상세" items={TABS} value={tab} onChange={setTab} />

      {tab === "info" && (
        <div className="ds-stack ds-stack--card">
          <DescriptionList
            columns={2}
            items={[
              { label: "연락처", value: tel(m.phone) },
              { label: "보호자 연락처", value: m.guardian_phone ? `${tel(m.guardian_phone)} (${m.guardian_relation ?? "-"}${m.guardian_name ? ` ${m.guardian_name}` : ""})` : "-" },
              { label: "총 납부금액", value: won(t.paid_amount) },
              { label: "총 수업료", value: <span className={t.tuition_amount > t.paid_amount ? "mbr-overdue" : undefined}>{won(t.tuition_amount)}</span> },
              { label: "등록 횟수 / 총 세션", value: `${t.enroll_count}회 / ${t.session_total}세션` },
              { label: "보강 / 이월", value: `${t.makeup_count}회 / ${t.carryover_count}회` },
              { label: "시합 참여", value: `${t.competitions}회` },
              { label: "유니폼 등번호", value: t.back_number ?? "-" },
              ...(m.status === "active" ? [{ label: "셔틀 여부", value: t.shuttle ?? "-" }] : []),
              { label: "가족", value: m.family.length ? m.family.map((f) => f.name).join(", ") : "-" },
              { label: "주소", value: m.address ? `${m.address}${m.address_detail ? ` ${m.address_detail}` : ""}` : "-" },
              { label: "가입 경로", value: SOURCES[m.source] ?? m.source ?? "-" },
              {
                label: "개인정보 동의",
                value: m.consent?.pending ? (
                  <span className="mbr-inline">
                    <span className="mbr-overdue">동의 대기</span>
                    <span className="mbr-hint">{consentRequestText(m.consent.last_request)}</span>
                    <Button variant="outline" size="sm" icon={LuSend} onClick={sendConsent}>
                      {m.consent.last_request ? "동의 요청 다시 보내기" : "동의 요청 보내기"}
                    </Button>
                  </span>
                ) : m.privacy_agreed_at ? (
                  `${dt(m.privacy_agreed_at)} · ${AGREE_METHODS[m.privacy_agree_method] ?? "-"}`
                ) : (
                  "-"
                ),
              },
              { label: "보호자 동의", value: m.guardian_consent_at ? dt(m.guardian_consent_at) : "-" },
              { label: "마케팅 수신 동의", value: m.marketing_agreed_at ? dt(m.marketing_agreed_at) : "N" },
              {
                label: "카카오톡 채널",
                value: (
                  <Switch
                    checked={m.kakao_channel_joined}
                    onChange={setChannel}
                    label={m.kakao_channel_joined ? "가입" : "미가입"}
                    description={m.kakao_channel_checked_at ? `확인 ${dt(m.kakao_channel_checked_at)}` : undefined}
                  />
                ),
              },
            ]}
          />
          {m.health_note && (
            <Banner tone="warning" title="건강 특이사항" description={<span className="mbr-pre">{m.health_note}</span>} />
          )}
          {m.memo && (
            <Card variant="subtle" title="메모">
              <p className="mbr-pre">{m.memo}</p>
            </Card>
          )}
          {t.tuition_amount > t.paid_amount && <p className="mbr-note">총 수업료가 총 납부금액보다 큽니다(미수금 있음).</p>}
          <MemberShuttle member={m} onChanged={() => { reload(); onChanged(); }} />
        </div>
      )}

      {tab === "calendar" && <CalendarTab m={m} onMove={onMove} />}

      {tab === "enrollments" && (
        <div className="ds-stack ds-stack--card">
          <div className="mbr-toolbar">
            <SectionTitle title="현재 수강 등록" />
            <Checkbox label="지난・취소 등록도 보기" checked={showAll} onChange={setShowAll} />
          </div>
          {shown.length ? shown.map((e) => <EnrollmentCard key={e.id} e={e} onAction={act} onMove={onMove} />) : <p className="mbr-hint">수강 등록이 없습니다.</p>}
          <MemberLessons lessons={m.lessons} />
        </div>
      )}

      {tab === "history" && (
        <div className="ds-stack ds-stack--card">
          <div className="ds-stack ds-stack--item">
            <SectionTitle title="시합/대회" />
            <Table
              label="시합/대회"
              columns={[
                { key: "name", label: "시합/대회명", render: (c) => `${COMP_TYPES[c.type]} · ${c.name}` },
                { key: "start_date", label: "날짜" },
                { key: "venue", label: "장소", render: (c) => c.venue ?? "-" },
                { key: "games", label: "경기 수", align: "right" },
                { key: "result_rank", label: "순위", render: (c) => c.result_rank ?? "-" },
                { key: "fee", label: "참가비", align: "right", render: (c) => `${won(c.fee)} (${FEE_STATUSES[c.fee_status] ?? "-"})` },
              ]}
              rows={m.competitions}
              rowKey={(c) => c.id}
              empty="참가한 시합・대회가 없습니다."
            />
          </div>
          <div className="ds-stack ds-stack--item">
            <SectionTitle title="렌탈" />
            <Table
              label="렌탈"
              columns={[
                { key: "date", label: "날짜" },
                { key: "court_name", label: "코트" },
                { key: "headcount", label: "인원 수", align: "right", render: (r) => r.headcount ?? "-" },
                { key: "time", label: "이용 시간", render: (r) => `${r.start_time}~${r.end_time}` },
                { key: "purpose", label: "용도", render: (r) => RENTAL_PURPOSES[r.purpose] },
                { key: "total_amount", label: "이용료", align: "right", render: (r) => won(r.total_amount) },
                { key: "status", label: "상태", render: (r) => RENTAL_STATUSES[r.status] },
                { key: "note", label: "노트", render: (r) => r.note ?? "" },
              ]}
              rows={m.rentals}
              rowKey={(r) => r.id}
              empty="렌탈 예약이 없습니다."
            />
          </div>
          <div className="ds-stack ds-stack--item">
            <SectionTitle title="유니폼" />
            <Table
              label="유니폼"
              columns={[
                { key: "requested_at", label: "신청일", render: (u) => u.requested_at.slice(0, 10) },
                { key: "label", label: "유니폼 타입" },
                { key: "top_size", label: "상의 사이즈", render: (u) => u.top_size ?? "-" },
                { key: "bottom_size", label: "하의 사이즈", render: (u) => u.bottom_size ?? "-" },
                { key: "lettering", label: "등번호", align: "right", render: (u) => u.lettering ?? "-" },
                { key: "marking_name", label: "이름", render: (u) => u.marking_name ?? "-" },
                { key: "sale_price", label: "금액", align: "right", render: (u) => won(u.sale_price) },
                { key: "status", label: "상태", render: (u) => <Status tone={UNIFORM_STATUS_TONES[u.status]}>{UNIFORM_STATUSES[u.status]}</Status> },
              ]}
              rows={m.uniforms ?? []}
              rowKey={(u) => u.id}
              empty="유니폼 신청 내역이 없습니다."
            />
          </div>
        </div>
      )}

      {dialog?.type === "edit" && <MemberFormModal member={m} onClose={() => setDialog(null)} onSaved={() => done("저장했습니다.")} />}
      {dialog?.type === "enroll" && (
        <EnrollModal
          member={m}
          onClose={() => setDialog(null)}
          onSaved={(r) => done(r.age_warning ? `수강 등록했습니다. ${r.age_warning}` : "수강 등록했습니다(입금대기).", r.sent)}
        />
      )}
      {dialog?.type === "trial" && <TrialModal member={m} hasTrial={hasTrial} onClose={() => setDialog(null)} onSaved={(r) => done("체험 등록했습니다.", r.sent)} />}
      {dialog?.type === "pay" && <PaymentModal enrollment={dialog.e} onClose={() => setDialog(null)} onSaved={(r) => done("결제를 확인했습니다.", r.sent)} />}
      {dialog?.type === "refund" && <RefundModal enrollment={dialog.e} onClose={() => setDialog(null)} onSaved={(r) => done("환불했습니다.", r.sent)} />}
      {dialog?.type === "move" && (
        <MoveModal row={dialog.row} mode={dialog.mode} onClose={() => setDialog(null)} onSaved={(r) => done({ makeup: "보강을 잡았습니다.", carryover: "이월을 저장했습니다.", "carryover-date": "이월 날짜를 정했습니다." }[dialog.mode], r.sent)} />
      )}
    </div>
  );
}
