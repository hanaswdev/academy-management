import { useMemo, useState } from "react";
import { LuArrowDown, LuArrowUp, LuPlus } from "react-icons/lu";
import { Banner, Button, IconButton, Status, Switch, Table, Tag, useToast } from "../../design-system";
import { FREQUENCY_LABELS, isInspection, km } from "../../constants/vehicle";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import MaintenanceItemFormModal from "./MaintenanceItemFormModal";

/** 정비 체크리스트 탭 (학원 공통 정비 항목). 매일・매주・매월은 코치 점검, 그 외는 정비소 정비 */
export default function MaintenanceItemsTab() {
  const toast = useToast();
  const [includeInactive, setIncludeInactive] = useState(false);
  const res = useApiData("/api/vehicle/maintenance-items?include_inactive=true");
  const all = useMemo(() => res.data ?? [], [res.data]);
  const rows = includeInactive ? all : all.filter((i) => i.is_active);
  const [editing, setEditing] = useState(null);
  const [moving, setMoving] = useState(false);

  const move = async (item, dir) => {
    const i = rows.indexOf(item);
    const other = rows[i + dir];
    if (!other) return;
    const ids = all.map((x) => x.id);
    const a = ids.indexOf(item.id);
    const b = ids.indexOf(other.id);
    [ids[a], ids[b]] = [ids[b], ids[a]];
    setMoving(true);
    try {
      await api("/api/vehicle/maintenance-items/order", { method: "PUT", body: { ids } });
      res.reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    } finally {
      setMoving(false);
    }
  };

  const columns = [
    { key: "name", label: "정비항목", render: (i) => <span className={i.is_active ? "vehicle-strong" : "vehicle-dim"}>{i.name}</span> },
    {
      key: "frequency",
      label: "빈도",
      render: (i) => (
        <span className="vehicle-inline">
          {FREQUENCY_LABELS[i.frequency] ?? i.frequency}
          <Tag size="sm" tone={isInspection(i.frequency) ? "neutral" : "secondary"}>
            {isInspection(i.frequency) ? "점검" : "정비"}
          </Tag>
        </span>
      ),
    },
    { key: "interval_km", label: "운행거리(km)", align: "right", render: (i) => (i.interval_km ? km(i.interval_km) : "-") },
    { key: "note", label: "비고", wrap: true, render: (i) => i.note || "-" },
    {
      key: "is_active",
      label: "상태",
      render: (i) => (i.is_active ? <Status tone="success">활성</Status> : <Status tone="gray">비활성</Status>),
    },
    {
      key: "actions",
      label: "",
      align: "right",
      render: (item) => {
        const i = rows.indexOf(item);
        return (
          <span className="vehicle-actions">
            <IconButton icon={LuArrowUp} size="sm" label={`${item.name} 위로`} disabled={moving || i === 0} onClick={() => move(item, -1)} />
            <IconButton
              icon={LuArrowDown}
              size="sm"
              label={`${item.name} 아래로`}
              disabled={moving || i === rows.length - 1}
              onClick={() => move(item, 1)}
            />
            <Button size="sm" variant="ghost" onClick={() => setEditing(item)}>
              수정
            </Button>
          </span>
        );
      },
    },
  ];

  return (
    <div className="ds-stack ds-stack--card">
      <div className="vehicle-bar">
        <span className="vehicle-bar__note">
          전 지점 공통 · 다음 정비는 마지막 정비일 + 빈도와 마지막 정비 주행거리 + 운행거리 중 먼저 오는 것
        </span>
        <span className="vehicle-toolbar">
          <Switch label="비활성 포함" checked={includeInactive} onChange={setIncludeInactive} />
          <Button variant="primary" icon={LuPlus} onClick={() => setEditing({})}>
            정비항목 등록
          </Button>
        </span>
      </div>
      {res.error && <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      <Table
        label="정비 체크리스트"
        columns={columns}
        rows={rows}
        rowKey={(i) => i.id}
        empty={res.loading ? "불러오는 중…" : "등록된 정비항목이 없습니다."}
      />
      {editing && (
        <MaintenanceItemFormModal
          item={editing.id ? editing : null}
          onClose={() => setEditing(null)}
          onSaved={(_, isNew) => {
            setEditing(null);
            toast({ tone: "success", message: isNew ? "정비항목을 등록했습니다." : "저장했습니다." });
            res.reload();
          }}
        />
      )}
    </div>
  );
}
