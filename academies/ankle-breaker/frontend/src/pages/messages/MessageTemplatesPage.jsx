import { useState } from "react";
import { LuPlus, LuRefreshCw, LuTrash2 } from "react-icons/lu";
import { Banner, Button, Dropdown, Modal, SectionTitle, Status, Table, Tag, useToast } from "../../design-system";
import { CHANNELS, CHANNEL_OPTIONS, CHANNEL_TONES, REVIEW, REVIEW_TONES } from "../../constants/messages";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import TemplateFormModal from "./TemplateFormModal";
import "./MessagesPage.css";

const ALL = "";
const SETUP_ITEMS = [
  ["api_key", "솔라피 API 키・시크릿"],
  ["pf_id", "카카오 발신 프로필 ID"],
  ["sender", "문자 발신번호"],
];

/** 설정 상태 안내: admin 학원 정보에 빠진 값 */
export function SetupBanner({ setup }) {
  if (!setup) return null;
  if (!setup.connected) return <Banner tone="warning" title="발송 설정을 확인하지 못했습니다" description={setup.error} />;
  const missing = SETUP_ITEMS.filter(([k]) => !setup[k]).map(([, label]) => label);
  if (!missing.length) return null;
  return (
    <Banner
      tone="warning"
      title="메시지를 보내려면 발송 설정이 필요합니다"
      description={`학원 관리 시스템(admin)의 앵클브레이커 학원 정보에 등록하세요: ${missing.join(", ")}`}
    />
  );
}

/** 메시지 > 메시지 관리 (docs/specs/27_MESSAGE_TEMPLATES.md). 템플릿은 학원 공통 */
export default function MessageTemplatesPage() {
  const toast = useToast();
  const opts = useApiData("/api/messages/options");
  const templates = useApiData("/api/messages/templates");
  const [channel, setChannel] = useState(ALL);
  const [editing, setEditing] = useState(null);
  const [syncing, setSyncing] = useState(false);

  const rows = (templates.data ?? []).filter((t) => !channel || t.channel === channel);
  const sync = async () => {
    setSyncing(true);
    try {
      const { data } = await api("/api/messages/templates/sync", { method: "POST" });
      toast({
        tone: data.missing.length ? "warning" : "success",
        message: data.missing.length
          ? `${data.updated}개를 맞췄습니다. 솔라피에 없는 템플릿 ID: ${data.missing.join(", ")}`
          : `솔라피에서 알림톡 ${data.updated}개를 불러왔습니다.`,
      });
      templates.reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    } finally {
      setSyncing(false);
    }
  };
  const remove = async (t) => {
    const ok = await Modal.confirm({ title: `${t.title} 템플릿을 삭제할까요?`, confirmTone: "error", confirmProps: { children: "삭제" } });
    if (!ok) return;
    try {
      await api(`/api/messages/templates/${t.id}`, { method: "DELETE" });
      setEditing(null);
      toast({ tone: "success", message: "삭제했습니다." });
      templates.reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  const columns = [
    { key: "trigger_code", label: "트리거 코드", render: (t) => <span className="msg-code">{t.trigger_code}</span> },
    { key: "title", label: "제목", render: (t) => <span className="msg-strong">{t.title}</span> },
    { key: "channel", label: "종류", render: (t) => <Tag size="sm" tone={CHANNEL_TONES[t.channel]}>{CHANNELS[t.channel]}</Tag> },
    { key: "feature", label: "사용 기능", render: (t) => t.feature || "-" },
    { key: "solapi_template_id", label: "솔라피 템플릿 ID", render: (t) => (t.channel === "ata" ? <span className="msg-code">{t.solapi_template_id || "-"}</span> : "-") },
    {
      key: "review_status",
      label: "검수 상태",
      render: (t) => (t.channel === "ata" ? <Status tone={REVIEW_TONES[t.review_status]}>{REVIEW[t.review_status]}</Status> : "-"),
    },
    { key: "auto_send", label: "자동 발송", render: (t) => (t.auto_send ? "Y" : "N") },
    {
      key: "ready",
      label: "발송",
      render: (t) =>
        t.ready ? (
          <Status tone="success">가능</Status>
        ) : (
          <span className="msg-two">
            <Status tone="gray">{t.is_active ? "준비 안 됨" : "비활성"}</Status>
            {t.is_active && <span className="msg-sub">{t.not_ready_reason}</span>}
          </span>
        ),
    },
  ];

  return (
    <div className="ds-stack ds-stack--section">
      <SetupBanner setup={opts.data?.setup} />
      {templates.error && <Banner tone="error" title={templates.error} action={{ label: "다시 시도", onClick: templates.reload }} />}
      <section className="ds-stack ds-stack--item" aria-label="메시지 템플릿">
        <SectionTitle
          title="메시지 템플릿"
          meta={`${rows.length}개`}
          actions={
            <span className="msg-toolbar">
              <Dropdown aria-label="종류" options={[{ value: ALL, label: "전체 종류" }, ...CHANNEL_OPTIONS]} value={channel} onChange={setChannel} />
              <Button variant="outline" icon={LuRefreshCw} onClick={sync} loading={syncing}>
                솔라피에서 불러오기
              </Button>
              <Button variant="primary" icon={LuPlus} onClick={() => setEditing({})}>
                템플릿 추가
              </Button>
            </span>
          }
        />
        <Table
          label="메시지 템플릿"
          columns={columns}
          rows={rows}
          rowKey={(t) => t.id}
          onRowClick={setEditing}
          empty={templates.loading ? "불러오는 중…" : "템플릿이 없습니다."}
        />
        <p className="msg-note">
          알림톡은 솔라피에서 카카오 검수를 받은 뒤 템플릿을 골라 연결합니다. 결제 링크가 든 알림톡은 결제 페이지가 생긴 뒤 검수를 신청합니다. 검수 전에는 자동
          발송을 꺼 두세요.
        </p>
      </section>

      {editing && (
        <TemplateFormModal
          template={editing.id ? editing : null}
          commonVariables={opts.data?.common_variables ?? []}
          onClose={() => setEditing(null)}
          footerAction={
            editing.id &&
            editing.log_count === 0 && (
              <Button variant="ghost" size="sm" icon={LuTrash2} onClick={() => remove(editing)}>
                삭제
              </Button>
            )
          }
          onSaved={(saved, isNew) => {
            setEditing(null);
            toast({ tone: "success", message: isNew ? `${saved.title} 템플릿을 추가했습니다.` : "저장했습니다." });
            templates.reload();
          }}
        />
      )}
    </div>
  );
}
