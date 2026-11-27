import { useState } from "react";
import { LuPlus, LuSearch, LuTrash2 } from "react-icons/lu";
import { Banner, Button, Dropdown, Modal, SectionTitle, Status, Table, Tabs, Tag, TextField, nfc, useToast } from "../../design-system";
import { CLASS_TYPES, CLASS_TYPE_TONES } from "../../constants/classes";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import GroupClassFormModal from "./GroupClassFormModal";
import "./ClassPage.css";

const ALL = "";

/** 수업관리 > 그룹 수업 (docs/specs/16_CLASS_GROUP.md). 현재 지점 */
export default function GroupClassesPage() {
  const toast = useToast();
  const classes = useApiData("/api/class/groups");
  const options = useApiData("/api/class/group-options");
  const [type, setType] = useState(ALL);
  const [coach, setCoach] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [q, setQ] = useState("");
  const [modal, setModal] = useState(null); // {row?}
  const list = classes.data ?? [];
  const query = nfc(q.trim()).toLowerCase();
  const rows = list.filter(
    (c) =>
      (!type || c.class_type === type) &&
      (!coach || String(c.coach_id) === coach) &&
      (!status || (status === "active" ? c.is_active : !c.is_active)) &&
      (!query || c.title.toLowerCase().includes(query)),
  );
  const count = (t) => list.filter((c) => !t || c.class_type === t).length;
  const close = () => setModal(null);
  const reload = () => {
    classes.reload();
    options.reload();
  };

  const toggleActive = async (c) => {
    try {
      await api(`/api/class/groups/${c.id}/active`, { method: "PUT", body: { is_active: !c.is_active } });
      close();
      toast({ tone: "success", message: c.is_active ? "비활성화했습니다." : "다시 사용합니다." });
      reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const remove = async (c) => {
    const ok = await Modal.confirm({ title: `${c.title} 수업을 삭제할까요?`, description: "시간표에 배치된 수업은 삭제할 수 없습니다.", confirmTone: "error", confirmProps: { children: "삭제" } });
    if (!ok) return;
    try {
      await api(`/api/class/groups/${c.id}`, { method: "DELETE" });
      close();
      toast({ tone: "success", message: "삭제했습니다." });
      reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  const columns = [
    {
      key: "title",
      label: "수업 이름",
      render: (c) => (
        <span className="cls-two">
          <span className="cls-strong">{c.title}</span>
          <span className="cls-hint">{c.short_name}</span>
        </span>
      ),
    },
    { key: "class_type", label: "종류", render: (c) => <Tag size="sm" tone={CLASS_TYPE_TONES[c.class_type]}>{CLASS_TYPES[c.class_type]}</Tag> },
    { key: "level", label: "level", render: (c) => c.level_name ?? "-" },
    { key: "duration_min", label: "시간", align: "right", render: (c) => `${c.duration_min}분` },
    { key: "age", label: "나이", align: "right", render: (c) => c.age_text },
    { key: "capacity", label: "정원", align: "right", render: (c) => `${c.capacity}명` },
    { key: "plan_name", label: "가격표" },
    { key: "subjects", label: "기본 과목", wrap: true, render: (c) => (c.subjects.length ? c.subjects.map((s) => s.name).join(", ") : <span className="cls-muted">-</span>) },
    {
      key: "status",
      label: "상태",
      render: (c) => (
        <span className="cls-two">
          {c.is_active ? <Status tone="success">사용</Status> : <Status tone="gray">비활성</Status>}
          {c.active_slot_count > 0 && <span className="cls-hint">배치 {c.active_slot_count}개</span>}
        </span>
      ),
    },
  ];

  return (
    <div className="ds-stack ds-stack--card">
      {(classes.error || options.error) && <Banner tone="error" title={classes.error || options.error} action={{ label: "다시 시도", onClick: reload }} />}
      <SectionTitle
        title="그룹 수업"
        meta={`${list.length}개`}
        actions={
          <Button variant="primary" icon={LuPlus} onClick={() => setModal({})} disabled={!options.data}>
            그룹 수업 등록
          </Button>
        }
      />
      <div className="cls-toolbar">
        <Tabs
          variant="segment"
          label="수업 종류"
          items={[
            { value: ALL, label: `전체 ${count(ALL)}` },
            { value: "hobby", label: `hobby ${count("hobby")}` },
            { value: "advanced", label: `advanced ${count("advanced")}` },
          ]}
          value={type}
          onChange={setType}
        />
        <Dropdown aria-label="코치" options={[{ value: ALL, label: "코치 전체" }, ...(options.data?.coaches ?? []).map((c) => ({ value: String(c.id), label: c.name }))]} value={coach} onChange={(x) => setCoach(x ?? ALL)} />
        <Dropdown
          aria-label="상태"
          options={[
            { value: ALL, label: "상태 전체" },
            { value: "active", label: "사용" },
            { value: "inactive", label: "비활성" },
          ]}
          value={status}
          onChange={(x) => setStatus(x ?? ALL)}
        />
        <TextField size="md" icon={LuSearch} aria-label="수업 이름 검색" placeholder="수업 이름 검색" value={q} onValueChange={setQ} clearable />
      </div>
      <Table label="그룹 수업" columns={columns} rows={rows} rowKey={(c) => c.id} onRowClick={(c) => setModal({ row: c })} empty={classes.loading ? "불러오는 중…" : list.length ? "조건에 맞는 수업이 없습니다." : "등록된 그룹 수업이 없습니다. 그룹 수업 등록을 누르세요."} />
      <p className="cls-note">수업 이름은 {"{class name} {level} {코치}"}로 자동으로 만들어집니다. 시간표에 배치된 수업은 수업시간표에서 배치를 먼저 종료해야 비활성화할 수 있습니다.</p>

      {modal && options.data && (
        <GroupClassFormModal
          groupClass={modal.row}
          options={options.data}
          onClose={close}
          footerAction={
            modal.row && (
              <span className="cls-toolbar">
                <Button variant="ghost" size="sm" onClick={() => toggleActive(modal.row)}>
                  {modal.row.is_active ? "비활성화" : "다시 사용"}
                </Button>
                {modal.row.slot_count === 0 && (
                  <Button variant="ghost" size="sm" icon={LuTrash2} onClick={() => remove(modal.row)}>
                    삭제
                  </Button>
                )}
              </span>
            )
          }
          onSaved={() => {
            close();
            toast({ tone: "success", message: "저장했습니다." });
            reload();
          }}
        />
      )}
    </div>
  );
}
