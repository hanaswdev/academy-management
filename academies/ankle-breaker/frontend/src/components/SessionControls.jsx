import { LuLogOut } from "react-icons/lu";
import { Button, Dropdown, IconButton } from "../design-system";
import { ROLE_LABELS } from "../constants/menus";
import { useAuth } from "../hooks/useAuth";

/** 오른쪽 위: 지점 선택(지점이 둘 이상일 때) · 사용자 이름 · 로그아웃 (ANKLE-BREAKER.md §4) */
export default function SessionControls({ compact = false }) {
  const { session, logout, switchBranch } = useAuth();
  const { user, branches, currentBranchId } = session;
  const name = user.nickname || user.name;
  const role = ROLE_LABELS[user.role] ?? user.role;

  return (
    <div className="session-controls">
      {branches.length > 1 && (
        <Dropdown
          size="sm"
          aria-label="지점"
          options={branches.map((b) => ({ value: String(b.id), label: b.name }))}
          value={currentBranchId == null ? undefined : String(currentBranchId)}
          onChange={(v) => switchBranch(Number(v))}
        />
      )}
      {!compact && (
        <span className="session-controls__user">
          <strong>{name}</strong> · {role}
        </span>
      )}
      {compact ? (
        <IconButton icon={LuLogOut} label="로그아웃" onClick={logout} />
      ) : (
        <Button size="sm" variant="outline" onClick={logout}>
          로그아웃
        </Button>
      )}
    </div>
  );
}
