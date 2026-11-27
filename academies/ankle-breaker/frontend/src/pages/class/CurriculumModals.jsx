import { useEffect, useState } from "react";
import { LuImage } from "react-icons/lu";
import { Banner, Checkbox, Modal, Switch, TextField, nfc } from "../../design-system";
import FileAttach from "../../components/FileAttach";
import { LEVEL_OPTIONS } from "../../constants/classes";
import { ApiError, api, authenticatedFetch } from "../../utils/api";
import { attachValue, resolveAttach } from "../../utils/files";

const IMAGE_ACCEPT = ".jpg,.jpeg,.png,.webp";

/** 과목 대표사진: 권한 확인 API로 받아 보여준다(정적 경로가 없다). */
export function SubjectImage({ fileId, name }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!fileId) return undefined;
    let alive = true;
    let objectUrl = null;
    authenticatedFetch(`/api/files/${fileId}`)
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!alive || !blob) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [fileId]);
  return <div className="cls-image">{fileId && url ? <img src={url} alt={`${name} 대표사진`} /> : <LuImage size={28} aria-hidden="true" />}</div>;
}

function useForm(initial) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };
  const submit = async (check, run) => {
    const next = check(values);
    setErrors(next);
    if (Object.keys(next).length) {
      setFormError("입력값을 확인하세요. 표시된 항목을 고쳐 주세요.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await run(values);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };
  return { values, errors, formError, saving, set, submit };
}

/** 과목 등록・수정 (13) */
export function SubjectFormModal({ subject, onClose, onSaved, footerAction }) {
  const isNew = !subject;
  const f = useForm({
    name: subject?.name ?? "",
    description: subject?.description ?? "",
    levels: subject?.levels ?? [],
    is_team_training: subject?.is_team_training ?? false,
    is_active: subject?.is_active ?? true,
    image: attachValue(subject?.image),
  });
  const { values: v, errors, set } = f;
  const toggleLevel = (code, on) => set("levels")(on ? [...v.levels, code] : v.levels.filter((x) => x !== code));
  const setTeam = (on) => {
    set("is_team_training")(on);
    if (on) set("levels")(["advanced"]);
  };

  const save = () =>
    f.submit(
      (x) => {
        const e = {};
        if (!x.name.trim()) e.name = "과목 이름을 입력하세요.";
        if (!x.levels.length) e.levels = "난이도를 하나 이상 선택하세요.";
        return e;
      },
      async (x) => {
        const image_file_id = await resolveAttach("curriculum_image", x.image);
        const body = { name: nfc(x.name.trim()), description: nfc(x.description.trim()), levels: x.levels, is_team_training: x.is_team_training, is_active: x.is_active, image_file_id };
        const { data } = isNew ? await api("/api/class/subjects", { method: "POST", body }) : await api(`/api/class/subjects/${subject.id}`, { method: "PUT", body });
        onSaved(data, isNew);
      },
    );

  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={isNew ? "과목 등록" : "과목 수정"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: f.saving }}
      note={!isNew && footerAction}
    >
      <div className="ds-stack">
        {f.formError && <Banner tone="error" title={f.formError} />}
        <TextField label="과목 이름" value={v.name} onValueChange={set("name")} error={errors.name} limit={50} required />
        <div className="ds-field">
          <span className="ds-field__label">난이도</span>
          <span className="cls-toolbar">
            {LEVEL_OPTIONS.map((o) => (
              <Checkbox key={o.value} label={o.label} checked={v.levels.includes(o.value)} disabled={v.is_team_training && o.value !== "advanced"} onChange={(on) => toggleLevel(o.value, on)} />
            ))}
          </span>
          {errors.levels && <span className="cls-error">{errors.levels}</span>}
        </div>
        <Switch label="team 훈련" description="advanced(team) 수업에서만 고를 수 있는 과목입니다. 켜면 난이도는 상급만 남습니다." checked={v.is_team_training} onChange={setTeam} />
        {errors.is_team_training && <span className="cls-error">{errors.is_team_training}</span>}
        <TextField label="설명" multiline height={96} value={v.description} onValueChange={set("description")} error={errors.description} limit={500} />
        <FileAttach label="대표사진" accept={IMAGE_ACCEPT} hint="jpg · png · webp, 10MB 이하. 과목 카드에 표시합니다." value={v.image} onChange={set("image")} error={errors.image_file_id} />
        {!isNew && <Switch label="사용" description="끄면 그룹 수업・수업시간표・레슨 기록에서 고를 수 없습니다." checked={v.is_active} onChange={set("is_active")} />}
      </div>
    </Modal>
  );
}

/** step 추가・수정 (13): 체크리스트(시작 조건)와 커리큘럼(수업 내용), 줄마다 한 항목 */
export function StepFormModal({ subject, step, nextSeq, onClose, onSaved, footerAction }) {
  const isNew = !step;
  const f = useForm({
    name: step?.name ?? "",
    prerequisite: step?.prerequisite ?? "",
    content: step?.content ?? "",
    is_active: step?.is_active ?? true,
  });
  const { values: v, errors, set } = f;
  const seq = step?.seq ?? nextSeq;
  const save = () =>
    f.submit(
      (x) => (x.content.trim() ? {} : { content: "커리큘럼을 입력하세요." }),
      async (x) => {
        const body = { name: nfc(x.name.trim()), prerequisite: nfc(x.prerequisite), content: nfc(x.content), is_active: x.is_active };
        const { data } = isNew
          ? await api(`/api/class/subjects/${subject.id}/steps`, { method: "POST", body })
          : await api(`/api/class/subjects/${subject.id}/steps/${step.id}`, { method: "PUT", body });
        onSaved(data, isNew);
      },
    );
  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={`${subject.name} · ${isNew ? "step 추가" : "step 수정"}`}
      size="lg"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "추가" : "저장", loading: f.saving }}
      note={!isNew && footerAction}
    >
      <div className="ds-stack">
        {f.formError && <Banner tone="error" title={f.formError} />}
        <TextField label="step 이름" placeholder={`Step${seq}`} hint={`비워 두면 Step${seq}(순서를 바꾸면 따라 바뀝니다)`} value={v.name} onValueChange={set("name")} error={errors.name} limit={50} />
        <TextField label="체크리스트" hint="이 step을 시작하기 위한 조건. 줄마다 한 항목입니다." multiline height={96} value={v.prerequisite} onValueChange={set("prerequisite")} error={errors.prerequisite} limit={2000} />
        <TextField label="커리큘럼" hint="수업 내용. 줄마다 한 항목입니다." multiline height={192} value={v.content} onValueChange={set("content")} error={errors.content} limit={5000} required />
        {!isNew && <Switch label="사용" description="끄면 레슨 기록에서 고를 수 없습니다." checked={v.is_active} onChange={set("is_active")} />}
      </div>
    </Modal>
  );
}
