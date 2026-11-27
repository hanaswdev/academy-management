import { useState } from "react";
import { Banner, Dropdown, Modal, Switch, TextField, nfc } from "../../design-system";
import { DAY_OPTIONS, DUE_TIMING_OPTIONS, FREQUENCY_OPTIONS, ITEM_TYPE_OPTIONS, WEEKDAY_OPTIONS } from "../../constants/facility";
import { ApiError, api } from "../../utils/api";

/** 점검 항목 등록・수정 (06_FACILITY_CHECKLIST.md). 장소를 바꾸면 그 장소의 맨 뒤로 간다. */
export default function CheckItemFormModal({ item, defaultLocationId, locations, onClose, onSaved }) {
  const isNew = !item;
  const [values, setValues] = useState({
    location_id: String(item?.location_id ?? defaultLocationId ?? locations[0]?.id ?? ""),
    item_type: item?.item_type ?? "cleaning",
    title: item?.title ?? "",
    frequency: item?.frequency ?? "daily",
    base_weekday: item?.base_weekday ? String(item.base_weekday) : "",
    base_day: item?.base_day ? String(item.base_day) : "",
    due_timing: item?.due_timing ?? "none",
    photo_required: item?.photo_required ?? false,
    note: item?.note ?? "",
    is_active: item?.is_active ?? true,
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };

  const save = async () => {
    const next = {};
    if (!values.location_id) next.location_id = "장소를 선택하세요.";
    if (!values.title.trim()) next.title = "제목을 입력하세요.";
    setErrors(next);
    if (Object.keys(next).length) {
      setFormError("입력값을 확인하세요. 표시된 항목을 고쳐 주세요.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        location_id: Number(values.location_id),
        item_type: values.item_type,
        title: nfc(values.title.trim()),
        frequency: values.frequency,
        base_weekday: values.frequency === "weekly" && values.base_weekday ? Number(values.base_weekday) : null,
        base_day: values.frequency === "monthly" && values.base_day ? Number(values.base_day) : null,
        due_timing: values.due_timing,
        photo_required: values.photo_required,
        note: nfc(values.note.trim()),
        is_active: values.is_active,
      };
      const { data } = isNew
        ? await api("/api/facility/items", { method: "POST", body })
        : await api(`/api/facility/items/${item.id}`, { method: "PUT", body });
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
      title={isNew ? "점검 항목 등록" : "점검 항목 수정"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <div className="facility-form-row">
          <Dropdown
            label="장소"
            options={locations.map((l) => ({ value: String(l.id), label: l.is_active ? l.name : `${l.name} (비활성)` }))}
            value={values.location_id}
            onChange={set("location_id")}
            error={errors.location_id}
            required
          />
          <Dropdown label="항목" options={ITEM_TYPE_OPTIONS} value={values.item_type} onChange={set("item_type")} error={errors.item_type} required />
        </div>
        <TextField label="제목" value={values.title} onValueChange={set("title")} error={errors.title} limit={100} required />
        <div className="facility-form-row">
          <Dropdown label="빈도" options={FREQUENCY_OPTIONS} value={values.frequency} onChange={set("frequency")} error={errors.frequency} required />
          {values.frequency === "weekly" && (
            <Dropdown
              label="기준 요일"
              hint="비우면 그 주 안 아무 때나"
              placeholder="없음"
              clearable
              options={WEEKDAY_OPTIONS}
              value={values.base_weekday}
              onChange={(v) => set("base_weekday")(v ?? "")}
              error={errors.base_weekday}
            />
          )}
          {values.frequency === "monthly" && (
            <Dropdown
              label="기준 일"
              hint="비우면 그 달 안 아무 때나"
              placeholder="없음"
              clearable
              options={DAY_OPTIONS}
              value={values.base_day}
              onChange={(v) => set("base_day")(v ?? "")}
              error={errors.base_day}
            />
          )}
        </div>
        <Dropdown label="마감 시점" options={DUE_TIMING_OPTIONS} value={values.due_timing} onChange={set("due_timing")} error={errors.due_timing} />
        <Switch
          label="사진 필수"
          description="체크할 때 사진을 꼭 올려야 합니다."
          checked={values.photo_required}
          onChange={set("photo_required")}
        />
        <TextField label="메모" multiline placeholder="작업 방법 안내" value={values.note} onValueChange={set("note")} error={errors.note} limit={500} />
        {!isNew && <Switch label="활성화" checked={values.is_active} onChange={set("is_active")} />}
      </div>
    </Modal>
  );
}
