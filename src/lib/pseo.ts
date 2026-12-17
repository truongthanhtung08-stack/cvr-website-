import { tinThuocDuAn } from "@/lib/duAnTen";
import nhomTuKhoa from "@/data/nhom-tu-khoa.json";
import type { Listing } from "@/lib/data";
import { findCategory, nhomPseo, rentCategories, saleCategories, type Category } from "@/lib/categories";
import { khuVucList, slugKhuVuc, timKhuVuc, tieuDeKhuVuc, type KhuVuc } from "@/lib/khuVuc";
import { normalizeVi, cachBienGan, DAC_DIEM as TRUONG_DAC_DIEM, type Filters } from "@/lib/filters";
import { choCuCua, cumPhuong, newProvinceOf, oldNamesOf, phuongMoiCuaQuan, wardsOfNew } from "@/lib/locations";
import { daCoDiaDanh, khiCoDiaDanh } from "@/lib/diaDanhNguon";
import { tenPhuongChuan } from "@/lib/tenPhuongChuan";
import { loiCuaTrang, loiChoCon, laLoiUuTien, phienBanTuKhoa, tuKhoaCuaTrang, tatCaTuKhoaTrang, titleTep, type DongTuTrang } from "@/lib/tuKhoaLoiStore";
import { CHU_GIA_RE, tinGiaRe } from "@/lib/giaRe";

// ============================================================================
// PROGRAMMATIC SEO — Template 1 "Dynamic Listing" (docs/PHAN-TICH-PSEO-2-FILE.md)
// ----------------------------------------------------------------------------
// Mỗi trang = MỘT điều kiện lọc cố định trên tin thật:
//   trục 1  /mua-ban/<loại>/<tỉnh> · /mua-ban/<loại>/<tỉnh>/<phường> · /mua-ban/<tỉnh>/<phường>
//   trục 3  /cho-thue/… (tin thuê đã tính theo tháng — không thêm đuôi /theo-thang)
//   trục 4  /ban-nha-duong-<đường>-<tỉnh>
//   trục 6  /phong-thuy/huong-<hướng>/<loại>/<tỉnh> · /phong-thuy/huong-<hướng>/<tỉnh>
//   trục 7  /mua-ban/<loại>/<tỉnh>/so-do-so-hong · …/hop-dong-mua-ban · /mua-ban/<tỉnh>/nha-kiet-hem
//   trục 10 /mua-ban/<loại>/<tỉnh>/gia-duoi-2-ty (khách gõ "dưới X tỷ")
//   thêm    /mua-ban/<loại>/<tỉnh>/2-phong-ngu (khách gõ "căn hộ 2 phòng ngủ")
//
// CỔNG CHẤT LƯỢNG (chủ dự án chốt theo hai file pSEO, 15/10/2026):
//   ≥ NGUONG_INDEX tin CÒN HẠN khớp → index + sitemap + được link nội bộ.
//   Ít hơn → trang vẫn mở cho khách nhưng noindex, không vào sitemap.
//   Trang con trùng hệt trang cha (cùng đúng bấy nhiêu tin) → noindex, không tạo hai URL cùng ý định.
// KHÔNG in số tin, không in ngưỡng ra giao diện (chốt 11/09/2026).
// ============================================================================

export const NGUONG_INDEX = 2; // anh 18/11/2026: "hạ xuống 2 tin" (trước 3)

export type Muc = "ban" | "thue";

export { thangHienTai } from "@/lib/thang";
import { thangHienTai } from "@/lib/thang";

export const tinhCuaTin = (l: Listing) => l.location.split(",").pop()?.trim() ?? "";
export const phuongCuaTin = (l: Listing) => {
  const p = l.location.split(",").map((s) => s.trim());
  return p.length >= 2 ? tenPhuongChuan(p[p.length - 1], p[0]) : "";
};
// Tên quận/huyện CŨ của một nhóm tin (chủ dự án 27/10/2026: người tìm vẫn gõ "nhà Hải Châu", "đất Ngũ Hành Sơn") — lấy từ địa chỉ cũ
// của chính tin (locationCu "Phường cũ, Quận cũ, Tỉnh"), tên xuất hiện nhiều nhất; cấp chỉ ghi khi biết chắc. Dùng ở khối giá theo khu vực
// + mô tả Google trang phường.
// ⛔⛔ TRANG ĐANG LÊN GOOGLE — CẤM ĐỤNG (chủ dự án 27/10/2026: "khó khăn lắm nó mới lên, cái đã lên thì CẤM đụng vào").
// Trang top 10 hoặc có lượt bấm (Search Console + tra Google 27/10). Giữ ĐÚNG bản Google đã đọc: khối "Tham khảo giá" cũ, 3 câu hỏi đáp cũ,
// khối khu vực cũ — không thêm khối giá mới, hỏi đáp mới, liên kết mới. Thêm/bớt trang ở đây khi có số đo mới.
export const TRANG_DONG_BANG = new Set<string>([
  "/mua-ban/can-ho-chung-cu/da-nang/1-phong-ngu", "/mua-ban/can-ho-chung-cu/hue",
  "/mua-ban", "/mua-ban/da-nang", "/mua-ban/dat", "/mua-ban/bds-khac",
]);

// ⛔ TRANG ĐANG TOP — CHỈ ĐỂ ĐÁNH DẤU, KHÔNG ĐỔI CÁCH VẼ (chủ dự án 28/10/2026: "lấy trang đã lên top làm ví dụ, không đụng cái đã có top").
// Khác TRANG_DONG_BANG: tập đó bắt trang vẽ lại BẢN CŨ; tập này không làm gì với trang — chỉ là danh sách mọi phiên PHẢI tra trước khi sửa mã
// dùng chung (khuôn tiêu đề, categories.ts, soLieuTrang, nối trang…): sửa xong so HTML các trang này trước/sau, phải GIỐNG HỆT. Nguồn: hạng
// trong HE-THONG-TU-KHOA.xlsx (Cụm · Đo theo cách gõ). Cập nhật khi có số đo mới. CLAUDE.md mục 0D1 luật 6.
export const TRANG_TOP = new Set<string>([
  // "/cho-thue/can-ho-chung-cu/da-nang" BỎ 29/10/2026 (chủ dự án "Bỏ đóng băng"): "hạng 2" là ở cách gõ sai chính tả; gõ đúng y tiêu đề
  // trang thì đứng ~23 (tra 29/10) → vẽ theo khuôn chung như các trang khác. Đã bỏ cả khỏi TRANG_DONG_BANG.
  "/mua-ban/nha/da-nang",              // hạng 3 — chưa có trong TRANG_DONG_BANG
  "/mua-ban/da-nang",                  // hạng 5
]);

