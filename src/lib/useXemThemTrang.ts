"use client";

import { useEffect, useState } from "react";

// MỘT LUẬT cho danh sách chia trang Mua bán · Cho thuê (anh 03/12/2026): mỗi trang 20 tin, hiện 10 tin trước,
// bấm "Xem thêm" ra đủ 20 tin của trang đó, rồi mới tới phân trang 1 · 2 · 3. Điện thoại và máy tính như nhau.
// 20 tin luôn nằm trong HTML (Google đọc đủ), 10 tin sau chỉ ẩn bằng CSS tới khi bấm.
// NHỚ THEO BƯỚC LỊCH SỬ (history.state), không theo cả phiên: Back về trang đã bấm Xem thêm → vẫn mở 20; vào trang đó lần mới
// (link, trang khác, trang 2…) → luôn 10 + Xem thêm (03/12/2026: bản nhớ sessionStorage làm trang mở sẵn 20 khi vào lại).
export const HIEN_TRUOC = 10;
const KHOA = "clXemThem";

export function useXemThemTrang(khoa: string) {
  const [moKhoa, setMoKhoa] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- đọc trạng thái bước lịch sử sau khi dựng
    if ((window.history.state as Record<string, unknown> | null)?.[KHOA] === khoa) setMoKhoa(khoa);
  }, [khoa]);
  const moHet = moKhoa === khoa;
  const mo = () => {
    setMoKhoa(khoa);
    try { window.history.replaceState({ ...(window.history.state ?? {}), [KHOA]: khoa }, ""); } catch { /* bỏ qua */ }
  };
  return { moHet, mo };
}
