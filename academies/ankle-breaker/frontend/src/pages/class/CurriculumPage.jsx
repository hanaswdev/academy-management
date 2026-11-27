import { useState } from "react";
import { LuCheck, LuPencil, LuPlus, LuSearch, LuTrash2 } from "react-icons/lu";
import {
  Banner,
  Button,
  Card,
  DescriptionList,
  EmptyState,
  IconButton,
  Modal,
  SectionTitle,
  Status,
  Switch,
  Tabs,
  Tag,
  TextField,
  nfc,
  useToast,
} from "../../design-system";
import { SortableArea, SortableItem } from "../../components/Sortable";
import { LEVELS, lines } from "../../constants/classes";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import { StepFormModal, SubjectFormModal, SubjectImage } from "./CurriculumModals";
import "./ClassPage.css";

const TABS = [
  { value: "subjects", label: "과목/step 관리" },
  { value: "guidelines", label: "클래스 체크리스트" },
];

/** 수업관리 > 커리큘럼 (docs/specs/13_CLASS_CURRICULUM.md). 학원 공통 */
export default function CurriculumPage() {
  const [tab, setTab] = useState("subjects");
  return (
    <div className="ds-stack ds-stack--card">
      <Tabs variant="underline" label="커리큘럼 탭" items={TABS} value={tab} onChange={setTab} />
      {tab === "subjects" ? <SubjectsTab /> : <GuidelinesTab />}
    </div>
  );
}

function useSafe() {
  const toast = useToast();
  return (fn) =>
    async (...a) => {
      try {
        await fn(...a);
      } catch (err) {
        toast({ tone: "error", message: err.message });
      }
    };
}

function LevelTags({ levels, team }) {
  return (
    <span className="cls-tags">
      {levels.map((l) => (
        <Tag key={l} size="sm" tone="blue">
          {LEVELS[l]}
        </Tag>
      ))}
      {team && (
        <Tag size="sm" tone="purple">
          team 훈련
        </Tag>
      )}
    </span>
  );
}

