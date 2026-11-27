import { useState } from "react";
import { LuBan, LuMessageSquare, LuPencil, LuUndo2, LuWallet } from "react-icons/lu";
import {
  Banner,
  Button,
  DatePicker,
  DescriptionList,
  Dropdown,
  Menu,
  Modal,
  RadioGroup,
  Status,
  TextField,
  formatTel,
  nfc,
  useToast,
} from "../../design-system";
import { LOG_STATUSES, LOG_STATUS_TONES } from "../../constants/messages";
import { CANCEL_BY, PAY_METHODS, PAY_METHOD_OPTIONS, PURPOSES, RES_STATUSES, RES_STATUS_TONES, won } from "../../constants/rental";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";

const today = () => new Date().toLocaleDateString("sv-SE");
const dt = (s) => (s ? new Date(s).toLocaleString("ko-KR", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }) : "-");

/** 입금 확인 (예약금・잔금): 입금일 + 수단 */
function PayModal({ title, amount, onClose, onConfirm }) {
  const [paidOn, setPaidOn] = useState(today());
  const [method, setMethod] = useState("transfer");
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={title}
      description={`${won(amount)}을 받았는지 확인합니다. 입금일에 대관료 수입으로 등록됩니다.`}
      size="sm"
      actions={2}
      onConfirm={async () => {
        setBusy(true);
        await onConfirm({ paid_on: paidOn, method });
        setBusy(false);
      }}
      confirmProps={{ children: "입금 확인", loading: busy, disabled: !paidOn }}
    >
      <div className="ds-stack">
        <DatePicker label="입금일" value={paidOn} max={today()} onChange={(v) => setPaidOn(v ?? "")} required />
        <Dropdown label="입금 수단" options={PAY_METHOD_OPTIONS} value={method} onChange={setMethod} />
      </div>
    </Modal>
  );
}

/** 취소: 취소 주체・사유, 돌려줄 금액이 있으면 환불일・수단 (10) */
function CancelModal({ r, onClose, onConfirm }) {
  const [by, setBy] = useState("customer");
  const [reason, setReason] = useState("");
  const [refundedOn, setRefundedOn] = useState(today());
  const [method, setMethod] = useState("transfer");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const paidDeposit = r.deposit_paid_on ? r.deposit_amount : 0;
  const paidBalance = r.balance_paid_on ? r.balance_amount : 0;
  const refund = by === "customer" ? paidBalance : paidDeposit + paidBalance;
  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title="예약 취소"
      size="sm"
      actions={2}
      confirmTone="error"
      onConfirm={async () => {
        if (!reason.trim()) return setError("취소 사유를 입력하세요.");
        setBusy(true);
        await onConfirm({ cancelled_by: by, cancelled_reason: nfc(reason.trim()), refunded_on: refund ? refundedOn : null, refund_method: refund ? method : null });
        setBusy(false);
      }}
      confirmProps={{ children: "예약 취소", loading: busy }}
    >
      <div className="ds-stack">
        <RadioGroup
          label="취소 주체"
          options={[
            { value: "customer", label: CANCEL_BY.customer, description: "예약금은 돌려주지 않습니다(대관 절차: 입금 시 환불 불가). 낸 잔금만 돌려줍니다." },
            { value: "academy", label: CANCEL_BY.academy, description: "시설 고장・학원 행사 등. 받은 금액을 모두 돌려주고 취소 안내 메시지를 보냅니다." },
          ]}
          value={by}
          onChange={setBy}
        />
        <TextField label="취소 사유" value={reason} onValueChange={(v) => { setReason(v); setError(null); }} error={error} limit={255} required />
        <Banner tone={refund ? "warning" : "info"} title={refund ? `${won(refund)}을 돌려줍니다` : "돌려줄 금액이 없습니다"} description={refund ? "환불일에 대관료 환불 지출로 등록됩니다." : undefined} />
        {refund > 0 && (
          <div className="rental-form-row">
            <DatePicker label="환불일" value={refundedOn} onChange={(v) => setRefundedOn(v ?? "")} required />
            <Dropdown label="환불 수단" options={PAY_METHOD_OPTIONS} value={method} onChange={setMethod} />
          </div>
        )}
      </div>
    </Modal>
  );
}

