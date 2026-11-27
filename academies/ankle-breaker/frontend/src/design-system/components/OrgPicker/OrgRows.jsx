import { useRef } from "react";
import { LuBuilding2, LuChevronRight, LuX } from "react-icons/lu";
import { useHScroll } from "../../hooks";
import { cx } from "../../utils";
import { Avatar, AvatarGroup } from "../Avatar/Avatar";
import { Breadcrumb } from "../Breadcrumb/Breadcrumb";
import { Button } from "../Button/Button";
import { Checkbox } from "../Checkbox/Checkbox";
import { ListItem } from "../ListItem/ListItem";
import { Radio } from "../Radio/Radio";

/* OrgPicker 줄 · 칸 조각 — 사람 줄 · 부서 줄 · 카드 헤더 띠 · 고른 것 띠 · 요약 버튼 · 고른 사람 칸 줄 */

const noop = () => {};

/**
 * 사람 줄 — 사진 · 이름 · 부제(직위 · note) · 오른쪽 끝 체크(한 사람 고르기는 라디오)
 * 누르는 것은 줄 하나(눌림 상태 aria-pressed · 고름 면 없음) — 체크 · 라디오는 상태를 보이는 모양만(누름 · 포커스 · 화면 읽기에서 빠짐)
 * 고를 수 없는 사람은 누름이 빠지고 체크가 꺼짐 · 부제 뒤에 까닭(note)
 */
export function PersonRow({ p, ctx, sub }) {
  const { one, disabled, picked, toggleUnit, openPerson } = ctx;
  const off = disabled || !!p.disabled;
  const on = picked.has(p.id);
  const Mark = one ? Radio : Checkbox;
  const text = [sub ?? p.description, p.note].filter(Boolean).join(" · ");
  // 상세가 있는 한 사람 고르기(좁은 꼴) — 끝 셰브런 · 누르면 상세로 들어감
  if (openPerson)
    return (
      <ListItem
        className={cx(p.disabled && "is-disabled")}
        leading={<Avatar name={p.name} src={p.src} />}
        title={p.name}
        subtitle={text || undefined}
        chevron
        onClick={off ? undefined : () => openPerson(p.id)}
      />
    );
  return (
    <ListItem
      className={cx(p.disabled && "is-disabled")}
      leading={<Avatar name={p.name} src={p.src} />}
      title={p.name}
      subtitle={text || undefined}
      aria-pressed={off ? undefined : on}
      trailing={
        <Mark
          className="ds-orgpick__mark"
          aria-label={p.name}
          aria-hidden="true"
          tabIndex={-1}
          checked={on}
          disabled={off}
          onChange={noop}
        />
      }
      onClick={off ? undefined : () => toggleUnit(p.id)}
    />
  );
}

/** 부서 줄 둘째 줄 — 사람 수(부서만 있는 조직도는 아래 끝 부서 수) · 고른 것이 있으면 「· n명 선택」 */
export function deptCount(ix, s, d, one) {
  const unit = ix.hasPeople ? "명" : "개";
  const base = ix.hasPeople
    ? `${ix.heads.get(d.id)}명`
    : d.children?.length
      ? `부서 ${s.total}개`
      : "";
  const pick = !one && s.n > 0 ? `${s.n}${unit} 선택` : "";
  return [base, pick].filter(Boolean).join(" · ");
}

/**
 * 부서 줄 — 건물 아이콘 원 · 이름 · 둘째 줄(사람 수 · 고른 수 · 찾기에서는 소속 경로) · 오른쪽 끝 셰브런
 * 줄을 누르면 그 부서로 들어감(→ · Enter 도) · 부서 통째 고르기는 들어가서 카드 헤더 「전체 선택」
 */
export function DeptRow({ d, ctx, sub, onOpen }) {
  const { ix, one, stateOf } = ctx;
  const count = deptCount(ix, stateOf(d.id), d, one);
  const text = [count, sub].filter(Boolean).join(" · ");
  return (
    <ListItem
      data-dept={d.id}
      icon={LuBuilding2}
      title={d.name}
      subtitle={text || undefined}
      chevron
      onClick={(e) => onOpen(e.type === "keydown")}
    />
  );
}

