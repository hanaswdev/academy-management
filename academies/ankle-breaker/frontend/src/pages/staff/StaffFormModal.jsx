import { useEffect, useMemo, useState } from "react";
import { LuCheck, LuPlus, LuSend, LuTrash2 } from "react-icons/lu";
import {
  Avatar,
  Banner,
  Button,
  Dropdown,
  FieldGroup,
  FileField,
  IconButton,
  Modal,
  Radio,
  Switch,
  TextField,
  formatTel,
  nfc,
} from "../../design-system";
import { ROLE_LABELS } from "../../constants/menus";
import { ApiError, api } from "../../utils/api";
import { STAFF_COLORS } from "./staffColors";
import { NO_MAIL } from "./staffMail";

const BRANCH_ROLES = ["branch_manager", "manager", "coach", "staff"];
const MAX_IMAGE = 10 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const initialValues = (staff, branches) =>
  staff
    ? {
        name: staff.name ?? "",
        nickname: staff.nickname ?? "",
        email: staff.email ?? "",
        phone: staff.phone ? formatTel(staff.phone) : "",
        color: staff.color ?? "",
        login_allowed: staff.login_allowed,
        is_active: staff.is_active,
        developer: staff.role === "developer",
        memberships: staff.memberships.map((m) => ({ branch_id: m.branch_id, role: m.role, is_primary: m.is_primary })),
      }
    : {
        name: "",
        nickname: "",
        email: "",
        phone: "",
        color: "",
        login_allowed: true,
        is_active: true,
        developer: false,
        memberships: branches.length ? [{ branch_id: branches[0].id, role: "coach", is_primary: true }] : [],
      };

