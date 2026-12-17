// Tuỳ chọn bộ lọc dùng chung cho Hero, trang danh sách & tìm kiếm.
// 👉 Thêm/bớt loại hình hoặc mức giá tại đây — toàn bộ bộ lọc tự cập nhật.

import { tierRank } from "./packages";
import { tenTinhTuongDuong, chuanTen, chuanTenCap, newProvinceOf, oldNamesOf, phuongMoiCuaQuan, choCuCua } from "./locations";
import { dungODienTichXayDung, dienTichSanThat, oLoaiCon } from "./listingSpec";
import { docSo } from "@/lib/docSo";
import { tinThuocDuAn } from "@/lib/duAnTen";

// ═══════════════════════════════════════════════════════════════════════════
// LOẠI HÌNH (sản phẩm) PHÂN THEO MỤC ĐÍCH — chuẩn Brief + Kế hoạch V3.
// Mọi tin do thành viên (người bán/môi giới) đăng, phân theo MỤC ĐÍCH:
//   • "ban"  = Mua bán  → danh mục saleTypeGroups
//   • "thue" = Cho thuê → danh mục rentTypeGroups (có Văn phòng, Mặt bằng,
//              Phòng trọ, Căn hộ dịch vụ… — KHÔNG có ở mua bán)
// ═══════════════════════════════════════════════════════════════════════════
type TypeGroup = { label: string; items: string[] };

// ⛔ MỘT NGUỒN CẤU TRÚC (chuẩn thống nhất 17/10/2026, KE-HOACH-AIRBNB mục 2a): 5 nhóm chuẩn mỗi mục đích.
// Form đăng tin (khách + admin), bộ lọc, hàng nhóm trang chủ, trang cấp, tệp mẫu Cowork cùng đọc đây.
// Tên loại hình bên trong (items) KHÔNG đổi — tin cũ và tệp nhập CSV vẫn khớp.
// MUA BÁN
export const saleTypeGroups: TypeGroup[] = [
  // "Căn hộ dịch vụ" bán: bổ sung cho đủ như Batdongsan ("Bán chung cư mini, căn hộ dịch vụ") — chủ dự án 30/10/2026 "cái chưa có thì bổ sung vào"
  // Condotel = loại con của Căn hộ chung cư, cả Mua bán lẫn Cho thuê (anh 10/12/2026) — trước nằm ở BĐS nghỉ dưỡng
  { label: "Căn hộ, chung cư", items: ["Căn hộ", "Chung cư", "Căn hộ dịch vụ", "Condotel"] }, // tên nhóm = tên cha trên menu (chủ dự án 29/10/2026)
  { label: "Nhà", items: ["Nhà riêng", "Nhà mặt phố", "Nhà biệt thự / Liền kề", "Shophouse / Nhà phố thương mại"] },
  // "Đất khác" = mọi loại đất ngoài đất nền (nông nghiệp, vườn, trang trại…) — chủ dự án 30/10/2026; trước là "Đất nông nghiệp"
  { label: "Đất", items: ["Đất khác", "Đất nền / Đất nền dự án"] }, // thứ tự = form đăng tin: Đất · Đất nền (07/11/2026)
  // "Trang trại / Khu nghỉ dưỡng" (D18) tách thành "Homestay / Farmstay" + "Khu nghỉ dưỡng" (chủ dự án 29/10/2026, D24)
  { label: "BĐS nghỉ dưỡng", items: ["Villa / Biệt thự biển", "Homestay / Farmstay", "Khu nghỉ dưỡng"] },
  { label: "BĐS công nghiệp", items: ["Đất công nghiệp", "Kho / Nhà xưởng"] },
  { label: "Khác", items: ["Bất động sản khác"] },
];

// CHO THUÊ
export const rentTypeGroups: TypeGroup[] = [
  { label: "Căn hộ, chung cư", items: ["Căn hộ", "Chung cư", "Căn hộ dịch vụ", "Condotel"] },
  { label: "Nhà", items: ["Nhà riêng", "Nhà mặt phố", "Nhà phố thương mại", "Biệt thự / Liền kề"] },
  // Cho thuê ĐẤT (anh 12/11/2026: "Việt Nam vẫn cho thuê đất") — cùng loại hình với Mua bán: Đất · Đất nền · Đất nền dự án
  { label: "Đất", items: ["Đất khác", "Đất nền / Đất nền dự án"] },
  { label: "Phòng trọ", items: ["Nhà trọ / Phòng trọ"] },
  { label: "Văn phòng, mặt bằng", items: ["Văn phòng", "Mặt bằng / Cửa hàng bán lẻ"] },
  { label: "BĐS nghỉ dưỡng", items: ["Homestay / Farmstay"] },
  { label: "BĐS công nghiệp", items: ["Thuê đất / Nhà xưởng / Kho bãi"] },
  { label: "Khác", items: ["Bất động sản khác"] },
];

// TÊN HIỆN của loại hình (chủ dự án 30/10/2026): giá trị lưu có dấu "/" (tên nội bộ, tin cũ + tệp nhập khớp) → chữ hiện cho khách
// theo đúng kiểu menu: "Đất nền / Đất nền dự án" → "Đất nền, đất nền dự án". Form khách, form admin, trang tin cùng dùng.
export function tenLoaiHinh(type?: string | null): string {
  return (type ?? "").split(/\s*\/\s*/).map((s, i) => (i ? s.charAt(0).toLowerCase() + s.slice(1) : s)).join(", ");
}

// NHÓM CHA của loại hình = menu cha (chủ dự án 30/10/2026: "Loại hình BĐS sẽ là menu CHA trong tin") — "Khác" hiện đủ chữ.
export function nhomCuaLoaiHinh(type: string | null | undefined, purpose?: string | null): string {
  const g = typeGroupsFor(purpose === "thue" ? "thue" : "ban").find((x) => x.items.includes(type ?? ""));
  return !g ? tenLoaiHinh(type) : g.label === "Khác" ? "Bất động sản khác" : g.label;
}

// Loại con LẶP cha: mọi chữ của nó đã có trong tên nhóm cha ("Căn hộ chung cư" dưới "Căn hộ, chung cư") → không hiện dòng loại con.
// Chữ khách tự ghi ("Khác — tự ghi") khác cha thì vẫn hiện nguyên văn.
export function lapCha(v: string | null | undefined, type: string | null | undefined, purpose?: string | null): boolean {
  const cha = new Set(normalizeVi(nhomCuaLoaiHinh(type, purpose)).split(/[^a-z0-9]+/).filter(Boolean));
  const chu = normalizeVi(v ?? "").split(/[^a-z0-9]+/).filter(Boolean);
  return chu.length > 0 && chu.every((w) => cha.has(w));
}

// LOẠI CON QUYẾT ĐỊNH LOẠI HÌNH trong cùng mục cha (cây cha – con, 31/10/2026). Loại con không có trong danh sách của loại hình đang
// ghi mà là tên / loại con của ĐÚNG MỘT loại hình anh em → trả loại hình đó + tên loại con chuẩn của nó; không thì null (giữ nguyên).
// Gốc lỗi: cây đổi 30/10 ("Căn hộ dịch vụ" tách thành loại hình riêng) mà tin cũ còn "Căn hộ · Căn hộ dịch vụ"; tệp nạp ghi
// "Chung cư" cho căn Penthouse, Studio (loại con của "Căn hộ"). Nạp hàng loạt dùng hàm này.
export function loaiHinhTheoLoaiCon(type: string, purpose: string | null | undefined, loaiCon: string | null | undefined): { type: string; loaiCon: string } | null {
  const v = (loaiCon ?? "").trim().toLowerCase();
  if (!v) return null;
  const md = purpose === "thue" ? "thue" : "ban";
  const coTrong = (t: string) => oLoaiCon(t, md)?.options?.find((x) => x.toLowerCase() === v);
  if (coTrong(type)) return null;
  const nhom = typeGroupsFor(md).find((g) => g.items.includes(type));
  const anhEm = (nhom?.items ?? []).filter((t) => t !== type && (t.toLowerCase() === v || coTrong(t)));
  if (anhEm.length !== 1) return null;
  return { type: anhEm[0], loaiCon: coTrong(anhEm[0]) ?? "" };
}

