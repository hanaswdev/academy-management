import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { LuGripVertical, LuPlus, LuRotateCcw, LuTrash2, LuUserCheck } from "react-icons/lu";
import {
  Banner,
  Button,
  Card,
  Dropdown,
  EmptyState,
  IconButton,
  Loading,
  Modal,
  Switch,
  Tag,
  TextField,
  nfc,
  useToast,
} from "../../design-system";
import { useMenus } from "../../context/MenuContext.jsx";
import { useAuth } from "../../hooks/useAuth";
import { isSuperRole } from "../../constants/menus";
import { api } from "../../utils/api";
import { menuIcon } from "../../utils/icons";
import AddMenuModal from "./AddMenuModal";
import IconPickerModal from "./IconPickerModal";
import MenuStaffModal from "./MenuStaffModal";

// 메뉴 관리 화면은 원장에게 늘 켜져 있어야 한다 (02_MENUS.md)
// 메뉴 관리 자체는 끌 수 없다 (경로는 바뀔 수 있으므로 code로 판단)
const LOCKED_CODE = "settings_menus";

let keySeq = 0;
const newKey = () => `cat-${++keySeq}`;

/** 서버 행 → [{ key, name, menus: [편집 행] }] (서버 정렬 그대로) */
function toCategories(rows) {
  const cats = [];
  const byName = new Map();
  for (const r of rows) {
    let cat = byName.get(r.category);
    if (!cat) {
      cat = { key: newKey(), name: r.category, icon: r.category_icon, savedIcon: r.category_icon, menus: [] };
      byName.set(r.category, cat);
      cats.push(cat);
    }
    cat.menus.push({
      id: r.id,
      code: r.code,
      path: r.path,
      description: r.description,
      default_name: r.default_name,
      default_icon: r.default_icon,
      name_override: r.name_override ?? "",
      icon: r.icon,
      is_active: r.is_active,
    });
  }
  return cats;
}

/** 편집 상태 → PUT /api/branch-menus 본문. 빈 카테고리는 저장하지 않는다. */
function toPayload(cats) {
  return cats
    .filter((c) => c.menus.length > 0)
    .flatMap((c, ci) =>
      c.menus.map((m, mi) => ({
        menu_id: m.id,
        path: m.path.trim(),
        category: nfc(c.name.trim()),
        category_order: ci + 1,
        category_icon: c.icon || "folder",
        sort_order: mi + 1,
        name_override: nfc(m.name_override.trim()) || null,
        icon: m.icon === m.default_icon ? null : m.icon,
        is_active: m.is_active,
      })),
    );
}

function categoryErrors(cats) {
  const errors = {};
  const seen = new Map();
  for (const c of cats) {
    if (c.menus.length === 0) continue;
    const name = nfc(c.name.trim());
    if (!name) errors[c.key] = "카테고리 이름을 입력하세요.";
    else if (name.length > 50) errors[c.key] = "50자 이하로 입력하세요.";
    else if (seen.has(name)) errors[c.key] = "같은 이름의 카테고리가 있습니다.";
    else seen.set(name, c.key);
  }
  return errors;
}

/** 드래그는 같은 종류끼리, 메뉴는 같은 카테고리 안에서만 */
function collisionDetection(args) {
  const data = args.active.data.current;
  const droppableContainers = args.droppableContainers.filter((c) => {
    const d = c.data.current;
    return d?.type === data?.type && (data?.type === "cat" || d?.cat === data?.cat);
  });
  return closestCenter({ ...args, droppableContainers });
}

