import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Banner, DatePicker, Dropdown, EmptyState, List, ListItem, Loading, Tag, useIsPhone } from "../../design-system";
import { useApiData } from "../../hooks/useApiData";
import CoachStudentsGuide from "./CoachStudentsGuide";
import CoachStudentsRoster from "./CoachStudentsRoster";
import { dayLabel, kstToday, progressTag, sessionTitle, subjectsText } from "./CoachStudentsUtils";
import "./coach-students.css";

const YMD = /^\d{4}-\d{2}-\d{2}$/;

/**
 * 코칭스태프 > 수강생 (docs/specs/24_COACH_STUDENTS.md). 모바일 우선.
 * 그날 내 수업 카드 → 출석부. 주소 ?date=YYYY-MM-DD&session=<class_session_id> 로 바로 출석부를 연다(23 코치 일정에서 연결).
 */
export default function CoachStudentsPage() {
  const [params, setParams] = useSearchParams();
  const date = YMD.test(params.get("date") ?? "") ? params.get("date") : kstToday();
  const sessionId = Number(params.get("session")) || null;
  const [coachId, setCoachId] = useState(null);
  // 폰에서는 이 화면만 터치 크기(44)로 그린다(STYLE 11.3 영역 속성)
  const platform = useIsPhone() ? "mobile" : undefined;
  const day = useApiData(`/api/coach/students/day?date=${date}${coachId ? `&coach_id=${coachId}` : ""}`);
  const D = day.data;

  const go = (next, replace = false) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v == null) p.delete(k);
      else p.set(k, v);
    }
    setParams(p, { replace });
  };
  const openSession = (sid, d = date) => go({ date: d, session: String(sid) });

  if (sessionId) {
    return (
      <div data-platform={platform}>
        <CoachStudentsRoster sessionId={sessionId} onBack={() => go({ session: null })} onChanged={day.reload} />
      </div>
    );
  }

  const unchecked = D?.unchecked ?? [];
  return (
    <div className="ds-stack ds-stack--section" data-platform={platform}>
      {D && <CoachStudentsGuide guidelines={D.guidelines} read={D.guideline_read} onRead={day.reload} />}
      {unchecked.length > 0 && (
        <Banner
          tone="warning"
          title={`출석 미체크 수업 ${unchecked.length}건`}
          description={
            <ul className="cst-plain">
              {unchecked.slice(0, 3).map((u) => (
                <li key={u.session_id}>{`${dayLabel(u.date)} ${u.start_time} ${u.title} · ${u.unchecked}명`}</li>
              ))}
            </ul>
          }
          action={{ label: "출석부 열기", onClick: () => openSession(unchecked[0].session_id, unchecked[0].date) }}
        />
      )}
      <div className="ds-stack ds-stack--item">
        <div className="cst-toolbar">
          <DatePicker label="날짜" opener="button" nav value={date} onChange={(v) => go({ date: v }, true)} />
          {D?.is_manager && D.coaches.length > 0 && (
            <Dropdown
              label="코치"
              className="cst-toolbar__coach"
              options={D.coaches.map((c) => ({ value: String(c.id), label: c.name }))}
              value={String(D.coach_id)}
              onChange={(v) => setCoachId(Number(v))}
            />
          )}
        </div>
        {day.error && <Banner tone="error" title={day.error} action={{ label: "다시 시도", onClick: day.reload }} />}
        {!D && !day.error && <Loading />}
        {D && (
          <List
            variant="cards"
            title={`${dayLabel(D.date)}${D.date === D.today ? " · 오늘" : ""} 수업 ${D.sessions.length}`}
            empty={<EmptyState kind="empty" size="sm" title="담당 수업이 없습니다" description="다른 날짜를 선택하세요." />}
          >
            {D.sessions.map((s) => {
              const tag = progressTag(s);
              const subjects = subjectsText(s.subjects);
              return (
                <ListItem
                  key={s.id}
                  title={sessionTitle(s)}
                  meta={`${s.start_time}~${s.end_time}`}
                  subtitle={[s.court_name ?? "코트 미정", s.capacity ? `${s.enrolled}/${s.capacity}명` : `${s.enrolled}명`, subjects && `과목: ${subjects}`]
                    .filter(Boolean)
                    .join(" · ")}
                  subMeta={tag ? <Tag size="sm" tone={tag.tone}>{tag.text}</Tag> : undefined}
                  onClick={() => openSession(s.id)}
                />
              );
            })}
          </List>
        )}
      </div>
    </div>
  );
}