// Chọn bộ danh mục theo mục đích (dùng cho FilterBar trên từng trang)
export function typeGroupsFor(purpose: "ban" | "thue"): TypeGroup[] {
  return purpose === "thue" ? rentTypeGroups : saleTypeGroups;
}

// Mặc định = mua bán (giữ tương thích nơi chưa truyền purpose)
export const propertyTypeGroups: TypeGroup[] = saleTypeGroups;

// Danh sách phẳng (gộp cả 2 mục đích, không trùng) — cho autocomplete loại hình
export const propertyTypeOptions: string[] = [
  ...new Set([...saleTypeGroups, ...rentTypeGroups].flatMap((g) => g.items)),
];

// Mức giá — bounds tính theo TỶ đồng (max = null nghĩa là không giới hạn trên)
export type PriceRange = { label: string; min: number; max: number | null };

export const priceRanges: PriceRange[] = [
  { label: "Dưới 500 triệu", min: 0, max: 0.5 },
  { label: "500 - 800 triệu", min: 0.5, max: 0.8 },
  { label: "800 triệu - 1 tỷ", min: 0.8, max: 1 },
  { label: "1 - 2 tỷ", min: 1, max: 2 },
  { label: "2 - 3 tỷ", min: 2, max: 3 },
  { label: "3 - 5 tỷ", min: 3, max: 5 },
  { label: "5 - 7 tỷ", min: 5, max: 7 },
  { label: "7 - 10 tỷ", min: 7, max: 10 },
  { label: "10 - 20 tỷ", min: 10, max: 20 },
  { label: "20 - 30 tỷ", min: 20, max: 30 },
  { label: "Trên 30 tỷ", min: 30, max: null },
];

export const priceRangeLabels: string[] = priceRanges.map((r) => r.label);

// Mức giá CHO THUÊ — tính theo TRIỆU/THÁNG (bounds quy về đơn vị tỷ để dùng chung
// priceToTy: "18 triệu/tháng" → 0.018). Dùng cho sidebar trang /cho-thue.
export const rentPriceRanges: PriceRange[] = [
  { label: "Dưới 3 triệu", min: 0, max: 0.003 },
  { label: "3 - 5 triệu", min: 0.003, max: 0.005 },
  { label: "5 - 10 triệu", min: 0.005, max: 0.01 },
  { label: "10 - 20 triệu", min: 0.01, max: 0.02 },
  { label: "20 - 40 triệu", min: 0.02, max: 0.04 },
  { label: "40 - 70 triệu", min: 0.04, max: 0.07 },
  { label: "70 - 100 triệu", min: 0.07, max: 0.1 },
  { label: "Trên 100 triệu", min: 0.1, max: null },
];

// Chọn bộ mức giá theo mục đích (mua bán = tỷ · cho thuê = triệu/tháng)
export function priceRangesFor(purpose: "ban" | "thue"): PriceRange[] {
  return purpose === "thue" ? rentPriceRanges : priceRanges;
}

// Đổi chuỗi giá "28,5 tỷ" → số tỷ. "Thỏa thuận" → null
export function priceToTy(price: string): number | null {
  // "4,444 tỷ" là 4,444 tỷ, không phải 4.444 tỷ (17/12/2026: tin 4,444 tỷ từng lọt vào nhóm "từ 5 tỷ")
  const n = docSo(price, { nghin3: price.includes("triệu") });
  if (Number.isNaN(n)) return null;
  return price.includes("triệu") ? n / 1000 : n;
}
/** Giá của tin theo TỶ: số gốc trước, chữ hiển thị sau */
const giaTyCua = (l: { price: string; priceVnd?: number | null }) => (l.priceVnd ? l.priceVnd / 1e9 : priceToTy(l.price));

export function priceInRange(ty: number | null, label: string): boolean {
  if (ty === null) return false;
  const r = priceRanges.find((x) => x.label === label);
  if (!r) return true;
  return ty >= r.min && (r.max === null || ty < r.max);
}

// ===== Diện tích (m²) — preset + khoảng tuỳ chỉnh, giống Homedy =====
export type AreaRange = { label: string; min: number; max: number | null };

export const areaRanges: AreaRange[] = [
  { label: "Dưới 30 m²", min: 0, max: 30 },
  { label: "30 - 50 m²", min: 30, max: 50 },
  { label: "50 - 80 m²", min: 50, max: 80 },
  { label: "80 - 100 m²", min: 80, max: 100 },
  { label: "100 - 150 m²", min: 100, max: 150 },
  { label: "150 - 200 m²", min: 150, max: 200 },
  { label: "200 - 300 m²", min: 200, max: 300 },
  { label: "300 - 500 m²", min: 300, max: 500 },
  { label: "Trên 500 m²", min: 500, max: null },
];

// ── DIỆN TÍCH LỚN — CHO THUÊ KHO XƯỞNG / MẶT BẰNG ──────────────────────────
// Kho bãi, nhà xưởng, mặt bằng cho thuê tính bằng NGÀN M² (2.000 · 5.000 m²).
// Dừng bộ lọc ở "Trên 500 m²" thì cả nghìn tin dồn chung một mức, khách không
// lọc được gì. Trang MUA BÁN giữ nguyên bộ mức cũ đã duyệt.
export const areaRangesThue: AreaRange[] = [
  ...areaRanges.slice(0, -1),
  { label: "500 - 1.000 m²", min: 500, max: 1000 },
  { label: "1.000 - 2.000 m²", min: 1000, max: 2000 },
  { label: "2.000 - 5.000 m²", min: 2000, max: 5000 },
  { label: "Trên 5.000 m²", min: 5000, max: null },
];

// Bộ mức diện tích theo mục đích tin — dùng chung cho FilterBar và ListingBrowser
// để hai chỗ không bao giờ lệch nhau.
// ĐẤT (chủ dự án 21/10/2026): lô đất tính từ 100 m² trở lên — dưới 100 · 100–200 · 200–300 · 300–500 · trên 500.
// Áp khi loại hình đang chọn TOÀN là đất (Đất nền, Đất nông nghiệp, Đất công nghiệp, nhóm "Đất").
export const areaRangesDat: AreaRange[] = [
  { label: "Dưới 100 m²", min: 0, max: 100 },
  { label: "100 - 200 m²", min: 100, max: 200 },
  { label: "200 - 300 m²", min: 200, max: 300 },
  { label: "300 - 500 m²", min: 300, max: 500 },
  { label: "Trên 500 m²", min: 500, max: null },
];

export function areaRangesFor(purpose?: string, types: string[] = []): AreaRange[] {
  if (purpose !== "thue" && types.length > 0 && types.every((t) => t.startsWith("Đất"))) return areaRangesDat;
  return purpose === "thue" ? areaRangesThue : areaRanges;
}

// Gộp cả hai bộ — để đọc lại tham số ?dientich= trên URL không trượt mức.
const MOI_MUC_DIEN_TICH: AreaRange[] = [...areaRangesThue, ...areaRanges, ...areaRangesDat];

// Đổi chuỗi diện tích "1.500 m²" → số m² (dấu "." là phân tách hàng nghìn)
export function areaToM2(area: string): number | null {
  const n = docSo(area);
  return Number.isNaN(n) ? null : n;
}

// ===== Phòng ngủ & Hướng nhà =====
export const bedroomOptions = [1, 2, 3, 4, 5]; // 5 = "5+"

// 8 hướng — dùng chung cho bộ lọc và trang chi tiết.
export const directionOptions = ["Đông", "Đông Nam", "Nam", "Tây Nam", "Tây", "Tây Bắc", "Bắc", "Đông Bắc"];

// Hướng suy ra ổn định từ id
export function listingDirection(id: string): string {
  const idx = parseInt(id, 10) || 1;
  return directionOptions[idx % directionOptions.length];
}

// ===== Pháp lý (đặc thù MUA BÁN) & Nội thất (đặc thù CHO THUÊ) =====
// Suy ổn định từ id (giống listingDirection) — sau thay bằng cột thật trong Supabase.
export const legalOptions = ["Sổ đỏ / Sổ hồng", "Hợp đồng mua bán", "Đang chờ sổ"];
export function listingLegal(id: string): string {
  const idx = parseInt(id, 10) || 1;
  return legalOptions[idx % legalOptions.length];
}

