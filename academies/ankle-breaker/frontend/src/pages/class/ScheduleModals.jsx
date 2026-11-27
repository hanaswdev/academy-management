import { useState } from "react";
import { LuRotateCcw, LuTrash2, LuX } from "react-icons/lu";
import {
  Banner,
  Button,
  Checkbox,
  DatePicker,
  DescriptionList,
  Dropdown,
  IconButton,
  Modal,
  SectionTitle,
  Status,
  Table,
  Tabs,
  Tag,
  TextField,
  TimePicker,
  formatTel,
  nfc,
  useToast,
} from "../../design-system";
import { CANCEL_REASONS, CLASS_TYPES, CLASS_TYPE_TONES, WEEKDAY_NAMES, today } from "../../constants/classes";
import { useApiData } from "../../hooks/useApiData";
import { ApiError, api } from "../../utils/api";
import { addDays } from "../schedule/dates";

const WEEKDAY_OPTIONS = WEEKDAY_NAMES.map((n, i) => ({ value: String(i + 1), label: `${n}요일` }));

function useSubmit() {
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const run = async (fn) => {
    setSaving(true);
    setFormError(null);
    try {
      await fn();
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setFormError(err.fields ? Object.values(err.fields)[0] : err.message);
    } finally {
      setSaving(false);
    }
  };
  return { errors, setErrors, formError, saving, run };
}

/**
 * 수업 배치(17): 그룹 수업 → 요일 → 시작 시간 → 코트 → 시작일 → (종료일). 매주 반복.
 * change가 있으면 "배치 변경": change.slot을 from_date 전날로 끝내고 새 요일・시간・코트로 다시 만든다.
 */
export function SlotFormModal({ preset, change, classes, courts, onClose, onSaved }) {
  const isChange = Boolean(change);
  const [v, setV] = useState({
    group_class_id: change ? String(change.session.group_class_id) : preset?.group_class_id ?? "",
    weekday: String(change?.slot.weekday ?? preset?.weekday ?? 1),
    start_time: change?.session.start_time ?? preset?.start_time ?? "16:00",
    court_id: change ? String(change.session.court_id ?? "") : preset?.court_id ?? "",
    start_date: preset?.start_date && preset.start_date >= today() ? preset.start_date : today(),
    end_date: "",
    from_date: change ? (change.session.date >= today() ? change.session.date : today()) : "",
  });
  const s = useSubmit();
  const set = (k) => (x) => {
    setV((o) => ({ ...o, [k]: x ?? "" }));
    s.setErrors((o) => ({ ...o, [k]: undefined }));
  };
  const gc = classes.find((c) => String(c.id) === v.group_class_id);
  const save = () =>
    s.run(async () => {
      const body = { weekday: Number(v.weekday), start_time: v.start_time, court_id: v.court_id ? Number(v.court_id) : null };
      const { data } = isChange
        ? await api(`/api/class/slots/${change.slot.id}/change`, { method: "POST", body: { ...body, from_date: v.from_date } })
        : await api("/api/class/slots", { method: "POST", body: { ...body, group_class_id: v.group_class_id ? Number(v.group_class_id) : null, start_date: v.start_date, end_date: v.end_date || null } });
      onSaved(data);
    });
  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={isChange ? "배치 변경 (시간・요일・코트)" : "수업 배치"}
      description={isChange ? `${change.session.title} · 변경 시작일 전날까지는 지금 배치 그대로 수업합니다.` : "매주 같은 요일・시간에 반복합니다. 공휴일에도 수업이 생기며, 쉬는 날은 날짜별로 휴강 처리합니다."}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isChange ? "변경" : "배치", loading: s.saving }}
    >
      <div className="ds-stack">
        {s.formError && <Banner tone="error" title={s.formError} />}
        {!isChange && (
          <Dropdown
            label="그룹 수업"
            placeholder="선택"
            searchable
            options={classes.map((c) => ({ value: String(c.id), label: `${c.title} · ${c.duration_min}분` }))}
            value={v.group_class_id}
            onChange={set("group_class_id")}
            error={s.errors.group_class_id}
            hint={!classes.length ? "수업관리 > 그룹 수업에서 수업을 먼저 등록하세요." : gc ? `${CLASS_TYPES[gc.class_type]} · ${gc.age_text} · 정원 ${gc.capacity}명` : undefined}
            required
          />
        )}
        <div className="cls-form-row cls-form-row--3">
          <Dropdown label="요일" options={WEEKDAY_OPTIONS} value={v.weekday} onChange={set("weekday")} error={s.errors.weekday} />
          <TimePicker label="시작 시간" minuteStep={10} value={v.start_time} onChange={set("start_time")} error={s.errors.start_time} required />
          <Dropdown label="코트" placeholder="선택" options={courts.map((c) => ({ value: String(c.id), label: `${c.parent_id ? "└ " : ""}${c.name}` }))} value={v.court_id} onChange={set("court_id")} error={s.errors.court_id} required />
        </div>
        {isChange ? (
          <DatePicker label="변경 시작일" hint="이 날짜부터 새 요일・시간・코트로 수업합니다." min={today()} value={v.from_date} onChange={set("from_date")} error={s.errors.from_date} required />
        ) : (
          <div className="cls-form-row">
            <DatePicker label="시작일" min={today()} value={v.start_date} onChange={set("start_date")} error={s.errors.start_date} required />
            <span className="cls-add">
              <DatePicker label="종료일" placeholder="계속" hint="비우면 계속 반복합니다." min={v.start_date || today()} value={v.end_date} onChange={set("end_date")} error={s.errors.end_date} />
              {v.end_date && <IconButton icon={LuX} size="sm" label="종료일 지우기" className="cls-field-clear" onClick={() => set("end_date")("")} />}
            </span>
          </div>
        )}
        <p className="cls-note">같은 코치의 같은 시간, 같은 코트(상위・하위 코트 포함), 대관 예약과 겹치면 배치할 수 없습니다.</p>
      </div>
    </Modal>
  );
}

