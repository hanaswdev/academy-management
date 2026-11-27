import { Avatar, DescriptionList, Link, Modal, formatTel } from "../../design-system";
import { formatDate } from "../../utils/format";

/** 원장・개발자 카드 — 원장・개발자가 아닌 사용자에게는 정보만 보여준다(00_COMMON.md §7). */
export default function StaffInfoModal({ staff, onClose }) {
  const label = staff.role === "owner" ? "원장" : "개발자";
  return (
    <Modal
      open
      onClose={onClose}
      title={`${label} 정보`}
      description={`${label} 계정은 원장・개발자만 수정할 수 있습니다.`}
      size="md"
      actions={1}
      onConfirm={onClose}
      confirmProps={{ children: "닫기" }}
    >
      <div className="ds-stack">
        <div className="staff-photo">
          <Avatar size="xl" name={staff.name} src={staff.profile_image_url ?? undefined} />
          <strong className="staff-info__name">{staff.name}</strong>
        </div>
        <DescriptionList
          items={[
            { label: "닉네임", value: staff.nickname || "-" },
            { label: "이메일", value: staff.email },
            { label: "연락처", value: staff.phone ? <Link href={`tel:${staff.phone}`} tone="neutral">{formatTel(staff.phone)}</Link> : "-" },
            { label: "역할", value: `${label} (전 지점・전 메뉴)` },
            { label: "등록일", value: formatDate(staff.created_at) },
          ]}
        />
      </div>
    </Modal>
  );
}
