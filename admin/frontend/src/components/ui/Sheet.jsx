import clsx from "clsx";
import { Dialog as D } from "radix-ui";
import { HiXMark } from "react-icons/hi2";
import Button from "./Button";
import "./Sheet.css";

export default function Sheet({ open, onOpenChange, title, description, size = "md", footer, children }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="dialog-overlay" />
        <D.Content className={clsx("sheet", `sheet--${size}`)}>
          <div className="sheet__header">
            <D.Title className="sheet__title">{title}</D.Title>
            <D.Description className={description ? "sheet__description" : "sr-only"}>{description || title}</D.Description>
          </div>
          <div className="sheet__body">{children}</div>
          {footer && <div className="sheet__footer">{footer}</div>}
          <D.Close asChild>
            <Button variant="ghost" size="icon-sm" className="sheet__close" aria-label="닫기">
              <HiXMark />
            </Button>
          </D.Close>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