export const furnishingOptions = ["Đầy đủ nội thất", "Nội thất cơ bản", "Nội thất trống"];
// Gom cách ghi thật của người đăng về đúng mục bộ lọc
const NHOM_PHAP_LY: Record<string, RegExp> = {
  "Sổ đỏ / Sổ hồng": /sổ\s*(đỏ|hồng)/i, // (18/10/2026: trước đây mất dấu "\" thành "sổs*" — không tin nào khớp)
  "Hợp đồng mua bán": /hợp đồng mua bán/i,
  "Đang chờ sổ": /chờ sổ/i,
};
const NHOM_NOI_THAT: Record<string, RegExp> = {
  "Đầy đủ nội thất": /đầy đủ|cao cấp/i,
  "Nội thất cơ bản": /cơ bản/i,
  "Nội thất trống": /thô|trống/i,
};
const khopNhom = (giaTri: string | undefined, re: RegExp | undefined) => !!giaTri && !!re && re.test(giaTri);

// ── VÒNG 2: ĐỌC NỘI DUNG TIN khi ô dữ liệu để trống (01/11/2026) ──
type CoNoiDung = { title: string; desc?: string; searchText?: string };
/** Nội dung khách viết: tiêu đề + mô tả (+ các ô ghi tự do đã gộp) */
const noiDungTin = (l: CoNoiDung) => `${l.title} ${l.desc ?? ""} ${l.searchText ?? ""}`;
/** "2PN", "2 phòng ngủ", "3 pn" trong nội dung → số phòng ngủ (0 = không ghi) */
function bedsTuNoiDung(l: CoNoiDung): number {
  const m = normalizeVi(noiDungTin(l)).match(/(\d{1,2})\s*(pn|phong ngu)\b/);
  return m ? Number(m[1]) : 0;
}
/** "hướng Đông" trong nội dung — đúng hướng, không lẫn "hướng Đông Nam" khi chọn "Đông" */
function huongTuNoiDung(l: CoNoiDung, huong: string): boolean {
  const h = normalizeVi(huong);
  const nd = ` ${normalizeVi(noiDungTin(l)).replace(/[^a-z0-9]+/g, " ")} `;
  const i = nd.indexOf(` huong ${h} `);
  if (i < 0) return false;
  // hướng một chữ (đông/tây/nam/bắc) mà theo sau là nam/bắc → là hướng ghép, không phải hướng đã chọn
  return h.includes(" ") || !/^(nam|bac) /.test(nd.slice(i + ` huong ${h} `.length));
}
/** Nội thất đọc trong BÀI — chặt hơn ô nội thất (bài hay viết "cao cấp" cho cả căn hộ, không phải nói nội thất) */
const NOI_THAT_TRONG_BAI: Record<string, RegExp> = {
  "Đầy đủ nội thất": /(full|đầy đủ|đủ)\s*nội thất|nội thất\s*(đầy đủ|cao cấp|full)/i,
  "Nội thất cơ bản": /nội thất\s*cơ bản/i,
  "Nội thất trống": /nhà trống|nội thất trống|bàn giao thô/i,
};
/** Các ô Lọc thêm còn trống → điền bằng điều đọc được trong nội dung (cùng luật vòng 2). Dùng khi gửi bản tin RÚT GỌN không kèm nội
 *  dung (bộ lọc tổng trang chủ — goiYTrangChu.tinDem) để trang chủ đếm đúng như trang con. Ô đã ghi giữ nguyên. */
export function oLocThemTuNoiDung(l: CoNoiDung & { beds?: number; huong?: string; phapLy?: string; noiThat?: string }) {
  const nd = noiDungTin(l);
  return {
    beds: l.beds || bedsTuNoiDung(l) || undefined,
    huong: l.huong || [...directionOptions].sort((a, b) => b.length - a.length).find((h) => huongTuNoiDung(l, h)),
    phapLy: l.phapLy || legalOptions.find((o) => NHOM_PHAP_LY[o]?.test(nd)),
    noiThat: l.noiThat || furnishingOptions.find((o) => NOI_THAT_TRONG_BAI[o]?.test(nd)),
  };
}
// ĐỌC NỘI DUNG MỘT LẦN MỖI TIN (chủ dự án 01/11/2026: "logic này tốn máy, chậm web"): nhớ kết quả theo đúng đối tượng tin (bộ nhớ đệm
// tin ở máy chủ giữ cùng đối tượng) — lọc, đếm, thu hẹp sau đó chỉ so ô, nhanh như vòng 1. Tin đổi thật → đối tượng mới → đọc lại.
const ndNho = new WeakMap<object, ReturnType<typeof oLocThemTuNoiDung>>();
function ndCua(l: CoNoiDung & { beds?: number; huong?: string; phapLy?: string; noiThat?: string }) {
  let r = ndNho.get(l);
  if (!r) { r = oLocThemTuNoiDung({ title: l.title, desc: l.desc, searchText: l.searchText }); ndNho.set(l, r); }
  return r;
}
/** Tin khớp bộ lọc NHỜ ĐỌC NỘI DUNG (ô dữ liệu trống) — xếp sau tin khớp đúng ô (smartFilter) */
export function quaNoiDung(l: CoNoiDung & { beds?: number; huong?: string; phapLy?: string; noiThat?: string }, f: Filters): boolean {
  return (!!f.beds && !l.beds) || (!!f.direction && !l.huong) || (!!f.legal && !l.phapLy) || (!!f.furnishing && !l.noiThat);
}

export function listingFurnishing(id: string): string {
  const idx = parseInt(id, 10) || 1;
  return furnishingOptions[(idx + 1) % furnishingOptions.length];
}

// ===== Tin xác thực & Môi giới chuyên nghiệp (toggle kiểu Batdongsan) =====
// Suy ổn định từ id (giống listingDirection) — sau thay bằng cột thật trong Supabase.
export function listingVerified(id: string): boolean {
  const idx = parseInt(id, 10) || 1;
  return idx % 3 !== 0; // ~2/3 tin đã xác thực
}
export function listingProBroker(id: string): boolean {
  const idx = parseInt(id, 10) || 1;
  return idx % 2 === 0; // ~1/2 tin do môi giới chuyên nghiệp đăng
}

// ===== Bộ lọc gộp — dùng chung cho mọi trang =====
// Khu vực ĐA CHỌN (tối đa 5, kiểu Batdongsan): mỗi phần tử là 1 đường dẫn địa giới.
// cu: TỈNH CŨ trùng tên tỉnh mới (Gia Lai cũ ≠ Gia Lai mới đã gộp Bình Định) — chọn ở hệ cũ thì giữ đúng phần cũ đó (07/11/2026)
export type LocationSel = { province: string; district?: string; ward?: string; cu?: boolean };
export const MAX_LOCATIONS = 5;

