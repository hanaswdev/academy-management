import { useState } from "react";
import { LuBuilding2, LuChevronDown, LuX } from "react-icons/lu";
import { Avatar } from "../Avatar/Avatar";
import { Button } from "../Button/Button";
import { Collapse } from "../Collapse/Collapse";
import { ListItem } from "../ListItem/ListItem";
import { Tag } from "../Tag/Tag";

/* 고른 목록 — 좁은 꼴은 고른 것 요약을 누르면 카드 자리에 이 보기(시트를 겹쳐 띄우지 않음) · 넓은 꼴은 오른쪽 「선택 n명」 칸. 헤더 띠는 OrgPicker 가 그림.
 * 부서 전체 묶음(펼쳐 사람마다 제외 · 포함 — 일부를 빼도 묶음이 흩어지지 않게 keepGroup) · 개별 선택(줄마다 ✕ 빼기 — 넓은 꼴 묶음 줄 ✕ · 고른 것 띠 ✕ 와 같은 꼴)
 * 넓은 꼴 칸(세 칸 같은 폭)은 묶음 줄 누름이 펼치기 · 접기(끝에 셰브런 표시) · 빼기만 ✕ 버튼 · 묶음 부제는 「3/4명」 · 뺀 사람은 태그 대신 부제 「직위 · 제외」 — 이름 · 부제가 한 줄에 남게 */

/** 부서 묶음 한 줄 — 「부서 전체」 또는 「고른 수/전체」 · 좁은 꼴은 펼치기 버튼(줄은 누르지 않음) · 넓은 꼴은 줄 누름이 펼치기(면 하나 = 동작 하나) · 펼치면 아래 사람마다 제외 · 포함 */
function GroupRow({ it, ctx }) {
  const { ix, wide, disabled, picked, toggleUnit, removeDept, keepGroup } = ctx;
  const [open, setOpen] = useState(false);
  const d = ix.depts.get(it.id);
  const full = it.n === it.total;
  const people = ix.units
    .get(it.id)
    .map((id) => ix.people.get(id))
    .filter(Boolean);
  const unit = ix.hasPeople ? "명" : "개";
  const fold = wide && people.length > 0; // 넓은 꼴 — 줄 누름 = 펼치기 · 접기
  return (
    <>
      <ListItem
        icon={LuBuilding2}
        title={d.name}
        expanded={fold ? open : undefined}
        onClick={fold ? () => setOpen(!open) : undefined}
        subtitle={
          full
            ? `${it.total}${unit}`
            : wide
              ? `${it.n}/${it.total}${unit}`
              : `${it.total}${unit} 가운데 ${it.n}${unit}`
        }
        trailing={
          <>
            {!wide && people.length > 0 && (
              <Button
                size="sm"
                variant="ghost"
                icon={LuChevronDown}
                iconPosition="end"
                aria-expanded={open}
                className={
                  open ? "ds-orgpick__more is-open" : "ds-orgpick__more"
                }
                onClick={() => setOpen(!open)}
              >
                {open ? "접기" : "펼치기"}
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              icon={wide ? LuX : undefined}
              iconPosition={wide ? "only" : undefined}
              aria-label={wide ? `${d.name} 빼기` : undefined}
              title={wide ? "빼기" : undefined}
              disabled={disabled}
              onClick={() => removeDept(it.id)}
            >
              빼기
            </Button>
          </>
        }
      />
      {people.length > 0 && (
        <Collapse open={open} unmount instant={people.length > 60}>
          {() =>
            people.map((p) => {
              const on = picked.has(p.id);
              return (
                <ListItem
                  key={p.id}
                  depth={1}
                  leading={<Avatar name={p.name} src={p.src} />}
                  title={p.name}
                  subtitle={
                    (on
                      ? [p.description, p.note]
                      : [p.description, wide && "제외"]
                    )
                      .filter(Boolean)
                      .join(" · ") || undefined
                  }
                  trailing={
                    <>
                      {!on && !wide && <Tag size="sm">제외</Tag>}
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={disabled}
                        onClick={() => {
                          keepGroup(it.id);
                          toggleUnit(p.id);
                        }}
                      >
                        {on ? "제외" : "포함"}
                      </Button>
                    </>
                  }
                />
              );
            })
          }
        </Collapse>
      )}
    </>
  );
}

/** 고른 목록 보기 — 묶음 이름(부서 전체 · 개별 선택)은 줄 글 시작선의 작은 글 */
export function Chosen({ items, ctx }) {
  const { ix, disabled, removeUnit } = ctx;
  const groups = items.filter((it) => it.type === "dept");
  const singles = items.filter((it) => it.type === "person");
  const where = (id) => ix.depts.get(ix.people.get(id).dept).name;
  return (
    <>
      {groups.length > 0 && (
        <>
          <p className="ds-orgpick__sec">부서 전체 {groups.length}</p>
          {groups.map((it) => (
            <GroupRow key={it.id} it={it} ctx={ctx} />
          ))}
        </>
      )}
      {singles.length > 0 && (
        <>
          <p className="ds-orgpick__sec">개별 선택 {singles.length}</p>
          {singles.map(({ id }) => {
            const p = ix.people.get(id);
            return (
              <ListItem
                key={id}
                leading={<Avatar name={p.name} src={p.src} />}
                title={p.name}
                subtitle={[p.description, where(id), p.note]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={LuX}
                    iconPosition="only"
                    aria-label={`${p.name} 빼기`}
                    title="빼기"
                    disabled={disabled}
                    onClick={() => removeUnit(id)}
                  />
                }
              />
            );
          })}
        </>
      )}
    </>
  );
}
