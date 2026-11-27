import { useState } from "react";
import { LuTrash2 } from "react-icons/lu";
import { useNavigate } from "react-router-dom";
import { DescriptionList, IconButton, Modal, RadioGroup, Tag } from "../../design-system";
import { SCOPE_OPTIONS, itemTone, kindMeta } from "../../constants/schedule";
import { dayLabel } from "./dates";

function whenText(it) {
  const time = (t) => (it.all_day ? "" : ` ${t}`);
  if (it.start_date === it.end_date) {
    return `${dayLabel(it.start_date, true)} ${it.all_day ? "하루 종일" : `${it.start_time}–${it.end_time}`}`;
  }
  return `${dayLabel(it.start_date)}${time(it.start_time)} ~ ${dayLabel(it.end_date)}${time(it.end_time)}`;
}

/**
 * 일정 요약 (29_SCHEDULE.md). 등록 일정은 수정・삭제, 원천 일정은 "자세히"로 원천 화면으로 간다.
 */
export function EventDetailModal({ item, kindLabel, onClose, onEdit, onDelete }) {
  const navigate = useNavigate();
  const editable = item.editable;
  const confirm = editable ? "수정" : item.link ? "자세히" : "닫기";
  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={item.title}
      size="sm"
      actions={editable || item.link ? 2 : 1}
      onConfirm={() => (editable ? onEdit(item) : item.link ? navigate(item.link) : onClose())}
      confirmProps={{ children: confirm }}
      cancelProps={{ children: "닫기" }}
      trail={editable && <IconButton icon={LuTrash2} size="sm" label="삭제" onClick={() => onDelete(item)} />}
    >
      <div className="ds-stack ds-stack--item">
        <span className="sch-tags">
          <Tag size="sm" tone={itemTone(item)} icon={kindMeta(item.kind).icon}>
            {kindLabel}
          </Tag>
          {item.tentative && <Tag size="sm">임시</Tag>}
        </span>
        <DescriptionList items={[{ label: "일시", value: whenText(item) }, ...item.details]} />
      </div>
    </Modal>
  );
}

/** 반복 일정을 고치거나 지울 범위 */
export function ScopeModal({ mode, onClose, onConfirm }) {
  const [scope, setScope] = useState("this");
  const del = mode === "delete";
  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={del ? "반복 일정 삭제" : "반복 일정 수정"}
      size="sm"
      actions={2}
      onConfirm={() => onConfirm(scope)}
      confirmTone={del ? "error" : "primary"}
      confirmProps={{ children: del ? "삭제" : "다음" }}
    >
      <RadioGroup label={del ? "삭제할 범위" : "수정할 범위"} options={SCOPE_OPTIONS} value={scope} onChange={setScope} />
    </Modal>
  );
}
