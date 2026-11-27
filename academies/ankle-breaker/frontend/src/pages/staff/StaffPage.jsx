import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { LuPlus } from "react-icons/lu";
import {
  Avatar,
  Banner,
  Button,
  Dropdown,
  EmptyState,
  FilterBar,
  Loading,
  SectionTitle,
  Switch,
  Tag,
  TextField,
  formatTel,
  nfc,
  useToast,
} from "../../design-system";
import { ROLE_LABELS, isSuperRole } from "../../constants/menus";
import { useAuth } from "../../hooks/useAuth";
import { api } from "../../utils/api";
import StaffFormModal from "./StaffFormModal";
import StaffInfoModal from "./StaffInfoModal";
import { mailToast } from "./staffMail";
import "./StaffPage.css";

const ROLE_OPTIONS = [
  { value: "all", label: "전체 역할" },
  ...Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label })),
];

/** 설정 > 스태프 관리 (docs/specs/03_STAFF.md) */
export default function StaffPage() {
  const toast = useToast();
  const { session, refreshSession } = useAuth();
  const isOwner = isSuperRole(session.user.role); // 원장・개발자: 원장・개발자 계정과 지점장・개발자 지정을 다룬다
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const roleFilter = params.get("role") ?? "all";
  const includeInactive = params.get("inactive") === "1";

  const [rows, setRows] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [editing, setEditing] = useState(null); // null | {} (등록) | staff (수정)
  const [viewing, setViewing] = useState(null); // 원장 카드(원장이 아닌 사용자가 열 때)
  const [reloadKey, setReloadKey] = useState(0);
  const load = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    let alive = true;
    api(`/api/staff${includeInactive ? "?include_inactive=true" : ""}`)
      .then(({ data, meta }) => {
        if (!alive) return;
        setRows(data);
        setBranches(meta?.branches ?? []);
        setLoadError(null);
      })
      .catch((err) => alive && setLoadError(err.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [includeInactive, reloadKey]);

  const setParam = (key, value) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  const groups = useMemo(
    () => buildGroups(rows, branches, nfc(query.trim()).toLowerCase(), roleFilter),
    [rows, branches, query, roleFilter],
  );

  const open = (s) => {
    if (isSuperRole(s.role) && !isOwner) setViewing(s);
    else setEditing(s);
  };

  const filtered = query.trim() || roleFilter !== "all";

  return (
    <div className="ds-stack ds-stack--section">
      <div className="ds-stack ds-stack--card">
        <FilterBar
          search={
            <TextField
              type="search"
              aria-label="스태프 검색"
              placeholder="이름 · 닉네임 · 이메일 · 연락처"
              value={query}
              onValueChange={(v) => setParam("q", v)}
            />
          }
          actions={
            <Button variant="primary" icon={LuPlus} onClick={() => setEditing({})}>
              스태프 등록
            </Button>
          }
        >
          <Dropdown
            aria-label="역할"
            options={ROLE_OPTIONS}
            value={roleFilter}
            onChange={(v) => setParam("role", v === "all" ? "" : v)}
          />
          <Switch label="비활성 포함" checked={includeInactive} onChange={(on) => setParam("inactive", on ? "1" : "")} />
        </FilterBar>
        {loadError && <Banner tone="error" title={loadError} action={{ label: "다시 시도", onClick: load }} />}
      </div>

      {loading ? (
        <Loading loading type="spinner" />
      ) : groups.length === 0 ? (
        <EmptyState
          kind={filtered ? "no-result" : "empty"}
          title={filtered ? "조건에 맞는 스태프가 없습니다" : "등록된 스태프가 없습니다"}
        />
      ) : (
        groups.map((g) => (
          <section key={g.key} className="ds-stack ds-stack--item" aria-label={g.name}>
            <SectionTitle
              title={g.name}
              meta={
                <span className="staff-group__meta">
                  {g.inactive && (
                    <Tag size="sm" tone="gray">
                      비활성 지점
                    </Tag>
                  )}
                  {g.isHead && (
                    <Tag size="sm" tone="secondary">
                      본점
                    </Tag>
                  )}
                  {g.items.length}명
                </span>
              }
            />
            {g.items.length ? (
              <div className="staff-grid">
                {g.items.map(({ staff, role, isPrimary }) => (
                  <StaffCard
                    key={staff.id}
                    staff={staff}
                    role={role}
                    showPrimary={isPrimary && staff.memberships.length > 1}
                    onClick={() => open(staff)}
                  />
                ))}
              </div>
            ) : (
              <p className="staff-group__empty">이 지점에 표시할 스태프가 없습니다.</p>
            )}
          </section>
        ))
      )}

      {editing && (
        <StaffFormModal
          staff={editing.id ? editing : null}
          branches={branches}
          isOwner={isOwner}
          onClose={() => setEditing(null)}
          onChanged={load}
          onSaved={(saved, isNew) => {
            setEditing(null);
            toast({ tone: "success", message: isNew ? `${saved.name}님을 등록했습니다.` : "저장했습니다." });
            mailToast(toast, saved.mail_sent);
            load();
            // 내 정보를 고쳤으면 오른쪽 위 이름 등 세션 정보도 다시 받는다
            if (saved.is_self) refreshSession();
          }}
        />
      )}
      {viewing && <StaffInfoModal staff={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}

function StaffCard({ staff, role, showPrimary, onClick }) {
  const flags = [
    !staff.is_active && { label: "비활성", tone: "gray" },
    staff.is_active && staff.login_allowed && !staff.has_password && { label: "비밀번호 미설정", tone: "warning" },
    !staff.login_allowed && { label: "로그인 없음", tone: "gray" },
  ].filter(Boolean);

  return (
    <button type="button" className={`staff-card${staff.is_active ? "" : " is-inactive"}`} onClick={onClick}>
      <Avatar size="xl" name={staff.name} src={staff.profile_image_url ?? undefined} />
      <span className="staff-card__body">
        <span className="staff-card__title">
          {staff.color && <span className="staff-card__color" style={{ background: staff.color }} aria-hidden="true" />}
          <span className="staff-card__name">{staff.name}</span>
          {staff.nickname && <span className="staff-card__nickname">{staff.nickname}</span>}
        </span>
        <span className="staff-card__tags">
          <Tag size="sm" tone={role === "owner" ? "primary" : role === "developer" ? "purple" : role === "branch_manager" ? "secondary" : "neutral"}>
            {ROLE_LABELS[role] ?? role}
          </Tag>
          {showPrimary && (
            <Tag size="sm" tone="blue">
              주 소속
            </Tag>
          )}
          {flags.map((f) => (
            <Tag key={f.label} size="sm" tone={f.tone}>
              {f.label}
            </Tag>
          ))}
        </span>
        <span className="staff-card__meta">{staff.phone ? formatTel(staff.phone) : "연락처 없음"}</span>
        <span className="staff-card__meta">{staff.email}</span>
      </span>
    </button>
  );
}

/**
 * 맨 위 묶음: 원장(학원 관리 시스템이 정한 한 명)과 개발자 — 지점과 관계없이 모든 지점에 접근한다.
 * 그 아래 지점별 묶음: 여러 지점 소속은 그룹마다 그 지점의 역할로 나온다.
 */
function buildGroups(rows, branches, q, roleFilter) {
  const matches = (s) =>
    !q ||
    [s.name, s.nickname, s.email].some((v) => v && nfc(v).toLowerCase().includes(q)) ||
    (s.phone && q.replace(/-/g, "") && s.phone.includes(q.replace(/-/g, "")));
  const visible = rows.filter(matches);
  const byName = (a, b) => a.staff.name.localeCompare(b.staff.name, "ko");
  const supers = visible
    .filter((s) => isSuperRole(s.role))
    .map((s) => ({ staff: s, role: s.role, isPrimary: false }))
    .sort((a, b) => (a.role === "owner" ? -1 : b.role === "owner" ? 1 : byName(a, b)))
    .filter((it) => roleFilter === "all" || it.role === roleFilter);

  const list = branches.map((b) => ({ key: `b${b.id}`, id: b.id, name: b.name, isHead: b.is_head, inactive: false }));
  // 비활성 지점에 남은 소속도 따로 묶는다(소속을 정리할 수 있게)
  for (const s of visible) {
    for (const m of s.memberships) {
      if (!m.branch_active && !list.some((g) => g.id === m.branch_id)) {
        list.push({ key: `b${m.branch_id}`, id: m.branch_id, name: m.branch_name, isHead: false, inactive: true });
      }
    }
  }

  const groups = list.map((g) => {
    const members = visible
      .filter((s) => !isSuperRole(s.role))
      .flatMap((s) => {
        const m = s.memberships.find((x) => x.branch_id === g.id);
        return m ? [{ staff: s, role: m.role, isPrimary: m.is_primary }] : [];
      })
      .sort(byName);
    const items = members.filter((it) => roleFilter === "all" || it.role === roleFilter);
    return { ...g, items };
  });

  const orphans = visible
    .filter((s) => !isSuperRole(s.role) && s.memberships.length === 0)
    .map((s) => ({ staff: s, role: s.role, isPrimary: false }))
    .filter((it) => roleFilter === "all" || it.role === roleFilter);
  if (orphans.length) groups.push({ key: "none", name: "소속 지점 없음", items: orphans.sort(byName) });

  if (supers.length) groups.unshift({ key: "super", name: "원장 · 개발자", isSuper: true, items: supers });
  const filtering = q || roleFilter !== "all";
  return filtering ? groups.filter((g) => g.items.length) : groups;
}
