import { useState } from "react";
import { LuCar, LuPlus } from "react-icons/lu";
import {
  Banner,
  Button,
  Card,
  DescriptionList,
  EmptyState,
  Modal,
  SectionTitle,
  Status,
  Switch,
  Table,
  Tag,
  formatTel,
  useToast,
} from "../../design-system";
import { FileLink } from "../../components/FileAttach";
import { INSURANCE_STATUS, USAGE_LABELS, km, won } from "../../constants/vehicle";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import { formatDate } from "../../utils/format";
import InsuranceFormModal from "./InsuranceFormModal";
import VehicleFormModal from "./VehicleFormModal";

const tel = (v) => (v ? formatTel(v) : "-");

/** 차량정보・보험 탭: 현재 지점의 차량 목록 + 고른 차량의 보험(현재 유효한 보험 → 이력) */
export default function VehiclesTab({ branchName }) {
  const toast = useToast();
  const [includeInactive, setIncludeInactive] = useState(false);
  const list = useApiData(`/api/vehicle/vehicles${includeInactive ? "?include_inactive=true" : ""}`);
  const vehicles = list.data ?? [];
  const [selectedId, setSelectedId] = useState(null);
  const [editing, setEditing] = useState(null); // null | {} | vehicle
  const selected = vehicles.find((v) => v.id === selectedId) ?? vehicles[0] ?? null;

  const columns = [
    {
      key: "plate_no",
      label: "차량번호",
      render: (v) => (
        <span className={v.is_active ? "vehicle-plate" : "vehicle-plate vehicle-dim"}>
          {v.plate_no}
          {selected?.id === v.id && (
            <Tag size="sm" tone="neutral">
              선택
            </Tag>
          )}
        </span>
      ),
    },
    { key: "model", label: "차량 모델" },
    { key: "vin", label: "차대번호", render: (v) => <span className="vehicle-mono">{v.vin || "-"}</span> },
    { key: "model_year", label: "연식", align: "right", render: (v) => v.model_year ?? "-" },
    { key: "fuel_type", label: "연료", render: (v) => v.fuel_type || "-" },
    { key: "seats", label: "승차정원", align: "right", render: (v) => v.seats ?? "-" },
    { key: "usage", label: "용도", render: (v) => USAGE_LABELS[v.usage] ?? v.usage },
    { key: "current_mileage", label: "주행거리(km)", align: "right", render: (v) => km(v.current_mileage) },
    {
      key: "school_bus",
      label: "어린이통학버스 신고",
      render: (v) => (
        <span className="vehicle-inline">
          {v.school_bus_registered ? <Status tone="success">신고 완료</Status> : <Status tone="gray">미신고</Status>}
          {v.school_bus_file && <FileLink file={v.school_bus_file} />}
        </span>
      ),
    },
    { key: "created_at", label: "등록일", render: (v) => formatDate(v.created_at) },
    {
      key: "is_active",
      label: "활성화",
      render: (v) => (v.is_active ? <Status tone="success">활성</Status> : <Status tone="gray">비활성</Status>),
    },
    {
      key: "actions",
      label: "",
      align: "right",
      render: (v) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={(e) => {
            e.stopPropagation();
            setEditing(v);
          }}
        >
          수정
        </Button>
      ),
    },
  ];

  return (
    <div className="ds-stack ds-stack--section">
      <section className="ds-stack ds-stack--item" aria-label="차량 목록">
        <SectionTitle
          title="차량"
          meta={
            <span className="vehicle-meta">
              {branchName && (
                <Tag size="sm" tone="secondary">
                  {branchName}
                </Tag>
              )}
              {vehicles.length}대
            </span>
          }
          actions={
            <span className="vehicle-toolbar">
              <Switch label="비활성 포함" checked={includeInactive} onChange={setIncludeInactive} />
              <Button variant="primary" icon={LuPlus} onClick={() => setEditing({})}>
                차량 등록
              </Button>
            </span>
          }
        />
        {list.error && <Banner tone="error" title={list.error} action={{ label: "다시 시도", onClick: list.reload }} />}
        <Table
          label="차량 목록"
          columns={columns}
          rows={vehicles}
          rowKey={(v) => v.id}
          onRowClick={(v) => setSelectedId(v.id)}
          empty={list.loading ? "불러오는 중…" : "등록된 차량이 없습니다."}
        />
      </section>

      {selected && <InsuranceSection key={selected.id} vehicle={selected} toast={toast} />}

      {editing && (
        <VehicleFormModal
          vehicle={editing.id ? editing : null}
          onClose={() => setEditing(null)}
          onSaved={(saved, isNew) => {
            setEditing(null);
            toast({ tone: "success", message: isNew ? `${saved.plate_no}을(를) 등록했습니다.` : "저장했습니다." });
            setSelectedId(saved.id);
            list.reload();
          }}
        />
      )}
    </div>
  );
}

