import Card, { CardBody } from "../../components/common/Card";
import FormField from "../../components/ui/FormField";
import { Input, Textarea } from "../../components/ui/Input";
import { formatBusinessNo } from "../../utils/format";

export default function AcademyFields({ values, errors, onChange, slugSlot, beforeContact }) {
  const field = (name, label, opts = {}) => (
    <FormField label={label} required={opts.required} hint={opts.hint} error={errors[name]} full={opts.full}>
      {(p) =>
        opts.textarea ? (
          <Textarea {...p} value={values[name]} onChange={(e) => onChange(name, e.target.value)} rows={4} />
        ) : (
          <Input
            {...p}
            type={opts.type || "text"}
            mono={opts.mono}
            value={values[name]}
            placeholder={opts.placeholder}
            inputMode={opts.inputMode}
            onChange={(e) => onChange(name, opts.format ? opts.format(e.target.value) : e.target.value)}
          />
        )
      }
    </FormField>
  );

  return (
    <>
      <Card title="기본 정보">
        <CardBody>
          <div className="form-grid">
            {field("name", "학원명", { required: true })}
            {slugSlot}
            {field("business_no", "사업자 등록번호", {
              required: true,
              mono: true,
              placeholder: "000-00-00000",
              inputMode: "numeric",
              format: formatBusinessNo,
            })}
            {field("sport", "종목", { placeholder: "예: 농구" })}
            {field("representative", "대표자", { required: true })}
          </div>
        </CardBody>
      </Card>
      {beforeContact}
      <Card title="연락처">
        <CardBody>
          <div className="form-grid">
            {field("email", "이메일", { required: true, type: "email" })}
            {field("homepage", "홈페이지", { placeholder: "https://" })}
            {field("phone", "전화번호(유선)", { placeholder: "02-000-0000", inputMode: "tel" })}
            {field("mobile", "전화번호(휴대폰)", { placeholder: "010-0000-0000", inputMode: "tel" })}
            {field("kakao_channel_profile_id", "카카오 발신 프로필 ID(pfId)", { placeholder: "솔라피의 KA01PF로 시작하는 값" })}
            {field("sms_sender_number", "문자 발신번호", { placeholder: "솔라피에 등록한 번호", inputMode: "tel" })}
            {field("address", "주소", { full: true })}
            {field("address_detail", "세부 주소", { full: true, placeholder: "동・호수 등" })}
          </div>
        </CardBody>
      </Card>
      <Card title="메모">
        <CardBody>{field("note", "관리 메모", { textarea: true, full: true })}</CardBody>
      </Card>
    </>
  );
}
