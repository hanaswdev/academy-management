import { useEffect, useState } from "react";
import { Banner, Button, Checkbox, DatePicker, Dropdown, Modal, RadioGroup, Table, TextField, nfc } from "../../design-system";
import { todayStr, won } from "../../constants/members";
import { UNIFORM_ITEMS, UNIFORM_METHOD_OPTIONS, UNIFORM_SIZE_OPTIONS, UNIFORM_STATUSES, VENDOR_METHOD_OPTIONS, sizesText } from "../../constants/uniform";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import { useSubmit } from "./uniformUtils";

const close = (onClose) => (why) => why !== "confirm" && onClose();
const str = (v) => (v == null ? "" : String(v));

/** 유니폼 신청 등록・수정. 1건 = 1벌 */
export function RequestFormModal({ request = null, settings, onClose, onSaved }) {
  const r = request ?? {};
  const members = useApiData("/api/uniform/members/search");
  const types = settings.types.filter((t) => t.is_active || t.uniform_type === r.uniform_type);
  const [v, setV] = useState({
    member_id: r.member_id ? String(r.member_id) : "",
    uniform_type: r.uniform_type ?? types[0]?.uniform_type ?? "",
    item: r.item ?? "set",
    top_size: r.top_size ?? "",
    bottom_size: r.bottom_size ?? "",
    back_number: str(r.back_number),
    back_number_lettering: r.back_number_lettering ?? "0",
    marking_name: r.marking_name ?? "",
    sale_price: str(r.sale_price),
    note: r.note ?? "",
    send_payment_message: false,
  });
  const [s, run] = useSubmit(onSaved);
  const [check, setCheck] = useState({ key: "", conflicts: [] });
  const set = (key) => (x) => setV((o) => ({ ...o, [key]: x ?? "" }));
  const type = types.find((t) => t.uniform_type === v.uniform_type);
  const items = Object.entries(UNIFORM_ITEMS)
    .filter(([code]) => type?.items[code] && (type.items[code].is_active || (request && code === r.item && v.uniform_type === r.uniform_type)))
    .map(([value, label]) => ({ value, label: `${label} ${won(type.items[value].sale_price)}` }));
  const product = type?.items[v.item];
  const needTop = v.item !== "bottom";
  const needBottom = v.item !== "top";
  const number = v.back_number === "" ? null : Number(v.back_number);
  const unpaid = !request || r.status === "unpaid";
  const productChanged = !request || product?.id !== r.product_id;

  const valid = number != null && !Number.isNaN(number) && number >= 0 && number <= 99 && Boolean(v.member_id);
  const checkKey = valid ? `${number}:${v.member_id}` : "";
  useEffect(() => {
    if (!checkKey) return undefined;
    const t = setTimeout(() => {
      api(`/api/uniform/numbers/check?number=${number}&member_id=${v.member_id}${request ? `&exclude=${request.id}` : ""}`)
        .then(({ data }) => setCheck({ key: checkKey, conflicts: data.conflicts }))
        .catch(() => setCheck({ key: checkKey, conflicts: [] }));
    }, 300);
    return () => clearTimeout(t);
  }, [checkKey, number, v.member_id, request]);
  const conflicts = check.key === checkKey ? check.conflicts : [];

  const save = () =>
    run(async () => {
      const body = {
        member_id: v.member_id ? Number(v.member_id) : null,
        product_id: product?.id ?? null,
        top_size: needTop ? v.top_size || null : null,
        bottom_size: needBottom ? v.bottom_size || null : null,
        back_number: v.back_number === "" ? null : v.back_number,
        back_number_lettering: number === 0 ? v.back_number_lettering : null,
        marking_name: nfc(v.marking_name.trim()).toUpperCase() || null,
        note: nfc(v.note.trim()) || null,
        send_payment_message: v.send_payment_message,
      };
      if (request && unpaid && v.sale_price !== "" && !productChanged) body.sale_price = v.sale_price;
      const res = await api(request ? `/api/uniform/requests/${request.id}` : "/api/uniform/requests", { method: request ? "PUT" : "POST", body });
      return res.data;
    });

  return (
    <Modal open onClose={close(onClose)} title={request ? "유니폼 신청 수정" : "유니폼 신청 등록"} size="md" actions={2} onConfirm={save} confirmProps={{ children: request ? "저장" : "등록", loading: s.saving }}>
      <div className="ds-stack">
        {(s.error || members.error) && <Banner tone="error" title={s.error || members.error} />}
        <Dropdown
          label="멤버"
          placeholder="이름・연락처 검색"
          searchable
          options={(members.data ?? []).map((m) => ({ value: String(m.id), label: m.name, description: [m.birth_date, m.phone].filter(Boolean).join(" · ") || undefined }))}
          value={v.member_id || undefined}
          onChange={set("member_id")}
          error={s.errors.member_id}
          disabled={Boolean(request) && !unpaid}
          required
        />
        <div className="mbr-form-row">
          <Dropdown
            label="유니폼 타입"
            options={types.map((t) => ({ value: t.uniform_type, label: t.uniform_type }))}
            value={v.uniform_type || undefined}
            onChange={(x) => setV((o) => ({ ...o, uniform_type: x ?? "", item: "set" }))}
            error={s.errors.product_id}
            required
          />
          <RadioGroup label="품목" options={items} value={v.item} onChange={set("item")} />
        </div>
        <div className="mbr-form-row">
          {needTop && <Dropdown label="상의 사이즈" placeholder="선택" options={UNIFORM_SIZE_OPTIONS} value={v.top_size || undefined} onChange={set("top_size")} error={s.errors.top_size} required />}
          {needBottom && <Dropdown label="하의 사이즈" placeholder="선택" options={UNIFORM_SIZE_OPTIONS} value={v.bottom_size || undefined} onChange={set("bottom_size")} error={s.errors.bottom_size} required />}
        </div>
        <div className="mbr-form-row">
          <TextField label="등번호" inputMode="numeric" placeholder="0~99" value={v.back_number} onValueChange={(x) => set("back_number")(x.replace(/[^0-9]/g, "").slice(0, 2))} error={s.errors.back_number} />
          <TextField
            label="이름(마킹)"
            placeholder="영문 대문자, 12자"
            value={v.marking_name}
            onValueChange={(x) => set("marking_name")(x.toUpperCase().slice(0, 12))}
            error={s.errors.marking_name}
          />
        </div>
        {number === 0 && (
          <RadioGroup
            label="0번 레터링"
            options={[
              { value: "0", label: "0" },
              { value: "00", label: "00" },
            ]}
            value={v.back_number_lettering}
            onChange={set("back_number_lettering")}
          />
        )}
        {s.errors.back_number_lettering && <p className="mbr-overdue mbr-note">{s.errors.back_number_lettering}</p>}
        {conflicts.length > 0 && (
          <Banner
            tone="warning"
            title={`비슷한 나이(출생 연도 ±1년)에서 ${number}번을 쓰는 멤버가 있습니다.`}
            description={`${conflicts.map((c) => `${c.name}(${c.birth_year ?? "-"}년생, ${c.reserved ? "신청 중" : "사용 중"})`).join(", ")} · 저장은 할 수 있습니다.`}
          />
        )}
        {request && unpaid && !productChanged ? (
          <TextField label="판매가" inputMode="numeric" value={v.sale_price} onValueChange={(x) => set("sale_price")(x.replace(/[^0-9]/g, ""))} error={s.errors.sale_price} hint="입금 전에만 바꿀 수 있습니다." />
        ) : (
          <p className="mbr-hint">판매가 {won(productChanged ? product?.sale_price : r.sale_price)}{request && !unpaid ? " (입금 후에는 바뀌지 않습니다)" : ""}</p>
        )}
        <TextField label="메모" multiline value={v.note} onValueChange={set("note")} />
        {!request && <Checkbox label="입금 안내 메시지 보내기" description="UNIFORM_PAYMENT_REQUEST 알림톡을 보냅니다." checked={v.send_payment_message} onChange={set("send_payment_message")} />}
      </div>
    </Modal>
  );
}

