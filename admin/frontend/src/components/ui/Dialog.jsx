import clsx from "clsx";
import { Dialog as D } from "radix-ui";
import { HiXMark } from "react-icons/hi2";
import Button from "./Button";
import "./Dialog.css";

export default function Dialog({ open, onOpenChange, title, description, size = "md", footer, children, dismissable = true }) {
  const block = dismissable ? undefined : (e) => e.preventDefault();
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="dialog-overlay" />
        <D.Content
          className={clsx("dialog", `dialog--${size}`)}
          onEscapeKeyDown={block}
          onPointerDownOutside={block}
        >
          <div className="dialog__header">
            <D.Title className="dialog__title">{title}</D.Title>
            {description ? (
              <D.Description className="dialog__description">{description}</D.Description>
            ) : (
              <D.Description className="sr-only">{title}</D.Description>
            )}
          </div>
          {children}
          {footer && <div className="dialog__footer">{footer}</div>}
          {dismissable && (
            <D.Close asChild>
              <Button variant="ghost" size="icon-sm" className="dialog__close" aria-label="닫기">
                <HiXMark />
              </Button>
            </D.Close>
          )}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "확인",
  destructive = false,
  loading = false,
  onConfirm,
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            취소
          </Button>
          <Button variant={destructive ? "destructive" : "default"} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    />
  );
}
