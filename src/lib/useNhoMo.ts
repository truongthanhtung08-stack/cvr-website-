import { useCallback, useEffect, useState, type RefObject } from "react";

// "XEM THÊM" ĐÃ MỞ → sang trang khác rồi QUAY LẠI vẫn mở, đứng đúng chỗ cũ (anh 17/12/2026: "bấm xem thêm, qua lại phải về đúng chỗ đang
// đứng"). Trước đây khối tự thu lại → trang ngắn đi → rơi lệch chỗ. Nhớ theo BƯỚC LỊCH SỬ (history.state) như useXemThemTrang: chỉ Quay lại /
// tải lại mới mở sẵn, vào trang lần mới vẫn thu gọn. Khoá = đoạn chữ đầu của khối (ổn định giữa các lần dựng trang).
const KHOA = "clKhoiMo";
const dsMo = () => ((window.history.state as Record<string, unknown> | null)?.[KHOA] as string[] | undefined) ?? [];

const khoaCua = (khoi: RefObject<HTMLElement | null>) => (khoi.current?.textContent ?? "").trim().slice(0, 80);

export function useNhoMo(khoi: RefObject<HTMLElement | null>) {
  const [mo, setMo] = useState(false);
  useEffect(() => {
    const k = khoaCua(khoi);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- đọc trạng thái bước lịch sử sau khi dựng
    if (k && dsMo().includes(k)) setMo(true);
  }, [khoi]);
  const doi = useCallback((v: boolean) => {
    setMo(v);
    const k = khoaCua(khoi), con = dsMo().filter((x) => x !== k);
    try { window.history.replaceState({ ...(window.history.state ?? {}), [KHOA]: v ? [...con, k] : con }, ""); } catch { /* bỏ qua */ }
  }, [khoi]);
  return [mo, doi] as const;
}
