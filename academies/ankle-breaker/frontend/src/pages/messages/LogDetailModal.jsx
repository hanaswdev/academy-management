import { useState } from "react";
import { DescriptionList, Modal, Status, Tag, useToast } from "../../design-system";
import { CHANNEL_TONES, LOG_CHANNELS, LOG_STATUSES, LOG_STATUS_TONES } from "../../constants/messages";
import { api } from "../../utils/api";
import MessagePreview from "./MessagePreview";

const dt = (s) => (s ? new Date(s).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" }) : "-");

/** 발송 기록 상세: 실제 보낸 본문・버튼. 실패한 메시지는 다시 보낸다(26 재발송). */
export default function LogDetailModal({ log, onClose, onResent }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const canResend = log.status === "failed" && !log.anonymized;

  const resend = async (confirm = false) => {
    setBusy(true);
    try {
      const { data } = await api(`/api/messages/logs/${log.id}/resend`, { method: "POST", body: { confirm_duplicate: confirm } });
      toast({ tone: data.status === "failed" ? "error" : "success", message: data.status === "failed" ? `재발송 실패: ${data.fail_reason}` : "다시 보냈습니다." });
      onResent();
    } catch (err) {
      if (err.code === "DUPLICATE") {
        const ok = await Modal.confirm({ title: "이미 보낸 메시지가 있습니다", description: err.message, confirmProps: { children: "다시 보내기" } });
        if (ok) await resend(true);
      } else toast({ tone: "error", message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const items = [
    { label: "상태", value: <Status tone={LOG_STATUS_TONES[log.status]}>{LOG_STATUSES[log.status]}</Status> },
    { label: "종류", value: <Tag size="sm" tone={CHANNEL_TONES[log.channel]}>{LOG_CHANNELS[log.channel]}</Tag> },
    { label: "템플릿", value: `${log.template_title ?? "-"} (${log.trigger_code ?? "-"})` },
    { label: "수신자", value: `${log.recipient_name ?? "-"} · ${log.recipient_phone ?? "파기됨"}` },
    { label: "발송 일시", value: dt(log.sent_at ?? log.created_at) },
    { label: "발송자", value: log.sent_by_name },
  ];
  if (log.fail_reason) items.push({ label: "실패 사유", value: `${log.fail_reason}${log.fail_code ? ` (${log.fail_code})` : ""}` });
  if (log.fallback_status) items.push({ label: "대체 발송", value: log.fallback_status === "sent" ? "문자 성공" : "문자 실패" });
  if (log.source_type) items.push({ label: "관련 기록", value: `${log.source_type} #${log.source_id}` });
  if (log.is_test) items.push({ label: "구분", value: "테스트 발송" });

  return (
    <Modal
      open
      onClose={(why) => why !== "confirm" && onClose()}
      title="발송 내용"
      size="md"
      actions={canResend ? 2 : 1}
      onConfirm={() => (canResend ? resend() : onClose())}
      confirmProps={{ children: canResend ? "재발송" : "닫기", loading: busy }}
      cancelProps={{ children: "닫기" }}
    >
      <div className="msg-form">
        <DescriptionList items={items} />
        <div className="msg-form__side">
          {log.anonymized ? (
            <p className="msg-hint">보관 기간(2년)이 지나 본문과 번호를 파기했습니다.</p>
          ) : (
            <MessagePreview channel={log.channel === "lms" ? "sms" : log.channel} title={log.template_title} content={log.content} buttons={log.buttons} />
          )}
        </div>
      </div>
    </Modal>
  );
}