/** 입금 확인: 금액(기본 판매가)・날짜・방법 → 입금확인 + 수입(유니폼 판매) */
export function PaymentModal({ request, onClose, onSaved }) {
  const [amount, setAmount] = useState(String(request.sale_price));
  const [on, setOn] = useState(todayStr());
  const [method, setMethod] = useState("transfer");
  const [s, run] = useSubmit(onSaved);
  const save = () =>
    run(async () => (await api(`/api/uniform/requests/${request.id}/payment`, { method: "POST", body: { paid_amount: amount, paid_on: on, payment_method: method } })).data);
  const diff = amount !== "" && Number(amount) !== request.sale_price;
  return (
    <Modal open onClose={close(onClose)} title="입금 확인" description={`${request.member_name} · ${request.label} · 판매가 ${won(request.sale_price)}`} size="sm" actions={2} onConfirm={save} confirmProps={{ children: "입금확인", loading: s.saving }}>
      <div className="ds-stack">
        {s.error && <Banner tone="error" title={s.error} />}
        <TextField label="입금액" inputMode="numeric" value={amount} onValueChange={(x) => setAmount(x.replace(/[^0-9]/g, ""))} error={s.errors.paid_amount} hint={diff ? `판매가와 ${won(Math.abs(Number(amount) - request.sale_price))} 차이가 납니다.` : undefined} required />
        <DatePicker label="입금일" value={on} onChange={setOn} max={todayStr()} error={s.errors.paid_on} required />
        <RadioGroup label="입금 방법" options={UNIFORM_METHOD_OPTIONS} value={method} onChange={setMethod} />
        <p className="mbr-hint">입금확인으로 바꾸고 수입(유니폼 판매)으로 등록합니다. 입금 확인 알림톡(UNIFORM_PAID)은 자동 발송 설정을 따릅니다.</p>
      </div>
    </Modal>
  );
}

