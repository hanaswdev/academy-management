import { useState } from "react";
import { LuPlus } from "react-icons/lu";
import { Banner, Button, Card, Modal, SectionTitle, Status, Switch, Table, TextField, nfc, useToast } from "../../design-system";
import { tel, won } from "../../constants/members";
import { UNIFORM_ITEMS, UNIFORM_SIZES } from "../../constants/uniform";
import { api } from "../../utils/api";
import { useSubmit } from "./uniformUtils";

const close = (onClose) => (why) => why !== "confirm" && onClose();
const digits = (x) => x.replace(/[^0-9]/g, "");

/** 타입 추가・수정: 품목(세트・상의・하의)마다 판매가・원가・사용 */
function TypeModal({ type, onClose, onSaved, onDelete }) {
  const [name, setName] = useState(type?.uniform_type ?? "");
  const [items, setItems] = useState(
    Object.fromEntries(
      Object.keys(UNIFORM_ITEMS).map((k) => {
        const it = type?.items[k];
        return [k, { sale_price: String(it?.sale_price ?? ""), cost_price: String(it?.cost_price ?? ""), is_active: it ? it.is_active : true }];
      }),
    ),
  );
  const [s, run] = useSubmit(onSaved);
  const setItem = (k, key) => (x) => setItems((o) => ({ ...o, [k]: { ...o[k], [key]: x } }));
  const save = () =>
    run(async () =>
      (await api(type ? `/api/uniform/types/${encodeURIComponent(type.uniform_type)}` : "/api/uniform/types", {
        method: type ? "PUT" : "POST",
        body: { uniform_type: nfc(name.trim()), items },
      })).data,
    );
  return (
    <Modal
      open
      onClose={close(onClose)}
      title={type ? "유니폼 타입 수정" : "유니폼 타입 추가"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: "저장", loading: s.saving }}
      trail={type ? <Button size="sm" variant="danger" onClick={onDelete}>삭제</Button> : undefined}
    >
      <div className="ds-stack">
        {(s.error && !Object.keys(s.errors).length) || s.errors.items ? <Banner tone="error" title={s.errors.items ?? s.error} /> : null}
        <TextField label="유니폼 타입" placeholder="예: black" value={name} onValueChange={setName} error={s.errors.uniform_type} required />
        {Object.entries(UNIFORM_ITEMS).map(([k, label]) => (
          <div key={k} className="ds-stack ds-stack--item">
            <Switch label={`${label} 판매`} checked={items[k].is_active} onChange={setItem(k, "is_active")} />
            {items[k].is_active && (
              <div className="mbr-form-row">
                <TextField label={`${label} 판매가`} inputMode="numeric" value={items[k].sale_price} onValueChange={(x) => setItem(k, "sale_price")(digits(x))} error={s.errors[`${k}.sale_price`]} />
                <TextField label={`${label} 업체 원가`} inputMode="numeric" value={items[k].cost_price} onValueChange={(x) => setItem(k, "cost_price")(digits(x))} error={s.errors[`${k}.cost_price`]} />
              </div>
            )}
          </div>
        ))}
        <p className="mbr-hint">가격을 바꿔도 이미 받은 신청의 판매가・원가는 그대로입니다.</p>
      </div>
    </Modal>
  );
}

function VendorModal({ vendor, onClose, onSaved, onDelete }) {
  const [v, setV] = useState({ name: vendor?.name ?? "", phone: vendor?.phone ?? "", note: vendor?.note ?? "", is_active: vendor?.is_active ?? true });
  const set = (key) => (x) => setV((o) => ({ ...o, [key]: x }));
  const [s, run] = useSubmit(onSaved);
  const save = () =>
    run(async () =>
      (await api(vendor ? `/api/uniform/vendors/${vendor.id}` : "/api/uniform/vendors", {
        method: vendor ? "PUT" : "POST",
        body: { ...v, name: nfc(v.name.trim()), phone: v.phone.trim() || null, note: nfc(v.note.trim()) || null },
      })).data,
    );
  return (
    <Modal
      open
      onClose={close(onClose)}
      title={vendor ? "제작업체 수정" : "제작업체 등록"}
      size="md"
      actions={2}
      onConfirm={save}
      confirmProps={{ children: "저장", loading: s.saving }}
      trail={vendor ? <Button size="sm" variant="danger" onClick={onDelete}>삭제</Button> : undefined}
    >
      <div className="ds-stack">
        {s.error && <Banner tone="error" title={s.error} />}
        <div className="mbr-form-row">
          <TextField label="업체명" value={v.name} onValueChange={set("name")} error={s.errors.name} required />
          <TextField label="연락처" inputMode="tel" value={v.phone} onValueChange={set("phone")} error={s.errors.phone} />
        </div>
        <TextField label="주문 방법 메모" multiline value={v.note} onValueChange={set("note")} placeholder="예: 카카오톡으로 사이즈표 전달, 제작 2주" />
        <Switch label="사용" checked={v.is_active} onChange={set("is_active")} />
      </div>
    </Modal>
  );
}

