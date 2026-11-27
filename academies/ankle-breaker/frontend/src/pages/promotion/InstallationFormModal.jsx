import { useState } from "react";
import { Banner, DatePicker, Dropdown, Modal, Switch, TextField, nfc } from "../../design-system";
import FilesAttach from "../../components/FilesAttach";
import { INSTALL_STATUS_OPTIONS } from "../../constants/promotion";
import { ApiError, api } from "../../utils/api";
import { filesValue, resolveFiles } from "../../utils/files";
import { MoneyFields } from "./PromoFields";
import { moneyBody, moneyErrors, moneyInit } from "./promo";

/** 현수막 설치 등록・수정 (07_BANNERS.md). 상태는 날짜로 자동이고 철거 완료・취소만 직접 고른다. */
export default function InstallationFormModal({ installation, banners, defaultBannerId, onClose, onSaved, footerAction }) {
  const isNew = !installation;
  const [values, setValues] = useState({
    banner_id: String(installation?.banner_id ?? defaultBannerId ?? ""),
    location: installation?.location ?? "",
    vendor_name: installation?.vendor_name ?? "",
    vendor_phone: installation?.vendor_phone ?? "",
    installed_on: installation?.installed_on ?? "",
    remove_on: installation?.remove_on ?? "",
    ...moneyInit(installation),
    permit_reported: installation?.permit_reported ?? false,
    permit_contact: installation?.permit_contact ?? "",
    status: installation?.status ?? "active",
    removed_on: installation?.removed_on ?? "",
    note: installation?.note ?? "",
  });
  const [files, setFiles] = useState(filesValue(installation?.files));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };
  const bannerOptions = banners
    .filter((b) => b.status !== "cancelled" || String(b.id) === values.banner_id)
    .map((b) => ({ value: String(b.id), label: b.title }));

  const save = async () => {
    const next = moneyErrors(values);
    if (!values.banner_id) next.banner_id = "현수막을 선택하세요.";
    if (!values.location.trim()) next.location = "장소를 입력하세요.";
    if (!values.installed_on) next.installed_on = "설치일을 선택하세요.";
    if (!values.remove_on) next.remove_on = "철거 예정일을 선택하세요.";
    else if (values.installed_on && values.remove_on < values.installed_on) next.remove_on = "철거 예정일은 설치일과 같거나 뒤여야 합니다.";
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
        ...moneyBody(values),
        banner_id: Number(values.banner_id),
        location: nfc(values.location.trim()),
        vendor_name: nfc(values.vendor_name.trim()),
        permit_contact: nfc(values.permit_contact.trim()),
        removed_on: values.status === "removed" ? values.removed_on || null : null,
        note: nfc(values.note.trim()),
        file_ids: await resolveFiles("banner_file", files),
      };
      const { data } = isNew
        ? await api("/api/promotion/banner-installations", { method: "POST", body })
        : await api(`/api/promotion/banner-installations/${installation.id}`, { method: "PUT", body });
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
      title={isNew ? "현수막 설치 등록" : "현수막 설치 수정"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
      note={!isNew && footerAction}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <div className="promo-form-row">
          <Dropdown
            label="현수막"
            placeholder={bannerOptions.length ? "선택" : "먼저 제작을 등록하세요"}
            searchable
            options={bannerOptions}
            value={values.banner_id}
            onChange={(v) => set("banner_id")(v ?? "")}
            error={errors.banner_id}
            required
          />
          <TextField label="장소" placeholder="예: 나곡초 사거리 게시대" value={values.location} onValueChange={set("location")} error={errors.location} limit={200} required />
        </div>
        <div className="promo-form-row">
          <DatePicker label="설치일" value={values.installed_on} onChange={(v) => set("installed_on")(v ?? "")} error={errors.installed_on} required />
          <DatePicker
            label="철거 예정일"
            value={values.remove_on}
            min={values.installed_on || undefined}
            onChange={(v) => set("remove_on")(v ?? "")}
            error={errors.remove_on}
            required
          />
        </div>
        <div className="promo-form-row">
          <TextField label="설치업체" value={values.vendor_name} onValueChange={set("vendor_name")} error={errors.vendor_name} limit={100} />
          <TextField label="연락처" inputMode="tel" value={values.vendor_phone} onValueChange={set("vendor_phone")} error={errors.vendor_phone} />
        </div>
        <MoneyFields values={values} errors={errors} set={set} category="홍보-현수막" />
        <Switch
          label="구청 신고"
          description="지정 게시대 밖에 설치하면 옥외광고물 신고・허가 대상입니다."
          checked={values.permit_reported}
          onChange={set("permit_reported")}
        />
        {values.permit_reported && (
          <TextField
            label="구청 담당자"
            placeholder="예: 기흥구청 홍길동 031-000-0000"
            value={values.permit_contact}
            onValueChange={set("permit_contact")}
            error={errors.permit_contact}
            limit={200}
          />
        )}
        {!isNew && (
          <div className="promo-form-row">
            <Dropdown label="상태" options={INSTALL_STATUS_OPTIONS} value={values.status} onChange={set("status")} error={errors.status} />
            {values.status === "removed" && (
              <DatePicker label="철거일" value={values.removed_on} onChange={(v) => set("removed_on")(v ?? "")} error={errors.removed_on} />
            )}
          </div>
        )}
        <FilesAttach label="파일 (설치 사진)" value={files} onChange={setFiles} error={errors.file_ids} />
        <TextField label="메모" multiline value={values.note} onValueChange={set("note")} error={errors.note} limit={2000} />
      </div>
    </Modal>
  );
}
