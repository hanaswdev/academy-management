import { BottomSheet, Button, Modal, useIsPhone } from "../../design-system";

/** 폰은 아래 시트, PC는 가운데 창 */
export function ShuttlePanel({ open = true, onClose, title, description, confirm, onConfirm, busy, disabled, danger, dirty, size = "md", children }) {
  const isPhone = useIsPhone();
  if (isPhone) {
    return (
      <BottomSheet
        open={open}
        onClose={onClose}
        title={title}
        dirty={dirty}
        height="full"
        footer={
          confirm ? (
            <Button variant={danger ? "danger-solid" : "primary"} size="xl" fullWidth loading={busy} disabled={disabled} onClick={onConfirm}>
              {confirm}
            </Button>
          ) : null
        }
      >
        <div className="ds-stack">
          {description && <p className="shu-hint">{description}</p>}
          {children}
        </div>
      </BottomSheet>
    );
  }
  return (
    <Modal
      open={open}
      onClose={(why) => why !== "confirm" && onClose(why)}
      title={title}
      description={description}
      size={size}
      dirty={dirty}
      actions={confirm ? 2 : 1}
      onConfirm={confirm ? onConfirm : () => onClose("confirm")}
      confirmTone={danger ? "error" : "primary"}
      confirmProps={confirm ? { children: confirm, loading: busy, disabled } : { children: "닫기", variant: "outline" }}
    >
      <div className="ds-stack">{children}</div>
    </Modal>
  );
}
