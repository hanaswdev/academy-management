import { nfc } from "../design-system";
import { api, authenticatedFetch } from "./api";

export const FILE_ACCEPT = ".jpg,.jpeg,.png,.webp,.pdf";
export const FILE_HINT = "jpg · png · webp · pdf, 10MB 이하";

/** 파일을 올리고 { id, original_filename } 을 돌려준다 (00_COMMON.md §5). feature는 서버 file_service.FEATURES */
export async function uploadFile(feature, file) {
  const form = new FormData();
  form.append("feature", feature);
  form.append("file", file, nfc(file.name));
  const { data } = await api("/api/files", { method: "POST", body: form });
  return data;
}

/** 권한 확인 API로 받은 파일을 새 탭에서 연다(개인정보 파일은 정적 경로가 없다). */
export async function openFile(fileId) {
  const tab = window.open("", "_blank");
  try {
    const res = await authenticatedFetch(`/api/files/${fileId}`);
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new Error(body?.error?.message ?? "파일을 열지 못했습니다.");
    }
    const url = URL.createObjectURL(await res.blob());
    if (tab) tab.location.href = url;
    else window.location.assign(url);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (err) {
    tab?.close();
    throw err;
  }
}

/** FileAttach 값: { current: 저장된 파일 | null, picked: 새로 고른 File[] } */
export const attachValue = (current) => ({ current: current ?? null, picked: [] });

/** 저장 직전: 새로 고른 파일이 있으면 올리고 file id(없으면 null)를 돌려준다 */
export async function resolveAttach(feature, value) {
  if (value.picked.length) return (await uploadFile(feature, value.picked[0])).id;
  return value.current?.id ?? null;
}

/** 권한 확인 API의 응답(CSV 등)을 파일로 내려받는다 */
export async function downloadFile(path, filename) {
  const res = await authenticatedFetch(path);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error?.message ?? "파일을 받지 못했습니다.");
  }
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** FilesAttach 값(여러 개): { current: 저장된 파일[], picked: 새로 고른 File[] } */
export const filesValue = (current) => ({ current: current ?? [], picked: [] });

/** 저장 직전: 새로 고른 파일을 올리고 남길 파일 id 목록을 돌려준다 */
export async function resolveFiles(feature, value) {
  const uploaded = [];
  for (const file of value.picked) uploaded.push((await uploadFile(feature, file)).id);
  return [...value.current.map((f) => f.id), ...uploaded];
}