/**
 * 카드 헤더 띠(조직도) — 왼쪽 [경로(지금 부서 굵게) + 사람 수] · 오른쪽 [「전체 선택」 글 + 체크박스](박스 오른끝 = 아래 줄 끝 선)
 * 경로가 셋 이상이면 「… / 지금 부서」 — 「…」로 펴면 그 칸 안에서 가로로 넘김(끝 맞춤 · 부서를 옮기면 다시 접힘) · 위 단 글은 누르면 그 부서로
 */
export function CardBand({ path, ctx, onPick, rootLabel }) {
  const { ix, one, disabled, stateOf, toggleDept } = ctx;
  const cur = path.length ? path.at(-1) : null;
  const s = stateOf(cur);
  const heads = cur == null ? ix.total : ix.heads.get(cur);
  const items = path.length
    ? path.map((x, i) => ({
        label: ix.depts.get(x).name,
        onClick:
          i < path.length - 1 ? (e) => onPick(x, e.detail === 0) : undefined,
      }))
    : [{ label: rootLabel }];
  return (
    <>
      <div className="ds-orgpick__where">
        <Breadcrumb maxItems={items.length > 2 ? 1 : undefined} items={items} />
        {ix.hasPeople && <small className="ds-orgpick__n">{heads}명</small>}
      </div>
      {!one && s.total > 0 && (
        <Checkbox
          className="ds-orgpick__all"
          label="전체 선택"
          checked={s.all}
          indeterminate={!s.all && s.n > 0}
          disabled={disabled}
          onChange={() => toggleDept(cur)}
        />
      )}
    </>
  );
}

/** 고른 것 띠 — 칸마다 사진(부서는 건물 원) · 이름 · 빼기 표시 · 누르면 빠짐 · 아바타 40 · 넘치는 동안은 옆 쓸기를 띠가 먼저 받음(useHScroll) */
export function PickStrip({ ix, items, onRemove, disabled }) {
  const strip = useRef(null);
  useHScroll(strip);
  return (
    <div
      ref={strip}
      className="ds-orgpick__strip"
      role="list"
      aria-label="고른 것"
    >
      {items.map((it) => {
        const dept = it.type === "dept";
        const x = dept ? ix.depts.get(it.id) : ix.people.get(it.id);
        return (
          <button
            key={it.id}
            type="button"
            role="listitem"
            className="ds-orgpick__pick"
            disabled={disabled}
            onClick={() => onRemove(it)}
            aria-label={`${x.name} 빼기`}
          >
            <span className="ds-orgpick__face">
              <Avatar
                name={x.name}
                src={dept ? undefined : x.src}
                icon={dept ? LuBuilding2 : undefined}
                size="lg"
              />
              <span className="ds-orgpick__x">
                <LuX size={10} aria-hidden="true" />
              </span>
            </span>
            <span className="ds-orgpick__name">
              {x.name}
              {dept && ix.hasPeople && ` ${it.n}`}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** 고른 것 요약 — 줄 전체가 버튼 하나: 겹친 아바타(AvatarGroup 40 · 넘으면 +n) · 「n명 · 부서 k」 · 줄 끝 셰브런 — 누르면 고른 목록 */
export function SumButton({ ix, picked, items, onOpen }) {
  const people = [...picked]
    .map((id) => ix.people.get(id))
    .filter(Boolean)
    .map((p) => ({ name: p.name, src: p.src }));
  const depts = items.filter((it) => it.type === "dept").length;
  const unit = ix.hasPeople ? "명" : "개";
  return (
    <button
      type="button"
      className="ds-orgpick__sum"
      onClick={onOpen}
      aria-label={`고른 것 ${picked.size}${unit} — 목록 보기`}
    >
      <AvatarGroup people={people} max={4} size="lg">
        <b>
          {picked.size}
          {unit}
        </b>
        {depts > 0 && <small> · 부서 {depts}</small>}
      </AvatarGroup>
      <LuChevronRight size={20} aria-hidden="true" />
    </button>
  );
}
