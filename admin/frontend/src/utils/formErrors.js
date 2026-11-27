import { toast } from "sonner";

/**
 * Route an ApiError to field errors (VALIDATION_ERROR / CONFLICT with fields) or a toast.
 * Focuses the first invalid field when field errors are present (STYLE.md §16.9).
 */
export function handleFormError(error, setErrors) {
  if (error?.fields && setErrors) {
    setErrors(error.fields);
    requestAnimationFrame(() => {
      document.querySelector('[aria-invalid="true"]')?.focus();
    });
    if (error.code !== "VALIDATION_ERROR") toast.error(error.message);
    return;
  }
  toast.error(error?.message || "요청을 처리하지 못했습니다.");
}
