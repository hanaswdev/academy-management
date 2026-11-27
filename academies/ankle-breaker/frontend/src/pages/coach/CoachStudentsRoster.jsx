import { useState } from "react";
import { LuChevronLeft, LuNotebookPen, LuPhone, LuStickyNote, LuTrendingUp } from "react-icons/lu";
import { Banner, Button, Card, DescriptionList, EmptyState, List, ListItem, Loading, Modal, Tabs, Tag, TextField, nfc, useToast } from "../../design-system";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import CoachStudentsProgress from "./CoachStudentsProgress";
import CoachStudentsRecord from "./CoachStudentsRecord";
import { ATTENDANCE_ITEMS, ATTENDANCE_LABELS, ATTENDANCE_TONES, dayLabel, sessionTitle, subjectsText } from "./CoachStudentsUtils";

/** 출석부: 그 수업의 수강생 출석 체크 · 메모 · 레슨 기록 · 진도 */
export default function CoachStudentsRoster({ sessionId, onBack, onChanged }) {
  const toast = useToast();
  const roster = useApiData(`/api/coach/students/sessions/${sessionId}`);
  const [reason, setReason] = useState(null);
  const [dialog, setDialog] = useState(null);
  const R = roster.data;

  const send = async (items, why = reason) => {
    try {
      const { data } = await api(`/api/coach/students/sessions/${sessionId}/attendance`, {
        method: "PUT",
        body: { items, ...(why ? { reason: why } : {}) },
      });
      roster.reload();
      onChanged();
      if (data.newly_absent?.length) askAbsentNotice(data.newly_absent);
      return true;
    } catch (err) {
      if (err.fields?.reason) setDialog({ type: "reason", items });
      else toast({ tone: "error", message: err.message });
      return false;
    }
  };
  /** 지난 수업은 사유를 받은 뒤 보낸다(매니저 이상) */
  const save = (items) => (R.need_reason && !reason ? setDialog({ type: "reason", items }) : send(items));

  const askAbsentNotice = async (rows) => {
    const ok = await Modal.confirm({
      title: "결석 알림을 보낼까요?",
      description: `${rows.map((r) => r.name).join(", ")} 보호자에게 결석 알림 메시지를 보냅니다.`,
      confirmProps: { children: "보내기" },
      cancelProps: { children: "보내지 않음" },
    });
    if (!ok) return;
    try {
      const { data } = await api(`/api/coach/students/sessions/${sessionId}/absent-notice`, {
        method: "POST",
        body: { enrollment_session_ids: rows.map((r) => r.enrollment_session_id) },
      });
      if (data.error) toast({ tone: "warning", message: `결석 알림을 보내지 못했습니다. ${data.error}` });
      else toast({ tone: "success", message: `결석 알림 ${data.sent}건을 보냈습니다.` });
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  const back = (
    <div>
      <Button variant="ghost" icon={LuChevronLeft} onClick={onBack}>
        수업 목록
      </Button>
    </div>
  );
  if (roster.error) {
    return (
      <div className="ds-stack ds-stack--card">
        {back}
        <EmptyState kind="error" title="출석부를 불러오지 못했습니다" description={roster.error} action={{ label: "다시 시도", onClick: roster.reload }} />
      </div>
    );
  }
  if (!R) return <Loading />;

  const s = R.session;
  const active = R.students.filter((x) => x.checkable);
  const moved = R.students.filter((x) => !x.checkable);
  const unchecked = active.filter((x) => !x.attendance);
  const checked = active.length - unchecked.length;
  const markAll = () => save(unchecked.map((x) => ({ enrollment_session_id: x.enrollment_session_id, attendance: "present" })));

  return (
    <div className="ds-stack ds-stack--section">
      <div className="ds-stack ds-stack--card">
        {back}
        <Card title={sessionTitle(s)} description={`${dayLabel(s.date)} ${s.start_time}~${s.end_time}${s.court_name ? ` · ${s.court_name}` : ""}`}>
          <DescriptionList
            columns={2}
            items={[
              { label: "인원", value: s.capacity ? `${s.enrolled}/${s.capacity}명` : `${s.enrolled}명` },
              { label: "출석 체크", value: `${checked}/${active.length}` },
              { label: "과목", value: subjectsText(s.subjects) ?? (s.class_kind === "private" ? "자유 선택" : "-") },
              { label: "코치", value: s.coach_name },
            ]}
          />
        </Card>
        {s.status === "cancelled" && <Banner tone="warning" title="휴강" description={s.cancel_reason} />}
        {!R.can_check && R.lock_message && s.status !== "cancelled" && <Banner tone="info" title={R.lock_message} />}
        {R.need_reason && (
          <Banner tone="warning" title="지난 수업의 출석 수정" description={reason ? `사유: ${reason}` : "바꾸면 수정 사유를 함께 기록합니다."} />
        )}
      </div>

      <List
        variant="cards"
        title={`수강생 ${active.length}`}
        actions={
          R.can_check && unchecked.length > 0 ? (
            <Button variant="secondary" onClick={markAll}>
              전체 출석
            </Button>
          ) : undefined
        }
        empty={<EmptyState kind="empty" size="sm" title="수강생이 없습니다" />}
      >
        {active.map((x) => (
          <ListItem
            key={x.enrollment_session_id}
            title={
              <>
                {x.name} {x.age != null && <small>{x.age}세</small>}
              </>
            }
            subtitle={[`${x.seq}/${x.session_count}회차`, x.move_note, x.note && `메모: ${x.note}`].filter(Boolean).join(" · ")}
            trailing={
              x.call_phone ? (
                <Button variant="ghost" icon={LuPhone} iconPosition="only" href={`tel:${x.call_phone}`} aria-label={`${x.name} ${x.guardian_name ? "보호자" : ""} 전화`} />
              ) : undefined
            }
          >
            <div className="ds-stack ds-stack--item">
              {(x.badges.length > 0 || x.waiting_payment) && (
                <div className="ds-row ds-row--text ds-row--wrap">
                  {x.badges.map((b) => (
                    <Tag key={b} size="sm" tone={b === "체험" ? "teal" : "purple"}>
                      {b}
                    </Tag>
                  ))}
                  {x.waiting_payment && (
                    <Tag size="sm" tone="amber">
                      입금대기
                    </Tag>
                  )}
                </div>
              )}
              {R.can_check ? (
                <Tabs
                  variant="segment"
                  size="md"
                  fullWidth
                  label={`${x.name} 출석`}
                  items={ATTENDANCE_ITEMS}
                  value={x.attendance ?? "none"}
                  onChange={(v) => save([{ enrollment_session_id: x.enrollment_session_id, attendance: v === "none" ? null : v }])}
                />
              ) : (
                <div className="ds-row">
                  <Tag tone={ATTENDANCE_TONES[x.attendance] ?? "gray"}>{ATTENDANCE_LABELS[x.attendance] ?? "미체크"}</Tag>
                </div>
              )}
              {x.reason && <span className="cst-sub">수정 사유: {x.reason}</span>}
              <div className="ds-row ds-row--wrap">
                {R.can_check && (
                  <Button variant="ghost" icon={LuStickyNote} onClick={() => setDialog({ type: "note", row: x })}>
                    메모
                  </Button>
                )}
                <Button variant="ghost" icon={LuNotebookPen} onClick={() => setDialog({ type: "record", row: x })}>
                  {x.record_count ? `레슨 기록 ${x.record_count}` : "레슨 기록"}
                </Button>
                <Button variant="ghost" icon={LuTrendingUp} onClick={() => setDialog({ type: "progress", row: x })}>
                  진도
                </Button>
              </div>
            </div>
          </ListItem>
        ))}
      </List>

      {moved.length > 0 && (
        <div className="cst-moved">
          <List variant="cards" title="보강・이월로 빠진 학생" note="옮겨 간 날짜의 출석으로 계산합니다.">
            {moved.map((x) => (
              <ListItem
                key={x.enrollment_session_id}
                title={
                  <>
                    {x.name} {x.age != null && <small>{x.age}세</small>}
                  </>
                }
                subtitle={[`${x.seq}/${x.session_count}회차`, x.move_note].filter(Boolean).join(" · ")}
                trailing={<Tag size="sm">{x.moved_label}</Tag>}
              />
            ))}
          </List>
        </div>
      )}

      {dialog?.type === "reason" && (
        <ReasonModal
          onClose={() => setDialog(null)}
          onConfirm={async (why) => {
            setReason(why);
            if (await send(dialog.items, why)) setDialog(null);
          }}
        />
      )}
      {dialog?.type === "note" && (
        <NoteModal
          row={dialog.row}
          onClose={() => setDialog(null)}
          onConfirm={async (note) => {
            setDialog(null);
            await save([{ enrollment_session_id: dialog.row.enrollment_session_id, attendance: dialog.row.attendance, note }]);
          }}
        />
      )}
      {dialog?.type === "record" && (
        <CoachStudentsRecord
          esId={dialog.row.enrollment_session_id}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            roster.reload();
            toast({ tone: "success", message: "레슨 기록을 저장했습니다." });
          }}
        />
      )}
      {dialog?.type === "progress" && <CoachStudentsProgress memberId={dialog.row.member_id} name={dialog.row.name} onClose={() => setDialog(null)} />}
    </div>
  );
}

function ReasonModal({ onClose, onConfirm }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState(null);
  return (
    <Modal
      open
      onClose={onClose}
      title="수정 사유"
      description="수업 날이 지난 출석을 바꿉니다. 사유를 기록합니다."
      actions={2}
      onConfirm={() => (value.trim() ? onConfirm(nfc(value.trim())) : setError("수정 사유를 입력하세요."))}
      confirmProps={{ children: "저장" }}
    >
      <TextField label="사유" value={value} onValueChange={setValue} error={error} limit={255} autoFocus />
    </Modal>
  );
}

function NoteModal({ row, onClose, onConfirm }) {
  const [value, setValue] = useState(row.note ?? "");
  return (
    <Modal open onClose={onClose} title={`${row.name} 메모`} actions={2} onConfirm={() => onConfirm(nfc(value.trim()))} confirmProps={{ children: "저장" }}>
      <TextField label="메모" placeholder="예: 10분 지각" value={value} onValueChange={setValue} limit={200} multiline autoFocus />
    </Modal>
  );
}