function CancelModal({ session, onClose, onDone }) {
  const preview = useApiData(`/api/class/sessions/${session.id}/cancel-preview`);
  const [reason, setReason] = useState(CANCEL_REASONS[2]);
  const [detail, setDetail] = useState("");
  const [send, setSend] = useState(false);
  const s = useSubmit();
  const n = preview.data?.recipients ?? 0;
  const save = () =>
    s.run(async () => {
      const text = nfc([reason, detail.trim()].filter(Boolean).join(" · "));
      const { data } = await api(`/api/class/sessions/${session.id}/cancel`, { method: "POST", body: { reason: text, send_message: send } });
      onDone(data);
    });
  return (
    <Modal open onClose={(why) => why !== "confirm" && onClose()} title="휴강 처리" description={`${session.date}(${session.weekday_name}) ${session.start_time} ${session.title}`} size="sm" actions={2} onConfirm={save} confirmTone="error" confirmProps={{ children: "휴강", loading: s.saving }}>
      <div className="ds-stack">
        {s.formError && <Banner tone="error" title={s.formError} />}
        <Dropdown label="사유" options={CANCEL_REASONS.map((r) => ({ value: r, label: r }))} value={reason} onChange={(x) => setReason(x ?? CANCEL_REASONS[4])} />
        <TextField label="자세한 사유" value={detail} onValueChange={setDetail} limit={200} />
        <Checkbox label={`휴강 안내 메시지 보내기 (수강생 ${n}명)`} description="알림톡 '휴강 안내'(CLASS_CANCELLED)" checked={send} onChange={setSend} disabled={!n} />
        <p className="cls-note">학원 사정으로 휴강한 회차는 수강생의 수강 기간이 자동으로 연장됩니다(수강 등록 기능에서 처리).</p>
      </div>
    </Modal>
  );
}

function EndSlotModal({ session, onClose, onDone }) {
  const [end, setEnd] = useState(session.date >= today() ? addDays(session.date, -1) : today());
  const s = useSubmit();
  const save = () =>
    s.run(async () => {
      const { data } = await api(`/api/class/slots/${session.slot.id}/end`, { method: "PUT", body: { end_date: end } });
      onDone(data);
    });
  return (
    <Modal open onClose={(why) => why !== "confirm" && onClose()} title="배치 종료" description={`${session.title} · 매주 ${WEEKDAY_NAMES[session.slot.weekday - 1]} ${session.start_time}`} size="sm" actions={2} onConfirm={save} confirmTone="error" confirmProps={{ children: "종료", loading: s.saving }}>
      <div className="ds-stack">
        {s.formError && <Banner tone="error" title={s.formError} />}
        <DatePicker label="마지막 수업일" hint="이 날짜까지 수업하고 반복을 끝냅니다. 뒤의 날짜별 수업은 지워집니다. 시작일 전이면 배치가 지워집니다." value={end} onChange={(x) => setEnd(x ?? "")} required />
      </div>
    </Modal>
  );
}

