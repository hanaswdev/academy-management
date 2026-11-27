import { useState } from "react";
import { toast } from "sonner";
import { HiOutlineMapPin, HiPlus } from "react-icons/hi2";
import Card from "../../components/common/Card";
import EmptyState, { LoadError } from "../../components/common/EmptyState";
import Button from "../../components/ui/Button";
import Chip from "../../components/ui/Chip";
import FormField from "../../components/ui/FormField";
import { Input } from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Sheet from "../../components/ui/Sheet";
import Table from "../../components/ui/Table";
import useApi from "../../hooks/useApi";
import { api } from "../../services/api";
import { STATUS } from "../../utils/constants";
import { handleFormError } from "../../utils/formErrors";

const EMPTY = { name: "", address: "", address_detail: "", phone: "", manager: "", manager_email: "", manager_phone: "", business_hours: "", status: "active" };

function BranchSheet({ academyId, branch, onClose, onSaved }) {
  const isNew = !branch.id;
  const [values, setValues] = useState(() => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, branch[k] ?? EMPTY[k]])));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => {
    const v = e?.target ? e.target.value : e;
    setValues((s) => ({ ...s, [k]: v }));
    setErrors((s) => ({ ...s, [k]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!values.name.trim()) next.name = "필수 항목입니다.";
    if (!values.address.trim()) next.address = "필수 항목입니다.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const base = `/academies/${academyId}/branches`;
      const { data } = isNew ? await api.post(base, values) : await api.put(`${base}/${branch.id}`, values);
      toast.success(isNew ? "지점을 등록했습니다." : "저장되었습니다.");
      onSaved(data);
    } catch (err) {
      handleFormError(err, setErrors);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open
      onOpenChange={(o) => !o && onClose()}
      title={isNew ? "지점 등록" : "지점 수정"}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            취소
          </Button>
          <Button variant="default" type="submit" form="branch-form" loading={saving}>
            저장
          </Button>
        </>
      }
    >
      <form id="branch-form" className="form-stack" onSubmit={submit} noValidate>
        <FormField label="지점명" required error={errors.name}>
          {(p) => <Input {...p} value={values.name} onChange={set("name")} autoFocus />}
        </FormField>
        <FormField label="주소" required error={errors.address}>
          {(p) => <Input {...p} value={values.address} onChange={set("address")} />}
        </FormField>
        <FormField label="세부 주소" error={errors.address_detail}>
          {(p) => <Input {...p} value={values.address_detail} onChange={set("address_detail")} placeholder="동・호수 등" />}
        </FormField>
        <FormField label="전화번호" error={errors.phone}>
          {(p) => <Input {...p} inputMode="tel" value={values.phone} onChange={set("phone")} />}
        </FormField>
        <FormField label="담당자" error={errors.manager}>
          {(p) => <Input {...p} value={values.manager} onChange={set("manager")} />}
        </FormField>
        <FormField label="담당자 이메일" error={errors.manager_email}>
          {(p) => <Input {...p} type="email" value={values.manager_email} onChange={set("manager_email")} />}
        </FormField>
        <FormField label="담당자 휴대폰" error={errors.manager_phone}>
          {(p) => <Input {...p} inputMode="tel" value={values.manager_phone} onChange={set("manager_phone")} />}
        </FormField>
        <FormField label="운영시간" hint="예: 평일 10:00-22:00 / 토 10:00-18:00" error={errors.business_hours}>
          {(p) => <Input {...p} value={values.business_hours} onChange={set("business_hours")} />}
        </FormField>
        <FormField label="상태">
          {(p) => (
            <Select
              {...p}
              full
              value={values.status}
              onValueChange={set("status")}
              options={[
                { value: "active", label: "활성" },
                { value: "inactive", label: "비활성" },
              ]}
            />
          )}
        </FormField>
      </form>
    </Sheet>
  );
}

export default function BranchesTab({ academy, onCountChange }) {
  const { data, loading, error, reload, setData } = useApi(() => api.get(`/academies/${academy.id}/branches`), [academy.id]);
  const [editing, setEditing] = useState(null);

  const saved = (branch) => {
    const list = data || [];
    const exists = list.some((b) => b.id === branch.id);
    const next = exists ? list.map((b) => (b.id === branch.id ? branch : b)) : [...list, branch];
    setData(next);
    onCountChange(next.length); // in the event handler, not inside a state updater
    setEditing(null);
  };

  const columns = [
    { key: "name", header: "지점명", render: (b) => <strong>{b.name}</strong> },
    { key: "address", header: "주소", truncate: true, render: (b) => [b.address, b.address_detail].filter(Boolean).join(" ") },
    { key: "phone", header: "전화번호" },
    { key: "manager", header: "담당자" },
    { key: "business_hours", header: "운영시간", truncate: true },
    {
      key: "status",
      header: "상태",
      render: (b) => (
        <Chip tone={STATUS[b.status].tone} dot>
          {STATUS[b.status].label}
        </Chip>
      ),
    },
  ];

  return (
    <>
      {error && !loading ? (
        <LoadError error={error} onRetry={reload} />
      ) : !loading && data?.length === 0 ? (
        <EmptyState
          icon={HiOutlineMapPin}
          title="등록된 지점이 없습니다"
          description="학원에 지점을 추가해 다중 지점을 관리할 수 있습니다."
          action={
            <Button variant="default" onClick={() => setEditing(EMPTY)}>
              <HiPlus /> 지점 등록
            </Button>
          }
        />
      ) : (
        <Card
          clip
          title="지점"
          description="행을 클릭하면 수정할 수 있습니다."
          actions={
            <Button variant="default" size="sm" onClick={() => setEditing(EMPTY)}>
              <HiPlus /> 지점 등록
            </Button>
          }
        >
          <Table columns={columns} rows={data} loading={loading} onRowClick={setEditing} />
        </Card>
      )}
      {editing && <BranchSheet academyId={academy.id} branch={editing} onClose={() => setEditing(null)} onSaved={saved} />}
    </>
  );
}
