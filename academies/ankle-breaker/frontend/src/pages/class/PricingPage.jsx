import { useState } from "react";
import { LuCopy, LuPlus, LuPrinter, LuSend, LuTrash2, LuX } from "react-icons/lu";
import {
  Banner,
  Button,
  DatePicker,
  Dropdown,
  IconButton,
  Menu,
  Modal,
  SectionTitle,
  Status,
  Switch,
  Table,
  Tabs,
  Tag,
  TextField,
  nfc,
  useToast,
} from "../../design-system";
import { CLASS_TYPES, CLASS_TYPE_OPTIONS, CLASS_TYPE_TONES, rateText, ratio, today, won } from "../../constants/classes";
import { useApiData } from "../../hooks/useApiData";
import { ApiError, api } from "../../utils/api";
import TierRows from "./TierRows";
import { draftToTiers, tiersSummary, tiersToDraft } from "./tiers";
import "./ClassPage.css";

const digits = (s) => String(s ?? "").replace(/[^0-9]/g, "");

function useSubmit() {
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const run = async (fn) => {
    setSaving(true);
    setFormError(null);
    try {
      await fn();
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };
  return { errors, setErrors, formError, saving, run };
}

/** 수업관리 > 가격 (docs/specs/15_CLASS_PRICING.md). 현재 지점, 1세션 정가 */
export default function PricingPage() {
  const toast = useToast();
  const pricing = useApiData("/api/class/pricing");
  const [modal, setModal] = useState(null); // {kind: plan|price|private|send, row?}
  const p = pricing.data;
  const close = () => setModal(null);
  const saved = (msg = "저장했습니다.") => {
    close();
    toast({ tone: "success", message: msg });
    pricing.reload();
  };
  const cancelNext = async (plan) => {
    const ok = await Modal.confirm({ title: `${plan.name} 예정 가격 변경을 취소할까요?`, description: `${plan.next.effective_from}부터 ${won(plan.next.price)}`, confirmProps: { children: "변경 취소" } });
    if (!ok) return;
    try {
      await api(`/api/class/pricing/plans/${plan.id}/prices/${plan.next.id}`, { method: "DELETE" });
      pricing.reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const removePlan = async (plan) => {
    const ok = await Modal.confirm({ title: `${plan.name} 가격표를 삭제할까요?`, description: "그룹 수업에서 쓰는 가격표는 삭제하지 말고 사용을 끄세요.", confirmTone: "error", confirmProps: { children: "삭제" } });
    if (!ok) return;
    try {
      await api(`/api/class/pricing/plans/${plan.id}`, { method: "DELETE" });
      saved("삭제했습니다.");
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  if (!p) return pricing.error ? <Banner tone="error" title={pricing.error} action={{ label: "다시 시도", onClick: pricing.reload }} /> : null;

  const planColumns = [
    { key: "name", label: "가격표 이름", render: (r) => <span className="cls-strong">{r.name}</span> },
    { key: "class_type", label: "수업 종류", render: (r) => <Tag size="sm" tone={CLASS_TYPE_TONES[r.class_type]}>{CLASS_TYPES[r.class_type]}</Tag> },
    { key: "price", label: "1세션 가격", align: "right", render: (r) => <span className="cls-num">{won(r.price)}</span> },
    { key: "discount", label: "세션 할인", render: (r) => r.discount_table_name ?? <span className="cls-muted">할인 없음</span> },
    { key: "effective_from", label: "적용 시작일", render: (r) => r.effective_from ?? "-" },
    {
      key: "next",
      label: "예정 변경",
      render: (r) =>
        r.next ? (
          <span className="cls-toolbar">
            <span className="cls-hint">
              {r.next.effective_from}부터 {won(r.next.price)}
            </span>
            <IconButton
              icon={LuX}
              size="sm"
              label="예정 변경 취소"
              onClick={(e) => {
                e.stopPropagation();
                cancelNext(r);
              }}
            />
          </span>
        ) : (
          <span className="cls-muted">-</span>
        ),
    },
    { key: "is_active", label: "상태", render: (r) => (r.is_active ? <Status tone="success">사용</Status> : <Status tone="gray">사용 안 함</Status>) },
    {
      key: "act",
      label: "",
      align: "right",
      render: (r) => (
        <Button
          size="sm"
          variant="outline"
          onClick={(e) => {
            e.stopPropagation();
            setModal({ kind: "price", row: r });
          }}
        >
          가격 변경
        </Button>
      ),
    },
  ];

  const counts = p.students_per_coach;
  const privateColumns = [
    {
      key: "name",
      label: "코치",
      render: (r) => (
        <span className="cls-two">
          <span className="cls-strong">{r.name}</span>
          {!r.is_coach && <span className="cls-hint">지금 코치 아님</span>}
        </span>
      ),
    },
    ...counts.map((n) => ({
      key: `p${n}`,
      label: ratio(n),
      align: "right",
      wrap: true,
      render: (r) => {
        const c = r.prices[String(n)];
        const disc = tiersSummary(c.tiers);
        return (
          <span className="cls-two cls-num">
            <span className={c.price == null ? "cls-muted" : undefined}>{c.price == null ? "-" : won(c.price)}</span>
            {disc && <span className="cls-hint">{disc}</span>}
            {c.next && <span className="cls-hint">{c.next.effective_from}부터 {c.next.price == null ? "받지 않음" : won(c.next.price)}</span>}
          </span>
        );
      },
    })),
  ];
  const unregistered = p.coaches.filter((c) => !p.private.some((x) => x.coach_id === c.id));

  const previewColumns = [
    { key: "name", label: "가격표", render: (r) => <span className="cls-strong">{r.name}</span> },
    ...p.preview_counts.map((n, i) => ({
      key: `c${n}`,
      label: n === 1 ? "1회" : `월 ${n}회`,
      align: "right",
      render: (r) => (
        <span className="cls-two cls-num">
          <span>{won(r.cells[i].amount)}</span>
          {r.cells[i].rate > 0 && <span className="cls-hint">{rateText(r.cells[i].rate)} 할인</span>}
        </span>
      ),
    })),
  ];

  return (
    <div className="ds-stack ds-stack--section">
      <section className="ds-stack ds-stack--item" aria-label="그룹 수업 가격표">
        <SectionTitle
          title="그룹 수업 가격표"
          meta="그룹 수업을 만들 때 이 중 하나를 선택합니다"
          actions={
            <Button variant="primary" icon={LuPlus} onClick={() => setModal({ kind: "plan" })}>
              가격표 등록
            </Button>
          }
        />
        <Table label="그룹 수업 가격표" columns={planColumns} rows={p.plans} rowKey={(r) => r.id} onRowClick={(r) => setModal({ kind: "plan", row: r })} empty="등록된 가격표가 없습니다." />
        <p className="cls-note">가격은 1세션 정가(할인 전)입니다. 가격을 바꾸면 적용 시작일부터 새 수강 등록에 쓰이고, 이미 등록한 수강 금액은 바뀌지 않습니다.</p>
      </section>

      <section className="ds-stack ds-stack--item" aria-label="개인 수업 가격">
        <SectionTitle
          title="개인 수업 가격"
          meta="코치 × 수업 인원(학생 수 : 코치 1명)별 1인당 1세션 가격과 세션 할인 · 50분 기준"
          actions={
            <Button variant="primary" icon={LuPlus} onClick={() => setModal({ kind: "private" })} disabled={!unregistered.length}>
              가격 등록
            </Button>
          }
        />
        {!p.coaches.length && <Banner tone="info" title="이 지점에 코치가 없습니다" description="설정 > 스태프에서 이 지점의 역할을 코치로 지정하면 가격을 등록할 수 있습니다. 원장은 늘 고를 수 있습니다." />}
        <Table label="개인 수업 가격" columns={privateColumns} rows={p.private} rowKey={(r) => r.coach_id} onRowClick={(r) => setModal({ kind: "private", row: r })} empty="등록된 개인 수업 가격이 없습니다. 가격 등록을 누르세요." />
        <p className="cls-note">행을 눌러 가격과 세션 할인을 바꿉니다. 가격이 없는 인원 구성(-)은 수강 등록에서 선택할 수 없습니다. 세션 할인은 1회 등록 세션 수 구간별로 자동 적용됩니다.</p>
      </section>

      <section className="ds-stack ds-stack--item" aria-label="가격표 미리보기">
        <SectionTitle
          title="가격표 미리보기"
          meta="세션 할인 적용 후 금액 · 메시지 #{가격표}로 같은 내용을 보냅니다"
          actions={
            <span className="cls-toolbar">
              <Button variant="outline" icon={LuPrinter} onClick={() => printPreview(p)} disabled={!p.preview.length}>
                인쇄(PDF)
              </Button>
              <Button variant="secondary" icon={LuSend} onClick={() => setModal({ kind: "send" })} disabled={!p.preview.length}>
                가격표 보내기
              </Button>
            </span>
          }
        />
        <Table label="가격표 미리보기" columns={previewColumns} rows={p.preview} rowKey={(r) => r.plan_id} empty="사용 중인 그룹 가격표가 없습니다." />
        {p.prepay_notes.map((n) => (
          <p key={n.table} className="cls-note">
            {n.plans.join(", ")}: 3개월 이상 한 번에 등록・결제하면 월 {n.min_sessions}회 이상인 달은 {rateText(n.rate)} 할인됩니다({n.table}).
          </p>
        ))}
      </section>

      {modal?.kind === "plan" && (
        <PlanFormModal
          plan={modal.row}
          tables={p.discount_tables}
          onClose={close}
          onSaved={() => saved()}
          footerAction={
            modal.row && (
              <Button variant="ghost" size="sm" icon={LuTrash2} onClick={() => removePlan(modal.row)}>
                삭제
              </Button>
            )
          }
        />
      )}
      {modal?.kind === "price" && <PlanPriceModal plan={modal.row} onClose={close} onSaved={() => saved("가격 변경을 저장했습니다.")} />}
      {modal?.kind === "private" && (
        <PrivatePriceModal coach={modal.row} coaches={unregistered} counts={counts} onClose={close} onSaved={(n) => saved(n ? "저장했습니다." : "바뀐 내용이 없습니다.")} />
      )}
      {modal?.kind === "send" && <SendPriceModal onClose={close} onSent={(msg) => { close(); toast(msg); }} />}
    </div>
  );
}

function PlanFormModal({ plan, tables, onClose, onSaved, footerAction }) {
  const isNew = !plan;
  const firstTable = tables.find((t) => t.is_active);
  const [v, setV] = useState({
    name: plan?.name ?? "",
    class_type: plan?.class_type ?? "hobby",
    price: "",
    effective_from: today(),
    is_active: plan?.is_active ?? true,
    discount_table_id: plan ? (plan.discount_table_id ? String(plan.discount_table_id) : "") : firstTable ? String(firstTable.id) : "",
  });
  const chosen = tables.find((t) => String(t.id) === v.discount_table_id);
  const s = useSubmit();
  const set = (k) => (x) => {
    setV((o) => ({ ...o, [k]: x }));
    s.setErrors((o) => ({ ...o, [k]: undefined }));
  };
  const save = () =>
    s.run(async () => {
      const body = {
        name: nfc(v.name.trim()),
        class_type: v.class_type,
        is_active: v.is_active,
        discount_table_id: v.discount_table_id ? Number(v.discount_table_id) : null,
        ...(isNew ? { price: digits(v.price), effective_from: v.effective_from } : {}),
      };
      if (isNew) await api("/api/class/pricing/plans", { method: "POST", body });
      else await api(`/api/class/pricing/plans/${plan.id}`, { method: "PUT", body });
      onSaved();
    });
  return (
    <Modal open onClose={(why) => why !== "confirm" && onClose()} title={isNew ? "가격표 등록" : "가격표 수정"} size="md" actions={2} onConfirm={save} confirmProps={{ children: isNew ? "등록" : "저장", loading: s.saving }} note={!isNew && footerAction}>
      <div className="ds-stack">
        {s.formError && <Banner tone="error" title={s.formError} />}
        <div className="cls-form-row">
          <TextField label="가격표 이름" placeholder="예: hobby" value={v.name} onValueChange={set("name")} error={s.errors.name} limit={50} required />
          <Dropdown label="수업 종류" options={CLASS_TYPE_OPTIONS} value={v.class_type} onChange={set("class_type")} error={s.errors.class_type} />
        </div>
        <Dropdown
          label="세션 할인"
          options={[{ value: "", label: "할인 없음" }, ...tables.filter((t) => t.is_active || String(t.id) === v.discount_table_id).map((t) => ({ value: String(t.id), label: t.is_active ? t.name : `${t.name} (사용 안 함)` }))]}
          value={v.discount_table_id}
          onChange={(x) => set("discount_table_id")(x ?? "")}
          error={s.errors.discount_table_id}
          hint={chosen ? tiersSummary(chosen.tiers, true) || "구간 할인율이 모두 0%입니다." : "수업관리 > 할인에서 만든 세션 할인 중 고릅니다."}
        />
        {isNew ? (
          <div className="cls-form-row">
            <TextField label="1세션 가격" inputMode="numeric" suffix="원" value={v.price} onValueChange={set("price")} error={s.errors.price} required />
            <DatePicker label="적용 시작일" value={v.effective_from} onChange={(x) => set("effective_from")(x ?? "")} error={s.errors.effective_from} required />
          </div>
        ) : (
          <>
            <p className="cls-hint">
              지금 가격 {won(plan.price)} ({plan.effective_from}부터). 가격은 목록의 가격 변경으로 바꿉니다.
            </p>
            <Switch label="사용" description="끄면 그룹 수업을 만들 때 고를 수 없고 가격표 미리보기에서 빠집니다." checked={v.is_active} onChange={set("is_active")} />
          </>
        )}
      </div>
    </Modal>
  );
}

function PlanPriceModal({ plan, onClose, onSaved }) {
  const [v, setV] = useState({ price: plan.next ? String(plan.next.price) : String(plan.price ?? ""), effective_from: plan.next?.effective_from ?? today() });
  const s = useSubmit();
  const set = (k) => (x) => {
    setV((o) => ({ ...o, [k]: x }));
    s.setErrors((o) => ({ ...o, [k]: undefined }));
  };
  const save = () =>
    s.run(async () => {
      await api(`/api/class/pricing/plans/${plan.id}/prices`, { method: "POST", body: { price: digits(v.price), effective_from: v.effective_from } });
      onSaved();
    });
  return (
    <Modal open onClose={(why) => why !== "confirm" && onClose()} title={`${plan.name} 가격 변경`} size="md" actions={2} onConfirm={save} confirmProps={{ children: "저장", loading: s.saving }}>
      <div className="ds-stack">
        {s.formError && <Banner tone="error" title={s.formError} />}
        <p className="cls-hint">
          지금 가격 {won(plan.price)} ({plan.effective_from ?? "-"}부터)
        </p>
        <div className="cls-form-row">
          <TextField label="새 1세션 가격" inputMode="numeric" suffix="원" value={v.price} onValueChange={set("price")} error={s.errors.price} required />
          <DatePicker label="적용 시작일" hint="오늘 이후. 이 날짜부터 새 수강 등록에 씁니다." value={v.effective_from} onChange={(x) => set("effective_from")(x ?? "")} error={s.errors.effective_from} required />
        </div>
        {plan.history.length > 1 && (
          <p className="cls-note">
            이력: {plan.history.map((h) => `${h.effective_from} ${won(h.price)}`).join(" · ")}
          </p>
        )}
      </div>
    </Modal>
  );
}

/** 개인 수업 가격 등록・수정: 코치 × 수업 인원마다 1인당 가격(적용 시작일)과 세션 할인 구간 */
function PrivatePriceModal({ coach, coaches, counts, onClose, onSaved }) {
  const isNew = !coach;
  const [coachId, setCoachId] = useState(coach ? String(coach.coach_id) : "");
  const [prices, setPrices] = useState(() => Object.fromEntries(counts.map((n) => [n, coach?.prices[String(n)].price == null ? "" : String(coach.prices[String(n)].price)])));
  const [tiers, setTiers] = useState(() => Object.fromEntries(counts.map((n) => [n, tiersToDraft(coach?.prices[String(n)].tiers ?? [])])));
  const [tab, setTab] = useState(String(counts[0]));
  const [since, setSince] = useState(today());
  const s = useSubmit();
  const n = Number(tab);
  const save = () =>
    s.run(async () => {
      if (!coachId) {
        s.setErrors({ coach_id: "코치를 선택하세요." });
        throw new Error("코치를 선택하세요.");
      }
      const body = {
        effective_from: since,
        prices: Object.fromEntries(counts.map((k) => [String(k), prices[k].trim() === "" ? null : digits(prices[k])])),
        tiers: Object.fromEntries(counts.map((k) => [String(k), draftToTiers(tiers[k], false)])),
      };
      const { data } = await api(`/api/class/pricing/private/${coachId}`, { method: "PUT", body });
      onSaved(data.changed);
    });
  // 서버 오류 키 tiers.{인원}.{i}.{칸} → 그 인원 탭에 빨간 표시
  const tierError = (k) => Object.keys(s.errors).some((e) => e.startsWith(`tiers.${k}.`));
  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={isNew ? "개인 수업 가격 등록" : `${coach.name} 개인 수업 가격`}
      size="lg"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: "저장", loading: s.saving }}
    >
      <div className="ds-stack">
        {s.formError && <Banner tone="error" title={s.formError} />}
        {isNew && (
          <Dropdown
            label="코치"
            placeholder="선택"
            options={coaches.map((c) => ({ value: String(c.id), label: c.name }))}
            value={coachId}
            onChange={(x) => setCoachId(x ?? "")}
            error={s.errors.coach_id}
            hint="이 지점에서 역할이 코치인 스태프와 원장"
            required
          />
        )}
        <div className="cls-form-row cls-form-row--3">
          {counts.map((k) => (
            <TextField
              key={k}
              label={`${ratio(k)} 1인당`}
              inputMode="numeric"
              suffix="원"
              placeholder="받지 않음"
              value={prices[k]}
              onValueChange={(x) => setPrices((o) => ({ ...o, [k]: x }))}
              error={s.errors[`prices.${k}`]}
            />
          ))}
        </div>
        <DatePicker label="가격 적용 시작일" hint="바꾼 인원 구성만 이 날짜부터 새 가격으로 바뀝니다. 비운 칸은 이 날짜부터 받지 않습니다." value={since} onChange={(x) => setSince(x ?? "")} error={s.errors.effective_from} required />
        <div className="ds-stack ds-stack--item">
          <SectionTitle
            title="세션 할인"
            meta="1회 등록 세션 수 구간별 할인율 · 수업 인원마다 따로"
            actions={
              <Menu
                trigger={
                  <Button variant="outline" size="sm" icon={LuCopy}>
                    다른 인원 구간 복사
                  </Button>
                }
                items={counts.filter((k) => k !== n).map((k) => ({ label: `${ratio(k)} 구간 가져오기`, disabled: !tiers[k].length, onClick: () => setTiers((o) => ({ ...o, [n]: tiers[k].map((t) => ({ ...t })) })) }))}
              />
            }
          />
          <Tabs
            variant="segment"
            label="수업 인원"
            items={counts.map((k) => ({ value: String(k), label: `${ratio(k)}${tiers[k].length ? ` ${tiers[k].length}` : ""}${tierError(k) ? " !" : ""}` }))}
            value={tab}
            onChange={setTab}
          />
          <TierRows key={tab} rows={tiers[n]} onChange={(x) => { setTiers((o) => ({ ...o, [n]: x })); s.setErrors({}); }} errors={s.errors} prefix={`tiers.${n}`} label={`${ratio(n)} 할인 구간`} />
          <p className="cls-note">MAX를 비우면 ∞입니다. 구간이 없으면 세션 할인이 없습니다. 2명 이상 수업은 대표 1명이 1인당 가격 × 인원으로 일괄 결제합니다.</p>
        </div>
      </div>
    </Modal>
  );
}

function SendPriceModal({ onClose, onSent }) {
  const text = useApiData("/api/class/pricing/table-text");
  const [v, setV] = useState({ name: "", phone: "" });
  const s = useSubmit();
  const set = (k) => (x) => {
    setV((o) => ({ ...o, [k]: x }));
    s.setErrors((o) => ({ ...o, [k]: undefined }));
  };
  const send = () =>
    s.run(async () => {
      const { data } = await api("/api/class/pricing/send", { method: "POST", body: { name: nfc(v.name.trim()), phone: v.phone } });
      const failed = data.logs.find((l) => l.status === "failed");
      onSent(failed ? { tone: "error", message: `보내지 못했습니다: ${failed.fail_reason}` } : { tone: "success", message: "가격표를 보냈습니다. 결과는 메시지 내역에서 확인합니다." });
    });
  return (
    <Modal open onClose={(why) => why !== "confirm" && onClose()} title="가격표 보내기" description="알림톡 '수업 가격표 안내'(PRICE_TABLE)로 보냅니다." size="md" actions={2} onConfirm={send} confirmProps={{ children: "보내기", loading: s.saving }}>
      <div className="ds-stack">
        {s.formError && <Banner tone="error" title={s.formError} />}
        <div className="cls-form-row">
          <TextField label="받는 사람" placeholder="홍길동" value={v.name} onValueChange={set("name")} error={s.errors.name} limit={50} required />
          <TextField label="연락처" inputMode="tel" placeholder="010-1234-5678" value={v.phone} onValueChange={set("phone")} error={s.errors.phone} required />
        </div>
        <TextField label="#{가격표}에 들어갈 내용" multiline height={160} value={text.data?.text ?? ""} readOnly />
      </div>
    </Modal>
  );
}

/** 가격표 미리보기를 새 창에서 인쇄(PDF 저장)한다. 인쇄 문서는 앱 화면과 따로 두어 화면 테마와 관계없이 흰 바탕으로 나온다. */
function printPreview(p) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const head = p.preview_counts.map((n) => `<th>${n === 1 ? "1회" : `월 ${n}회`}</th>`).join("");
  const body = p.preview
    .map((r) => `<tr><th scope="row">${esc(r.name)}</th>${r.cells.map((c) => `<td>${won(c.amount)}${c.rate > 0 ? `<br><small>${rateText(c.rate)} 할인</small>` : ""}</td>`).join("")}</tr>`)
    .join("");
  const prepay = p.prepay_notes.map((n) => `<p>${esc(n.plans.join(", "))}: 3개월 이상 한 번에 등록・결제하면 월 ${n.min_sessions}회 이상인 달은 ${rateText(n.rate)} 할인됩니다.</p>`).join("");
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>수업 가격표</title>
<style>body{font-family:sans-serif;margin:24px;color:#000}h1{font-size:20px}table{width:100%;border-collapse:collapse;font-size:14px}th,td{border:1px solid #999;padding:8px 10px;text-align:right}thead th,th[scope=row]{background:#f2f2f2}th[scope=row],thead th:first-child{text-align:left}small{color:#555}p{font-size:13px}</style>
</head><body><h1>수업 가격표</h1><p>그룹 수업 · 1세션 정가 기준, 세션 할인 적용 후 금액</p>
<table><thead><tr><th>가격표</th>${head}</tr></thead><tbody>${body}</tbody></table>${prepay}</body></html>`;
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(html);
  w.document.close();
  w.focus();
  w.print();
}
