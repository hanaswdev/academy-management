import { useState } from "react";
import { Banner, Dropdown, Modal, Switch, TextField, nfc } from "../../design-system";
import { WEEKDAY_OPTIONS } from "../../constants/facility";
import { ApiError, api } from "../../utils/api";
import { SchoolsField } from "./PromoFields";
import { num } from "./promo";

const text = (v) => (v == null ? "" : String(v));

/** 아파트 단지 등록・수정 (08_BROCHURES.md) */
export default function ComplexFormModal({ complex, onClose, onSaved, footerAction }) {
  const isNew = !complex;
  const [values, setValues] = useState({
    name: complex?.name ?? "",
    nearby_schools: complex?.nearby_schools ?? [],
    map_url: complex?.map_url ?? "",
    office_phone: complex?.office_phone ?? "",
    households: text(complex?.households),
    buildings: text(complex?.buildings),
    boards: text(complex?.boards),
    default_fee: text(complex?.default_fee),
    apply_weekday: text(complex?.apply_weekday),
    apply_note: complex?.apply_note ?? "",
    is_active: complex?.is_active ?? true,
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
    if (!values.name.trim()) next.name = "단지 이름을 입력하세요.";
    if (values.map_url.trim() && !/^https?:\/\//.test(values.map_url.trim())) next.map_url = "http:// 또는 https://로 시작하는 주소를 입력하세요.";
    setErrors(next);
    if (Object.keys(next).length) {
      setFormError("입력값을 확인하세요. 표시된 항목을 고쳐 주세요.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        ...values,
        name: nfc(values.name.trim()),
        map_url: values.map_url.trim(),
        households: num(values.households),
        buildings: num(values.buildings),
        boards: num(values.boards),
        default_fee: num(values.default_fee),
        apply_weekday: values.apply_weekday ? Number(values.apply_weekday) : null,
        apply_note: nfc(values.apply_note.trim()),
      };
      const { data } = isNew
        ? await api("/api/promotion/complexes", { method: "POST", body })
        : await api(`/api/promotion/complexes/${complex.id}`, { method: "PUT", body });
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
      title={isNew ? "단지 등록" : "단지 수정"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
      note={!isNew && complex.distribution_count === 0 && footerAction}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <TextField label="단지 이름" value={values.name} onValueChange={set("name")} error={errors.name} limit={100} required />
        <SchoolsField value={values.nearby_schools} onChange={set("nearby_schools")} error={errors.nearby_schools} />
        <div className="promo-form-row">
          <TextField label="지도" placeholder="https://" value={values.map_url} onValueChange={set("map_url")} error={errors.map_url} limit={500} />
          <TextField label="관리사무소 연락처" inputMode="tel" value={values.office_phone} onValueChange={set("office_phone")} error={errors.office_phone} />
        </div>
        <div className="promo-form-row promo-form-row--3">
          <TextField label="가구 수" inputMode="numeric" value={values.households} onValueChange={set("households")} error={errors.households} />
          <TextField label="동수" inputMode="numeric" value={values.buildings} onValueChange={set("buildings")} error={errors.buildings} />
          <TextField label="게시판 수" inputMode="numeric" value={values.boards} onValueChange={set("boards")} error={errors.boards} />
        </div>
        <div className="promo-form-row">
          <TextField
            label="게시 비용"
            hint="기본값. 배포할 때 실제 비용으로 바꿀 수 있습니다."
            inputMode="numeric"
            suffix="원"
            value={values.default_fee}
            onValueChange={set("default_fee")}
            error={errors.default_fee}
          />
          <Dropdown
            label="게시 신청 요일"
            placeholder="없음"
            clearable
            options={WEEKDAY_OPTIONS}
            value={values.apply_weekday}
            onChange={(v) => set("apply_weekday")(v ?? "")}
            error={errors.apply_weekday}
          />
        </div>
        <TextField label="게시 신청 안내" placeholder="예: 관리실에 신청 (39장 가져와서 직접 올리기)" value={values.apply_note} onValueChange={set("apply_note")} error={errors.apply_note} limit={255} />
        {!isNew && <Switch label="사용" description="끄면 배포 등록에서 고를 수 없습니다." checked={values.is_active} onChange={set("is_active")} />}
      </div>
    </Modal>
  );
}
