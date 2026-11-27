import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LuPencil, LuPlus, LuSearch, LuSend, LuTrash2, LuUserPlus } from "react-icons/lu";
import {
  Banner,
  Button,
  Card,
  DatePicker,
  DescriptionList,
  Drawer,
  Dropdown,
  IconButton,
  Menu,
  Modal,
  Pagination,
  SectionTitle,
  Status,
  Table,
  Tag,
  TextField,
  nfc,
  useToast,
} from "../../design-system";
import {
  CHANNELS,
  COUNSEL_STATUSES,
  COUNSEL_STATUS_OPTIONS,
  COUNSEL_STATUS_TONES,
  GENDERS,
  RELATIONS,
  SOURCES,
  SOURCE_OPTIONS,
  dayLabel,
  dt,
  nowLocal,
  tel,
  todayStr,
} from "../../constants/members";
import { useApiData } from "../../hooks/useApiData";
import { ApiError, api } from "../../utils/api";
import CounselFormModal, { CounselHistory } from "./CounselFormModal";
import { TrialModal } from "./EnrollmentModals";
import MemberFormModal from "./MemberFormModal";
import "./MemberPage.css";

const ALL = "";

/** 미등록 처리(사유) */
function NotRegisteredModal({ counsel, onClose, onSaved }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      const { data } = await api(`/api/member/counsels/${counsel.id}/status`, { method: "PUT", body: { status: "not_registered", not_registered_reason: nfc(reason.trim()) } });
      onSaved(data);
    } catch (err) {
      setError(err instanceof ApiError && err.fields ? Object.values(err.fields)[0] : err.message);
      setSaving(false);
    }
  };
  return (
    <Modal open onClose={(why) => why !== "confirm" && onClose()} title="미등록 처리" description={`${counsel.counselor_name} · ${counsel.student_name}`} size="sm" actions={2} onConfirm={save} confirmProps={{ children: "미등록", loading: saving }}>
      <TextField label="미등록 사유" value={reason} onValueChange={setReason} error={error} placeholder="예: 이사 예정으로 보류" required />
    </Modal>
  );
}

/** 후속 상담 기록 추가 */
function NoteForm({ counsel, onSaved }) {
  const [at, setAt] = useState(nowLocal());
  const [content, setContent] = useState("");
  const [next, setNext] = useState(counsel.next_contact_on ?? "");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      const { data } = await api(`/api/member/counsels/${counsel.id}/notes`, { method: "POST", body: { noted_at: at, content: nfc(content.trim()), next_contact_on: next || null } });
      setContent("");
      setErrors({});
      onSaved(data);
    } catch (err) {
      setErrors(err instanceof ApiError && err.fields ? err.fields : { content: err.message });
    } finally {
      setSaving(false);
    }
  };
  return (
    <Card variant="subtle" title="후속 상담 추가">
      <div className="ds-stack ds-stack--item">
        <div className="mbr-form-row">
          <DatePicker label="상담일시" mode="day-time" minuteStep={10} value={at} onChange={setAt} error={errors.noted_at} />
          <DatePicker label="다음 연락일" value={next} onChange={setNext} />
        </div>
        <TextField label="상담 내용" multiline value={content} onValueChange={setContent} error={errors.content} />
        <span>
          <Button variant="secondary" size="sm" onClick={save} loading={saving} disabled={!content.trim()}>
            기록 추가
          </Button>
        </span>
      </div>
    </Card>
  );
}