/** 유니폼 설정 탭: 타입・품목 가격, 제작업체, 수령 안내 */
export default function SettingsTab({ settings, onChanged }) {
  const toast = useToast();
  const [dialog, setDialog] = useState(null);
  const [pickup, setPickup] = useState(settings.pickup_note ?? "");
  const saved = (msg) => (data) => {
    setDialog(null);
    toast({ tone: "success", message: msg });
    onChanged(data);
  };
  const remove = async (url, msg) => {
    try {
      const { data } = await api(url, { method: "DELETE" });
      saved(msg)(data);
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const savePickup = async () => {
    try {
      const { data } = await api("/api/uniform/pickup-note", { method: "PUT", body: { pickup_note: nfc(pickup.trim()) || null } });
      saved("수령 안내를 저장했습니다.")(data);
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const price = (t, k) => {
    const it = t.items[k];
    if (!it || !it.is_active) return <span className="mbr-muted">판매 안 함</span>;
    return `${won(it.sale_price)} / ${won(it.cost_price)}`;
  };

  return (
    <div className="ds-stack ds-stack--section">
      <div className="ds-stack ds-stack--item">
        <SectionTitle
          title="유니폼 타입・가격"
          meta="품목마다 판매가 / 업체 원가"
          actions={<Button variant="secondary" icon={LuPlus} onClick={() => setDialog({ type: "type" })}>타입 추가</Button>}
        />
        <Table
          label="유니폼 타입"
          columns={[
            { key: "uniform_type", label: "타입", render: (t) => <span className="mbr-strong">{t.uniform_type}</span> },
            ...Object.entries(UNIFORM_ITEMS).map(([k, label]) => ({ key: k, label, align: "right", render: (t) => price(t, k) })),
            { key: "is_active", label: "상태", render: (t) => <Status tone={t.is_active ? "success" : "gray"}>{t.is_active ? "판매" : "판매 안 함"}</Status> },
          ]}
          rows={settings.types}
          rowKey={(t) => t.uniform_type}
          onRowClick={(t) => setDialog({ type: "type", item: t })}
          empty="유니폼 타입이 없습니다."
        />
        <p className="mbr-hint">사이즈: {UNIFORM_SIZES.join(", ")}</p>
      </div>
      <div className="ds-stack ds-stack--item">
        <SectionTitle title="제작업체" actions={<Button variant="secondary" icon={LuPlus} onClick={() => setDialog({ type: "vendor" })}>업체 등록</Button>} />
        <Table
          label="제작업체"
          columns={[
            { key: "name", label: "업체명", render: (v) => <span className="mbr-strong">{v.name}</span> },
            { key: "phone", label: "연락처", render: (v) => tel(v.phone) },
            { key: "note", label: "주문 방법 메모", wrap: true, render: (v) => v.note ?? "" },
            { key: "is_active", label: "상태", render: (v) => <Status tone={v.is_active ? "success" : "gray"}>{v.is_active ? "사용" : "사용 안 함"}</Status> },
          ]}
          rows={settings.vendors}
          rowKey={(v) => v.id}
          onRowClick={(v) => setDialog({ type: "vendor", item: v })}
          empty="등록된 제작업체가 없습니다."
        />
      </div>
      <div className="ds-stack ds-stack--item">
        <SectionTitle title="수령 안내" />
        <Card>
          <div className="ds-stack">
            <TextField
              label="수령 방법"
              value={pickup}
              onValueChange={setPickup}
              placeholder="학원 데스크에서 받아 가세요."
              hint="입고 완료 알림톡(UNIFORM_ARRIVED)의 {수령방법}에 들어갑니다. 비우면 기본 문구를 씁니다."
            />
            <span>
              <Button variant="secondary" onClick={savePickup} disabled={pickup === (settings.pickup_note ?? "")}>저장</Button>
            </span>
          </div>
        </Card>
      </div>

      {dialog?.type === "type" && (
        <TypeModal
          type={dialog.item}
          onClose={() => setDialog(null)}
          onSaved={saved("유니폼 타입을 저장했습니다.")}
          onDelete={() => remove(`/api/uniform/types/${encodeURIComponent(dialog.item.uniform_type)}`, "유니폼 타입을 지웠습니다.")}
        />
      )}
      {dialog?.type === "vendor" && (
        <VendorModal vendor={dialog.item} onClose={() => setDialog(null)} onSaved={saved("제작업체를 저장했습니다.")} onDelete={() => remove(`/api/uniform/vendors/${dialog.item.id}`, "제작업체를 지웠습니다.")} />
      )}
    </div>
  );
}
