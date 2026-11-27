import { useEffect, useState } from "react";
import FormField from "../../components/ui/FormField";
import { Input } from "../../components/ui/Input";
import useDebounce from "../../hooks/useDebounce";
import { api } from "../../services/api";
import { academyUrl } from "../../utils/constants";
import { slugProblem } from "../../utils/validators";
import "./SlugField.css";

/** slug input with live format check + server availability check (STYLE.md §16.6). */
export default function SlugField({ value, onChange, error, onStatus }) {
  const debounced = useDebounce(value, 500);
  const [remote, setRemote] = useState({ slug: "", available: null, reason: null });
  const localProblem = value ? slugProblem(value) : null;

  useEffect(() => {
    if (!debounced || slugProblem(debounced)) return;
    let cancelled = false;
    api
      .get("/academies/check-slug", { slug: debounced })
      .then(({ data }) => !cancelled && setRemote({ slug: debounced, ...data }))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [debounced]);

  const checked = remote.slug === value;
  const status = !value ? null : localProblem ? "error" : !checked ? "checking" : remote.available ? "ok" : "error";
  const message = localProblem || (checked && !remote.available ? remote.reason : null);

  useEffect(() => {
    onStatus?.(status);
  }, [status, onStatus]);

  return (
    <FormField label="slug" required error={error || message}>
      {(p) => (
        <div className="slug-field">
          <Input
            {...p}
            mono
            value={value}
            placeholder="예: ankle-breaker"
            maxLength={63}
            autoComplete="off"
            onChange={(e) => onChange(e.target.value.toLowerCase().replace(/[^a-z-]/g, ""))}
          />
          <span className="slug-field__preview">
            {academyUrl(value)} · DB 스키마 {value ? value.replace(/-/g, "_") : "{slug}"}
          </span>
          {status === "ok" && !error && <span className="slug-field__status slug-field__status--ok">사용할 수 있는 slug입니다.</span>}
          {status === "checking" && <span className="slug-field__status">확인 중…</span>}
          {!value && <span className="slug-field__status">영문 소문자와 하이픈만 사용합니다. 등록 후에는 변경할 수 없습니다.</span>}
        </div>
      )}
    </FormField>
  );
}