/** 주문 전 취소. 입금했으면 환불액(기본 입금액) → 지출(유니폼 환불) */
export function CancelModal({ request, onClose, onSaved }) {
  const paid = request.status !== "unpaid";
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState(String(request.paid_amount));
  const [on, setOn] = useState(todayStr());
  const [method, setMethod] = useState(request.payment_method ?? "transfer");
  const [s, run] = useSubmit(onSaved);
  const save = () =>
    run(async () =>
      (await api(`/api/uniform/requests/${request.id}/cancel`, {
        method: "POST",
        body: { reason: nfc(reason.trim()), ...(paid ? { refund_amount: amount, refunded_on: on, refund_method: method } : {}) },
      })).data,
    );
  return (
    <Modal open onClose={close(onClose)} title="신청 취소" description={`${request.member_name} · ${request.label}`} size="sm" actions={2} onConfirm={save} confirmTone="error" confirmProps={{ children: "취소 처리", loading: s.saving }}>
      <div className="ds-stack">
        {s.error && <Banner tone="error" title={s.error} />}
        <TextField label="취소 사유" value={reason} onValueChange={setReason} error={s.errors.reason} required />
        {paid && (
          <>
            <TextField label="환불액" inputMode="numeric" value={amount} onValueChange={(x) => setAmount(x.replace(/[^0-9]/g, ""))} error={s.errors.refund_amount} hint={`입금액 ${won(request.paid_amount)}`} required />
            <DatePicker label="환불일" value={on} onChange={setOn} max={todayStr()} error={s.errors.refunded_on} required />
            <RadioGroup label="환불 방법" options={UNIFORM_METHOD_OPTIONS} value={method} onChange={setMethod} />
            <p className="mbr-hint">환불액을 지출(유니폼 환불)로 등록합니다.</p>
          </>
        )}
      </div>
    </Modal>
  );
}