// ĐẶC ĐIỂM (trường Lọc thêm) — MỘT BẢNG cho cả bộ đọc câu (parseQuery) lẫn trường chọn (07/11/2026, anh: "view biển = các loại khác trong
// Lọc thêm = phải đọc được"). Thêm đặc điểm mới: thêm MỘT dòng ở đây là ô tìm đọc được, Lọc thêm có nút, lọc tin, địa chỉ trang đều theo.
// [nhãn, các cách gõ không dấu]
export const DAC_DIEM: [string, string[]][] = [
  // NHÓM BIỂN gom một nút = hợp các trang biển (pseo.DAC_DIEM gan-bien · view-bien · ven-bien · truc-dien-bien) — thêm "cách biển", "nhìn biển" (10/12/2026)
  ["view biển", ["view bien", "huong bien", "gan bien", "sat bien", "mat bien", "ven bien", "truc dien bien", "nhin bien"]],
  ["view sông", ["view song", "ven song", "mat song", "song han", "view song han"]],
  ["mới xây", ["moi xay", "moi 100", "xay moi", "moi hoan thien", "nha moi"]],
  ["full nội thất", ["full noi that", "day du noi that", "noi that cao cap", "co noi that"]],
  // "chính chủ" là người đăng (chủ nhà tự bán), không phải pháp lý — bỏ khỏi đây để không ép vào trường sổ hồng (21/10/2026)
  ["sổ hồng", ["so hong", "so do", "so hong rieng", "so hong lau dai", "so rieng", "phap ly ro rang", "phap ly day du", "day du phap ly", "da co so", "co so san", "san so", "so huu lau dai"]],
  ["hẻm ô tô", ["o to", "hem o to", "oto vao nha", "duong rong"]],
  ["gần trường", ["gan truong hoc", "gan truong", "truong hoc", "gan truong dai hoc", "gan dai hoc"]],
  ["gần chợ", ["gan cho", "sieu thi"]],
  ["trung tâm", ["trung tam", "gan trung tam"]],
  // ĐẶC ĐIỂM CỦA TRANG URL CÒN THIẾU NÚT (anh 10/12/2026: "bộ lọc thêm thiếu cái gì thì thêm cái đó" · "sắp xếp kết quả cho đúng"): mỗi trang
  // đặc điểm (pseo.DAC_DIEM) đi qua đúng một nút Lọc thêm — trang URL và bộ lọc ra cùng bộ tin. Chữ khớp = chữ trang URL dò trong tin.
  ["chính chủ", ["chinh chu"]],
  ["nguyên căn", ["nguyen can"]],
  ["hồ bơi", ["ho boi", "be boi", "co ho boi"]],
  ["studio", ["studio", "can ho mini", "chung cu mini"]],
  // ĐẶC ĐIỂM NGƯỜI DÙNG HAY GÕ (anh 17/12/2026: "các đặc điểm tôi đã ghi trong longtail đó là cách người dùng gõ, phải hiểu được" · "cần có
  // thì bổ sung luôn") — lấy từ longtail Admin; cách viết khác của cùng một ý nằm chung dòng. Không dùng chữ bỏ dấu dễ lẫn ("kiet" ~ Võ Văn Kiệt,
  // "o ngay" ~ "ở ngay trung tâm", "co so" ~ cơ sở).
  ["căn góc", ["can goc", "lo goc", "goc 2 mat tien", "2 mat tien", "hai mat tien", "goc hai mat tien", "2mt"]],
  ["kiệt hẻm", ["kiet hem", "hem ngo", "nha kiet", "nha trong hem", "trong kiet", "trong hem", "hem rong", "kiet rong", "hem thong", "kiet thong"]],
  ["kinh doanh tốt", ["thuan tien kinh doanh", "tien kinh doanh", "kinh doanh", "dong tien tot", "dong tien", "khai thac cho thue", "dang cho thue", "khach thue on dinh", "sinh loi"]],
  ["view pháo hoa", ["view xem phao hoa", "phao hoa", "view cau rong", "view cau", "cau rong", "view thanh pho"]],
  ["gần công viên", ["view cong vien", "cong vien", "vet cay xanh"]],
  ["gần sân bay", ["san bay"]],
  ["tầng cao", ["tang cao"]],
  ["sân vườn", ["san vuon", "nha vuon"]],
  ["chỗ đậu xe", ["cho dau xe", "cho do xe", "cho de xe", "bai do xe", "bai dau xe", "gara", "ham xe", "san dau o to", "san dau xe"]],
  ["đầy đủ tiện ích", ["day du tien ich", "tien ich day du", "du tien ich", "tien ich noi khu", "full tien ich"]],
  ["khu dân cư", ["dan cu", "dan tri cao", "khu sam uat", "khu van minh", "khu yen tinh"]],
  ["vào ở ngay", ["vao o ngay", "don vao o", "nhan nha ngay", "o lien", "san sang o"]],
  ["nuôi thú cưng", ["thu cung", "nuoi cho meo"]],
  // GIÁ RẺ (luật 18/10/2026): KHÔNG dò chữ trong tin — là 1/3 số tin GIÁ THẤP NHẤT trong các tin đúng loại hình + khu vực khách tìm;
  // locDanhSach tính phân khúc và xếp tin rẻ lên đầu (coDacDiem luôn nhận để không loại tin)
  ["giá rẻ", ["gia re", "re nhat", "gia tot", "giam gia manh", "gia giam manh", "giam gia", "gia giam", "giam manh", "ngot bank", "ha gia", "cat lo", "ban gap", "can gap", "gap", "ban nhanh", "ngop", "ngop bank", "duoi gia thi truong"]],
];
/** Đặc điểm có nút trong Lọc thêm — "sổ hồng", "full nội thất" đã có trường riêng (Pháp lý · Nội thất) */
export const dacDiemOptions = DAC_DIEM.map(([n]) => n).filter((n) => n !== "sổ hồng" && n !== "full nội thất");
/** TẦNG 3 CO GIÃN THEO LOẠI HÌNH (tài liệu "Hệ thống bộ lọc thông minh đa tầng"): đặc điểm không hợp loại đang chọn thì không hiện —
 *  đất không có "mới xây", căn hộ không có "hẻm ô tô". Chưa chọn loại = hiện đủ. Đặc điểm đang chọn luôn hiện để bỏ được. */
export function dacDiemChoLoai(types: string[], dangChon: string[] = []): string[] {
  const n = types.map((t) => normalizeVi(t));
  const laDat = n.length > 0 && n.every((t) => t.startsWith("dat"));
  const laCanHo = n.length > 0 && n.every((t) => /can ho|chung cu|condotel|officetel|penthouse|duplex|studio/.test(t));
  return dacDiemOptions.filter((d) => dangChon.includes(d) || !((laDat && KHONG_CO_O_DAT.has(d)) || (laCanHo && KHONG_CO_O_CAN_HO.has(d))));
}
const KHONG_CO_O_DAT = new Set(["mới xây", "tầng cao", "sân vườn", "chỗ đậu xe", "vào ở ngay", "nuôi thú cưng", "hồ bơi", "studio", "nguyên căn"]);
const KHONG_CO_O_CAN_HO = new Set(["hẻm ô tô", "kiệt hẻm", "sân vườn"]);
const tuKhoaDD = new Map(DAC_DIEM);
/** Tin có đặc điểm này không — đọc tiêu đề + mô tả + các ô ghi tự do */
/** "CÁCH BIỂN …" CHỈ LÀ GẦN BIỂN KHI TRONG 1 KM (anh 10/12/2026: nhóm biển "quá rộng" — "cách biển Mỹ Khê 4 km" không phải gần biển). Không ghi số
 *  ("cách biển vài bước") vẫn tính. MỘT luật cho trang URL (pseo gần biển), nút Lọc thêm "view biển" và cách xếp tin trang biển. */
export function cachBienGan(text: string): boolean {
  // lọc nhanh (một lượt dò, không tạo chuỗi mới) — hàm chạy cho mọi tin × mọi trang lúc dựng web
  if (!/cách\s+(?:bãi\s+)?biển/i.test(text)) return false;
  const t = text.toLowerCase();
  for (const m of t.matchAll(/cách\s+(?:bãi\s+)?biển([^.;\n]{0,25})/g)) {
    const so = /(\d+(?:[.,]\d+)?)\s*(km|m\b|mét)/.exec(m[1]);
    if (!so) return true;
    const met = parseFloat(so[1].replace(",", ".")) * (so[2] === "km" ? 1000 : 1);
    if (met <= 1000) return true;
  }
  return false;
}
export function coDacDiem(l: { title: string; desc?: string; searchText?: string }, nhan: string): boolean {
  if (nhan === "giá rẻ") return true; // phân khúc giá — locDanhSach xử lý, không phải chữ trong tin
  if (nhan === "view biển" && cachBienGan(`${l.title} ${l.desc ?? ""}`)) return true;
  const nd = ` ${normalizeVi(`${l.title} ${l.desc ?? ""} ${l.searchText ?? ""}`).replace(/[^a-z0-9]+/g, " ")} `;
  return (tuKhoaDD.get(nhan) ?? [normalizeVi(nhan)]).some((k) => nd.includes(` ${k} `));
}