function InsuranceSection({ vehicle, toast }) {
  const res = useApiData(`/api/vehicle/vehicles/${vehicle.id}/insurances`);
  const rows = res.data ?? [];
  const [editing, setEditing] = useState(null); // null | {} | insurance
  // 현재 유효한 보험: 오늘이 기간 안인 것 중 종료일이 가장 늦은 것
  const current = rows.find((i) => i.status === "valid" || i.status === "expiring") ?? null;

  const remove = async (ins) => {
    const ok = await Modal.confirm({
      title: "보험 이력을 삭제할까요?",
      description: `${ins.insurer} ${ins.start_date} ~ ${ins.end_date} 보험 이력이 지워집니다.`,
      confirmTone: "error",
      confirmProps: { children: "삭제" },
    });
    if (!ok) return;
    try {
      await api(`/api/vehicle/insurances/${ins.id}`, { method: "DELETE" });
      toast({ tone: "success", message: "삭제했습니다." });
      res.reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  const status = (i) => {
    const s = INSURANCE_STATUS[i.status];
    return <Status tone={s.tone}>{s.label}</Status>;
  };

  const columns = [
    { key: "insurer", label: "보험사" },
    { key: "contract_no", label: "계약번호", render: (i) => i.contract_no || "-" },
    { key: "start_date", label: "보험시작일" },
    { key: "end_date", label: "보험종료일" },
    { key: "premium", label: "보험료", align: "right", render: (i) => won(i.premium) },
    { key: "contact_phone", label: "연락처(사고접수)", render: (i) => tel(i.contact_phone) },
    { key: "file", label: "파일", render: (i) => <FileLink file={i.file} /> },
    { key: "status", label: "상태", render: status },
    {
      key: "actions",
      label: "",
      align: "right",
      render: (i) => (
        <span className="vehicle-actions">
          <Button size="sm" variant="ghost" onClick={() => setEditing(i)}>
            수정
          </Button>
          <Button size="sm" variant="danger" onClick={() => remove(i)}>
            삭제
          </Button>
        </span>
      ),
    },
  ];

  return (
    <section className="ds-stack ds-stack--item" aria-label={`${vehicle.plate_no} 보험`}>
      <SectionTitle
        title={`보험 · ${vehicle.plate_no} ${vehicle.model}`}
        meta="목록에서 차량을 누르면 그 차량의 보험을 보여줍니다"
        actions={
          <Button variant="secondary" icon={LuPlus} onClick={() => setEditing({})}>
            보험 등록(갱신)
          </Button>
        }
      />
      {res.error && <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      {current ? (
        <Card
          title={
            <span className="vehicle-inline">
              현재 유효한 보험 {status(current)}
            </span>
          }
          description={`만기 ${current.end_date} · 30일 전부터 운영현황에 "보험 만기 임박"으로 표시`}
          actions={
            <Button size="sm" variant="outline" onClick={() => setEditing(current)}>
              수정
            </Button>
          }
        >
          <DescriptionList
            columns={3}
            orientation="vertical"
            items={[
              { label: "보험사", value: current.insurer },
              { label: "계약번호", value: current.contract_no || "-" },
              { label: "보험기간", value: `${current.start_date} ~ ${current.end_date}` },
              { label: "보험료", value: won(current.premium) },
              { label: "납부일", value: current.paid_at || "-" },
              { label: "연락처(사고접수)", value: tel(current.contact_phone) },
              { label: "파일", value: <FileLink file={current.file} /> },
            ]}
          />
        </Card>
      ) : (
        !res.loading && (
          <Card>
            <EmptyState
              icon={LuCar}
              title="현재 유효한 보험이 없습니다"
              description="보험 등록(갱신)으로 이번 보험을 등록하세요."
            />
          </Card>
        )
      )}
      <Table
        label={`${vehicle.plate_no} 보험 이력`}
        columns={columns}
        rows={rows}
        rowKey={(i) => i.id}
        empty={res.loading ? "불러오는 중…" : "보험 이력이 없습니다."}
      />
      {editing && (
        <InsuranceFormModal
          vehicle={vehicle}
          insurance={editing.id ? editing : null}
          previous={rows[0] ?? null}
          onClose={() => setEditing(null)}
          onSaved={(_, isNew) => {
            setEditing(null);
            toast({ tone: "success", message: isNew ? "보험을 등록했습니다." : "저장했습니다." });
            res.reload();
          }}
        />
      )}
    </section>
  );
}
