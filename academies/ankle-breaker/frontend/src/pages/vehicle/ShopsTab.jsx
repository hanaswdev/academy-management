import { useState } from "react";
import { LuPlus } from "react-icons/lu";
import { Banner, Button, Link, SectionTitle, Status, Switch, Table, Tag, formatTel, useToast } from "../../design-system";
import { useApiData } from "../../hooks/useApiData";
import { fullAddress } from "../../utils/format";
import ShopFormModal from "./ShopFormModal";

/** 정비업체 탭 (현재 지점). 연락처는 긴급연락처(25)에 표시된다 */
export default function ShopsTab({ branchName }) {
  const toast = useToast();
  const [includeInactive, setIncludeInactive] = useState(false);
  const res = useApiData(`/api/vehicle/shops${includeInactive ? "?include_inactive=true" : ""}`);
  const rows = res.data ?? [];
  const [editing, setEditing] = useState(null);

  const columns = [
    { key: "name", label: "업체명", render: (s) => <span className={s.is_active ? "vehicle-strong" : "vehicle-dim"}>{s.name}</span> },
    { key: "phone", label: "연락처", render: (s) => (s.phone ? formatTel(s.phone) : "-") },
    { key: "address", label: "주소", wrap: true, render: (s) => fullAddress(s.address, s.address_detail) || "-" },
    {
      key: "map_url",
      label: "지도",
      render: (s) =>
        s.map_url ? (
          <Link href={s.map_url} external>
            지도 보기
          </Link>
        ) : (
          "-"
        ),
    },
    { key: "note", label: "노트", wrap: true, render: (s) => s.note || "-" },
    {
      key: "is_active",
      label: "활성화",
      render: (s) => (s.is_active ? <Status tone="success">활성</Status> : <Status tone="gray">비활성</Status>),
    },
    {
      key: "actions",
      label: "",
      align: "right",
      render: (s) => (
        <Button size="sm" variant="ghost" onClick={() => setEditing(s)}>
          수정
        </Button>
      ),
    },
  ];

  return (
    <section className="ds-stack ds-stack--item" aria-label="정비업체">
      <SectionTitle
        title="정비업체"
        meta={
          <span className="vehicle-meta">
            {branchName && (
              <Tag size="sm" tone="secondary">
                {branchName}
              </Tag>
            )}
            {rows.length}곳
          </span>
        }
        actions={
          <span className="vehicle-toolbar">
            <Switch label="비활성 포함" checked={includeInactive} onChange={setIncludeInactive} />
            <Button variant="primary" icon={LuPlus} onClick={() => setEditing({})}>
              정비업체 등록
            </Button>
          </span>
        }
      />
      {res.error && <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      <Table
        label="정비업체 목록"
        columns={columns}
        rows={rows}
        rowKey={(s) => s.id}
        empty={res.loading ? "불러오는 중…" : "등록된 정비업체가 없습니다."}
      />
      {editing && (
        <ShopFormModal
          shop={editing.id ? editing : null}
          onClose={() => setEditing(null)}
          onSaved={(saved, isNew) => {
            setEditing(null);
            toast({ tone: "success", message: isNew ? `${saved.name}을(를) 등록했습니다.` : "저장했습니다." });
            res.reload();
          }}
        />
      )}
    </section>
  );
}
