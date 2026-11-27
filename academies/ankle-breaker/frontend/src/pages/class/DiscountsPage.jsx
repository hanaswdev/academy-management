import { useState } from "react";
import { LuChevronRight, LuPencil, LuPlus, LuTrash2 } from "react-icons/lu";
import {
  Banner,
  Button,
  Card,
  Checkbox,
  Dropdown,
  EmptyState,
  Modal,
  SectionTitle,
  Status,
  Switch,
  Table,
  Tag,
  TextField,
  nfc,
  useToast,
} from "../../design-system";
import { DISCOUNT_TYPES, DISCOUNT_TYPE_OPTIONS, DISCOUNT_TYPE_TONES, rangeText, rateText, ratio, won } from "../../constants/classes";
import { useApiData } from "../../hooks/useApiData";
import { ApiError, api } from "../../utils/api";
import TierRows from "./TierRows";
import { draftToTiers, tiersToDraft } from "./tiers";
import "./ClassPage.css";

const num = (v) => (v == null ? "" : String(v));

/** 수업관리 > 할인 (docs/specs/14_CLASS_DISCOUNTS.md). 현재 지점 */
export default function DiscountsPage() {
  const disc = useApiData("/api/class/discounts");
  const pricing = useApiData("/api/class/pricing");
  const d = disc.data;
  return (
    <div className="ds-stack ds-stack--section">
      {disc.error && <Banner tone="error" title={disc.error} action={{ label: "다시 시도", onClick: disc.reload }} />}
      {d && (
        <>
          <RulesSection maxRate={d.max_discount_rate} onSaved={disc.reload} />
          <TablesSection
            tables={d.tables}
            onSaved={() => {
              disc.reload();
              pricing.reload();
            }}
          />
          <PoliciesSection policies={d.policies} onSaved={disc.reload} />
          <Simulator data={d} pricing={pricing.data} />
        </>
      )}
    </div>
  );
}

