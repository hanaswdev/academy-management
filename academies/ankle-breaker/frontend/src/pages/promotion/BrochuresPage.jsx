import { useState } from "react";
import { LuMapPin, LuPaperclip, LuPlus, LuSearch, LuSend, LuTrash2 } from "react-icons/lu";
import { Banner, Button, Dropdown, Link, Modal, SectionTitle, Status, Table, Tabs, Tag, TextField, nfc, useToast } from "../../design-system";
import { WEEKDAYS } from "../../constants/facility";
import { BROCHURE_STATUSES, BROCHURE_STATUS_OPTIONS, PRODUCTION_STATUS_TONES } from "../../constants/promotion";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import BrochureFormModal from "./BrochureFormModal";
import ComplexFormModal from "./ComplexFormModal";
import DistributionFormModal from "./DistributionFormModal";
import { PaidCell } from "./PromoFields";
import StreetFormModal from "./StreetFormModal";
import { tel, won } from "./promo";
import "./PromotionPage.css";

const ALL = "";

function TwoLine({ main, sub, strong }) {
  return (
    <span className="promo-two">
      <span className={strong ? "promo-two__main is-strong" : "promo-two__main"}>{main}</span>
      {sub && <span className="promo-two__sub">{sub}</span>}
    </span>
  );
}

