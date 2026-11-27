import { useState } from "react";
import { Banner, Status, Table, useToast } from "../../design-system";
import { won } from "../../constants/members";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import { sentToast } from "./uniformUtils";
import { OrderEditModal } from "./UniformModals";

const orderState = (o) =>
  o.arrived_on ? (o.delivered === o.count && o.count > 0 ? ["gray", "전달완료"] : ["success", "입고완료"]) : ["blue", "주문완료"];

/** 업체 주문 탭: 묶음 주문 목록, 결제(지출)・입고(입고완료 + 수령 안내) */
export default function OrdersTab({ version }) {
  const toast = useToast();
  const res = useApiData(`/api/uniform/orders?v=${version}`);
  const [editing, setEditing] = useState(null);
  const remove = async (o) => {
    try {
      await api(`/api/uniform/orders/${o.id}`, { method: "DELETE" });
      toast({ tone: "success", message: "업체 주문을 지웠습니다. 포함된 신청은 주문대기로 돌아갔습니다." });
      setEditing(null);
      res.reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  return (
    <div className="ds-stack ds-stack--card">
      {res.error && <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      <Table
        label="업체 주문"
        columns={[
          { key: "ordered_on", label: "주문일" },
          { key: "vendor_name", label: "업체" },
          { key: "count", label: "수량", align: "right", render: (o) => `${o.count}벌` },
          { key: "cost_total", label: "원가 합계", align: "right", render: (o) => won(o.cost_total) },
          { key: "paid_on", label: "결제일", render: (o) => o.paid_on ?? <span className="mbr-muted">미결제</span> },
          { key: "expected_on", label: "입고 예정일", render: (o) => o.expected_on ?? "-" },
          { key: "arrived_on", label: "입고일", render: (o) => o.arrived_on ?? "-" },
          { key: "delivered", label: "전달", align: "right", render: (o) => `${o.delivered}/${o.count}` },
          {
            key: "state",
            label: "상태",
            render: (o) => {
              const [tone, label] = orderState(o);
              return <Status tone={tone}>{label}</Status>;
            },
          },
          { key: "note", label: "메모", render: (o) => o.note ?? "" },
        ]}
        rows={res.data ?? []}
        rowKey={(o) => o.id}
        onRowClick={setEditing}
        empty={res.loading ? "불러오는 중…" : "업체 주문이 없습니다. 유니폼 주문 탭에서 입금확인・주문대기 신청을 골라 묶으세요."}
      />
      <p className="mbr-note">결제일을 넣으면 지출(유니폼 매입)로, 입고일을 넣으면 포함된 신청이 입고완료로 바뀌고 수령 안내 메시지를 보냅니다.</p>
      {editing && (
        <OrderEditModal
          key={editing.id}
          order={editing}
          onClose={() => setEditing(null)}
          onDelete={() => remove(editing)}
          onSaved={(o) => {
            setEditing(null);
            if (o.sent) sentToast(toast, o.sent, `저장했습니다. ${o.sent.count ?? 0}명에게 수령 안내를 보냈습니다.`);
            else toast({ tone: "success", message: "저장했습니다." });
            res.reload();
          }}
        />
      )}
    </div>
  );
}