function CounselDetail({ id, options, onClose, onChanged }) {
  const toast = useToast();
  const navigate = useNavigate();
  const res = useApiData(`/api/member/counsels/${id}`);
  const [dialog, setDialog] = useState(null);
  const c = res.data;
  const changed = () => {
    res.reload();
    onChanged();
  };
  const run = async (fn, msg) => {
    try {
      await fn();
      if (msg) toast({ tone: "success", message: msg });
      changed();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const remove = async () => {
    const ok = await Modal.confirm({ title: "이 상담을 삭제할까요?", description: "후속 상담 기록까지 함께 지워집니다. 멤버로 등록했다면 멤버 정보는 남고 연결만 끊깁니다.", confirmTone: "error", confirmProps: { children: "삭제" } });
    if (!ok) return;
    try {
      await api(`/api/member/counsels/${id}`, { method: "DELETE" });
      toast({ tone: "success", message: "상담을 삭제했습니다." });
      onChanged();
      onClose();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const openMemberForm = async () => {
    try {
      const { data } = await api(`/api/member/counsels/${id}/member-prefill`);
      setDialog({ type: "member", prefill: data });
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  return (
    <Drawer open onClose={onClose} title={c ? `${c.counselor_name} · ${c.student_name}` : "상담"} size="lg">
      {res.error && <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      {c && (
        <div className="ds-stack ds-stack--card">
          <div className="ds-stack ds-stack--item">
            <span className="mbr-inline">
              <Status tone={COUNSEL_STATUS_TONES[c.status]}>{COUNSEL_STATUSES[c.status]}</Status>
              {c.overdue && <Tag tone="red">연락일 지남</Tag>}
            </span>
            <span className="mbr-inline">
              {c.member_id ? (
                <Button variant="primary" size="sm" onClick={() => navigate(`/member/members?member=${c.member_id}`)}>
                  멤버 보기 ({c.member_name})
                </Button>
              ) : (
                <Button variant="primary" size="sm" icon={LuUserPlus} onClick={openMemberForm}>
                  멤버 등록
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={() => setDialog({ type: "trial" })} disabled={!c.member_id}>
                체험 예약
              </Button>
              <Button variant="outline" size="sm" icon={LuSend} onClick={() => run(() => api(`/api/member/counsels/${id}/channel-guide`, { method: "POST" }), "채널 가입 안내를 보냈습니다.")}>
                채널 가입 안내 보내기
              </Button>
              <Button variant="outline" size="sm" icon={LuPencil} onClick={() => setDialog({ type: "edit" })}>
                수정
              </Button>
              <Menu
                trigger={<Button variant="outline" size="sm">상태</Button>}
                items={[
                  { label: "상담중으로", disabled: c.status === "consulting", onClick: () => run(() => api(`/api/member/counsels/${id}/status`, { method: "PUT", body: { status: "consulting" } }), "상담중으로 바꿨습니다.") },
                  { label: "미등록 처리", disabled: c.status === "not_registered", onClick: () => setDialog({ type: "not_registered" }) },
                  { label: "삭제", danger: true, onClick: remove },
                ]}
              />
            </span>
            {!c.member_id && <p className="mbr-hint">체험 예약은 멤버 등록 뒤에 할 수 있습니다. 미성년자는 보호자 정보가 있어야 멤버로 등록됩니다.</p>}
          </div>
          <DescriptionList
            columns={2}
            items={[
              { label: "상담일시", value: `${dt(c.counseled_at)} (${CHANNELS[c.channel]})` },
              { label: "상담자", value: `${c.counselor_name} · ${tel(c.phone)} · ${RELATIONS[c.relation]}` },
              { label: "학생", value: `${c.student_name}${c.student_birth_date ? ` · ${c.student_birth_date} (만 ${c.student_age}세)` : ""}${c.student_gender ? ` · ${GENDERS[c.student_gender]}` : ""} · ${c.student_phone ? tel(c.student_phone) : "연락처 없음"}` },
              { label: "상담 경로", value: `${SOURCES[c.source]}${c.source_ref_name ? ` · ${c.source_ref_name}` : ""}` },
              { label: "관심 수업", value: c.interest ?? "-" },
              { label: "담당자", value: c.staff_name ?? "-" },
              { label: "다음 연락일", value: c.next_contact_on ? <span className={c.overdue ? "mbr-overdue" : undefined}>{dayLabel(c.next_contact_on)}</span> : "-" },
              { label: "개인정보 동의", value: c.privacy_agreed_at ? `상담 목적 구두 동의 · ${dt(c.privacy_agreed_at)}` : "-" },
              ...(c.not_registered_reason ? [{ label: "미등록 사유", value: c.not_registered_reason }] : []),
            ]}
          />
          {c.content && (
            <Card variant="subtle" title="상담 내용">
              <p className="mbr-pre">{c.content}</p>
            </Card>
          )}
          <CounselHistory rows={c.history} />
          <div className="ds-stack ds-stack--item">
            <SectionTitle title="상담 기록" meta={`${c.notes.length}건`} />
            {c.notes.map((n) => (
              <Card
                key={n.id}
                variant="subtle"
                title={`${n.staff_name ?? "-"} · ${dt(n.noted_at)}`}
                actions={<IconButton icon={LuTrash2} size="sm" label="상담 기록 삭제" onClick={() => run(() => api(`/api/member/counsels/${id}/notes/${n.id}`, { method: "DELETE" }), "상담 기록을 지웠습니다.")} />}
              >
                <p className="mbr-pre">{n.content}</p>
              </Card>
            ))}
            <NoteForm key={c.notes.length} counsel={c} onSaved={() => changed()} />
          </div>
        </div>
      )}
      {dialog?.type === "edit" && c && (
        <CounselFormModal
          counsel={c}
          options={options}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            toast({ tone: "success", message: "저장했습니다." });
            changed();
          }}
        />
      )}
      {dialog?.type === "not_registered" && (
        <NotRegisteredModal
          counsel={c}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            changed();
          }}
        />
      )}
      {dialog?.type === "member" && (
        <MemberFormModal
          prefill={dialog.prefill}
          onClose={() => setDialog(null)}
          onSaved={(m, sent) => {
            setDialog(null);
            toast({ tone: sent?.error ? "warning" : "success", message: `${m.name} 멤버로 등록했습니다.${sent?.error ? ` 안내 메시지는 보내지 못했습니다: ${sent.error}` : ""}` });
            changed();
          }}
        />
      )}
      {dialog?.type === "trial" && c?.member_id && (
        <TrialModal
          member={{ id: c.member_id, name: c.member_name }}
          hasTrial={false}
          onClose={() => setDialog(null)}
          onSaved={(r) => {
            setDialog(null);
            toast({ tone: r.sent?.error ? "warning" : "success", message: `체험을 예약했습니다.${r.sent?.error ? ` 안내 메시지는 보내지 못했습니다: ${r.sent.error}` : ""}` });
            changed();
          }}
        />
      )}
    </Drawer>
  );
}

/** 회원관리 > 상담 (docs/specs/20_COUNSEL.md). 현재 지점 */
export default function CounselPage() {
  const toast = useToast();
  const [status, setStatus] = useState(ALL);
  const [source, setSource] = useState(ALL);
  const [staff, setStaff] = useState(ALL);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState(null);
  const options = useApiData("/api/member/counsels/options");
  const qs = new URLSearchParams({ page: String(page) });
  if (status) qs.set("status", status);
  if (source) qs.set("source", source);
  if (staff) qs.set("staff_id", staff);
  if (from) qs.set("from", from);
  if (to) qs.set("to", to);
  if (query) qs.set("q", query);
  const res = useApiData(`/api/member/counsels?${qs}`);
  const d = res.data;
  const reset = (fn) => (v) => {
    fn(v ?? ALL);
    setPage(1);
  };
  const today = todayStr();

  const columns = [
    { key: "counseled_at", label: "상담일시", render: (r) => dt(r.counseled_at) },
    { key: "counselor_name", label: "상담자 이름", render: (r) => <span className="mbr-strong">{r.counselor_name}</span> },
    { key: "phone", label: "연락처", render: (r) => tel(r.phone) },
    { key: "relation", label: "학생과의 관계", render: (r) => RELATIONS[r.relation] },
    { key: "student_name", label: "학생 이름" },
    { key: "student_birth_date", label: "학생 생년월일", render: (r) => r.student_birth_date ?? "-" },
    { key: "student_phone", label: "학생 연락처", render: (r) => tel(r.student_phone) },
    { key: "source", label: "상담 경로", render: (r) => SOURCES[r.source] },
    { key: "interest", label: "관심 수업", render: (r) => r.interest ?? "-" },
    { key: "staff_name", label: "담당자", render: (r) => r.staff_name ?? "-" },
    { key: "next_contact_on", label: "다음 연락일", render: (r) => (r.next_contact_on ? <span className={r.overdue ? "mbr-overdue" : undefined}>{r.next_contact_on}</span> : "-") },
    { key: "status", label: "상태", render: (r) => <Status tone={COUNSEL_STATUS_TONES[r.status]}>{COUNSEL_STATUSES[r.status]}</Status> },
  ];

  return (
    <div className="ds-stack ds-stack--card">
      {(res.error || options.error) && <Banner tone="error" title={res.error || options.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      <div className="mbr-toolbar">
        <span className="mbr-inline">
          <Dropdown aria-label="상태" options={[{ value: ALL, label: "전체 상태" }, ...COUNSEL_STATUS_OPTIONS]} value={status} onChange={reset(setStatus)} />
          <Dropdown aria-label="상담 경로" options={[{ value: ALL, label: "전체 경로" }, ...SOURCE_OPTIONS]} value={source} onChange={reset(setSource)} />
          <Dropdown aria-label="담당자" options={[{ value: ALL, label: "전체 담당자" }, ...(options.data?.staff ?? []).map((s) => ({ value: String(s.id), label: s.name }))]} value={staff} onChange={reset(setStaff)} />
          <DatePicker aria-label="시작일" placeholder="시작일" value={from} onChange={reset(setFrom)} max={to || undefined} />
          <DatePicker aria-label="종료일" placeholder="종료일" value={to} onChange={reset(setTo)} min={from || undefined} />
          <TextField
            aria-label="상담 검색"
            icon={LuSearch}
            placeholder="이름・연락처 검색"
            value={q}
            onValueChange={setQ}
            onKeyDown={(e) => e.key === "Enter" && (setPage(1), setQuery(nfc(q.trim())))}
            onBlur={() => {
              setPage(1);
              setQuery(nfc(q.trim()));
            }}
          />
          {d?.overdue > 0 && <Tag tone="red">연락일 지남 {d.overdue}</Tag>}
        </span>
        <Button variant="primary" icon={LuPlus} onClick={() => setAdding(true)} disabled={!options.data}>
          상담 등록
        </Button>
      </div>
      <Table label="상담" columns={columns} rows={d?.items ?? []} rowKey={(r) => r.id} onRowClick={(r) => setOpenId(r.id)} empty={res.loading ? "불러오는 중…" : "상담이 없습니다."} />
      {d && d.total > d.page_size && <Pagination page={d.page} total={d.total} pageSize={d.page_size} onChange={setPage} showTotal />}
      <p className="mbr-note">다음 연락일이 오늘({today})이거나 지난 상담중・체험예약 상담은 빨갛게 표시합니다. 상담 기록은 기간 제한 없이 보관합니다.</p>

      {adding && options.data && (
        <CounselFormModal
          options={options.data}
          onClose={() => setAdding(false)}
          onSaved={(saved) => {
            setAdding(false);
            toast({ tone: "success", message: "상담을 등록했습니다." });
            res.reload();
            setOpenId(saved.id);
          }}
        />
      )}
      {openId && options.data && <CounselDetail key={openId} id={openId} options={options.data} onClose={() => setOpenId(null)} onChanged={res.reload} />}
    </div>
  );
}
