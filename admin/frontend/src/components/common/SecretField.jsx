import { useState } from "react";
import { HiOutlinePencilSquare } from "react-icons/hi2";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import { Input } from "../ui/Input";
import "./SecretField.css";

/**
 * Shows a masked stored secret; "변경" swaps to an empty input (STYLE.md §16.4).
 * onSave(value) — value "" clears the secret. clearable={false} hides 삭제 (a value that must stay set).
 * type: input type while editing (default password). hint: help text under the field.
 */
export default function SecretField({ label, masked, onSave, clearable = true, hint }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (next) => {
    setSaving(true);
    try {
      await onSave(next);
      setEditing(false);
      setValue("");
    } catch {
      // onSave already showed the error; stay in edit mode so the user can retry
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormField label={label} hint={hint}>
      {(p) =>
        editing ? (
          <div className="secret-field">
            <Input {...p} mono type="password" autoComplete="new-password" value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
            <Button size="sm" variant="default" onClick={() => save(value.trim())} loading={saving} disabled={!value.trim()}>
              저장
            </Button>
            <Button size="sm" onClick={() => setEditing(false)} disabled={saving}>
              취소
            </Button>
          </div>
        ) : (
          <div className="secret-field">
            <Input {...p} mono readOnly value={masked || "미설정"} />
            <Button size="sm" onClick={() => setEditing(true)}>
              <HiOutlinePencilSquare /> 변경
            </Button>
            {masked && clearable && (
              <Button size="sm" variant="ghost" onClick={() => save("")} loading={saving}>
                삭제
              </Button>
            )}
          </div>
        )
      }
    </FormField>
  );
}