const MESSAGE_ITEMS = [
  { kind: "deposit_guide", label: "예약금 계좌 안내" },
  { kind: "deposit_paid", label: "예약 확정 안내" },
  { kind: "balance_guide", label: "잔금 안내" },
  { kind: "balance_paid", label: "잔금 입금 확인" },
];

/** 예약 상세: 상태에 따라 입금 확인・되돌리기・수정・취소, 메시지 보내기와 이 예약의 발송 기록 */
export default function ReservationDetailModal({ reservation: initial, onClose, onEdit, onChanged }) {
  const toast = useToast();
  const [r, setR] = useState(initial);
  const [dialog, setDialog] = useState(null); // deposit | balance | cancel
  const msgs = useApiData(`/api/rental/reservations/${r.id}/messages`);

  const act = async (path, options, message) => {
    try {
      const { data } = await api(path, options);
      setR(data);
      setDialog(null);
      msgs.reload();
      onChanged();
      if (message) toast({ tone: "success", message });
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const send = async (kind, label) => {
    try {
      const { data } = await api(`/api/rental/reservations/${r.id}/messages/${kind}`, { method: "POST" });
      if (data.status === "failed") toast({ tone: "error", message: `${label} 발송 실패: ${data.fail_reason}` });
      else toast({ tone: "success", message: `${label}를 보냈습니다.` });
      msgs.reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  const items = [
    { label: "상태", value: <Status tone={RES_STATUS_TONES[r.status]}>{RES_STATUSES[r.status]}</Status> },
    { label: "예약자", value: `${r.reservee_name} · ${formatTel(r.reservee_phone)}` },
    { label: "이용 일시", value: `${r.rental_date} ${r.start_time}~${r.end_time}` },
    { label: "코트", value: `${r.court_label} · ${r.sport_name}` },
    { label: "용도・인원", value: `${PURPOSES[r.purpose]}${r.headcount ? ` · ${r.headcount}명` : ""}` },
    { label: "총 가격", value: `${won(r.total_amount)}${r.adjust_amount ? ` (조정 ${won(r.adjust_amount)}: ${r.adjust_reason})` : ""}` },
    { label: "예약금", value: `${won(r.deposit_amount)} · ${r.deposit_paid_on ? `${r.deposit_paid_on} ${PAY_METHODS[r.deposit_paid_method] ?? ""} 입금` : "미입금"}` },
    { label: "잔금", value: `${won(r.balance_amount)} · ${r.balance_paid_on ? `${r.balance_paid_on} ${PAY_METHODS[r.balance_paid_method] ?? ""} 입금` : r.balance_amount ? "미입금" : "없음"}` },
  ];
  if (r.status === "cancelled") {
    items.push({ label: "취소", value: `${CANCEL_BY[r.cancelled_by]} · ${r.cancelled_reason}` });
    if (r.refund_amount) items.push({ label: "환불", value: `${won(r.refund_amount)} · ${r.refunded_on} ${PAY_METHODS[r.refund_method] ?? ""}` });
  }
  if (r.note) items.push({ label: "노트", value: r.note });
  items.push({ label: "등록", value: `${r.created_by_name ?? "-"} · ${dt(r.created_at)}` });

  const next =
    r.status === "pending"
      ? { label: "예약금 입금 확인", run: () => setDialog("deposit") }
      : r.status === "confirmed"
        ? { label: r.balance_amount ? "잔금 입금 확인" : "이용완료 처리", run: () => (r.balance_amount ? setDialog("balance") : act(`/api/rental/reservations/${r.id}/balance`, { method: "POST", body: { paid_on: today(), method: "transfer" } }, "이용완료로 바꿨습니다.")) }
        : null;

  return (
    <>
      <Modal
        open
        onClose={(why) => why !== "confirm" && onClose()}
        title={`${r.reservee_name} 대관 예약`}
        size="md"
        actions={next ? 2 : 1}
        onConfirm={() => (next ? next.run() : onClose())}
        confirmProps={{ children: next ? next.label : "닫기", icon: next ? LuWallet : undefined }}
        cancelProps={{ children: "닫기" }}
      >
        <div className="ds-stack">
          {r.deposit_overdue && <Banner tone="warning" title="예약금 미입금" description="예약대기로 오래 지났습니다. 입금을 확인하거나 연락하세요." />}
          {r.balance_overdue && <Banner tone="error" title="잔금 미수" description="이용 시간이 지났는데 잔금 입금이 확인되지 않았습니다." />}
          <DescriptionList items={items} />
          <div className="rental-actions">
            {(r.status === "pending" || r.status === "confirmed") && (
              <Button size="sm" variant="outline" icon={LuPencil} onClick={() => onEdit(r)}>
                수정
              </Button>
            )}
            {r.status === "confirmed" && (
              <Button size="sm" variant="ghost" icon={LuUndo2} onClick={() => act(`/api/rental/reservations/${r.id}/deposit`, { method: "DELETE" }, "예약금 확인을 되돌렸습니다.")}>
                예약금 확인 되돌리기
              </Button>
            )}
            {r.status === "completed" && (
              <Button size="sm" variant="ghost" icon={LuUndo2} onClick={() => act(`/api/rental/reservations/${r.id}/balance`, { method: "DELETE" }, "잔금 확인을 되돌렸습니다.")}>
                잔금 확인 되돌리기
              </Button>
            )}
            {r.status !== "cancelled" && (
              <>
                <Menu
                  trigger={
                    <Button size="sm" variant="outline" icon={LuMessageSquare}>
                      메시지 보내기
                    </Button>
                  }
                  items={MESSAGE_ITEMS.map((m) => ({ label: m.label, onClick: () => send(m.kind, m.label) }))}
                />
                <Button size="sm" variant="danger" icon={LuBan} onClick={() => setDialog("cancel")}>
                  예약 취소
                </Button>
              </>
            )}
          </div>
          <div className="ds-stack ds-stack--item">
            <span className="ds-field__label">이 예약의 메시지</span>
            {(msgs.data ?? []).length === 0 ? (
              <p className="rental-hint">보낸 메시지가 없습니다. 자동 발송은 메시지 관리에서 템플릿의 자동 발송을 켜야 나갑니다.</p>
            ) : (
              <ul className="rental-msgs">
                {msgs.data.map((m) => (
                  <li key={m.id}>
                    <Status tone={LOG_STATUS_TONES[m.status]}>{LOG_STATUSES[m.status]}</Status>
                    <span>{m.template_title}</span>
                    <span className="rental-hint">
                      {m.status === "scheduled" ? `${dt(m.scheduled_at)} 예약` : dt(m.sent_at ?? m.created_at)}
                      {m.fail_reason ? ` · ${m.fail_reason}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Modal>
      {dialog === "deposit" && (
        <PayModal title="예약금 입금 확인" amount={r.deposit_amount} onClose={() => setDialog(null)} onConfirm={(body) => act(`/api/rental/reservations/${r.id}/deposit`, { method: "POST", body }, "예약완료로 바꿨습니다.")} />
      )}
      {dialog === "balance" && (
        <PayModal title="잔금 입금 확인" amount={r.balance_amount} onClose={() => setDialog(null)} onConfirm={(body) => act(`/api/rental/reservations/${r.id}/balance`, { method: "POST", body }, "이용완료로 바꿨습니다.")} />
      )}
      {dialog === "cancel" && <CancelModal r={r} onClose={() => setDialog(null)} onConfirm={(body) => act(`/api/rental/reservations/${r.id}/cancel`, { method: "POST", body }, "예약을 취소했습니다.")} />}
    </>
  );
}
