import { useState } from "react";
import { Banner, Dropdown, Modal, TextField, nfc } from "../../design-system";
import { CLASS_TYPE_OPTIONS, GROUP_LEVELS, GROUP_LEVEL_OPTIONS, won } from "../../constants/classes";
import { ApiError, api } from "../../utils/api";

const NONE = "";
const str = (v) => (v == null ? "" : String(v));

function fromClass(c) {
  return {
    name: c?.name ?? "",
    class_type: c?.class_type ?? "hobby",
    level: c?.level ?? NONE,
    duration_min: str(c?.duration_min),
    age_min: str(c?.age_min),
    age_max: str(c?.age_max),
    capacity: str(c?.capacity),
    coach_id: str(c?.coach_id),
    price_plan_id: str(c?.price_plan_id),
    subject_ids: (c?.subjects ?? []).map((s) => String(s.id)),
    description: c?.description ?? "",
  };
}

/** 그룹 수업 등록・수정 (16). 등록할 때는 기본 구성(11개)을 불러와 코치・정원만 고를 수 있다. */
export default function GroupClassFormModal({ groupClass, options, onClose, onSaved, footerAction }) {
  const isNew = !groupClass;
  const [v, setV] = useState(() => fromClass(groupClass));
  const [template, setTemplate] = useState(NONE);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (k) => (x) => {
    setV((o) => ({ ...o, [k]: x }));
    setErrors((o) => ({ ...o, [k]: undefined }));
  };
  const team = v.class_type === "advanced";
  const coach = options.coaches.find((c) => String(c.id) === v.coach_id);
  const preview = [v.name.trim(), !team && v.level ? GROUP_LEVELS[v.level] : null, coach?.name].filter(Boolean).join(" ");

  const applyTemplate = (i) => {
    setTemplate(i ?? NONE);
    if (i == null || i === NONE) return;
    const t = options.templates[Number(i)];
    setV((o) => ({
      ...o,
      name: t.name,
      class_type: t.class_type,
      level: t.level ?? NONE,
      duration_min: String(t.duration_min),
      age_min: String(t.age_min),
      age_max: str(t.age_max),
      price_plan_id: str(t.price_plan_id),
    }));
    setErrors({});
  };
  const setType = (t) => {
    setV((o) => ({ ...o, class_type: t, level: t === "advanced" ? NONE : o.level, subject_ids: t === "advanced" ? o.subject_ids : o.subject_ids.filter((id) => !options.subjects.find((s) => String(s.id) === id)?.is_team_training) }));
  };
  const subjectOptions = options.subjects.filter((s) => team || !s.is_team_training).map((s) => ({ value: String(s.id), label: s.is_team_training ? `${s.name} (team)` : s.name }));
  // 수정할 때 비활성 과목도 보이게
  for (const s of groupClass?.subjects ?? []) if (!subjectOptions.some((o) => o.value === String(s.id))) subjectOptions.push({ value: String(s.id), label: `${s.name} (사용 안 함)` });
  const plans = options.plans.filter((p) => p.class_type === v.class_type || String(p.id) === v.price_plan_id);

  const save = async () => {
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        ...v,
        name: nfc(v.name.trim()),
        level: team ? null : v.level || null,
        coach_id: v.coach_id ? Number(v.coach_id) : null,
        price_plan_id: v.price_plan_id ? Number(v.price_plan_id) : null,
        subject_ids: v.subject_ids.map(Number),
        description: nfc(v.description.trim()),
      };
      const { data } = isNew ? await api("/api/class/groups", { method: "POST", body }) : await api(`/api/class/groups/${groupClass.id}`, { method: "PUT", body });
      onSaved(data, isNew);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={isNew ? "그룹 수업 등록" : "그룹 수업 수정"}
      description={preview ? `수업 이름: ${preview}` : "수업 이름은 {class name} {level} {코치}로 만들어집니다."}
      size="lg"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
      note={!isNew && footerAction}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        {!options.coaches.length && <Banner tone="warning" title="이 지점에 코치가 없습니다" description="설정 > 스태프에서 이 지점의 역할을 코치로 지정하세요." />}
        {isNew && (
          <Dropdown
            label="기본 구성 불러오기"
            hint="고르면 이름・level・수업 시간・나이・가격표가 채워집니다. 코치와 정원을 고르세요."
            placeholder="직접 입력"
            clearable
            options={options.templates.map((t, i) => ({ value: String(i), label: `${t.short_name} · ${t.class_type} · ${t.duration_min}분 · ${t.age_max == null ? `${t.age_min}세 이상` : `${t.age_min}-${t.age_max}세`}` }))}
            value={template}
            onChange={applyTemplate}
          />
        )}
        <div className="cls-form-row cls-form-row--3">
          <TextField label="class name" placeholder="예: 초등반" value={v.name} onValueChange={set("name")} error={errors.name} limit={50} required />
          <Dropdown label="class type" options={CLASS_TYPE_OPTIONS} value={v.class_type} onChange={setType} error={errors.class_type} />
          <Dropdown
            label="level"
            placeholder={team ? "없음(team)" : "없음"}
            clearable
            disabled={team}
            options={GROUP_LEVEL_OPTIONS}
            value={team ? NONE : v.level}
            onChange={(x) => set("level")(x ?? NONE)}
            error={errors.level}
            hint="초등반: 저학년・고학년 / 중・고등반・성인반: 초급・중급・상급"
          />
        </div>
        <div className="cls-form-row cls-form-row--3">
          <TextField label="수업 시간" inputMode="numeric" suffix="분" value={v.duration_min} onValueChange={set("duration_min")} error={errors.duration_min} required />
          <span className="cls-pair">
            <TextField label="최소 나이" inputMode="numeric" suffix="세" value={v.age_min} onValueChange={set("age_min")} error={errors.age_min} required />
            <TextField label="최대 나이" inputMode="numeric" suffix="세" placeholder="이상" value={v.age_max} onValueChange={set("age_max")} error={errors.age_max} />
          </span>
          <TextField label="정원" inputMode="numeric" suffix="명" hint="정원이 찬 날짜는 등록・보강・체험을 받지 않습니다." value={v.capacity} onValueChange={set("capacity")} error={errors.capacity} required />
        </div>
        <div className="cls-form-row">
          <Dropdown label="코치" placeholder="선택" options={options.coaches.map((c) => ({ value: String(c.id), label: c.name }))} value={v.coach_id} onChange={(x) => set("coach_id")(x ?? "")} error={errors.coach_id} required />
          <Dropdown
            label="가격표"
            placeholder="선택"
            options={plans.map((p) => ({ value: String(p.id), label: `${p.name} · 1세션 ${won(p.price)}` }))}
            value={v.price_plan_id}
            onChange={(x) => set("price_plan_id")(x ?? "")}
            error={errors.price_plan_id}
            hint="수업관리 > 가격의 그룹 가격표"
            required
          />
        </div>
        <Dropdown
          label="기본 과목"
          placeholder="선택 안 함"
          multiple
          display="chips"
          searchable
          options={subjectOptions}
          value={v.subject_ids}
          onChange={(x) => set("subject_ids")(x ?? [])}
          error={errors.subject_ids}
          hint="날짜별 수업의 기본 과목입니다. team 훈련 과목은 advanced(team) 수업에서만 고를 수 있습니다."
        />
        <TextField label="설명" multiline height={72} value={v.description} onValueChange={set("description")} error={errors.description} limit={500} />
        {!isNew && groupClass.active_slot_count > 0 && (
          <p className="cls-note">코치나 수업 시간을 바꾸면 오늘 이후 날짜별 수업에도 반영됩니다(다른 일정과 겹치면 저장되지 않습니다).</p>
        )}
      </div>
    </Modal>
  );
}
