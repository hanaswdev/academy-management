import { useState } from "react";
import { Banner, Dropdown, Modal, Switch, TextField, nfc } from "../../design-system";
import { FREQUENCY_OPTIONS, digits, toInt } from "../../constants/vehicle";
import { ApiError, api } from "../../utils/api";

/** 정비항목 등록・수정 (04_VEHICLE.md 정비 체크리스트) */
export default function MaintenanceItemFormModal({ item, onClose, onSaved }) {
  const isNew = !item;
  const [values, setValues] = useState({
    name: item?.name ?? "",
    frequency: item?.frequency ?? "yearly",
    interval_km: item?.interval_km ? digits(item.interval_km) : "",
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
    if (!values.name.trim()) {
      setErrors({ name: "정비항목을 입력하세요." });
      setFormError("입력값을 확인하세요. 표시된 항목을 고쳐 주세요.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        name: nfc(values.name.trim()),
        frequency: values.frequency,
        interval_km: toInt(values.interval_km),
        note: nfc(values.note.trim()),
        is_active: values.is_active,
      };
      const { data } = isNew
        ? await api("/api/vehicle/maintenance-items", { method: "POST", body })
        : await api(`/api/vehicle/maintenance-items/${item.id}`, { method: "PUT", body });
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
      title={isNew ? "정비항목 등록" : "정비항목 수정"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <TextField label="정비항목" value={values.name} onValueChange={set("name")} error={errors.name} limit={100} required />
        <div className="vehicle-form-row">
          <Dropdown
            label="빈도"
            hint="매일・매주・매월은 코치가 셔틀 화면에서 하는 점검입니다."
            options={FREQUENCY_OPTIONS}
            value={values.frequency}
            onChange={set("frequency")}
            error={errors.frequency}
            required
          />
          <TextField
            label="운행거리"
            inputMode="numeric"
            suffix="km"
            hint="비우면 거리 기준 없음"
            value={values.interval_km}
            onValueChange={(v) => set("interval_km")(digits(v))}
            error={errors.interval_km}
          />
        </div>
        <TextField label="비고" multiline value={values.note} onValueChange={set("note")} error={errors.note} limit={500} />
        {!isNew && <Switch label="활성화" checked={values.is_active} onChange={set("is_active")} />}
      </div>
    </Modal>
  );
}
