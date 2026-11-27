import { useState } from "react";
import { ApiError } from "../../utils/api";

/** 저장 상태(저장 중・오류・필드 오류)와 실행 */
export function useSubmit(onDone) {
  const [state, setState] = useState({ saving: false, error: null, errors: {} });
  const run = async (fn) => {
    setState({ saving: true, error: null, errors: {} });
    try {
      onDone(await fn());
    } catch (err) {
      setState({ saving: false, error: err.message, errors: err instanceof ApiError && err.fields ? err.fields : {} });
      return;
    }
    setState((s) => ({ ...s, saving: false }));
  };
  return [state, run];
}

/** 알림톡 결과를 토스트로 */
export function sentToast(toast, sent, okText) {
  if (sent?.error) toast({ tone: "warning", message: `${okText} 메시지는 보내지 못했습니다: ${sent.error}` });
  else toast({ tone: "success", message: okText });
}