function RulesSection({ maxRate, onSaved }) {
  const toast = useToast();
  const [value, setValue] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const v = value ?? String(maxRate);
  const save = async () => {
    setSaving(true);
    try {
      await api("/api/class/discounts/settings", { method: "PUT", body: { max_discount_rate: v } });
      setValue(null);
      setError(null);
      toast({ tone: "success", message: "최대 할인율을 저장했습니다." });
      onSaved();
    } catch (err) {
      setError(err.fields?.max_discount_rate ?? err.message);
    } finally {
      setSaving(false);
    }
  };
  const steps = ["정가 = 1세션 가격 × 세션 수", "세션 할인", "가족 할인", "추가 할인", `합계 최대 ${rateText(maxRate)}`, "원 단위 내림"];
  return (
    <section className="ds-stack ds-stack--item" aria-label="할인 적용 규칙">
      <SectionTitle title="할인 적용 규칙" />
      <Card>
        <div className="cls-rules">
          <span className="cls-add cls-rules__rate">
            <TextField label="최대 할인율" inputMode="decimal" suffix="%" value={v} onValueChange={(x) => { setValue(x); setError(null); }} error={error} />
          </span>
          <Button variant="secondary" onClick={save} loading={saving} disabled={value == null}>
            저장
          </Button>
          <div className="ds-stack ds-stack--text">
            <span className="ds-field__label">할인 적용 순서</span>
            <ol className="cls-order">
              {steps.map((s, i) => (
                <li key={s}>
                  <Tag size="sm" tone={i === 4 ? "amber" : "gray"}>
                    {i + 1} {s}
                  </Tag>
                  {i < steps.length - 1 && <LuChevronRight size={14} aria-hidden="true" />}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </Card>
      <p className="cls-note">세션・가족・추가 할인의 합계가 정가의 최대 할인율을 넘으면 그만큼만 할인합니다(추가 → 가족 할인부터 줄임). 이미 등록한 수강 금액은 정책을 바꿔도 바뀌지 않습니다.</p>
    </section>
  );
}

/** 세션 할인 구간표 편집(통째로 저장). group이면 3개월 선등록 칸이 있다. */
/** 세션 할인 레코드 추가・수정: 이름 + 월 세션 수 구간(할인율, 3개월 선등록 할인율) */
function TableFormModal({ table, onClose, onSaved, footerAction }) {
  const isNew = !table;
  const [name, setName] = useState(table?.name ?? "");
  const [active, setActive] = useState(table?.is_active ?? true);
  const [rows, setRows] = useState(() => tiersToDraft(table?.tiers ?? [{ min_sessions: 1, max_sessions: 3, rate: 0, prepay_rate: 0 }]));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    setFormError(null);
    try {
      const body = { name: nfc(name.trim()), is_active: active, tiers: draftToTiers(rows, true) };
      const { data } = isNew ? await api("/api/class/discounts/tables", { method: "POST", body }) : await api(`/api/class/discounts/tables/${table.id}`, { method: "PUT", body });
      onSaved(data);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title={isNew ? "세션 할인 추가" : "세션 할인 수정"}
      description="한 달(달력 기준) 등록 횟수 구간별 할인율. 가격 > 그룹 수업 가격표에서 이 할인을 고릅니다."
      size="lg"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: isNew ? "추가" : "저장", loading: saving }}
      note={!isNew && footerAction}
    >
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <TextField label="할인 이름" placeholder="예: B그룹 세션 할인" value={name} onValueChange={(x) => { setName(x); setErrors((o) => ({ ...o, name: undefined })); }} error={errors.name} limit={50} required />
        <TierRows rows={rows} onChange={(x) => { setRows(x); setErrors({}); }} errors={errors} prepay unitLabel="월 세션" />
        <p className="cls-note">MAX를 비우면 ∞입니다. 구간은 겹칠 수 없습니다. 3개월 이상을 한 번에 결제하면 각 달 구간의 3개월 선등록 할인율을 씁니다(빈 칸이면 선등록 할인 없음).</p>
        {!isNew && <Switch label="사용" description="끄면 가격표에서 새로 고를 수 없습니다. 이미 고른 가격표는 그대로 씁니다." checked={active} onChange={setActive} />}
      </div>
    </Modal>
  );
}

/** 세션 할인 레코드 목록(A그룹 세션 할인, B그룹 세션 할인 …) */
function TablesSection({ tables, onSaved }) {
  const toast = useToast();
  const [modal, setModal] = useState(null); // {row?}
  const remove = async (t) => {
    const ok = await Modal.confirm({ title: `${t.name}을(를) 삭제할까요?`, description: "가격표에서 쓰는 할인은 삭제할 수 없습니다.", confirmTone: "error", confirmProps: { children: "삭제" } });
    if (!ok) return;
    try {
      await api(`/api/class/discounts/tables/${t.id}`, { method: "DELETE" });
      setModal(null);
      toast({ tone: "success", message: "삭제했습니다." });
      onSaved();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const tierColumns = [
    { key: "range", label: "월 세션 수", render: (t) => rangeText(t.min_sessions, t.max_sessions) },
    { key: "rate", label: "할인율", align: "right", render: (t) => <span className="cls-strong">{rateText(t.rate)}</span> },
    { key: "prepay", label: "3개월 선등록", align: "right", render: (t) => (t.prepay_rate == null ? <span className="cls-muted">-</span> : rateText(t.prepay_rate)) },
  ];
  return (
    <section className="ds-stack ds-stack--item" aria-label="그룹 세션 할인">
      <SectionTitle
        title="그룹 세션 할인"
        meta="가격표마다 고르는 할인 · 월 등록 횟수 구간별 자동 적용"
        actions={
          <Button variant="primary" icon={LuPlus} onClick={() => setModal({})}>
            세션 할인 추가
          </Button>
        }
      />
      {!tables.length ? (
        <Card>
          <EmptyState title="세션 할인이 없습니다" description="세션 할인 추가를 눌러 구간별 할인율을 만드세요." />
        </Card>
      ) : (
        <div className="cls-grid-2">
          {tables.map((t) => (
            <Card
              key={t.id}
              title={
                <span className="cls-toolbar">
                  {t.name}
                  {!t.is_active && <Status tone="gray">사용 안 함</Status>}
                </span>
              }
              description={t.plan_count ? `가격표 ${t.plan_count}개에서 사용` : "쓰는 가격표 없음"}
              actions={
                <Button variant="outline" size="sm" icon={LuPencil} onClick={() => setModal({ row: t })}>
                  수정
                </Button>
              }
            >
              <Table label={`${t.name} 구간`} columns={tierColumns} rows={t.tiers} rowKey={(x) => x.min_sessions} empty="구간이 없습니다(할인 없음)." />
            </Card>
          ))}
        </div>
      )}
      <p className="cls-note">여러 달을 한 번에 등록하면 달마다 세션 수를 세어 달별로 적용합니다. 개인 수업 세션 할인은 수업관리 &gt; 가격에서 코치・수업 인원별로 정합니다.</p>
      {modal && (
        <TableFormModal
          table={modal.row}
          onClose={() => setModal(null)}
          footerAction={
            modal.row && (
              <Button variant="ghost" size="sm" icon={LuTrash2} onClick={() => remove(modal.row)} disabled={modal.row.plan_count > 0}>
                삭제
              </Button>
            )
          }
          onSaved={() => {
            setModal(null);
            toast({ tone: "success", message: "저장했습니다." });
            onSaved();
          }}
        />
      )}
    </section>
  );
}

function PolicyFormModal({ policy, onClose, onSaved, footerAction }) {
  const isNew = !policy;
  const [v, setV] = useState({
    title: policy?.title ?? "",
    discount_type: policy?.discount_type ?? "family",
    condition_text: policy?.condition_text ?? "",
    mode: policy?.amount != null ? "amount" : "rate",
    value: policy ? num(policy.amount ?? policy.rate) : "",
    is_active: policy?.is_active ?? true,
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (k) => (x) => {
    setV((s) => ({ ...s, [k]: x }));
    setErrors((s) => ({ ...s, [k]: undefined, rate: undefined, amount: undefined }));
  };
  const manual = v.discount_type === "manual";
  const save = async () => {
    setSaving(true);
    setFormError(null);
    try {
      const val = v.value.trim() === "" ? null : v.value.replace(/,/g, "");
      const body = {
        title: nfc(v.title.trim()),
        discount_type: v.discount_type,
        condition_text: nfc(v.condition_text.trim()),
        rate: v.mode === "rate" ? val : null,
        amount: v.mode === "amount" ? val : null,
        is_active: v.is_active,
      };
      const { data } = isNew ? await api("/api/class/discounts/policies", { method: "POST", body }) : await api(`/api/class/discounts/policies/${policy.id}`, { method: "PUT", body });
      onSaved(data);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal open onClose={(why) => why !== "confirm" && onClose()} title={isNew ? "할인 등록" : "할인 수정"} size="md" actions={2} onConfirm={save} confirmProps={{ children: isNew ? "등록" : "저장", loading: saving }} note={!isNew && footerAction}>
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <div className="cls-form-row">
          <TextField label="할인 제목" value={v.title} onValueChange={set("title")} error={errors.title} limit={50} required />
          <Dropdown label="할인 유형" options={DISCOUNT_TYPE_OPTIONS} value={v.discount_type} onChange={set("discount_type")} error={errors.discount_type} />
        </div>
        <TextField label="할인 조건" value={v.condition_text} onValueChange={set("condition_text")} error={errors.condition_text} limit={255} />
        <div className="cls-form-row">
          <Dropdown
            label="할인 방식"
            options={[
              { value: "rate", label: "할인율(%)" },
              { value: "amount", label: "할인 금액(원)" },
            ]}
            value={v.mode}
            onChange={set("mode")}
          />
          <TextField
            label={v.mode === "rate" ? "할인율" : "할인 금액"}
            inputMode={v.mode === "rate" ? "decimal" : "numeric"}
            suffix={v.mode === "rate" ? "%" : "원"}
            hint={manual ? "비우면 수강 등록 때 직접 입력합니다." : "가족 할인은 세션 할인 후 금액 기준, 두 번째 사람부터 1인당"}
            value={v.value}
            onValueChange={set("value")}
            error={errors.rate || errors.amount}
            required={!manual}
          />
        </div>
        {!isNew && <Switch label="사용" description="끄면 수강 등록에서 고를 수 없습니다." checked={v.is_active} onChange={set("is_active")} />}
      </div>
    </Modal>
  );
}

function PoliciesSection({ policies, onSaved }) {
  const toast = useToast();
  const [modal, setModal] = useState(null); // {row?}
  const remove = async (p) => {
    const ok = await Modal.confirm({ title: `${p.title}을(를) 삭제할까요?`, description: "이미 등록한 수강의 할인 금액은 그대로입니다.", confirmTone: "error", confirmProps: { children: "삭제" } });
    if (!ok) return;
    try {
      await api(`/api/class/discounts/policies/${p.id}`, { method: "DELETE" });
      setModal(null);
      onSaved();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const columns = [
    { key: "title", label: "할인 제목", render: (p) => <span className="cls-strong">{p.title}</span> },
    { key: "discount_type", label: "할인 유형", render: (p) => <Tag size="sm" tone={DISCOUNT_TYPE_TONES[p.discount_type]}>{DISCOUNT_TYPES[p.discount_type]}</Tag> },
    { key: "condition_text", label: "할인 조건", wrap: true, render: (p) => p.condition_text || "-" },
    { key: "rate", label: "할인율", align: "right", render: (p) => (p.rate != null ? rateText(p.rate) : p.discount_type === "manual" && p.amount == null ? <span className="cls-muted">직접 입력</span> : "-") },
    { key: "amount", label: "할인 금액", align: "right", render: (p) => (p.amount != null ? won(p.amount) : p.discount_type === "manual" && p.rate == null ? <span className="cls-muted">직접 입력</span> : "-") },
    { key: "is_active", label: "상태", render: (p) => (p.is_active ? <Status tone="success">사용</Status> : <Status tone="gray">사용 안 함</Status>) },
  ];
  return (
    <section className="ds-stack ds-stack--item" aria-label="가족・추가 할인 정책">
      <SectionTitle
        title="가족・추가 할인 정책"
        meta="수강 등록 때 관리자가 선택해서 적용"
        actions={
          <Button variant="primary" icon={LuPlus} onClick={() => setModal({})}>
            할인 등록
          </Button>
        }
      />
      <Table label="할인 정책" columns={columns} rows={policies} rowKey={(p) => p.id} onRowClick={(p) => setModal({ row: p })} empty="등록된 할인 정책이 없습니다." />
      <p className="cls-note">할인율 또는 할인 금액 중 하나만 입력합니다. 가족 할인은 같은 가족이 동시에 수강 중일 때 두 번째 사람부터 1인당 적용합니다.</p>
      {modal && (
        <PolicyFormModal
          policy={modal.row}
          onClose={() => setModal(null)}
          footerAction={
            modal.row && (
              <Button variant="ghost" size="sm" icon={LuTrash2} onClick={() => remove(modal.row)}>
                삭제
              </Button>
            )
          }
          onSaved={() => {
            setModal(null);
            toast({ tone: "success", message: "저장했습니다." });
            onSaved();
          }}
        />
      )}
    </section>
  );
}

/** 할인 계산해 보기: 수강 등록(19)과 같은 계산 */
function Simulator({ data, pricing }) {
  const families = data.policies.filter((p) => p.discount_type === "family" && p.is_active);
  const coaches = pricing?.private ?? [];
  const firstTable = data.tables.find((t) => t.is_active);
  const [v, setV] = useState({ class_kind: "group", unit_price: "40000", months: "8", sessions: "4", table: firstTable ? String(firstTable.id) : "", coach_id: "", students: "1", prepay: false, family: "", manual: "" });
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const set = (k) => (x) => {
    setV((s) => ({ ...s, [k]: x }));
    setResult(null);
  };
  const run = async () => {
    setError(null);
    try {
      const manual = v.manual.trim();
      const body = {
        class_kind: v.class_kind,
        unit_price: v.unit_price.replace(/,/g, ""),
        month_counts: v.months.split(/[ ,]+/).filter(Boolean).map(Number),
        sessions: v.sessions,
        coach_id: v.coach_id ? Number(v.coach_id) : null,
        students_per_coach: Number(v.students),
        discount_table_id: v.table ? Number(v.table) : null,
        prepay: v.prepay,
        family_policy_id: v.family ? Number(v.family) : null,
        ...(manual.endsWith("%") ? { manual_rate: manual.slice(0, -1) } : manual ? { manual_amount: manual.replace(/,/g, "") } : {}),
      };
      const { data: r } = await api("/api/class/discounts/simulate", { method: "POST", body });
      setResult(r);
    } catch (err) {
      setError(err.fields ? Object.values(err.fields)[0] : err.message);
    }
  };
  const group = v.class_kind === "group";
  return (
    <section className="ds-stack ds-stack--item" aria-label="할인 계산해 보기">
      <SectionTitle title="할인 계산해 보기" meta="수강 등록과 같은 순서로 계산합니다" />
      <Card>
        <div className="cls-grid-2">
          <div className="ds-stack">
            <div className="cls-form-row">
              <Dropdown
                label="수업 종류"
                options={[
                  { value: "group", label: "그룹 수업" },
                  { value: "private", label: "개인 수업" },
                ]}
                value={v.class_kind}
                onChange={set("class_kind")}
              />
              <TextField label="1세션 가격" inputMode="numeric" suffix="원" value={v.unit_price} onValueChange={set("unit_price")} />
            </div>
            {group ? (
              <div className="cls-form-row">
                <Dropdown label="세션 할인" options={[{ value: "", label: "할인 없음" }, ...data.tables.map((t) => ({ value: String(t.id), label: t.name }))]} value={v.table} onChange={(x) => set("table")(x ?? "")} />
                <TextField label="달마다 세션 수" hint="여러 달이면 쉼표로 나눕니다. 예: 8, 8, 8" value={v.months} onValueChange={set("months")} />
              </div>
            ) : (
              <div className="cls-form-row cls-form-row--3">
                <Dropdown label="코치" placeholder={coaches.length ? "선택" : "가격 등록된 코치 없음"} options={coaches.map((c) => ({ value: String(c.coach_id), label: c.name }))} value={v.coach_id} onChange={(x) => set("coach_id")(x ?? "")} />
                <Dropdown label="수업 인원" options={(pricing?.students_per_coach ?? [1, 2, 3, 5, 10]).map((n) => ({ value: String(n), label: ratio(n) }))} value={v.students} onChange={(x) => set("students")(x ?? "1")} />
                <TextField label="세션 수" inputMode="numeric" suffix="회" value={v.sessions} onValueChange={set("sessions")} />
              </div>
            )}
            <div className="cls-form-row">
              <Dropdown label="가족 할인" options={[{ value: "", label: "적용 안 함" }, ...families.map((p) => ({ value: String(p.id), label: `${p.title} (${p.rate != null ? rateText(p.rate) : won(p.amount)})` }))]} value={v.family} onChange={(x) => set("family")(x ?? "")} />
              <TextField label="추가 할인" hint="금액, 또는 비율이면 % 붙여 입력. 예: 10000 / 5%" value={v.manual} onValueChange={set("manual")} />
            </div>
            {group && <Checkbox label="3개월 이상 한 번에 결제(선등록)" checked={v.prepay} onChange={set("prepay")} />}
            <span>
              <Button variant="secondary" onClick={run}>
                계산
              </Button>
            </span>
            {error && <Banner tone="error" title={error} />}
          </div>
          <div className="cls-calc" aria-live="polite">
            {!result ? (
              <p className="cls-hint">값을 넣고 계산을 누르세요.</p>
            ) : (
              <>
                <div className="cls-calc__row">
                  <span>정가 ({won(result.unit_price)} × {result.sessions}회)</span>
                  <span>{won(result.list_amount)}</span>
                </div>
                {result.months.length > 1 &&
                  result.months.map((m, i) => (
                    <div key={i} className="cls-calc__row cls-muted">
                      <span>
                        {i + 1}번째 달 {m.sessions}회 · {rateText(m.rate)}
                      </span>
                      <span>-{won(m.discount)}</span>
                    </div>
                  ))}
                <div className="cls-calc__row cls-calc__row--minus">
                  <span>세션 할인{result.prepay_applied ? " (선등록)" : ""}</span>
                  <span>-{won(result.session_discount_amount)}</span>
                </div>
                <div className="cls-calc__row cls-calc__row--minus">
                  <span>가족 할인</span>
                  <span>-{won(result.family_discount_amount)}</span>
                </div>
                <div className="cls-calc__row cls-calc__row--minus">
                  <span>추가 할인</span>
                  <span>-{won(result.manual_discount_amount)}</span>
                </div>
                <div className="cls-calc__row cls-calc__row--total">
                  <span>총 금액 (총 할인 {rateText(result.list_amount ? Math.round((result.discount_amount * 10000) / result.list_amount) / 100 : 0)})</span>
                  <span>{won(result.total_amount)}</span>
                </div>
                {result.capped && <Banner tone="warning" title={`최대 할인율 ${rateText(result.max_discount_rate)} 적용`} description="할인 합계가 상한을 넘어 추가 → 가족 할인부터 줄였습니다." />}
              </>
            )}
          </div>
        </div>
      </Card>
    </section>
  );
}