export const CAP_CU: Record<string, string> = {
  "Hải Châu": "quận", "Thanh Khê": "quận", "Sơn Trà": "quận", "Ngũ Hành Sơn": "quận", "Liên Chiểu": "quận", "Cẩm Lệ": "quận", "Hòa Vang": "huyện",
  "Phú Xuân": "quận", "Thuận Hóa": "quận", "Nha Trang": "thành phố", "Cam Ranh": "thành phố", "Quy Nhơn": "thành phố",
  "Đà Lạt": "thành phố", "Phan Thiết": "thành phố", "Hội An": "thành phố", "Tam Kỳ": "thành phố", "Đại Lộc": "huyện",
};
// Tên cũ lấy từ địa chỉ cũ khách ghi; khách không ghi → tra BẢNG SÁP NHẬP chính thức theo phường mới (29/10/2026, chủ dự án:
// pSEO tự hiện cả tên mới lẫn tên cũ để khách gõ cách nào cũng ra). Phường mới gộp từ nhiều quận cũ → lấy quận góp nhiều phường nhất.
export function tenCu(xs: Listing[], tinh: string, phuong = ""): string {
  const dem = new Map<string, number>();
  for (const l of xs) {
    const p = (l.locationCu ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    const q = p.length >= 3 ? p[p.length - 2] : "";
    if (q && q !== tinh) dem.set(q, (dem.get(q) ?? 0) + 1);
  }
  if (!dem.size && phuong) for (const c of choCuCua(tinh, phuong)) if (c.quan && c.quan !== tinh) dem.set(c.quan, (dem.get(c.quan) ?? 0) + 1);
  const q = [...dem.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  return q ? `${CAP_CU[q] ? `${CAP_CU[q]} ` : ""}${q} cũ` : "";
}

const mucCuaTin = (l: Listing): Muc => ((l.purpose ?? "ban") === "thue" ? "thue" : "ban");
const cungTen = (a: string, b: string) => normalizeVi(a) === normalizeVi(b);

export const HUONG = ["Đông", "Tây", "Nam", "Bắc", "Đông Bắc", "Đông Nam", "Tây Bắc", "Tây Nam"];

// boLoc = đúng mục pháp lý trong bộ lọc của web (legalOptions) để trang mở sẵn bộ lọc
export type PhapLy = { slug: string; nhan: string; boLoc: string; khop: (s: string) => boolean };
export const PHAP_LY: PhapLy[] = [
  { slug: "so-do-so-hong", nhan: "sổ đỏ, sổ hồng", boLoc: "Sổ đỏ / Sổ hồng", khop: (s) => /sổ\s*(đỏ|hồng)/i.test(s) },
  { slug: "hop-dong-mua-ban", nhan: "hợp đồng mua bán", boLoc: "Hợp đồng mua bán", khop: (s) => /hợp đồng mua bán/i.test(s) },
];

// Điều kiện trang → bộ lọc mở sẵn của ListingBrowser. MỌI trang pSEO hiện kết quả qua CÙNG bộ lọc của web (anh 26/11/2026: khách
// search Google vào trang chỉ có 1 tin chính xác 100% → tin đó đầu tiên, bên dưới hiện tiếp nhiều tin theo mức chính xác → tương đối →
// liên quan, mỗi mức VIP → còn hạn → hết hạn → ngày đăng — trang không mỏng). Đặc điểm / kiệt / đường không có ô lọc riêng → ô từ khoá
// (bộ lọc xếp tin đúng chữ lên đầu, như khách tự gõ câu đó trên web). Giá rẻ → đặc điểm "giá rẻ" của bộ lọc.
export function boLocCua(dk: DieuKien): Partial<Filters> {
  // TRƯỜNG CHỌN TRƯỚC (anh 03/12/2026: "kết quả hiển thị đúng theo trường chọn bộ lọc trước"): đặc điểm có trong trường "Lọc thêm"
  // (DAC_DIEM — gần biển = view biển, trung tâm…) đi qua trường đó, như khách bấm chọn; đặc điểm không có trường mới qua ô từ khoá.
  const nd = dk.dacDiem ? normalizeVi(dk.dacDiem.nhan) : "";
  const truong = nd ? TRUONG_DAC_DIEM.find(([n, ds]) => normalizeVi(n) === nd || ds.includes(nd))?.[0] : undefined;
  const tuKhoa = dk.dacDiem && !truong ? dk.dacDiem.nhan : dk.kiet ? "kiệt hẻm" : dk.duong ? dk.duong : "";
  const dd = [...(dk.giaRe ? ["giá rẻ"] : []), ...(truong ? [truong] : [])];
  return {
    ...(tuKhoa ? { keyword: tuKhoa } : {}),
    ...(dd.length ? { dacDiem: dd } : {}),
    // đặc điểm riêng của trang trong nhóm chung (gần biển / ven biển / trực diện biển đều qua trường "view biển"): tin ghi đúng chữ đó lên trước
    ...(truong && dk.dacDiem ? { dacDiemTrang: dk.dacDiem.nhan } : {}),
    locations: dk.thanhPho
      ? dk.thanhPho.phuong.map((ward) => ({ province: dk.tinh.name, ward }))
      : dk.phuong ? cumPhuong(dk.tinh.name, dk.phuong).map((ward) => ({ province: dk.tinh.name, ward })) : [{ province: dk.tinh.name }],
    ...(dk.cat ? { types: dk.cat.types } : {}),
    // trang dự án: trường "Dự án" chọn sẵn đúng dự án của URL (anh 04/12/2026: "mọi kết quả hiển thị bộ lọc theo đúng trường lọc")
    ...(dk.duAn ? { project: dk.duAn.ten } : {}),
    ...(dk.giaDuoi ? { priceMax: dk.giaDuoi.max / 1e9 } : {}),
    ...(dk.phongNgu ? { beds: dk.phongNgu } : {}),
    ...(dk.huong ? { direction: dk.huong } : {}),
    ...(dk.phapLy ? { legal: dk.phapLy.boLoc } : {}),
  };
}

export type GiaDuoi = { slug: string; nhan: string; max: number };
export const GIA_DUOI: Record<Muc, GiaDuoi[]> = {
  ban: [1, 2, 3, 5, 10].map((t) => ({ slug: `gia-duoi-${t}-ty`, nhan: `dưới ${t} tỷ`, max: t * 1e9 })),
  thue: [3, 5, 10, 20].map((t) => ({ slug: `gia-duoi-${t}-trieu`, nhan: `dưới ${t} triệu`, max: t * 1e6 })),
};

// Trục số phòng ngủ chỉ có nghĩa với căn hộ và nhà riêng
export const CO_PHONG_NGU = ["can-ho-chung-cu", "nha-rieng", "nha"];
// 1–4 phòng ngủ, khớp ĐÚNG số (cùng luật với bộ lọc phòng ngủ của web)
const phongNguSlug = (n: number) => `${n}-phong-ngu`;
const phongNguNhan = (n: number) => `${n} phòng ngủ`;

export const KIET_SLUG = "nha-kiet-hem";

// TRỤC "GIÁ RẺ" (anh 21/11/2026: câu longtail = Loại hình + Địa điểm + đặc điểm; "giá rẻ" = giá mỗi m² DƯỚI mức trung bình — luật 13/11):
//   /mua-ban|cho-thue/<loại>/<tỉnh>/gia-re · /mua-ban|cho-thue/<tỉnh>/gia-re ("Nhà đất <tỉnh> giá rẻ").
// Tin giá rẻ = giá/m² (giaMoiM2 — đúng mẫu số theo loại hình) THẤP HƠN trung bình cộng của tin cùng mục đích + cùng tỉnh + cùng loại hình
// (cần ≥ 3 tin có giá/m² trong nhóm). Tính lại mỗi lần danhDauGiaRe() nhận bộ tin (tatCaTrang, trang pSEO). Cổng index như mọi trục.
export const GIA_RE_SLUG = "gia-re";
let giaRe = new Set<string>();
let giaReDaTinh = false;
export function danhDauGiaRe(tin: Listing[]): void {
  giaReDaTinh = true;
  giaRe = tinGiaRe(tin); // MỘT luật với bộ lọc web (src/lib/giaRe.ts)
}
export const laGiaRe = (l: Listing) => giaRe.has(l.id);

// TRỤC ĐẶC ĐIỂM THEO CHỮ TRONG TIN (anh 21/11/2026: "đặc điểm sao chỉ có giá rẻ" — làm đủ đặc điểm Google gợi ý cho Loại hình + Địa điểm):
//   /<mục>/<loại>/<tỉnh>/<slug> · /<mục>/<tỉnh>/<slug>. Tin khớp = tiêu đề / mô tả người đăng ghi đúng ý đó (không suy đoán, không gán thêm).
//   "mới nhất" KHÔNG có trang riêng: trang lõi đã xếp mới nhất, mọi tin kể cả hết hạn (anh 21/11/2026). Cổng index + chống trùng như mọi trục; tiêu đề = H1 = lõi + nơi + đặc điểm (không thêm tháng).
// chiAdmin: trang chỉ mở cho Google khi anh thêm từ khoá ở Admin (⑨) — không tự mở theo cổng, không tranh chỗ trang cũ / trang top (10/12/2026)
export type DacDiem = { slug: string; nhan: string; muc?: Muc; khop: (l: Listing) => boolean; chiAdmin?: boolean };
const chuTin = (l: Listing) => `${l.title ?? ""} ${l.desc ?? ""}`.toLowerCase();
export const DAC_DIEM: DacDiem[] = [
  { slug: "giam-gia-manh", nhan: "giảm giá mạnh", muc: "ban", khop: (l) => /giảm giá|hạ giá|cắt lỗ|giảm sâu|giảm mạnh/.test(chuTin(l)) },
  { slug: "can-ban-gap", nhan: "cần bán gấp", muc: "ban", khop: (l) => /bán gấp|cần bán nhanh|kẹt tiền|cần tiền bán/.test(chuTin(l)) },
  { slug: "gan-bien", nhan: "gần biển", khop: (l) => { const c = chuTin(l); return /gần biển|sát biển|ven biển|view biển|hướng biển|mặt biển/.test(c) || cachBienGan(c); } }, // "cách biển" chỉ khi ≤ 1 km
  { slug: "view-bien", nhan: "view biển", khop: (l) => /view biển|hướng biển|nhìn biển|view trực diện biển/.test(chuTin(l)) },
  { slug: "nguyen-can", nhan: "nguyên căn", muc: "thue", khop: (l) => /nguyên căn/.test(chuTin(l)) },
  { slug: "mini", nhan: "mini", khop: (l) => /\bmini\b/.test(chuTin(l)) },
  { slug: "co-ho-boi", nhan: "có hồ bơi", khop: (l) => /hồ bơi|bể bơi/.test(chuTin(l)) },
  { slug: "full-noi-that", nhan: "full nội thất", khop: (l) => /full nội thất|đầy đủ nội thất|nội thất đầy đủ|full đồ/.test(chuTin(l)) },
  { slug: "chinh-chu", nhan: "chính chủ", khop: (l) => /chính chủ/.test(chuTin(l)) },
  { slug: "view-song-han", nhan: "view sông Hàn", khop: (l) => /sông hàn/.test(chuTin(l)) },
  // anh 21/11/2026: căn hộ / chung cư nhỏ gọi là "studio" (căn hộ mini, chung cư mini cùng nghĩa). Trang "mini" cũ giữ nguyên.
  { slug: "studio", nhan: "studio", khop: (l) => /căn hộ|chung cư/i.test(l.type ?? "") && /studio|căn hộ mini|chung cư mini/.test(chuTin(l)) },
  // anh 04/12/2026 (tệp Keyword Stats 8 tỉnh, 1 Title = 1 URL): "… giá tốt", "… ven biển" có Title riêng → trang riêng; tin khớp = người đăng ghi đúng chữ.
  { slug: "gia-tot", nhan: "giá tốt", khop: (l) => /giá tốt/.test(chuTin(l)) },
  { slug: "ven-bien", nhan: "ven biển", khop: (l) => /ven biển|sát biển/.test(chuTin(l)) },
  // anh 10/12/2026 — nhóm biển: "khu vực gần biển, trực diện biển, view biển", mỗi đặc điểm một trang, kết quả đúng chữ đặc điểm lên trước
  { slug: "truc-dien-bien", nhan: "trực diện biển", khop: (l) => /trực diện biển/.test(chuTin(l)), chiAdmin: true },
  // anh 17/12/2026 — trang "… trung tâm" anh tự tạo ở Admin ("trung tâm thương mại" là toà nhà, không tính)
  { slug: "trung-tam", nhan: "trung tâm", khop: (l) => /trung tâm(?! thương mại)/.test(chuTin(l)), chiAdmin: true },
];
const dacDiemCua = (muc: Muc, slug: string) => DAC_DIEM.find((d) => d.slug === slug && (!d.muc || d.muc === muc));
// CÂU VỀ GIÁ GOM MỘT CHỖ (anh 26/11/2026: "giá rẻ / giảm giá mạnh … cho vào 1 chỗ"): giảm giá mạnh, cần bán gấp không mở trang riêng —
// chuyển 301 về trang giá rẻ cùng mục đích + loại hình + nơi (tin xếp giá thấp → cao).
export const GOM_VE_GIA_RE = new Set(["giam-gia-manh", "can-ban-gap"]);
/** Trang giảm giá mạnh / cần bán gấp → đường trang giá rẻ tương ứng (chuyển 301); trang khác → null */
export function trangGomVe(dk: DieuKien): string | null {
  if (!dk.dacDiem || !GOM_VE_GIA_RE.has(dk.dacDiem.slug)) return null;
  return duongDan({ ...dk, dacDiem: undefined, giaRe: true });
}

// TRỤC THÀNH PHỐ (#5 kế hoạch SEO, 17/10/2026): người tìm gõ tên THÀNH PHỐ LỚN ("bán nhà Nha Trang"
// 185 cụm, "đất Đà Lạt" 167, "căn hộ Quy Nhơn" 147), tên này gần như không đổi dù địa giới đổi
// (chủ dự án 17/10/2026: "lấy tên thành phố lớn làm từ khoá chính, bấm vào thì ra theo đơn vị hành
// chính mới/cũ"). Thành phố = thành phố thuộc tỉnh CŨ; tin khớp = mọi phường MỚI đã nhận đất của
// thành phố đó, theo BẢNG SÁP NHẬP CHÍNH THỨC (phuongMoiCuaQuan) — không dò theo tên, không đoán.
// Thêm thành phố: thêm một dòng { name, tinhCu }. Tên thành phố trùng tên tỉnh (Quảng Ngãi, Kon Tum…)
// không thêm — trang tỉnh đã mang đúng tên đó.
export type ThanhPho = { slug: string; name: string; tinh: string; tinhCu: string; phuong: string[] };
// Trình duyệt: dựng khi địa danh nạp xong (cùng một mảng, nơi dùng thấy ngay) — dựng lúc nạp mã thì phuongMoiCuaQuan
// chưa có dữ liệu, bảng rỗng mãi (20/10/2026). Máy chủ: dựng ngay như cũ.
export const THANH_PHO: ThanhPho[] = [];
const NGUON_THANH_PHO = [
  { name: "Nha Trang", tinhCu: "Khánh Hòa" },
  { name: "Cam Ranh", tinhCu: "Khánh Hòa" },
  { name: "Phan Rang - Tháp Chàm", tinhCu: "Ninh Thuận" },
  { name: "Đà Lạt", tinhCu: "Lâm Đồng" },
  { name: "Bảo Lộc", tinhCu: "Lâm Đồng" },
  { name: "Phan Thiết", tinhCu: "Bình Thuận" },
  { name: "Gia Nghĩa", tinhCu: "Đắk Nông" },
  { name: "Quy Nhơn", tinhCu: "Bình Định" },
  { name: "Pleiku", tinhCu: "Gia Lai" },
  { name: "Buôn Ma Thuột", tinhCu: "Đắk Lắk" },
  { name: "Tuy Hòa", tinhCu: "Phú Yên" },
  { name: "Hội An", tinhCu: "Quảng Nam" }, // gồm cả xã Tân Hiệp (Cù Lao Chàm) — chủ dự án 21/10/2026: đúng, giữ theo bảng sáp nhập
  { name: "Tam Kỳ", tinhCu: "Quảng Nam" },
  { name: "Đông Hà", tinhCu: "Quảng Trị" },
  { name: "Đồng Hới", tinhCu: "Quảng Bình" },
  { name: "Vinh", tinhCu: "Nghệ An" },
  { name: "Vũng Tàu", tinhCu: "Bà Rịa - Vũng Tàu" },
  { name: "Thủ Dầu Một", tinhCu: "Bình Dương" },
  { name: "Dĩ An", tinhCu: "Bình Dương" },
  { name: "Thuận An", tinhCu: "Bình Dương" },
  { name: "Biên Hòa", tinhCu: "Đồng Nai" },
  { name: "Thủ Đức", tinhCu: "Hồ Chí Minh" },
  { name: "Hạ Long", tinhCu: "Quảng Ninh" },
  { name: "Phú Quốc", tinhCu: "Kiên Giang" },
];
function dungThanhPho() {
  if (THANH_PHO.length || !daCoDiaDanh()) return;
  THANH_PHO.push(...NGUON_THANH_PHO
    .map(({ name, tinhCu }) => ({ name, slug: slugKhuVuc(name), tinh: newProvinceOf(tinhCu), tinhCu, phuong: phuongMoiCuaQuan(tinhCu, name) }))
    .filter((t) => t.phuong.length > 0));
}
dungThanhPho();
khiCoDiaDanh(dungThanhPho);
const thanhPhoCuaPhuong = (tinh: string, phuong: string) =>
  THANH_PHO.find((t) => cungTen(t.tinh, tinh) && t.phuong.some((p) => cungTen(p, phuong)));
const timThanhPho = (tinh: KhuVuc, slug: string) => THANH_PHO.find((t) => t.slug === slug && cungTen(t.tinh, tinh.name));

export type DieuKien = {
  muc: Muc;
  tinh: KhuVuc;
  cat?: Category;
  phuong?: string;
  duong?: string;
  huong?: string;
  phapLy?: PhapLy;
  kiet?: boolean;
  phongNgu?: number;
  giaDuoi?: GiaDuoi;
  thanhPho?: ThanhPho;
  giaRe?: boolean;
  dacDiem?: DacDiem;
  // TRỤC DỰ ÁN (anh 03/12/2026: "đất nền <dự án> là ra tin của dự án đó; dự án không có tin thì ra tin tương tự của trang cha — trang
  // mua bán đất nền"; "dự án nào có tin thì tự động nhảy lên"): /<mục>/<loại>/<tỉnh>/<slug dự án>. Trang chỉ có khi dự án có tin.
  duAn?: { slug: string; ten: string; theoTen?: boolean };
};

// Danh mục menu + nhóm "Nhà" chỉ dùng cho trang pSEO
const danhMuc = (muc: Muc) => [...(muc === "thue" ? rentCategories : saleCategories), ...nhomPseo(muc)];
// CHỮ LÕI THEO BẢNG TỪ KHOÁ (anh 09/11/2026): sheet "Từ khoá lõi" của HE-THONG-TU-KHOA.xlsx, cột "Lên web" = x → scripts/nap-tu-khoa.ts
// → src/data/tu-khoa-loi.json. Áp cho trang lõi <loại>/<tỉnh> và mọi trang con của nó; trang đang top / giữ bản cũ (giuSoCu) không đổi.
// Chữ lõi giữ ở tuKhoaLoiStore.ts (bản mặc định trong mã, Admin tải tệp thì thay bằng bản Admin).
const tuKhoa = (c: Category, dk?: DieuKien) => {
  if (dk) {
    const goc = duongDan({ muc: dk.muc, tinh: dk.tinh, cat: c }), day = duongDan(dk);
    const loi = day === goc ? loiCuaTrang(goc) : loiChoCon(goc);
    if (loi && !giuSoCu(day)) return loi;
  }
  return c.tuKhoa ?? c.h1;
};
const goc = (muc: Muc) => (muc === "thue" ? "/cho-thue" : "/mua-ban");
// Chữ lõi tầng tỉnh ("Bán nhà đất" / "Cho thuê nhà đất" hoặc chữ anh đặt trong bảng cho /mua-ban/<tỉnh>) — trang tỉnh đang top giữ chữ cũ
// Trang con (phường, thành phố…) lấy chữ lõi của bảng dù trang tỉnh cha đang giữ chữ cũ vì đang top (12/11/2026: trước đây con dính
// "Bán nhà đất Phường Sơn Trà…" theo cha) — chỉ CHÍNH trang đang top / giữ bản cũ mới vẽ chữ cũ.
const nhaDat = (muc: Muc, tinh: KhuVuc, trang = `${goc(muc)}/${tinh.slug}`) => { const p = `${goc(muc)}/${tinh.slug}`; return (!giuSoCu(trang) && (trang === p ? loiCuaTrang(p) : loiChoCon(p))) || (muc === "thue" ? "Cho thuê nhà đất" : "Bán nhà đất"); };

export function khop(l: Listing, dk: DieuKien): boolean {
  if (mucCuaTin(l) !== dk.muc) return false;
  if (!cungTen(tinhCuaTin(l), dk.tinh.name)) return false;
  if (dk.cat && !dk.cat.types.includes(l.type)) return false;
  if (dk.phuong && !cumPhuong(dk.tinh.name, dk.phuong).some((p) => cungTen(p, phuongCuaTin(l)))) return false;
  if (dk.thanhPho && !dk.thanhPho.phuong.some((p) => cungTen(p, phuongCuaTin(l)))) return false;
  if (dk.duong && !(l.duong && cungTen(l.duong, dk.duong))) return false;
  if (dk.huong && !(l.huong && cungTen(l.huong, dk.huong))) return false;
  if (dk.phapLy && !(l.phapLy && dk.phapLy.khop(l.phapLy))) return false;
  if (dk.kiet && l.viTri !== "kiet") return false;
  if (dk.phongNgu && l.beds !== dk.phongNgu) return false;
  if (dk.giaDuoi && !(l.priceVnd != null && l.priceVnd > 0 && l.priceVnd <= dk.giaDuoi.max)) return false;
  if (dk.giaRe && !laGiaRe(l)) return false;
  if (dk.dacDiem && !dk.dacDiem.khop(l)) return false;
  if (dk.duAn && !tinThuocDuAn(l, dk.duAn)
    && !(dk.duAn.theoTen && [l.projectName, l.title, l.diaChiTim ?? l.location].some((c) => !!c && doanTheoSlug(c, dk.duAn!.slug) !== null))) return false;
  return true;
}

// BẤT ĐỘNG SẢN TƯƠNG TỰ dưới trang pSEO ít tin (anh 18/11/2026: "trang 2 tin thì vẫn hiển thị bất động sản tương tự phía dưới").
// Cùng mục đích, không lặp tin đã khớp; ưu tiên cùng tỉnh (+4) → cùng loại hình (+3) → cùng phường (+2), mức giá gần (+1).
// Phải cùng tỉnh hoặc cùng loại hình mới lấy. Không vào ItemList / số tin của trang (cổng index không đổi).
export function tinTuongTuTrang(ds: Listing[], dk: DieuKien, daCo: Listing[], n = 24): Listing[] {
  const bo = new Set(daCo.map((l) => l.id));
  const diem = (l: Listing) =>
    (cungTen(tinhCuaTin(l), dk.tinh.name) ? 4 : 0) +
    (dk.cat?.types.includes(l.type) ? 3 : 0) +
    (dk.phuong && cungTen(phuongCuaTin(l), dk.phuong) ? 2 : 0) +
    (dk.giaDuoi && l.priceVnd != null && l.priceVnd > 0 && l.priceVnd <= dk.giaDuoi.max * 1.5 ? 1 : 0);
  return ds
    .filter((l) => !l.banSao && mucCuaTin(l) === dk.muc && !bo.has(l.id))
    .map((l, i) => ({ l, s: diem(l), i }))
    .filter((x) => x.s >= 3)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, n)
    .map((x) => x.l);
}

export function duongDan(dk: DieuKien): string {
  if (dk.duong) return `/ban-nha-duong-${slugKhuVuc(dk.duong)}-${dk.tinh.slug}`;
  if (dk.huong) return `/phong-thuy/huong-${slugKhuVuc(dk.huong)}/${dk.cat ? `${dk.cat.slug}/` : ""}${dk.tinh.slug}`;
  const g = goc(dk.muc);
  // ĐƯỜNG DẪN = <mục>/[<loại hình>/]<tỉnh>[/<nơi>][/<trục>] (anh 12/12/2026: "gom nhóm từ khoá theo loại hình cha con — tạo mới được"):
  // nơi = thành phố · phường/xã · dự án; trục = mức giá · giá rẻ · đặc điểm · pháp lý · phòng ngủ · nhà kiệt, hẻm — mọi loại hình, cả Nhà đất.
  // Một đuôi giữ y đường dẫn cũ; hai đuôi (nơi + trục) mở thêm "căn hộ Nha Trang giá rẻ", "nhà đất Hòa Xuân giá rẻ".
  const truc = dk.giaDuoi?.slug ?? dk.phapLy?.slug ?? (dk.phongNgu ? phongNguSlug(dk.phongNgu) : dk.giaRe ? GIA_RE_SLUG : dk.kiet ? KIET_SLUG : dk.dacDiem?.slug ?? "");
  if (dk.cat) {
    const noi = dk.thanhPho?.slug ?? dk.duAn?.slug ?? (dk.phuong ? slugKhuVuc(dk.phuong) : "");
    return [`${g}/${dk.cat.slug}/${dk.tinh.slug}`, noi, truc].filter(Boolean).join("/");
  }
  const noi = dk.thanhPho?.slug ?? dk.duAn?.slug ?? (dk.phuong ? slugKhuVuc(dk.phuong) : "");
  return [`${g}/${dk.tinh.slug}`, noi, truc].filter(Boolean).join("/");
}

// Tiêu đề (không kèm tháng) — dùng làm H1 + <title> (nối thêm thangHienTai()).
export function tieuDe(dk: DieuKien): string {
  // TRANG THÀNH PHỐ THUỘC TỈNH (anh 12/11/2026: "khách gõ nhà đất nha trang tháng 11, không gõ khánh hòa"): tiêu đề = lõi + TÊN THÀNH
  // PHỐ + đặc điểm, không chen tên tỉnh vào giữa câu; tỉnh nằm ở mô tả (moTa) + breadcrumb để Google vẫn hiểu Nha Trang thuộc Khánh Hòa.
  // Trang đang top / giữ bản cũ (giuSoCu) vẫn vẽ như cũ. Phường giữ kèm tỉnh (tên phường trùng nhiều tỉnh).
  const noi = dk.duAn ? dk.duAn.ten : dk.thanhPho ? (giuSoCu(duongDan(dk)) ? `${dk.thanhPho.name}, ${dk.tinh.name}` : dk.thanhPho.name) : dk.phuong ? `${dk.phuong}, ${dk.tinh.name}` : dk.tinh.name;
  if (dk.duong) return `Bán nhà đất đường ${dk.duong}, ${dk.tinh.name}`;
  if (dk.huong) return dk.cat ? `${tuKhoa(dk.cat, dk)} hướng ${dk.huong} ${noi}` : `Bán nhà đất hướng ${dk.huong} ${noi}`;
  if (dk.cat && dk.duAn) return [tuKhoa(dk.cat, dk), dk.kiet ? "kiệt, hẻm" : "", dk.phongNgu ? phongNguNhan(dk.phongNgu) : "", dk.duAn.ten, dk.giaDuoi?.nhan ?? "", dk.giaRe ? "giá rẻ" : "", dk.dacDiem?.nhan ?? "", dk.phapLy ? `có ${dk.phapLy.nhan}` : ""].filter(Boolean).join(" ");
  if (dk.cat) {
    return [
      tuKhoa(dk.cat, dk),
      dk.kiet ? "kiệt, hẻm" : "",
      dk.phongNgu ? phongNguNhan(dk.phongNgu) : "",
      noi,
      dk.giaDuoi ? dk.giaDuoi.nhan : "",
      dk.giaRe ? "giá rẻ" : "",
      dk.dacDiem ? dk.dacDiem.nhan : "",
      dk.phapLy ? `có ${dk.phapLy.nhan}` : "",
    ].filter(Boolean).join(" ");
  }
  if (dk.kiet) return `Bán nhà kiệt, hẻm ${noi}`;
  return `${nhaDat(dk.muc, dk.tinh, duongDan(dk))}${dk.phongNgu ? ` ${phongNguNhan(dk.phongNgu)}` : ""} ${noi}${dk.giaDuoi ? ` ${dk.giaDuoi.nhan}` : ""}${dk.giaRe ? " giá rẻ" : ""}${dk.dacDiem ? ` ${dk.dacDiem.nhan}` : ""}${dk.phapLy ? ` có ${dk.phapLy.nhan}` : ""}`;
}

// Mô tả cho Google — câu chủ dự án duyệt 24/10/2026 (mỗi trang một đoạn riêng từ chính các tin của trang, Google/AI
// trích được; không in số tin — chốt 11/09; dưới ~155 ký tự để Google hiện trọn):
//   "Mua bán căn hộ chung cư Đà Nẵng giá từ 865 triệu đến 20 tỷ, diện tích từ 33 đến 117 m², từ 1 đến 3 phòng ngủ,
//    sổ hồng chính chủ. Tin xác thực." — tiếng Việt chuẩn, không viết tắt "PN"; tên trang đã có số phòng ngủ thì không lặp.
// Không ghi tháng, không ghi nội thất; pháp lý một loại nhiều tin nhất (chỉ tin bán). Thiếu phần nào bỏ phần đó.
// Dùng chung cho trang pSEO, trang tỉnh, trang loại hình (/mua-ban/<slug>, /cho-thue/<slug>). `dau` = tiêu đề trang
// (có hay không có tháng đều được). Không có giá lẫn diện tích → null, nơi gọi giữ mô tả cũ.
export function moTaSoLieu(dau: string, tin: Listing[], muc: Muc, phoBien = false): string | null {
  const so = soLieuTrang(tin, muc, phoBien).split(" · ").filter((p) => p && !p.startsWith("Cập nhật"))
    .map((p) => p.startsWith("Giá") ? p.replace(/^Giá( thuê)?: /, "giá ").replace(/^giá (.+) – (.+)$/, "giá từ $1 đến $2")
      : p.replace(/^Diện tích: /, "diện tích ").replace(/^diện tích (.+) – (.+)$/, "diện tích từ $1 đến $2"));
  if (!so.length) return null;
  const pn = [...new Set(tin.map((l) => l.beds ?? 0).filter((n) => n > 0))].sort((a, b) => a - b);
  if (pn.length && !dau.includes("phòng ngủ")) so.push(pn.length === 1 ? `${pn[0]} phòng ngủ` : `từ ${pn[0]} đến ${pn[pn.length - 1]} phòng ngủ`);
  if (muc === "ban") {
    const dem = new Map<string, number>();
    for (const l of tin) if (l.phapLy?.trim() && !l.phapLy.includes("/")) dem.set(l.phapLy.trim(), (dem.get(l.phapLy.trim()) ?? 0) + 1); // bỏ nhãn chung "Sổ đỏ / sổ hồng"
    const pl = [...dem.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (pl) so.push(pl.toLowerCase());
  }
  const ten = dau.replace(/\s*tháng \d{1,2}\/\d{4}$/, "");
  const cau = () => `${muc === "ban" ? ten.replace(/^Bán /, "Mua bán ") : ten} ${so.join(", ")}. Tin xác thực.`;
  // > 160 ký tự Google cắt giữa câu (đo 09/11/2026: 2 trang 161, 163) → bỏ dần phần cuối (pháp lý, số phòng ngủ), giữ giá + diện tích
  while ([...cau()].length > 160 && so.length > 1) so.pop();
  return cau();
}
/** Mô tả trang tỉnh kèm tỉnh cũ đã gộp ("Nhà đất Khánh Hòa (Ninh Thuận cũ) giá …") khi câu ≤ 160 ký tự; không được thì câu thường. */
export function moTaTinh(dau: string, tin: Listing[], muc: Muc, tinh: string, phoBien = false): string | null {
  const cu = oldNamesOf(tinh).filter((t) => t !== tinh);
  const coCu = phoBien && cu.length ? moTaSoLieu(`${dau.replace(/\s*tháng \d{1,2}\/\d{4}$/, "")} (${cu.join(", ")} cũ)`, tin, muc, phoBien) : null;
  return coCu && [...coCu].length <= 160 ? coCu : moTaSoLieu(dau, tin, muc, phoBien);
}
export function moTa(dk: DieuKien, tin: Listing[] = []): string {
  // Trang phường: kèm tên quận cũ ngay sau tên phường ("Phường Hải Châu (quận Hải Châu cũ), Đà Nẵng") — 27/10/2026
  const cu = dk.phuong ? tenCu(tin, dk.tinh.name, dk.phuong) : "";
  const pb = !giuSoCu(duongDan(dk));
  // chỉ kèm khi cả câu còn ≤ 160 ký tự (Google hiện trọn) — dài hơn thì giữ câu gốc
  const coCu = cu && dk.phuong ? moTaSoLieu(tieuDe(dk).replace(dk.phuong, `${dk.phuong} (${cu})`), tin, dk.muc, pb) : null;
  if (coCu && [...coCu].length <= 160) return coCu;
  // Trang thành phố: tiêu đề không có tỉnh → mô tả nói rõ thuộc tỉnh nào
  const dau = dk.thanhPho && !tieuDe(dk).includes(dk.tinh.name) ? `${tieuDe(dk)}, ${dk.tinh.name}` : tieuDe(dk);
  // TÊN TỈNH CŨ (anh 12/11/2026: "địa điểm mới và cũ — Google đọc được hết"): trang tỉnh / thành phố kèm tỉnh cũ đã gộp vào
  // ("Nhà đất Khánh Hòa (Ninh Thuận cũ)", "Nhà đất Quy Nhơn, Gia Lai (Bình Định cũ)") — cùng cách trang phường kèm quận cũ;
  // chỉ khi cả câu ≤ 160 ký tự; trang đang top (giuSoCu) giữ nguyên.
  if (pb && !dk.phuong) {
    const cuTinh = dk.thanhPho ? (dk.thanhPho.tinhCu !== dk.tinh.name ? [dk.thanhPho.tinhCu] : []) : oldNamesOf(dk.tinh.name).filter((t) => t !== dk.tinh.name);
    const coTinhCu = cuTinh.length ? moTaSoLieu(`${dau} (${cuTinh.join(", ")} cũ)`, tin, dk.muc, pb) : null;
    if (coTinhCu && [...coTinhCu].length <= 160) return coTinhCu;
  }
  return moTaSoLieu(dau, tin, dk.muc, pb)
    ?? `${dau} — tin mới ${thangHienTai()}: giá, diện tích, vị trí, ảnh thật, liên hệ trực tiếp ${dk.muc === "thue" ? "người cho thuê" : "người bán"}.`;
}

export type Crumb = { name: string; href: string };
export function duongDanPhanCap(dk: DieuKien): Crumb[] {
  const g = goc(dk.muc);
  const cu = giuSoCu(duongDan(dk));
  // MỘT THỰC THỂ (anh 26/11/2026: trang phường / con để Google hiểu, đưa lên câu LÕI của tỉnh / thành phố): tầng mục = đúng tên menu
  // "Mua bán" / "Cho thuê"; tầng tỉnh, loại hình = CHỮ LÕI không chữ "Bán" ("Nhà đất Đà Nẵng", "Căn hộ chung cư Đà Nẵng") — cùng chữ
  // liên kết nội bộ đang trỏ về trang lõi. Trang đang top / giữ bản cũ (giuSoCu) giữ tên cũ.
  const loi = (s: string) => (dk.muc === "ban" ? viHoa(s.replace(/^Bán\s+/, "")) : s);
  const c: Crumb[] = [
    { name: cu ? (dk.muc === "thue" ? "Nhà đất cho thuê" : "Nhà đất bán") : dk.muc === "thue" ? "Cho thuê" : "Mua bán", href: g },
    { name: cu ? dk.tinh.name : loi(tieuDe({ muc: dk.muc, tinh: dk.tinh })), href: `${g}/${dk.tinh.slug}` },
  ];
  if (dk.cat) c.push({ name: cu ? dk.cat.label : loi(tieuDe({ muc: dk.muc, tinh: dk.tinh, cat: dk.cat })), href: duongDan({ muc: dk.muc, tinh: dk.tinh, cat: dk.cat }) });
  // Thành phố + đặc điểm / mức giá: Tỉnh → Thành phố → đặc điểm (21/11/2026)
  const dacDiemNhan = dk.giaRe ? "Giá rẻ" : dk.dacDiem ? viHoa(dk.dacDiem.nhan) : "";
  if (dk.thanhPho && !dk.cat && (dk.giaDuoi || dk.giaRe || dk.dacDiem)) {
    c.push({ name: tieuDe({ muc: dk.muc, tinh: dk.tinh, thanhPho: dk.thanhPho }), href: duongDan({ muc: dk.muc, tinh: dk.tinh, thanhPho: dk.thanhPho }) });
    c.push({ name: dk.giaDuoi ? viHoa(dk.giaDuoi.nhan) : dacDiemNhan, href: duongDan(dk) });
    return c;
  }
  // nơi + trục (12/12/2026): tầng nơi (thành phố / phường / dự án) rồi tầng trục
  const trucNhan = dk.giaDuoi ? viHoa(dk.giaDuoi.nhan) : dk.phapLy ? viHoa(dk.phapLy.nhan) : dk.phongNgu ? viHoa(phongNguNhan(dk.phongNgu)) : dk.kiet ? "Nhà kiệt, hẻm" : dacDiemNhan;
  const noiNhan = dk.duAn?.ten ?? dk.thanhPho?.name ?? dk.phuong;
  if (noiNhan && trucNhan) {
    const noiDk: DieuKien = { muc: dk.muc, tinh: dk.tinh, cat: dk.cat, thanhPho: dk.thanhPho, phuong: dk.phuong, duAn: dk.duAn };
    c.push({ name: noiNhan, href: duongDan(noiDk) }, { name: trucNhan, href: duongDan(dk) });
    return c;
  }
  const cuoi = dk.duAn?.ten ?? dk.thanhPho?.name ?? dk.phuong ?? (dk.duong ? `Đường ${dk.duong}` : dk.huong ? `Hướng ${dk.huong}` : dk.giaDuoi ? viHoa(dk.giaDuoi.nhan)
    : dk.phapLy ? viHoa(dk.phapLy.nhan) : dk.phongNgu ? viHoa(phongNguNhan(dk.phongNgu)) : dk.kiet ? "Nhà kiệt, hẻm" : dacDiemNhan);
  if (cuoi) c.push({ name: cuoi, href: duongDan(dk) });
  return c;
}
const viHoa = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Trang CHA — để chặn trang con trùng hệt trang cha
export function cha(dk: DieuKien): DieuKien | null {
  const { muc, tinh, cat } = dk;
  if (dk.duong) return { muc, tinh };
  if (dk.huong) return cat ? { muc, tinh, cat } : { muc, tinh };
  const coTruc = !!(dk.giaDuoi || dk.phapLy || dk.phongNgu || dk.giaRe || dk.dacDiem || dk.kiet);
  if (coTruc && (dk.duAn || dk.phuong || (cat && dk.thanhPho))) return { muc, tinh, cat, duAn: dk.duAn, phuong: dk.phuong, thanhPho: dk.thanhPho }; // nơi + trục → trang nơi
  if (cat && (dk.duAn || dk.phuong || dk.thanhPho || coTruc)) return { muc, tinh, cat };
  if (!cat && dk.thanhPho && (dk.giaDuoi || dk.giaRe || dk.dacDiem)) return { muc, tinh, thanhPho: dk.thanhPho };
  if (dk.phuong || dk.thanhPho || dk.duAn || coTruc || cat) return { muc, tinh };
  return null;
}

// ── GIẢI MÃ ĐƯỜNG DẪN → ĐIỀU KIỆN ───────────────────────────────────────────
// Dự án của tin: slug = mã dự án tin ghi (hoặc tên dự án viết không dấu). Chỉ nhận khi có tin đúng mục, tỉnh, loại.
const slugDuAnCuaTin = (l: Listing) => (l.projectSlug ? slugKhuVuc(l.projectSlug) : l.projectName ? slugKhuVuc(l.projectName) : "");
function timDuAn(tin: Listing[], muc: Muc, tinh: KhuVuc, cat: Category, slug: string): { slug: string; ten: string } | null {
  const l = tin.find((x) => slugDuAnCuaTin(x) === slug && mucCuaTin(x) === muc && cungTen(tinhCuaTin(x), tinh.name) && cat.types.includes(x.type));
  return l ? { slug, ten: l.projectName || slug } : null;
}
// Dự án của trang Nhà đất (không loại hình): có tin đúng mục, tỉnh — mọi loại hình
function timDuAnMoiLoai(tin: Listing[], muc: Muc, tinh: KhuVuc, slug: string): { slug: string; ten: string } | null {
  const l = tin.find((x) => slugDuAnCuaTin(x) === slug && mucCuaTin(x) === muc && cungTen(tinhCuaTin(x), tinh.name));
  return l ? { slug, ten: l.projectName || slug } : null;
}
// DỰ ÁN THEO TÊN (anh 12/12/2026: "có tên, có tin là tạo được trang và URL" — "mua bán căn hộ FPT Plaza"): slug là NGUYÊN ĐOẠN tên có
// trong tin cùng tỉnh — trường Dự án ("FPT Plaza 2", "FPT Plaza 3" → fpt-plaza), tiêu đề hoặc địa chỉ (như ô Dự án của bộ lọc web).
// Tên trên trang = đúng đoạn chữ tin ghi (giữ dấu, hoa thường). Chỉ xét khi mã dự án / hồ sơ không khớp đúng.
export function doanTheoSlug(chu: string, s: string): string | null {
  const w = chu.split(/\s+/).filter(Boolean), n = s.split("-").length, gon = s.replace(/-/g, "");
  for (let i = 0; i < w.length; i++) for (let j = i + 1; j <= Math.min(w.length, i + n + 2); j++) {
    const doan = w.slice(i, j).join(" ").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
    if (doan && (slugKhuVuc(doan) === s || slugKhuVuc(doan).replace(/-/g, "") === gon)) return doan; // "fpt-plaza3" = "FPT Plaza 3"
  }
  return null;
}
function timDuAnTheoTen(tin: Listing[], tinh: KhuVuc, slug: string, chuCua: (l: Listing) => (string | undefined)[]): { slug: string; ten: string; theoTen: true } | null {
  if (slug.replace(/-/g, "").length < 4) return null;
  for (const x of tin) {
    if (!cungTen(tinhCuaTin(x), tinh.name)) continue;
    for (const chu of chuCua(x)) {
      const ten = chu ? doanTheoSlug(chu, slug) : null;
      if (ten) return { slug, ten, theoTen: true };
    }
  }
  return null;
}
// ĐẶC ĐIỂM ANH TỰ ĐẶT (anh 17/12/2026: "các đặc điểm khác thuộc loại hình cũng làm theo chuẩn này"): đoạn URL không phải nơi / dự án mà là CHỮ THƯỜNG
// trong Title, longtail anh ghi hoặc tiêu đề, mô tả tin ("lô góc", "nhà cấp 4") → trang đặc điểm, tin dò theo tiêu đề + mô tả. Tên riêng viết hoa
// ("Golden Hills") là dự án.
const laChuThuong = (chu: string) => { const w = chu.split(" "); return !/\p{Lu}/u.test(w.length > 1 ? w.slice(1).join(" ") : chu); };
function dacDiemTuDat(tin: Listing[], tinh: KhuVuc, slug: string, duong: string): Partial<DieuKien> | null {
  if (slug.length < 3) return null;
  const anhGhi = tuKhoaCuaTrang(duong);
  const chu = [anhGhi?.title ?? "", ...(anhGhi?.ds ?? []), ...tin.filter((l) => cungTen(tinhCuaTin(l), tinh.name)).map((l) => `${l.title} ${l.desc ?? ""}`)];
  for (const c of chu) {
    const nhan = coSlug(c, slug) ? doanTheoSlug(c, slug) : null;
    if (nhan && laChuThuong(nhan)) return { dacDiem: { slug, nhan: nhan.toLocaleLowerCase("vi"), khop: (l) => coSlug(chuTin(l), slug), chiAdmin: true } };
  }
  return null;
}
// URL anh đã có trong bảng Admin → Từ khoá lõi (đã Duyệt): đoạn nơi chưa có trong tin vẫn MỞ (anh 10/12/2026: "tao mở trang nào là PHẢI được"),
// tên lấy theo Title / câu từ khoá anh ghi cho URL đó.
function duAnTheoBang(duong: string, slug: string): { slug: string; ten: string; theoTen: true } | null {
  const t = tuKhoaCuaTrang(duong);
  if (!t) return null;
  const ten = [t.title, ...t.ds].map((c) => (c ? doanTheoSlug(c, slug) : null)).find(Boolean)
    ?? slug.split("-").map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join(" ");
  return { slug, ten, theoTen: true };
}
// `tin` = tin còn hạn + hết hạn: tên phường/đường lấy từ chính dữ liệu, không có thì null (→ 404).
function timPhuong(tin: Listing[], tinh: KhuVuc, slug: string): string | null {
  for (const l of tin) {
    if (!cungTen(tinhCuaTin(l), tinh.name)) continue;
    const p = phuongCuaTin(l);
    if (p && slugKhuVuc(p) === slug) return p;
  }
  return null;
}

// phuongMoi: tên phường / xã theo danh mục hành chính mới (trangCha.ts) — trang phường chưa có tin vẫn mở (anh 10/12/2026)
// duAnMoi: dự án theo hồ sơ Admin — trang dự án chưa có tin vẫn mở
// TRỤC sau tỉnh / sau nơi: mức giá · giá rẻ · đặc điểm · pháp lý · phòng ngủ · nhà kiệt, hẻm — đi với MỌI loại hình, kể cả Nhà đất
// (anh 12/12/2026: "tôi tự thêm bớt, gom nhóm, tạo mới, xoá mọi thứ — cấm chặn dưới mọi hình thức"); tin trên trang lọc đúng như bộ lọc.
function trucCua(muc: Muc, s: string): Partial<DieuKien> | null {
  const gia = GIA_DUOI[muc].find((g) => g.slug === s);
  if (gia) return { giaDuoi: gia };
  if (s === GIA_RE_SLUG) return { giaRe: true };
  const dd = dacDiemCua(muc, s);
  if (dd) return { dacDiem: dd };
  const pl = muc === "ban" ? PHAP_LY.find((p) => p.slug === s) : undefined;
  if (pl) return { phapLy: pl };
  for (const n of [1, 2, 3, 4]) if (phongNguSlug(n) === s) return { phongNgu: n };
  return muc === "ban" && s === KIET_SLUG ? { kiet: true } : null;
}
export function giaiMaDanhSach(muc: Muc, loai: string, rest: string[], tin: Listing[], phuongMoi?: (tinh: KhuVuc, slug: string) => string | undefined,
  duAnMoi?: (slug: string) => { slug: string; ten: string } | undefined): DieuKien | null {
  const cat = findCategory(danhMuc(muc), loai);
  const duongNay = `${goc(muc)}/${[loai, ...rest].join("/")}`;
  // thành phố → phường/xã (tin hoặc danh mục mới) → dự án (tin, hồ sơ Admin, trường Dự án) → đặc điểm anh tự đặt → tên riêng trong tiêu đề → URL có trong bảng Admin
  const noiCua = (tinh: KhuVuc, s: string, c?: Category): Partial<DieuKien> | null => {
    const tp = timThanhPho(tinh, s);
    if (tp) return { thanhPho: tp };
    const ph = timPhuong(tin, tinh, s) ?? phuongMoi?.(tinh, s);
    if (ph) return { phuong: ph };
    const da = (c ? timDuAn(tin, muc, tinh, c, s) : timDuAnMoiLoai(tin, muc, tinh, s)) ?? duAnMoi?.(s) ?? timDuAnTheoTen(tin, tinh, s, (l) => [l.projectName]);
    if (da) return { duAn: da };
    const dd = dacDiemTuDat(tin, tinh, s, duongNay);
    if (dd) return dd;
    const ten = timDuAnTheoTen(tin, tinh, s, (l) => [l.title, l.diaChiTim ?? l.location]) ?? duAnTheoBang(duongNay, s);
    return ten ? { duAn: ten } : null;
  };
  if (cat) {
    if (rest.length < 1 || rest.length > 3) return null;
    const tinh = timKhuVuc(rest[0]);
    if (!tinh) return null;
    if (rest.length === 1) return { muc, tinh, cat };
    // <loại>/<tỉnh>/<nơi>/<trục> (12/12/2026): căn hộ Nha Trang giá rẻ, nhà mặt tiền Hải Châu dưới 5 tỷ…
    if (rest.length === 3) {
      const n = noiCua(tinh, rest[1], cat), t = trucCua(muc, rest[2]) ?? dacDiemTuDat(tin, tinh, rest[2], duongNay);
      return n && t ? { muc, tinh, cat, ...n, ...t } : null;
    }
    const t1 = trucCua(muc, rest[1]) ?? noiCua(tinh, rest[1], cat);
    return t1 ? { muc, tinh, cat, ...t1 } : null;
  }
  const tinh = timKhuVuc(loai);
  if (tinh && rest.length === 2) {
    // Nhà đất <thành phố | phường/xã> <trục> (thành phố từ 21/11; phường/xã thêm 12/12/2026)
    const n = noiCua(tinh, rest[0]), t = trucCua(muc, rest[1]) ?? dacDiemTuDat(tin, tinh, rest[1], duongNay);
    return n && t ? { muc, tinh, ...n, ...t } : null;
  }
  if (!tinh || rest.length !== 1) return null;
  const t1 = trucCua(muc, rest[0]) ?? noiCua(tinh, rest[0]);
  return t1 ? { muc, tinh, ...t1 } : null;
}

// URL ĐÚNG CẤU TRÚC MÀ CHƯA CÓ TIN (anh 04/12/2026: "khu vực hay dự án nào chưa có tin thì đưa vào trang cha" — "có tin đúng thì tự hiện lên
// đầu theo đúng trang"): đuôi là trục đã có (mức giá, giá rẻ, đặc điểm, pháp lý, phòng ngủ, thành phố) hoặc tên phường/xã, dự án THẬT
// (nơi gọi kiểm bằng `laNoiHayDuAn`) → trả đường trang cha để chuyển TẠM (307); có tin là giaiMaDanhSach nhận, trang tự hiện. Còn lại → null (404).
export function trangChaChuaCoTin(muc: Muc, loai: string, rest: string[], laNoiHayDuAn: (tinh: KhuVuc, slug: string) => boolean): string | null {
  const g = goc(muc);
  const laTruc = (s: string) => GIA_DUOI[muc].some((x) => x.slug === s) || s === GIA_RE_SLUG || !!dacDiemCua(muc, s)
    || (muc === "ban" && (PHAP_LY.some((p) => p.slug === s) || s === KIET_SLUG)) || [1, 2, 3, 4].some((n) => phongNguSlug(n) === s);
  const cat = findCategory(danhMuc(muc), loai);
  if (cat) {
    const tinh = rest.length === 2 || rest.length === 3 ? timKhuVuc(rest[0]) : null;
    if (!tinh) return null;
    const laNoi = (s: string) => !!timThanhPho(tinh, s) || laNoiHayDuAn(tinh, s);
    if (rest.length === 3) return laNoi(rest[1]) && laTruc(rest[2]) ? `${g}/${cat.slug}/${tinh.slug}` : null;
    return laTruc(rest[1]) || laNoi(rest[1]) ? `${g}/${cat.slug}/${tinh.slug}` : null;
  }
  const tinh = timKhuVuc(loai);
  if (!tinh) return null;
  if (rest.length === 1) return laTruc(rest[0]) || laNoiHayDuAn(tinh, rest[0]) ? `${g}/${tinh.slug}` : null;
  if (rest.length === 2 && (timThanhPho(tinh, rest[0]) || laNoiHayDuAn(tinh, rest[0])) && laTruc(rest[1])) return `${g}/${tinh.slug}/${rest[0]}`;
  return null;
}

// /ban-nha-duong-<đường>-<tỉnh>
export function giaiMaDuong(slug: string, tin: Listing[]): DieuKien | null {
  if (!slug.startsWith("ban-nha-duong-")) return null;
  const phan = slug.slice("ban-nha-duong-".length);
  const tinh = khuVucList
    .filter((k) => phan.endsWith(`-${k.slug}`))
    .sort((a, b) => b.slug.length - a.slug.length)[0];
  if (!tinh) return null;
  const sDuong = phan.slice(0, -(tinh.slug.length + 1));
  const l = tin.find((x) => x.duong && slugKhuVuc(x.duong) === sDuong && cungTen(tinhCuaTin(x), tinh.name));
  return l?.duong ? { muc: "ban", tinh, duong: l.duong } : null;
}

// /phong-thuy/huong-<hướng>/<loại>/<tỉnh> · /phong-thuy/huong-<hướng>/<tỉnh>
export function giaiMaHuong(huongSlug: string, rest: string[]): DieuKien | null {
  const huong = HUONG.find((h) => `huong-${slugKhuVuc(h)}` === huongSlug);
  if (!huong) return null;
  if (rest.length === 1) {
    const tinh = timKhuVuc(rest[0]);
    return tinh ? { muc: "ban", tinh, huong } : null;
  }
  if (rest.length === 2) {
    const cat = findCategory(danhMuc("ban"), rest[0]);
    const tinh = timKhuVuc(rest[1]);
    return cat && tinh ? { muc: "ban", tinh, cat, huong } : null;
  }
  return null;
}

// ── LIỆT KÊ MỌI TRANG CÓ TIN (cho sitemap, liên kết nội bộ, dựng sẵn) ───────
export type TrangPseo = { dk: DieuKien; path: string; n: number; moiNhat: number; index: boolean; ids: Set<string> };

function cacDieuKienCuaTin(l: Listing): DieuKien[] {
  const muc = mucCuaTin(l);
  const tinh = khuVucList.find((k) => cungTen(k.name, tinhCuaTin(l)));
  if (!tinh) return [];
  const phuong = phuongCuaTin(l) || undefined;
  const ds: DieuKien[] = [{ muc, tinh }];
  // CHA TỔNG + MỨC GIÁ (anh 13/11/2026: "xây đặc điểm cho lõi chung theo gợi ý Google" — "nhà đất đà nẵng dưới 1 / 2 / 3 tỷ"):
  // mọi loại hình, cùng mốc giá với trang loại hình; mở trang theo cùng cổng (≥ 5 tin, khác rõ trang tỉnh, không trùng mốc bên cạnh)
  for (const g of GIA_DUOI[muc]) if (l.priceVnd != null && l.priceVnd > 0 && l.priceVnd <= g.max) ds.push({ muc, tinh, giaDuoi: g });
  if (laGiaRe(l)) ds.push({ muc, tinh, giaRe: true });
  const ddCua = DAC_DIEM.filter((d) => (!d.muc || d.muc === muc) && !GOM_VE_GIA_RE.has(d.slug) && d.khop(l)); // giá: gom về trang giá rẻ
  for (const dacDiem of ddCua) ds.push({ muc, tinh, dacDiem });
  if (phuong) ds.push({ muc, tinh, phuong });
  const thanhPho = phuong ? thanhPhoCuaPhuong(tinh.name, phuong) : undefined;
  if (thanhPho) {
    ds.push({ muc, tinh, thanhPho });
    for (const g of GIA_DUOI[muc]) if (l.priceVnd != null && l.priceVnd > 0 && l.priceVnd <= g.max) ds.push({ muc, tinh, thanhPho, giaDuoi: g });
    if (laGiaRe(l)) ds.push({ muc, tinh, thanhPho, giaRe: true });
    for (const dacDiem of ddCua) ds.push({ muc, tinh, thanhPho, dacDiem });
  }
  if (muc === "ban") {
    if (l.viTri === "kiet") ds.push({ muc, tinh, kiet: true });
    if (l.duong) ds.push({ muc, tinh, duong: l.duong });
    const huong = l.huong && HUONG.find((h) => cungTen(h, l.huong!));
    if (huong) ds.push({ muc, tinh, huong });
    for (const cat of danhMuc("ban").filter((c) => c.types.includes(l.type))) {
      if (huong) ds.push({ muc, tinh, cat, huong });
      const pl = l.phapLy && PHAP_LY.find((p) => p.khop(l.phapLy!));
      if (pl) ds.push({ muc, tinh, cat, phapLy: pl });
    }
  }
  for (const cat of danhMuc(muc).filter((c) => c.types.includes(l.type))) {
    ds.push({ muc, tinh, cat });
    if (phuong) ds.push({ muc, tinh, cat, phuong });
    if (thanhPho) ds.push({ muc, tinh, cat, thanhPho });
    for (const g of GIA_DUOI[muc]) if (l.priceVnd != null && l.priceVnd > 0 && l.priceVnd <= g.max) ds.push({ muc, tinh, cat, giaDuoi: g });
    if (CO_PHONG_NGU.includes(cat.slug) && l.beds && l.beds <= 4) ds.push({ muc, tinh, cat, phongNgu: l.beds });
    if (laGiaRe(l)) ds.push({ muc, tinh, cat, giaRe: true });
    for (const dacDiem of ddCua) ds.push({ muc, tinh, cat, dacDiem });
  }
  return ds;
}

// TIN ĐẠT CHUẨN mới được tính vào cổng index (chủ dự án 15/10/2026: "không đạt thì không index";
// Google phạt nội dung rác, ảnh kém, trùng lặp): ≥ 3 ảnh thật + mô tả ≥ 100 ký tự. Tin chưa đạt vẫn
// hiện bình thường trong danh sách cho khách — chỉ không làm căn cứ để mở trang cho Google.
export const tinDatChuan = (l: Listing) => (l.imageCount ?? 0) >= 3 && (l.desc?.trim().length ?? 0) >= 100;

// TIN TRÙNG (đo 15/10/2026: 6 cặp đăng lặp) — cùng mô tả hoặc cùng tiêu đề + giá với một tin đăng
// TRƯỚC → trả về tin gốc. Bản sau trỏ canonical về bản gốc + không vào sitemap (MASTER mục 11);
// gỡ hẳn bản trùng là việc của admin/Cowork.
const chuanTrung = (s?: string) => normalizeVi(s ?? "").replace(/[^a-z0-9]+/g, " ").trim();
// Khoá so trùng của mỗi tin — tính MỘT lần (build dựng hàng trăm trang, mỗi trang so hàng trăm cặp;
// chuẩn hoá chữ lặp lại từng cặp từng làm trang dựng quá 60 giây — tốn Build CPU Vercel, 16/10/2026).
type KhoaTrung = { moTa: string; tieuDeGia: string; bds: string; t: number };
const khoaCache = new WeakMap<Listing, KhoaTrung>();
function khoaTrung(l: Listing): KhoaTrung {
  let k = khoaCache.get(l);
  if (!k) {
    k = {
      moTa: chuanTrung(l.desc).slice(0, 400),
      tieuDeGia: chuanTrung(l.title) + "|" + l.price,
      bds: l.maNguoi ? [l.maNguoi, l.type, l.priceVnd, l.areaM2, chuanTrung(phuongCuaTin(l))].join("|") : "",
      t: new Date(l.postedAt ?? 0).getTime(),
    };
    khoaCache.set(l, k);
  }
  return k;
}

export function banGocCua(l: Listing, tatCa: Listing[]): Listing | null {
  // Tình trạng hết hạn lấy theo danh sách đầy đủ (getListing một tin không gắn cờ hetHan)
  const hetHanL = (tatCa.find((x) => x.id === l.id) ?? l).hetHan;
  const kl = khoaTrung(l);
  for (const x of tatCa) {
    if (x.id === l.id) continue;
    const kx = khoaTrung(x);
    const trung = (kl.moTa.length >= 80 && kx.moTa === kl.moTa) || kx.tieuDeGia === kl.tieuDeGia || (!!kl.bds && kx.bds === kl.bds);
    if (!trung) continue;
    // Bản gốc: tin CÒN HẠN thắng tin hết hạn; cùng tình trạng thì tin đăng trước
    if (!!x.hetHan !== !!hetHanL) { if (!x.hetHan) return x; continue; }
    if (kx.t < kl.t || (kx.t === kl.t && x.id < l.id)) return x;
  }
  return null;
}

// tinConHan: chỉ tin còn hạn (getListings). Trả cả trang tỉnh gốc /mua-ban/<tỉnh> để làm mốc trang cha.
// Cùng một bộ tin (cùng mã + mốc đẩy) → dùng lại kết quả: một trang gọi hàm này nhiều lần
// (metadata, liên kết nội bộ, dựng sẵn), build gọi hàng trăm lần.
let nhoTrang: { khoa: string; kq: Map<string, TrangPseo> } | null = null;
// HẾT HẠN THẬT theo ngày hạn (anh 26/11/2026: tin quá hạn < 1 tháng hiện như tin thường → cờ hetHan = false; cổng trang Google
// phải đọc ngày hạn thật, không đọc cờ hiển thị — đọc cờ là cổng "chỉ thêm" tính sai, đóng 15 trang 27/11)
const CO_TU_KHOA = new Set((nhomTuKhoa as { url: string }[]).map((x) => x.url)); // nhóm có câu khách gõ (lõi + longtail)
export const NHOM_CHA: [Muc, string[]][] = [
  ["ban", ["nha", "dat", "can-ho-chung-cu", "nghi-duong", "kho-nha-xuong"]],
  ["thue", ["nha", "dat", "can-ho-chung-cu", "homestay-farmstay", "kho-nha-xuong", "phong-tro", "van-phong-mat-bang"]],
];
export const NOI_NHOM = ["da-nang", "hue", "khanh-hoa", "khanh-hoa/nha-trang", "gia-lai", "gia-lai/quy-nhon", "lam-dong", "quang-ngai", "quang-tri", "dak-lak"];
const hetHanThat = (l: Listing) => !!l.hetHan || (!!l.hetHanLuc && Date.parse(l.hetHanLuc) <= Date.now());
export function tatCaTrang(tinConHan: Listing[]): Map<string, TrangPseo> {
  const khoa = phienBanTuKhoa() + "|" + tinConHan.map((l) => l.id + (l.bumpedAt ?? "")).join(","); // bảng từ khoá đổi → tính lại
  if (nhoTrang?.khoa === khoa) return nhoTrang.kq;
  // Mức trung bình giá rẻ tính trên CẢ bộ tin (còn hạn + hết hạn) — gọi với bộ đầy đủ mới tính lại, để mọi trang cùng một mốc
  if (tinConHan.some(hetHanThat) || !giaReDaTinh) danhDauGiaRe(tinConHan);
  const m = tinhTatCaTrang(tinConHan);
  // CHỈ THÊM, KHÔNG BỚT (chủ dự án 29/10/2026): đếm cả tin hết hạn mở thêm trang, nhưng trang đang đủ chuẩn theo tin còn hạn
  // vẫn giữ — cộng tin hết hạn có thể làm trang "gần trùng" cha / anh em và bị cổng chống trùng loại, mất trang đã index.
  if (tinConHan.some(hetHanThat)) {
    for (const p of tinhTatCaTrang(tinConHan.filter((l) => !hetHanThat(l))).values()) {
      const q = m.get(p.path);
      if (p.index && q) q.index = true;
    }
  }
  // ⑧ MỞ HẾT TRANG NHÓM (anh 27/11/2026: "mở và up hết lên web", "index trước, có tin dữ liệu tự động vào"): MỘT nhóm từ khoá =
  // khu vực (8 tỉnh + Nha Trang, Quy Nhơn) + mục đích + LOẠI CHA của bộ lọc → trang luôn mở cho Google, kể cả khi chưa có tin
  // (trang vẫn hiện tin cùng loại cả tỉnh bên dưới). Quảng Ngãi, Quảng Trị không có chung cư → bỏ căn hộ. CHỈ THÊM, không đóng trang nào.
  for (const [muc, cats] of NHOM_CHA) for (const noi of NOI_NHOM) for (const slug of cats) {
    if (slug === "can-ho-chung-cu" && /^(quang-ngai|quang-tri)/.test(noi)) continue;
    const dk = giaiMaDanhSach(muc, slug, noi.split("/"), []);
    if (!dk) continue;
    const path = duongDan(dk);
    if (!CO_TU_KHOA.has(path)) continue; // chỉ nhóm có câu khách gõ (src/data/nhom-tu-khoa.json) — "cái nào không có thì BỎ"
    const p = m.get(path);
    if (p) p.index = true;
    else m.set(path, { dk, path, n: 0, moiNhat: 0, index: true, ids: new Set() });
  }
  // ⑨ TRANG ĐÍCH CỦA TỪ KHOÁ (anh 03/12/2026: "chưa có tin thì gom vào trang tổng, có tin tự động đưa lên dù chỉ 1 tin"): trang có từ khoá
  // nạp từ Admin (sheet "Kế hoạch") mà web đã có từ 1 tin → mở cho Google. CHỈ THÊM. Từ khoá của trang chưa mở hiện ở trang cha (trangGom).
  for (const [path] of tatCaTuKhoaTrang()) { const p = m.get(path); if (p && p.n >= 1) p.index = true; }
  // ⑩ TRANG DỰ ÁN (anh 03/12/2026): dự án có tin → trang /<mục>/<loại hẹp nhất>/<tỉnh>/<dự án> tự mở. CHỈ THÊM.
  for (const l of tinConHan) {
    const slug = slugDuAnCuaTin(l);
    if (!slug || l.banSao) continue;
    const muc = mucCuaTin(l), tinh = khuVucList.find((k) => cungTen(tinhCuaTin(l), k.name));
    const cat = tinh && danhMuc(muc).filter((c) => c.types.includes(l.type)).sort((a, b) => a.types.length - b.types.length)[0];
    if (!tinh || !cat) continue;
    const dk: DieuKien = { muc, tinh, cat, duAn: { slug, ten: l.projectName || slug } };
    const path = duongDan(dk), p = m.get(path);
    if (p) { if (!p.ids.has(l.id)) { p.n++; p.ids.add(l.id); } }
    else m.set(path, { dk, path, n: 1, moiNhat: 0, index: true, ids: new Set([l.id]) });
  }
  nhoTrang = { khoa, kq: m };
  return m;
}

// Trang lõi: đúng loại hình + tỉnh, không trục con (phường, giá, đặc điểm, thành phố…)
const laLoiLoaiTinh = (dk: DieuKien) => !!dk.cat && !dk.phuong && !dk.duong && !dk.huong && !dk.phapLy && !dk.kiet && !dk.phongNgu && !dk.giaDuoi && !dk.thanhPho && !dk.giaRe && !dk.dacDiem;
const laTinhGia = (dk: DieuKien) => (!dk.cat && !!dk.giaDuoi) || !!dk.giaRe || !!dk.dacDiem; // + giá rẻ (21/11/2026): trang mới, trùng tin thì nhường trang cũ; // cha tổng + mức giá — trang mới, nhường trang cũ khi trùng tin
// Thứ tự nhường khi trùng tin (21/11/2026: CHỈ THÊM, KHÔNG BỚT): 0 trang cũ · 1 trang giá / đặc điểm cấp tỉnh · 2 trang thành phố + giá / đặc điểm (mới nhất, nhường hết)
const hangMoi = (dk: DieuKien) => (dk.thanhPho && (dk.giaDuoi || dk.giaRe || dk.dacDiem) ? 2 : laTinhGia(dk) ? 1 : 0);
function tinhTatCaTrang(tinConHan: Listing[]): Map<string, TrangPseo> {
  const m = new Map<string, TrangPseo>();
  for (const l of tinConHan) {
    if (l.banSao || !tinDatChuan(l) || banGocCua(l, tinConHan)) continue;
    const t = new Date(l.bumpedAt ?? l.postedAt ?? 0).getTime() || 0;
    for (const dk of cacDieuKienCuaTin(l)) {
      const path = duongDan(dk);
      const cu = m.get(path);
      if (cu) { cu.n++; cu.moiNhat = Math.max(cu.moiNhat, t); cu.ids.add(l.id); }
      else m.set(path, { dk, path, n: 1, moiNhat: t, index: false, ids: new Set([l.id]) });
    }
  }
  // CỔNG CHỐNG "SCALED CONTENT ABUSE" (Google, hướng dẫn AI Search 15/05/2026: tạo trang riêng cho
  // mọi biến thể truy vấn là vi phạm). Một trang con chỉ được index khi:
  //   ① ≥ NGUONG_INDEX tin còn hạn; ② KHÁC RÕ trang cha (≤ 80% số tin của cha);
  //   ③ không trùng ≥ 80% với trang anh em đã chọn (vd "dưới 3 tỷ" ≈ "dưới 5 tỷ" → giữ một);
  //   ④ không thuộc trục hướng nhà (gần như không ai tìm — 1/1.933 từ khoá gợi ý).
  // Trang tỉnh gốc (không cha) do route cũ lo — ở đây chỉ dùng làm mốc.
  const theoCha = new Map<string, TrangPseo[]>();
  for (const p of m.values()) {
    const c = cha(p.dk);
    // Trang đặc điểm (giá rẻ, gần biển…): 1 tin đúng + "Bất động sản tương tự" bên dưới là đủ (anh 21/11/2026); trục khác giữ NGUONG_INDEX
    if (!c || p.dk.huong || p.dk.dacDiem?.chiAdmin || p.n < (p.dk.giaRe || p.dk.dacDiem ? 1 : NGUONG_INDEX)) continue;
    const pathCha = duongDan(c);
    const nCha = m.get(pathCha)?.n ?? 0;
    // Trang thành phố: người tìm gõ tên thành phố, không gõ tên tỉnh → giữ dù gần trùng trang tỉnh
    if (p.n > 0.8 * nCha && !(p.dk.thanhPho && !p.dk.giaDuoi && !p.dk.giaRe && !p.dk.dacDiem)) continue;
    (theoCha.get(pathCha) ?? theoCha.set(pathCha, []).get(pathCha)!).push(p);
  }
  const giong = (a: Set<string>, b: Set<string>) => {
    let chung = 0;
    for (const x of a) if (b.has(x)) chung++;
    return chung / (a.size + b.size - chung) >= 0.8;
  };
  // RIÊNG CẶP "Đất" / "Đất nền dự án" (chủ dự án 26/10/2026): hai trang trùng tin thì giữ "Bán đất <tỉnh>" — cụm nhiều
  // người tìm nhất; bước này bỏ qua cặp đó để bước ⑤ chọn trang rộng. Các cặp khác giữ luật cũ (vd condotel ≠ nghỉ dưỡng:
  // giữ "Bán condotel Đà Nẵng" đang có lượt hiển thị — đổi luật chung là tắt mất trang này).
  const capDat = (a: DieuKien, b: DieuKien) => {
    const chiLoai = (dk: DieuKien) => !!dk.cat && !dk.phuong && !dk.duong && !dk.huong && !dk.phapLy && !dk.kiet && !dk.phongNgu && !dk.giaDuoi && !dk.thanhPho && !dk.giaRe && !dk.dacDiem;
    return chiLoai(a) && chiLoai(b) && [a.cat!.slug, b.cat!.slug].sort().join("|") === "dat|dat-nen-du-an";
  };
  for (const ds of theoCha.values()) {
    const chon: TrangPseo[] = [];
    // Cụ thể trước (ít tin hơn) — trang rộng hơn chỉ được giữ khi khác rõ các trang đã chọn
    // TRANG MỚI "Nhà đất <tỉnh> dưới X" (13/11/2026) xếp SAU mọi trang đã có: trùng tin thì trang cũ (đang được Google index) giữ
    for (const p of ds.sort((a, b) => hangMoi(a.dk) - hangMoi(b.dk) || a.n - b.n)) {
      if (chon.some((q) => giong(p.ids, q.ids) && !capDat(p.dk, q.dk))) continue;
      p.index = true;
      chon.push(p);
    }
  }
  // ⑤ TRÙNG GIỮA CÁC NHÁNH: hai danh mục bao nhau (vd "Đất" ⊃ "Đất nền dự án") cho ra cùng
  // một danh sách ở cùng tỉnh → chỉ giữ một trang (trang có nhiều tin hơn; bằng nhau thì danh
  // mục rộng hơn — "Bán đất…" là cụm nhiều người tìm hơn).
  const daIndex = [...m.values()]
    .filter((p) => p.index)
    // Cùng số tin: trang lõi anh đánh x trong bảng từ khoá (laLoiUuTien) đứng trước trang con của nó (anh 09/11/2026: "Bán đất Khánh Hòa"
    // trùng hệt "Bán đất Nha Trang" → giữ trang lõi) → rồi trang thành phố → rồi danh mục rộng hơn
    .sort((a, b) => hangMoi(a.dk) - hangMoi(b.dk) || b.n - a.n || Number(laLoiUuTien(b.path)) - Number(laLoiUuTien(a.path)) || Number(!!b.dk.thanhPho) - Number(!!a.dk.thanhPho) || (b.dk.cat?.types.length ?? 0) - (a.dk.cat?.types.length ?? 0));
  const giu: TrangPseo[] = [];
  for (const p of daIndex) {
    if (giu.some((q) => q.dk.muc === p.dk.muc && q.dk.tinh.slug === p.dk.tinh.slug && giong(p.ids, q.ids))) p.index = false;
    else giu.push(p);
  }
  // ⑥ TRANG LÕI LOẠI HÌNH + TỈNH (anh 21/11/2026: "có 1 tin cũng index", "loại hình nào chưa có tin thì bỏ qua"): từ 1 tin (còn hạn
  // hoặc hết hạn) là mở cho Google, kể cả trùng tin trang khác — lõi là câu đích của kế hoạch từ khoá. CHỈ THÊM: chạy sau mọi cổng,
  // không đóng trang nào đang mở. 0 tin thì không có trong m → bỏ qua.
  for (const p of m.values()) if (p.n >= 1 && cha(p.dk) && laLoiLoaiTinh(p.dk)) p.index = true;
  // ⑦ BIỂN THEO THÀNH PHỐ (anh 21/11/2026: "ven biển / gần biển / view biển lấy thành phố thuộc tỉnh đó"): người tìm gõ "Quy Nhơn gần biển",
  // "Phan Thiết view biển", không gõ "Gia Lai gần biển" → trang thành phố + gần biển / view biển mở từ 1 tin, kể cả trùng tin trang tỉnh.
  // CHỈ THÊM: không đóng trang tỉnh nào đang mở.
  for (const p of m.values()) if (p.n >= 1 && p.dk.thanhPho && !p.dk.cat && (p.dk.dacDiem?.slug === "gan-bien" || p.dk.dacDiem?.slug === "view-bien")) p.index = true;
  return m;
}

// Trang được Google lập chỉ mục — chỉ trang pSEO (bỏ trang tỉnh gốc)
export function trangIndex(tinConHan: Listing[]): TrangPseo[] {
  return [...tatCaTrang(tinConHan).values()].filter((p) => p.index);
}

// ── KHỐI LIÊN KẾT NỘI BỘ ─────────────────────────────────────────────────────
export type NhomLienKet = { tieuDe: string; links: { href: string; nhan: string; day?: string }[] }; // day: tên ĐẦY ĐỦ trang đích (khối kiểu Google)

export function lienKetCho(dk: DieuKien, tinConHan: Listing[]): NhomLienKet[] {
  const hien = duongDan(dk);
  // Trang đang top / giữ bản cũ: không thêm link trang giá rẻ (HTML giữ y như cũ — luật TRANG_TOP)
  const ds = trangIndex(tinConHan).filter((p) => p.dk.muc === dk.muc && !((p.dk.giaRe || p.dk.dacDiem || (p.dk.thanhPho && p.dk.giaDuoi)) && giuSoCu(hien)));
  const cungTinh = (p: TrangPseo) => p.dk.tinh.slug === dk.tinh.slug && p.path !== hien;
  const laLoai = (p: TrangPseo, cat?: Category) => (cat ? p.dk.cat?.slug === cat.slug : !p.dk.cat);
  const chiCo = (p: TrangPseo, k: keyof DieuKien) =>
    (["phuong", "duong", "huong", "phapLy", "kiet", "phongNgu", "giaDuoi", "thanhPho", "giaRe", "dacDiem"] as (keyof DieuKien)[]).every((x) => (x === k ? p.dk[x] != null : p.dk[x] == null));
  const nhom: NhomLienKet[] = [];
  const them = (tenNhom: string, ps: TrangPseo[], nhan: (p: TrangPseo) => string) => {
    const links = ps.sort((a, b) => b.n - a.n).slice(0, tenNhom === "Tìm kiếm theo từ khoá" ? 12 : 24).map((p) => ({ href: p.path, nhan: nhan(p), day: tieuDe(p.dk) }));
    if (links.length) nhom.push({ tieuDe: tenNhom, links });
  };
  // KHỐI "TÌM KIẾM THEO TỪ KHOÁ" (học Batdongsan, 15/10/2026): chữ trên link chính là từ khoá dài
  // người tìm gõ — "Bán nhà riêng Đà Nẵng dưới 5 tỷ". Ưu tiên trang cùng loại hình với trang đang xem.
  them(
    "Tìm kiếm theo từ khoá",
    ds.filter((p) => cungTinh(p) && !p.dk.giaRe && !p.dk.dacDiem && (!dk.cat || p.dk.cat?.slug === dk.cat.slug) && (p.dk.cat || p.dk.phuong || p.dk.duong || p.dk.kiet || p.dk.thanhPho)),
    (p) => tieuDe(p.dk),
  );
  // Trang tỉnh (chưa có loại hình): loại hình là thu hẹp ĐÚNG ý → tên nhóm khác để khối kiểu Google giữ lại (anh 26/11/2026: gom về một mối)
  them(dk.cat ? "Theo loại hình" : "Loại hình", ds.filter((p) => cungTinh(p) && p.dk.cat && !p.dk.phuong && !p.dk.thanhPho && !p.dk.giaDuoi && !p.dk.phapLy && !p.dk.phongNgu && !p.dk.huong && !p.dk.giaRe && !p.dk.dacDiem), (p) => tieuDe(p.dk));
  them("Theo thành phố", ds.filter((p) => cungTinh(p) && laLoai(p, dk.cat) && chiCo(p, "thanhPho")), (p) => tieuDe(p.dk));
  if (dk.thanhPho && !dk.cat && !dk.giaDuoi && !dk.giaRe && !dk.dacDiem)
    them("Nhà đất " + dk.thanhPho.name, ds.filter((p) => p.dk.thanhPho?.slug === dk.thanhPho!.slug && !p.dk.cat && (p.dk.giaDuoi || p.dk.giaRe || p.dk.dacDiem)), (p) => tieuDe(p.dk));
  them("Theo phường, xã", ds.filter((p) => cungTinh(p) && laLoai(p, dk.cat) && chiCo(p, "phuong")), (p) => p.dk.phuong!);
  if (!dk.cat && !dk.phuong && !dk.thanhPho && !dk.giaDuoi) them("Theo mức giá", ds.filter((p) => cungTinh(p) && !p.dk.cat && chiCo(p, "giaDuoi")), (p) => tieuDe(p.dk));
  if (dk.cat) {
    them("Theo mức giá", ds.filter((p) => cungTinh(p) && laLoai(p, dk.cat) && chiCo(p, "giaDuoi")), (p) => viHoa(p.dk.giaDuoi!.nhan));
    them("Theo số phòng ngủ", ds.filter((p) => cungTinh(p) && laLoai(p, dk.cat) && chiCo(p, "phongNgu")), (p) => viHoa(phongNguNhan(p.dk.phongNgu!)));
    them("Theo pháp lý", ds.filter((p) => cungTinh(p) && laLoai(p, dk.cat) && chiCo(p, "phapLy")), (p) => viHoa(p.dk.phapLy!.nhan));
  }
  // GIÁ RẺ (21/11/2026): trang giá rẻ cùng tỉnh, cùng loại hình với trang đang xem (trang tỉnh → mọi trang giá rẻ của tỉnh)
  them("Theo đặc điểm", ds.filter((p) => cungTinh(p) && (p.dk.giaRe || p.dk.dacDiem) && (!dk.cat || laLoai(p, dk.cat))), (p) => tieuDe(p.dk));
  // Đường, nhà kiệt: CÙNG LOẠI HÌNH với trang đang xem như mọi nhóm khác (chủ dự án 21/10/2026: trang "Bán biệt thự Hội An" dẫn sang
  // "Bán nhà kiệt, hẻm Đà Nẵng" là sai lệch). Trang chưa có loại hình (trang tỉnh) thì giữ như cũ.
  const cungLoai = (p: TrangPseo) => !dk.cat || p.dk.cat?.slug === dk.cat.slug;
  them("Theo đường", ds.filter((p) => cungTinh(p) && cungLoai(p) && chiCo(p, "duong")), (p) => `Đường ${p.dk.duong}`);
  them("Theo hướng nhà", ds.filter((p) => cungTinh(p) && laLoai(p, dk.cat) && chiCo(p, "huong")), (p) => `Hướng ${p.dk.huong}`);
  them("Nhà kiệt, hẻm", ds.filter((p) => cungTinh(p) && cungLoai(p) && chiCo(p, "kiet")), () => `Nhà kiệt, hẻm ${dk.tinh.name}`);
  if (dk.cat) {
    them("Tỉnh, thành khác", ds.filter((p) => p.dk.tinh.slug !== dk.tinh.slug && laLoai(p, dk.cat) && !p.dk.phuong && !p.dk.thanhPho && !p.dk.giaDuoi && !p.dk.phapLy && !p.dk.phongNgu && !p.dk.huong && !p.dk.giaRe && !p.dk.dacDiem), (p) => p.dk.tinh.name);
  }
  // GOM VỀ MỘT MỐI (anh 26/11/2026: "chỉ cần 1 URL là có cả nghìn từ khoá"): trang gốc dẫn tới ĐỦ mọi trang con trực tiếp của nó
  // (cây: tỉnh → loại hình / phường / thành phố / đặc điểm → con của loại hình), trang con dẫn ngược về gốc qua breadcrumb →
  // chỉ xin index trang gốc, Google tự đi xuống cả nhóm. CHỈ THÊM link chưa có — trang top không mất link nào.
  // Nhóm "Theo loại hình" / "Tỉnh, thành khác" bị khối kiểu Google lọc bỏ → không tính là đã có
  const daCo = new Set(nhom.filter((g) => g.tieuDe !== "Theo loại hình" && g.tieuDe !== "Tỉnh, thành khác").flatMap((g) => g.links.map((x) => x.href)));
  const con = trangIndex(tinConHan).filter((p) => p.dk.muc === dk.muc && p.path !== hien && !daCo.has(p.path) && (() => { const c = cha(p.dk); return !!c && duongDan(c) === hien; })());
  if (con.length) nhom.push({ tieuDe: "Thuộc " + tieuDe(dk), links: con.sort((a, b) => b.n - a.n).map((p) => ({ href: p.path, nhan: tieuDe(p.dk), day: tieuDe(p.dk) })) });
  return nhom;
}

// MỘT THỰC THỂ (chủ dự án 08/11/2026: "không rời rạc"): sitemap mở trang theo cả tin hết hạn (29/10) nhưng trang tỉnh
// dựng khối liên kết chỉ theo tin còn hạn → trang con có trong sitemap mà không trang nào dẫn tới (Search Console:
// "Referring page: None detected", vd /cho-thue/gia-lai/quy-nhon). Hàm này GIỮ NGUYÊN khối đang có (thứ tự, số link —
// trang TRANG_TOP không mất link nào) và CHỈ THÊM link tới trang đủ chuẩn theo cùng cổng với sitemap.
export function lienKetChoDu(dk: DieuKien, tinConHan: Listing[], tinHetHan: Listing[]): NhomLienKet[] {
  const nhom = lienKetCho(dk, tinConHan).map((g) => ({ ...g, links: [...g.links] }));
  if (!tinHetHan.length) return nhom;
  const daCo = new Set(nhom.flatMap((g) => g.links.map((x) => x.href)));
  for (const g of lienKetCho(dk, [...tinConHan, ...tinHetHan])) {
    const them = g.links.filter((x) => !daCo.has(x.href));
    if (!them.length) continue;
    them.forEach((x) => daCo.add(x.href));
    const cu = nhom.find((n) => n.tieuDe === g.tieuDe);
    if (cu) cu.links.push(...them);
    else nhom.push({ tieuDe: g.tieuDe, links: them });
  }
  return nhom;
}

// TÌM KIẾM PHỔ BIẾN CUỐI TRANG: THEO TỪ KHOÁ · THEO ĐỊA ĐIỂM · THEO LOẠI HÌNH (anh 17/12/2026) — gom các nhóm liên kết đang có vào 3 tab, thêm
// mọi trang anh tạo ở Admin cùng mục: cùng loại hình + nơi, khác đặc điểm / giá → từ khoá · cùng loại hình, nơi khác → địa điểm · cùng nơi, loại
// khác → loại hình. Chữ liên kết = Title của trang đích. Một trang chỉ nằm ở một tab.
const NHOM_DIA_DIEM = new Set(["Theo thành phố", "Theo phường, xã", "Theo đường", "Tỉnh, thành khác", "Theo tỉnh, thành"]), NHOM_LOAI_HINH = new Set(["Theo loại hình", "Loại hình"]);
const TOI_DA_TAB = 60;
export function tabPhoBien(path: string, nhom: NhomLienKet[]): { ten: string; links: { href: string; nhan: string }[] }[] {
  const tach = (url: string) => {
    const [, muc, ...d] = url.split("/"), loai = danhMuc(muc === "cho-thue" ? "thue" : "ban").some((c) => c.slug === d[0]) ? d.shift()! : "";
    const truc = d.length && laTruc(d[d.length - 1]) ? d.pop()! : "";
    return { muc, loai, tinh: d[0] ?? "", noi: d.slice(1).join("/"), truc };
  };
  const day = tach(path), daCo = new Set([path]);
  const tuKhoa: { href: string; nhan: string }[] = [], diaDiem: typeof tuKhoa = [], loaiHinh: typeof tuKhoa = [];
  const them = (o: typeof tuKhoa, href: string, nhan: string) => { if (!daCo.has(href)) { daCo.add(href); o.push({ href, nhan: titleTep(href) ?? nhan }); } };
  for (const [url, t] of tatCaTuKhoaTrang()) {
    const x = tach(url), nhan = t.title || t.loi || t.ds[0];
    if (x.muc !== day.muc || !nhan) continue;
    const cungTinh = x.tinh === day.tinh, cungNoi = cungTinh && x.noi === day.noi;
    if (x.loai === day.loai && cungNoi && x.truc) them(tuKhoa, url, nhan);
    else if (x.loai === day.loai && !x.truc && (cungTinh || !x.noi)) them(diaDiem, url, nhan);
    else if (cungNoi && !x.truc) them(loaiHinh, url, nhan);
  }
  for (const g of [...nhom].sort((a, b) => Number(a.tieuDe === "Tìm kiếm theo từ khoá") - Number(b.tieuDe === "Tìm kiếm theo từ khoá")))
    for (const l of g.links) them(NHOM_DIA_DIEM.has(g.tieuDe) ? diaDiem : NHOM_LOAI_HINH.has(g.tieuDe) ? loaiHinh : tuKhoa, l.href, l.day ?? l.nhan);
  // trang loại hình cả nước (/mua-ban/nha): các loại hình khác cùng mục
  if (!day.tinh) for (const c of danhMuc(day.muc === "cho-thue" ? "thue" : "ban")) them(loaiHinh, `/${day.muc}/${c.slug}`, c.h1);
  return [{ ten: "Theo từ khoá", links: tuKhoa }, { ten: "Theo địa điểm", links: diaDiem }, { ten: "Theo loại hình", links: loaiHinh }]
    .filter((t) => t.links.length).map((t) => ({ ...t, links: t.links.slice(0, TOI_DA_TAB) }));
}

// Liên kết từ trang LOẠI HÌNH gốc (/mua-ban/nha-rieng) xuống các tỉnh
export function lienKetLoaiHinh(muc: Muc, cat: Category, tinConHan: Listing[]): NhomLienKet[] {
  const ds = trangIndex(tinConHan).filter((p) => p.dk.muc === muc && p.dk.cat?.slug === cat.slug && !p.dk.phuong && !p.dk.thanhPho && !p.dk.giaDuoi && !p.dk.phapLy && !p.dk.phongNgu && !p.dk.huong && !p.dk.giaRe && !p.dk.dacDiem);
  const links = ds.sort((a, b) => b.n - a.n).map((p) => ({ href: p.path, nhan: tieuDe(p.dk) }));
  return links.length ? [{ tieuDe: "Theo tỉnh, thành", links }] : [];
}

// ── KHỐI SỐ LIỆU DƯỚI H1 (template 1 "Quick stats"; chủ dự án duyệt nguyên văn 16/10/2026) ──
// "Giá: 2,1 – 6,5 tỷ · Diện tích: 60 – 120 m² · Cập nhật 10/2026" — tính từ chính các tin
// đang hiện trên trang nên mỗi trang một số liệu riêng (khung chung, nội dung khác nhau).
// KHÔNG in số tin (chốt 11/09). Thiếu số liệu thì bỏ phần đó; không có gì thì trả "".
const soVi = (n: number) => (Math.round(n * 10) / 10).toLocaleString("vi-VN", { maximumFractionDigits: 1 });
const giaNgan = (vnd: number) => (vnd >= 1e9 ? `${soVi(vnd / 1e9)} tỷ` : `${soVi(vnd / 1e6)} triệu`);
function khoang(min: number, max: number, dinhDang: (n: number) => string): string {
  const a = dinhDang(min), b = dinhDang(max);
  if (a === b) return a;
  // "2,1 – 6,5 tỷ": cùng đơn vị thì chỉ ghi đơn vị một lần
  const da = a.split(" "), db = b.split(" ");
  return da.length === 2 && db.length === 2 && da[1] === db[1] ? `${da[0]} – ${b}` : `${a} – ${b}`;
}
// KHOẢNG PHỔ BIẾN (chuẩn SEO một trang, kế hoạch từ khoá 5.0A — anh chốt 29/10/2026 D4): ≥ 5 tin thì bỏ 10 % thấp nhất và 10 % cao nhất
// để một tin lạ không kéo cả dòng (khung AI từng chép "30 – 350 m²"). Chữ giữ nguyên. Trang đã lên (TRANG_DONG_BANG) giữ cách tính cũ.
/** Trang đã lên / đang top: giữ cách tính số cũ (CLAUDE.md 0D1 luật 5–6). */
export const giuSoCu = (p: string) => TRANG_DONG_BANG.has(p) || TRANG_TOP.has(p) || TRANG_GIU_THEM.has(p);
// GIỮ CŨ + THÊM MỚI (chủ dự án 29/10/2026: "bỏ đóng băng không có nghĩa bỏ cái đã có top"): trang thôi đóng băng nhưng GIỮ NGUYÊN mọi thứ
// đang có (tiêu đề, dòng số + mô tả theo cách tính cũ, khối "Tham khảo giá" theo khu vực / dự án, câu hỏi đáp cũ) và CHỈ THÊM phần mới
// (khối giá theo phường + quận cũ, câu hỏi đáp mới). Số lạ sửa ở dữ liệu tin, không đổi cách tính.
export const TRANG_GIU_THEM = new Set<string>(["/cho-thue/can-ho-chung-cu/da-nang"]);
function phoBienCua(xs: number[]): number[] {
  if (xs.length < 5) return xs;
  const s = [...xs].sort((a, b) => a - b), bo = Math.max(1, Math.floor(s.length * 0.1));
  return s.slice(bo, s.length - bo);
}
export function soLieuTrang(tin: Listing[], muc: Muc, phoBien = false): string {
  const thue = muc === "thue";
  const giaGoc = tin.map((l) => l.priceVnd ?? 0).filter((v) => v > 0), dtGoc = tin.map((l) => l.areaM2 ?? 0).filter((v) => v > 0);
  const gia = phoBien ? phoBienCua(giaGoc) : giaGoc, dt = phoBien ? phoBienCua(dtGoc) : dtGoc;
  const moiNhat = Math.max(0, ...tin.map((l) => new Date(l.bumpedAt ?? l.postedAt ?? 0).getTime() || 0));
  const phan: string[] = [];
  if (gia.length) phan.push(`${thue ? "Giá thuê" : "Giá"}: ${khoang(Math.min(...gia), Math.max(...gia), giaNgan)}${thue ? "/tháng" : ""}`);
  if (dt.length) phan.push(`Diện tích: ${khoang(Math.min(...dt), Math.max(...dt), (n) => `${soVi(n)} m²`)}`);
  // Chỉ tháng/năm (chủ dự án 17/10/2026: "bỏ ngày, chỉ ghi tháng và năm")
  if (moiNhat) {
    const [, thang, nam] = new Date(moiNhat).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" }).split("/");
    phan.push(`Cập nhật ${thang}/${nam}`);
  }
  return phan.join(" · ");
}

// ── TITLE TRÊN GOOGLE — MỘT CHỖ (trang pSEO + Admin → Xin index; anh 27/11/2026: "ghi đúng title trên Google") ─────────────
export function titleCongThuc(dk: DieuKien): string {
  const hoa = (s: string) => s.split(" ").map((w) => (w ? w[0].toLocaleUpperCase("vi") + w.slice(1) : w)).join(" ");
  // PHƯỜNG / THÀNH PHỐ ghi kèm TỈNH, gọn như người gõ (anh 26/11/2026: "họ nói Đà Nẵng, mình ghi Hòa Xuân Đà Nẵng"):
  // "Phường Hòa Xuân, Đà Nẵng" → "Hòa Xuân Đà Nẵng" · "Nha Trang" → "Nha Trang Khánh Hòa"
  let phan = tieuDe(dk).replace(/^(Mua bán|Bán|Cho thuê)\s+/i, "");
  // Trang đang có hạng giữ đúng tiêu đề đang trên web: /mua-ban/hue/phuong-vy-da #2 "nhà đất vỹ dạ" (tra 26/11/2026)
  if (duongDan(dk) === "/mua-ban/hue/phuong-vy-da") { /* giữ nguyên */ }
  else if (dk.phuong) phan = phan.replace(`${dk.phuong}, ${dk.tinh.name}`, `${dk.phuong.replace(/^(Phường|Xã|Đặc khu)\s+/i, "")} ${dk.tinh.name}`);
  else if (dk.thanhPho && !phan.includes(dk.tinh.name)) phan = phan.replace(dk.thanhPho.name, `${dk.thanhPho.name} ${dk.tinh.name}`);
  // Không tự thêm "Giá Rẻ", không tự thêm T mm/yyyy (anh 17/12/2026: "không phải cái nào cũng tự động hiện T") — chỉ trang anh ghi trong Title Admin
  // mới có, và web tự đổi tháng ở đó (doiThangTitle)
  return hoa(`${dk.muc === "ban" ? "Mua Bán" : "Cho Thuê"} ${phan}`);
}

/** Title đang chạy trên web: trang lõi tỉnh theo tieuDeKhuVuc (route /mua-ban|cho-thue/<tỉnh>), trang đang top giữ bản cũ, còn lại theo công thức. */
export function titleGoogle(dk: DieuKien): string {
  const tf = titleTep(duongDan(dk)); if (tf) return tf; // Title Google của tệp từ khoá (anh 04/12/2026)
  const laTinh = !dk.cat && !dk.thanhPho && !dk.phuong && !dk.duAn && !dk.giaDuoi && !dk.giaRe && !dk.dacDiem && !dk.phapLy && !dk.phongNgu && !dk.huong && !dk.duong && !dk.kiet;
  if (laTinh) return tieuDeKhuVuc(dk.muc, dk.tinh.name);
  return giuSoCu(duongDan(dk)) ? (dk.giaRe || dk.dacDiem ? tieuDe(dk) : `${tieuDe(dk)} ${thangHienTai()}`) : titleCongThuc(dk);
}

/** Trang giá rẻ = URL /gia-re, /gia-tot hoặc Title Google anh ghi có chữ nhóm giá rẻ (anh 17/12/2026: "lấy chuẩn từ Title Google") */
export const coGiaRe = (path: string) => /\/gia-(re|tot)$/.test(path) || CHU_GIA_RE.test(titleTep(path) ?? "");

// CÂU TỪ KHOÁ DƯỚI H1 (anh 27/11/2026: "index cho Google thế nào khi trang không có từ khoá"): mỗi trang nhóm loại cha mang câu ghép từ
// chính longtail khách gõ của nhóm (src/data/nhom-tu-khoa.json — đặc điểm + phường/nơi), viết thành câu, không liệt kê thô.
const CAU_NHOM = new Map((nhomTuKhoa as { url: string; cau?: string }[]).filter((x) => x.cau).map((x) => [x.url, x.cau!]));
export function cauTuKhoa(path: string): string | undefined {
  let c = CAU_NHOM.get(path);
  if (c && !coGiaRe(path)) c = c.replace(/\s*giá rẻ,?(?=\s|$)/gi, ""); // chỉ trang có câu giá rẻ mới ghi giá rẻ (anh 17/12/2026)
  return c ? `${c} — cập nhật ${thangHienTai()}.` : undefined;
}

// TỪ KHOÁ CỦA TRANG NHÓM (khối "Tìm kiếm phổ biến"): mọi longtail của nhóm; câu khớp một trang con đang mở (giá rẻ, gần biển, view biển,
// dưới X tỷ / triệu, phường) thì kèm link sang trang đó. `tin` = bộ tin xét trang (còn hạn + hết hạn) để biết trang con nào đang mở.
export type TuKhoaTrang = { cau: string; href?: string };
const NHOM_DAY = new Map((nhomTuKhoa as { url: string; loi: string; longtail: string[] }[]).map((x) => [x.url, x]));
export function loiNhom(path: string): string | undefined {
  const t = tuKhoaCuaTrang(path);
  if (!t?.loi) return NHOM_DAY.get(path)?.loi;
  const cau = ghepCauLongtail(path, { ...t, ds: [t.loi] })[0].cau; // seed "mua bán đất" → tiêu đề khối "Mua bán đất Đà Nẵng"
  return cau.charAt(0).toLocaleUpperCase("vi") + cau.slice(1);
}
// TRANG ĐANG MANG TỪ KHOÁ của một trang đích (03/12/2026): trang đích đang mở → chính nó; chưa mở (chưa có tin, dạng web chưa có)
// → trang cha gần nhất đang mở, giữ tỉnh: /mua-ban/nha/da-nang/phuong-x → /mua-ban/nha/da-nang → /mua-ban/da-nang → /mua-ban.
const DU_LUON_MO = /^\/(du-an|gia-nha-dat|diem-tin-thi-truong|tin-tuc|bao-cao-thi-truong)(\/|$)/;
// Khoá theo bộ tin (không theo mảng): mỗi trang dựng mảng mới [...còn hạn, ...hết hạn] — khoá theo mảng là mỗi trang tính lại
// toàn bộ tatCaTrang → build quá 60 giây/trang (03/12/2026).
let moCache: { khoa: string; s: Set<string> } | null = null;
function trangMo(tin: Listing[]): Set<string> {
  const khoa = `${tin.length}:${tin[0]?.id}:${tin[tin.length - 1]?.id}`;
  if (moCache?.khoa !== khoa) moCache = { khoa, s: new Set([...tatCaTrang(tin).values()].filter((p) => p.index || p.path.split("/").length === 3).map((p) => p.path)) };
  return moCache.s;
}
export function trangGom(dich: string, tin: Listing[]): string {
  if (DU_LUON_MO.test(dich)) return dich;
  const mo = trangMo(tin);
  if (mo.has(dich)) return dich;
  const p = dich.split("/").filter(Boolean);
  if (p[0] !== "mua-ban" && p[0] !== "cho-thue") return dich;
  for (let n = p.length - 1; n >= 2; n--) { const c = "/" + p.slice(0, n).join("/"); if (mo.has(c)) return c; }
  const tinh = p.find((x) => TINH_SLUG_SET.has(x));
  return tinh && mo.has(`/${p[0]}/${tinh}`) ? `/${p[0]}/${tinh}` : "/" + p[0];
}
const TINH_SLUG_SET = new Set(["da-nang", "hue", "khanh-hoa", "gia-lai", "lam-dong", "dak-lak", "quang-tri", "quang-ngai"]);
// LONGTAIL TRÊN ADMIN = CHỈ ĐẶC ĐIỂM, MỖI ĐẶC ĐIỂM GHI MỘT LẦN (anh 17/12/2026: "longtail chỉ là đặc điểm… cấu trúc trang web để bot Google
// đọc được đúng câu longtail có đặc điểm đó") → web tự ghép SEED của chính URL + đặc điểm thành câu đủ:
//   "gần biển" → "Nhà đất Đà Nẵng gần biển" · "đất nền hòa xuân" (đã có loại hình) → "đất nền hòa xuân Đà Nẵng" · "biển Đà Nẵng" (đã có
//   nơi) → "Nhà đất biển Đà Nẵng" · câu đã đủ loại hình + nơi, câu seed → giữ nguyên văn anh ghi.
// GHÉP THÔNG MINH (anh 17/12/2026: "nhà đất Đà Nẵng đương nhiên hiểu là mua bán… phải ghép logic"): giá / đặc điểm đứng SAU nơi ("đất Đà Nẵng giá từ
// 1 tỷ"), tên khu / dự án đứng TRƯỚC nơi ("nhà đất Golden Hills Đà Nẵng"), "bảng giá", "ký gửi" đứng đầu câu; trang bán không cần chữ "mua bán".
const CO_LOAI = /^(giá )?((mua bán|mua|bán|cho thuê|thuê|cần bán|cần thuê) )?(nhà|đất|đât|bất động sản|căn hộ|chung cư|condotel|shophouse|biệt thự|villa|penthouse|duplex|studio|officetel|phòng trọ|nhà trọ|trọ|căn|bất đông sản|bđs|noxh|kho|xưởng|văn phòng|mặt bằng|cửa hàng|ki ốt|tòa nhà|toà nhà|khách sạn|homestay|trang trại)(?=\s|$|,)/iu;
const BO_MUC = /^(mua bán|bán|cho thuê|thuê)\s+/i;
// chữ mở đầu một ĐẶC ĐIỂM (giá, vị trí, view, nội thất, pháp lý…) — phân biệt với tên khu / tên loại
const LA_DAC_DIEM = /^(giá|dưới|trên|từ|khoảng|view|hướng|gần|ven|sát|cách|trực diện|ngay|cần|chính chủ|có|không|đã|đang|sắp|full|đầy đủ|đủ|nội thất|tiện ích|theo|dài hạn|ngắn hạn|cho|để|đường|mặt tiền đường|ngột|giảm|rẻ|tốt|đẹp|mới|cao cấp|tầng|pháp lý|sổ|sở hữu|đáng|dòng|khai thác|trung tâm|lô|vệt|khu (dân cư|yên|văn|sầm|phố|du lịch)|phố (cổ|sầm)|chỗ|chổ|thuận tiện|thuê|khách (nước|thuê)|sân|phù hợp|mở|diện tích|vị trí|tiện|an ninh|ô tô|xe hơi|ngân hàng|trả góp|đối diện|yên tĩnh|thoáng mát|nhiều|bao|nuôi|(hẻm|kiệt|ngõ) (rộng|ô tô|xe|\d+)|bán gấp|hỗ trợ|thương lượng|bớt|lỗ|cắt lỗ|kinh doanh tốt)(?=\s|$|,)|^\d+([.,]\d+)?\s*(-|tỷ|triệu|pn|phòng|mặt tiền|m)/iu;
/** Chữ của đoạn URL đặc điểm khi anh không ghi riêng đặc điểm đó trong danh sách */
const DUOI_CHU: Record<string, string> = { "gia-re": "giá rẻ", "gia-tot": "giá tốt", "ven-bien": "ven biển", "gan-bien": "gần biển", "view-bien": "view biển", "chinh-chu": "chính chủ", "can-ban-gap": "cần bán gấp", "giam-gia-manh": "giảm giá mạnh", "nguyen-can": "nguyên căn" };
const DAU_CAU = /^(bảng giá|giá bán|giá thuê|ký gửi)(?=\s|$)/iu;
/** Đoạn URL là đặc điểm / mức giá (gia-re, view-bien…), không phải nơi hay loại hình */
const laTruc = (d: string) => !!(trucCua("ban", d) || trucCua("thue", d));
const coSlug = (chu: string, slug: string) => `-${slugKhuVuc(chu)}-`.includes(`-${slug}-`);

/** Nơi của trang = đoạn URL sâu nhất không phải loại hình / đặc điểm; chữ lấy đúng như anh ghi trong seed, Title ("Hòa Xuân", "FPT Plaza") */
function noiCuaUrl(doan: string[], chu: string[]): string {
  for (const d of [...doan].reverse()) {
    if (laTruc(d)) continue;
    const slug = d.replace(/^(phuong|xa|dac-khu)-/, "");
    const thay = chu.map((x) => doanTheoSlug(x, slug)).filter((x): x is string => !!x);
    const laNoi = slug !== d || THANH_PHO.some((t) => t.slug === slug); // phường / xã / thành phố: anh gõ chữ thường vẫn là nơi
    const noi = thay.find((x) => (laNoi ? /\p{Lu}/u.test(x) : !laChuThuong(x) || x.includes("-"))) ?? timKhuVuc(slug)?.name ?? (laNoi ? thay[0] : undefined); // còn lại chữ thường = đặc điểm, bỏ qua
    if (noi) return noi;
    const tinh = doan.map(timKhuVuc).find(Boolean)?.name; // trang phường / xã mới mở, anh chưa ghi seed, Title → tên lấy từ danh mục phường / xã
    const ph = tinh && slug !== d ? wardsOfNew(tinh).find((w) => slugKhuVuc(w) === d) : undefined;
    if (ph) return ph.replace(/^(Phường|Xã|Đặc khu) /, "");
  }
  return "";
}

/** Câu có chứa tên phường / thành phố / dự án đã có trang trên Admin */
let noiTrang: { n: number; s: string[] } | null = null;
function tenNoiCoTrang(slug: string): boolean {
  const tat = tatCaTuKhoaTrang();
  if (noiTrang?.n !== phienBanTuKhoa()) noiTrang = { n: phienBanTuKhoa(), s: [...new Set(tat.flatMap(([u]) => u.split("/").slice(3)).filter((d) => !laTruc(d)).map((d) => d.replace(/^(phuong|xa|dac-khu)-/, "")))] };
  return noiTrang.s.some((x) => x.length > 3 && coSlug(slug, x));
}

export function ghepCauLongtail(url: string, { ds, title = "", loi = "" }: DongTuTrang): { goc: string; cau: string }[] {
  // Trang Dự án, Tin tức, Giá, Điểm tin: câu anh ghi là câu đủ ("dự án ở nha trang") → giữ nguyên văn; chỉ câu ghi riêng đặc điểm mới ghép với Seed
  if (!/^\/(mua-ban|cho-thue)\//.test(url)) return ds.map((goc) => ({ goc, cau: loi && goc !== loi && LA_DAC_DIEM.test(goc) && !CO_LOAI.test(goc) ? `${loi} ${goc}` : goc }));
  const thue = url.startsWith("/cho-thue"), doan = url.split("/").filter(Boolean).slice(1);
  const cat = findCategory(danhMuc(thue ? "thue" : "ban"), doan[0] ?? "");
  const noi = noiCuaUrl(doan.slice(cat ? 1 : 0), [loi, title, ...ds]);
  if (!noi) return ds.map((goc) => ({ goc, cau: goc }));
  const slugNoi = slugKhuVuc(noi);
  const laDuAn = !doan.some((x) => x.endsWith(`-${slugNoi}`)) && !timKhuVuc(slugNoi) && !THANH_PHO.some((t) => t.slug === slugNoi);

  // SEED = câu seed đầu tiên anh ghi có loại hình; thiếu nơi thì web thêm nơi; không ghi seed → loại hình của URL + nơi
  const anhGhi = [loi, ds[0] ?? ""].find((x) => CO_LOAI.test(x) && !LA_DAC_DIEM.test(x.replace(CO_LOAI, "").trim()));
  const tenLoai = cat ? cat.label.toLocaleLowerCase("vi").replace("căn hộ chung cư", "căn hộ") : "nhà đất";
  const du = !anhGhi ? `${thue ? "cho thuê " : ""}${tenLoai} ${noi}` : coSlug(anhGhi, slugNoi) ? anhGhi : `${anhGhi.replace(/\s+(tại|ở)\s+.*$/i, "")} ${noi}`;
  const seed = thue ? du : du.replace(BO_MUC, ""); // trang bán: người đọc và Google tự hiểu là mua bán
  const loaiSeed = seed.slice(0, seed.toLocaleLowerCase("vi").indexOf(noi.toLocaleLowerCase("vi"))).trim().replace(/\s+(tại|ở)$/i, ""); // phần seed đứng trước nơi

  const ghep = (goc: string): string => {
    let c = goc.trim().replace(/^thue /i, "thuê ").replace(/\s+/g, " ").replace(/(^|\s)(\S+)\s+\2(?=\s|$)/giu, "$1$2"); // "nhà đất đất biển" → "nhà đất biển"
    if (thue && /^cho thuê /i.test(c) && !CO_LOAI.test(c.slice(9))) c = c.slice(9); // "cho thuê theo tháng" → "theo tháng" (seed đã có chữ cho thuê)
    const loai = CO_LOAI.exec(c)?.[0], dau = DAU_CAU.exec(c)?.[0];
    // loại hình nằm giữa câu ("dự án căn hộ Quy Nhơn", "tìm nhà cho thuê tại Đà Nẵng"): câu đã đủ nghĩa, không gắn thêm loại hình ở đầu
    const loaiGiua = !loai && !dau && !LA_DAC_DIEM.test(c) && /^(tìm|hội|dự án) |(^| )(nhà đất|căn hộ|chung cư|đất nền|bất động sản|cho thuê nhà)(?= |$)/iu.test(c);
    if (loaiGiua) return coSlug(c, slugNoi) ? c : `${c} ${noi}`;
    if (coSlug(c, slugNoi)) return loai || dau ? c : `${loaiSeed} ${c.replace(BO_MUC, "")}`.trim(); // đã có nơi
    if (dau) { // "bảng giá cập nhật" → "bảng giá căn hộ FPT Plaza cập nhật"
      const sau = c.slice(dau.length).trim();
      return CO_LOAI.test(sau) ? `${c} ${noi}` : `${dau} ${seed.replace(BO_MUC, "")} ${sau}`.trim();
    }
    if (loai && !/^giá (từ|dưới|trên|rẻ|tốt|\d)/i.test(c)) { // loại hình + tên khu + [nơi] + đặc điểm
      const w = c.split(" "), dauDacDiem = w.findIndex((_, k) => k >= loai.trim().split(" ").length && !/^\d+$/.test(w[k - 1]) && LA_DAC_DIEM.test(w.slice(k).join(" "))); // "nhà 2 tầng" đi liền nhau
      const k = dauDacDiem < 0 || /^căn (?!hộ)/i.test(c) ? w.length : dauDacDiem; // "căn 2 phòng ngủ", "căn góc" đi liền nhau
      const cau = [...w.slice(0, k), noi, ...w.slice(k)].join(" ");
      return thue && !/thuê/i.test(cau) ? `cho thuê ${cau}` : cau;
    }
    // đặc điểm mới anh tự ghi (cụm chữ thường có dấu, từ 3 chữ, không phải tên nơi / dự án đã có trang) → đứng sau nơi như mọi đặc điểm
    const dacDiemMoi = laChuThuong(c) && /[^\x00-\x7F]/.test(c) && c.split(" ").length >= 3 && !tenNoiCoTrang(slugKhuVuc(c));
    return LA_DAC_DIEM.test(c) || laDuAn || dacDiemMoi ? `${seed} ${c}` : `${loaiSeed} ${c} ${noi}`; // đặc điểm đứng sau nơi · tên khu đứng trước nơi
  };
  // CHỐNG TRÙNG GIỮA TRANG CHUNG VÀ TRANG ĐẶC ĐIỂM (anh 17/12/2026): trang có đuôi đặc điểm (/gia-re, /ven-bien, /chinh-chu…) thì câu chỉ ghi loại hình /
  // khu cũng mang đặc điểm của trang: "đất nền" ở /mua-ban/da-nang/gia-re → "đất nền Đà Nẵng giá rẻ" (trang chung: "đất nền Đà Nẵng").
  // Câu đã có đặc điểm khác, câu anh ghi đủ nơi → giữ nguyên.
  const cuoi = doan[doan.length - 1];
  const duoi = laTruc(cuoi) ? ds.find((x) => slugKhuVuc(x) === cuoi)?.trim() ?? DUOI_CHU[cuoi] ?? "" : "";
  const coDacDiem = (c: string) => c.split(" ").some((_, k, w) => LA_DAC_DIEM.test(w.slice(k).join(" ")));
  const theoTrang = (goc: string, cau: string) => (!duoi || coSlug(goc, slugNoi) || DAU_CAU.test(goc) || coDacDiem(goc.trim()) || coSlug(cau, cuoi) ? cau : `${cau} ${duoi}`);
  // câu anh ghi không dấu đã có nơi ("thue nha nguyen can da nang") giữ nguyên văn · ghép xong lặp tên liền nhau ("Mường Thanh Mường Thanh") thì bỏ một
  const gon = (c: string) => c.replace(/(^|\s)(\S+(?:\s+\S+){1,3})\s+\2(?=\s|$)/giu, "$1$2").replace(/(^|\s)(căn hộ|nhà đất|giá rẻ)\s+\2(?=\s|$)/giu, "$1$2");
  return ds.map((goc) => ({ goc, cau: !/[^\x00-\x7F]/.test(goc) && /(^| )(nha|dat|can ho|chung cu|thue|mua ban|bat dong san)( |$)/i.test(goc) && coSlug(goc, slugNoi) ? goc : gon(theoTrang(goc, ghep(goc))) }));
}
// Ý riêng của Title → cách xếp tin của đúng trang đó (filters.nhomTrang)
const CHU_CHUNG = new Set("mua ban cho thue can tai o gia re tot tu duoi ty trieu nha dat nen du an bat dong san bds can ho chung cu rieng nguyen mat pho tien tang lien ke biet thu villa shophouse thuong mai condotel kho xuong bai bang van phong tro lau dai moi nhat va view ven gan bien chinh chu kdt khu do thi city thang dich vu tp thanh pho".split(" "));
export function nhomTrangCua(dk: DieuKien): Partial<Filters> {
  const url = duongDan(dk), t = tuKhoaCuaTrang(url);
  if (!t) return {};
  const coSan = new Set([...url.split(/[/-]/), ...slugKhuVuc(`${tieuDe(dk)} ${dk.tinh.name} ${oldNamesOf(dk.tinh.name).join(" ")}`).split("-")]);
  // cụm từ 2 chữ liền nhau trong Title mà URL không có ("cao cấp", "Phú Thủy"); chữ chung, tháng / năm không tính
  const uu: string[] = [];
  let cum: string[] = [];
  for (const w of [...slugKhuVuc((t.title ?? "").replace(/T?\d{1,2}\/\d{4}/g, " ")).split("-"), ""]) {
    if (w && !coSan.has(w) && !CHU_CHUNG.has(w) && !/^t?\d+$/.test(w)) { cum.push(w); continue; }
    if (cum.length >= 2) uu.push(cum.join("-"));
    cum = [];
  }
  // TITLE LÀ CHUẨN: Title ghi "giá rẻ" mà URL là trang chung (vd /mua-ban/dat/da-nang "Mua bán đất Đà Nẵng giá rẻ") → tin xếp theo giá như trang giá rẻ
  const loc = boLocCua(dk).dacDiem ?? [];
  return { nhomTrang: { uu }, ...(!dk.dacDiem && !loc.includes("giá rẻ") && coGiaRe(url) ? { dacDiem: ["giá rẻ", ...loc] } : {}) };
}
export function tuKhoaTrang(path: string, tin: Listing[]): TuKhoaTrang[] {
  // bản Admin nạp (sheet "Kế hoạch") thắng bản trong mã: câu của chính trang + câu của các trang đích chưa mở gom về trang này
  const tat = tatCaTuKhoaTrang();
  const ds = tat.length ? [...new Map(tat.filter(([u]) => u === path || trangGom(u, tin) === path).flatMap(([u, x]) => ghepCauLongtail(u, x)).map((c) => [c.cau.toLowerCase(), c])).values()] : null;
  const n = ds ? { longtail: ds } : { longtail: (NHOM_DAY.get(path)?.longtail ?? []).map((c) => ({ goc: c, cau: c })) };
  if (!n.longtail.length) return [];
  const mo = new Set(trangIndex(tin).map((p) => p.path));
  const boDau = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return n.longtail.map(({ goc: c, cau: day }) => {
    const cau = day.charAt(0).toLocaleUpperCase("vi") + day.slice(1);
    const thu: string[] = [];
    if (/giá rẻ|\brẻ\b/.test(c)) thu.push(`${path}/${GIA_RE_SLUG}`);
    if (/gần biển|ven biển|sát biển/.test(c)) thu.push(`${path}/gan-bien`);
    if (/view biển|hướng biển/.test(c)) thu.push(`${path}/view-bien`);
    if (/bán gấp|cần bán gấp/.test(c)) thu.push(`${path}/can-ban-gap`);
    if (/giảm giá|giá giảm|giảm mạnh/.test(c)) thu.push(`${path}/giam-gia-manh`);
    if (/chính chủ/.test(c)) thu.push(`${path}/chinh-chu`);
    if (/nguyên căn/.test(c)) thu.push(`${path}/nguyen-can`);
    if (/hồ bơi/.test(c)) thu.push(`${path}/co-ho-boi`);
    if (/full nội thất|đầy đủ nội thất/.test(c)) thu.push(`${path}/full-noi-that`);
    const g = c.match(/dưới\s*(\d+)\s*(tỷ|triệu)/);
    if (g) thu.push(`${path}/gia-duoi-${g[1]}-${g[2] === "tỷ" ? "ty" : "trieu"}`);
    // phường / nơi: thử từng cụm 1–3 chữ cuối câu thành slug phường
    const chu = c.split(" ");
    for (let k = 1; k <= 3 && k <= chu.length; k++) thu.push(`${path}/phuong-${boDau(chu.slice(-k).join(" "))}`, `${path}/xa-${boDau(chu.slice(-k).join(" "))}`);
    const href = thu.find((h) => mo.has(h));
    return href ? { cau, href } : { cau };
  });
}
