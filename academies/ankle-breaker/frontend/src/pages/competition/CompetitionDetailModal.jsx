import { useState } from "react";
import { LuPencil, LuTrash2 } from "react-icons/lu";
import { Banner, Button, Loading, Modal, Status, Tabs, useToast } from "../../design-system";
import { STATES, STATE_TONES, TYPES } from "../../constants/competition";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import { ChecklistTab, InfoTab, PlayersTab, TimelineTab } from "./CompetitionTabs";
import CompetitionFormModal from "./CompetitionFormModal";

const TABS = [
  { value: "info", label: "기본 정보" },
  { value: "timeline", label: "일정・기록지" },
  { value: "players", label: "로스터・참가비" },
  { value: "checklist", label: "체크리스트" },
];

/** 대회・시합 상세 (12): 기본 정보 / 일정・기록지 / 로스터・참가비 / 체크리스트 */
export default function CompetitionDetailModal({ id, options, onClose, onChanged }) {
  const toast = useToast();
  const comp = useApiData(`/api/competition/competitions/${id}`);
  const [tab, setTab] = useState("info");
  const [editing, setEditing] = useState(false);
  const c = comp.data;
  const changed = () => {
    comp.reload();
    onChanged();
  };
  const remove = async () => {
    const ok = await Modal.confirm({ title: `${c.name}을(를) 삭제할까요?`, description: "일정・기록지・참가 선수가 모두 지워집니다. 실제로 열린 대회라면 취소로 바꾸세요.", confirmTone: "error", confirmProps: { children: "삭제" } });
    if (!ok) return;
    try {
      await api(`/api/competition/competitions/${id}`, { method: "DELETE" });
      setEditing(false);
      onChanged();
      onClose();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title={c ? `${TYPES[c.type]} · ${c.name}` : "대회・시합"}
        size="xl"
        actions={1}
        confirmProps={{ children: "닫기" }}
        trail={
          c && (
            <span className="comp-toolbar">
              <Status tone={STATE_TONES[c.state]}>{STATES[c.state]}</Status>
              <Button size="sm" variant="outline" icon={LuPencil} onClick={() => setEditing(true)}>
                기본 정보 수정
              </Button>
            </span>
          )
        }
      >
        {comp.error && <Banner tone="error" title={comp.error} />}
        {!c ? (
          <Loading loading type="spinner" />
        ) : (
          <div className="ds-stack ds-stack--card">
            <Tabs variant="underline" label="대회 상세" items={TABS} value={tab} onChange={setTab} />
            {tab === "info" && <InfoTab c={c} />}
            {tab === "timeline" && <TimelineTab c={c} />}
            {tab === "players" && <PlayersTab c={c} onChanged={changed} />}
            {tab === "checklist" && <ChecklistTab c={c} />}
          </div>
        )}
      </Modal>
      {editing && c && (
        <CompetitionFormModal
          competition={c}
          options={options}
          onClose={() => setEditing(false)}
          footerAction={
            <Button variant="ghost" size="sm" icon={LuTrash2} onClick={remove}>
              삭제
            </Button>
          }
          onSaved={() => {
            setEditing(false);
            toast({ tone: "success", message: "저장했습니다." });
            changed();
          }}
        />
      )}
    </>
  );
}
