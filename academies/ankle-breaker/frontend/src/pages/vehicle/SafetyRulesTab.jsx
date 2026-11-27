import { useMemo, useState } from "react";
import { LuArrowDown, LuArrowUp, LuPlus } from "react-icons/lu";
import { Banner, Button, IconButton, SectionTitle, Status, Switch, Table, useToast } from "../../design-system";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import { formatDate } from "../../utils/format";
import SafetyRuleFormModal from "./SafetyRuleFormModal";

/** 묶음: 카테고리 순서는 그 카테고리 첫 항목의 순서(order) */
function groupRules(rules) {
  const groups = [];
  const byName = new Map();
  for (const r of rules) {
    let g = byName.get(r.category);
    if (!g) {
      g = { category: r.category, items: [] };
      byName.set(r.category, g);
      groups.push(g);
    }
    g.items.push(r);
  }
  return groups;
}

/** 안전수칙 탭 (학원 공통): 카테고리별로 묶어 보이고, 같은 카테고리 안에서 순서를 바꾼다 */
export default function SafetyRulesTab() {
  const toast = useToast();
  const [includeInactive, setIncludeInactive] = useState(false);
  // 순서는 전체 목록 기준이라 늘 비활성 포함으로 받고 화면에서 거른다
  const res = useApiData("/api/vehicle/safety-rules?include_inactive=true");
  const all = useMemo(() => res.data ?? [], [res.data]);
  const shown = includeInactive ? all : all.filter((r) => r.is_active);
  const groups = groupRules(shown);
  const [editing, setEditing] = useState(null);
  const [moving, setMoving] = useState(false);

  const move = async (rule, dir) => {
    const same = all.filter((r) => r.category === rule.category);
    const i = same.findIndex((r) => r.id === rule.id);
    const other = same[i + dir];
    if (!other) return;
    const ids = all.map((r) => r.id);
    const a = ids.indexOf(rule.id);
    const b = ids.indexOf(other.id);
    [ids[a], ids[b]] = [ids[b], ids[a]];
    setMoving(true);
    try {
      await api("/api/vehicle/safety-rules/order", { method: "PUT", body: { ids } });
      res.reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    } finally {
      setMoving(false);
    }
  };

  const columns = (group) => [
    { key: "title", label: "항목", width: "20%", render: (r) => <span className={r.is_active ? "vehicle-strong" : "vehicle-dim"}>{r.title}</span> },
    { key: "content", label: "내용", wrap: true, render: (r) => <span className={r.is_active ? undefined : "vehicle-dim"}>{r.content}</span> },
    {
      key: "is_active",
      label: "상태",
      render: (r) => (r.is_active ? <Status tone="success">활성</Status> : <Status tone="gray">비활성</Status>),
    },
    { key: "created_at", label: "등록일", render: (r) => formatDate(r.created_at) },
    {
      key: "actions",
      label: "",
      align: "right",
      render: (r) => {
        const i = group.items.indexOf(r);
        return (
          <span className="vehicle-actions">
            <IconButton icon={LuArrowUp} size="sm" label={`${r.title} 위로`} disabled={moving || i === 0} onClick={() => move(r, -1)} />
            <IconButton
              icon={LuArrowDown}
              size="sm"
              label={`${r.title} 아래로`}
              disabled={moving || i === group.items.length - 1}
              onClick={() => move(r, 1)}
            />
            <Button size="sm" variant="ghost" onClick={() => setEditing(r)}>
              수정
            </Button>
          </span>
        );
      },
    },
  ];

  return (
    <div className="ds-stack ds-stack--section">
      <div className="vehicle-bar">
        <span className="vehicle-bar__note">전 지점 공통 · 코치는 셔틀 화면에서 봅니다</span>
        <span className="vehicle-toolbar">
          <Switch label="비활성 포함" checked={includeInactive} onChange={setIncludeInactive} />
          <Button variant="primary" icon={LuPlus} onClick={() => setEditing({})}>
            안전수칙 등록
          </Button>
        </span>
      </div>
      {res.error && <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      {!res.loading && groups.length === 0 && (
        <Table label="안전수칙" columns={columns({ items: [] })} rows={[]} empty="등록된 안전수칙이 없습니다." />
      )}
      {groups.map((g) => (
        <section key={g.category} className="ds-stack ds-stack--item" aria-label={g.category}>
          <SectionTitle title={g.category} meta={`${g.items.length}개`} />
          <Table label={`${g.category} 안전수칙`} columns={columns(g)} rows={g.items} rowKey={(r) => r.id} />
        </section>
      ))}
      {editing && (
        <SafetyRuleFormModal
          rule={editing.id ? editing : null}
          categories={[...new Set(all.map((r) => r.category))]}
          onClose={() => setEditing(null)}
          onSaved={(_, isNew) => {
            setEditing(null);
            toast({ tone: "success", message: isNew ? "안전수칙을 등록했습니다." : "저장했습니다." });
            res.reload();
          }}
        />
      )}
    </div>
  );
}
