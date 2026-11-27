import { useState } from "react";
import { Banner, DatePicker, Dropdown, Modal, TextField, nfc } from "../../design-system";
import FileAttach from "../../components/FileAttach";
import { attachValue, resolveAttach } from "../../utils/files";
import { FREQUENCY_LABELS, digits, isInspection, km, toInt } from "../../constants/vehicle";
import { useApiData } from "../../hooks/useApiData";
import { ApiError, api } from "../../utils/api";

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** 정비 이력 등록・수정 (04_VEHICLE.md 정비 이력). 주행거리가 차량의 현재 주행거리보다 크면 차량도 갱신된다 */
export default function MaintenanceRecordFormModal({ record, vehicles, defaultVehicleId, onClose, onSaved }) {
  const isNew = !record;
  const items = useApiData("/api/vehicle/maintenance-items?include_inactive=true");
  const shops = useApiData("/api/vehicle/shops?include_inactive=true");
  const [values, setValues] = useState({
    vehicle_id: String(record?.vehicle_id ?? defaultVehicleId ?? vehicles[0]?.id ?? ""),
    maintained_on: record?.maintained_on ?? today(),
    item_ids: (record?.items ?? []).map((i) => String(i.id)),
    mileage: record?.mileage != null ? digits(record.mileage) : "",
    shop_id: record?.shop_id ? String(record.shop_id) : "",
    cost: record?.cost != null ? digits(record.cost) : "",
    note: record?.note ?? "",
  });
  const [file, setFile] = useState(() => attachValue(record?.file));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };

  const vehicle = vehicles.find((v) => String(v.id) === values.vehicle_id);
  const chosen = new Set(values.item_ids);
  // 비활성 항목은 이미 고른 것만 보인다. 정비소 정비를 먼저, 코치 점검은 아래 묶음
  const itemOptions = (items.data ?? [])
    .filter((i) => i.is_active || chosen.has(String(i.id)))
    .sort((a, b) => Number(isInspection(a.frequency)) - Number(isInspection(b.frequency)))
    .map((i) => ({
      value: String(i.id),
      label: i.name,
      description: [FREQUENCY_LABELS[i.frequency], i.interval_km && `${km(i.interval_km)}km`].filter(Boolean).join(" · "),
      group: isInspection(i.frequency) ? "점검" : "정비",
    }));
  const shopOptions = (shops.data ?? [])
    .filter((s) => s.is_active || String(s.id) === values.shop_id)
    .map((s) => ({ value: String(s.id), label: s.name }));

  const save = async () => {
    const next = {};
    if (!values.vehicle_id) next.vehicle_id = "차량을 선택하세요.";
    if (!values.maintained_on) next.maintained_on = "정비일을 선택하세요.";
    if (!values.item_ids.length) next.item_ids = "정비항목을 하나 이상 선택하세요.";
    setErrors(next);
    if (Object.keys(next).length) {
      setFormError("입력값을 확인하세요. 표시된 항목을 고쳐 주세요.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        vehicle_id: Number(values.vehicle_id),
        maintained_on: values.maintained_on,
        item_ids: values.item_ids.map(Number),
        mileage: toInt(values.mileage),
        shop_id: values.shop_id ? Number(values.shop_id) : null,
        cost: toInt(values.cost),
        note: nfc(values.note.trim()),
        file_id: await resolveAttach("vehicle_receipt", file),
      };
      const { data } = isNew
        ? await api("/api/vehicle/maintenance-records", { method: "POST", body })
        : await api(`/api/vehicle/maintenance-records/${record.id}`, { method: "PUT", body });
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
      title={isNew ? "정비 이력 등록" : "정비 이력 수정"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <div className="vehicle-form-row">
          <Dropdown
            label="차량"
            options={vehicles.map((v) => ({ value: String(v.id), label: `${v.plate_no} ${v.model}` }))}
            value={values.vehicle_id}
            onChange={set("vehicle_id")}
            error={errors.vehicle_id}
            required
          />
          <DatePicker
            label="정비일"
            value={values.maintained_on}
            max={today()}
            onChange={set("maintained_on")}
            error={errors.maintained_on}
            required
          />
        </div>
        <Dropdown
          label="정비항목"
          multiple
          display="chips"
          searchable
          placeholder="선택"
          options={itemOptions}
          value={values.item_ids}
          onChange={set("item_ids")}
          error={errors.item_ids}
          required
        />
        <div className="vehicle-form-row">
          <TextField
            label="주행거리"
            inputMode="numeric"
            suffix="km"
            hint={vehicle ? `현재 ${km(vehicle.current_mileage)}km` : undefined}
            value={values.mileage}
            onValueChange={(v) => set("mileage")(digits(v))}
            error={errors.mileage}
          />
          <Dropdown
            label="정비업체"
            placeholder={shopOptions.length ? "선택" : "등록된 정비업체 없음"}
            clearable
            options={shopOptions}
            value={values.shop_id}
            onChange={(v) => set("shop_id")(v ?? "")}
            error={errors.shop_id}
          />
        </div>
        <TextField
          label="비용"
          inputMode="numeric"
          suffix="원"
          value={values.cost}
          onValueChange={(v) => set("cost")(digits(v))}
          error={errors.cost}
        />
        <TextField label="메모" multiline value={values.note} onValueChange={set("note")} error={errors.note} limit={1000} />
        <FileAttach label="영수증" value={file} onChange={setFile} error={errors.file_id ?? errors.file} />
      </div>
    </Modal>
  );
}
