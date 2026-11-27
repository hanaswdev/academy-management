import { useRef, useState } from "react";
import { LuEllipsis } from "react-icons/lu";
import { useHScroll } from "../../hooks";
import { cx } from "../../utils";
import { ScrollArea } from "../ScrollArea";
import { Truncate } from "../Truncate/Truncate";

/** Breadcrumb — 마지막 칸은 지금 화면(누르지 않음) · 주소 없이 onClick 만 준 칸은 버튼
 * 칸이 모자라면 앞 칸이 먼저 줄고 지금 화면은 마지막에 · 「…」로 편 경로는 그 칸 안에서 가로로 넘김(끝 맞춤) · 경로가 바뀌면 다시 접힘 */
export function Breadcrumb({
  items,
  maxItems,
  className,
  style,
  ref,
  ...rest
}) {
  // 편 경로 — 그때의 경로 키를 기억해 경로(칸 글 · 주소)가 바뀌면 다시 접힘
  const key = items
    .map((x) => `${typeof x.label === "string" ? x.label : ""}|${x.href ?? ""}`)
    .join("/");
  const [openKey, setOpenKey] = useState(null);
  const all = openKey === key;
  // 편 경로가 넘치는 동안은 옆 쓸기를 경로 칸이 먼저 받음(쓸어 넘김 구역 안에서도 경로가 밀림)
  const vp = useRef(null);
  useHScroll(vp);
  const last = items.length - 1;
  // 접은 경로 — 보이는 칸 maxItems 개: 1 이면 「… · 끝 칸」 · 2 이상이면 「첫 칸 · … · 끝 (maxItems − 1) 칸」
  const cut =
    maxItems != null && maxItems >= 1 && !all && items.length > maxItems;
  const idx = !cut
    ? items.map((_, i) => i)
    : maxItems === 1
      ? [-1, last]
      : [0, -1, ...items.map((_, i) => i).slice(items.length - (maxItems - 1))];
  const list = (
    <ol>
      {idx.map((i) =>
        i < 0 ? (
          <li key="more">
            <button
              type="button"
              className="ds-bc__more"
              aria-label={`경로 ${items.length - (maxItems ?? 0)}칸 더 보기`}
              onClick={() => setOpenKey(key)}
            >
              <LuEllipsis size={16} aria-hidden="true" />
            </button>
          </li>
        ) : (
          <li key={i} aria-current={i === last ? "page" : undefined}>
            {i < last ? (
              // 주소 없이 onClick 만 있으면 버튼(주소 # 로 옮겨 가지 않게)
              items[i].href == null && items[i].onClick ? (
                <button
                  type="button"
                  className="ds-bc__link"
                  onClick={items[i].onClick}
                >
                  {bcText(items[i].label)}
                </button>
              ) : (
                <a href={items[i].href ?? "#"} onClick={items[i].onClick}>
                  {bcText(items[i].label)}
                </a>
              )
            ) : (
              bcText(items[i].label)
            )}
          </li>
        ),
      )}
    </ol>
  );
  return (
    <nav
      ref={ref}
      {...rest}
      className={cx(className, "ds-bc", all ? "is-all" : "is-truncate")}
      style={style}
      aria-label="경로"
    >
      {all ? (
        <ScrollArea axis="x" bar={false} fade align="end" viewportRef={vp}>
          {list}
        </ScrollArea>
      ) : (
        list
      )}
    </nav>
  );
}

const bcText = (s) => <Truncate>{s}</Truncate>;