/** 과목 구성 편집: 과목 + (선택) step */
function SubjectsEditor({ session, onSaved }) {
  const toast = useToast();
  const subjects = useApiData("/api/class/subjects?active=1");
  const [items, setItems] = useState(null); // 편집 중일 때만 배열
  const [steps, setSteps] = useState({}); // subject_id → steps
  const all = (subjects.data ?? []).filter((x) => session.class_type === "advanced" || !x.is_team_training);
  const loadSteps = async (sid) => {
    if (steps[sid]) return;
    try {
      const { data } = await api(`/api/class/subjects/${sid}`);
      setSteps((o) => ({ ...o, [sid]: data.steps.filter((x) => x.is_active) }));
    } catch {
      /* step 없이도 고를 수 있다 */
    }
  };
  const start = () => {
    const list = session.subjects.map((x) => ({ subject_id: x.subject_id, step_id: x.step_id }));
    list.forEach((x) => loadSteps(x.subject_id));
    setItems(list);
  };
  const save = async (reset = false) => {
    try {
      const { data } = await api(`/api/class/sessions/${session.id}/subjects`, { method: "PUT", body: reset ? { reset: true } : { items } });
      setItems(null);
      onSaved(data);
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  if (!items) {
    return (
      <div className="ds-stack ds-stack--item">
        <SectionTitle
          title="과목 구성"
          meta={session.subjects_set ? "이 날짜에 맞게 고침" : "그룹 수업의 기본 과목"}
          actions={
            !session.past && (
              <span className="cls-toolbar">
                {session.subjects_set && (
                  <Button size="sm" variant="ghost" icon={LuRotateCcw} onClick={() => save(true)}>
                    기본 과목으로
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={start}>
                  과목 고르기
                </Button>
              </span>
            )
          }
        />
        {session.subjects.length ? (
          <span className="cls-tags">
            {session.subjects.map((x) => (
              <Tag key={x.subject_id} size="sm">
                {x.name}
                {x.step_name ? ` · ${x.step_name}` : ""}
              </Tag>
            ))}
          </span>
        ) : (
          <p className="cls-hint">고른 과목이 없습니다.</p>
        )}
      </div>
    );
  }
  const unused = all.filter((x) => !items.some((it) => it.subject_id === x.id));
  return (
    <div className="ds-stack ds-stack--item">
      <SectionTitle title="과목 구성" meta="이 날짜에만 적용" />
      {items.map((it, i) => {
        const subj = (subjects.data ?? []).find((x) => x.id === it.subject_id);
        return (
          <div key={it.subject_id} className="cls-add">
            <span className="cls-strong cls-subject-pick">{subj?.name ?? "과목"}</span>
            <Dropdown
              size="sm"
              aria-label={`${subj?.name} step`}
              placeholder="step 선택 안 함"
              clearable
              options={(steps[it.subject_id] ?? []).map((st) => ({ value: String(st.id), label: st.display_name }))}
              value={it.step_id ? String(it.step_id) : ""}
              onChange={(x) => setItems(items.map((o, j) => (j === i ? { ...o, step_id: x ? Number(x) : null } : o)))}
            />
            <IconButton icon={LuX} size="sm" label={`${subj?.name} 빼기`} onClick={() => setItems(items.filter((_, j) => j !== i))} />
          </div>
        );
      })}
      <Dropdown
        size="sm"
        aria-label="과목 추가"
        placeholder="과목 추가"
        searchable
        options={unused.map((x) => ({ value: String(x.id), label: x.name }))}
        value=""
        onChange={(x) => {
          if (!x) return;
          loadSteps(Number(x));
          setItems([...items, { subject_id: Number(x), step_id: null }]);
        }}
      />
      <span className="cls-toolbar">
        <Button size="sm" variant="secondary" onClick={() => save(false)}>
          저장
        </Button>
        <Button size="sm" variant="outline" onClick={() => setItems(null)}>
          취소
        </Button>
      </span>
    </div>
  );
}

/** 날짜별 수업 상세(팝업): 수업 정보, 과목 구성, 수강생・출석 체크, 휴강・배치 종료・배치 삭제 */
export function SessionModal({ sessionId, onClose, onChanged, onChangeSlot }) {
  const toast = useToast();
  const detail = useApiData(`/api/class/sessions/${sessionId}`);
  const [sub, setSub] = useState(null); // cancel | end
  const s = detail.data;
  const changed = (msg) => {
    if (msg) toast({ tone: "success", message: msg });
    detail.reload();
    onChanged();
  };
  const restore = async () => {
    try {
      await api(`/api/class/sessions/${sessionId}/restore`, { method: "POST" });
      changed("휴강을 되돌렸습니다.");
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const removeSlot = async () => {
    const ok = await Modal.confirm({ title: "이 배치를 삭제할까요?", description: "이 배치의 날짜별 수업이 모두 지워집니다. 수강생이 있었던 배치는 삭제할 수 없습니다(배치 종료를 쓰세요).", confirmTone: "error", confirmProps: { children: "삭제" } });
    if (!ok) return;
    try {
      await api(`/api/class/slots/${s.slot.id}`, { method: "DELETE" });
      onChanged();
      onClose();
      toast({ tone: "success", message: "배치를 삭제했습니다." });
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const canCheck = s && s.status !== "cancelled" && s.date <= today();
  const mark = async (row, attendance) => {
    try {
      await api(`/api/class/sessions/${sessionId}/attendance`, { method: "PUT", body: { items: [{ enrollment_session_id: row.enrollment_session_id, attendance }] } });
      detail.reload();
      onChanged();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const markAll = async () => {
    const items = s.students.filter((r) => r.status === "active" && !r.attendance).map((r) => ({ enrollment_session_id: r.enrollment_session_id, attendance: "present" }));
    if (!items.length) return;
    try {
      await api(`/api/class/sessions/${sessionId}/attendance`, { method: "PUT", body: { items } });
      changed(`${items.length}명을 출석으로 체크했습니다.`);
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const STATE = { cancelled_out: "휴강(연장)", extend_pending: "휴강(연장 대기)" };
  const studentColumns = [
    { key: "name", label: "이름", render: (r) => `${r.name}${r.age != null ? ` (${r.age})` : ""}` },
    { key: "phone", label: "연락처", render: (r) => (r.phone ? formatTel(r.phone) : "-") },
    { key: "enrolled_on", label: "등록일" },
    { key: "sessions", label: "등록 세션 수", align: "right", render: (r) => r.session_count },
    { key: "seq", label: "회차", align: "right" },
    {
      key: "attendance",
      label: "출석",
      render: (r) =>
        r.status !== "active" ? (
          "-"
        ) : canCheck ? (
          <Tabs
            variant="segment"
            size="sm"
            label={`${r.name} 출석`}
            items={[
              { value: "present", label: "출석" },
              { value: "late", label: "지각" },
              { value: "absent", label: "결석" },
              { value: "none", label: "미체크" },
            ]}
            value={r.attendance ?? "none"}
            onChange={(v) => mark(r, v === "none" ? null : v)}
          />
        ) : (
          "수업 날 체크"
        ),
    },
    {
      key: "state",
      label: "상태",
      render: (r) => (
        <span className="cls-tags">
          {r.kind_label && <Tag size="sm" tone="purple">{r.kind_label}</Tag>}
          {STATE[r.status] && <Tag size="sm" tone="amber">{STATE[r.status]}</Tag>}
          {r.waiting_payment && <Tag size="sm" tone="amber">입금대기</Tag>}
        </span>
      ),
    },
    { key: "note", label: "특이사항", render: (r) => r.note ?? "" },
  ];
  return (
    <>
      <Modal open onClose={onClose} title={s ? s.title : "수업"} description={s ? `${s.date}(${s.weekday_name}) ${s.start_time}~${s.end_time}` : undefined} size="lg" actions={1} confirmProps={{ children: "닫기" }}>
        {detail.error && <Banner tone="error" title={detail.error} />}
        {s && (
          <div className="ds-stack ds-stack--section">
            {s.status === "cancelled" && <Banner tone="warning" title="휴강" description={s.cancel_reason} />}
            <DescriptionList
              columns={2}
              items={[
                { label: "날짜", value: `${s.date} (${s.weekday_name})` },
                { label: "시간", value: `${s.start_time}~${s.end_time} · ${s.duration_min}분` },
                { label: "수업", value: s.short_name },
                { label: "종류", value: <Tag size="sm" tone={CLASS_TYPE_TONES[s.class_type] ?? "gray"}>{CLASS_TYPES[s.class_type] ?? "private"}</Tag> },
                { label: "level", value: s.level_name ?? "-" },
                { label: "나이", value: s.age_text ?? "-" },
                { label: "코치", value: s.coach_name },
                { label: "코트", value: s.court_name ?? "-" },
                { label: "인원", value: s.capacity ? `${s.enrolled} / ${s.capacity}명` : `${s.enrolled}명` },
                { label: "배치", value: s.slot ? `매주 ${WEEKDAY_NAMES[s.slot.weekday - 1]} · ${s.slot.start_date}부터${s.slot.end_date ? ` ${s.slot.end_date}까지` : ""}` : "개인 수업(수강 등록에서 관리)" },
              ]}
            />
            {s.class_kind === "group" && <SubjectsEditor session={s} onSaved={() => changed()} />}
            <div className="ds-stack ds-stack--item">
              <SectionTitle
                title="수강생"
                meta="수강 등록・보강・이월은 회원관리 > 멤버・등록에서 합니다. 출석은 여기서 체크합니다."
                actions={canCheck && s.students.some((r) => r.status === "active" && !r.attendance) ? <Button size="sm" variant="secondary" onClick={markAll}>모두 출석</Button> : undefined}
              />
              <Table label="수강생" columns={studentColumns} rows={s.students} rowKey={(r) => r.enrollment_session_id} empty="등록된 수강생이 없습니다." />
            </div>
            {s.class_kind === "group" && (
              <div className="cls-toolbar">
                {s.status === "cancelled" ? (
                  <Button variant="outline" icon={LuRotateCcw} onClick={restore} disabled={s.past}>
                    휴강 되돌리기
                  </Button>
                ) : (
                  <Button variant="danger" onClick={() => setSub("cancel")} disabled={s.past}>
                    휴강 처리
                  </Button>
                )}
                <Button variant="outline" onClick={() => onChangeSlot(s)}>
                  배치 변경
                </Button>
                <Button variant="outline" onClick={() => setSub("end")}>
                  배치 종료
                </Button>
                <Button variant="ghost" icon={LuTrash2} onClick={removeSlot}>
                  배치 삭제
                </Button>
                {s.status !== "cancelled" && <Status tone={s.past ? "gray" : "info"}>{s.past ? "지난 수업" : "수업 예정"}</Status>}
              </div>
            )}
          </div>
        )}
      </Modal>
      {sub === "cancel" && s && (
        <CancelModal
          session={s}
          onClose={() => setSub(null)}
          onDone={(data) => {
            setSub(null);
            changed(data.sent ? `휴강 처리하고 안내 ${data.sent}건을 보냈습니다.` : "휴강 처리했습니다.");
          }}
        />
      )}
      {sub === "end" && s && (
        <EndSlotModal
          session={s}
          onClose={() => setSub(null)}
          onDone={(data) => {
            setSub(null);
            onChanged();
            if (data.deleted) onClose();
            else detail.reload();
            toast({ tone: "success", message: data.deleted ? "배치를 지웠습니다." : `배치를 ${data.end_date}까지로 끝냈습니다.` });
          }}
        />
      )}
    </>
  );
}

/** 시간표 표시 시간 범위(지점 설정) */
export function ViewRangeModal({ settings, onClose, onSaved }) {
  const [v, setV] = useState(settings);
  const s = useSubmit();
  const save = () =>
    s.run(async () => {
      const { data } = await api("/api/class/schedule/settings", { method: "PUT", body: v });
      onSaved(data);
    });
  return (
    <Modal open onClose={(why) => why !== "confirm" && onClose()} title="표시 시간" size="sm" actions={2} onConfirm={save} confirmProps={{ children: "저장", loading: s.saving }}>
      <div className="ds-stack">
        {s.formError && <Banner tone="error" title={s.formError} />}
        <div className="cls-form-row">
          <TimePicker label="시작" minuteStep={30} value={v.view_start} onChange={(x) => setV((o) => ({ ...o, view_start: x ?? "09:00" }))} error={s.errors.view_start} />
          <TimePicker label="끝" minuteStep={30} value={v.view_end} onChange={(x) => setV((o) => ({ ...o, view_end: x ?? "23:00" }))} error={s.errors.view_end} />
        </div>
        <p className="cls-hint">이 지점 시간표의 세로축 범위입니다.</p>
      </div>
    </Modal>
  );
}

