// ============================================================================
// MỘT QUY ĐỊNH CHO MỌI DANH SÁCH CHIA TRANG (chủ dự án 22/10/2026): PC 20 · điện thoại 10 ("PC cuộn bằng chuột, mobile
// chạm vuốt"). Đủ thì chia trang theo số này, không đủ thì một trang với số đang có. Áp cho: danh sách tin Mua bán / Cho
// thuê, kết quả tìm, danh sách mở từ "Xem thêm", danh sách dự án, tin tức, "Tin đăng của tôi". Các khối "Xem thêm" (slide)
// KHÔNG dùng số này — giữ số đã chốt riêng.
// Trang 1 máy chủ dựng sẵn PER_PAGE cho mọi máy (Google đọc bản điện thoại); PC đổi sang 15 ngay khi trang mở.
// ============================================================================
export const PER_PAGE = 10;
// DANH SÁCH TIN Mua bán · Cho thuê (anh 03/12/2026): mọi trang — Mua bán, Cho thuê, "Xem thêm" trang chủ, trang lọc, trang
// Google (pSEO), kết quả tìm, tin tương tự — 20 tin/trang cả điện thoại lẫn máy tính; hiện 10 trước, "Xem thêm" ra đủ 20
// (src/lib/useXemThemTrang.ts). Dự án, Tin tức, tài khoản giữ PER_PAGE / MOI_TRANG_PC như cũ.
export const TIN_MOI_TRANG = 20;
// 12/11/2026 (anh "PC 10 tin là ít"): PC 20 · mốc máy tính 900px — máy laptop phóng to 125–150% (rộng ~1000px) vẫn là máy tính
export const MOI_TRANG_PC = 20;

export function soTinMoiTrang(): number {
  return typeof window !== "undefined" && window.matchMedia("(min-width: 900px)").matches ? MOI_TRANG_PC : PER_PAGE;
}
// Thành phần trình duyệt dùng useSoMoiTrang (lib/useSoMoiTrang) — tách riêng vì tệp này máy chủ cũng nhập.
