import { createElement, useMemo, useState } from "react";
import { LuSearch } from "react-icons/lu";
import { Button, Modal, Tabs, TextField, nfc } from "../../design-system";
import { ICON_SETS, iconChoices, iconSetOf, menuIcon } from "../../utils/icons";

const MAX_SHOWN = 240;

/** 아이콘 고르기 (02_MENUS.md: 팝업에서 검색해서 고른다). Lucide · Tabler 두 셋. */
/** subject: 설명에 쓸 대상 이름 (예: "대시보드 카테고리") */
export default function IconPickerModal({ value, defaultIcon, subject, onClose, onSelect }) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(value);
  const [set, setSet] = useState(() => iconSetOf(value));

  const matches = useMemo(() => {
    const all = iconChoices(set);
    const q = nfc(query).trim().toLowerCase().replace(/\s+/g, "-");
    if (!q) return all;
    // 앞부분이 맞는 이름을 먼저
    const starts = [];
    const contains = [];
    for (const c of all) {
      if (c.label.startsWith(q)) starts.push(c);
      else if (c.label.includes(q)) contains.push(c);
    }
    return [...starts, ...contains];
  }, [query, set]);
  const shown = matches.slice(0, MAX_SHOWN);

  return (
    <Modal
      open
      size="lg"
      title="아이콘 선택"
      description={`${subject}의 아이콘`}
      onClose={onClose}
      onConfirm={() => onSelect(picked)}
      confirmProps={{ children: "선택", disabled: !picked }}
      dirty={picked !== value}
    >
      <Tabs
        variant="segment"
        size="sm"
        label="아이콘 셋"
        items={ICON_SETS.map((s) => ({ value: s.value, label: s.label, count: iconChoices(s.value).length }))}
        value={set}
        onChange={setSet}
      />
      <TextField
        icon={LuSearch}
        placeholder="영문 이름으로 검색 (예: calendar, user, basketball)"
        aria-label="아이콘 검색"
        value={query}
        onValueChange={setQuery}
        clearable
        autoFocus
      />
      <div className="icon-picker__current">
        <span className="icon-picker__preview">
          {createElement(menuIcon(picked), { size: 20, "aria-hidden": "true" })}
          <code>{picked}</code>
        </span>
        {defaultIcon && picked !== defaultIcon && (
          <Button size="sm" variant="ghost" onClick={() => setPicked(defaultIcon)}>
            기본 아이콘({defaultIcon})으로
          </Button>
        )}
      </div>
      {shown.length === 0 ? (
        <p className="icon-picker__note">검색 결과가 없습니다.</p>
      ) : (
        <div className="icon-picker__grid" role="listbox" aria-label="아이콘 목록">
          {shown.map(({ name, label, Icon }) => (
            <button
              key={name}
              type="button"
              role="option"
              aria-selected={name === picked}
              className={name === picked ? "icon-picker__item is-selected" : "icon-picker__item"}
              title={name}
              onClick={() => setPicked(name)}
              onDoubleClick={() => onSelect(name)}
            >
              <Icon size={20} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      )}
      <p className="icon-picker__note">
        {matches.length > MAX_SHOWN
          ? `${matches.length.toLocaleString()}개 중 ${MAX_SHOWN}개 표시 — 검색어를 더 입력하세요.`
          : `${matches.length.toLocaleString()}개`}
      </p>
    </Modal>
  );
}
