import { useState } from "react";
import { LuPlus, LuTrash2 } from "react-icons/lu";
import { Banner, BottomSheet, Button, Card, Dropdown, IconButton, Loading, Modal, SectionTitle, TextField, nfc, useIsPhone, useToast } from "../../design-system";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import { dayLabel } from "./CoachStudentsUtils";

/** 폰은 아래 시트, PC는 가운데 창 */
export function CstPanel({ title, onClose, confirm, onConfirm, busy, disabled, dirty, children }) {
  const isPhone = useIsPhone();
  if (isPhone) {
    return (
      <BottomSheet
        open
        onClose={onClose}
        title={title}
        dirty={dirty}
        height="full"
        data-platform="mobile"
        footer={
          confirm ? (
            <Button variant="primary" size="xl" fullWidth loading={busy} disabled={disabled} onClick={onConfirm}>
              {confirm}
            </Button>
          ) : null
        }
      >
        <div className="ds-stack">{children}</div>
      </BottomSheet>
    );
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      size="md"
      dirty={dirty}
      actions={confirm ? 2 : 1}
      onConfirm={confirm ? onConfirm : () => onClose("confirm")}
      confirmProps={confirm ? { children: confirm, loading: busy, disabled } : { children: "닫기", variant: "outline" }}
    >
      {children}
    </Modal>
  );
}

const str = (v) => (v == null ? "" : String(v));

/** 레슨 기록: 신장・체중 + 과목별 step・score・note (수업 시작 후) */
export default function CoachStudentsRecord({ esId, onClose, onSaved }) {
  const rec = useApiData(`/api/coach/students/records/${esId}`);
  if (rec.error) {
    return (
      <CstPanel title="레슨 기록" onClose={onClose}>
        <Banner tone="error" title={rec.error} />
      </CstPanel>
    );
  }
  if (!rec.data) {
    return (
      <CstPanel title="레슨 기록" onClose={onClose}>
        <Loading />
      </CstPanel>
    );
  }
  return <RecordForm data={rec.data} onClose={onClose} onSaved={onSaved} />;
}

