import { useState } from "react";
import { LuArrowUpRight } from "react-icons/lu";
import { Banner, Button, Card, EmptyState, LineChart, Loading, Modal, Tag, useToast } from "../../design-system";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import { CstPanel } from "./CoachStudentsRecord";

/** 학생별 진도: 과목별 현재 step · score 추이 · 다음 step 체크리스트 · 「다음 step으로」 */
export default function CoachStudentsProgress({ memberId, name, onClose }) {
  const toast = useToast();
  const prog = useApiData(`/api/coach/students/members/${memberId}/progress`);
  const [busy, setBusy] = useState(null);
  const P = prog.data;

  const advance = async (sub) => {
    const ok = await Modal.confirm({
      title: `${sub.next_step.name}(으)로 올릴까요?`,
      description: `${sub.name} 진도를 ${sub.current_step ? `${sub.current_step.name}에서 ` : ""}${sub.next_step.name}(으)로 올립니다.`,
      confirmProps: { children: "다음 step으로" },
    });
    if (!ok) return;
    setBusy(sub.subject_id);
    try {
      await api(`/api/coach/students/members/${memberId}/progress`, { method: "PUT", body: { subject_id: sub.subject_id, step_id: sub.next_step.id } });
      prog.reload();
      toast({ tone: "success", message: `${sub.name} 진도를 ${sub.next_step.name}(으)로 올렸습니다.` });
    } catch (err) {
      toast({ tone: "error", message: err.message });
    } finally {
      setBusy(null);
    }
  };

  return (
    <CstPanel title={`${name} 진도`} onClose={onClose}>
      {prog.error && <Banner tone="error" title={prog.error} />}
      {!P && !prog.error && <Loading />}
      {P && P.subjects.length === 0 && <EmptyState kind="empty" size="sm" title="진도 기록이 없습니다" description="레슨 기록을 저장하면 과목별 진도가 생깁니다." />}
      {P &&
        P.subjects.map((sub) => {
          const scored = sub.records.filter((r) => r.score != null);
          return (
            <Card
              key={sub.subject_id}
              title={sub.name}
              description={`step ${sub.step_count}개`}
              actions={<Tag tone={sub.current_step ? "blue" : "gray"}>{sub.current_step ? `현재 ${sub.current_step.name}` : "진도 없음"}</Tag>}
            >
              <div className="ds-stack">
                {scored.length >= 2 ? (
                  <LineChart
                    label={`${sub.name} score 추이`}
                    categories={scored.map((r) => r.date.slice(5))}
                    series={[{ name: "score", data: scored.map((r) => r.score) }]}
                    unit="점"
                    height="sm"
                    legend="none"
                  />
                ) : (
                  <p className="cst-sub">
                    {scored.length === 1 ? `score ${scored[0].score}점 (${scored[0].date} · ${scored[0].step_name ?? "-"})` : "score 기록 없음"}
                  </p>
                )}
                {sub.next_step ? (
                  <div className="ds-stack ds-stack--item">
                    <p className="cst-label">다음 step: {sub.next_step.name}</p>
                    {sub.next_step.content && <p className="cst-sub cst-pre">{sub.next_step.content}</p>}
                    {sub.next_step.checklist.length > 0 && (
                      <ul className="cst-check">
                        {sub.next_step.checklist.map((c) => (
                          <li key={c}>{c}</li>
                        ))}
                      </ul>
                    )}
                    <Button variant="secondary" icon={LuArrowUpRight} fullWidth loading={busy === sub.subject_id} onClick={() => advance(sub)}>
                      다음 step으로
                    </Button>
                  </div>
                ) : (
                  <p className="cst-sub">마지막 step</p>
                )}
              </div>
            </Card>
          );
        })}
    </CstPanel>
  );
}