function SubjectsTab() {
  const toast = useToast();
  const safe = useSafe();
  const subjects = useApiData("/api/class/subjects");
  const [selectedId, setSelectedId] = useState(null);
  const [q, setQ] = useState("");
  const [modal, setModal] = useState(null); // {kind: subject|step, row?}
  const list = subjects.data ?? [];
  const sid = selectedId ?? list[0]?.id ?? null;
  const detail = useApiData(sid ? `/api/class/subjects/${sid}` : null);
  const subject = detail.data?.id === sid ? detail.data : null;
  const query = nfc(q.trim()).toLowerCase();
  const shown = query ? list.filter((s) => s.name.toLowerCase().includes(query)) : list;
  const reload = () => {
    subjects.reload();
    detail.reload();
  };
  const close = () => setModal(null);

  const reorderSubjects = safe(async (ids) => {
    await api("/api/class/subjects/order", { method: "PUT", body: { ids } });
    subjects.reload();
  });
  const reorderSteps = safe(async (ids) => {
    await api(`/api/class/subjects/${sid}/steps/order`, { method: "PUT", body: { ids } });
    reload();
  });
  const setActive = safe(async (on) => {
    await api(`/api/class/subjects/${sid}/active`, { method: "PUT", body: { is_active: on } });
    toast({ tone: "success", message: on ? "다시 사용합니다." : "비활성화했습니다. 그룹 수업・수업시간표에서 고를 수 없습니다." });
    reload();
  });
  const removeSubject = safe(async (s) => {
    const ok = await Modal.confirm({
      title: `${s.name} 과목을 삭제할까요?`,
      description: "step도 함께 지워집니다. 수업에서 쓰는 과목은 삭제하지 말고 비활성화하세요.",
      confirmTone: "error",
      confirmProps: { children: "삭제" },
    });
    if (!ok) return;
    await api(`/api/class/subjects/${s.id}`, { method: "DELETE" });
    close();
    setSelectedId(null);
    toast({ tone: "success", message: "삭제했습니다." });
    subjects.reload();
  });
  const removeStep = safe(async (st) => {
    const ok = await Modal.confirm({ title: `${st.display_name}을(를) 삭제할까요?`, description: "뒤의 step 번호가 하나씩 당겨집니다.", confirmTone: "error", confirmProps: { children: "삭제" } });
    if (!ok) return;
    await api(`/api/class/subjects/${sid}/steps/${st.id}`, { method: "DELETE" });
    close();
    reload();
  });
  const toggleStep = safe(async (st, on) => {
    await api(`/api/class/subjects/${sid}/steps/${st.id}`, { method: "PUT", body: { name: st.name ?? "", content: st.content, prerequisite: st.prerequisite ?? "", is_active: on } });
    reload();
  });

  return (
    <div className="cls-curriculum">
      <section className="ds-stack ds-stack--item" aria-label="과목 목록">
        <SectionTitle
          title="과목"
          meta={`${list.length}개`}
          actions={
            <Button variant="primary" size="sm" icon={LuPlus} onClick={() => setModal({ kind: "subject" })}>
              과목 등록
            </Button>
          }
        />
        <Card>
          <div className="ds-stack ds-stack--item">
            {subjects.error && <Banner tone="error" title={subjects.error} />}
            <TextField size="sm" icon={LuSearch} aria-label="과목 검색" placeholder="과목 이름 검색" value={q} onValueChange={setQ} clearable />
            <SortableArea ids={shown.map((s) => s.id)} onReorder={reorderSubjects}>
              <ul className="cls-subjects">
                {shown.map((s) => (
                  <SortableItem
                    key={s.id}
                    id={s.id}
                    label={s.name}
                    disabled={Boolean(query)}
                    render={({ handle, ref, style, dragging }) => (
                      <li ref={ref} style={style} className={`cls-subject${s.id === sid ? " is-selected" : ""}${dragging ? " is-dragging" : ""}${s.is_active ? "" : " is-off"}`}>
                        {handle}
                        <button type="button" className="cls-subject__body" aria-current={s.id === sid ? "true" : undefined} onClick={() => setSelectedId(s.id)}>
                          <span className="cls-subject__name">
                            {s.name}
                            {s.is_active ? "" : " (비활성)"}
                          </span>
                          <LevelTags levels={s.levels} team={s.is_team_training} />
                        </button>
                        <span className="cls-subject__count">{s.step_count} step</span>
                      </li>
                    )}
                  />
                ))}
              </ul>
            </SortableArea>
            {!subjects.loading && !shown.length && <p className="cls-hint">{query ? "찾는 과목이 없습니다." : "등록된 과목이 없습니다."}</p>}
            {!query && list.length > 1 && <p className="cls-hint">손잡이를 끌어 순서를 바꿉니다.</p>}
          </div>
        </Card>
      </section>

      <section className="ds-stack ds-stack--item" aria-label={subject ? `${subject.name} step` : "과목 상세"}>
        {!subject ? (
          <Card>
            <EmptyState title={detail.loading || subjects.loading ? "불러오는 중…" : "과목을 선택하세요"} />
          </Card>
        ) : (
          <>
            <Card>
              <div className="cls-subject-head">
                <SubjectImage fileId={subject.image?.id} name={subject.name} />
                <div className="cls-subject-head__body ds-stack ds-stack--item">
                  <span className="cls-toolbar">
                    <h2 className="cls-title">{subject.name}</h2>
                    {subject.is_active ? <Status tone="success">사용</Status> : <Status tone="gray">비활성</Status>}
                  </span>
                  <DescriptionList
                    items={[
                      { label: "난이도", value: <LevelTags levels={subject.levels} /> },
                      { label: "team 훈련", value: subject.is_team_training ? "예 (advanced(team) 수업에서만 선택)" : "아니오 (모든 그룹 수업에서 선택 가능)" },
                      { label: "설명", value: subject.description || "-" },
                    ]}
                  />
                </div>
                <span className="cls-toolbar">
                  <Button variant="outline" size="sm" icon={LuPencil} onClick={() => setModal({ kind: "subject", row: subject })}>
                    과목 수정
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setActive(!subject.is_active)}>
                    {subject.is_active ? "비활성화" : "다시 사용"}
                  </Button>
                </span>
              </div>
            </Card>
            <SectionTitle
              title="step"
              meta={`${subject.steps.length}개 · 손잡이를 끌어 순서를 바꾸면 seq가 다시 매겨집니다`}
              actions={
                <Button variant="secondary" size="sm" icon={LuPlus} onClick={() => setModal({ kind: "step" })}>
                  step 추가
                </Button>
              }
            />
            {!subject.steps.length && (
              <Card>
                <EmptyState title="step이 없습니다" description="step 추가를 눌러 수업 내용을 등록하세요." />
              </Card>
            )}
            <SortableArea ids={subject.steps.map((s) => s.id)} onReorder={reorderSteps}>
              <ol className="cls-steps">
                {subject.steps.map((st) => (
                  <SortableItem
                    key={st.id}
                    id={st.id}
                    label={st.display_name}
                    render={({ handle, ref, style, dragging }) => (
                      <li ref={ref} style={style} className={`cls-step${dragging ? " is-dragging" : ""}${st.is_active ? "" : " is-off"}`}>
                        {handle}
                        <div className="cls-step__body">
                          <div className="cls-step__title">
                            <span className="cls-step__seq">seq {st.seq}</span>
                            <h3>{st.display_name}</h3>
                            {!st.is_active && <Status tone="gray">비활성</Status>}
                          </div>
                          {st.prerequisite && (
                            <div className="cls-check">
                              <span className="cls-check__label">체크리스트 · 이 step을 시작하기 위한 조건</span>
                              {lines(st.prerequisite).map((l, i) => (
                                <span key={i} className="cls-check__item">
                                  <LuCheck size={16} aria-hidden="true" />
                                  {l}
                                </span>
                              ))}
                            </div>
                          )}
                          <span className="cls-curr__label">커리큘럼</span>
                          <ul className="cls-curr">
                            {lines(st.content).map((l, i) => (
                              <li key={i}>{l}</li>
                            ))}
                          </ul>
                        </div>
                        <span className="cls-step__actions">
                          <IconButton icon={LuPencil} size="sm" label={`${st.display_name} 수정`} onClick={() => setModal({ kind: "step", row: st })} />
                          <Switch aria-label={`${st.display_name} 사용`} checked={st.is_active} onChange={(on) => toggleStep(st, on)} />
                        </span>
                      </li>
                    )}
                  />
                ))}
              </ol>
            </SortableArea>
          </>
        )}
      </section>

      {modal?.kind === "subject" && (
        <SubjectFormModal
          subject={modal.row}
          onClose={close}
          footerAction={
            modal.row && (
              <Button variant="ghost" size="sm" icon={LuTrash2} onClick={() => removeSubject(modal.row)}>
                삭제
              </Button>
            )
          }
          onSaved={(data) => {
            close();
            toast({ tone: "success", message: "저장했습니다." });
            setSelectedId(data.id);
            reload();
          }}
        />
      )}
      {modal?.kind === "step" && subject && (
        <StepFormModal
          subject={subject}
          step={modal.row}
          nextSeq={subject.steps.length + 1}
          onClose={close}
          footerAction={
            modal.row && (
              <Button variant="ghost" size="sm" icon={LuTrash2} onClick={() => removeStep(modal.row)}>
                삭제
              </Button>
            )
          }
          onSaved={() => {
            close();
            toast({ tone: "success", message: "저장했습니다." });
            reload();
          }}
        />
      )}
    </div>
  );
}

