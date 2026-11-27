import { useState } from "react";
import { Banner, Modal, Switch, TextField, formatTel, nfc } from "../../design-system";
import AddressField from "../../components/AddressField";
import { ApiError, api } from "../../utils/api";

/** 정비업체 등록・수정 (04_VEHICLE.md 정비업체, 현재 지점) */
export default function ShopFormModal({ shop, onClose, onSaved }) {
  const isNew = !shop;
  const [values, setValues] = useState({
    name: shop?.name ?? "",
    phone: shop?.phone ? formatTel(shop.phone) : "",
    address: shop?.address ?? "",
    address_detail: shop?.address_detail ?? "",
    map_url: shop?.map_url ?? "",
    note: shop?.note ?? "",
    is_active: shop?.is_active ?? true,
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
    if (!values.name.trim()) next.name = "업체명을 입력하세요.";
    if (values.phone && !/^[0-9-]+$/.test(values.phone)) next.phone = "숫자와 하이픈(-)만 입력하세요.";
    if (values.map_url && !/^https?:\/\/\S+$/i.test(values.map_url.trim())) next.map_url = "http:// 또는 https://로 시작하는 주소를 입력하세요.";
    setErrors(next);
    if (Object.keys(next).length) {
      setFormError("입력값을 확인하세요. 표시된 항목을 고쳐 주세요.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        name: nfc(values.name.trim()),
        phone: values.phone.trim(),
        address: nfc(values.address.trim()),
        address_detail: nfc(values.address_detail.trim()),
        map_url: values.map_url.trim(),
        note: nfc(values.note.trim()),
        is_active: values.is_active,
      };
      const { data } = isNew
        ? await api("/api/vehicle/shops", { method: "POST", body })
        : await api(`/api/vehicle/shops/${shop.id}`, { method: "PUT", body });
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
      title={isNew ? "정비업체 등록" : "정비업체 수정"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <TextField label="업체명" value={values.name} onValueChange={set("name")} error={errors.name} limit={100} required />
        <TextField
          label="연락처"
          inputMode="tel"
          hint="긴급연락처에 표시됩니다."
          value={values.phone}
          onValueChange={set("phone")}
          error={errors.phone}
        />
        <AddressField
          address={values.address}
          detail={values.address_detail}
          onAddressChange={set("address")}
          onDetailChange={set("address_detail")}
          error={errors.address}
          detailError={errors.address_detail}
        />
        <TextField
          label="지도"
          placeholder="https://"
          value={values.map_url}
          onValueChange={set("map_url")}
          error={errors.map_url}
          limit={500}
        />
        <TextField label="노트" multiline value={values.note} onValueChange={set("note")} error={errors.note} limit={500} />
        {!isNew && <Switch label="활성화" checked={values.is_active} onChange={set("is_active")} />}
      </div>
    </Modal>
  );
}
