import { useState } from "react";
import { LuPencil, LuPlus, LuTrash2, LuUserPlus } from "react-icons/lu";
import { Banner, Button, Modal, SectionTitle, Status, Table, Tabs, Tag, formatTel, useToast } from "../../design-system";
import { AGE_BASIS, GENDERS, ROSTER_GENDERS } from "../../constants/competition";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import { AddPlayerModal, RosterFormModal, RosterPlayerModal } from "./RosterModals";
import "./CompetitionPage.css";

const ALL = "all";
const ageText = (r) => (r.age_min == null && r.age_max == null ? "나이 제한 없음" : `${r.age_min ?? ""}~${r.age_max ?? ""}세`);

/** 대회・시합 > 선수관리 (docs/specs/11_ROSTERS.md). 학원 공통 */
export default function RostersPage() {
  const toast = useToast();
  const rosters = useApiData("/api/competition/rosters");
  const players = useApiData("/api/competition/roster-players");
  const [tab, setTab] = useState(ALL);
  const [modal, setModal] = useState(null); // {kind, row}
  const list = rosters.data ?? [];
  const current = list.find((r) => String(r.id) === tab);
  const rows = (players.data ?? []).filter((p) => tab === ALL || String(p.roster_id) === tab);
  const reload = () => {
    rosters.reload();
    players.reload();
  };
  const close = () => setModal(null);

  const removeRoster = async (r) => {
    const ok = await Modal.confirm({ title: `${r.name} 로스터를 삭제할까요?`, description: "선수 명단도 함께 지워집니다(회원 정보는 그대로).", confirmTone: "error", confirmProps: { children: "삭제" } });
    if (!ok) return;
    try {
      await api(`/api/competition/rosters/${r.id}`, { method: "DELETE" });
      close();
      setTab(ALL);
      reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const removePlayer = async (p) => {
    const ok = await Modal.confirm({ title: `${p.name} 선수를 ${p.roster_name}에서 뺄까요?`, confirmTone: "error", confirmProps: { children: "빼기" } });
    if (!ok) return;
    try {
      await api(`/api/competition/roster-players/${p.id}`, { method: "DELETE" });
      close();
      reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  const columns = [
    { key: "roster_name", label: "로스터명" },
    { key: "name", label: "이름", render: (p) => <span className="comp-strong">{p.name}</span> },
    { key: "back_number", label: "백넘버", align: "right", render: (p) => p.back_number ?? "-" },
    { key: "position", label: "포지션", render: (p) => p.position ?? "-" },
    { key: "birth_date", label: "생년월일", render: (p) => p.birth_date ?? "-" },
    { key: "gender", label: "성별", render: (p) => GENDERS[p.gender] },
    { key: "phone", label: "연락처", render: (p) => (p.phone ? formatTel(p.phone) : "-") },
    { key: "guardian_phone", label: "보호자 연락처", render: (p) => (p.guardian_phone ? formatTel(p.guardian_phone) : "-") },
    { key: "guardian_relation", label: "관계", render: (p) => p.guardian_relation ?? "-" },
    {
      key: "is_active",
      label: "활성화",
      render: (p) => (
        <span className="comp-two">
          {p.is_active ? <Status tone="success">사용</Status> : <Status tone="gray">사용 안 함</Status>}
          {p.ineligible && <Tag size="sm" tone="amber">조건 벗어남</Tag>}
        </span>
      ),
    },
  ];
  const tabs = [{ value: ALL, label: `전체 ${(players.data ?? []).length}` }, ...list.map((r) => ({ value: String(r.id), label: `${r.name} ${r.player_count}` }))];

  return (
    <div className="ds-stack ds-stack--card">
      {(rosters.error || players.error) && <Banner tone="error" title={rosters.error || players.error} action={{ label: "다시 시도", onClick: reload }} />}
      <SectionTitle
        title="로스터"
        meta={`${list.length}개`}
        actions={
          <span className="comp-toolbar">
            {current && (
              <Button variant="outline" icon={LuPencil} onClick={() => setModal({ kind: "roster", row: current })}>
                로스터 수정
              </Button>
            )}
            <Button variant="outline" icon={LuPlus} onClick={() => setModal({ kind: "roster" })}>
              로스터 추가
            </Button>
            <Button variant="primary" icon={LuUserPlus} onClick={() => setModal({ kind: "add" })} disabled={!current}>
              선수 추가
            </Button>
          </span>
        }
      />
      <Tabs variant="underline" label="로스터" items={tabs} value={tab} onChange={setTab} />
      {current && (
        <p className="comp-note">
          참가 조건: {ROSTER_GENDERS[current.gender]} · {ageText(current)} ({AGE_BASIS[current.age_basis].split(" (")[0]}){current.description ? ` · ${current.description}` : ""}
          {!current.is_active && " · 사용 안 함"}
        </p>
      )}
      <Table
        label="선수 목록"
        columns={columns}
        rows={rows}
        rowKey={(p) => p.id}
        onRowClick={(p) => setModal({ kind: "player", row: p })}
        empty={players.loading ? "불러오는 중…" : current ? "이 로스터에 선수가 없습니다. 선수 추가를 누르세요." : "선수가 없습니다. 로스터를 고르고 선수를 추가하세요."}
      />
      <p className="comp-note">선수 정보(이름・생년월일・연락처)는 회원 정보를 그대로 씁니다. 한 선수를 여러 로스터에 넣을 수 있고, 같은 로스터 안에서는 백넘버가 겹칠 수 없습니다.</p>

      {modal?.kind === "roster" && (
        <RosterFormModal
          roster={modal.row}
          onClose={close}
          footerAction={
            modal.row && (
              <Button variant="ghost" size="sm" icon={LuTrash2} onClick={() => removeRoster(modal.row)}>
                삭제
              </Button>
            )
          }
          onSaved={(data, name) => {
            close();
            toast({ tone: "success", message: "저장했습니다." });
            reload();
            const r = data.find((x) => x.name === name);
            if (r) setTab(String(r.id));
          }}
        />
      )}
      {modal?.kind === "add" && current && (
        <AddPlayerModal
          roster={current}
          onClose={close}
          onSaved={(_d, name) => {
            close();
            toast({ tone: "success", message: `${name} 선수를 추가했습니다.` });
            reload();
          }}
        />
      )}
      {modal?.kind === "player" && (
        <RosterPlayerModal
          player={modal.row}
          onClose={close}
          footerAction={
            <Button variant="ghost" size="sm" icon={LuTrash2} onClick={() => removePlayer(modal.row)}>
              로스터에서 빼기
            </Button>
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