function GuidelineRow({ g, handle, rowRef, style, dragging, onSave, onDelete }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(g.content);
  const save = async (patch) => {
    try {
      await onSave(g, patch);
      setEditing(false);
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  return (
    <li ref={rowRef} style={style} className={`cls-guide${dragging ? " is-dragging" : ""}${g.is_active ? "" : " is-off"}`}>
      {handle}
      <LuCheck size={16} aria-hidden="true" />
      {editing ? (
        <span className="cls-guide__edit cls-add">
          <TextField size="sm" aria-label="체크리스트 내용" value={text} onValueChange={setText} limit={500} onKeyDown={(e) => e.key === "Enter" && save({ content: nfc(text.trim()) })} autoFocus />
          <Button size="sm" variant="secondary" onClick={() => save({ content: nfc(text.trim()) })}>
            저장
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setText(g.content);
              setEditing(false);
            }}
          >
            취소
          </Button>
        </span>
      ) : (
        <span className="cls-guide__text">{g.content}</span>
      )}
      <span className="cls-guide__actions">
        {!editing && <IconButton icon={LuPencil} size="sm" label="고치기" onClick={() => setEditing(true)} />}
        <Switch aria-label="사용" checked={g.is_active} onChange={(on) => save({ is_active: on })} />
        <IconButton icon={LuTrash2} size="sm" label="삭제" onClick={() => onDelete(g)} />
      </span>
    </li>
  );
}

