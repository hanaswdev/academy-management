import clsx from "clsx";
import { HiMagnifyingGlass, HiXMark } from "react-icons/hi2";
import Button from "../ui/Button";
import { IconInput } from "../ui/Input";
import "./FilterBar.css";

export default function FilterBar({ search, onSearch, placeholder = "검색", children, actions, onReset, className }) {
  return (
    <div className={clsx("filter-bar", className)}>
      {onSearch && (
        <IconInput
          icon={HiMagnifyingGlass}
          className="filter-bar__search"
          filled
          type="search"
          value={search}
          placeholder={placeholder}
          onChange={(e) => onSearch(e.target.value)}
          aria-label={placeholder}
        />
      )}
      {children}
      {onReset && (
        <Button variant="ghost" size="sm" className="filter-bar__reset" onClick={onReset}>
          <HiXMark /> 초기화
        </Button>
      )}
      <div className="filter-bar__spacer" />
      {actions}
    </div>
  );
}