const mapLink = (url) =>
  url ? (
    <Link href={url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
      <span className="promo-files">
        <LuMapPin size={14} aria-hidden="true" />
        지도
      </span>
    </Link>
  ) : (
    <span className="promo-muted">-</span>
  );

/** 홍보 > 전단지 (docs/specs/08_BROCHURES.md): 제작, 아파트 단지, 단지 배포, 현장 배포 */
export default function BrochuresPage() {
  const toast = useToast();
  const brochures = useApiData("/api/promotion/brochures");
  const complexes = useApiData("/api/promotion/complexes");
  const dists = useApiData("/api/promotion/distributions");
  const streets = useApiData("/api/promotion/street-distributions");
  const opts = useApiData("/api/promotion/brochure-options");
  const [status, setStatus] = useState(ALL);
  const [tab, setTab] = useState("complexes");
  const [q, setQ] = useState("");
  const [school, setSchool] = useState(ALL);
  const [modal, setModal] = useState(null); // {kind, row}

  const reload = () => {
    brochures.reload();
    complexes.reload();
    dists.reload();
    streets.reload();
  };
  const close = () => setModal(null);
  const saved = (message) => () => {
    close();
    toast({ tone: "success", message });
    reload();
  };
  const remove = (path, title, description) => async () => {
    const ok = await Modal.confirm({ title, description, confirmTone: "error", confirmProps: { children: "삭제" } });
    if (!ok) return;
    try {
      await api(path, { method: "DELETE" });
      close();
      toast({ tone: "success", message: "삭제했습니다." });
      reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const deleteButton = (onClick) => (
    <Button variant="ghost" size="sm" icon={LuTrash2} onClick={onClick}>
      삭제
    </Button>
  );

  const brochureRows = (brochures.data ?? []).filter((b) => !status || b.status === status);
  const cx = complexes.data ?? [];
  const schools = [...new Set(cx.flatMap((c) => c.nearby_schools))].sort((a, b) => a.localeCompare(b, "ko"));
  const complexRows = cx.filter(
    (c) => (!school || c.nearby_schools.includes(school)) && (!q || c.name.toLowerCase().includes(nfc(q.trim()).toLowerCase())),
  );

  const brochureColumns = [
    { key: "title", label: "제목", render: (b) => <TwoLine main={b.title} strong /> },
    { key: "deposit_amount", label: "선금", align: "right", render: (b) => <PaidCell amount={b.deposit_amount} paidOn={b.deposit_paid_on} /> },
    { key: "balance_amount", label: "잔금", align: "right", render: (b) => <PaidCell amount={b.balance_amount} paidOn={b.balance_paid_on} /> },
    { key: "total_amount", label: "총비용", align: "right", render: (b) => <strong className="promo-num">{won(b.total_amount)}</strong> },
    { key: "quantity", label: "부수", align: "right", render: (b) => won(b.quantity) },
    {
      key: "stock",
      label: "남은 부수",
      align: "right",
      render: (b) => (
        <span className="promo-two is-end">
          <span className={b.stock < 0 ? "promo-two__main is-strong is-error" : "promo-two__main is-strong"}>{won(b.stock)}</span>
          <span className="promo-two__sub">
            {b.complex_qty || b.street_qty ? `단지 ${won(b.complex_qty)} · 현장 ${won(b.street_qty)}` : "배포 전"}
          </span>
        </span>
      ),
    },
    { key: "produced_on", label: "제작일", render: (b) => b.produced_on || "-" },
    { key: "vendor_name", label: "제작업체", render: (b) => (b.vendor_name ? <TwoLine main={b.vendor_name} sub={tel(b.vendor_phone)} /> : "-") },
    {
      key: "files",
      label: "파일",
      render: (b) =>
        b.files.length ? (
          <span className="promo-files">
            <LuPaperclip size={14} aria-hidden="true" />
            {b.files.length === 1 ? b.files[0].original_filename : `${b.files[0].original_filename} 외 ${b.files.length - 1}`}
          </span>
        ) : (
          <span className="promo-muted">-</span>
        ),
    },
    { key: "status", label: "상태", render: (b) => <Status tone={PRODUCTION_STATUS_TONES[b.status]}>{BROCHURE_STATUSES[b.status]}</Status> },
  ];
  const complexColumns = [
    { key: "name", label: "단지 이름", render: (c) => <span className={c.is_active ? "promo-two__main is-strong" : "promo-muted"}>{c.name}{c.is_active ? "" : " (비활성)"}</span> },
    {
      key: "nearby_schools",
      label: "주변 학교",
      render: (c) => (
        <span className="promo-chips">
          {c.nearby_schools.map((s) => (
            <Tag key={s} size="sm">
              {s}
            </Tag>
          ))}
        </span>
      ),
    },
    { key: "map_url", label: "지도", render: (c) => mapLink(c.map_url) },
    { key: "office_phone", label: "관리사무소", render: (c) => tel(c.office_phone) || "-" },
    { key: "households", label: "가구 수", align: "right", render: (c) => (c.households == null ? "-" : won(c.households)) },
    { key: "buildings", label: "동수", align: "right", render: (c) => c.buildings ?? "-" },
    { key: "boards", label: "게시판", align: "right", render: (c) => c.boards ?? "-" },
    { key: "default_fee", label: "게시 비용", align: "right", render: (c) => (c.default_fee == null ? "-" : won(c.default_fee)) },
    {
      key: "apply",
      label: "게시 신청 안내",
      render: (c) => (
        <span className="promo-apply">
          {c.apply_weekday && (
            <Tag size="sm" tone="blue">
              {WEEKDAYS[c.apply_weekday]}요일
            </Tag>
          )}
          <span className="promo-two__sub">{c.apply_note || (c.apply_weekday ? "" : "-")}</span>
        </span>
      ),
    },
  ];
  const distColumns = [
    { key: "distributed_on", label: "날짜" },
    { key: "complex_name", label: "단지", render: (d) => <TwoLine main={d.complex_name} strong /> },
    { key: "brochure_title", label: "전단지" },
    { key: "quantity", label: "부수", align: "right", render: (d) => won(d.quantity) },
    { key: "post", label: "게시 기간", render: (d) => (d.post_start ? `${d.post_start} ~ ${d.post_end ?? d.post_start}` : "-") },
    { key: "fee", label: "비용", align: "right", render: (d) => <PaidCell amount={d.fee} paidOn={d.paid_on} /> },
    { key: "note", label: "노트", render: (d) => d.note || "-" },
  ];
  const streetColumns = [
    { key: "distributed_on", label: "날짜" },
    { key: "time", label: "시간", render: (s) => (s.start_time ? `${s.start_time} ~ ${s.end_time ?? ""}` : "-") },
    { key: "brochure_title", label: "전단지" },
    { key: "quantity", label: "부수", align: "right", render: (s) => won(s.quantity) },
    { key: "location", label: "장소(주변 학교)", render: (s) => <TwoLine main={s.location} strong /> },
    { key: "map_url", label: "지도", render: (s) => mapLink(s.map_url) },
    { key: "staff_names", label: "담당자", render: (s) => s.staff_names.join(", ") },
    { key: "note", label: "노트", render: (s) => s.note || "-" },
  ];

  const TABS = [
    { value: "complexes", label: `아파트 단지 ${cx.length}` },
    { value: "distributions", label: `단지 배포 이력 ${(dists.data ?? []).length}` },
    { value: "street", label: `현장 배포 ${(streets.data ?? []).length}` },
  ];
  const brochureList = brochures.data ?? [];
  const loadError = brochures.error || complexes.error || dists.error || streets.error;

  return (
    <div className="ds-stack ds-stack--section">
      {loadError && <Banner tone="error" title={loadError} action={{ label: "다시 시도", onClick: reload }} />}

      <section className="ds-stack ds-stack--item" aria-label="전단지 제작">
        <SectionTitle
          title="전단지 제작"
          meta={`${brochureRows.length}건`}
          actions={
            <span className="promo-toolbar">
              <Dropdown aria-label="제작 상태" options={[{ value: ALL, label: "전체 상태" }, ...BROCHURE_STATUS_OPTIONS]} value={status} onChange={setStatus} />
              <Button variant="primary" icon={LuPlus} onClick={() => setModal({ kind: "brochure" })}>
                제작 등록
              </Button>
            </span>
          }
        />
        <Table
          label="전단지 제작"
          columns={brochureColumns}
          rows={brochureRows}
          rowKey={(b) => b.id}
          onRowClick={(row) => setModal({ kind: "brochure", row })}
          empty={brochures.loading ? "불러오는 중…" : "등록된 전단지가 없습니다."}
        />
        <p className="promo-note">남은 부수 = 부수 − (단지 배포 부수 + 현장 배포 부수). 지급일을 넣은 금액만 지출(홍보-전단지)로 등록됩니다.</p>
      </section>

      <section className="ds-stack ds-stack--item" aria-label="배포 관리">
        <Tabs variant="underline" label="배포 보기" items={TABS} value={tab} onChange={setTab} />
        <div className="promo-toolbar promo-toolbar--bar">
          {tab === "complexes" ? (
            <>
              <TextField aria-label="단지 검색" icon={LuSearch} placeholder="단지 이름 검색" value={q} onValueChange={setQ} />
              <Dropdown aria-label="주변 학교" options={[{ value: ALL, label: "전체 학교" }, ...schools.map((s) => ({ value: s, label: s }))]} value={school} onChange={setSchool} />
            </>
          ) : (
            <span />
          )}
          <span className="promo-toolbar">
            {tab === "complexes" && (
              <Button variant="outline" icon={LuPlus} onClick={() => setModal({ kind: "complex" })}>
                단지 등록
              </Button>
            )}
            {tab !== "street" ? (
              <Button variant="secondary" icon={LuSend} onClick={() => setModal({ kind: "distribution" })}>
                배포 등록
              </Button>
            ) : (
              <Button variant="secondary" icon={LuPlus} onClick={() => setModal({ kind: "street" })}>
                현장 배포 등록
              </Button>
            )}
          </span>
        </div>
        {tab === "complexes" && (
          <>
            <Table
              label="아파트 단지"
              columns={complexColumns}
              rows={complexRows}
              rowKey={(c) => c.id}
              onRowClick={(row) => setModal({ kind: "complex", row })}
              empty={complexes.loading ? "불러오는 중…" : "등록된 단지가 없습니다."}
            />
            <p className="promo-note">게시 비용은 기본값이며 배포 등록할 때 실제 비용으로 바꿀 수 있습니다.</p>
          </>
        )}
        {tab === "distributions" && (
          <Table
            label="단지 배포 이력"
            columns={distColumns}
            rows={dists.data ?? []}
            rowKey={(d) => d.id}
            onRowClick={(row) => setModal({ kind: "distribution", row })}
            empty={dists.loading ? "불러오는 중…" : "배포 이력이 없습니다."}
          />
        )}
        {tab === "street" && (
          <Table
            label="현장 배포"
            columns={streetColumns}
            rows={streets.data ?? []}
            rowKey={(s) => s.id}
            onRowClick={(row) => setModal({ kind: "street", row })}
            empty={streets.loading ? "불러오는 중…" : "현장 배포 기록이 없습니다."}
          />
        )}
      </section>

      {modal?.kind === "brochure" && (
        <BrochureFormModal
          brochure={modal.row}
          onClose={close}
          onSaved={saved(modal.row ? "저장했습니다." : "전단지를 등록했습니다.")}
          footerAction={
            modal.row &&
            deleteButton(
              remove(`/api/promotion/brochures/${modal.row.id}`, `${modal.row.title} 전단지를 삭제할까요?`, "지급한 비용으로 등록된 지출도 함께 지워집니다."),
            )
          }
        />
      )}
      {modal?.kind === "complex" && (
        <ComplexFormModal
          complex={modal.row}
          onClose={close}
          onSaved={saved(modal.row ? "저장했습니다." : "단지를 등록했습니다.")}
          footerAction={modal.row && deleteButton(remove(`/api/promotion/complexes/${modal.row.id}`, `${modal.row.name} 단지를 삭제할까요?`))}
        />
      )}
      {modal?.kind === "distribution" && (
        <DistributionFormModal
          distribution={modal.row}
          brochures={brochureList}
          complexes={cx}
          onClose={close}
          onSaved={saved(modal.row ? "저장했습니다." : "배포를 등록했습니다.")}
          footerAction={
            modal.row &&
            deleteButton(remove(`/api/promotion/distributions/${modal.row.id}`, "이 배포 기록을 삭제할까요?", "지급한 게시비로 등록된 지출도 함께 지워집니다."))
          }
        />
      )}
      {modal?.kind === "street" && (
        <StreetFormModal
          street={modal.row}
          brochures={brochureList}
          staff={opts.data?.staff ?? []}
          onClose={close}
          onSaved={saved(modal.row ? "저장했습니다." : "현장 배포를 등록했습니다.")}
          footerAction={modal.row && deleteButton(remove(`/api/promotion/street-distributions/${modal.row.id}`, "이 현장 배포 기록을 삭제할까요?"))}
        />
      )}
    </div>
  );
}
