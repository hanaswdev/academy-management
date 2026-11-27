import { useState } from "react";
import { Banner, Modal, Switch, TextField, nfc } from "../../design-system";
import { ApiError, api } from "../../utils/api";

/** 장소 추가・수정 (06_FACILITY_CHECKLIST.md, 현재 지점). 새 장소는 맨 아래에 놓인다. */
export default function LocationFormModal({ location, onClose, onSaved }) {
  const isNew = !location;
  const [name, setName] = useState(location?.name ?? "");
  const [isActive, setIsActive] = useState(location?.is_active ?? true);
  const [error, setError] = useState(null);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!name.trim()) {
      setError("장소 이름을 입력하세요.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const body = { name: nfc(name.trim()), is_active: isActive };
      const { data } = isNew
        ? await api("/api/facility/locations", { method: "POST", body })
        : await api(`/api/facility/locations/${location.id}`, { method: "PUT", body });
      onSaved(data, isNew);
    } catch (err) {
      if (err instanceof ApiError && err.fields?.name) setError(err.fields.name);
      else setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={isNew ? "장소 추가" : "장소 수정"}
      size="sm"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "추가" : "저장", loading: saving }}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <TextField
          label="장소 이름"
          placeholder="예: 창고"
          value={name}
          onValueChange={(v) => {
            setName(v);
            setError(null);
          }}
          error={error}
          limit={30}
          required
        />
        {!isNew && (
          <Switch label="활성화" description="끄면 시설 점검 화면에 이 장소의 항목이 보이지 않습니다." checked={isActive} onChange={setIsActive} />
        )}
      </div>
    </Modal>
  );
}
