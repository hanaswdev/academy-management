import { useEffect, useState } from "react";
import { Banner, Checkbox, EmptyState, Loading, Modal, useToast } from "../../design-system";
import { ROLE_LABELS } from "../../constants/menus";
import { api } from "../../utils/api";

/** 메뉴 하나에 접근할 스태프 고르기 (현재 지점 소속, 원장 제외). 02_MENUS.md 메뉴 권한 관리 */
export default function MenuStaffModal({ menuId, menuName, onClose }) {
  const toast = useToast();
  const [staff, setStaff] = useState(null);
  const [checked, setChecked] = useState(new Set());
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    api(`/api/menu-permissions/menus/${menuId}`)
      .then(({ data }) => {
        if (!alive) return;
        setStaff(data.staff);
        setChecked(new Set(data.staff_ids));
      })
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [menuId]);

  const toggle = (id, on) =>
    setChecked((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const { data } = await api(`/api/menu-permissions/menus/${menuId}`, {
        method: "PUT",
        body: { staff_ids: [...checked] },
      });
      toast({ tone: "success", message: `${menuName} 권한을 저장했습니다. (부여 ${data.granted.length} · 해제 ${data.revoked.length})` });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const ready = staff !== null;

  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={`${menuName} 권한`}
      description="이 지점에서 이 메뉴를 쓸 스태프를 고릅니다. 원장은 늘 모든 메뉴에 접근합니다. 메뉴 관리 권한은 원장이 매니저・지점장에게만 줄 수 있습니다."
      size="sm"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: "저장", loading: saving, disabled: !ready || !staff.length }}
    >
      <div className="ds-stack">
        {error && <Banner tone="error" title={error} />}
        {!ready && !error && <Loading loading type="spinner" />}
        {ready && !staff.length && (
          <EmptyState size="sm" title="이 지점에 소속된 스태프가 없습니다" description="스태프 관리에서 먼저 등록하세요." />
        )}
        {ready &&
          staff.map((s) => (
            <Checkbox
              key={s.id}
              checked={checked.has(s.id)}
              disabled={!!s.locked}
              onChange={(on) => toggle(s.id, on)}
              label={s.nickname ? `${s.name} (${s.nickname})` : s.name}
              description={[ROLE_LABELS[s.branch_role] ?? s.branch_role, s.locked].filter(Boolean).join(" · ")}
            />
          ))}
      </div>
    </Modal>
  );
}
