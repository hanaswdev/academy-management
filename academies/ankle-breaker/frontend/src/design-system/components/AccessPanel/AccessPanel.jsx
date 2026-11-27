import { useMemo, useState } from "react";
import { cx } from "../../utils";
import { Avatar } from "../Avatar/Avatar";
import { EmptyState } from "../EmptyState/EmptyState";
import { List } from "../List/List";
import { ListItem } from "../ListItem/ListItem";
import { Loading } from "../Loading/Loading";
import { ScrollArea } from "../ScrollArea";
import { Switch } from "../Switch/Switch";
import { Tabs } from "../Tabs/Tabs";
import { TextField } from "../TextField/TextField";
import { accessView, toggleIn } from "./accessView";

/** AccessPanel — 한 사람에게 줄 권한 패널. 헤더(아바타 · 이름 직위 · 소속 · 「n / N 접근 가능」) · 찾기 + 세그먼트(전체 · 허용 · 미허용) · 켜고 끄는 줄(이름 · 부제 · 끝 Switch · 줄 어디를 눌러도 켜고 끔 · 줄 사이 선 없음).
 * variant card(기본) 리스트 카드 하나 · plain 끝에서 끝(모서리 · 테두리 없음) — 놓인 곳에 높이가 있으면 채우고 줄 칸만 스크롤 · 줄마다 onChange(저장 버튼 없음) — props 는 d.ts */
export function AccessPanel({
  variant = "card",
  person,
  items,
  value = [],
  onChange,
  searchable = true,
  searchProps,
  disabled = false,
  label,
  className,
  style,
  ref,
  ...rest
}) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const picked = useMemo(() => new Set(value), [value]);
  const t = q.trim().toLowerCase();
  const view = useMemo(
    () => items && accessView(items, picked, t, filter),
    [items, picked, t, filter],
  );
  const toggle = (id) =>
    onChange?.(toggleIn(value, id), { id, on: !picked.has(id) });

  let body;
  if (!view) body = <Loading loading type="skeleton" preset="list" />;
  else if (view.rows.length === 0)
    body = (
      <div className="ds-access__empty">
        <EmptyState
          kind={items.length && (t || filter !== "all") ? "no-result" : "empty"}
          size="sm"
          description={false}
        />
      </div>
    );
  else
    body = view.rows.map((it) => {
      const off = disabled || it.disabled;
      return (
        <ListItem
          key={it.id}
          title={it.label}
          subtitle={it.description}
          onClick={off ? undefined : () => toggle(it.id)}
          trailing={
            <Switch
              aria-label={it.label}
              checked={picked.has(it.id)}
              disabled={off}
              onChange={() => toggle(it.id)}
            />
          }
        />
      );
    });

  return (
    <List
      ref={ref}
      {...rest}
      variant={variant === "plain" ? "plain" : "card"}
      line="none"
      className={cx("ds-access", className)}
      style={style}
      aria-label={label}
    >
      <div className="ds-access__head">
        {person && (
          <div className="ds-access__who">
            <Avatar name={person.name} src={person.src} size="lg" />
            <div className="ds-access__name">
              <strong>
                {person.name}
                {person.description && ` ${person.description}`}
              </strong>
              {person.path && <small>{person.path}</small>}
            </div>
          </div>
        )}
        {view && (
          <p className="ds-access__count">
            <b>{view.on}</b>
            <span>/ {view.all} 접근 가능</span>
          </p>
        )}
      </div>
      <div className="ds-access__tools">
        {searchable && (
          <TextField
            type="search"
            size="sm"
            aria-label="권한 찾기"
            placeholder="이름 · ID"
            {...searchProps}
            className={cx("ds-access__find", searchProps?.className)}
            value={q}
            onValueChange={setQ}
          />
        )}
        <Tabs
          variant="segment"
          size="sm"
          label="허용으로 거르기"
          value={filter}
          onChange={setFilter}
          items={[
            { value: "all", label: "전체", count: view?.all },
            { value: "on", label: "허용", count: view?.on },
            { value: "off", label: "미허용", count: view?.off },
          ]}
        />
      </div>
      <ScrollArea className="ds-access__body" fade>
        {body}
      </ScrollArea>
    </List>
  );
}