export type Filters = {
  locations: LocationSel[]; // đa khu vực (OR giữa các phần tử); rỗng = toàn quốc
  project: string;          // tên dự án (rỗng = mọi dự án)
  types: string[]; // chọn nhiều loại hình
  priceMin: number | null; // tỷ
  priceMax: number | null; // tỷ
  areaMin: number | null; // m²
  areaMax: number | null; // m²
  beds: number; // 0 = bất kỳ, 5 = 5+
  direction: string;
  legal: string;       // pháp lý — đặc thù MUA BÁN
  furnishing: string;  // nội thất — đặc thù CHO THUÊ
  verified: boolean;   // chỉ tin đã xác thực (toggle kiểu Batdongsan)
  broker: boolean;     // chỉ tin của môi giới chuyên nghiệp (toggle)
  dacDiem?: string[];  // đặc điểm (Lọc thêm) — nhãn trong dacDiemOptions, tin phải có ĐỦ
  /** Đặc điểm RIÊNG của trang pSEO trong nhóm chung (vd "trực diện biển" trong nhóm "view biển") — không lọc thêm, chỉ xếp tin ghi đúng
   *  đặc điểm đó lên trước (anh 10/12/2026: "phân nhóm từ khoá theo từng đặc điểm ngoài nhóm chung để hiển thị kết quả chuẩn xác") */
  dacDiemTrang?: string;
  /** Trang ĐANG TOP (anh 10/12/2026: "trang đã có top để nguyên, tôi chỉ việc bổ sung thêm từ khoá") — xếp tin y như trước 10/12/2026:
   *  không áp luật giá rẻ 7 ngày, xếp theo đặc điểm, thêm tin liên quan cho trang ít tin */
  giuThuTu?: boolean;
  /** Trang dự án: phường / xã của dự án — dự án chưa có tin thì tin phường / xã này lên trước (anh 17/12/2026) */
  noiDuAn?: { duAn: string; province: string; ward: string };
  /** Trang anh tạo ở Admin (anh 17/12/2026: "kết quả khác nhau theo câu seed và Title"): `uu` = ý riêng của Title mà URL không có
   *  ("cao cấp", "Diên Điền") → tin ghi đúng ý đó lên trước */
  nhomTrang?: { uu: string[] };
  keyword: string;
  // TRƯỜNG RIÊNG MỤC DỰ ÁN (chủ dự án 01/11/2026: bộ lọc chung, bổ sung cho dự án các trường theo chuẩn tra cứu dự án) — không bắt
  // buộc, Mua bán / Cho thuê không dùng: loaiDuAn = slug nhóm loại hình dự án (projectCategories), tinhTrang, chuDauTu = tên chủ đầu tư
  loaiDuAn?: string[];
  tinhTrang?: string;
  chuDauTu?: string;
};

// Nhãn hiển thị 1 khu vực: ưu tiên cấp sâu nhất (phường → quận → tỉnh).
export function locationLabel(l: LocationSel): string {
  return l.ward || l.district || l.province;
}

// So khớp 2 khu vực (để tránh thêm trùng vào danh sách đa chọn).
export function sameLocation(a: LocationSel, b: LocationSel): boolean {
  return a.province === b.province && (a.district ?? "") === (b.district ?? "") && (a.ward ?? "") === (b.ward ?? "") && !!a.cu === !!b.cu;
}

export function emptyFilters(): Filters {
  return {
    locations: [],
    project: "",
    types: [],
    priceMin: null, priceMax: null,
    areaMin: null, areaMax: null,
    beds: 0, direction: "",
    legal: "", furnishing: "",
    verified: false, broker: false,
    keyword: "",
  };
}

// Khởi tạo bộ lọc từ query string (link từ Hero, khu vực, v.v.)
export function filtersFromParams(params: URLSearchParams): Filters {
  const f = emptyFilters();
  // Đa khu vực: kv=Tỉnh/Quận/Phường;Tỉnh2/... — ưu tiên; fallback tinh/quan/phuong (link cũ).
  const kv = params.get("kv");
  if (kv) {
    f.locations = kv
      .split(";")
      .map((s) => s.split("/").map((x) => x.trim()))
      .filter((a) => a[0])
      // PHƯỜNG/XÃ KHÔNG QUẬN (hệ mới 2 cấp) ghi "Tỉnh//Phường"; link cũ ghi "Tỉnh/Phường X" (2 phần, phần 2 có chữ cấp phường/xã) → vẫn là
      // PHƯỜNG, không phải quận (anh 07/11/2026: "nha dat quy nhon" đọc thành Phường Quy Nhơn mà trường chỉ ghi "Gia Lai")
      .map((a) => (a[1] === "~cu" ? { province: a[0], cu: true } : a.length === 2 &&/^(Phường|Xã|Thị trấn|Đặc khu)\s/i.test(a[1])
        ? { province: a[0], ward: a[1] }
        : { province: a[0], district: a[1] || undefined, ward: a[2] || undefined }))
      // tối đa MAX_LOCATIONS TỈNH (cùng cách đếm của bảng chọn), không cắt theo từng phường — "Phan Thiết" là 7 phường mới, cắt theo mục
      // làm rơi mất nơi khách đã chọn khi chọn thêm tỉnh khác (anh 07/11/2026)
      .filter((l, _i, ds) => [...new Set(ds.map((x) => x.province))].indexOf(l.province) < MAX_LOCATIONS);
  } else {
    const tinh = params.get("tinh");
    if (tinh) f.locations = [{ province: tinh, district: params.get("quan") || undefined, ward: params.get("phuong") || undefined }];
  }
  f.project = params.get("duan") ?? "";
  const loai = params.get("loai");
  if (loai) f.types = loai.split(",").map((s) => s.trim()).filter(Boolean);
  // Khoảng giá: ưu tiên min/max (số tỷ), fallback nhãn preset (tương thích cũ)
  const giaMin = params.get("giaMin"); const giaMax = params.get("giaMax");
  if (giaMin != null || giaMax != null) {
    f.priceMin = giaMin != null && giaMin !== "" ? Number(giaMin) : null;
    f.priceMax = giaMax != null && giaMax !== "" ? Number(giaMax) : null;
  } else {
    const gia = params.get("gia");
    if (gia) {
      const r = priceRanges.find((x) => x.label === gia);
      if (r) { f.priceMin = r.min; f.priceMax = r.max; }
    }
  }
  // Khoảng diện tích: ưu tiên min/max (m²), fallback nhãn preset
  const dtMin = params.get("dtMin"); const dtMax = params.get("dtMax");
  if (dtMin != null || dtMax != null) {
    f.areaMin = dtMin != null && dtMin !== "" ? Number(dtMin) : null;
    f.areaMax = dtMax != null && dtMax !== "" ? Number(dtMax) : null;
  } else {
    const dt = params.get("dientich");
    if (dt) {
      const r = MOI_MUC_DIEN_TICH.find((x) => x.label === dt);
      if (r) { f.areaMin = r.min; f.areaMax = r.max; }
    }
  }
  const pn = params.get("pn");
  if (pn) f.beds = parseInt(pn, 10) || 0;
  f.direction = params.get("huong") ?? "";
  f.legal = params.get("phaply") ?? "";
  f.furnishing = params.get("noithat") ?? "";
  f.verified = params.get("xacthuc") === "1";
  f.broker = params.get("moigioi") === "1";
  const dd = params.get("dd");
  if (dd) f.dacDiem = dd.split(",").map((x) => x.trim()).filter((x) => dacDiemOptions.includes(x));
  f.keyword = params.get("q") ?? "";
  const loaida = params.get("loaida");
  if (loaida) f.loaiDuAn = loaida.split(",").map((s) => s.trim()).filter(Boolean);
  if (params.get("tinhtrang")) f.tinhTrang = params.get("tinhtrang")!;
  if (params.get("cdt")) f.chuDauTu = params.get("cdt")!;
  return f;
}

// Serialize bộ lọc ra query string (cho Hero điều hướng sang trang tìm kiếm, không mất dữ liệu)
export function filtersToParams(f: Filters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.locations.length) {
    // phường không kèm quận → "Tỉnh//Phường" (giữ chỗ quận trống) — đọc lại không lẫn phường thành quận
    p.set("kv", f.locations.map((l) => (l.cu ? `${l.province}/~cu` : l.ward && !l.district ? `${l.province}//${l.ward}` : [l.province, l.district, l.ward].filter(Boolean).join("/"))).join(";"));
  }
  if (f.project) p.set("duan", f.project);
  if (f.types.length) p.set("loai", f.types.join(","));
  if (f.priceMin != null) p.set("giaMin", String(f.priceMin));
  if (f.priceMax != null) p.set("giaMax", String(f.priceMax));
  if (f.areaMin != null) p.set("dtMin", String(f.areaMin));
  if (f.areaMax != null) p.set("dtMax", String(f.areaMax));
  if (f.beds) p.set("pn", String(f.beds));
  if (f.direction) p.set("huong", f.direction);
  if (f.legal) p.set("phaply", f.legal);
  if (f.furnishing) p.set("noithat", f.furnishing);
  if (f.verified) p.set("xacthuc", "1");
  if (f.broker) p.set("moigioi", "1");
  if (f.dacDiem?.length) p.set("dd", f.dacDiem.join(","));
  if (f.keyword.trim()) p.set("q", f.keyword.trim());
  if (f.loaiDuAn?.length) p.set("loaida", f.loaiDuAn.join(","));
  if (f.tinhTrang) p.set("tinhtrang", f.tinhTrang);
  if (f.chuDauTu) p.set("cdt", f.chuDauTu);
  return p;
}

