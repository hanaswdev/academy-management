import { useEffect, useState } from "react";
import { Banner, Button, Dropdown, Modal, TextField, formatTel, nfc } from "../../design-system";
import AddressField from "../../components/AddressField";
import { ApiError, api } from "../../utils/api";

const EMPTY = { name: "", address: "", address_detail: "", phone: "", manager: "", manager_email: "", manager_phone: "" };

/** 지점 등록・수정 (01_BRANCH.md). branch가 없으면 등록. */
export default function BranchFormModal({ branch, onClose, onSaved }) {
  const isNew = !branch;
  const [values, setValues] = useState(() =>
    isNew
      ? EMPTY
      : {
          ...EMPTY,
          ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, branch[k] ?? ""])),
          phone: branch.phone ? formatTel(branch.phone) : "",
          manager_phone: branch.manager_phone ? formatTel(branch.manager_phone) : "",
        },
  );
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [staff, setStaff] = useState([]);
  const [managerId, setManagerId] = useState(null);

  useEffect(() => {
    api("/api/staff/options?all=true")
      .then(({ data }) => setStaff(data))
      .catch(() => setStaff([]));
  }, []);

  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };

  // 관리자를 고르면 스태프의 이름・이메일・전화번호를 복사한다(수정 가능)
  const pickManager = (id) => {
    const s = staff.find((x) => String(x.id) === id);
    setManagerId(s ? s.id : null);
    if (!s) return;
    setValues((v) => ({
      ...v,
      manager: s.name,
      manager_email: s.email ?? "",
      manager_phone: s.phone ? formatTel(s.phone) : "",
    }));
    setErrors((e) => ({ ...e, manager: undefined, manager_email: undefined, manager_phone: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!values.name.trim()) next.name = "지점명을 입력하세요.";
    else if (values.name.trim().length > 100) next.name = "100자 이내로 입력하세요.";
    if (!values.address.trim()) next.address = "주소를 검색하세요.";
    for (const k of ["phone", "manager_phone"]) {
      if (values[k] && !/^[0-9-]+$/.test(values[k])) next[k] = "숫자와 하이픈(-)만 입력하세요.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async () => {
    if (!validate()) {
      setFormError("입력값을 확인하세요. 표시된 항목을 고쳐 주세요.");
      return;
    }
    const body = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, nfc(v.trim())]));
    const manager = staff.find((s) => s.id === managerId);
    if (manager && (isNew || !manager.branch_ids.includes(branch.id))) {
      const add = await Modal.confirm({
        title: "지점 소속도 함께 추가할까요?",
        description: `${manager.name}님은 이 지점에 소속되어 있지 않습니다. 소속을 추가하면 이 지점에 접근할 수 있습니다.`,
        confirmProps: { children: "소속 추가" },
        cancelProps: { children: "관리자만 지정" },
      });
      if (add) body.add_membership_staff_id = manager.id;
    }
    setSaving(true);
    setFormError(null);
    try {
      const { data } = isNew
        ? await api("/api/branches", { method: "POST", body })
        : await api(`/api/branches/${branch.id}`, { method: "PUT", body });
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
      // 확인 버튼을 눌러도 DS Modal이 바로 닫지 않게 한다: 저장이 끝나면 onSaved에서 닫는다
      onClose={(why) => why !== "confirm" && onClose()}
      title={isNew ? "지점 등록" : "지점 수정"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <TextField label="지점명" value={values.name} onValueChange={set("name")} error={errors.name} limit={100} required />
        <AddressField
          address={values.address}
          detail={values.address_detail}
          onAddressChange={set("address")}
          onDetailChange={set("address_detail")}
          error={errors.address}
          detailError={errors.address_detail}
          required
        />
        <TextField
          label="대표번호"
          type="tel"
          inputMode="tel"
          value={values.phone}
          onValueChange={(v) => set("phone")(v.replace(/[^0-9-]/g, ""))}
          error={errors.phone}
          placeholder="02-1234-5678"
        />
        <Dropdown
          label="관리자"
          placeholder={staff.length ? "스태프에서 선택" : "등록된 스태프가 없습니다"}
          searchable
          clearable
          options={staff.map((s) => ({ value: String(s.id), label: s.email ? `${s.name} (${s.email})` : s.name }))}
          value={managerId == null ? undefined : String(managerId)}
          onChange={(v) => pickManager(v ?? null)}
          disabled={!staff.length}
        />
        <TextField label="관리자 이름" value={values.manager} onValueChange={set("manager")} error={errors.manager} />
        <TextField
          label="관리자 이메일"
          type="email"
          value={values.manager_email}
          onValueChange={set("manager_email")}
          error={errors.manager_email}
        />
        <TextField
          label="관리자 전화번호"
          type="tel"
          inputMode="tel"
          value={values.manager_phone}
          onValueChange={(v) => set("manager_phone")(v.replace(/[^0-9-]/g, ""))}
          error={errors.manager_phone}
          placeholder="010-1234-5678"
        />
      </div>
    </Modal>
  );
}
