import { useState } from "react";
import { LuPlus } from "react-icons/lu";
import { Banner, Button, Dropdown, Modal, SectionTitle, Table, Tag, useToast } from "../../design-system";
import { FileLink } from "../../components/FileAttach";
import { km, won } from "../../constants/vehicle";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import MaintenanceRecordFormModal from "./MaintenanceRecordFormModal";

const ALL = "all";

/** 정비 이력 탭 (현재 지점 차량). 셔틀 화면(21)에서 코치가 등록한 이력도 여기에 모인다 */
export default function MaintenanceRecordsTab({ branchName }) {
  const toast = useToast();
  const [vehicleFilter, setVehicleFilter] = useState(ALL);
  const vehicles = useApiData("/api/vehicle/vehicles?include_inactive=true");
  const res = useApiData(`/api/vehicle/maintenance-records${vehicleFilter === ALL ? "" : `?vehicle_id=${vehicleFilter}`}`);
  const rows = res.data ?? [];
  const [editing, setEditing] = useState(null);
  const vehicleList = vehicles.data ?? [];
  const activeVehicles = vehicleList.filter((v) => v.is_active);

  const remove = async (r) => {
    const ok = await Modal.confirm({
      title: "정비 이력을 삭제할까요?",
      description: `${r.plate_no} ${r.maintained_on} 정비 이력이 지워집니다. 차량의 현재 주행거리는 그대로입니다.`,
      confirmTone: "error",
      confirmProps: { children: "삭제" },
    });
    if (!ok) return;
    try {
      await api(`/api/vehicle/maintenance-records/${r.id}`, { method: "DELETE" });
      toast({ tone: "success", message: "삭제했습니다." });
      res.reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  const columns = [
    { key: "plate_no", label: "차량번호", render: (r) => <span className="vehicle-strong">{r.plate_no}</span> },
    { key: "maintained_on", label: "정비일" },
    {
      key: "items",
      label: "정비항목",
      wrap: true,
      render: (r) => (
        <span className="vehicle-tags">
          {r.items.map((i) => (
            <Tag key={i.id} size="sm" tone="neutral">
              {i.name}
            </Tag>
          ))}
        </span>
      ),
    },
    { key: "mileage", label: "주행거리(km)", align: "right", render: (r) => km(r.mileage) },
    { key: "shop_name", label: "정비업체", render: (r) => r.shop_name || "-" },
    { key: "cost", label: "비용", align: "right", render: (r) => won(r.cost) },
    { key: "note", label: "메모", wrap: true, render: (r) => r.note || "-" },
    { key: "file", label: "영수증", render: (r) => <FileLink file={r.file} /> },
    { key: "created_by_name", label: "등록자", render: (r) => r.created_by_name || "-" },
    {
      key: "actions",
      label: "",
      align: "right",
      render: (r) => (
        <span className="vehicle-actions">
          <Button size="sm" variant="ghost" onClick={() => setEditing(r)}>
            수정
          </Button>
          <Button size="sm" variant="danger" onClick={() => remove(r)}>
            삭제
          </Button>
        </span>
      ),
    },
  ];

  return (
    <section className="ds-stack ds-stack--item" aria-label="정비 이력">
      <SectionTitle
        title="정비 이력"
        meta={
          <span className="vehicle-meta">
            {branchName && (
              <Tag size="sm" tone="secondary">
                {branchName}
              </Tag>
            )}
            {rows.length}건
          </span>
        }
        actions={
          <span className="vehicle-toolbar">
            <Dropdown
              aria-label="차량"
              options={[
                { value: ALL, label: "전체 차량" },
                ...vehicleList.map((v) => ({ value: String(v.id), label: `${v.plate_no} ${v.model}` })),
              ]}
              value={vehicleFilter}
              onChange={setVehicleFilter}
            />
            <Button variant="primary" icon={LuPlus} onClick={() => setEditing({})} disabled={!activeVehicles.length}>
              정비 이력 등록
            </Button>
          </span>
        }
      />
      {(res.error || vehicles.error) && (
        <Banner
          tone="error"
          title={res.error || vehicles.error}
          action={{
            label: "다시 시도",
            onClick: () => {
              res.reload();
              vehicles.reload();
            },
          }}
        />
      )}
      <Table
        label="정비 이력"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        empty={
          res.loading
            ? "불러오는 중…"
            : activeVehicles.length
              ? "정비 이력이 없습니다."
              : "이 지점에 등록된 차량이 없습니다. 차량정보・보험 탭에서 차량을 먼저 등록하세요."
        }
      />
      {editing && (
        <MaintenanceRecordFormModal
          record={editing.id ? editing : null}
          vehicles={editing.id ? vehicleList : activeVehicles}
          defaultVehicleId={vehicleFilter === ALL ? null : Number(vehicleFilter)}
          onClose={() => setEditing(null)}
          onSaved={(_, isNew) => {
            setEditing(null);
            toast({ tone: "success", message: isNew ? "정비 이력을 등록했습니다." : "저장했습니다." });
            res.reload();
            vehicles.reload();
          }}
        />
      )}
    </section>
  );
}