/** 한 단계 되돌리기(원장・매니저, 사유 필수) */
export function RevertModal({ request, to, onClose, onSaved }) {
  const [reason, setReason] = useState("");
  const [s, run] = useSubmit(onSaved);
  const save = () => run(async () => (await api(`/api/uniform/requests/${request.id}/revert`, { method: "POST", body: { reason: nfc(reason.trim()) } })).data);
  const notes = {
    paid: "입금 기록과 수입 거래를 지웁니다.",
    ordered: "업체 주문에서 빼고 원가 합계에서도 뺍니다.",
    cancelled: "환불 지출 거래를 지웁니다.",
  };
  return (
    <Modal
      open
      onClose={close(onClose)}
      title="상태 되돌리기"
      description={`${request.member_name} · ${UNIFORM_STATUSES[request.status]} → ${UNIFORM_STATUSES[to]}`}
      size="sm"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: "되돌리기", loading: s.saving }}
    >
      <div className="ds-stack">
        {s.error && <Banner tone="error" title={s.error} />}
        <TextField label="사유" value={reason} onValueChange={setReason} error={s.errors.reason} required />
        {notes[request.status] && <p className="mbr-hint">{notes[request.status]}</p>}
      </div>
    </Modal>
  );
}

/** 여러 건 전달완료(전달일) */
export function DeliverModal({ ids, onClose, onSaved }) {
  const [on, setOn] = useState(todayStr());
  const [s, run] = useSubmit(onSaved);
  const save = () => run(async () => (await api("/api/uniform/requests/status", { method: "POST", body: { status: "delivered", ids, delivered_on: on } })).data);
  return (
    <Modal open onClose={close(onClose)} title="전달완료" description={`${ids.length}건`} size="sm" actions={2} onConfirm={save} confirmProps={{ children: "전달완료", loading: s.saving }}>
      <div className="ds-stack">
        {s.error && <Banner tone="error" title={s.error} />}
        <DatePicker label="전달일" value={on} onChange={setOn} max={todayStr()} error={s.errors.delivered_on} required />
        <p className="mbr-hint">전달한 유니폼의 등번호를 멤버 정보에 기록합니다.</p>
      </div>
    </Modal>
  );
}

const requestColumns = [
  { key: "member_name", label: "멤버" },
  { key: "label", label: "유니폼" },
  { key: "sizes", label: "상의 / 하의", render: sizesText },
  { key: "lettering", label: "등번호", align: "right", render: (r) => r.lettering ?? "-" },
  { key: "marking_name", label: "마킹", render: (r) => r.marking_name ?? "-" },
  { key: "cost_price", label: "원가", align: "right", render: (r) => won(r.cost_price) },
];

/** 업체 주문 만들기(고른 입금확인・주문대기 신청을 묶는다) */
export function OrderCreateModal({ requests, vendors, onClose, onSaved }) {
  const active = vendors.filter((x) => x.is_active);
  const sum = requests.reduce((a, r) => a + r.cost_price, 0);
  const [v, setV] = useState({ vendor_id: active[0] ? String(active[0].id) : "", ordered_on: todayStr(), expected_on: "", cost_total: String(sum), note: "" });
  const set = (key) => (x) => setV((o) => ({ ...o, [key]: x ?? "" }));
  const [s, run] = useSubmit(onSaved);
  const save = () =>
    run(async () =>
      (await api("/api/uniform/orders", {
        method: "POST",
        body: { ...v, vendor_id: v.vendor_id ? Number(v.vendor_id) : null, expected_on: v.expected_on || null, note: nfc(v.note.trim()) || null, request_ids: requests.map((r) => r.id) },
      })).data,
    );
  return (
    <Modal open onClose={close(onClose)} title="업체 주문으로 묶기" description={`${requests.length}벌`} size="lg" actions={2} onConfirm={save} confirmProps={{ children: "주문 등록", loading: s.saving }}>
      <div className="ds-stack">
        {s.error && <Banner tone="error" title={s.error} />}
        {!active.length && <Banner tone="warning" title="등록된 제작업체가 없습니다." description="유니폼 설정 탭에서 업체를 먼저 등록하세요." />}
        <div className="mbr-form-row mbr-form-row--3">
          <Dropdown label="업체" placeholder="선택" options={active.map((x) => ({ value: String(x.id), label: x.name }))} value={v.vendor_id || undefined} onChange={set("vendor_id")} error={s.errors.vendor_id} required />
          <DatePicker label="주문일" value={v.ordered_on} onChange={set("ordered_on")} max={todayStr()} error={s.errors.ordered_on} required />
          <DatePicker label="입고 예정일" value={v.expected_on} onChange={set("expected_on")} min={v.ordered_on} error={s.errors.expected_on} />
        </div>
        <TextField label="원가 합계" inputMode="numeric" value={v.cost_total} onValueChange={(x) => set("cost_total")(x.replace(/[^0-9]/g, ""))} error={s.errors.cost_total} hint={`설정 원가로 계산하면 ${won(sum)}`} />
        <TextField label="메모" multiline value={v.note} onValueChange={set("note")} />
        <Table label="포함 신청" columns={requestColumns} rows={requests} rowKey={(r) => r.id} />
        <p className="mbr-hint">포함한 신청은 주문완료로 바뀝니다.</p>
      </div>
    </Modal>
  );
}

