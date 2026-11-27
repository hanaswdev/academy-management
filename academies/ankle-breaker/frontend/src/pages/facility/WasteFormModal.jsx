import { useState } from "react";
import { Banner, Dropdown, Modal, Switch, TextField, formatTel, nfc } from "../../design-system";
import { WASTE_TYPE_OPTIONS, WEEKDAY_OPTIONS } from "../../constants/facility";
import { ApiError, api } from "../../utils/api";

/** 쓰레기 배출 일정 등록・수정 (06_FACILITY_CHECKLIST.md) */
export default function WasteFormModal({ schedule, onClose, onSaved }) {
  const isNew = !schedule;
  const [values, setValues] = useState({
    weekday: String(schedule?.weekday ?? 1),
    waste_type: schedule?.waste_type ?? "general",
    vendor_name: schedule?.vendor_name ?? "",
    vendor_phone: schedule?.vendor_phone ? formatTel(schedule.vendor_phone) : "",
    note: schedule?.note ?? "",
    is_active: schedule?.is_active ?? true,
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };

  const save = async () => {
    if (values.vendor_phone && !/^[0-9-]+$/.test(values.vendor_phone)) {
      setErrors({ vendor_phone: "숫자와 하이픈(-)만 입력하세요." });
      setFormError("입력값을 확인하세요. 표시된 항목을 고쳐 주세요.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        weekday: Number(values.weekday),
        waste_type: values.waste_type,
        vendor_name: nfc(values.vendor_name.trim()),
        vendor_phone: values.vendor_phone.trim(),
        note: nfc(values.note.trim()),
        is_active: values.is_active,
      };
      const { data } = isNew
        ? await api("/api/facility/waste-schedules", { method: "POST", body })
        : await api(`/api/facility/waste-schedules/${schedule.id}`, { method: "PUT", body });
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
      title={isNew ? "배출 일정 등록" : "배출 일정 수정"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <div className="facility-form-row">
          <Dropdown label="요일" options={WEEKDAY_OPTIONS} value={values.weekday} onChange={set("weekday")} error={errors.weekday} required />
          <Dropdown label="배출 품목" options={WASTE_TYPE_OPTIONS} value={values.waste_type} onChange={set("waste_type")} error={errors.waste_type} required />
        </div>
        <div className="facility-form-row">
          <TextField label="수거 업체" value={values.vendor_name} onValueChange={set("vendor_name")} error={errors.vendor_name} limit={100} />
          <TextField label="업체 연락처" inputMode="tel" value={values.vendor_phone} onValueChange={set("vendor_phone")} error={errors.vendor_phone} />
        </div>
        <TextField label="메모" placeholder="예: 오후 9시 이후 배출" value={values.note} onValueChange={set("note")} error={errors.note} limit={255} />
        {!isNew && <Switch label="활성화" checked={values.is_active} onChange={set("is_active")} />}
      </div>
    </Modal>
  );
}
