import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import Card, { CardBody } from "../components/common/Card";
import KeyRevealDialog from "../components/common/KeyRevealDialog";
import UnsavedChangesDialog from "../components/common/UnsavedChangesDialog";
import PageLayout from "../components/layout/PageLayout";
import Button from "../components/ui/Button";
import FormField from "../components/ui/FormField";
import { Input } from "../components/ui/Input";
import useUnsavedChanges from "../hooks/useUnsavedChanges";
import { api } from "../services/api";
import { handleFormError } from "../utils/formErrors";
import AcademyFields from "./academy/AcademyFields";
import { checkImage, EMPTY_ACADEMY, isValidPassword, PASSWORD_RULE, validateAcademy } from "./academy/academyForm";
import ImageField from "./academy/ImageField";
import SlugField from "./academy/SlugField";

export default function AcademyFormPage() {
  const navigate = useNavigate();
  const [values, setValues] = useState(EMPTY_ACADEMY);
  // Starting point of the form (defaults from settings included). Only changes from this count as unsaved.
  const [initial, setInitial] = useState(EMPTY_ACADEMY);
  const [slug, setSlug] = useState("");
  const [slugStatus, setSlugStatus] = useState(null);
  const [solapi, setSolapi] = useState({ key: "", secret: "" });
  const [owner, setOwner] = useState({ password: "", confirm: "" });
  const [images, setImages] = useState({ emblem: null, photo: null });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState(null);

  useEffect(() => {
    api
      .get("/settings")
      .then(({ data }) => {
        const sport = data.academy_defaults?.sport;
        if (!sport) return;
        setValues((v) => (v.sport ? v : { ...v, sport }));
        setInitial((i) => ({ ...i, sport }));
      })
      .catch(() => {});
  }, []);

  const previews = useMemo(
    () => Object.fromEntries(Object.entries(images).map(([k, f]) => [k, f ? URL.createObjectURL(f) : null])),
    [images],
  );
  useEffect(() => () => Object.values(previews).forEach((u) => u && URL.revokeObjectURL(u)), [previews]);

  const dirty =
    !created &&
    (slug !== "" ||
      Object.entries(values).some(([k, v]) => (v || "") !== (initial[k] || "")) ||
      !!owner.password ||
      !!solapi.key ||
      !!solapi.secret ||
      !!images.emblem ||
      !!images.photo);
  const blocker = useUnsavedChanges(dirty && !saving);

  const onChange = useCallback((name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => ({ ...e, [name]: undefined }));
  }, []);

  const pickImage = (kind) => (file) => {
    const problem = checkImage(file);
    if (problem) return toast.error(problem);
    setImages((i) => ({ ...i, [kind]: file }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const next = validateAcademy(values);
    if (!slug) next.slug = "필수 항목입니다.";
    if (!owner.password) next.owner_password = "필수 항목입니다.";
    else if (!isValidPassword(owner.password)) next.owner_password = PASSWORD_RULE;
    else if (owner.password !== owner.confirm) next.owner_password_confirm = "비밀번호가 일치하지 않습니다.";
    else if (slugStatus === "error") next.slug = undefined; // SlugField already shows the reason
    setErrors(next);
    if (Object.values(next).some(Boolean) || slugStatus === "error") {
      requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    setSaving(true);
    try {
      const body = { ...values, slug, owner_password: owner.password };
      if (solapi.key) body.solapi_api_key = solapi.key;
      if (solapi.secret) body.solapi_api_secret = solapi.secret;
      const { data } = await api.post("/academies", body);
      for (const kind of ["emblem", "photo"]) {
        if (!images[kind]) continue;
        try {
          await api.upload(`/academies/${data.id}/images/${kind}`, images[kind]);
        } catch (err) {
          toast.error(`${kind === "emblem" ? "앰블럼" : "대표사진"} 업로드 실패: ${err.message}`);
        }
      }
      toast.success("학원을 등록했습니다.");
      setCreated(data);
    } catch (err) {
      handleFormError(err, setErrors);
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageLayout title="학원 등록" description="학원을 등록하면 DB 스키마와 API Key가 함께 생성됩니다." narrow>
      <form className="stack" onSubmit={submit} noValidate>
        <AcademyFields
          values={values}
          errors={errors}
          onChange={onChange}
          slugSlot={
            <SlugField
              value={slug}
              onChange={(v) => {
                setSlug(v);
                setErrors((e) => ({ ...e, slug: undefined }));
              }}
              error={errors.slug}
              onStatus={setSlugStatus}
            />
          }
          beforeContact={
            <Card title="이미지">
              <CardBody>
                <div className="form-grid">
                  <ImageField label="앰블럼" url={previews.emblem} onPick={pickImage("emblem")} onRemove={() => setImages((i) => ({ ...i, emblem: null }))} />
                  <ImageField label="대표사진" shape="wide" url={previews.photo} onPick={pickImage("photo")} onRemove={() => setImages((i) => ({ ...i, photo: null }))} />
                </div>
              </CardBody>
            </Card>
          }
        />
        <Card
          title="원장 로그인"
          description={`학원 서비스에 학원 이메일(${values.email || "위에서 입력"})과 이 비밀번호로 로그인하면 별도 등록 없이 원장으로 들어갑니다.`}
        >
          <CardBody>
            <div className="form-grid">
              <FormField label="원장 비밀번호" required error={errors.owner_password} hint={PASSWORD_RULE}>
                {(p) => (
                  <Input
                    {...p}
                    type="password"
                    autoComplete="new-password"
                    value={owner.password}
                    onChange={(e) => {
                      setOwner((o) => ({ ...o, password: e.target.value }));
                      setErrors((er) => ({ ...er, owner_password: undefined }));
                    }}
                  />
                )}
              </FormField>
              <FormField label="비밀번호 확인" required error={errors.owner_password_confirm}>
                {(p) => (
                  <Input
                    {...p}
                    type="password"
                    autoComplete="new-password"
                    value={owner.confirm}
                    onChange={(e) => {
                      setOwner((o) => ({ ...o, confirm: e.target.value }));
                      setErrors((er) => ({ ...er, owner_password_confirm: undefined }));
                    }}
                  />
                )}
              </FormField>
            </div>
          </CardBody>
        </Card>
        <Card title="문자 발송 (솔라피)" description="선택 항목입니다. 암호화되어 저장되며 저장 후에는 다시 볼 수 없습니다.">
          <CardBody>
            <div className="form-grid">
              <FormField label="솔라피 API Key">
                {(p) => <Input {...p} mono autoComplete="off" value={solapi.key} onChange={(e) => setSolapi((s) => ({ ...s, key: e.target.value }))} />}
              </FormField>
              <FormField label="솔라피 API Secret">
                {(p) => (
                  <Input {...p} mono type="password" autoComplete="new-password" value={solapi.secret} onChange={(e) => setSolapi((s) => ({ ...s, secret: e.target.value }))} />
                )}
              </FormField>
            </div>
          </CardBody>
        </Card>
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <Button onClick={() => navigate("/academies")} disabled={saving}>
            취소
          </Button>
          <Button type="submit" variant="default" loading={saving}>
            등록
          </Button>
        </div>
      </form>
      <UnsavedChangesDialog blocker={blocker} />
      {created && (
        <KeyRevealDialog apiKey={created.api_key} slug={created.slug} onClose={() => navigate(`/academies/${created.id}`, { replace: true })} />
      )}
    </PageLayout>
  );
}