/** 업체 주문 수정: 결제일(지출)・입고일(입고완료 + 수령 안내) */
export function OrderEditModal({ order, onClose, onSaved, onDelete }) {
  const [v, setV] = useState({
    ordered_on: order.ordered_on,
    cost_total: String(order.cost_total),
    paid_on: order.paid_on ?? "",
    paid_method: order.paid_method ?? "transfer",
    expected_on: order.expected_on ?? "",
    arrived_on: order.arrived_on ?? "",
    note: order.note ?? "",
  });
  const set = (key) => (x) => setV((o) => ({ ...o, [key]: x ?? "" }));
  const [s, run] = useSubmit(onSaved);
  const save = () =>
    run(async () =>
      (await api(`/api/uniform/orders/${order.id}`, {
        method: "PUT",
        body: { ...v, paid_on: v.paid_on || null, paid_method: v.paid_on ? v.paid_method : null, expected_on: v.expected_on || null, arrived_on: v.arrived_on || null, note: nfc(v.note.trim()) || null },
      })).data,
    );
  const arriving = !order.arrived_on && v.arrived_on;
  return (
    <Modal
      open
      onClose={close(onClose)}
      title="업체 주문"
      description={`${order.vendor_name} · ${order.count}벌`}
      size="lg"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: "저장", loading: s.saving }}
      trail={
        !order.arrived_on ? (
          <Button size="sm" variant="danger" onClick={onDelete}>
            주문 삭제
          </Button>
        ) : undefined
      }
    >
      <div className="ds-stack">
        {s.error && <Banner tone="error" title={s.error} />}
        <div className="mbr-form-row mbr-form-row--3">
          <DatePicker label="주문일" value={v.ordered_on} onChange={set("ordered_on")} max={todayStr()} error={s.errors.ordered_on} required />
          <DatePicker label="입고 예정일" value={v.expected_on} onChange={set("expected_on")} min={v.ordered_on} error={s.errors.expected_on} />
          <DatePicker label="입고일" value={v.arrived_on} onChange={set("arrived_on")} min={v.ordered_on} max={todayStr()} error={s.errors.arrived_on} hint="넣으면 입고완료 + 수령 안내" />
        </div>
        <div className="mbr-form-row mbr-form-row--3">
          <TextField label="원가 합계" inputMode="numeric" value={v.cost_total} onValueChange={(x) => set("cost_total")(x.replace(/[^0-9]/g, ""))} error={s.errors.cost_total} hint={`신청 원가 합 ${won(order.cost_sum)}`} required />
          <DatePicker label="결제일" value={v.paid_on} onChange={set("paid_on")} max={todayStr()} error={s.errors.paid_on} hint="넣으면 지출(유니폼 매입)로 등록" />
          {v.paid_on && <Dropdown label="결제 방법" options={VENDOR_METHOD_OPTIONS} value={v.paid_method} onChange={set("paid_method")} error={s.errors.paid_method} />}
        </div>
        <TextField label="메모" multiline value={v.note} onValueChange={set("note")} />
        {arriving && <Banner tone="info" title={`저장하면 ${order.requests.filter((r) => r.status === "ordered").length}건이 입고완료로 바뀌고 수령 안내(UNIFORM_ARRIVED)를 보냅니다.`} />}
        <Table
          label="포함 신청"
          columns={[...requestColumns, { key: "status", label: "상태", render: (r) => UNIFORM_STATUSES[r.status] }]}
          rows={order.requests}
          rowKey={(r) => r.id}
          empty="포함된 신청이 없습니다."
        />
      </div>
    </Modal>
  );
}
