"use client";

import { useEffect, useState } from "react";

// MỘT LUẬT cho danh sách chia trang Mua bán · Cho thuê · Dự án (anh 03/12/2026): mỗi trang 20 tin, hiện 10 tin trước,
// bấm "Xem thêm" ra đủ 20 tin của trang đó, rồi mới tới phân trang 1 · 2 · 3. Điện thoại và máy tính như nhau.
// 20 tin luôn nằm trong HTML (Google đọc đủ), 10 tin sau chỉ ẩn bằng CSS tới khi bấm.
// Đã mở rồi bấm vào tin, Back về → vẫn mở (nhớ theo địa chỉ trang + khoá danh sách).
export const HIEN_TRUOC = 10;

export function useXemThemTrang(khoa: string) {
  const [moKhoa, setMoKhoa] = useState<string | null>(null);
  const nhan = () => (typeof window === "undefined" ? khoa : `${window.location.pathname}${window.location.search}|${khoa}`);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (sessionStorage.getItem("cl-xem-them") === nhan()) setMoKhoa(khoa);
    } catch { /* trình duyệt chặn sessionStorage */ }
  }, [khoa]); // eslint-disable-line react-hooks/exhaustive-deps
  const moHet = moKhoa === khoa;
  const mo = () => {
    setMoKhoa(khoa);
    try { sessionStorage.setItem("cl-xem-them", nhan()); } catch { /* bỏ qua */ }
  };
  return { moHet, mo };
}
