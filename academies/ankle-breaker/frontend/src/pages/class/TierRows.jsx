import { LuPlus, LuTrash2 } from "react-icons/lu";
import { Button, IconButton, Table, TextField } from "../../design-system";

/**
 * 세션 수 구간표 편집. rows는 tiersToDraft 모양, errors는 서버 오류({`${prefix}.${i}.${key}`: 글}).
 * prepay면 3개월 선등록 할인율 칸을 둔다(그룹 세션 할인).
 */
export default function TierRows({ rows, onChange, errors = {}, prefix = "tiers", prepay = false, unitLabel = "세션 수", label = "할인 구간" }) {
  const setCell = (i, key) => (v) => onChange(rows.map((r, j) => (j === i ? { ...r, [key]: v } : r)));
  const add = () => {
    const last = rows[rows.length - 1];
    const start = last ? Number(last.max_sessions || last.min_sessions || 0) + 1 : 1;
    onChange([...rows, { min_sessions: String(start), max_sessions: "", rate: "", prepay_rate: "" }]);
  };
  const cell = (i, key, aria, suffix) => (
    <span className="cls-tier-cell">
      <TextField
        size="sm"
        inputMode={key.includes("rate") ? "decimal" : "numeric"}
        aria-label={aria}
        suffix={suffix}
        placeholder={key === "max_sessions" ? "∞" : undefined}
        value={rows[i][key]}
        onValueChange={setCell(i, key)}
        error={errors[`${prefix}.${i}.${key}`]}
      />
    </span>
  );
  const columns = [
    { key: "min", label: `${unitLabel} MIN`, render: (r) => cell(r.i, "min_sessions", `${r.i + 1}번째 구간 MIN`, "회") },
    { key: "max", label: "MAX", render: (r) => cell(r.i, "max_sessions", `${r.i + 1}번째 구간 MAX (비우면 ∞)`, "회") },
    { key: "rate", label: "할인율", render: (r) => cell(r.i, "rate", `${r.i + 1}번째 구간 할인율`, "%") },
    ...(prepay ? [{ key: "prepay", label: "3개월 선등록", render: (r) => cell(r.i, "prepay_rate", `${r.i + 1}번째 구간 3개월 선등록 할인율`, "%") }] : []),
    {
      key: "del",
      label: "",
      align: "right",
      render: (r) => <IconButton icon={LuTrash2} size="sm" label={`${r.i + 1}번째 구간 삭제`} onClick={() => onChange(rows.filter((_, j) => j !== r.i))} />,
    },
  ];
  return (
    <div className="ds-stack ds-stack--item">
      <Table label={label} columns={columns} rows={rows.map((r, i) => ({ ...r, i }))} rowKey={(r) => r.i} empty="구간이 없습니다(세션 할인 없음)." />
      <span>
        <Button variant="outline" size="sm" icon={LuPlus} onClick={add} disabled={rows.length >= 20}>
          구간 추가
        </Button>
      </span>
    </div>
  );
}