/** 메뉴 관리 > 메뉴 구성: 카테고리・순서・이름・아이콘・활성 (현재 지점) */
export default function MenuLayoutTab({ branchId }) {
  const toast = useToast();
  const { reloadMenus } = useMenus();
  const [original, setOriginal] = useState(null); // 서버 행
  const [cats, setCats] = useState([]);
  const [loadError, setLoadError] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState(null); // 아이콘을 고르는 카테고리
  const [adding, setAdding] = useState(null); // 메뉴를 추가할 카테고리
  const [granting, setGranting] = useState(null); // 권한을 고치는 메뉴
  const isOwner = isSuperRole(useAuth().session.user.role); // 원장・개발자
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    api("/api/branch-menus")
      .then(({ data }) => {
        if (!alive) return;
        setOriginal(data);
        setCats(toCategories(data));
        setLoadError(null);
      })
      .catch((err) => alive && setLoadError(err.message));
    return () => {
      alive = false;
    };
  }, [branchId, reloadKey]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const payload = useMemo(() => toPayload(cats), [cats]);
  const originalPayload = useMemo(() => (original ? toPayload(toCategories(original)) : []), [original]);
  const dirty = JSON.stringify(payload) !== JSON.stringify(originalPayload);
  // 권한은 서버에 켜져 있는(저장된) 메뉴에만 줄 수 있다
  const savedActive = useMemo(() => new Map((original ?? []).map((r) => [r.id, r.is_active])), [original]);
  const catErrors = categoryErrors(cats);
  const emptyCats = cats.filter((c) => c.menus.length === 0).length;

  const catOptions = cats.map((c) => ({ value: c.key, label: c.name.trim() || "(이름 없음)" }));

  const updateCat = (key, patch) => setCats((cs) => cs.map((c) => (c.key === key ? { ...c, ...patch } : c)));
  const updateMenu = (menuId, patch) =>
    setCats((cs) =>
      cs.map((c) =>
        c.menus.some((m) => m.id === menuId)
          ? { ...c, menus: c.menus.map((m) => (m.id === menuId ? { ...m, ...patch } : m)) }
          : c,
      ),
    );
  const moveMenu = (menuId, toKey) =>
    setCats((cs) => {
      const menu = cs.flatMap((c) => c.menus).find((m) => m.id === menuId);
      return cs.map((c) => {
        const rest = c.menus.filter((m) => m.id !== menuId);
        return c.key === toKey ? { ...c, menus: [...rest, menu] } : { ...c, menus: rest };
      });
    });
  const addCategory = () =>
    setCats((cs) => [...cs, { key: newKey(), name: "새 카테고리", icon: "folder", savedIcon: null, menus: [] }]);

  // 새 메뉴는 서버에 바로 만들어진다: 편집 중인 목록과 저장된 목록에 함께 붙여 "변경 있음"으로 잡히지 않게 한다
  const onMenuCreated = (catKey, row) => {
    const [menu] = toCategories([row])[0].menus;
    setCats((cs) => cs.map((c) => (c.key === catKey ? { ...c, menus: [...c.menus, menu] } : c)));
    setOriginal((o) => [...o, row]);
    setAdding(null);
    toast({ tone: "success", message: `${row.name} 메뉴를 추가했습니다. 화면이 준비되기 전까지는 "화면 준비 중"으로 열립니다.` });
    reloadMenus();
  };
  const removeCategory = (key) => setCats((cs) => cs.filter((c) => c.key !== key || c.menus.length > 0));

  const onDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const type = active.data.current?.type;
    if (type === "cat") {
      setCats((cs) => {
        const from = cs.findIndex((c) => c.key === active.id);
        const to = cs.findIndex((c) => c.key === over.id);
        return from < 0 || to < 0 ? cs : arrayMove(cs, from, to);
      });
    } else if (type === "menu") {
      const catKey = active.data.current.cat;
      if (over.data.current?.cat !== catKey) return;
      setCats((cs) =>
        cs.map((c) => {
          if (c.key !== catKey) return c;
          const from = c.menus.findIndex((m) => `menu-${m.id}` === active.id);
          const to = c.menus.findIndex((m) => `menu-${m.id}` === over.id);
          return from < 0 || to < 0 ? c : { ...c, menus: arrayMove(c.menus, from, to) };
        }),
      );
    }
  };

  const revert = async () => {
    const ok = await Modal.confirm({
      title: "변경 내용을 되돌릴까요?",
      description: "저장하지 않은 변경 내용이 모두 사라집니다.",
      confirmProps: { children: "되돌리기" },
    });
    if (!ok) return;
    setCats(toCategories(original));
    setSaveError(null);
  };

  const save = async () => {
    if (Object.keys(catErrors).length) {
      setSaveError({ title: "카테고리 이름을 확인하세요." });
      return;
    }
    setSaving(true);
    try {
      const { data } = await api("/api/branch-menus", { method: "PUT", body: payload });
      setOriginal(data);
      setCats(toCategories(data));
      setSaveError(null);
      toast({ tone: "success", message: "메뉴 구성을 저장했습니다." });
      reloadMenus();
    } catch (err) {
      setSaveError({ title: err.message, lines: describeFieldErrors(err.fields, payload, cats) });
    } finally {
      setSaving(false);
    }
  };

  if (loadError) {
    return <Banner tone="error" title={loadError} action={{ label: "다시 시도", onClick: () => setReloadKey((k) => k + 1) }} />;
  }
  if (!original) return <Loading loading type="spinner" />;

  return (
    <div className="ds-stack ds-stack--card">
      <div className="menus-toolbar">
        <span className="menus-toolbar__note">
          {dirty ? "저장하지 않은 변경 내용이 있습니다." : "끌어서 카테고리와 메뉴 순서를 바꿉니다."}
          {emptyCats > 0 && " 빈 카테고리는 저장하지 않습니다."}
        </span>
        <div className="menus-toolbar__actions">
          <Button variant="secondary" icon={LuPlus} onClick={addCategory}>
            카테고리 추가
          </Button>
          <Button variant="outline" icon={LuRotateCcw} onClick={revert} disabled={!dirty || saving}>
            되돌리기
          </Button>
          <Button variant="primary" onClick={save} disabled={!dirty} loading={saving}>
            저장
          </Button>
        </div>
      </div>

      {saveError && (
        <Banner
          tone="error"
          title={saveError.title}
          description={saveError.lines?.length ? saveError.lines.join("\n") : undefined}
          onDismiss={() => setSaveError(null)}
        />
      )}

      {cats.length === 0 ? (
        <EmptyState title="등록된 메뉴가 없습니다" description="카테고리를 추가한 뒤 메뉴를 추가하세요." />
      ) : (
        <DndContext sensors={sensors} collisionDetection={collisionDetection} onDragEnd={onDragEnd}>
          <SortableContext items={cats.map((c) => c.key)} strategy={verticalListSortingStrategy}>
            <div className="ds-stack ds-stack--card">
              {cats.map((cat, index) => (
                <SortableCategory
                  key={cat.key}
                  cat={cat}
                  index={index}
                  error={catErrors[cat.key]}
                  onRename={(name) => updateCat(cat.key, { name })}
                  onRemove={() => removeCategory(cat.key)}
                  onPickIcon={() => setPicking(cat)}
                  onAddMenu={() => setAdding(cat)}
                >
                  {cat.menus.length === 0 ? (
                    <p className="menus-empty-cat">메뉴가 없습니다. 메뉴를 추가하거나 다른 카테고리의 메뉴를 이 카테고리로 옮기세요.</p>
                  ) : (
                    <SortableContext items={cat.menus.map((m) => `menu-${m.id}`)} strategy={verticalListSortingStrategy}>
                      <div className="menus-rows">
                        {cat.menus.map((menu) => (
                          <SortableMenu
                            key={menu.id}
                            menu={menu}
                            catKey={cat.key}
                            catOptions={catOptions}
                            onChange={(patch) => updateMenu(menu.id, patch)}
                            onMove={(toKey) => toKey !== cat.key && moveMenu(menu.id, toKey)}
                            onPermissions={() => setGranting(menu)}
                            savedActive={savedActive.get(menu.id)}
                            isOwner={isOwner}
                          />
                        ))}
                      </div>
                    </SortableContext>
                  )}
                </SortableCategory>
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {granting && (
        <MenuStaffModal
          menuId={granting.id}
          menuName={granting.name_override.trim() || granting.default_name}
          onClose={() => setGranting(null)}
        />
      )}

      {picking && (
        <IconPickerModal
          value={picking.icon}
          defaultIcon={picking.savedIcon}
          subject={`${picking.name.trim() || "카테고리"} 카테고리`}
          onClose={() => setPicking(null)}
          onSelect={(icon) => {
            updateCat(picking.key, { icon });
            setPicking(null);
          }}
        />
      )}

      {adding && (
        <AddMenuModal
          category={adding.name.trim()}
          categoryIcon={adding.icon}
          onClose={() => setAdding(null)}
          onCreated={(row) => onMenuCreated(adding.key, row)}
        />
      )}
    </div>
  );
}

function SortableCategory({ cat, index, error, onRename, onRemove, onPickIcon, onAddMenu, children }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: cat.key,
    data: { type: "cat" },
  });
  const style = { transform: CSS.Translate.toString(transform), transition };
  const activeCount = cat.menus.filter((m) => m.is_active).length;

  return (
    <Card ref={setNodeRef} style={style} className={isDragging ? "menus-cat is-dragging" : "menus-cat"}>
      <div className="ds-stack ds-stack--item">
        <div className="menus-cat__head">
          <IconButton
            ref={setActivatorNodeRef}
            icon={LuGripVertical}
            label={`${cat.name} 카테고리 순서 변경`}
            className="menus-handle"
            {...attributes}
            {...listeners}
          />
          <span className="menus-cat__order">{index + 1}</span>
          <Button
            variant="outline"
            size="sm"
            icon={menuIcon(cat.icon)}
            iconPosition="only"
            aria-label={`${cat.name} 카테고리 아이콘 변경 (현재 ${cat.icon})`}
            title={cat.icon}
            onClick={onPickIcon}
          />
          <TextField
            size="sm"
            className="menus-cat__name"
            aria-label="카테고리 이름"
            value={cat.name}
            onValueChange={onRename}
            limit={50}
            error={error}
          />
          <span className="menus-cat__count">
            메뉴 {cat.menus.length}개 · 켜짐 {activeCount}개
          </span>
          <Button variant="ghost" size="sm" icon={LuPlus} onClick={onAddMenu} disabled={!cat.name.trim()}>
            메뉴 추가
          </Button>
          {cat.menus.length === 0 && <IconButton icon={LuTrash2} label="빈 카테고리 삭제" onClick={onRemove} />}
        </div>
        {children}
      </div>
    </Card>
  );
}

function SortableMenu({ menu, catKey, catOptions, onChange, onMove, onPermissions, savedActive, isOwner }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: `menu-${menu.id}`,
    data: { type: "menu", cat: catKey },
  });
  const style = { transform: CSS.Translate.toString(transform), transition };
  const locked = menu.code === LOCKED_CODE;
  const name = menu.name_override.trim() || menu.default_name;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={["menus-row", isDragging && "is-dragging", !menu.is_active && "is-off"].filter(Boolean).join(" ")}
    >
      <IconButton
        ref={setActivatorNodeRef}
        icon={LuGripVertical}
        label={`${name} 순서 변경`}
        size="sm"
        className="menus-handle"
        {...attributes}
        {...listeners}
      />
      <TextField
        size="sm"
        className="menus-row__name"
        aria-label={`${menu.default_name} 메뉴명`}
        placeholder={menu.default_name}
        value={menu.name_override}
        onValueChange={(v) => onChange({ name_override: v })}
        limit={100}
      />
      <TextField
        size="sm"
        className="menus-row__path"
        aria-label={`${name} 서비스 경로`}
        value={menu.path}
        onValueChange={(v) => onChange({ path: v.replace(/[^a-z0-9/-]/g, "") })}
        limit={255}
      />
      <Dropdown
        size="sm"
        className="menus-row__cat"
        aria-label={`${name} 카테고리`}
        options={catOptions}
        value={catKey}
        onChange={onMove}
      />
      <div className="menus-row__active">
        {locked && !isOwner ? (
          <Tag size="sm" tone="secondary">
            원장이 권한 부여
          </Tag>
        ) : (
          <IconButton
            icon={LuUserCheck}
            label={savedActive ? `${name} 스태프 권한` : `${name} 스태프 권한 (사용 중인 메뉴를 저장한 뒤 설정)`}
            size="sm"
            disabled={!savedActive}
            onClick={onPermissions}
          />
        )}
        <Switch
          aria-label={`${name} 사용`}
          checked={menu.is_active}
          disabled={locked}
          onChange={(v) => onChange({ is_active: v })}
        />
      </div>
    </div>
  );
}

/** 서버 field 오류(items[3].icon) → "메뉴명: 메시지" */
function describeFieldErrors(fields, payload, cats) {
  if (!fields) return [];
  const menus = new Map(cats.flatMap((c) => c.menus).map((m) => [m.id, m]));
  return Object.entries(fields).map(([key, message]) => {
    const idx = Number(key.match(/^items\[(\d+)\]/)?.[1]);
    const m = Number.isInteger(idx) ? menus.get(payload[idx]?.menu_id) : null;
    return m ? `${m.name_override.trim() || m.default_name}: ${message}` : message;
  });
}
