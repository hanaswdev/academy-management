import { Link } from "react-router-dom";
import { HiOutlineQuestionMarkCircle } from "react-icons/hi2";
import EmptyState from "../components/common/EmptyState";

export default function NotFoundPage() {
  return (
    <EmptyState
      icon={HiOutlineQuestionMarkCircle}
      title="페이지를 찾을 수 없습니다"
      description="주소가 올바른지 확인하세요."
      action={<Link to="/academies">학원 목록으로</Link>}
    />
  );
}
