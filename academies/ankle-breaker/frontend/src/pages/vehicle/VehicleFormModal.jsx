import { useState } from "react";
import { Banner, Dropdown, Modal, Switch, TextField, nfc } from "../../design-system";
import FileAttach from "../../components/FileAttach";
import { attachValue, resolveAttach } from "../../utils/files";
import { FUEL_OPTIONS, USAGE_OPTIONS, digits, toInt } from "../../constants/vehicle";
import { ApiError, api } from "../../utils/api";

const fromVehicle = (v) => ({
  plate_no: v?.plate_no ?? "",
  model: v?.model ?? "",
  vin: v?.vin ?? "",
  model_year: v?.model_year ? String(v.model_year) : "",
  fuel_type: v?.fuel_type ?? "",
  seats: v?.seats ? String(v.seats) : "",
  usage: v?.usage ?? "shuttle",
  current_mileage: v ? digits(v.current_mileage) : "",
  school_bus_registered: v?.school_bus_registered ?? false,
  is_active: v?.is_active ?? true,
});

/** 차량 등록・수정 (04_VEHICLE.md 차량정보). vehicle이 없으면 등록 */
export default function VehicleFormModal({ vehicle, onClose, onSaved }) {
  const isNew = !vehicle;
  const [values, setValues] = useState(() => fromVehicle(vehicle));
  const [file, setFile] = useState(() => attachValue(vehicle?.school_bus_file));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!values.plate_no.trim()) next.plate_no = "차량번호를 입력하세요.";
    if (!values.model.trim()) next.model = "차량 모델을 입력하세요.";
    if (values.vin && !/^[A-Za-z0-9]{11,17}$/.test(values.vin.trim())) next.vin = "영문과 숫자 11~17자로 입력하세요.";
    const year = toInt(values.model_year);
    if (values.model_year && (year < 1980 || year > new Date().getFullYear() + 1)) next.model_year = "연식을 확인하세요.";
    const seats = toInt(values.seats);
    if (values.seats && (seats < 1 || seats > 99)) next.seats = "1~99 사이로 입력하세요.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async () => {
    if (!validate()) {
      setFormError("입력값을 확인하세요. 표시된 항목을 고쳐 주세요.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        plate_no: nfc(values.plate_no.trim()),
        model: nfc(values.model.trim()),
        vin: values.vin.trim().toUpperCase(),
        model_year: toInt(values.model_year),
        fuel_type: values.fuel_type,
        seats: toInt(values.seats),
        usage: values.usage,
        current_mileage: toInt(values.current_mileage) ?? 0,
        school_bus_registered: values.school_bus_registered,
        school_bus_file_id: await resolveAttach("vehicle_school_bus", file),
        is_active: values.is_active,
      };
      const { data } = isNew
        ? await api("/api/vehicle/vehicles", { method: "POST", body })
        : await api(`/api/vehicle/vehicles/${vehicle.id}`, { method: "PUT", body });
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
      title={isNew ? "차량 등록" : "차량 수정"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <div className="vehicle-form-row">
          <TextField
            label="차량번호"
            placeholder="12가3456"
            value={values.plate_no}
            onValueChange={set("plate_no")}
            error={errors.plate_no}
            limit={20}
            required
          />
          <TextField label="차량 모델" value={values.model} onValueChange={set("model")} error={errors.model} limit={50} required />
        </div>
        <TextField
          label="차대번호"
          value={values.vin}
          onValueChange={(v) => set("vin")(v.toUpperCase())}
          error={errors.vin}
          limit={17}
        />
        <div className="vehicle-form-row">
          <TextField
            label="연식"
            value={values.model_year}
            onValueChange={(v) => set("model_year")(v.replace(/[^0-9]/g, "").slice(0, 4))}
            error={errors.model_year}
          />
          <Dropdown
            label="연료"
            placeholder="선택"
            options={FUEL_OPTIONS}
            value={values.fuel_type}
            onChange={set("fuel_type")}
            error={errors.fuel_type}
          />
        </div>
        <div className="vehicle-form-row">
          <TextField
            label="승차정원"
            suffix="명"
            value={values.seats}
            onValueChange={(v) => set("seats")(v.replace(/[^0-9]/g, "").slice(0, 2))}
            error={errors.seats}
          />
          <Dropdown label="용도" options={USAGE_OPTIONS} value={values.usage} onChange={set("usage")} error={errors.usage} />
        </div>
        <TextField
          label="현재 주행거리"
          inputMode="numeric"
          suffix="km"
          hint="정비 이력에 더 큰 주행거리를 입력하면 자동으로 바뀝니다."
          value={values.current_mileage}
          onValueChange={(v) => set("current_mileage")(digits(v))}
          error={errors.current_mileage}
        />
        <Switch
          label="어린이통학버스 신고"
          description="어린이통학버스로 쓰는 차량은 관할 경찰서 신고 대상입니다(도로교통법 제52조)."
          checked={values.school_bus_registered}
          onChange={set("school_bus_registered")}
        />
        {values.school_bus_registered && (
          <FileAttach
            label="신고증명서"
            value={file}
            onChange={setFile}
            error={errors.school_bus_file_id ?? errors.file}
          />
        )}
        {!isNew && <Switch label="활성화" checked={values.is_active} onChange={set("is_active")} />}
      </div>
    </Modal>
  );
}
