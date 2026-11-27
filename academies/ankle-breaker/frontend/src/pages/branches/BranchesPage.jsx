import { useEffect, useState } from "react";
import { LuLock, LuPlus } from "react-icons/lu";
import { Banner, Button, Modal, Status, Switch, Table, Tag, formatTel, useToast } from "../../design-system";
import { api } from "../../utils/api";
import { formatDate, fullAddress } from "../../utils/format";
import BranchFormModal from "./BranchFormModal";
import "./BranchesPage.css";

/** 설정 > 지점 관리 (docs/specs/01_BRANCH.md) */
export default function BranchesPage() {
  const toast = useToast();
  const [includeInactive, setIncludeInactive] = useState(false);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [editing, setEditing] = useState(null); // null | {} (등록) | branch (수정)

  const [reloadKey, setReloadKey] = useState(0);
  const load = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    let alive = true;
    api(`/api/branches${includeInactive ? "?include_inactive=true" : ""}`)
      .then(({ data }) => {
        if (!alive) return;
        setRows(data);
        setLoadError(null);
      })
      .catch((err) => alive && setLoadError(err.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [includeInactive, reloadKey]);

  const changeStatus = async (branch, status) => {
    if (status === "inactive") {
      let impact;
      try {
        ({ data: impact } = await api(`/api/branches/${branch.id}/deactivation-impact`));
      } catch (err) {
        toast({ tone: "error", message: err.message });
        return;
      }
      const warn = [
        impact.active_enrollments > 0 && `진행 중인 수강 등록 ${impact.active_enrollments}건`,
        impact.future_reservations > 0 && `예정된 렌탈 예약 ${impact.future_reservations}건`,
      ].filter(Boolean);
      const ok = await Modal.confirm({
        title: `${branch.name}을(를) 비활성화할까요?`,
        description: [
          warn.length ? `${warn.join(", ")}이 있습니다.` : null,
          "지점 선택 목록에서 빠지고, 이 지점에만 소속된 스태프는 접근할 지점이 없어집니다. 지점 데이터는 그대로 남습니다.",
        ]
          .filter(Boolean)
          .join("\n"),
        confirmTone: "error",
        confirmProps: { children: "비활성화" },
      });
      if (!ok) return;
    }
    try {
      await api(`/api/branches/${branch.id}/status`, { method: "PATCH", body: { status } });
      toast({ tone: "success", message: status === "active" ? "지점을 활성화했습니다." : "지점을 비활성화했습니다." });
      load();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  const columns = [
    {
      key: "name",
      label: "이름",
      render: (b) => (
        <span className={dim(b, "branch-name")}>
          {b.name}
          {b.is_head && (
            <Tag size="sm" tone="secondary">
              본점
            </Tag>
          )}
        </span>
      ),
    },
    { key: "address", label: "주소", wrap: true, render: (b) => <span className={dim(b)}>{fullAddress(b.address, b.address_detail)}</span> },
    { key: "phone", label: "대표번호", render: (b) => <span className={dim(b)}>{tel(b.phone)}</span> },
    { key: "manager", label: "관리자", render: (b) => <span className={dim(b)}>{b.manager || "-"}</span> },
    { key: "manager_email", label: "관리자 이메일", render: (b) => <span className={dim(b)}>{b.manager_email || "-"}</span> },
    { key: "manager_phone", label: "관리자 전화번호", render: (b) => <span className={dim(b)}>{tel(b.manager_phone)}</span> },
    {
      key: "status",
      label: "활성화",
      render: (b) =>
        b.status === "active" ? <Status tone="success">활성</Status> : <Status tone="gray">비활성</Status>,
    },
    { key: "created_at", label: "등록일", render: (b) => <span className={dim(b)}>{formatDate(b.created_at)}</span> },
    {
      key: "actions",
      label: "",
      align: "right",
      render: (b) =>
        b.is_head ? (
          <span className="branch-locked">
            <LuLock aria-hidden="true" /> 학원 관리 시스템에서 수정
          </span>
        ) : (
          <span className="branch-actions">
            <Button size="sm" variant="ghost" onClick={() => setEditing(b)}>
              수정
            </Button>
            {b.status === "active" ? (
              <Button size="sm" variant="danger" onClick={() => changeStatus(b, "inactive")}>
                비활성화
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={() => changeStatus(b, "active")}>
                활성화
              </Button>
            )}
          </span>
        ),
    },
  ];

  return (
    <div className="ds-stack ds-stack--card">
      <div className="branch-toolbar">
        <Switch label="비활성 포함" checked={includeInactive} onChange={setIncludeInactive} />
        <Button variant="primary" icon={LuPlus} onClick={() => setEditing({})}>
          지점 등록
        </Button>
      </div>
      {loadError && (
        <Banner tone="error" title={loadError} action={{ label: "다시 시도", onClick: load }} />
      )}
      <Table
        label="지점 목록"
        columns={columns}
        rows={rows}
        rowKey={(b) => b.id ?? "head"}
        empty={loading ? "불러오는 중…" : "등록된 지점이 없습니다."}
      />
      {editing && (
        <BranchFormModal
          branch={editing.id ? editing : null}
          onClose={() => setEditing(null)}
          onSaved={(saved, isNew) => {
            setEditing(null);
            toast({ tone: "success", message: isNew ? `${saved.name}을(를) 등록했습니다.` : "저장했습니다." });
            load();
          }}
        />
      )}
    </div>
  );
}

const tel = (v) => (v ? formatTel(v) : "-");
const dim = (b, base) => [base, b.status === "inactive" && "is-dim"].filter(Boolean).join(" ") || undefined;