/** 스태프 등록・수정 (03_STAFF.md 입력 항목). staff가 없으면 등록. */
export default function StaffFormModal({ staff, branches, isOwner, onClose, onSaved, onChanged }) {
  const isNew = !staff;
  const isOwnerTarget = staff?.role === "owner";
  const isSelf = Boolean(staff?.is_self);
  const [values, setValues] = useState(() => initialValues(staff, branches));
  const [photo, setPhoto] = useState([]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [linkNote, setLinkNote] = useState(null);

  const preview = useMemo(() => (photo[0] ? URL.createObjectURL(photo[0]) : null), [photo]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  // 고를 수 있는 지점: 활성 지점 + 이미 소속된 지점(비활성 지점이어도 그대로 둘 수 있게)
  const branchChoices = useMemo(() => {
    const list = branches.map((b) => ({ value: String(b.id), label: b.is_head ? `${b.name} (본점)` : b.name }));
    for (const m of staff?.memberships ?? []) {
      if (!list.some((o) => o.value === String(m.branch_id)))
        list.push({ value: String(m.branch_id), label: `${m.branch_name} (비활성)` });
    }
    return list;
  }, [branches, staff]);

  // 지점장 역할은 원장만 새로 줄 수 있다(이미 그 지점의 지점장인 소속은 그대로 둘 수 있다)
  const wasBranchManager = (branchId) =>
    staff?.memberships.some((m) => m.branch_id === branchId && m.role === "branch_manager");
  const roleOptions = (branchId) =>
    BRANCH_ROLES.map((r) => ({
      value: r,
      label: ROLE_LABELS[r],
      disabled: r === "branch_manager" && !isOwner && !wasBranchManager(branchId),
    }));

  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };

  const setMemberships = (fn) => {
    setValues((s) => ({ ...s, memberships: fn(s.memberships) }));
    setErrors((s) => ({ ...s, memberships: undefined }));
  };
  const updateMembership = (i, patch) =>
    setMemberships((ms) =>
      ms.map((m, j) => {
        if (patch.is_primary) return j === i ? { ...m, ...patch } : { ...m, is_primary: false };
        return j === i ? { ...m, ...patch } : m;
      }),
    );
  const addMembership = () =>
    setMemberships((ms) => {
      const used = new Set(ms.map((m) => String(m.branch_id)));
      const next = branchChoices.find((o) => !used.has(o.value));
      return [...ms, { branch_id: next ? Number(next.value) : null, role: "coach", is_primary: ms.length === 0 }];
    });
  const removeMembership = (i) =>
    setMemberships((ms) => {
      const rest = ms.filter((_, j) => j !== i);
      if (rest.length && !rest.some((m) => m.is_primary)) rest[0] = { ...rest[0], is_primary: true };
      return rest;
    });

  const validate = () => {
    const next = {};
    if (!values.name.trim()) next.name = "성명을 입력하세요.";
    if (!values.email.trim()) next.email = "이메일을 입력하세요.";
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email.trim())) next.email = "이메일 형식이 올바르지 않습니다.";
    if (!values.phone.trim()) next.phone = "연락처를 입력하세요.";
    else if (!/^[0-9-]+$/.test(values.phone.trim())) next.phone = "숫자와 하이픈(-)만 입력하세요.";
    const ms = values.memberships;
    if (!ms.length && !isOwnerTarget && !values.developer) next.memberships = "소속 지점을 하나 이상 추가하세요.";
    else if (ms.some((m) => m.branch_id == null)) next.memberships = "지점을 선택하세요.";
    else if (new Set(ms.map((m) => m.branch_id)).size !== ms.length) next.memberships = "같은 지점을 두 번 추가할 수 없습니다.";
    else if (ms.length && ms.filter((m) => m.is_primary).length !== 1) next.memberships = "주 소속 지점을 하나 지정하세요.";
    const file = photo[0];
    if (file && !IMAGE_TYPES.includes(file.type)) next.photo = "jpg, png, webp 이미지만 올릴 수 있습니다.";
    else if (file && file.size > MAX_IMAGE) next.photo = "10MB 이하 파일만 올릴 수 있습니다.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async () => {
    if (!validate()) {
      setFormError("입력값을 확인하세요. 표시된 항목을 고쳐 주세요.");
      return;
    }
    const deactivating = !isNew && staff.is_active && !values.is_active;
    if (deactivating) {
      const ok = await Modal.confirm({
        title: `${staff.name}님을 비활성화할까요?`,
        description: "비활성 스태프는 로그인할 수 없습니다. 수업・출석・작성 기록은 그대로 남습니다.",
        confirmTone: "error",
        confirmProps: { children: "비활성화" },
      });
      if (!ok) return;
    }
    if (!isNew && staff.login_allowed && !values.login_allowed) {
      const ok = await Modal.confirm({
        title: "로그인을 끌까요?",
        description: "비밀번호가 지워지고 로그인 중인 세션도 끊깁니다. 다시 켜면 비밀번호 설정 링크를 새로 보냅니다.",
        confirmTone: "error",
        confirmProps: { children: "로그인 끄기" },
      });
      if (!ok) return;
    }
    const body = {
      name: nfc(values.name.trim()),
      nickname: nfc(values.nickname.trim()),
      email: nfc(values.email.trim()),
      phone: values.phone.trim(),
      color: values.color || null,
      login_allowed: values.login_allowed,
      developer: values.developer,
      memberships: values.memberships,
    };
    setSaving(true);
    setFormError(null);
    let saved;
    try {
      ({ data: saved } = isNew
        ? await api("/api/staff", { method: "POST", body })
        : await api(`/api/staff/${staff.id}`, { method: "PUT", body }));
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setFormError(err.message);
      setSaving(false);
      return;
    }
    // 여기부터는 스태프가 저장된 상태. 사진・상태 변경이 실패하면 수정 화면으로 남겨 다시 시도하게 한다.
    const mailSent = saved.mail_sent;
    try {
      if (photo[0]) {
        const form = new FormData();
        form.append("file", photo[0]);
        ({ data: saved } = await api(`/api/staff/${saved.id}/profile-image`, { method: "POST", body: form }));
      }
      if (!isNew && staff.is_active !== values.is_active) {
        ({ data: saved } = await api(`/api/staff/${saved.id}/status`, {
          method: "PATCH",
          body: { is_active: values.is_active },
        }));
      }
    } catch (err) {
      setFormError(`정보는 저장했지만 ${photo[0] ? "사진" : "상태"}을 저장하지 못했습니다: ${err.message}`);
      setSaving(false);
      onChanged?.();
      return;
    }
    setSaving(false);
    onSaved({ ...saved, mail_sent: mailSent }, isNew);
  };

  const resendLink = async () => {
    setSending(true);
    setLinkNote(null);
    try {
      const { data } = await api(`/api/staff/${staff.id}/password-setup-link`, { method: "POST" });
      setLinkNote(
        data.mail_sent
          ? { tone: "success", title: "비밀번호 설정 링크를 메일로 다시 보냈습니다." }
          : { tone: "warning", title: NO_MAIL },
      );
    } catch (err) {
      setLinkNote({ tone: "error", title: err.message });
    } finally {
      setSending(false);
    }
  };

  const canResend = !isNew && staff.login_allowed && !staff.has_password && staff.is_active && values.login_allowed;
  const knownColor = STAFF_COLORS.some((c) => c.hex === values.color.toLowerCase());
  const swatches = [
    { hex: "", label: "없음" },
    ...STAFF_COLORS,
    ...(values.color && !knownColor ? [{ hex: values.color, label: values.color }] : []),
  ];

  return (
    <Modal
      open
      // 확인 버튼을 눌러도 DS Modal이 바로 닫지 않게 한다: 저장이 끝나면 onSaved에서 닫는다
      onClose={(why) => why !== "confirm" && onClose()}
      title={isNew ? "스태프 등록" : "스태프 수정"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}

        <div className="staff-photo">
          <Avatar size="xl" name={values.name || "?"} src={preview ?? staff?.profile_image_url ?? undefined} />
          <FileField
            label="프로필 사진"
            accept=".jpg,.jpeg,.png,.webp"
            hint="jpg · png · webp, 10MB 이하"
            value={photo}
            onChange={(files) => {
              setPhoto(files);
              setErrors((s) => ({ ...s, photo: undefined, file: undefined }));
            }}
            error={errors.photo ?? errors.file}
          />
        </div>

        <TextField label="성명" value={values.name} onValueChange={set("name")} error={errors.name} limit={50} required />
        <TextField
          label="닉네임"
          value={values.nickname}
          onValueChange={set("nickname")}
          error={errors.nickname}
          hint="코치 호칭 등"
          limit={50}
        />
        <TextField
          label="이메일"
          type="email"
          value={values.email}
          onValueChange={set("email")}
          error={errors.email}
          hint={isOwnerTarget ? "원장 이메일은 학원 관리 시스템의 학원 이메일입니다(여기서 바꿀 수 없음)" : "로그인 ID"}
          placeholder="hong@example.com"
          readOnly={isOwnerTarget}
          required
        />
        <TextField
          label="연락처"
          type="tel"
          inputMode="tel"
          value={values.phone}
          onValueChange={(v) => set("phone")(v.replace(/[^0-9-]/g, ""))}
          error={errors.phone}
          placeholder="010-1234-5678"
          required
        />

        {isOwner && !isOwnerTarget && (
          <Switch
            label="개발자"
            description="원장처럼 모든 지점・모든 메뉴에 접근합니다. 소속 지점 없이 둘 수 있습니다."
            checked={values.developer}
            onChange={set("developer")}
          />
        )}

        <FieldGroup
          label="소속 지점・역할"
          description={
            isOwnerTarget
              ? "원장은 소속과 관계없이 모든 지점에 접근합니다."
              : values.developer
                ? "개발자는 소속과 관계없이 모든 지점에 접근합니다. 소속은 선택입니다."
                : "지점마다 역할을 정하고, 로그인 시 처음 보일 주 소속을 하나 고릅니다."
          }
          error={errors.memberships}
        >
          <div className="ds-stack ds-stack--item">
            {values.memberships.map((m, i) => (
              <div key={i} className="staff-membership">
                <Dropdown
                  aria-label="지점"
                  className="staff-membership__branch"
                  options={branchChoices.map((o) => ({
                    ...o,
                    disabled: values.memberships.some((x, j) => j !== i && String(x.branch_id) === o.value),
                  }))}
                  value={m.branch_id == null ? undefined : String(m.branch_id)}
                  placeholder="지점 선택"
                  onChange={(v) => updateMembership(i, { branch_id: Number(v) })}
                />
                <Dropdown
                  aria-label="역할"
                  className="staff-membership__role"
                  options={roleOptions(m.branch_id)}
                  value={m.role}
                  onChange={(v) => updateMembership(i, { role: v })}
                />
                <Radio
                  name="staff-primary"
                  value={String(i)}
                  label="주 소속"
                  checked={m.is_primary}
                  onChange={() => updateMembership(i, { is_primary: true })}
                />
                <IconButton icon={LuTrash2} label="소속 지점 삭제" size="sm" onClick={() => removeMembership(i)} />
              </div>
            ))}
            <div>
              <Button
                size="sm"
                variant="secondary"
                icon={LuPlus}
                onClick={addMembership}
                disabled={values.memberships.length >= branchChoices.length}
              >
                지점 추가
              </Button>
            </div>
          </div>
        </FieldGroup>

        <FieldGroup label="표시 색상" description="코치인 경우 수업시간표・일정 캘린더에서 쓰는 색" error={errors.color}>
          <div className="staff-swatches" role="radiogroup" aria-label="표시 색상">
            {swatches.map((c) => {
              const selected = values.color.toLowerCase() === c.hex.toLowerCase();
              return (
                <button
                  key={c.hex || "none"}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={c.label}
                  title={c.label}
                  className={`staff-swatch${c.hex ? "" : " staff-swatch--none"}${selected ? " is-selected" : ""}`}
                  style={c.hex ? { background: c.hex } : undefined}
                  onClick={() => set("color")(c.hex)}
                >
                  {selected && <LuCheck size={16} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </FieldGroup>

        <div className="ds-stack ds-stack--item">
          <Switch
            label="로그인 허용"
            description={
              isSelf
                ? "자기 자신의 로그인은 끌 수 없습니다."
                : values.login_allowed
                  ? "저장하면 이메일로 비밀번호 설정 링크(24시간 유효)를 보냅니다. 관리자는 비밀번호를 정하거나 볼 수 없습니다."
                  : "끄면 로그인 없이 등록만 됩니다."
            }
            checked={values.login_allowed}
            onChange={set("login_allowed")}
            disabled={isSelf}
          />
          {errors.login_allowed && <Banner tone="error" title={errors.login_allowed} />}
          {canResend && (
            <div className="staff-resend">
              <span>비밀번호가 아직 설정되지 않았습니다. 링크가 만료되었으면 다시 보냅니다.</span>
              <Button size="sm" variant="outline" icon={LuSend} loading={sending} onClick={resendLink}>
                설정 링크 재발송
              </Button>
            </div>
          )}
          {linkNote && <Banner tone={linkNote.tone} title={linkNote.title} />}
        </div>

        {!isNew && (
          <Switch
            label="활성화"
            description={isSelf ? "자기 자신은 비활성화할 수 없습니다." : "끄면 로그인할 수 없고 기존 기록은 남습니다."}
            checked={values.is_active}
            onChange={set("is_active")}
            disabled={isSelf}
          />
        )}
      </div>
    </Modal>
  );
}