/** 클래스 체크리스트: 코치가 모든 수업 전에 숙지할 지침(/coach/students 상단 공지) */
function GuidelinesTab() {
  const safe = useSafe();
  const guides = useApiData("/api/class/guidelines");
  const [text, setText] = useState("");
  const list = guides.data ?? [];
  const run = async (path, options) => {
    await api(path, options);
    guides.reload();
  };
  const add = safe(async () => {
    const v = nfc(text.trim());
    if (!v) return;
    await run("/api/class/guidelines", { method: "POST", body: { content: v } });
    setText("");
  });
  return (
    <section className="ds-stack ds-stack--item" aria-label="클래스 체크리스트">
      <SectionTitle title="클래스 체크리스트" meta="코치가 모든 수업 전에 숙지할 지침 · 코치 > 수강생 화면 상단에 공지로 표시" />
      {guides.error && <Banner tone="error" title={guides.error} />}
      <Card>
        <div className="ds-stack ds-stack--item">
          <SortableArea ids={list.map((g) => g.id)} onReorder={safe((ids) => run("/api/class/guidelines/order", { method: "PUT", body: { ids } }))}>
            <ol className="cls-guides">
              {list.map((g) => (
                <SortableItem
                  key={g.id}
                  id={g.id}
                  label={g.content}
                  render={({ handle, ref, style, dragging }) => (
                    <GuidelineRow
                      g={g}
                      handle={handle}
                      rowRef={ref}
                      style={style}
                      dragging={dragging}
                      onSave={(row, patch) => run(`/api/class/guidelines/${row.id}`, { method: "PUT", body: { content: row.content, is_active: row.is_active, ...patch } })}
                      onDelete={safe(async (row) => {
                        const ok = await Modal.confirm({ title: "이 항목을 삭제할까요?", confirmTone: "error", confirmProps: { children: "삭제" } });
                        if (ok) await run(`/api/class/guidelines/${row.id}`, { method: "DELETE" });
                      })}
                    />
                  )}
                />
              ))}
            </ol>
          </SortableArea>
          {!guides.loading && !list.length && <p className="cls-hint">등록된 지침이 없습니다.</p>}
          <div className="cls-add">
            <TextField size="sm" aria-label="새 체크리스트 항목" placeholder="새 항목" value={text} onValueChange={setText} limit={500} onKeyDown={(e) => e.key === "Enter" && add()} />
            <Button size="sm" variant="secondary" icon={LuPlus} onClick={add}>
              추가
            </Button>
          </div>
        </div>
      </Card>
      <p className="cls-note">손잡이를 끌어 순서를 바꿉니다. 사용을 끈 항목은 코치 화면에 나오지 않습니다.</p>
    </section>
  );
}
