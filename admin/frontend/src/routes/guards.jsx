import { Navigate, Outlet, useLocation } from "react-router-dom";
import EmptyState from "../components/common/EmptyState";
import Button from "../components/ui/Button";
import Spinner from "../components/ui/Spinner";
import useAuth from "../hooks/useAuth";

function FullScreenSpinner() {
  return (
    <div className="page-spinner" style={{ minHeight: "100vh" }}>
      <Spinner size={24} label="불러오는 중" />
    </div>
  );
}

/** Session check failed for a temporary reason (network, 5xx). Not a logout: offer a retry. */
function SessionCheckFailed() {
  const { restore } = useAuth();
  return (
    <div className="page-spinner" style={{ minHeight: "100vh" }}>
      <EmptyState
        title="서버에 연결할 수 없습니다"
        description="네트워크 상태를 확인한 뒤 다시 시도하세요."
        action={
          <Button variant="default" onClick={restore}>
            다시 시도
          </Button>
        }
      />
    </div>
  );
}

export function ProtectedRoute() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === "loading") return <FullScreenSpinner />;
  if (status === "error") return <SessionCheckFailed />;
  if (status === "anon") return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

export function GuestRoute() {
  const { status } = useAuth();
  if (status === "loading") return <FullScreenSpinner />;
  if (status === "error") return <SessionCheckFailed />;
  if (status === "authed") return <Navigate to="/academies" replace />;
  return <Outlet />;
}
