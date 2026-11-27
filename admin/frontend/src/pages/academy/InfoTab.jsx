import { useCallback, useState } from "react";
import { toast } from "sonner";
import Card, { CardBody } from "../../components/common/Card";
import UnsavedChangesDialog from "../../components/common/UnsavedChangesDialog";
import Button from "../../components/ui/Button";
import FormField from "../../components/ui/FormField";
import { Input } from "../../components/ui/Input";
import useUnsavedChanges from "../../hooks/useUnsavedChanges";
import { api } from "../../services/api";
import { academyUrl } from "../../utils/constants";
import { handleFormError } from "../../utils/formErrors";
import AcademyFields from "./AcademyFields";
import { checkImage, toFormValues, validateAcademy } from "./academyForm";
import ImageField from "./ImageField";

export default function InfoTab({ academy, onUpdated }) {
  const [initial, setInitial] = useState(() => toFormValues(academy));
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(null);

  const dirty = Object.keys(values).some((k) => values[k] !== initial[k]);
  const blocker = useUnsavedChanges(dirty && !saving);

  const onChange = useCallback((name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => ({ ...e, [name]: undefined }));
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    const next = validateAcademy(values);
    setErrors(next);
    if (Object.keys(next).length) {
      requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.put(`/academies/${academy.id}`, values);
      const fresh = toFormValues(data);
      setInitial(fresh);
      setValues(fresh);
      onUpdated(data);
      toast.success("저장되었습니다.");
    } catch (err) {
      handleFormError(err, setErrors);
    } finally {
      setSaving(false);
    }
  };

  const image = (kind) => ({
    loading: uploading === kind,
    onPick: async (file) => {
      const problem = checkImage(file);
      if (problem) return toast.error(problem);
      setUploading(kind);
      try {
        onUpdated((await api.upload(`/academies/${academy.id}/images/${kind}`, file)).data);
        toast.success("이미지를 변경했습니다.");
      } catch (err) {
        toast.error(err.message);
      } finally {
        setUploading(null);
      }
    },
    onRemove: async () => {
      setUploading(kind);
      try {
        onUpdated((await api.delete(`/academies/${academy.id}/images/${kind}`)).data);
        toast.success("이미지를 삭제했습니다.");
      } catch (err) {
        toast.error(err.message);
      } finally {
        setUploading(null);
      }
    },
  });

  return (
    <form className="stack" onSubmit={submit} noValidate>
      <AcademyFields
        values={values}
        errors={errors}
        onChange={onChange}
        slugSlot={
          <FormField label="slug" hint={academyUrl(academy.slug)}>
            {(p) => <Input {...p} mono readOnly value={academy.slug} title="slug는 등록 후 변경할 수 없습니다." />}
          </FormField>
        }
        beforeContact={
          <Card title="이미지" description="이미지는 선택 즉시 저장됩니다.">
            <CardBody>
              <div className="form-grid">
                <ImageField label="앰블럼" url={academy.emblem_url} {...image("emblem")} />
                <ImageField label="대표사진" shape="wide" url={academy.photo_url} {...image("photo")} />
              </div>
            </CardBody>
          </Card>
        }
      />
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <Button onClick={() => (setValues(initial), setErrors({}))} disabled={!dirty || saving}>
          되돌리기
        </Button>
        <Button type="submit" variant="default" loading={saving} disabled={!dirty}>
          저장
        </Button>
      </div>
      <UnsavedChangesDialog blocker={blocker} />
    </form>
  );
}
