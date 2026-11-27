import { useNavigate } from "react-router-dom";
import { EmptyState } from "../design-system";

export default function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <EmptyState
      kind="no-result"
      title="페이지를 찾을 수 없습니다"
      description="주소 확인 필요"
      action={{ label: "처음으로", onClick: () => navigate("/") }}
    />
  );
}
