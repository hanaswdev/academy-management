import { formatBusinessNo } from "../../utils/format";
import { validBusinessNo } from "../../utils/validators";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const EMPTY_ACADEMY = {
  name: "",
  business_no: "",
  sport: "",
  representative: "",
  phone: "",
  mobile: "",
  email: "",
  homepage: "",
  address: "",
  address_detail: "",
  kakao_channel_profile_id: "",
  sms_sender_number: "",
  note: "",
};

/** Academy API object → form values. */
export function toFormValues(academy) {
  return Object.fromEntries(
    Object.keys(EMPTY_ACADEMY).map((k) => [k, k === "business_no" ? formatBusinessNo(academy[k]) : (academy[k] ?? "")]),
  );
}

/** Quick client-side checks; the server re-validates everything. */
export function validateAcademy(values) {
  const errors = {};
  ["name", "business_no", "representative", "email"].forEach((k) => {
    if (!values[k]?.trim()) errors[k] = "필수 항목입니다.";
  });
  if (values.business_no && !errors.business_no && !validBusinessNo(values.business_no))
    errors.business_no = "유효하지 않은 사업자 등록번호입니다.";
  if (values.email && !errors.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email.trim()))
    errors.email = "이메일 형식이 올바르지 않습니다.";
  if (values.homepage && !/^https?:\/\//i.test(values.homepage.trim()))
    errors.homepage = "http:// 또는 https://로 시작하는 주소를 입력하세요.";
  return errors;
}

export function checkImage(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return "jpg, png, webp 파일만 업로드할 수 있습니다.";
  if (file.size > MAX_IMAGE_BYTES) return "파일 크기는 5MB 이하여야 합니다.";
  return null;
}

export const PASSWORD_RULE = "8자 이상, 영문·숫자·특수문자를 각각 1자 이상 포함해야 합니다.";

export const isValidPassword = (pw) =>
  typeof pw === "string" && pw.length >= 8 && /[A-Za-z]/.test(pw) && /\d/.test(pw) && /[^A-Za-z0-9]/.test(pw);
