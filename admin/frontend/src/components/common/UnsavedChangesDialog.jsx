import { ConfirmDialog } from "../ui/Dialog";

export default function UnsavedChangesDialog({ blocker }) {
  return (
    <ConfirmDialog
      open={blocker.state === "blocked"}
      onOpenChange={(o) => !o && blocker.reset?.()}
      title="저장하지 않은 변경 사항이 있습니다"
      description="페이지를 떠나면 변경 내용이 사라집니다. 계속할까요?"
      confirmLabel="나가기"
      destructive
      onConfirm={() => blocker.proceed?.()}
    />
  );
}
