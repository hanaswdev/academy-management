import { useState } from "react";
import { LuEraser } from "react-icons/lu";
import { Banner, Button, Dropdown, Modal, Switch, TextField, nfc } from "../../design-system";
import { ApiError, api } from "../../utils/api";
import FloorPlan from "./FloorPlan";

const NONE = "";
const meterText = (v) => (v == null ? "" : String(v));
const toMeter = (v) => (String(v).trim() === "" ? null : Number(v));

/**
 * 코트 등록・수정 (05_COURTS.md). 상위 코트는 최상위 코트만(2단계).
 * 도면이 있으면 도면 위에서 드래그해 위치를 그린다.
 */
export default function CourtFormModal({ court, courts, sports, plan, onClose, onSaved }) {
  const isNew = !court;
  const [values, setValues] = useState({
    name: court?.name ?? "",
    parent_id: court?.parent_id ? String(court.parent_id) : NONE,
    sport_id: String(court?.sport_id ?? sports.find((s) => s.is_active)?.id ?? ""),
    court_type_id: court?.court_type_id ? String(court.court_type_id) : NONE,
    width_m: meterText(court?.width_m),
    length_m: meterText(court?.length_m),
    description: court?.description ?? "",
    is_active: court?.is_active ?? true,
  });
  const [map, setMap] = useState(court?.map ?? null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };

  // 상위 코트 후보: 최상위 코트 중 자신이 아닌 것. 하위 코트가 있는 코트는 상위를 가질 수 없다.
  const hasChildren = (court?.child_count ?? 0) > 0;
  const parentOptions = [
    { value: NONE, label: "없음 (최상위 코트)" },
    ...courts
      .filter((c) => !c.parent_id && c.id !== court?.id)
      .map((c) => ({ value: String(c.id), label: c.is_active ? c.name : `${c.name} (비활성)` })),
  ];
  const sport = sports.find((s) => String(s.id) === values.sport_id);
  const sportOptions = sports
    .filter((s) => s.is_active || String(s.id) === values.sport_id)
    .map((s) => ({ value: String(s.id), label: s.name }));
  const typeOptions = (sport?.types ?? [])
    .filter((t) => t.is_active || String(t.id) === values.court_type_id)
    .map((t) => ({ value: String(t.id), label: t.name }));

  const pickParent = (v) => {
    set("parent_id")(v);
    // 하위 코트는 처음에 상위 코트의 종목을 따른다
    const parent = courts.find((c) => String(c.id) === v);
    if (isNew && parent && String(parent.sport_id) !== values.sport_id) {
      setValues((s) => ({ ...s, parent_id: v, sport_id: String(parent.sport_id), court_type_id: NONE }));
    }
  };

  const validate = () => {
    const next = {};
    if (!values.name.trim()) next.name = "코트명을 입력하세요.";
    else if (courts.some((c) => c.id !== court?.id && c.name === nfc(values.name.trim())))
      next.name = "이 지점에 이미 있는 코트명입니다.";
    if (!values.sport_id) next.sport_id = "종목을 선택하세요.";
    for (const k of ["width_m", "length_m"]) {
      const v = values[k].trim();
      if (v && !(Number(v) > 0 && Number(v) < 10000)) next[k] = "0보다 큰 숫자(m)로 입력하세요.";
    }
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
        name: nfc(values.name.trim()),
        parent_id: values.parent_id ? Number(values.parent_id) : null,
        sport_id: Number(values.sport_id),
        court_type_id: values.court_type_id ? Number(values.court_type_id) : null,
        width_m: toMeter(values.width_m),
        length_m: toMeter(values.length_m),
        description: nfc(values.description.trim()),
        map,
        is_active: values.is_active,
      };
      const { data } = isNew
        ? await api("/api/courts", { method: "POST", body })
        : await api(`/api/courts/${court.id}`, { method: "PUT", body });
      onSaved(data, isNew);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const decimal = (key) => (v) => set(key)(v.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1"));
  const others = courts.filter((c) => c.id !== court?.id);

  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={isNew ? "코트 등록" : "코트 수정"}
      size={plan ? "lg" : "md"}
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <div className="court-form-row">
          <TextField label="코트명" placeholder="A-1" value={values.name} onValueChange={set("name")} error={errors.name} limit={50} required />
          <Dropdown
            label="상위 코트"
            hint={hasChildren ? "하위 코트가 있어 상위 코트를 정할 수 없습니다." : "하프 코트처럼 큰 코트 안의 공간이면 선택"}
            options={parentOptions}
            value={values.parent_id}
            onChange={pickParent}
            error={errors.parent_id}
            disabled={hasChildren}
          />
        </div>
        <div className="court-form-row">
          <Dropdown
            label="종목"
            options={sportOptions}
            value={values.sport_id}
            onChange={(v) => setValues((s) => ({ ...s, sport_id: v, court_type_id: NONE }))}
            error={errors.sport_id}
            required
          />
          <Dropdown
            label="종류"
            placeholder={typeOptions.length ? "선택" : "이 종목에 등록된 종류 없음"}
            clearable
            options={typeOptions}
            value={values.court_type_id}
            onChange={(v) => set("court_type_id")(v ?? NONE)}
            error={errors.court_type_id}
          />
        </div>
        <div className="court-form-row">
          <TextField label="가로규격" inputMode="decimal" suffix="m" value={values.width_m} onValueChange={decimal("width_m")} error={errors.width_m} />
          <TextField label="세로규격" inputMode="decimal" suffix="m" value={values.length_m} onValueChange={decimal("length_m")} error={errors.length_m} />
        </div>
        <TextField label="설명" value={values.description} onValueChange={set("description")} error={errors.description} limit={255} />

        {plan ? (
          <div className="ds-stack ds-stack--item">
            <div className="court-map-head">
              <span className="ds-field__label">도면 위치</span>
              <Button size="sm" variant="ghost" icon={LuEraser} onClick={() => setMap(null)} disabled={!map}>
                위치 지우기
              </Button>
            </div>
            <FloorPlan plan={plan} courts={others} draw value={map} onChange={setMap} />
            <p className={errors.map ? "court-note is-error" : "court-note"}>
              {errors.map ?? (map ? "다시 드래그하면 위치를 새로 그립니다." : "도면 위에서 드래그해 이 코트의 위치를 사각형으로 그리세요.")}
            </p>
          </div>
        ) : (
          <p className="court-note">마스터 도면을 등록하면 도면 위에 이 코트의 위치를 그릴 수 있습니다.</p>
        )}

        {!isNew && (
          <Switch
            label="활성화"
            description="끄면 수업 배치와 렌탈 예약에서 선택할 수 없습니다."
            checked={values.is_active}
            onChange={set("is_active")}
          />
        )}
      </div>
    </Modal>
  );
}
