import { LuMap, LuPhone } from "react-icons/lu";
import { Banner, Button, Card, EmptyState, List, ListItem, SkeletonPreset } from "../../design-system";
import { useApiData } from "../../hooks/useApiData";
import { fullAddress } from "../../utils/format";
import { groupRules, tel } from "./ShuttleUtils";

/** 안전수칙 목록(카테고리별, 번호는 전체 순서) */
export function RulesList({ rules }) {
  return (
    <div className="ds-stack ds-stack--card">
      {groupRules(rules).map((g) => (
        <Card key={g.category} title={g.category}>
          <ol className="shu-rules">
            {g.rules.map((r) => (
              <li key={r.id} className="shu-rule">
                <span className="shu-rule__no">{r.no}</span>
                <span className="ds-stack ds-stack--text">
                  <span className="shu-strong">{r.title}</span>
                  <span className="shu-rule__text">{r.content}</span>
                </span>
              </li>
            ))}
          </ol>
        </Card>
      ))}
    </div>
  );
}

/** 안전수칙 탭 (04, 조회만) */
export function SafetyRulesTab() {
  const res = useApiData("/api/coach/shuttle/safety-rules");
  if (res.error) return <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />;
  if (!res.data) return <SkeletonPreset preset="card" rows={6} />;
  if (!res.data.length) return <EmptyState size="sm" title="등록된 안전수칙이 없습니다." description="차량 관리에서 안전수칙을 등록합니다." />;
  return (
    <div className="ds-stack ds-stack--item">
      <p className="shu-hint">운행 전 운행 화면의 「안전수칙 확인」으로 확인 기록을 남깁니다.</p>
      <RulesList rules={res.data} />
    </div>
  );
}

/** 정비업체 탭 (04, 조회만): 전화 버튼, 지도는 새 창 */
export function ShopsTab() {
  const res = useApiData("/api/coach/shuttle/shops");
  if (res.error) return <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />;
  if (!res.data) return <SkeletonPreset preset="list" rows={4} />;
  return (
    <List variant="cards" empty={<EmptyState size="sm" title="등록된 정비업체가 없습니다." description="차량 관리에서 정비업체를 등록합니다." />}>
      {res.data.map((s) => (
        <ListItem
          key={s.id}
          title={s.name}
          subtitle={[s.phone ? tel(s.phone) : null, fullAddress(s.address, s.address_detail), s.note].filter(Boolean).join(" · ") || "-"}
          trailing={
            <span className="shu-inline">
              {s.phone && <Button variant="outline" icon={LuPhone} iconPosition="only" href={`tel:${s.phone}`} aria-label={`${s.name} 전화`} />}
              {s.map_url && (
                <Button variant="outline" icon={LuMap} iconPosition="only" href={s.map_url} target="_blank" rel="noopener noreferrer" aria-label={`${s.name} 지도 (새 창)`} />
              )}
            </span>
          }
        />
      ))}
    </List>
  );
}