// Có đang áp dụng bộ lọc nào không
export function hasActiveFilters(f: Filters): boolean {
  return Boolean(
    f.locations.length || f.project || f.types.length ||
    f.priceMin != null || f.priceMax != null ||
    f.areaMin != null || f.areaMax != null ||
    f.beds || f.direction || f.legal || f.furnishing || f.verified || f.broker || f.dacDiem?.length || f.keyword.trim() ||
    f.loaiDuAn?.length || f.tinhTrang || f.chuDauTu
  );
}

// Bỏ dấu tiếng Việt + thường hoá để khớp gần đúng / không phân biệt dấu.
// Gõ "hoa xuan" hay "hoas xuan" vẫn khớp "Hòa Xuân".
/** KHỚP TÊN KIỂU GOOGLE cho ô tìm trong bảng lọc (chủ dự án 01/11/2026: gõ "Hồ" mà ra Cần Thơ, Phú Thọ — vô lý): mỗi chữ khách gõ phải
 *  là ĐẦU một chữ trong tên ("hồ" → Hồ Chí Minh, Tây Hồ; không lọt vào giữa "Thơ"). Gõ CÓ DẤU thì so có dấu ("hồ" không ra "Hòa"),
 *  gõ không dấu thì so không dấu ("ho" ra cả Hồ, Hòa). MỘT hàm dùng chung cho mọi ô tìm trong bảng lọc. */
export function khopTen(ten: string, go: string): boolean {
  return diemTen(ten, go) > 0;
}
/** Điểm khớp để XẾP gợi ý: 0 không khớp · 1 khớp đầu chữ · 2 mọi chữ gõ trùng TRỌN một chữ trong tên ("da nang" → Đà Nẵng trước Đại Năng)
 *  · 3 đúng thứ tự liền nhau */
export function diemTen(ten: string, go: string): number {
  const thuong = (s: string) => s.normalize("NFC").toLowerCase();
  const tuGo = thuong(go).split(/\s+/).filter(Boolean);
  if (!tuGo.length) return 1;
  const tuTen = thuong(ten).split(/[\s,.;:/()–-]+/).filter(Boolean);
  const tuTenKhong = tuTen.map(normalizeVi);
  const nguon = (g: string) => (normalizeVi(g) !== g ? tuTen : tuTenKhong);
  if (!tuGo.every((g) => nguon(g).some((w) => w.startsWith(g)))) return 0;
  // 3: đúng THỨ TỰ chữ khách gõ, liền nhau ("hoa xuan" → Hòa Xuân trước Xuân Hòa)
  const cum = tuGo.map(normalizeVi).join(" ");
  if (` ${tuTenKhong.join(" ")} `.includes(` ${cum}`)) return 3;
  return tuGo.every((g) => nguon(g).includes(g)) ? 2 : 1;
}

