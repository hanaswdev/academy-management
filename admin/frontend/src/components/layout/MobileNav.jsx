import { useEffect } from "react";
import { Dialog as D } from "radix-ui";
import { HiXMark } from "react-icons/hi2";
import Button from "../ui/Button";
import { Brand, NavList } from "./Sidebar";
import "./MobileNav.css";

const DESKTOP = "(min-width: 1024px)"; // the sidebar takes over at this width (ADMIN.md §13 D12)

export default function MobileNav({ open, onOpenChange }) {
  useEffect(() => {
    if (!open) return;
    const mq = window.matchMedia(DESKTOP);
    const close = () => mq.matches && onOpenChange(false);
    close();
    mq.addEventListener("change", close);
    return () => mq.removeEventListener("change", close);
  }, [open, onOpenChange]);

  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="dialog-overlay" />
        <D.Content className="mobile-nav">
          <D.Title className="sr-only">메뉴</D.Title>
          <D.Description className="sr-only">주 메뉴</D.Description>
          <div className="mobile-nav__header">
            <Brand />
            <D.Close asChild>
              <Button variant="ghost" size="icon-sm" aria-label="메뉴 닫기">
                <HiXMark />
              </Button>
            </D.Close>
          </div>
          <NavList onNavigate={() => onOpenChange(false)} />
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
