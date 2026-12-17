import tuKhoaLoi from "@/data/tu-khoa-loi.json";
import { thangHienTai } from "@/lib/thang";

// CHỮ LÕI THEO BẢNG TỪ KHOÁ — MỘT CHỖ GIỮ cho pseo.ts (trang lõi <loại>/<tỉnh> + trang con) và khuVuc.ts (trang tỉnh /mua-ban|cho-thue/<tỉnh>).
// Bản mặc định = src/data/tu-khoa-loi.json (scripts/nap-tu-khoa.ts); Admin → Từ khoá lõi (tải tệp) → tuKhoaLoiDb.napTuKhoaLoi() thay bằng bản Admin.
// Khoá = đường dẫn trang lõi, vd "/mua-ban/can-ho-chung-cu/da-nang", "/mua-ban/da-nang".
type Bang = Record<string, { loi?: string; loiCon?: string; uuTien?: boolean }>;
let bang: Bang = (tuKhoaLoi as { trang: Bang }).trang;
let phienBan = 0;
export function datTuKhoaLoi(trang: Bang) { if (JSON.stringify(trang) !== JSON.stringify(bang)) { bang = trang; phienBan++; } }
export const phienBanTuKhoa = () => phienBan;
export const loiCuaTrang = (duong: string): string | undefined => bang[duong]?.loi || undefined;
// Chữ lõi cho TRANG CON của một trang lõi (phường, giá…): lõi của trang, hoặc loiCon khi chính trang lõi đang top giữ chữ cũ
export const loiChoCon = (duong: string): string | undefined => bang[duong]?.loi || bang[duong]?.loiCon || undefined;
// Trang lõi anh đánh x (ưu tiên 2–3): pseo.ts giữ trang này khi trùng tin với trang con của nó
export const laLoiUuTien = (duong: string): boolean => !!bang[duong]?.uuTien;

// TỪ KHOÁ THEO TRANG (anh 03/12/2026: "sau này bổ sung cũng chỉ là bổ sung từ khoá"): Admin → Từ khoá lõi nạp tệp có sheet "Kế hoạch"
// (Tỉnh thành · Mục đích · Seed · Longtail · Title Google · Trang / URL) → site_content tu_khoa_loi.tuKhoaTrang = { đường dẫn: [Seed…, Longtail…] }
// → khối "Tìm kiếm phổ biến" đọc ở đây. Khoá = TRANG ĐÍCH logic (vd phường); trang đích chưa mở (chưa có tin) thì từ khoá hiện ở trang cha gần nhất đang mở — pseo.trangGom. Chưa nạp → pseo.ts dùng bản src/data/nhom-tu-khoa.json. Không cần Push.
// top: trang anh ghi hạng #1–10 ở Admin (anh 10/12/2026: "trang đã có top để nguyên") — giữ Title đang chạy, xếp tin như cũ, chỉ thêm từ khoá
export type DongTuTrang = { loi?: string; ds: string[]; title?: string; ngay?: string; top?: boolean };
type TuTrang = Record<string, DongTuTrang>;
let tuTrang: TuTrang | null = null;
export function datTuKhoaTrang(t: TuTrang) { if (JSON.stringify(t) !== JSON.stringify(tuTrang)) { tuTrang = t; phienBan++; } }
export const tatCaTuKhoaTrang = (): [string, DongTuTrang][] => (tuTrang ? Object.entries(tuTrang) : []);
export const tuKhoaCuaTrang = (duong: string) => tuTrang?.[duong];
// TITLE GOOGLE = TIÊU ĐỀ TRANG (anh 04/12/2026: "Title Google và title trên web là 1"): cột "Title Google" của sheet "Kế hoạch" là <title> + H1
// của đúng URL đó. Trang đang top không mang (route Admin bỏ khi nạp — giuSoCu). Chưa nạp / không có → web giữ công thức cũ.
// THÁNG TRONG TITLE TỰ ĐỔI (anh 10/12/2026: "title Google không thay đổi và cập nhật theo tháng"): Title anh ghi ở Admin có tháng ("T12/2026",
// "tháng 12/2026") → web luôn ghi THÁNG HIỆN TẠI (cùng mốc sang tháng ngày 25 của thangHienTai), anh không phải sửa tay mỗi tháng. Title
// không ghi tháng thì giữ nguyên văn. Sitemap đã khai lastmod = ngày đổi tháng (dauThang) để Google đọc lại.
export const doiThangTitle = (t: string, thang = thangHienTai()): string => {
  const [m, y] = thang.replace(/^tháng /, "").split("/");
  // mọi dạng tháng/năm (mm/yyyy): "T12/2026", "tháng 12/2026", "12/2026", "(09/2026)" — anh 12/12/2026: "time (mm/yyyy)" không cập nhật
  return t.replace(/(?<![\d/])(0?[1-9]|1[0-2])\/(20\d{2})(?![\d/])/g, (_x, mm: string) => `${mm.startsWith("0") && m.length === 1 ? "0" + m : m}/${y}`);
};
export const titleTep = (duong: string): string | undefined => { const t = tuTrang?.[duong]?.title; return t ? doiThangTitle(t) : undefined; };
// Ngày anh DUYỆT lần sửa gần nhất của trang (đổi Title · trang mới / đổi URL; thêm bớt Seed, Longtail không tính) — sitemap khai làm lastmod để Google đọc lại sớm (05/12/2026)
export const ngaySuaTuKhoa = (duong: string): number => { const t = Date.parse(tuTrang?.[duong]?.ngay ?? ""); return Number.isNaN(t) ? 0 : t; };