export function normalizeVi(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // bỏ dấu thanh + dấu phụ
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// CÙNG MỘT DỰ ÁN? (chủ dự án 21/10/2026: dự án đã có trang trên web thì link tin phải về ĐÚNG trang đó).
// Mã/tên dự án khách ghi hay lệch chút ít: "golden-bay" ↔ "goldenbay", "s-light-tower" ↔ "s-light-tower-da-nang".
// Bỏ dấu + bỏ mọi ký tự ngoài chữ số → trùng hẳn, hoặc cái này là đầu của cái kia (ít nhất 5 ký tự).
export function cungDuAn(a?: string | null, b?: string | null): boolean {
  const gon = (x: string) => normalizeVi(x).replace(/[^a-z0-9]/g, "");
  const x = gon(a ?? ""), y = gon(b ?? "");
  if (!x || !y) return false;
  if (x === y) return true;
  return Math.min(x.length, y.length) >= 5 && (x.startsWith(y) || y.startsWith(x));
}

// Khớp loại hình (lỏng — nhãn menu khác chuỗi loại trong dữ liệu)
// SO CẢ CỤM TÊN CHÍNH (phần trước dấu "/"), không chỉ chữ đầu (lỗi 21/10/2026: chọn "Nhà biệt thự / Liền kề" chỉ so chữ "nhà" nên ra
// mọi loại "Nhà…" — nhà riêng, nhà mặt phố…; "Đất nền" ra cả đất nông nghiệp). Tên cũ dài hơn vẫn khớp: "Căn hộ" ↔ "Căn hộ chung cư",
// "Đất nền / Đất nền dự án" ↔ "Đất nền / Đất", "Biệt thự / Liền kề" ↔ "Biệt thự / Villa"; nhãn nhóm ("Nhà") vẫn khớp cả nhóm.
// TÊN ĐỒNG NGHĨA CỦA CÂY LOẠI HÌNH — loại hình ghi chữ nào trong một nhóm thì khớp mọi mục có chữ cùng nhóm (anh 08/11/2026: "villa nha
// trang" không ra tin "Nhà biệt thự"). Thêm / đổi loại hình chỉ cần sửa cây ở trên + bảng này, bộ lọc tự theo.
export const DONG_NGHIA_LOAI: string[][] = [["villa", "biệt thự"]];

const cumLoai = (x: string) => x.split("/")[0].trim().toLowerCase().replace(/\s+/g, " ");
let _moiMuc: string[] | null = null;
const moiMucLoai = () => (_moiMuc ??= [...new Set([...saleTypeGroups, ...rentTypeGroups].flatMap((g) => g.items))]);
const khopThang = (a: string, b: string) => a === b || a.startsWith(b + " ");

/** CÁC LOẠI HÌNH CỦA MỘT TIN theo cây cha – con (anh 08/11/2026: "khách đăng tin sẽ không cập nhật đầy đủ loại hình cha con"):
 *  loại hình đã chọn · loại con (nếu có) · tin chỉ ghi LOẠI CHA ("Đất", "Nhà", "Căn hộ") thì đọc thêm loại con có trong TIÊU ĐỀ ("bán đất nền…").
 *  Tên loại lấy từ cây loại hình — đổi cây là bộ lọc đổi theo. */
export function loaiCuaTin(item: { type: string; loaiCon?: string; title?: string }): string[] {
  const ds = [item.type];
  if (item.loaiCon) ds.push(item.loaiCon);
  const t = cumLoai(item.type);
  const laCha = [...saleTypeGroups, ...rentTypeGroups].some((g) => cumLoai(g.label).split(",")[0].trim() === t) || !moiMucLoai().some((o) => cumLoai(o) === t);
  if (laCha && item.title) {
    const tieuDe = ` ${item.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ")} `;
    for (const o of moiMucLoai()) { const c = cumLoai(o); if (!c.endsWith(" khác") && c.startsWith(t) && c !== t && tieuDe.includes(` ${c} `)) ds.push(o); }
  }
  return ds;
}

export function matchType(itemType: string, option: string): boolean {
  const a = cumLoai(itemType), b = cumLoai(option);
  if (!b) return false;
  if (khopThang(a, b)) return true;
  // MỤC "… KHÁC" CỦA CÂY ("Đất khác", "Bất động sản khác") = mọi loại CÙNG CHỮ ĐẦU mà CHƯA CÓ MỤC RIÊNG trong cây (đất nông nghiệp, đất vườn,
  // loại đặt tên sau này…) — tự theo cây loại hình, không ghi cứng tên loại (anh 08/11/2026: "cập nhật hay thay đổi loại hình, bộ lọc thay đổi theo")
  if (b.endsWith(" khác")) {
    const goc = b.slice(0, -" khác".length);
    return a.startsWith(goc) && !moiMucLoai().some((o) => { const c = cumLoai(o); return !c.endsWith(" khác") && khopThang(a, c); });
  }
  // TÊN ĐỒNG NGHĨA (bảng DONG_NGHIA_LOAI)
  return DONG_NGHIA_LOAI.some((nhom) => nhom.some((t) => a.includes(t)) && nhom.some((t) => b.includes(t)));
}

// Chuỗi địa chỉ ("Phường Hội An, Đà Nẵng · Minh An, Hội An, Quảng Nam") → mảng tên
// riêng đã bỏ dấu, bỏ tiền tố cấp, để so cho khớp giữa hai hệ và hai lối viết.
function tachDiaChi(s: string): string[] {
  return (s || "").split(/[,·]/).map((x) => chuanTen(x)).filter(Boolean);
}

// Như trên nhưng GIỮ cấp hành chính — để phân biệt huyện/thành phố trùng tên tỉnh.
function tachDiaChiCap(s: string): string[] {
  return (s || "").split(/[,·]/).map((x) => chuanTenCap(x)).filter(Boolean);
}

export type FilterableListing = {
  id: string; title: string; price: string; area: string;
  projectSlug?: string; projectName?: string; // trường "Dự án" của tin (tin thuộc dự án nào)
  // Hướng · pháp lý · nội thất THẬT người đăng nhập (sửa 15/10/2026 — trước đây bộ lọc so với
  // giá trị suy từ mã tin của dữ liệu mẫu, lọc ra tin ngẫu nhiên).
  huong?: string; phapLy?: string; noiThat?: string;
  beds?: number; location: string; type: string; badge?: string;
  loaiCon?: string; // loại con khách chọn (loại căn hộ, loại đất…) — bộ lọc đọc cùng loại hình (loaiCuaTin)
  // Số thô để sắp xếp theo GIÁ MỖI M² — chuỗi price/area đã định dạng để đọc,
  // tính lại từ chuỗi là chỗ đẻ ra lỗi dấu chấm/dấu phẩy.
  priceVnd?: number | null;
  areaM2?: number | null;
  builtAreaM2?: number | null;
  builtAreaM2Uoc?: number | null;
  // Địa chỉ gộp cả hai hệ cũ/mới — lọc & tìm khu vực dò trên chuỗi này.
  diaChiTim?: string;
  noiMoi?: { tinh: string; phuong: string };
  noiCu?: { tinh: string; quan: string; phuong: string };
  desc?: string;       // mô tả tin
  agentName?: string;  // người đăng
  // Mọi trường còn lại đã nhập (pháp lý, hướng, nội thất, tiện ích, đặc điểm…)
  // gộp thành một chuỗi — xem rowToListing trong listingsDb.ts
  searchText?: string;
};

// Áp dụng toàn bộ bộ lọc lên danh sách
export function applyFilters<T extends FilterableListing>(items: T[], f: Filters): T[] {
  const kw = normalizeVi(f.keyword);
  const proj = normalizeVi(f.project);
  return items.filter((item) => {
    if (f.verified && !listingVerified(item.id)) return false;
    if (f.broker && !listingProBroker(item.id)) return false;
    if (f.locations.length && (item.noiMoi || item.noiCu)) {
      // SO ĐÚNG CẤP, ĐÚNG HỆ, TRỌN TÊN (anh 07/11/2026 — gốc lỗi: so trên chuỗi gộp phẳng nên "Phường Quy Nhơn" ra cả Quy Nhơn Nam,
      // "Phường Sơn Trà" ra cả quận Sơn Trà cũ). Lựa chọn hệ MỚI (tỉnh → phường) so với phường mới của tin; lựa chọn hệ CŨ (tỉnh → quận
      // → phường) so với quận / phường cũ của tin. Tên tỉnh cũ – mới tương đương (tenTinhTuongDuong).
      const moi = item.noiMoi, cu = item.noiCu;
      const bang = (a?: string, b?: string) => !!a && !!b && chuanTen(a) === chuanTen(b);
      const inArea = f.locations.some((l) => {
        // tỉnh CŨ đã sáp nhập (Quảng Nam, Bình Định…) chỉ so tỉnh cũ của tin — không nở ra cả tỉnh mới (Đà Nẵng); tên đang dùng thì so cả hai
        const laTinhCu = !!l.cu || newProvinceOf(l.province) !== l.province;
        // tin chỉ ghi địa chỉ MỚI: tỉnh cũ của tin tra theo bảng sáp nhập (phường mới → chỗ cũ)
        const dungTinh = laTinhCu ? bang(l.province, cu?.tinh) || (!cu?.tinh && !!moi && choCuCua(moi.tinh, moi.phuong).some((c) => bang(c.tinh, l.province))) : tenTinhTuongDuong(l.province).some((t) => bang(t, moi?.tinh) || bang(t, cu?.tinh));
        if (!dungTinh) return false;
        if (l.district) {
          if (bang(l.district, cu?.quan)) return !l.ward || bang(l.ward, cu?.phuong);
          // QUẬN / THÀNH PHỐ CŨ = CẢ VÙNG (anh 07/11/2026: "phan thiết" phải ra tin Mũi Né, Phú Thủy… ghi theo hệ mới): tin chỉ có phường
          // mới thì khớp khi phường đó gộp từ quận cũ này — hai hệ một bộ lọc
          return !l.ward && !!moi && phuongCuaQuanCu(l.province, l.district).some((w) => bang(w, moi.phuong));
        }
        // phường không kèm quận = hệ mới; tên phường cũ (đã mất ở hệ mới) gõ trần cũng nhận theo phường cũ
        if (l.ward) return bang(l.ward, moi?.phuong) || bang(l.ward, cu?.phuong);
        return true;
      });
      if (!inArea) return false;
    } else if (f.locations.length) {
      // Tin chưa có địa chỉ tách cấp (dữ liệu mẫu, tin rút gọn): dò chuỗi như cũ
      // Khớp cả TÊN TỈNH CŨ và MỚI (sau sáp nhập) — xem tenTinhTuongDuong()
      // Dò trên chuỗi gộp CẢ HAI hệ: tin hiện "Phường Hội An, Đà Nẵng" vẫn phải
      // ra khi người mua lọc theo "Quảng Nam → Hội An" của hệ cũ, và ngược lại.
      //
      // So theo TÊN RIÊNG đã bỏ dấu và bỏ tiền tố cấp, KHÔNG so chuỗi thô: bộ lọc
      // gửi "TP. Quảng Ngãi" mà tin lưu "Quảng Ngãi" (hoặc "Thành phố Quảng Ngãi")
      // thì so thô là trượt, người dùng lọc xong thấy trống dù tin có thật.
      const noi = item.diaChiTim ?? item.location;
      const phan = tachDiaChi(noi);        // tên riêng, đã bỏ tiền tố cấp
      const phanCap = tachDiaChiCap(noi);  // giữ cấp: "tp. quang ngai"
      const coTen = (ten: string) => {
        const t = chuanTen(ten);
        // KHỚP NGUYÊN CHỮ, không "chứa chuỗi" (lỗi 8, 07/11/2026: "hue" nằm trong "khue trung" → tin Cẩm Lệ, Đà Nẵng lọt trang Bán đất Huế)
        return !!t && phan.some((x) => x === t || ` ${x} `.includes(` ${t} `));
      };
      const inArea = f.locations.some((l) => {
        if (!tenTinhTuongDuong(l.province).some(coTen)) return false;
        // QUẬN/HUYỆN TRÙNG TÊN TỈNH ("TP. Quảng Ngãi" trong tỉnh "Quảng Ngãi"):
        // bỏ cấp đi thì mọi tin trong tỉnh đều khớp, lọc thành vô nghĩa. Nên với
        // tên trùng tên tỉnh thì BẮT BUỘC khớp cả cấp.
        const tenTinh = new Set(tenTinhTuongDuong(l.province).map(chuanTen));
        const khopCap = (ten: string) => {
          const coCap = chuanTenCap(ten);
          if (phanCap.some((x) => x === coCap)) return true;
          const khongCap = chuanTen(ten);
          return !tenTinh.has(khongCap) && coTen(ten);
        };
        return (!l.district || khopCap(l.district)) && (!l.ward || khopCap(l.ward));
      });
      if (!inArea) return false;
    }
    // DỰ ÁN: khớp TRƯỜNG "Dự án" của tin (mã hoặc tên, bỏ dấu + bỏ khoảng trắng — "goldenbay" = "golden bay"), hoặc tên dự án
    // có trong tiêu đề / địa chỉ (tin cũ chưa ghi trường Dự án). Trước 21/10/2026 chỉ dò tiêu đề, bỏ sót tin ghi dự án đúng trường.
    if (proj) {
      const gon = (x: string) => normalizeVi(x).replace(/[^a-z0-9]/g, "");
      const p = gon(f.project);
      const dung = (item.projectSlug && gon(item.projectSlug) === p) || (item.projectName && gon(item.projectName).includes(p))
        || tinThuocDuAn(item, { ten: f.project })
        || normalizeVi(`${item.title} ${item.diaChiTim ?? item.location}`).includes(proj);
      if (!dung) return false;
    }
    if (f.types.length && !f.types.some((t) => loaiCuaTin(item).some((x) => matchType(x, t)))) return false;

    const ty = giaTyCua(item);
    if (f.priceMin != null && (ty == null || ty < f.priceMin)) return false;
    if (f.priceMax != null && (ty == null || ty > f.priceMax)) return false;

    const m2 = areaToM2(item.area);
    if (f.areaMin != null && (m2 == null || m2 < f.areaMin)) return false;
    if (f.areaMax != null && (m2 == null || m2 > f.areaMax)) return false;

    // VÒNG 1 Ô DỮ LIỆU → VÒNG 2 NỘI DUNG (chủ dự án 01/11/2026: "nhiều tin khách đăng không ghi vào trường mà ghi hết vào nội dung"):
    // ô ĐỂ TRỐNG thì đọc nội dung tin; ô CÓ GHI mà khác thì loại (khác thật). Tin khớp qua nội dung xếp sau (quaNoiDung, smartFilter).
    if (f.beds) {
      const b = item.beds || ndCua(item).beds || 0;
      if (f.beds >= 5 ? b < 5 : b !== f.beds) return false;
    }
    if (f.direction && (item.huong ? normalizeVi(item.huong) !== normalizeVi(f.direction) : normalizeVi(ndCua(item).huong ?? "") !== normalizeVi(f.direction))) return false;
    if (f.legal && (item.phapLy ? !khopNhom(item.phapLy, NHOM_PHAP_LY[f.legal]) : ndCua(item).phapLy !== f.legal)) return false;
    if (f.furnishing && (item.noiThat ? !khopNhom(item.noiThat, NHOM_NOI_THAT[f.furnishing]) : ndCua(item).noiThat !== f.furnishing)) return false;
    if (f.dacDiem?.length && !f.dacDiem.every((d) => coDacDiem(item, d))) return false;
    // TỪ KHOÁ dò MỌI TRƯỜNG CÓ THÔNG TIN của tin (tiêu đề · địa chỉ · loại hình ·
    // giá · diện tích · người đăng · mô tả · pháp lý/hướng/nội thất/tiện ích…).
    // Địa danh dân gian (Mỹ Khê, cầu Rồng…) không có trong danh mục hành chính
    // mà nằm trong mô tả; chỉ dò tiêu đề/địa chỉ thì gõ gì cũng "không có kết quả".
    if (
      kw &&
      !normalizeVi(
        `${item.title} ${item.diaChiTim ?? item.location} ${item.type} ${item.price} ${item.area} ${item.agentName ?? ""} ${item.desc ?? ""} ${item.searchText ?? ""}`,
      ).includes(kw)
    )
      return false;
    return true;
  });
}

// Sắp xếp kết quả
// "lien-quan" = giữ nguyên thứ tự nguồn đã sắp sẵn theo độ liên quan
// (dùng cho "Bất động sản tương tự": cùng dự án → cùng khu vực → cùng loại hình).
export type SortKey = "moi" | "gia-tang" | "gia-giam" | "dt-giam" | "gia-m2" | "lien-quan";

// Đơn giá mỗi m² để SẮP XẾP. Mẫu số phải đúng theo loại hình: nhà gắn liền đất
// chia m² SÀN XÂY DỰNG, đất và căn hộ chia m² đã ghi ở ô diện tích. Chia đổ đồng
// cho m² đất thì nhà 3 tầng luôn "đắt gấp 3" đất cạnh nó — xếp hạng vô nghĩa.
// Tin thiếu mẫu số đúng thì trả null và bị đẩy xuống cuối, không đoán thay.
function pricePerM2(l: FilterableListing): number | null {
  const gia = l.priceVnd ?? priceToTy(l.price);
  if (gia == null) return null;
  // Nhà: chỉ m² sàn thật — không ước tính, không m² đất × số tầng (dienTichSanThat).
  // Văn phòng / mặt bằng: ô diện tích chính là sàn.
  const m2 = dungODienTichXayDung(l.type) ? dienTichSanThat(l.builtAreaM2, l.areaM2) : l.areaM2 ?? areaToM2(l.area);
  return !m2 || m2 <= 0 ? null : gia / m2;
}

// Sắp xếp theo cấp tin (chuẩn Batdongsan/Homedy): Diamond → Gold → Silver → Basic.
// • "Mới nhất" (mặc định): cấp cao đứng trước, cùng cấp giữ thứ tự nguồn (tin mới trước).
// • Người dùng chọn sắp xếp khác (giá/diện tích): tôn trọng tiêu chí đã chọn,
//   chỉ dùng cấp tin để phân định khi ĐỒNG HẠNG — VIP không đè lên lựa chọn người dùng.
export function sortListings<T extends FilterableListing>(items: T[], sort: SortKey): T[] {
  const s = [...items];
  const byTier = (a: T, b: T) => tierRank(a.badge) - tierRank(b.badge);
  if (sort === "lien-quan") return s; // đã sắp theo độ liên quan từ trước — giữ nguyên
  if (sort === "moi") s.sort(byTier);
  if (sort === "gia-tang") s.sort((a, b) => ((giaTyCua(a) ?? 1e9) - (giaTyCua(b) ?? 1e9)) || byTier(a, b));
  if (sort === "gia-giam") s.sort((a, b) => ((giaTyCua(b) ?? -1) - (giaTyCua(a) ?? -1)) || byTier(a, b));
  if (sort === "dt-giam") s.sort((a, b) => ((areaToM2(b.area) ?? -1) - (areaToM2(a.area) ?? -1)) || byTier(a, b));
  if (sort === "gia-m2") s.sort((a, b) => ((pricePerM2(a) ?? Infinity) - (pricePerM2(b) ?? Infinity)) || byTier(a, b));
  return s;
}

// Văn bản hiển thị khoảng giá / diện tích (cho nút & chip)
export function priceRangeText(min: number | null, max: number | null): string {
  const f = (n: number) => (n >= 1 ? `${(+n.toFixed(2))} tỷ` : `${Math.round(n * 1000)} triệu`);
  // mốc "Dưới X" lưu min = 0 → ghi "Dưới X", không "0 triệu - X" (07/11/2026)
  if (min != null && min > 0 && max != null) return `${f(min)} - ${f(max)}`;
  if (min != null && min > 0) return `Trên ${f(min)}`;
  if (max != null) return `Dưới ${f(max)}`;
  return "";
}

export function areaRangeText(min: number | null, max: number | null): string {
  if (min != null && min > 0 && max != null) return `${min} - ${max} m²`;
  if (min != null && min > 0) return `Trên ${min} m²`;
  if (max != null) return `Dưới ${max} m²`;
  return "";
}

// Phường mới gộp từ một quận / thành phố cũ (tên tỉnh cũ hoặc mới đều được) — nhớ lại, bộ lọc gọi cho từng tin
const _phuongQuanCu = new Map<string, string[]>();
function phuongCuaQuanCu(tinh: string, quan: string): string[] {
  const k = `${tinh}|${quan}`;
  const co = _phuongQuanCu.get(k);
  if (co) return co;
  const ds = [...new Set([tinh, ...oldNamesOf(tinh)].flatMap((t) => phuongMoiCuaQuan(t, quan)))];
  if (ds.length) _phuongQuanCu.set(k, ds); // địa danh trình duyệt chưa nạp → chưa nhớ, lần sau tính lại
  return ds;
}
