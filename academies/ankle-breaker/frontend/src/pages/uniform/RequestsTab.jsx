import { useState } from "react";
import { LuPlus, LuSearch } from "react-icons/lu";
import { Banner, Button, DescriptionList, Drawer, Dropdown, Pagination, SectionTitle, Status, Table, Tabs, TextField, nfc, useToast } from "../../design-system";
import { dt, tel, won } from "../../constants/members";
import { REVERT_TO, UNIFORM_METHODS, UNIFORM_STATUSES, UNIFORM_STATUS_TONES, sizesText } from "../../constants/uniform";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import { sentToast } from "./uniformUtils";
import { CancelModal, DeliverModal, OrderCreateModal, PaymentModal, RequestFormModal, RevertModal } from "./UniformModals";

const FILTERS = ["all", ...Object.keys(UNIFORM_STATUSES)];

/** 신청 상세 Drawer: 내용・입금・주문・상태 기록, 단계별 처리 */
function RequestDrawer({ id, settings, onClose, onChanged }) {
  const toast = useToast();
  const res = useApiData(`/api/uniform/requests/${id}`);
  const [dialog, setDialog] = useState(null);
  const r = res.data;
  const done = (msg, sent) => {
    setDialog(null);
    sentToast(toast, sent, msg);
    res.reload();
    onChanged();
  };
  const sendPayment = async () => {
    try {
      const { data } = await api(`/api/uniform/requests/${id}/payment-message`, { method: "POST" });
      toast({ tone: "success", message: `입금 안내를 보냈습니다${data?.count ? `(${data.count}건)` : ""}.` });
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const remove = async () => {
    try {
      await api(`/api/uniform/requests/${id}`, { method: "DELETE" });
      toast({ tone: "success", message: "신청을 지웠습니다." });
      onChanged();
      onClose();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const step = async (status) => {
    try {
      await api("/api/uniform/requests/status", { method: "POST", body: { status, ids: [id] } });
      done(`${UNIFORM_STATUSES[status]}(으)로 바꿨습니다.`);
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const revertTo = r && (r.status === "cancelled" ? (r.paid_on ? "paid" : "unpaid") : REVERT_TO[r.status]);
  const editable = r && ["unpaid", "paid", "waiting_order"].includes(r.status);

  const footer = r && (
    <span className="mbr-inline">
      {r.status === "unpaid" && (
        <>
          <Button variant="outline" onClick={sendPayment}>입금 안내 발송</Button>
          <Button variant="primary" onClick={() => setDialog("pay")}>입금 확인</Button>
        </>
      )}
      {r.status === "paid" && <Button variant="primary" onClick={() => step("waiting_order")}>주문대기로</Button>}
      {r.status === "arrived" && <Button variant="primary" onClick={() => setDialog("deliver")}>전달완료</Button>}
    </span>
  );

  return (
    <Drawer open onClose={onClose} title={r ? `${r.member_name} · ${r.label}` : "유니폼 신청"} size="md" footer={footer}>
      {res.error && <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      {r && (
        <div className="ds-stack ds-stack--section">
          <div className="ds-stack ds-stack--item">
            <span className="mbr-inline">
              <Status tone={UNIFORM_STATUS_TONES[r.status]}>{UNIFORM_STATUSES[r.status]}</Status>
              {editable && <Button size="sm" variant="outline" onClick={() => setDialog("edit")}>수정</Button>}
              {editable && <Button size="sm" variant="outline" onClick={() => setDialog("cancel")}>취소</Button>}
              {r.status === "unpaid" && <Button size="sm" variant="danger" onClick={remove}>삭제</Button>}
              {r.can_revert && revertTo && <Button size="sm" variant="ghost" onClick={() => setDialog("revert")}>{UNIFORM_STATUSES[revertTo]}(으)로 되돌리기</Button>}
            </span>
            <DescriptionList
              items={[
                { label: "신청 일시", value: dt(r.requested_at) },
                { label: "멤버", value: `${r.member_name}${r.birth_year ? ` (${r.birth_year}년생)` : ""}` },
                { label: "연락처", value: r.guardian_phone ? `보호자 ${tel(r.guardian_phone)}` : tel(r.member_phone) },
                { label: "상의 / 하의", value: sizesText(r) },
                { label: "등번호(레터링)", value: r.lettering ?? "-" },
                { label: "이름(마킹)", value: r.marking_name ?? "-" },
                { label: "판매가", value: won(r.sale_price) },
                { label: "입금", value: r.paid_on ? `${won(r.paid_amount)} · ${r.paid_on} · ${UNIFORM_METHODS[r.payment_method] ?? "-"}` : "-" },
                { label: "업체 주문", value: r.vendor_name ? `${r.vendor_name} · 주문 ${r.ordered_on}${r.arrived_on ? ` · 입고 ${r.arrived_on}` : r.expected_on ? ` · 입고 예정 ${r.expected_on}` : ""}` : "-" },
                { label: "전달일", value: r.delivered_on ?? "-" },
                ...(r.status === "cancelled"
                  ? [{ label: "취소", value: `${r.cancelled_reason ?? "-"}${r.refund_amount != null ? ` · 환불 ${won(r.refund_amount)} (${r.refunded_on}, ${UNIFORM_METHODS[r.refund_method] ?? "-"})` : ""}` }]
                  : []),
                { label: "메모", value: r.note ?? "-" },
              ]}
            />
          </div>
          <div className="ds-stack ds-stack--item">
            <SectionTitle title="상태 기록" />
            <Table
              label="상태 기록"
              columns={[
                { key: "created_at", label: "일시", render: (l) => dt(l.created_at) },
                { key: "change", label: "변경", render: (l) => `${l.from_status ? `${UNIFORM_STATUSES[l.from_status]} → ` : ""}${UNIFORM_STATUSES[l.to_status]}` },
                { key: "reason", label: "사유", render: (l) => l.reason ?? "" },
                { key: "staff_name", label: "처리자", render: (l) => l.staff_name ?? "-" },
              ]}
              rows={r.logs}
              rowKey={(l, i) => i}
            />
          </div>
        </div>
      )}
      {dialog === "edit" && <RequestFormModal request={r} settings={settings} onClose={() => setDialog(null)} onSaved={() => done("저장했습니다.")} />}
      {dialog === "pay" && <PaymentModal request={r} onClose={() => setDialog(null)} onSaved={(x) => done("입금을 확인했습니다.", x.sent)} />}
      {dialog === "cancel" && <CancelModal request={r} onClose={() => setDialog(null)} onSaved={() => done("신청을 취소했습니다.")} />}
      {dialog === "revert" && <RevertModal request={r} to={revertTo} onClose={() => setDialog(null)} onSaved={() => done("되돌렸습니다.")} />}
      {dialog === "deliver" && <DeliverModal ids={[r.id]} onClose={() => setDialog(null)} onSaved={() => done("전달완료로 바꿨습니다.")} />}
    </Drawer>
  );
}

/** 유니폼 주문 탭: 신청 목록(행 1개 = 1벌), 상태 진행, 업체 주문 묶기 */
export default function RequestsTab({ settings, onOrdered }) {
  const toast = useToast();
  const [status, setStatus] = useState("all");
  const [type, setType] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState([]);
  const [dialog, setDialog] = useState(null);
  const [openId, setOpenId] = useState(null);
  const res = useApiData(
    `/api/uniform/requests?page=${page}${status !== "all" ? `&status=${status}` : ""}${type ? `&type=${encodeURIComponent(type)}` : ""}${query ? `&q=${encodeURIComponent(query)}` : ""}`,
  );
  const d = res.data;
  const counts = d?.counts ?? {};
  const rows = d?.items ?? [];
  const picked = rows.filter((r) => selected.includes(r.id));
  const reload = () => {
    setSelected([]);
    res.reload();
  };
  const search = () => {
    setPage(1);
    setQuery(nfc(q.trim()));
  };
  const toWaiting = async () => {
    try {
      const { data } = await api("/api/uniform/requests/status", { method: "POST", body: { status: "waiting_order", ids: selected } });
      toast({ tone: "success", message: `${data.count}건을 주문대기로 바꿨습니다.` });
      reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const all = (st) => picked.length > 0 && picked.every((r) => st.includes(r.status));

  const columns = [
    { key: "requested_at", label: "신청 일시", render: (r) => dt(r.requested_at) },
    { key: "member_name", label: "멤버", render: (r) => <span className="mbr-strong">{r.member_name}</span> },
    { key: "phone", label: "보호자 연락처", render: (r) => tel(r.phone) },
    { key: "label", label: "유니폼" },
    { key: "sizes", label: "상의 / 하의", render: sizesText },
    { key: "lettering", label: "등번호", align: "right", render: (r) => r.lettering ?? "-" },
    { key: "marking_name", label: "마킹", render: (r) => r.marking_name ?? "-" },
    { key: "sale_price", label: "판매가", align: "right", render: (r) => won(r.sale_price) },
    { key: "paid_amount", label: "입금액", align: "right", render: (r) => (r.paid_on ? won(r.paid_amount) : <span className="mbr-muted">{won(0)}</span>) },
    { key: "status", label: "상태", render: (r) => <Status tone={UNIFORM_STATUS_TONES[r.status]}>{UNIFORM_STATUSES[r.status]}</Status> },
  ];

  return (
    <div className="ds-stack ds-stack--card">
      {res.error && <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      <div className="mbr-toolbar">
        <Tabs
          variant="segment"
          label="상태"
          items={FILTERS.map((f) => ({ value: f, label: `${f === "all" ? "전체" : UNIFORM_STATUSES[f]}${counts[f] != null ? ` ${counts[f]}` : ""}` }))}
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
            setSelected([]);
          }}
        />
        <Button variant="primary" icon={LuPlus} onClick={() => setDialog("new")}>
          신청 등록
        </Button>
      </div>
      <div className="mbr-inline">
        <Dropdown
          aria-label="유니폼 타입"
          options={[{ value: "", label: "타입 전체" }, ...settings.types.map((t) => ({ value: t.uniform_type, label: t.uniform_type }))]}
          value={type}
          onChange={(v) => {
            setType(v ?? "");
            setPage(1);
          }}
        />
        <TextField aria-label="멤버・마킹 검색" icon={LuSearch} placeholder="멤버 이름, 마킹 검색" value={q} onValueChange={setQ} onKeyDown={(e) => e.key === "Enter" && search()} onBlur={search} />
      </div>
      <Table
        label="유니폼 신청"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        onRowClick={(r) => setOpenId(r.id)}
        selected={selected}
        onSelectChange={setSelected}
        selectionActions={
          <>
            {all(["paid"]) && <Button size="sm" variant="outline" onClick={toWaiting}>주문대기로</Button>}
            {all(["arrived"]) && <Button size="sm" variant="outline" onClick={() => setDialog("deliver")}>전달완료</Button>}
            {all(["paid", "waiting_order"]) && <Button size="sm" variant="secondary" onClick={() => setDialog("order")}>업체 주문으로 묶기</Button>}
          </>
        }
        empty={res.loading ? "불러오는 중…" : "유니폼 신청이 없습니다."}
      />
      {d && d.total > d.page_size && <Pagination page={d.page} total={d.total} pageSize={d.page_size} onChange={setPage} showTotal />}
      <p className="mbr-note">행 1개 = 유니폼 1벌 · 입금확인・주문대기 신청을 골라 업체 주문 1건으로 묶습니다. 같은 상태의 신청을 고르면 다음 단계로 한 번에 바꿀 수 있습니다.</p>

      {dialog === "new" && (
        <RequestFormModal
          settings={settings}
          onClose={() => setDialog(null)}
          onSaved={(x) => {
            setDialog(null);
            sentToast(toast, x.sent, `${x.member_name} 유니폼 신청을 등록했습니다.`);
            reload();
          }}
        />
      )}
      {dialog === "deliver" && (
        <DeliverModal
          ids={selected}
          onClose={() => setDialog(null)}
          onSaved={(x) => {
            setDialog(null);
            toast({ tone: "success", message: `${x.count}건을 전달완료로 바꿨습니다.` });
            reload();
          }}
        />
      )}
      {dialog === "order" && (
        <OrderCreateModal
          requests={picked}
          vendors={settings.vendors}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            toast({ tone: "success", message: "업체 주문을 등록했습니다." });
            reload();
            onOrdered();
          }}
        />
      )}
      {openId && <RequestDrawer key={openId} id={openId} settings={settings} onClose={() => setOpenId(null)} onChanged={reload} />}
    </div>
  );
}
