import { useState } from "react";
import { LoadError } from "../components/common/EmptyState";
import { toast } from "sonner";
import Card, { CardBody } from "../components/common/Card";
import PageLayout from "../components/layout/PageLayout";
import Button from "../components/ui/Button";
import FormField from "../components/ui/FormField";
import { Input, Textarea } from "../components/ui/Input";
import Select from "../components/ui/Select";
import Spinner from "../components/ui/Spinner";
import Switch from "../components/ui/Switch";
import useApi from "../hooks/useApi";
import { api } from "../services/api";
import { SETTINGS_CHANGED } from "../utils/constants";
import { formatDateTime } from "../utils/format";
import { handleFormError } from "../utils/formErrors";

// <input type="datetime-local"> works in local time; the admin runs in KST.
const toLocalInput = (iso) => (iso ? formatDateTime(iso).replace(" ", "T").slice(0, 16) : "");
const fromLocalInput = (v) => (v ? `${v}:00+09:00` : null);

function MaintenanceCard({ initial, meta, onSaved }) {
  const [values, setValues] = useState({
    enabled: initial.enabled,
    message: initial.message || "",
    starts_at: toLocalInput(initial.starts_at),
    ends_at: toLocalInput(initial.ends_at),
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setValues((s) => ({ ...s, [k]: v }));

  const save = async () => {
    if (values.starts_at && values.ends_at && values.starts_at >= values.ends_at) {
      setErrors({ "maintenance.ends_at": "종료 일시는 시작 일시보다 늦어야 합니다." });
      return;
    }
    setSaving(true);
    try {
      const { data, meta: m } = await api.put("/settings", {
        maintenance: { ...values, starts_at: fromLocalInput(values.starts_at), ends_at: fromLocalInput(values.ends_at) },
      });
      setErrors({});
      onSaved(data, m);
      toast.success("점검 모드 설정을 저장했습니다.");
    } catch (err) {
      handleFormError(err, setErrors);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card
      title="점검 모드"
      description="전체 학원 서비스에 점검 공지를 표시합니다. 학원 서비스는 1분 간격으로 상태를 확인합니다."
      footer={
        <>
          {meta?.updated_at && <span className="muted" style={{ marginRight: "auto", fontSize: 12 }}>마지막 변경 {formatDateTime(meta.updated_at)}</span>}
          <Button variant="default" onClick={save} loading={saving}>
            저장
          </Button>
        </>
      }
    >
      <CardBody>
        <div className="form-stack">
          <label className="form-switch">
            <span className="form-switch__text">
              <span className="form-switch__title">점검 모드 사용</span>
              <span className="form-switch__desc">켜면 모든 학원 서비스가 점검 공지를 표시합니다.</span>
            </span>
            <Switch checked={values.enabled} onCheckedChange={(v) => set("enabled", v)} aria-label="점검 모드 사용" />
          </label>
          <FormField label="공지 메시지" hint="최대 500자" error={errors["maintenance.message"]}>
            {(p) => <Textarea {...p} maxLength={500} value={values.message} onChange={(e) => set("message", e.target.value)} />}
          </FormField>
          <div className="form-grid">
            <FormField label="시작 일시 (KST)" error={errors["maintenance.starts_at"]}>
              {(p) => <Input {...p} type="datetime-local" value={values.starts_at} onChange={(e) => set("starts_at", e.target.value)} />}
            </FormField>
            <FormField label="종료 일시 (KST)" error={errors["maintenance.ends_at"]}>
              {(p) => <Input {...p} type="datetime-local" value={values.ends_at} onChange={(e) => set("ends_at", e.target.value)} />}
            </FormField>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}

function DefaultsCard({ initial, onSaved }) {
  const [values, setValues] = useState({ status: initial.status, sport: initial.sport || "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const { data, meta } = await api.put("/settings", { academy_defaults: values });
      setErrors({});
      onSaved(data, meta);
      toast.success("기본값을 저장했습니다.");
    } catch (err) {
      handleFormError(err, setErrors);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card
      title="학원 등록 기본값"
      description="학원 등록 화면의 초기값으로 사용됩니다."
      footer={
        <Button variant="default" onClick={save} loading={saving}>
          저장
        </Button>
      }
    >
      <CardBody>
        <div className="form-grid">
          <FormField label="기본 상태" error={errors["academy_defaults.status"]}>
            {(p) => (
              <Select
                {...p}
                full
                value={values.status}
                onValueChange={(v) => setValues((s) => ({ ...s, status: v }))}
                options={[
                  { value: "active", label: "활성" },
                  { value: "inactive", label: "비활성" },
                ]}
              />
            )}
          </FormField>
          <FormField label="기본 종목" error={errors["academy_defaults.sport"]}>
            {(p) => <Input {...p} maxLength={50} value={values.sport} onChange={(e) => setValues((s) => ({ ...s, sport: e.target.value }))} />}
          </FormField>
        </div>
      </CardBody>
    </Card>
  );
}

export default function SettingsPage() {
  const { data, meta, loading, error, reload, setData } = useApi(() => api.get("/settings"), []);
  const [savedMeta, setMetaState] = useState(null);
  const metaState = savedMeta ?? meta;

  const saved = (next, m) => {
    setData(next);
    setMetaState(m);
    window.dispatchEvent(new Event(SETTINGS_CHANGED));
  };

  return (
    <PageLayout title="설정" description="시스템 전체에 적용되는 설정입니다." narrow>
      {error && !loading ? (
        <LoadError error={error} onRetry={reload} />
      ) : loading && !data ? (
        <div className="page-spinner">
          <Spinner size={24} />
        </div>
      ) : (
        data && (
          <>
            <MaintenanceCard initial={data.maintenance} meta={metaState?.maintenance} onSaved={saved} />
            <DefaultsCard initial={data.academy_defaults} onSaved={saved} />
          </>
        )
      )}
    </PageLayout>
  );
}