function RecordForm({ data, onClose, onSaved }) {
  const toast = useToast();
  const subjects = data.subjects;
  const firstStep = (sid) => subjects.find((x) => x.id === sid)?.steps[0]?.id ?? null;
  const defaultStep = (sid) => data.progress[String(sid)] ?? firstStep(sid);
  const [height, setHeight] = useState(str(data.body?.height_cm));
  const [weight, setWeight] = useState(str(data.body?.weight_kg));
  const [entries, setEntries] = useState(() =>
    data.entries.map((e, i) => ({ key: i, subject_id: e.subject_id, step_id: e.step_id, score: str(e.score), note: e.note ?? "" })),
  );
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  const change = (key, patch) => {
    setDirty(true);
    setEntries((list) => list.map((e) => (e.key === key ? { ...e, ...patch } : e)));
  };
  const add = () => {
    setDirty(true);
    const used = new Set(entries.map((e) => e.subject_id));
    const next = subjects.find((x) => !used.has(x.id));
    setEntries((list) => [...list, { key: Date.now(), subject_id: next?.id ?? null, step_id: next ? defaultStep(next.id) : null, score: "", note: "" }]);
  };

  const submit = async () => {
    setBusy(true);
    setErrors({});
    try {
      await api(`/api/coach/students/records/${data.enrollment_session_id}`, {
        method: "PUT",
        body: {
          height_cm: height.trim() || null,
          weight_kg: weight.trim() || null,
          entries: entries.map((e) => ({ subject_id: e.subject_id, step_id: e.step_id, score: e.score.trim() || null, note: nfc(e.note.trim()) || null })),
        },
      });
      setDirty(false);
      onSaved();
    } catch (err) {
      if (err.fields) setErrors(err.fields);
      toast({ tone: "error", message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const last = data.last_body;
  const bodyHint = last ? `마지막 측정 ${last.measured_on}${last.height_cm ? ` · ${last.height_cm}cm` : ""}${last.weight_kg ? ` · ${last.weight_kg}kg` : ""}` : "측정 기록 없음";
  const subjectOptions = subjects.map((x) => ({ value: String(x.id), label: x.name }));

  return (
    <CstPanel
      title={`${data.name} 레슨 기록`}
      onClose={onClose}
      confirm="저장"
      onConfirm={submit}
      busy={busy}
      disabled={!data.can_edit}
      dirty={dirty}
    >
      <p className="cst-sub">{`${dayLabel(data.date)} ${data.start_time}~${data.end_time} · ${data.title}`}</p>
      {!data.can_edit && <Banner tone="info" title="수업이 시작된 뒤 작성할 수 있습니다." />}
      {data.body_stale && <Banner tone="warning" title="신장・체중 측정 필요" description={last ? `마지막 측정 ${last.measured_on}, 30일 지남(매달 1회 권장)` : "측정 기록 없음(매달 1회 권장)"} />}
      <div className="cst-pair">
        <TextField
          label="신장"
          inputMode="decimal"
          suffix="cm"
          value={height}
          onValueChange={(v) => {
            setHeight(v);
            setDirty(true);
          }}
          error={errors.height_cm}
          hint={bodyHint}
        />
        <TextField
          label="체중"
          inputMode="decimal"
          suffix="kg"
          value={weight}
          onValueChange={(v) => {
            setWeight(v);
            setDirty(true);
          }}
          error={errors.weight_kg}
        />
      </div>
      <div className="ds-stack ds-stack--item">
        <SectionTitle
          title="과목"
          meta={data.class_kind === "private" ? "개인 레슨은 과목을 자유롭게 선택" : "그날 수업 과목이 기본값"}
          actions={
            <Button size="sm" variant="secondary" icon={LuPlus} onClick={add} disabled={entries.length >= subjects.length}>
              과목 추가
            </Button>
          }
        />
        {entries.length === 0 && <p className="cst-sub">기록할 과목을 추가하세요.</p>}
        {entries.map((e, i) => {
          const steps = subjects.find((x) => x.id === e.subject_id)?.steps ?? [];
          const err = (k) => errors[`entries.${i}.${k}`];
          return (
            <Card
              key={e.key}
              title={`과목 ${i + 1}`}
              actions={<IconButton icon={LuTrash2} label="과목 삭제" onClick={() => {
                    setDirty(true);
                    setEntries((list) => list.filter((x) => x.key !== e.key));
                  }} />}
            >
              <div className="ds-stack">
                <div className="cst-pair">
                  <Dropdown
                    label="과목"
                    searchable
                    options={subjectOptions.filter((o) => o.value === String(e.subject_id) || !entries.some((x) => String(x.subject_id) === o.value))}
                    value={e.subject_id ? String(e.subject_id) : undefined}
                    onChange={(v) => change(e.key, { subject_id: Number(v), step_id: defaultStep(Number(v)) })}
                    error={err("subject_id")}
                  />
                  <Dropdown
                    label="step"
                    options={steps.map((s) => ({ value: String(s.id), label: s.name }))}
                    value={e.step_id ? String(e.step_id) : undefined}
                    onChange={(v) => change(e.key, { step_id: Number(v) })}
                    placeholder={steps.length ? "선택" : "step 없음"}
                    disabled={!steps.length}
                    error={err("step_id")}
                  />
                </div>
                <TextField label="score" inputMode="numeric" min={0} max={100} suffix="점" value={e.score} onValueChange={(v) => change(e.key, { score: v })} error={err("score")} />
                <TextField label="note" placeholder="예: 왼손 동작이 어색함" multiline limit={500} value={e.note} onValueChange={(v) => change(e.key, { note: v })} error={err("note")} />
              </div>
            </Card>
          );
        })}
      </div>
    </CstPanel>
  );
}
