import { useState } from "react";
import { LuCheck, LuPaperclip, LuPlus, LuSearch, LuTrash2 } from "react-icons/lu";
import { Banner, Button, Dropdown, Modal, SectionTitle, Status, Table, Tag, TextField, nfc, useToast } from "../../design-system";
import {
  INSTALL_STATES,
  INSTALL_STATE_OPTIONS,
  INSTALL_STATE_TONES,
  PRODUCTION_STATUSES,
  PRODUCTION_STATUS_OPTIONS,
  PRODUCTION_STATUS_TONES,
} from "../../constants/promotion";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import BannerFormModal from "./BannerFormModal";
import InstallationFormModal from "./InstallationFormModal";
import { PaidCell } from "./PromoFields";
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

const fileCount = (files) =>
  files.length ? (
    <span className="promo-files">
      <LuPaperclip size={14} aria-hidden="true" />
      {files.length === 1 ? files[0].original_filename : `${files[0].original_filename} 외 ${files.length - 1}`}
    </span>
  ) : (
    <span className="promo-muted">-</span>
  );

/** 홍보 > 현수막 (docs/specs/07_BANNERS.md): 제작과 설치 */
export default function BannersPage() {
  const toast = useToast();
  const banners = useApiData("/api/promotion/banners");
  const installs = useApiData("/api/promotion/banner-installations");
  const [q, setQ] = useState("");
  const [prodStatus, setProdStatus] = useState(ALL);
  const [bannerFilter, setBannerFilter] = useState(ALL);
  const [stateFilter, setStateFilter] = useState(ALL);
  const [editing, setEditing] = useState(null); // null | {} | banner
  const [installing, setInstalling] = useState(null); // null | {bannerId} | installation

  const bannerRows = (banners.data ?? []).filter(
    (b) =>
      (!prodStatus || b.status === prodStatus) &&
      (!q || `${b.title} ${b.content ?? ""}`.toLowerCase().includes(nfc(q.trim()).toLowerCase())),
  );
  const installRows = (installs.data ?? []).filter(
    (i) => (!bannerFilter || String(i.banner_id) === bannerFilter) && (!stateFilter || i.state === stateFilter),
  );
  const overdue = (installs.data ?? []).filter((i) => i.state === "overdue").length;

  const reload = () => {
    banners.reload();
    installs.reload();
  };
  const run = async (fn, message) => {
    try {
      await fn();
      if (message) toast({ tone: "success", message });
      reload();
      return true;
    } catch (err) {
      toast({ tone: "error", message: err.message });
      return false;
    }
  };
  const removeBanner = async (b) => {
    const ok = await Modal.confirm({
      title: `${b.title} 현수막을 삭제할까요?`,
      description: "지급한 비용으로 등록된 지출도 함께 지워집니다. 실제로 제작했다면 삭제 대신 취소로 바꾸세요.",
      confirmTone: "error",
      confirmProps: { children: "삭제" },
    });
    if (ok && (await run(() => api(`/api/promotion/banners/${b.id}`, { method: "DELETE" }), "삭제했습니다."))) setEditing(null);
  };
  const removeInstall = async (i) => {
    const ok = await Modal.confirm({
      title: `${i.location} 설치 기록을 삭제할까요?`,
      description: "지급한 비용으로 등록된 지출도 함께 지워집니다. 설치하지 않았다면 취소로 바꿔도 됩니다.",
      confirmTone: "error",
      confirmProps: { children: "삭제" },
    });
    if (ok && (await run(() => api(`/api/promotion/banner-installations/${i.id}`, { method: "DELETE" }), "삭제했습니다."))) setInstalling(null);
  };
  const confirmRemoval = (i) =>
    run(() => api(`/api/promotion/banner-installations/${i.id}/remove`, { method: "POST", body: {} }), `${i.location} 철거를 확인했습니다.`);

  const bannerColumns = [
    { key: "title", label: "제목 / 문구", render: (b) => <TwoLine main={b.title} sub={b.content} strong /> },
    { key: "size", label: "규격", render: (b) => b.size || "-" },
    { key: "quantity", label: "수량", align: "right", render: (b) => (b.quantity ? won(b.quantity) : "-") },
    { key: "deposit_amount", label: "선금", align: "right", render: (b) => <PaidCell amount={b.deposit_amount} paidOn={b.deposit_paid_on} /> },
    { key: "balance_amount", label: "잔금", align: "right", render: (b) => <PaidCell amount={b.balance_amount} paidOn={b.balance_paid_on} /> },
    { key: "total_amount", label: "총비용", align: "right", render: (b) => <strong className="promo-num">{won(b.total_amount)}</strong> },
    { key: "produced_on", label: "제작일", render: (b) => b.produced_on || "-" },
    { key: "vendor_name", label: "제작업체", render: (b) => (b.vendor_name ? <TwoLine main={b.vendor_name} sub={tel(b.vendor_phone)} /> : "-") },
    { key: "files", label: "파일", render: (b) => fileCount(b.files) },
    { key: "status", label: "상태", render: (b) => <Status tone={PRODUCTION_STATUS_TONES[b.status]}>{PRODUCTION_STATUSES[b.status]}</Status> },
  ];
  const installColumns = [
    { key: "location", label: "장소 / 현수막", render: (i) => <TwoLine main={i.location} sub={i.banner_title} strong /> },
    { key: "vendor_name", label: "설치업체", render: (i) => (i.vendor_name ? <TwoLine main={i.vendor_name} sub={tel(i.vendor_phone)} /> : "-") },
    {
      key: "period",
      label: "설치일 ~ 철거 예정일",
      render: (i) => (
        <TwoLine
          main={`${i.installed_on} ~ ${i.remove_on}`}
          sub={
            i.state === "overdue"
              ? `철거 예정일 ${-i.days_to_remove}일 지남`
              : i.remove_soon
                ? `철거 예정 D-${i.days_to_remove}`
                : i.state === "removed" && i.removed_on
                  ? `철거 ${i.removed_on}`
                  : null
          }
        />
      ),
    },
    { key: "deposit_amount", label: "선금", align: "right", render: (i) => <PaidCell amount={i.deposit_amount} paidOn={i.deposit_paid_on} /> },
    { key: "balance_amount", label: "잔금", align: "right", render: (i) => <PaidCell amount={i.balance_amount} paidOn={i.balance_paid_on} /> },
    { key: "total_amount", label: "총비용", align: "right", render: (i) => <strong className="promo-num">{won(i.total_amount)}</strong> },
    {
      key: "permit",
      label: "구청 신고",
      render: (i) => <TwoLine main={i.permit_reported ? "Y" : "N"} sub={i.permit_reported ? i.permit_contact : null} />,
    },
    { key: "files", label: "파일", render: (i) => fileCount(i.files) },
    {
      key: "state",
      label: "상태",
      render: (i) => (
        <span className="promo-state">
          <Status tone={INSTALL_STATE_TONES[i.state]}>{INSTALL_STATES[i.state]}</Status>
          {(i.state === "overdue" || i.remove_soon) && (
            <Button
              size="sm"
              variant="outline"
              icon={LuCheck}
              onClick={(e) => {
                e.stopPropagation();
                confirmRemoval(i);
              }}
            >
              철거 확인
            </Button>
          )}
        </span>
      ),
    },
  ];
  const deleteButton = (onClick) => (
    <Button variant="ghost" size="sm" icon={LuTrash2} onClick={onClick}>
      삭제
    </Button>
  );
  const loadError = banners.error || installs.error;

  return (
    <div className="ds-stack ds-stack--section">
      {loadError && <Banner tone="error" title={loadError} action={{ label: "다시 시도", onClick: reload }} />}

      <section className="ds-stack ds-stack--item" aria-label="현수막 제작">
        <SectionTitle
          title="현수막 제작"
          meta={`${bannerRows.length}건`}
          actions={
            <span className="promo-toolbar">
              <TextField aria-label="제작 검색" icon={LuSearch} placeholder="제목・문구 검색" value={q} onValueChange={setQ} />
              <Dropdown aria-label="제작 상태" options={[{ value: ALL, label: "전체 상태" }, ...PRODUCTION_STATUS_OPTIONS]} value={prodStatus} onChange={setProdStatus} />
              <Button variant="primary" icon={LuPlus} onClick={() => setEditing({})}>
                제작 등록
              </Button>
            </span>
          }
        />
        <Table
          label="현수막 제작"
          columns={bannerColumns}
          rows={bannerRows}
          rowKey={(b) => b.id}
          onRowClick={setEditing}
          empty={banners.loading ? "불러오는 중…" : "등록된 현수막이 없습니다."}
        />
        <p className="promo-note">총비용 = 선금 + 잔금. 지급일을 넣은 금액만 수입・지출에 지출(홍보-현수막)로 등록됩니다.</p>
      </section>

      <section className="ds-stack ds-stack--item" aria-label="현수막 설치">
        <SectionTitle
          title="현수막 설치"
          meta={
            <span className="promo-toolbar">
              {`${installRows.length}건`}
              {overdue > 0 && (
                <Tag size="sm" tone="red">
                  철거 확인 필요 {overdue}
                </Tag>
              )}
            </span>
          }
          actions={
            <span className="promo-toolbar">
              <Dropdown
                aria-label="현수막"
                searchable
                options={[{ value: ALL, label: "전체 현수막" }, ...(banners.data ?? []).map((b) => ({ value: String(b.id), label: b.title }))]}
                value={bannerFilter}
                onChange={setBannerFilter}
              />
              <Dropdown aria-label="설치 상태" options={[{ value: ALL, label: "전체 상태" }, ...INSTALL_STATE_OPTIONS]} value={stateFilter} onChange={setStateFilter} />
              <Button variant="secondary" icon={LuPlus} onClick={() => setInstalling({ bannerId: bannerFilter || undefined })}>
                설치 등록
              </Button>
            </span>
          }
        />
        <Table
          label="현수막 설치"
          columns={installColumns}
          rows={installRows}
          rowKey={(i) => i.id}
          onRowClick={setInstalling}
          empty={installs.loading ? "불러오는 중…" : "설치 기록이 없습니다."}
        />
        <p className="promo-note">상태는 날짜로 바뀝니다: 설치일 전 설치예정, 철거 예정일까지 설치중, 그 뒤는 철거 확인 필요. 설치 기간은 학원일정에 표시됩니다.</p>
      </section>

      {editing && (
        <BannerFormModal
          banner={editing.id ? editing : null}
          onClose={() => setEditing(null)}
          footerAction={editing.id && deleteButton(() => removeBanner(editing))}
          onSaved={(saved, isNew) => {
            setEditing(null);
            toast({ tone: "success", message: isNew ? `${saved.title} 현수막을 등록했습니다.` : "저장했습니다." });
            reload();
          }}
        />
      )}
      {installing && (
        <InstallationFormModal
          installation={installing.id ? installing : null}
          defaultBannerId={installing.bannerId}
          banners={banners.data ?? []}
          onClose={() => setInstalling(null)}
          footerAction={installing.id && deleteButton(() => removeInstall(installing))}
          onSaved={(saved, isNew) => {
            setInstalling(null);
            toast({ tone: "success", message: isNew ? "설치를 등록했습니다." : "저장했습니다." });
            reload();
          }}
        />
      )}
    </div>
  );
}
