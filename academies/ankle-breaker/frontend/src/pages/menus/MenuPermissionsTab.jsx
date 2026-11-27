import { Fragment, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LuRotateCcw, LuUsers } from "react-icons/lu";
import { Banner, Button, Checkbox, EmptyState, Loading, Modal, ScrollArea, useToast } from "../../design-system";
import { ROLE_LABELS } from "../../constants/menus";
import { useMenus } from "../../context/MenuContext.jsx";
import { api } from "../../utils/api";
import { lucideIcon } from "../../utils/icons";

const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));

function toGrantSets(data) {
  return Object.fromEntries(data.staff.map((s) => [s.id, new Set(data.grants[String(s.id)] ?? [])]));
}

/** 메뉴 관리 > 권한: 가로 스태프 × 세로 카테고리/메뉴 체크박스 매트릭스 (현재 지점) */
export default function MenuPermissionsTab({ branchId }) {
  const toast = useToast();
  const navigate = useNavigate();
  const staffPath = useMenus().menus.find((m) => m.code === "settings_staff")?.path;
  const [data, setData] = useState(null);
  const [original, setOriginal] = useState({}); // staffId → Set(menuId)
  const [grants, setGrants] = useState({});
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    api("/api/menu-permissions")
      .then(({ data }) => {
        if (!alive) return;
        const sets = toGrantSets(data);
        setData(data);
        setOriginal(sets);
        setGrants(sets);
        setLoadError(null);
      })
      .catch((err) => alive && setLoadError(err.message));
    return () => {
      alive = false;
    };
  }, [branchId, reloadKey]);

  const categories = useMemo(() => {
    const list = [];
    const byName = new Map();
    for (const m of data?.menus ?? []) {
      let c = byName.get(m.category);
      if (!c) {
        c = { name: m.category, menus: [] };
        byName.set(m.category, c);
        list.push(c);
      }
      c.menus.push(m);
    }
    return list;
  }, [data]);
  const allMenuIds = useMemo(() => (data?.menus ?? []).map((m) => m.id), [data]);

  const dirtyStaff = (data?.staff ?? []).filter((s) => !sameSet(grants[s.id], original[s.id]));

  // 위임 규칙 (서버가 다시 확인한다): 원장이 아니면 자기 칸은 못 바꾸고, 메뉴 관리 칸은 원장만 바꾼다.
  // 메뉴 관리 권한은 지점 역할이 매니저・지점장인 스태프에게만 새로 줄 수 있다.
  const editable = (staff, menuId) => {
    const r = data?.rules;
    if (!r) return false;
    if (!r.actor_is_owner && staff.id === r.actor_id) return false;
    if (menuId === r.admin_menu_id) {
      if (!r.actor_is_owner) return false;
      if (!r.admin_roles.includes(staff.role) && !original[staff.id]?.has(menuId)) return false;
    }
    return true;
  };

  const setMany = (staff, menuIds, on) =>
    setGrants((g) => {
      const next = new Set(g[staff.id]);
      menuIds.filter((id) => editable(staff, id)).forEach((id) => (on ? next.add(id) : next.delete(id)));
      return { ...g, [staff.id]: next };
    });
  const anyEditable = (staff, menuIds) => menuIds.some((id) => editable(staff, id));

  const groupState = (staffId, menuIds) => {
    const set = grants[staffId];
    const n = menuIds.filter((id) => set?.has(id)).length;
    return { checked: n > 0 && n === menuIds.length, indeterminate: n > 0 && n < menuIds.length };
  };

  const revert = async () => {
    const ok = await Modal.confirm({
      title: "변경 내용을 되돌릴까요?",
      description: "저장하지 않은 권한 변경이 모두 사라집니다.",
      confirmProps: { children: "되돌리기" },
    });
    if (ok) setGrants(original);
  };

  const save = async () => {
    setSaving(true);
    const failed = [];
    const saved = {};
    for (const s of dirtyStaff) {
      try {
        const { data: res } = await api(`/api/menu-permissions/${s.id}`, {
          method: "PUT",
          body: { menu_ids: [...grants[s.id]] },
        });
        saved[s.id] = new Set(res.menu_ids);
      } catch (err) {
        failed.push(`${s.name}: ${err.message}`);
      }
    }
    setOriginal((o) => ({ ...o, ...saved }));
    setGrants((g) => ({ ...g, ...saved }));
    setSaving(false);
    const ok = Object.keys(saved).length;
    if (ok) toast({ tone: "success", message: `${ok}명의 메뉴 권한을 저장했습니다.` });
    if (failed.length) toast({ tone: "error", message: `저장하지 못했습니다 — ${failed.join(", ")}` });
  };

  if (loadError) {
    return <Banner tone="error" title={loadError} action={{ label: "다시 시도", onClick: () => setReloadKey((k) => k + 1) }} />;
  }
  if (!data) return <Loading loading type="spinner" />;
  if (data.staff.length === 0) {
    return (
      <EmptyState
        icon={LuUsers}
        title="이 지점에 소속된 스태프가 없습니다"
        description="스태프 관리에서 등록하고 이 지점에 소속시키면 권한을 줄 수 있습니다."
        action={{ label: "스태프 관리", variant: "outline", onClick: () => staffPath && navigate(staffPath) }}
      />
    );
  }

  return (
    <div className="ds-stack ds-stack--card">
      <div className="menus-toolbar">
        <span className="menus-toolbar__note">
          {dirtyStaff.length
            ? `변경한 스태프 ${dirtyStaff.length}명 — 저장해야 반영됩니다.`
            : data.rules?.actor_is_owner
              ? "카테고리를 체크하면 하위 메뉴 전체에 권한을 줍니다. 메뉴 관리 권한은 매니저・지점장에게만 줄 수 있습니다. 꺼진 메뉴는 목록에 없습니다."
              : "카테고리를 체크하면 하위 메뉴 전체에 권한을 줍니다. 메뉴 관리 권한과 내 권한은 원장만 바꿀 수 있습니다."}
        </span>
        <div className="menus-toolbar__actions">
          <Button variant="outline" icon={LuRotateCcw} onClick={revert} disabled={!dirtyStaff.length || saving}>
            되돌리기
          </Button>
          <Button variant="primary" onClick={save} disabled={!dirtyStaff.length} loading={saving}>
            저장{dirtyStaff.length ? ` (${dirtyStaff.length}명)` : ""}
          </Button>
        </div>
      </div>

      <ScrollArea axis="both" className="perm-scroll">
        <table className="ds-table ds-table--tint perm-table" aria-label="스태프별 메뉴 권한">
          <thead>
            <tr>
              <th scope="col" className="perm-table__menu">
                메뉴
              </th>
              {data.staff.map((s) => (
                <th
                  key={s.id}
                  scope="col"
                  className={dirtyStaff.includes(s) ? "perm-table__staff is-dirty" : "perm-table__staff"}
                >
                  <span className="perm-staff__name">{s.nickname ? `${s.name}(${s.nickname})` : s.name}</span>
                  <span className="perm-staff__role">
                    {ROLE_LABELS[s.role] ?? s.role}
                    {dirtyStaff.includes(s) && " · 변경됨"}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="perm-row--all">
              <th scope="row" className="perm-table__menu">
                전체 메뉴
              </th>
              {data.staff.map((s) => (
                <td key={s.id} className="perm-cell">
                  <Checkbox
                    aria-label={`${s.name} 전체 메뉴`}
                    {...groupState(s.id, allMenuIds)}
                    disabled={!anyEditable(s, allMenuIds)}
                    onChange={(on) => setMany(s, allMenuIds, on)}
                  />
                </td>
              ))}
            </tr>
            {categories.map((c) => {
              const ids = c.menus.map((m) => m.id);
              return (
                <Fragment key={c.name}>
                  <tr className="perm-row--cat">
                    <th scope="row" className="perm-table__menu">
                      {c.name}
                    </th>
                    {data.staff.map((s) => (
                      <td key={s.id} className="perm-cell">
                        <Checkbox
                          aria-label={`${s.name} ${c.name} 카테고리 전체`}
                          {...groupState(s.id, ids)}
                          disabled={!anyEditable(s, ids)}
                          onChange={(on) => setMany(s, ids, on)}
                        />
                      </td>
                    ))}
                  </tr>
                  {c.menus.map((m) => {
                    const Icon = lucideIcon(m.icon);
                    return (
                      <tr key={m.id}>
                        <th scope="row" className="perm-table__menu perm-table__menu--item">
                          <span className="perm-menu">
                            <Icon size={16} aria-hidden="true" />
                            {m.name}
                          </span>
                        </th>
                        {data.staff.map((s) => (
                          <td key={s.id} className="perm-cell">
                            <Checkbox
                              aria-label={`${s.name} ${m.name}`}
                              checked={grants[s.id]?.has(m.id) ?? false}
                              disabled={!editable(s, m.id)}
                              onChange={(on) => setMany(s, [m.id], on)}
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </ScrollArea>
    </div>
  );
}
