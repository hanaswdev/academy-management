import { useState } from "react";
import { LuCamera, LuPencil, LuPlus, LuTrash2 } from "react-icons/lu";
import {
  Banner,
  Button,
  Card,
  Dropdown,
  IconButton,
  Modal,
  ScrollArea,
  SectionTitle,
  Status,
  Switch,
  Table,
  Tag,
  formatTel,
  useToast,
} from "../../design-system";
import { SortableArea, SortableItem } from "../../components/Sortable";
import {
  DUE_TIMINGS,
  FREQUENCY_OPTIONS,
  ITEM_TYPES,
  ITEM_TYPE_OPTIONS,
  ITEM_TYPE_TONES,
  WASTE_TYPES,
  WASTE_TYPE_TONES,
  WEEKDAYS,
  frequencyText,
} from "../../constants/facility";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import CheckItemFormModal from "./CheckItemFormModal";
import LocationFormModal from "./LocationFormModal";
import WasteFormModal from "./WasteFormModal";
import "./FacilityPage.css";

const ALL = "all";

/** 시설 > 시설관리 (docs/specs/06_FACILITY_CHECKLIST.md). 모두 현재 지점 */
export default function FacilityPage() {
  const toast = useToast();
  const locations = useApiData("/api/facility/locations");
  const items = useApiData("/api/facility/items");
  const waste = useApiData("/api/facility/waste-schedules");
  const [selectedId, setSelectedId] = useState(null);
  const [typeFilter, setTypeFilter] = useState(ALL);
  const [freqFilter, setFreqFilter] = useState(ALL);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [editingLocation, setEditingLocation] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [editingWaste, setEditingWaste] = useState(null);
  // 드래그 직후 서버 응답 전까지 보여줄 순서
  const [localLocations, setLocalLocations] = useState(null);
  const [localItems, setLocalItems] = useState(null);

  const locs = localLocations ?? locations.data ?? [];
  const allItems = localItems ?? items.data ?? [];
  const selected = locs.find((l) => l.id === selectedId) ?? locs[0] ?? null;
  const inPlace = allItems.filter((i) => i.location_id === selected?.id);
  const filtering = typeFilter !== ALL || freqFilter !== ALL || !includeInactive;
  const shown = inPlace.filter(
    (i) =>
      (typeFilter === ALL || i.item_type === typeFilter) &&
      (freqFilter === ALL || i.frequency === freqFilter) &&
      (includeInactive || i.is_active),
  );
  const totalActive = allItems.filter((i) => i.is_active).length;

  const reorderLocations = async (ids) => {
    setLocalLocations(ids.map((id) => locs.find((l) => l.id === id)));
    try {
      await api("/api/facility/locations/order", { method: "PUT", body: { ids } });
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
    locations.reload();
    setLocalLocations(null);
  };

  const reorderItems = async (ids) => {
    const order = new Map(ids.map((id, i) => [id, i]));
    setLocalItems(
      [...allItems].sort((a, b) =>
        a.location_id === selected.id && b.location_id === selected.id ? order.get(a.id) - order.get(b.id) : 0,
      ),
    );
    try {
      await api(`/api/facility/locations/${selected.id}/items/order`, { method: "PUT", body: { ids } });
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
    items.reload();
    setLocalItems(null);
  };

  const removeLocation = async (loc) => {
    const ok = await Modal.confirm({
      title: `${loc.name} 장소를 삭제할까요?`,
      description: "점검 항목이 없는 장소만 지울 수 있습니다.",
      confirmTone: "error",
      confirmProps: { children: "삭제" },
    });
    if (!ok) return;
    try {
      await api(`/api/facility/locations/${loc.id}`, { method: "DELETE" });
      toast({ tone: "success", message: "삭제했습니다." });
      setSelectedId(null);
      locations.reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  const removeWaste = async (w) => {
    const ok = await Modal.confirm({
      title: "배출 일정을 삭제할까요?",
      description: `${WEEKDAYS[w.weekday]}요일 ${WASTE_TYPES[w.waste_type]} 배출 일정이 지워집니다.`,
      confirmTone: "error",
      confirmProps: { children: "삭제" },
    });
    if (!ok) return;
    try {
      await api(`/api/facility/waste-schedules/${w.id}`, { method: "DELETE" });
      toast({ tone: "success", message: "삭제했습니다." });
      waste.reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  const loadError = locations.error || items.error || waste.error;
  const reloadAll = () => {
    locations.reload();
    items.reload();
    waste.reload();
  };

  const wasteColumns = [
    { key: "weekday", label: "요일", render: (w) => <span className="facility-strong">{WEEKDAYS[w.weekday]}요일</span> },
    {
      key: "waste_type",
      label: "배출 품목",
      render: (w) => (
        <Tag size="sm" tone={WASTE_TYPE_TONES[w.waste_type]}>
          {WASTE_TYPES[w.waste_type]}
        </Tag>
      ),
    },
    { key: "vendor_name", label: "수거 업체", render: (w) => w.vendor_name || "-" },
    { key: "vendor_phone", label: "업체 연락처", render: (w) => (w.vendor_phone ? formatTel(w.vendor_phone) : "-") },
    { key: "note", label: "메모", wrap: true, render: (w) => w.note || "-" },
    {
      key: "is_active",
      label: "활성화",
      render: (w) => (w.is_active ? <Status tone="success">활성</Status> : <Status tone="gray">비활성</Status>),
    },
    {
      key: "actions",
      label: "",
      align: "right",
      render: (w) => (
        <span className="facility-actions">
          <IconButton icon={LuPencil} size="sm" label={`${WEEKDAYS[w.weekday]}요일 ${WASTE_TYPES[w.waste_type]} 수정`} onClick={() => setEditingWaste(w)} />
          <IconButton icon={LuTrash2} size="sm" label={`${WEEKDAYS[w.weekday]}요일 ${WASTE_TYPES[w.waste_type]} 삭제`} onClick={() => removeWaste(w)} />
        </span>
      ),
    },
  ];

  return (
    <div className="ds-stack ds-stack--section">
      {loadError && <Banner tone="error" title={loadError} action={{ label: "다시 시도", onClick: reloadAll }} />}

      <div className="facility-layout">
        {/* 장소 */}
        <section className="ds-stack ds-stack--item facility-places" aria-label="장소">
          <SectionTitle title="장소" meta={`항목 ${totalActive}개`} />
          <Card>
            <div className="ds-stack ds-stack--item">
              <SortableArea ids={locs.map((l) => l.id)} onReorder={reorderLocations}>
                <ol className="facility-place-list">
                  {locs.map((l) => (
                    <SortableItem
                      key={l.id}
                      id={l.id}
                      label={l.name}
                      render={({ handle, ref, style, dragging }) => (
                        <li
                          ref={ref}
                          style={style}
                          className={[
                            "facility-place",
                            selected?.id === l.id && "is-selected",
                            !l.is_active && "is-off",
                            dragging && "is-dragging",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        >
                          {handle}
                          <button
                            type="button"
                            className="facility-place__main"
                            aria-current={selected?.id === l.id ? "true" : undefined}
                            onClick={() => setSelectedId(l.id)}
                          >
                            <span className="facility-place__name">{l.name}</span>
                            <span className="facility-place__count">{l.active_count}</span>
                          </button>
                        </li>
                      )}
                    />
                  ))}
                </ol>
              </SortableArea>
              <Button variant="secondary" icon={LuPlus} fullWidth onClick={() => setEditingLocation({})}>
                장소 추가
              </Button>
              <p className="facility-note">손잡이를 끌어 장소 순서를 바꿉니다. 장소는 지점마다 따로 관리합니다.</p>
            </div>
          </Card>
        </section>

        {/* 고른 장소의 점검 항목 */}
        <section className="ds-stack ds-stack--item facility-items" aria-label={`${selected?.name ?? ""} 점검 항목`}>
          <SectionTitle
            title={selected?.name ?? "점검 항목"}
            meta={
              selected && (
                <span className="facility-meta">
                  {inPlace.filter((i) => i.is_active).length}개
                  {!selected.is_active && (
                    <Tag size="sm" tone="neutral">
                      비활성 장소
                    </Tag>
                  )}
                </span>
              )
            }
            actions={
              selected && (
                <span className="facility-toolbar">
                  <Button variant="ghost" icon={LuPencil} onClick={() => setEditingLocation(selected)}>
                    장소 수정
                  </Button>
                  {selected.item_count === 0 && (
                    <Button variant="ghost" icon={LuTrash2} onClick={() => removeLocation(selected)}>
                      장소 삭제
                    </Button>
                  )}
                  <Button variant="primary" icon={LuPlus} onClick={() => setEditingItem({ location_id: selected.id })}>
                    항목 등록
                  </Button>
                </span>
              )
            }
          />
          <div className="facility-toolbar">
            <Dropdown
              aria-label="항목 유형"
              options={[{ value: ALL, label: "전체 유형" }, ...ITEM_TYPE_OPTIONS]}
              value={typeFilter}
              onChange={setTypeFilter}
            />
            <Dropdown
              aria-label="빈도"
              options={[{ value: ALL, label: "전체 빈도" }, ...FREQUENCY_OPTIONS]}
              value={freqFilter}
              onChange={setFreqFilter}
            />
            <Switch label="비활성 포함" checked={includeInactive} onChange={setIncludeInactive} />
          </div>
          <ScrollArea axis="x" className="facility-table-card">
            <table className="ds-table ds-table--line-horizontal ds-table--tint facility-table" aria-label={`${selected?.name ?? ""} 점검 항목`}>
              <thead>
                <tr>
                  <th scope="col" className="facility-table__handle">
                    <span className="facility-sr">순서 변경</span>
                  </th>
                  <th scope="col" className="facility-table__num">
                    순서
                  </th>
                  <th scope="col">항목</th>
                  <th scope="col">제목</th>
                  <th scope="col">빈도</th>
                  <th scope="col">마감 시점</th>
                  <th scope="col">사진 필수</th>
                  <th scope="col">활성화</th>
                  <th scope="col">
                    <span className="facility-sr">수정</span>
                  </th>
                </tr>
              </thead>
              <SortableArea ids={shown.map((i) => i.id)} onReorder={(ids) => reorderItems(ids)}>
                <tbody>
                  {shown.map((it) => (
                    <SortableItem
                      key={it.id}
                      id={it.id}
                      label={it.title}
                      // 거른 목록에서는 전체 순서를 알 수 없어 끌지 못한다
                      disabled={filtering && shown.length !== inPlace.length}
                      render={({ handle, ref, style, dragging }) => (
                        <tr ref={ref} style={style} className={[dragging && "is-dragging", !it.is_active && "facility-off"].filter(Boolean).join(" ")}>
                          <td className="facility-table__handle">{handle}</td>
                          <td className="facility-table__num">{inPlace.indexOf(it) + 1}</td>
                          <td>
                            <Tag size="sm" tone={ITEM_TYPE_TONES[it.item_type]}>
                              {ITEM_TYPES[it.item_type]}
                            </Tag>
                          </td>
                          <td>
                            <span className="facility-title">
                              <span className="facility-strong">{it.title}</span>
                              {it.note && <span className="facility-sub">{it.note}</span>}
                            </span>
                          </td>
                          <td>{frequencyText(it)}</td>
                          <td>{DUE_TIMINGS[it.due_timing]}</td>
                          <td>
                            {it.photo_required ? (
                              <span className="facility-photo">
                                <LuCamera size={14} aria-hidden="true" /> 필수
                              </span>
                            ) : (
                              "-"
                            )}
                          </td>
                          <td>{it.is_active ? <Status tone="success">활성</Status> : <Status tone="gray">비활성</Status>}</td>
                          <td className="facility-table__end">
                            <IconButton icon={LuPencil} size="sm" label={`${it.title} 수정`} onClick={() => setEditingItem(it)} />
                          </td>
                        </tr>
                      )}
                    />
                  ))}
                  {!shown.length && (
                    <tr>
                      <td colSpan={9} className="facility-empty">
                        {items.loading ? "불러오는 중…" : inPlace.length ? "조건에 맞는 항목이 없습니다." : "이 장소에 등록된 점검 항목이 없습니다."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </SortableArea>
            </table>
          </ScrollArea>
          <p className="facility-note">
            {filtering && shown.length !== inPlace.length
              ? "필터를 끄고 비활성 포함을 켜면 손잡이로 순서를 바꿀 수 있습니다. "
              : "손잡이를 끌어 같은 장소 안의 순서를 바꿉니다. "}
            기준 요일・일이 없으면 주기 안 아무 때나 하면 되고, 주기가 끝날 때까지 체크하지 않으면 미완료입니다.
          </p>
        </section>
      </div>

      {/* 쓰레기 배출 일정 */}
      <section className="ds-stack ds-stack--item" aria-label="쓰레기 배출 일정">
        <SectionTitle
          title="쓰레기 배출 일정"
          meta="설정한 요일에 시설 점검의 오늘 할 일과 학원일정에 표시됩니다"
          actions={
            <Button variant="secondary" icon={LuPlus} onClick={() => setEditingWaste({})}>
              배출 일정 등록
            </Button>
          }
        />
        <Table
          label="쓰레기 배출 일정"
          columns={wasteColumns}
          rows={waste.data ?? []}
          rowKey={(w) => w.id}
          empty={waste.loading ? "불러오는 중…" : "등록된 배출 일정이 없습니다."}
        />
      </section>

      {editingLocation && (
        <LocationFormModal
          location={editingLocation.id ? editingLocation : null}
          onClose={() => setEditingLocation(null)}
          onSaved={(saved, isNew) => {
            setEditingLocation(null);
            toast({ tone: "success", message: isNew ? `${saved.name} 장소를 추가했습니다.` : "저장했습니다." });
            if (isNew) setSelectedId(saved.id);
            locations.reload();
          }}
        />
      )}
      {editingItem && (
        <CheckItemFormModal
          item={editingItem.id ? editingItem : null}
          defaultLocationId={editingItem.location_id}
          locations={locs}
          onClose={() => setEditingItem(null)}
          onSaved={(_, isNew) => {
            setEditingItem(null);
            toast({ tone: "success", message: isNew ? "점검 항목을 등록했습니다." : "저장했습니다." });
            items.reload();
            locations.reload();
          }}
        />
      )}
      {editingWaste && (
        <WasteFormModal
          schedule={editingWaste.id ? editingWaste : null}
          onClose={() => setEditingWaste(null)}
          onSaved={(_, isNew) => {
            setEditingWaste(null);
            toast({ tone: "success", message: isNew ? "배출 일정을 등록했습니다." : "저장했습니다." });
            waste.reload();
          }}
        />
      )}
    </div>
  );
}
