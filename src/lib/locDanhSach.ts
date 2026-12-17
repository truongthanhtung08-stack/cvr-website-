import { tinThuocDuAn } from "@/lib/duAnTen";
import type { Listing } from "@/lib/data";
import { sortListings, applyFilters, hasActiveFilters, emptyFilters, normalizeVi, matchType, dacDiemOptions, typeGroupsFor, coDacDiem as coDacDiemTin, cachBienGan, type Filters, type SortKey } from "@/lib/filters";
import { smartFilter, smartSearch, parseQuery, coKhopTieuChi, chuChuaHieu } from "@/lib/smartSearch";
import { nhanDoiHienThi } from "@/lib/nhanDoiHienThi";
import { locTuCau } from "@/lib/locTuCau";
import { choCuCua, cumPhuong } from "@/lib/locations";
import { tierRank } from "@/lib/packages";
import { tinGiaRe } from "@/lib/giaRe";

// ============================================================================
// LỌC DANH SÁCH TIN — MỘT hàm cho cả máy chủ lẫn trình duyệt (#1b kế hoạch SEO, 17/10/2026)
// ----------------------------------------------------------------------------
// Trước đây trình duyệt tải TOÀN BỘ tin (124 tin = 451 KB; 10.000 tin ≈ 30 MB) rồi mới lọc.
// Giờ trang lớn gọi /api/danh-sach/<muc>/loc: máy chủ chạy đúng hàm này, chỉ gửi 10 tin của
// trang đang xem. Trang nhỏ (tin tương tự trong trang tin…) vẫn lọc ngay ở trình duyệt bằng
// chính hàm này — hai nơi một cách xếp, không lệch nhau.
// ============================================================================

// Số tin mỗi trang: PC 20 · điện thoại 10 — MỘT quy định chung ở lib/soMoiTrang (PC gửi moiTrang 15 trong chính lần gọi lọc
// lúc mở trang; máy chủ chỉ nhận 10 hoặc 15).
import { PER_PAGE, MOI_TRANG_PC, TIN_MOI_TRANG, soTinMoiTrang } from "@/lib/soMoiTrang";
export { PER_PAGE, MOI_TRANG_PC, TIN_MOI_TRANG, soTinMoiTrang };
const TOI_DA_GOI_Y = 12; // số tin gợi ý tối đa khi ít tin khớp đủ // 10 tin/trang (chủ dự án chốt 10/9/2026)

export type KetQuaLoc = {
  trang: Listing[];
  tong: number;
  /** Số tin KHỚP ĐÚNG lựa chọn (không tính tin gợi ý tương tự) — nút "Xem … tin" của bảng lọc (01/11/2026) */
  khop?: number;
  soTrang: number;
  trangHienTai: number;
  /** Tầng khớp của tin đầu trang (1 = khớp đủ) — để hiện nhãn tầng */
  tangDau: 1 | 2 | 3;
  /** Tầng khớp của từng tin trong trang — để chèn dòng phân cách trước tin "gần đúng" */
  tangTheoId: Record<string, 1 | 2 | 3>;
  /** Chữ cần bôi đậm theo id tin (chỉ tin trong trang) */
  boiDam: Record<string, string[]>;
  /** Khách tìm "giá rẻ": dòng giá · diện tích của RIÊNG phân khúc rẻ (thay dòng số liệu cả trang) */
  khoangRe?: string;
  /** Số tin theo tỉnh/thành (cột phải "theo khu vực") */
  khuVuc: [string, number][];
  /** Tỉnh máy hiểu được (từ bộ lọc hoặc từ câu khách gõ) — để đặt dòng "Gợi ý khác tại …" */
  tinhHieu: string[];
  /** Không có tin đúng nhu cầu: câu nói rõ ("Chưa có tin cho thuê kho xưởng.") — thay nhãn tầng */
  thongBao?: string;
};

// CÂU GÕ MÁY HIỂU ĐƯỢC → BỘ LỌC (chủ dự án 17/10/2026: "đất giá rẻ dưới 3 tỷ tại Hòa Xuân" phải ra đất Hòa Xuân
// trước, rồi giá, rồi khu vực Đà Nẵng — không phải xếp theo số chữ trùng). Bóc được nơi / loại nhà / giá thì lọc
// đúng như khách chọn trường lọc; "đất" trần = cả nhóm Đất (đất nền, đất thổ cư…).
export function cauThanhBoLoc(f: Filters, purpose: "ban" | "thue"): Filters | null {
  const kw = f.keyword.trim();
  if (!kw) return null;
  // MỘT BỘ ĐỌC CÂU cho trang kết quả, ô tìm và trường lọc (locTuCau, 01/11/2026): trước đây trang kết quả dùng bộ tách riêng
  // (goiYNoiLong) — "nhà" trơn không thành loại Nhà, "nhà mặt tiền" không thành Nhà mặt phố → kết quả lệch với các trường đang hiện
  const c = locTuCau(kw, purpose);
  const coGi = c.locations.length || c.types.length || c.priceMin != null || c.priceMax != null || c.beds || c.areaMin != null || c.areaMax != null
    || c.direction || c.legal || c.furnishing || c.verified || c.broker || c.dacDiem?.length;
  if (!coGi) return null;
  const coGiaF = f.priceMin != null || f.priceMax != null;
  const coDtF = f.areaMin != null || f.areaMax != null;
  return {
    ...f,
    types: f.types.length ? f.types : c.types,
    locations: f.locations.length ? f.locations : c.locations,
    priceMin: coGiaF ? f.priceMin : c.priceMin,
    priceMax: coGiaF ? f.priceMax : c.priceMax,
    beds: f.beds || c.beds || 0,
    areaMin: coDtF ? f.areaMin : c.areaMin,
    areaMax: coDtF ? f.areaMax : c.areaMax,
    direction: f.direction || c.direction,
    legal: f.legal || c.legal,
    furnishing: f.furnishing || c.furnishing,
    verified: f.verified || c.verified,
    broker: f.broker || c.broker,
    dacDiem: f.dacDiem?.length ? f.dacDiem : c.dacDiem,
    // Chi tiết máy không làm trường lọc ("view biển", "gần trường"…) và TỪ chưa hiểu ("sân vườn", "nở hậu" — chủ dự án
    // 21/10/2026) giữ lại làm từ khoá dò nội dung tin, XẾP tin khớp lên đầu
    // "trung tâm" + nơi chốn là VỊ TRÍ: locDanhSach xếp tin tự ghi ở trung tâm lên trước (khớp trọn cụm) — không để bộ dò chữ
    // khớp lẻ "tâm"/"trung" đẩy tin không liên quan lên đầu
    keyword: [...parseQuery(kw).features.filter((x) => !dacDiemOptions.includes(x) && x !== "sổ hồng" && x !== "full nội thất"), chuChuaHieu(kw).replace(/,/g, "")].filter(Boolean).join(" "),
  };
}

// LOẠI GẦN NGHĨA (dùng được cho cùng việc) — chỉ dùng khi cả web chưa có tin đúng loại khách tìm (chủ dự án 21/10/2026).
// Khoá và giá trị là chữ bỏ dấu nằm trong tên loại của tin.
const LOAI_GAN_NGHIA: [string, string[]][] = [
  ["kho", ["mat bang", "cua hang", "dat"]],
  ["van phong", ["mat bang", "cua hang", "shophouse"]],
  ["cua hang", ["mat bang", "shophouse", "nha mat pho"]],
  ["mat bang", ["cua hang", "shophouse", "nha mat pho"]],
  ["shophouse", ["nha mat pho", "cua hang"]],
  ["nha mat pho", ["shophouse", "nha rieng"]],
  ["nha rieng", ["nha mat pho", "biet thu", "lien ke"]],
  ["biet thu", ["nha rieng", "nha mat pho"]],
  ["condotel", ["can ho"]],
  ["can ho", ["condotel"]],
  ["chung cu", ["condotel"]],
  ["dat nen", ["dat"]],
  ["dat", ["dat nen"]],
  ["tro", ["can ho"]],
  ["trang trai", ["dat"]],
];
function loaiGanNghia(types: string[]): string[] {
  const n = types.map((t) => normalizeVi(t));
  return [...new Set(LOAI_GAN_NGHIA.filter(([k]) => n.some((t) => t.includes(k))).flatMap(([, v]) => v))]
    .filter((g) => !n.some((t) => t.includes(g)));
}

// KHU VỰC LIÊN QUAN ĐẶC ĐIỂM (anh 17/12/2026: "đúng cả tiêu đề, mô tả của mỗi tin và các khu vực liên quan đến biển, sông, trung tâm"):
// phường / xã / đặc khu theo danh mục hành chính mới, kèm tỉnh
const khuVuc = (ds: Record<string, string>) => new Set(Object.entries(ds).flatMap(([tinh, ten]) => ten.split(", ").map((x) => normalizeVi(`${x}|${tinh}`))));
const KHU_LIEN_QUAN: { dacDiem: RegExp; khu: Set<string> }[] = [
  { dacDiem: /biển/, khu: khuVuc({
    "Đà Nẵng": "Sơn Trà, An Hải, Ngũ Hành Sơn, Thanh Khê, Hải Vân, Hội An Đông, Điện Bàn Đông", "Huế": "Thuận An, Chân Mây - Lăng Cô",
    "Khánh Hòa": "Nha Trang, Bắc Nha Trang, Nam Nha Trang, Cam Ranh, Bắc Cam Ranh, Ba Ngòi, Cam Linh, Cam Lâm, Ninh Chử, Đông Hải, Vĩnh Hải, Đại Lãnh",
    "Gia Lai": "Quy Nhơn, Quy Nhơn Nam, Quy Nhơn Đông, Hoài Nhơn Đông, Đề Gi", "Lâm Đồng": "Mũi Né, Phú Thủy, Phan Thiết, Tiến Thành, La Gi, Phước Hội, Phú Quý",
    "Đắk Lắk": "Tuy Hòa, Phú Yên, Bình Kiến, Sông Cầu, Xuân Đài, Đông Hòa, Hòa Hiệp", "Quảng Trị": "Đồng Hới, Cửa Tùng, Cửa Việt", "Quảng Ngãi": "Sa Huỳnh, Tịnh Khê, Lý Sơn",
  }) },
  { dacDiem: /sông/, khu: khuVuc({ "Đà Nẵng": "Hải Châu, An Hải, Sơn Trà, Hòa Cường, Ngũ Hành Sơn" }) },
  { dacDiem: /trung tâm/, khu: khuVuc({
    "Đà Nẵng": "Hải Châu, Thanh Khê, Hòa Cường", "Huế": "Thuận Hóa, Phú Xuân", "Khánh Hòa": "Nha Trang", "Gia Lai": "Quy Nhơn, Pleiku", "Lâm Đồng": "Xuân Hương - Đà Lạt, Phan Thiết",
    "Đắk Lắk": "Buôn Ma Thuột, Tuy Hòa", "Quảng Trị": "Đồng Hới, Đông Hà", "Quảng Ngãi": "Cẩm Thành, Nghĩa Lộ, Kon Tum",
  }) },
];
function thuocKhu(khu: Set<string>, l: Listing): boolean {
  const p = l.location.split(",").map((s) => s.trim());
  return p.length >= 2 && khu.has(normalizeVi(`${p[0].replace(/^(Phường|Xã|Đặc khu)\s+/i, "")}|${p[p.length - 1]}`));
}

// Còn hạn trước hết hạn → NGÀY đăng / đẩy mới nhất trước → CÙNG NGÀY thì tin VIP trước theo cấp (anh 12/12/2026: "ưu tiên VIP nghĩa là cùng
// thời gian, cùng đặc điểm thì đưa VIP lên đầu — đó là chuẩn") → giờ đăng / đẩy mới nhất trước (trang giá rẻ, trang đặc điểm)
const gioTin = (l: Listing) => Date.parse(l.bumpedAt ?? l.postedAt ?? "") || 0;
const ngayVN = (l: Listing) => Math.floor((gioTin(l) + 7 * 36e5) / 864e5);
const moiTruoc = (hh: Set<string>) => (a: Listing, b: Listing) =>
  Number(hh.has(a.id)) - Number(hh.has(b.id)) || ngayVN(b) - ngayVN(a)
  || tierRank(hh.has(a.id) ? undefined : a.badge) - tierRank(hh.has(b.id) ? undefined : b.badge) || gioTin(b) - gioTin(a);

export function locDanhSach(
  items: Listing[],
  hetHan: Listing[],
  purpose: "ban" | "thue",
  filters: Filters,
  sort: SortKey,
  page: number,
  moiTrang = TIN_MOI_TRANG,
  /** tin cả hai mục — tra nơi của dự án khách gõ tên (mục này không có tin của dự án) */
  tinCaHaiMuc: Listing[] = items,
  /** false = không lọc theo mục: danh sách "Xem thêm" trang chủ gồm CẢ Mua bán lẫn Cho thuê, xếp chung theo cấp VIP (chủ dự án 03/11/2026) */
  theoMuc = true,
): KetQuaLoc & { ketQua: Listing[] } {
  // Câu có "giá rẻ" → trong cùng nhóm, tin rẻ đứng trước (cùng quy ước với trang sạch ?sapxep=gia-tang)
  // "giá rẻ" gõ trong câu HOẶC chọn ở Lọc thêm → cùng một phân khúc (luật 18/10/2026)
  const timRe = / gia re /.test(` ${normalizeVi(filters.keyword)} `) || !!filters.dacDiem?.includes("giá rẻ");
  // khách chưa tự chọn cách xếp và trang KHÔNG đang top — luật xếp 10/12/2026 (giá rẻ 7 ngày, đặc điểm, thêm tin liên quan) chỉ áp khi này
  const xepMacDinh = sort === "moi" && !filters.giuThuTu;
  if (sort === "moi" && timRe) sort = "gia-tang";
  // Câu có "MỚI NHẤT" ("đất nền hòa xuân dưới 2 tỷ mới nhất") → trong cùng mức khớp, TIN MỚI ĐĂNG / MỚI ĐẨY lên trước, không xếp theo cấp VIP
  // (anh 08/11/2026). Kho tin đã xếp sẵn theo mốc mới nhất → giữ nguyên thứ tự đó.
  if (sort === "moi" && / moi nhat | moi dang /.test(` ${normalizeVi(filters.keyword).replace(/[^a-z0-9]+/g, " ")} `)) sort = "lien-quan";
  // Câu có "trung tâm" (nhà đất bán trung tâm Đà Nẵng) → tin GẦN TÂM nơi khách nói đứng trước (chủ dự án 21/10/2026)
  const kwGoc = filters.keyword;
  const timTrungTam = !!kwGoc.trim() && parseQuery(kwGoc).features.includes("trung tâm");
  filters = cauThanhBoLoc(filters, purpose) ?? filters;
  // CÂU CHUNG CHUNG ("bất động sản", "nhà đất", "tìm nhà"): mọi chữ đều là chữ chung, không trường nào → như không gõ: ra đủ tin
  // của mục, không báo "chưa có sẵn" (01/11/2026)
  if (filters.keyword.trim() && !chuChuaHieu(filters.keyword) && !parseQuery(filters.keyword).features.length) filters = { ...filters, keyword: "" };
  // GÕ TÊN DỰ ÁN mà không gõ nơi ("sun ponte"): nơi của dự án (lấy từ tin của dự án, mục nào cũng được) là địa danh — mục này không có
  // tin của dự án thì gợi ý tin gần dự án nhất, không ra tin mới đăng lung tung (01/11/2026)
  if (filters.keyword.trim() && !filters.locations.length) {
    const nqK = ` ${normalizeVi(filters.keyword).replace(/[^a-z0-9]+/g, " ")} `;
    // cụm chữ chưa đọc thành trường nào (tên dự án) có trọn trong tên dự án / tiêu đề tin
    const cumTen = chuChuaHieu(filters.keyword).split(", ").map((c) => normalizeVi(c).replace(/[^a-z0-9]+/g, " ").trim()).filter((c) => c.split(" ").length >= 2);
    const cuaDuAn = tinCaHaiMuc.find((l) => {
      const ten = normalizeVi(l.projectName || (l.projectSlug ?? "").replace(/-/g, " ")).replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
      if (ten.length >= 2 && nqK.includes(` ${ten.slice(0, 2).join(" ")} `)) return true;
      const tieuDe = ` ${normalizeVi(`${l.projectName ?? ""} ${l.title}`).replace(/[^a-z0-9]+/g, " ")} `;
      return cumTen.some((c) => tieuDe.includes(` ${c} `));
    });
    const noiDuAn = cuaDuAn ? parseQuery(cuaDuAn.location).place : null;
    if (noiDuAn) filters = { ...filters, locations: [{ province: noiDuAn.province, district: noiDuAn.district, ward: noiDuAn.ward }] };
  }
  // Nguồn theo đúng MỤC ĐÍCH + NHÂN ĐÔI HIỂN THỊ của CVR Diamond (nhanDoiHienThi.ts)
  const base = nhanDoiHienThi(theoMuc ? items.filter((l) => (l.purpose ?? "ban") === purpose) : items);
  // NỚI LỎNG THÔNG MINH: tin khớp đủ lên đầu (Tầng 1), thiếu tiêu chí phụ xuống Tầng 2/3
  // ĐẶC ĐIỂM KHÔNG LOẠI TIN, CHỈ ĐẢO VỊ TRÍ (anh 17/12/2026: "cách tốt nhất là lấy loại hình tổng theo từng địa điểm, đảo lại vị trí theo đặc
  // điểm", "sắp xếp theo ngày đăng, cấp VIP"): bộ tin = mục đích + loại hình + địa điểm (+ giá, diện tích… khách nói); tin có đặc điểm đứng trước
  const boNen: Filters = { ...filters, keyword: "", dacDiem: undefined };
  const ddTim = (filters.dacDiem ?? []).filter((d) => d !== "giá rẻ");
  const soDacDiem = (l: Listing) => ddTim.filter((d) => coDacDiemTin(l, d)).length;
  const hits = smartFilter(base, boNen);
  const coTuKhoa = filters.keyword.trim().length > 0;
  const search = smartSearch(hits.map((h) => h.item), filters.keyword);

  // Tin hết hạn: cùng mục đích + khớp ĐỦ bộ lọc (Tầng 1) và từ khoá — không nới lỏng.
  const gocHetHan = theoMuc ? hetHan.filter((l) => (l.purpose ?? "ban") === purpose) : hetHan;
  let ketQuaHetHan: Listing[] = [];
  if (gocHetHan.length) {
    const khop = smartFilter(gocHetHan, boNen).filter((h) => h.tier === 1).map((h) => h.item);
    // TIN LÀ TIN (anh 07/11/2026): tin hết hạn khớp đủ các TRƯỜNG (mục đích · loại hình · nơi…) là kết quả như tin còn hạn — không đòi
    // thêm chữ trong tin khớp từng chữ câu gõ ("nhà đất phan thiết" từng bỏ hết 21 tin Phan Thiết vì tiêu đề không có chữ "nhà đất").
    // Chỉ khi câu không đọc ra trường nào mới lọc theo chữ.
    const coTruong = hasActiveFilters({ ...filters, keyword: "" });
    ketQuaHetHan = coTuKhoa && !coTruong
      ? smartSearch(khop, filters.keyword).hits.filter((h) => h.tier === 1).map((h) => h.item)
      : sortListings(khop, sort);
  }

  // Sắp xếp RIÊNG từng tầng: tin khớp đủ luôn đứng trước tin gần đúng (17/10/2026 — trước đây sắp
  // chung nên tin VIP ở tỉnh khác nhảy lên trên tin khớp đúng của trang "Căn hộ Nha Trang").
  // GỢI Ý THÔNG MINH (chủ dự án 17/10/2026: "gợi ý phải dựa trên nhu cầu người search, chính xác"):
  // khớp đủ đứng trước, đủ bao nhiêu hiện bấy nhiêu. Gợi ý xếp theo NHU CẦU CHÍNH là loại hình:
  // ① đúng loại hình + đúng tỉnh (chỉ nới giá/chi tiết) → ② đúng loại hình, địa phương khác →
  // ③ loại hình khác, đúng tỉnh → ④ còn lại. Tối đa TOI_DA_GOI_Y tin gợi ý.
  const khopDu0 = sortListings(hits.filter((h) => h.tier === 1).map((h) => h.item), sort);
  const tinhChon = new Set(filters.locations.map((x) => x.province));
  // THỨ TỰ ƯU TIÊN (chủ dự án 17/10/2026): đúng LOẠI NHÀ là nền → đúng PHƯỜNG/QUẬN → đúng GIÁ → đúng TỈNH
  // → tỉnh khác. VD đất Hòa Xuân > đất Đà Nẵng dưới 3 tỷ > đất Đà Nẵng khác > đất tỉnh khác > nhà Hòa Xuân.
  // TRANG DỰ ÁN chưa có tin (anh 17/12/2026: "không có tin thì lấy tin của phường xã thuộc dự án đó"): phường / xã của dự án tính như nơi khách chọn
  const sauChon = [...filters.locations.filter((x) => x.district || x.ward), ...(filters.noiDuAn && filters.noiDuAn.duAn === filters.project ? cumPhuong(filters.noiDuAn.province, filters.noiDuAn.ward).map((ward) => ({ province: filters.noiDuAn!.province, ward })) : [])];
  const coGia = filters.priceMin != null || filters.priceMax != null;
  // Tin có ĐẶC ĐIỂM khách gõ (biển, sông…) — từ khoá còn lại sau khi đã tách câu thành bộ lọc
  const coDacDiem = new Set(coTuKhoa ? search.hits.filter((h) => h.tier <= 2).map((h) => h.item.id) : []); // khớp chặt, không tính khớp lỏng 1 chữ
  const dungLoaiCon = (l: Listing) => filters.types.length === 0 || filters.types.some((t) => matchType(l.type, t));
  // CÙNG CHA (anh 07/11/2026, cây loại hình cha – con): khách nói "đất nền" → tương tự gồm cả loại con khác của Đất (đất khác…), xếp sau
  // đúng loại con. Loại khác cha (nhà, căn hộ) vẫn không vào (chốt 21/10/2026)
  const loaiCungCha = new Set(typeGroupsFor(purpose).filter((g) => g.items.some((x) => filters.types.includes(x))).flatMap((g) => g.items));
  const dungLoai = (l: Listing) => dungLoaiCon(l) || [...loaiCungCha].some((t) => matchType(l.type, t));
  // XẾP THEO ĐÚNG 9 BẬC (chủ dự án 01/11/2026 — bảng ô search dùng chung, "kết quả sắp xếp theo dữ liệu, ưu tiên theo CHA – CON"):
  //   THEO THỨ TỰ CÁC TRƯỜNG DƯỚI Ô TÌM, TRÁI QUA PHẢI (chủ dự án 01/11/2026): mục đích = 3 tab · Toàn quốc: tỉnh/thành phố (bắt buộc) →
  //   quận/huyện, phường/xã · Loại BĐS (bắt buộc) · Giá · Diện tích · 6 chủ đầu tư, 7 dự án (tin ghi đúng dự án khách gõ) · 8 Lọc thêm: phòng ngủ → hướng → pháp lý → nội thất →
  //   tin xác thực → môi giới · 9 nội dung (đặc điểm, chữ khách gõ). Điểm mỗi bậc lớn hơn tổng các bậc sau nên bậc trên luôn thắng.
  const mot = (l: Listing, g: Partial<Filters>) => applyFilters([l], { ...emptyFilters(), ...g }).length > 0;
  const nqCau = ` ${normalizeVi(kwGoc).replace(/[^a-z0-9]+/g, " ")} `;
  // tin thuộc DỰ ÁN khách gõ: tên dự án của tin (gõ trọn, hoặc gõ đầu tên từ 2 chữ) có trong câu
  const dungDuAn = (l: Listing) => {
    const ten = normalizeVi(l.projectName || (l.projectSlug ?? "").replace(/-/g, " ")).replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
    return ten.length >= 2 && nqCau.includes(` ${ten.slice(0, Math.min(ten.length, 2)).join(" ")} `);
  };
  const diemCon = (l: Listing) =>
    (filters.areaMin != null || filters.areaMax != null ? (mot(l, { areaMin: filters.areaMin, areaMax: filters.areaMax }) ? 512 : 0) : 0)
    + (coGia ? (mot(l, { priceMin: filters.priceMin, priceMax: filters.priceMax }) ? 1024 : 0) : 0)
    + (dungDuAn(l) ? 256 : 0)
    + (filters.beds ? (mot(l, { beds: filters.beds }) ? 128 : 0) : 0)
    + (filters.direction ? (mot(l, { direction: filters.direction }) ? 64 : 0) : 0)
    + (filters.legal ? (mot(l, { legal: filters.legal }) ? 32 : 0) : 0)
    + (filters.furnishing ? (mot(l, { furnishing: filters.furnishing }) ? 16 : 0) : 0)
    + (filters.verified ? (mot(l, { verified: true }) ? 8 : 0) : 0)
    + (filters.broker ? (mot(l, { broker: true }) ? 4 : 0) : 0)
    // đặc điểm chọn ở Lọc thêm (gần biển, view sông…) — tính điểm như các trường Lọc thêm khác (07/11/2026)
    + ((filters.dacDiem ?? []).some((d) => d !== "giá rẻ" && mot(l, { dacDiem: [d] })) ? 2 : 0)
    + (coDacDiem.has(l.id) ? 1 : 0);
  // trang đặc điểm: tin có tiêu đề / mô tả nói cùng nhóm đặc điểm (biển, sông, trung tâm) trước, rồi tin ở khu vực liên quan
  const nhomDacDiem = KHU_LIEN_QUAN.find((n) => (filters.dacDiem ?? []).some((d) => n.dacDiem.test(d)));
  const diemDacDiem = (l: Listing) => {
    if (!nhomDacDiem) return 0;
    const chu = `${l.title} ${l.desc ?? ""}`.normalize("NFC").toLowerCase();
    return nhomDacDiem.dacDiem.test(chu) ? 4096 : thuocKhu(nhomDacDiem.khu, l) ? 2048 : 0;
  };
  const diemGoiY = (l: Listing) => {
    const dungTinh = tinhChon.size === 0 || tinhChon.has(l.location.split(",").pop()?.trim() ?? "");
    const dungSau = sauChon.length > 0 && applyFilters([l], { ...emptyFilters(), locations: sauChon }).length > 0;
    // không có tin đúng PHƯỜNG thì tin cùng QUẬN/HUYỆN chứa phường đó ("hòa xuân" → Cẩm Lệ) đứng trước nơi khác trong tỉnh
    // GẦN THEO HAI HỆ ĐỊA CHỈ (anh 08/11/2026: "đất nền hòa xuân dưới 2 tỷ" — tin đất 2,55 tỷ Hòa Quý phải lên đầu, trước tin Cẩm Lệ 4,6 /
    // 6,8 tỷ): đúng phường → CÙNG TỈNH CŨ của phường khách nói (Đà Nẵng cũ, không phải Quảng Nam cũ đã gộp vào) → trong đó GIÁ GẦN NHẤT
    // trước (so ở bước sắp xếp, cachGia) — quận cũ không còn đè giá
    const tinhCuChon = new Set(sauChon.filter((x) => x.ward).flatMap((x) => choCuCua(x.province, x.ward!).map((c) => c.tinh)));
    const tinhCuTin = l.noiCu?.tinh ?? (l.locationCu ?? "").split(",").pop()?.trim() ?? "";
    const dungQuan = tinhCuChon.size > 0 && !!tinhCuTin && tinhCuChon.has(tinhCuTin);
    // THỨ TỰ Ý KHÁCH (anh 07/11/2026: "1. loại hình, 2. ở đâu, 3. giá"): tỉnh (gợi ý đã chỉ trong tỉnh khách nói) → ĐÚNG LOẠI CON
    // ("đất nền" → tin đất nền trước tin đất khác) → phường → quận cũ chứa phường → loại cùng cha → các bậc con (giá, diện tích…)
    // THỨ TỰ (anh 08/11/2026: "không có dữ liệu thì sắp xếp theo Mục đích + loại hình + địa điểm + …"): đúng loại con → loại cùng cha → tỉnh
    // → phường → quận cũ chứa phường → các bậc con (giá, diện tích, Lọc thêm, nội dung)
    // TRANG ANH TẠO Ở ADMIN — THẾ NÀO LÀ LIÊN QUAN (anh 17/12/2026): cùng mục đích → CÙNG TỈNH → đúng loại hình → loại cùng cha → cùng phường / xã
    // (trang dự án: phường / xã của dự án đứng TRƯỚC loại hình) → cùng quận cũ → cùng giá, đặc điểm → NGÀY CẬP NHẬT mới nhất. Cùng tỉnh hết tin mới lấy tỉnh khác cùng loại.
    // Trang dự án: tin khác loại hình nhưng CÙNG DỰ ÁN đứng trước (tin ↔ dự án, anh 17/12/2026), rồi mới tới phường / xã của dự án
    if (filters.nhomTrang) return (filters.project && dungTinh && tinThuocDuAn(l, { ten: filters.project }) ? 131072 : 0) + (dungTinh ? 65536 : 0) + (dungLoaiCon(l) ? 32768 : 0) + (dungLoai(l) ? 16384 : 0) + (dungSau ? (filters.noiDuAn ? 57344 : 8192) : 0) + (dungQuan ? 4096 : 0) + diemDacDiem(l) + diemCon(l);
    return (dungLoaiCon(l) ? 65536 : 0) + (dungLoai(l) ? 32768 : 0) + (dungTinh ? 16384 : 0) + (dungSau ? 8192 : 0) + (dungQuan ? 4096 : 0) + diemCon(l);
  };
  // GIÁ GẦN NHẤT TRƯỚC (anh 07/11/2026: "giá 3 tỷ" mà tin 6,8 tỷ đứng trên tin 3,2 tỷ): cùng mức khớp, tin có giá gần mức khách nói đứng trước
  const giaDich = coGia ? ((filters.priceMin ?? filters.priceMax!) + (filters.priceMax ?? filters.priceMin!)) / 2 : 0;
  const cachGia = (l: Listing) => (coGia && (l.priceVnd ?? 0) > 0 ? Math.abs((l.priceVnd ?? 0) - giaDich) : Number.MAX_SAFE_INTEGER);
  // SAU GIÁ: cùng QUẬN CŨ của phường khách nói đứng trước (anh 09/11/2026 "Đất nền hòa xuan": không có tin Hòa Xuân thì tin Cẩm Lệ cũ trước
  // tin Ngũ Hành Sơn) — xếp SAU giá gần nhất nên không đè luật 08/11 (câu có giá thì giá gần vẫn đứng đầu)
  const quanCuChon = new Set(sauChon.filter((x) => x.ward).flatMap((x) => choCuCua(x.province, x.ward!).map((c) => normalizeVi(c.quan))));
  const cungQuanCu = (l: Listing) => {
    if (!quanCuChon.size) return 0;
    const p = (l.locationCu ?? "").split(",").map((s) => s.trim());
    const q = l.noiCu?.quan ?? (p.length >= 2 ? p[p.length - 2] : "");
    return q && quanCuChon.has(normalizeVi(q)) ? 1 : 0;
  };
  // GỢI Ý TƯƠNG TỰ THEO NỘI DUNG, KHÔNG THEO GẦN / XA (anh 07/11/2026: "gợi ý là tương tự = nội dung, ý định khách cần tìm"): sau các trường,
  // tin có NỘI DUNG khớp chữ khách gõ (tên nơi, dự án, mô tả — "hòa xuân" → tin dự án Nam Hòa Xuân) đứng trước; cùng mức giữ thứ tự cấp tin
  const chuKhach = [...sauChon.flatMap((x) => [x.ward, "district" in x ? x.district : undefined]), ...chuChuaHieu(filters.keyword).split(",")]
    .filter((x): x is string => !!x)
    .map((x) => ` ${normalizeVi(x.replace(/^(Phường|Xã|Thị trấn|Đặc khu|Quận|Huyện|Thị xã|Thành phố)\s+/i, "")).replace(/[^a-z0-9]+/g, " ").trim()} `)
    .filter((x) => x.trim().length >= 3);
  const noiDung = (l: Listing) => {
    const nd = ` ${normalizeVi([l.title, l.desc, l.searchText, l.projectName].filter(Boolean).join(" ")).replace(/[^a-z0-9]+/g, " ")} `;
    return chuKhach.filter((c) => nd.includes(c)).length;
  };
  // "TRUNG TÂM" THEO NGHĨA CỦA TỪ (chủ dự án 21/10/2026: không tự gán quận nào là trung tâm): trong các tin khớp đủ, tin TỰ GHI
  // là ở vị trí trung tâm ("trung tâm thành phố", "ngay trung tâm", "quận trung tâm"…) đứng trước. Khớp trọn cụm "trung tâm",
  // không khớp lẻ chữ "tâm"/"trung"; "trung tâm thương mại" là toà nhà, không phải vị trí → không tính.
  // "cách / gần / về / ra trung tâm" là Ở NGOÀI trung tâm → xếp sau tin ở ngay trung tâm, trước tin không nhắc tới.
  const mucTrungTam = (l: Listing) => {
    const nd = ` ${normalizeVi([l.title, l.desc, l.searchText].filter(Boolean).join(" ")).replace(/[^a-z0-9]+/g, " ")} `;
    const cum = [...nd.matchAll(/ (\w+) trung tam (?!thuong mai|hoi nghi|tiec cuoi|y te)/g)].map((m) => m[1]);
    if (!cum.length) return 0;
    return cum.some((t) => !["cach", "gan", "ve", "ra", "toi", "den", "vao", "sat"].includes(t)) ? 2 : 1;
  };
  const khopDuTT = timTrungTam
    ? khopDu0.map((l, i) => ({ l, i, m: mucTrungTam(l) })).sort((a, b) => b.m - a.m || a.i - b.i).map((x) => x.l)
    : khopDu0;
  // NHÀ TRỌ Ở MỤC MUA BÁN (anh 08/11/2026: "nhà trọ đà nẵng dưới 2 tỷ" = mua cả dãy trọ; "cứ đọc đúng loại hình là Nhà trọ"): Mua bán chưa
  // có loại "nhà trọ" riêng nên bộ lọc lấy nhóm Nhà — tin ghi nhà trọ / dãy trọ / phòng trọ đứng ĐẦU, các nhà khác xếp sau
  const timTro = purpose === "ban" && / (nha|day|phong) tro /.test(` ${normalizeVi(kwGoc).replace(/[^a-z0-9]+/g, " ")} `);
  const coTroTin = (l: Listing) => / (nha|day|phong) tro /.test(` ${normalizeVi([l.title, l.desc, l.searchText].filter(Boolean).join(" ")).replace(/[^a-z0-9]+/g, " ")} `);
  const khopDu = timTro ? [...khopDuTT.filter(coTroTin), ...khopDuTT.filter((l) => !coTroTin(l))] : khopDuTT;
  // KHÁCH ĐÃ NÓI LOẠI HÌNH → gợi ý CHỈ cùng loại hình, nới khu vực chứ không nới loại (chủ dự án 21/10/2026: "Villa biển gần
  // Hội An" không có tin thì gợi ý villa Đà Nẵng gần biển — không đưa condotel, nhà phố). Hết tin cùng loại thì nói là không có.
  // KHÁCH ĐÃ NÓI NƠI → gợi ý CHỈ trong tỉnh đó (chủ dự án 21/10/2026: "Villa biển gần Hội An" mà ra Huế, Lâm Đồng là vô nghĩa)
  const dungTinhChon = (l: Listing) => tinhChon.size === 0 || tinhChon.has(l.location.split(",").pop()?.trim() ?? "");
  const goiY = sortListings(hits.filter((h) => h.tier > 1 && coKhopTieuChi(h, filters) && dungLoai(h.item) && dungTinhChon(h.item)).map((h) => h.item), sort)
    .map((l, i) => ({ l, i, d: diemGoiY(l), nd: noiDung(l) }))
    // cùng mức khớp: tin NỘI DUNG tương tự đứng trước (không theo gần / xa — anh 07/11/2026)
    // THỨ TỰ Ý KHÁCH (anh 07/11/2026): 1 loại hình → 2 ở đâu (đã trong d) → 3 GIÁ: khách nói "giá rẻ" thì cùng mức, giá thấp trước (i = thứ tự giá tăng)
    .sort((a, b) => b.d - a.d || (timRe ? a.i - b.i : 0) || cachGia(a.l) - cachGia(b.l) || cungQuanCu(b.l) - cungQuanCu(a.l) || b.nd - a.nd || a.i - b.i)
    .slice(0, TOI_DA_GOI_Y)
    .map((x) => x.l);
  // TIN HẾT HẠN CŨNG GỢI Ý THEO CÙNG LUẬT (chủ dự án 21/10/2026: kho còn ít tin, "Villa biển gần Hội An" bỏ sót biệt thự Đà Nẵng
  // đã hết hạn): cùng loại hình, cùng tỉnh, có đặc điểm + gần nơi khách nói trước — đứng SAU mọi tin còn hạn, nhãn "Tin hết hạn".
  const daCoHetHan = new Set(ketQuaHetHan.map((l) => l.id));
  const ungHetHan = gocHetHan.length
    ? smartFilter(gocHetHan, boNen).filter((h) => h.tier > 1 && coKhopTieuChi(h, filters) && dungLoai(h.item) && dungTinhChon(h.item) && !daCoHetHan.has(h.item.id)).map((h) => h.item)
    : [];
  if (coTuKhoa && ungHetHan.length) for (const h of smartSearch(ungHetHan, filters.keyword).hits) if (h.tier <= 2) coDacDiem.add(h.item.id);
  // Xếp CUỐI, theo CẤP rồi NGÀY ĐĂNG mới trước (chủ dự án 21/10/2026) — không xếp theo độ gần như tin còn hạn
  const ngayDang = (l: Listing) => Date.parse(l.bumpedAt ?? l.postedAt ?? "") || 0;
  const goiYHetHan = [...ungHetHan]
    .sort((a, b) => tierRank(a.badge) - tierRank(b.badge) || ngayDang(b) - ngayDang(a))
    .slice(0, TOI_DA_GOI_Y);
  // LUÔN CÓ KẾT QUẢ, XẾP TẦNG (chủ dự án 17/10/2026: "100% chính xác → chính xác → tương đối → đúng vài trường → gợi ý
  // tương tự"): có từ khoá chi tiết thì tin khớp từ khoá lên đầu, rồi tới tin khớp đủ bộ lọc, rồi gợi ý — không vứt tin nào.
  // Tin khớp từ khoá NHƯNG nằm ngoài bộ lọc (tỉnh khác, loại khác) KHÔNG được đứng trên tin đúng nơi đúng loại — rà 18/10/2026:
  // "nhà kiệt ô tô Thanh Khê" ra nhà hẻm Quy Nhơn đầu trang. Thứ tự: khớp chữ + đúng bộ lọc → đúng bộ lọc → khớp chữ ngoài
  // bộ lọc → gợi ý tương tự.
  const dungLoc = new Set(khopDu.map((l) => l.id));
  const khopChu = search.hits.map((h) => h.item);
  const chuTrong = khopChu.filter((l) => dungLoc.has(l.id));
  const chuNgoai = khopChu.filter((l) => !dungLoc.has(l.id) && dungLoai(l) && dungTinhChon(l)); // khớp chữ mà khác loại khách nói → không đưa vào
  const daCo = new Set(khopChu.map((l) => l.id));
  // THEO ĐỘ CHÍNH XÁC NHƯ GOOGLE (anh 07/11/2026: "search ra kết quả theo cấp độ chính xác, tới mới đến tương tự"): tin KHỚP ĐÚNG câu tìm
  // (còn hạn → đã hết hạn, nhãn "Hết hạn") đứng trước, rồi mới đến "Bất động sản tương tự". Trước đây tin hết hạn khớp đúng bị xếp sau cả
  // tin tương tự còn hạn ("bán nhà quy nhơn" → tin Pleiku đứng đầu, tin Quy Nhơn Nam hết hạn ở dưới).
  const khopDung = coTuKhoa ? [...chuTrong, ...khopDu.filter((l) => !daCo.has(l.id))] : khopDu;
  // Khách đã nói loại hình: tin khớp chữ ngoài bộ lọc đã nằm trong bảng gợi ý (xếp theo tỉnh + đặc điểm) — không chen trước
  const tuongTu = coTuKhoa ? [...(filters.types.length ? [] : chuNgoai), ...goiY.filter((l) => !daCo.has(l.id) || (filters.types.length > 0 && !dungLoc.has(l.id)))] : goiY;
  // TIN HẾT HẠN XẾP NHƯ TIN THƯỜNG THEO NGÀY ĐĂNG (anh 26/11/2026: "tin hết hạn hiển thị như bình thường theo cơ chế, hiện theo ngày đăng"):
  // xếp mặc định (cấp → mới nhất), không gõ câu → chèn tin hết hạn vào giữa tin còn hạn đúng chỗ theo cấp (hết hạn = Basic) rồi ngày
  // đăng; thứ tự các tin còn hạn giữ nguyên. Gõ câu / xếp theo giá, diện tích → như cũ (khớp đúng câu trước, trang giá rẻ còn hạn trước).
  const ngayTin = (l: Listing) => Date.parse(l.bumpedAt ?? l.postedAt ?? "") || 0;
  const hangTin = (l: Listing) => (l.hetHan ? tierRank(undefined) : tierRank(l.badge));
  const chenTheoNgay = (ds: Listing[], hh: Listing[]) => {
    const kq = [...ds];
    for (const h of [...hh].sort((a, b) => ngayTin(b) - ngayTin(a))) {
      const vt = kq.findIndex((l) => hangTin(l) > hangTin(h) || (hangTin(l) === hangTin(h) && ngayTin(l) < ngayTin(h)));
      kq.splice(vt < 0 ? kq.length : vt, 0, h);
    }
    return kq;
  };
  const khopVaHetHan = sort === "moi" && !coTuKhoa ? chenTheoNgay(khopDung, ketQuaHetHan) : [...khopDung, ...ketQuaHetHan];
  let ketQua = [...khopVaHetHan, ...tuongTu, ...goiYHetHan];
  // KHÔNG BAO GIỜ 0 KẾT QUẢ (chủ dự án 21/10/2026): mọi tầng trên đều trống thì nới dần, dừng ở bậc đầu có tin, vẫn bám nhu cầu:
  // ① khách nói loại hình → cùng loại ở MỌI nơi, nơi gần chỗ khách nói trước · ② khách nói nơi → mọi loại trong tỉnh đó ·
  // ③ còn lại (câu không hiểu, không chữ nào khớp) → tin mới nhất của mục, theo cấp rồi ngày đăng. Nhãn "Gợi ý tương tự" như cũ.
  // GỢI Ý VÔ LÝ LÀ TỆ NHẤT (chủ dự án 21/10/2026, chốt hai luật):
  //   · Không có tin cùng loại ở đâu cả → nói rõ "Chưa có tin …" rồi CHỈ gợi ý loại GẦN NGHĨA (LOAI_GAN_NGHIA), gần nơi khách nói trước;
  //     không có loại gần nghĩa thì chỉ còn câu nói rõ.
  //   · Câu không hiểu chữ nào ("abc xyz": không trường nào, không tin nào khớp chặt) → nói rõ không tìm thấy, rồi tin mới nhất
  //     theo cấp, ghi đúng là tin mới nhất — không gắn nhãn khớp.
  let duPhong: Listing[] = [];
  let thongBao: string | undefined;
  const conHan = base.filter((l) => !l.banSao);
  // tin được ghép vào phần liên quan: cùng loại / cùng cha; trang Admin thêm loại gần nghĩa (bảng LOAI_GAN_NGHIA — đất chỉ ra đất) TRONG TỈNH
  const ganLoai = filters.nhomTrang ? loaiGanNghia(filters.types) : [];
  const lienQuan = (l: Listing) => dungLoai(l) || (ganLoai.length > 0 && tinhChon.has(l.location.split(",").pop()?.trim() ?? "") && ganLoai.some((g) => normalizeVi(l.type).includes(g)));
  // CÂU KHÔNG LIÊN QUAN ("ăn phở ngon"): chữ lạ không tin nào nhắc TRỌN cụm → cũng là không tìm thấy (khớp lẻ một chữ "ngon" không tính)
  const cumLaKq = coTuKhoa ? chuChuaHieu(filters.keyword).split(", ").map((c) => ` ${normalizeVi(c).replace(/[^a-z0-9]+/g, " ").trim()} `).filter((c) => c.trim()) : [];
  const coNoiDung = !cumLaKq.length || conHan.some((l) => { const nd = ` ${normalizeVi([l.title, l.desc, l.searchText].filter(Boolean).join(" ")).replace(/[^a-z0-9]+/g, " ")} `; return cumLaKq.every((c) => nd.includes(c)); });
  const khongHieu = coTuKhoa && !filters.types.length && !filters.locations.length && filters.priceMin == null && filters.priceMax == null
    && (!search.hits.some((h) => h.tier <= 2) || !coNoiDung);
  // CÂU GHI (chủ dự án 21/10/2026 duyệt mẫu): "Bất động sản bạn tìm chưa có sẵn. Gợi ý …:" — phần sau ghi đúng nhóm tin đang hiện
  const CHUA_CO = "Bất động sản bạn tìm chưa có sẵn.";
  // CÓ TIN KHỚP ĐƯỢC MỘT PHẦN (loại hình / nơi) → CHỈ XẾP THEO ĐỘ CHÍNH XÁC, KHÔNG GHI GÌ. Chỉ khi KHÔNG có dữ liệu nào khớp (câu không
  // hiểu, khác cả loại) mới ghi "Bất động sản tương tự" (anh 07/11/2026)
  const TUONG_TU = "Bất động sản tương tự";
  // TƯƠNG TỰ XẾP THEO Ý KHÁCH: mục đích → loại hình → các đặc điểm trong câu tìm (anh 08/11/2026: "bỏ chuyện gần với các tỉnh") — không xếp theo tỉnh gần
  const ganTruoc = (ds: Listing[]) => sortListings(ds, sort).map((l, i) => ({ l, i, k: diemGoiY(l), nd: noiDung(l) })).sort((a, b) => b.k - a.k || (timRe ? a.i - b.i : 0) || cachGia(a.l) - cachGia(b.l) || cungQuanCu(b.l) - cungQuanCu(a.l) || b.nd - a.nd || (filters.nhomTrang && !timRe ? moiTruoc(new Set())(a.l, b.l) : 0) || a.i - b.i).map((x) => x.l);
  if (khongHieu) {
    // CẤM GỢI Ý BẬY (anh 08/11/2026): câu vô nghĩa, không nội dung, viết bậy → không đưa tin nào ra, chỉ báo chưa có
    duPhong = [];
    thongBao = CHUA_CO;
    ketQua = [];
  } else if (!ketQua.length) {
    // GỢI Ý khi không tin nào khớp hết: tin khớp được NHIỀU TRƯỜNG CÒN LẠI hơn đứng trước, theo thứ bậc giá → diện tích → phòng ngủ →
    // hướng → pháp lý → nội thất → đặc điểm (chủ dự án 01/11/2026).
    if (filters.types.length) {
      const cungLoai = conHan.filter(lienQuan);
      if (cungLoai.length) {
        duPhong = ganTruoc(cungLoai).slice(0, TOI_DA_GOI_Y); // cùng loại ở nơi khác — vẫn là kết quả theo độ chính xác
      } else {
        // không có tin nào cùng loại → loại gần nghĩa: đây mới là "tương tự"
        const gn = loaiGanNghia(filters.types);
        duPhong = (gn.length ? ganTruoc(conHan.filter((l) => gn.some((g) => normalizeVi(l.type).includes(g)))) : []).slice(0, TOI_DA_GOI_Y);
        thongBao = duPhong.length ? TUONG_TU : CHUA_CO;
      }
    } else {
      duPhong = ganTruoc(conHan).slice(0, TOI_DA_GOI_Y); // chỉ nói nơi chốn mà nơi đó chưa có tin → nơi gần nhất, xếp theo độ chính xác
    }
    // CÓ TIN NỘI DUNG KHỚP chữ khách tìm (tên nơi, dự án — "hòa xuân" → tin dự án Nam Hòa Xuân) → đó là KẾT QUẢ theo mức độ khớp,
    // không báo "chưa có sẵn" (anh 07/11/2026: "có mà sao lại chưa có")
    if (duPhong.some((l) => noiDung(l) > 0)) thongBao = undefined;
    ketQua = duPhong;
  }
  // KHÔNG TIN NÀO KHỚP ĐỦ các trường khách nói (anh 07/11/2026: "nhà đất phan thiết" — Phan Thiết không có tin mà web ghi "12 bất động sản
  // phù hợp", bày tin Đà Nẵng) → nói thẳng chưa có, phần dưới là tương tự. Khách nói NƠI mà nơi đó không có tin thì luôn báo.
  const soKhop = (coTuKhoa ? chuTrong.length + khopDu.filter((l) => !daCo.has(l.id)).length : khopDu.length) + ketQuaHetHan.length;
  // CÂU ĐÃ HIỂU (đọc ra loại hình hoặc nơi chốn) → HIỆN THẲNG KẾT QUẢ THEO MỨC ĐỘ CHÍNH XÁC, KHÔNG GHI "chưa có sẵn" — kể cả khi không tin
  // nào khớp đủ mọi trường (anh 09/11/2026, "Đất nền hòa xuan": "câu tìm khớp thông tin thì không để CHƯA CÓ SẴN, phải hiển thị kết quả trực
  // tiếp theo cấp độ chính xác"). "Chưa có sẵn" chỉ còn: câu vô nghĩa (khongHieu) · không tin nào cùng loại lẫn gần nghĩa (nhánh trên).
  const daHieu = filters.types.length > 0 || filters.locations.length > 0;
  if (!soKhop && !daHieu && ketQua.length && !thongBao && !ketQua.some((l) => noiDung(l) > 0)) thongBao = `${CHUA_CO} ${TUONG_TU}`;
  // Không tin nào khớp đủ nhưng có tin cùng loại / nơi gần → vẫn là kết quả theo độ chính xác, không ghi gì (anh 07/11/2026)
  // Khách nói LOẠI HÌNH thì chỉ ra đúng loại đó (anh 07/11/2026: "đất thì chỉ tìm đất") — không thêm loại khác dù đúng nơi
  const tierById = new Map(hits.map((h) => [h.item.id, h.tier]));
  for (const l of goiYHetHan) tierById.set(l.id, 3);
  for (const l of duPhong) tierById.set(l.id, 3);
  // TRANG ÍT TIN (anh 10/12/2026: "trang có 1 tin, 2 tin, 3 tin… thì không để chỉ hiển thị 1, 2, 3 tin, phải sắp xếp các tin liên quan phía
  // dưới"): chưa đủ một trang → thêm tin liên quan cho đủ một trang, cùng thứ tự gợi ý (đúng loại con → loại cùng cha → tỉnh → phường → …).
  // Khách nói loại hình: chỉ cùng loại / cùng cha, nơi khác được (đất thì chỉ đất); không nói loại: mọi loại, cùng tỉnh trước.
  // Tin khớp đúng luôn đứng trên — có tin mới khớp là tự hiện lên, phần thêm chỉ lấp chỗ trống.
  if (!khongHieu && !filters.giuThuTu && ketQua.length > 0 && ketQua.length < moiTrang) {
    const daCoId = new Set(ketQua.map((l) => l.id));
    const them = ganTruoc(conHan.filter((l) => !daCoId.has(l.id) && lienQuan(l))).slice(0, moiTrang - ketQua.length);
    for (const l of them) tierById.set(l.id, 3);
    ketQua = [...ketQua, ...them];
  }
  // Có TỪ KHOÁ: tầng hiển thị = tầng THẤP HƠN giữa khớp bộ lọc và khớp từ khoá (cùng cách trang /tim-kiem) — câu không hiểu
  // ("abc xyz") hay tin không có từ khách gõ không được gắn nhãn "khớp hoàn hảo"
  if (coTuKhoa) {
    const tangChu = new Map(search.hits.map((h) => [h.item.id, h.tier]));
    for (const l of ketQua) tierById.set(l.id, Math.max(tierById.get(l.id) ?? 1, tangChu.get(l.id) ?? 3) as 1 | 2 | 3);
  }
  const termsById = new Map(search.hits.map((h) => [h.item.id, h.matched]));

  // PHÂN KHÚC GIÁ RẺ (chủ dự án 18/10/2026: "giá rẻ thì phải biết phân khúc giá nào trong 1,4 – 33 tỷ là rẻ mới đưa lên"):
  // "rẻ" = 1/3 số tin GIÁ THẤP NHẤT trong các tin khớp đúng loại nhà + khu vực khách tìm. Tin rẻ lên đầu; tin đắt hơn xuống
  // dưới, xếp vào nhóm gợi ý. Dòng số liệu đổi thành khoảng giá/diện tích của riêng nhóm rẻ.
  let khoangRe: string | undefined;
  let laRe: ((l: Listing) => boolean) | null = null;
  // Trang giá rẻ: KHÔNG có tiêu chuẩn "rẻ" nào, chỉ xếp giá thấp → cao (anh 17/12/2026) — phân khúc dưới đây chỉ dùng khi khách GÕ "giá rẻ"
  const chiXepTheoGia = timRe && xepMacDinh && !coTuKhoa && !timTrungTam;
  if (timRe && !chiXepTheoGia) {
    // MỘT LUẬT VỚI TRANG URL (anh 13/11 + 21/11/2026, src/lib/giaRe.ts): rẻ = giá/m² DƯỚI trung bình cùng mục đích + tỉnh + loại hình — trước
    // 10/12/2026 bộ lọc lấy "1/3 tin giá thấp nhất" nên trang /gia-re ra lẫn tin không thuộc trang. Tin hết hạn khớp đủ cũng xét như tin thường.
    const re = tinGiaRe([...items, ...hetHan]);
    const khopHH = new Set(ketQuaHetHan.map((l) => l.id));
    const la = (l: Listing) => (dungLoc.has(l.id) || khopHH.has(l.id)) && re.has(l.id);
    const gia = [...khopDu, ...ketQuaHetHan].filter(la).map((l) => l.priceVnd ?? 0).filter((v) => v > 0).sort((a, b) => a - b);
    if (gia.length) {
      const nguong = gia[gia.length - 1];
      laRe = la;
      ketQua = [...ketQua.filter(la), ...ketQua.filter((l) => !la(l))];
      for (const l of [...khopDu, ...ketQuaHetHan]) if (!la(l)) tierById.set(l.id, 2);
      const giaRe = gia.filter((v) => v <= nguong);
      const dt = khopDu.filter(la).map((l) => l.areaM2 ?? 0).filter((v) => v > 0);
      const so = (x: number) => (Math.round(x * 10) / 10).toLocaleString("vi-VN", { maximumFractionDigits: 1 });
      const g = (v: number) => (v >= 1e9 ? `${so(v / 1e9)} tỷ` : `${so(v / 1e6)} triệu`);
      const [a, b] = [g(giaRe[0]), g(giaRe[giaRe.length - 1])];
      // cùng đơn vị thì ghi đơn vị một lần, đúng mẫu đã duyệt: "1,4 – 3,5 tỷ"
      const khoangGia = a === b ? a : a.split(" ")[1] === b.split(" ")[1] ? `${a.split(" ")[0]} – ${b}` : `${a} – ${b}`;
      khoangRe = `${purpose === "thue" ? "Giá thuê" : "Giá"}: ${khoangGia}${purpose === "thue" ? "/tháng" : ""}`
        + (dt.length ? ` · Diện tích: ${so(Math.min(...dt))} – ${so(Math.max(...dt))} m²` : "");
    }
  }

  // BẬC KHỚP TRONG NHÓM ĐÚNG TRƯỜNG LỌC (chủ dự án 01/11/2026: "chính xác 100% → chính xác nhất → chính xác → tương đối → không có
  // dữ liệu = gợi ý logic"): mọi tin đã đúng các trường (khu vực, loại, giá, diện tích, lọc thêm) được cộng điểm theo các Ý MỀM của câu —
  // ở trung tâm (vị trí, 4) → thuộc phân khúc giá rẻ (giá, 2) → có đặc điểm hoặc chữ nội dung khách gõ (1). Tin khớp nhiều ý đứng trước, cùng điểm
  // giữ thứ tự cũ (cấp tin, mới đăng…). Gợi ý ngoài trường lọc vẫn đứng sau.
  // cùng thứ bậc: vị trí (ở trung tâm) → giá (phân khúc rẻ) → đặc điểm, chữ nội dung
  // đặc điểm khách gõ / chọn đứng trên cùng: tin có nhiều đặc điểm hơn đứng trước
  const diemY = (l: Listing) => 16 * soDacDiem(l) + (timTrungTam && mucTrungTam(l) > 0 ? 8 : 0) + (laRe?.(l) ? 4 : 0) + (dungDuAn(l) ? 2 : 0) + (coDacDiem.has(l.id) ? 1 : 0);
  if (timTrungTam || coTuKhoa || laRe || ddTim.length || nqCau.trim()) {
    const dau = ketQua.map((l, i) => ({ l, i })).filter((x) => dungLoc.has(x.l.id));
    const xep = [...dau].sort((a, b) => diemY(b.l) - diemY(a.l) || a.i - b.i);
    const viTri = dau.map((x) => x.i);
    const moi = [...ketQua];
    viTri.forEach((p, k) => { moi[p] = xep[k].l; });
    ketQua = moi;
    // BẬC theo đúng điểm: tin khớp NHIỀU Ý NHẤT là khớp hoàn hảo (tầng 1), tin đúng trường nhưng thiếu ý mềm là tầng 2 — nhãn và thứ tự
    // luôn đi cùng nhau (trước đây tin rẻ mà xa trung tâm vẫn tầng 1, tin trung tâm không rẻ tầng 2 lại đứng trên)
    const caoNhat = Math.max(0, ...dau.map((x) => diemY(x.l)));
    if (caoNhat > 0) for (const x of dau) tierById.set(x.l.id, diemY(x.l) === caoNhat ? 1 : 2);
  }

  // Xếp lại RIÊNG nhóm tin khớp đủ trường lọc (còn hạn + hết hạn), giữ nguyên chỗ của tin gợi ý tương tự phía sau
  const xepNhomKhop = (xep: (ds: Listing[]) => Listing[]) => {
    const nhom = new Set([...dungLoc, ...ketQuaHetHan.map((l) => l.id)]);
    const dau = ketQua.map((l, i) => ({ l, i })).filter((x) => nhom.has(x.l.id));
    const moi = [...ketQua], sau = xep(dau.map((x) => x.l));
    dau.forEach((x, k) => { moi[x.i] = sau[k]; });
    ketQua = moi;
  };
  // TRANG GIÁ RẺ = CÙNG TRANG CHUNG (mục đích + loại hình + địa điểm), CHỈ ĐẢO VỊ TRÍ THEO GIÁ (anh 17/12/2026): giá thấp → cao, cùng giá thì mới
  // nhất, VIP trước; còn hạn trước hết hạn. Chỉ khi khách chưa gõ chữ, chưa tự chọn cách xếp.
  if (chiXepTheoGia) {
    const hh = new Set(ketQuaHetHan.map((l) => l.id)), moi = moiTruoc(hh), gia = (l: Listing) => l.priceVnd || Number.MAX_SAFE_INTEGER;
    xepNhomKhop((ds) => [...ds].sort((a, b) => Number(hh.has(a.id)) - Number(hh.has(b.id)) || gia(a) - gia(b) || moi(a, b)));
  }
  // TRANG ĐẶC ĐIỂM (anh 10/12/2026: "tin có tiêu đề chứa đặc điểm" · "phân nhóm từ khoá theo từng đặc điểm ngoài nhóm chung để hiển thị kết
  // quả chuẩn xác"): trang thuộc NHÓM CHUNG (vd nhóm biển: gần biển, ven biển, trực diện biển, view biển — cùng trường "view biển") xếp
  //   ① tiêu đề ghi ĐÚNG đặc điểm của trang → ② mô tả ghi đúng đặc điểm đó → ③ tiêu đề nói đặc điểm cùng nhóm → ④ (nhóm biển) tin ở
  //   PHƯỜNG/XÃ VEN BIỂN — theo dữ liệu tin: phường có từ 2 tin trở lên tiêu đề nói biển. Cùng bậc giữ thứ tự cũ.
  if (ddTim.length && xepMacDinh && !timRe && !coTuKhoa && !timTrungTam) {
    const bien = ddTim.some((d) => /biển/.test(d));
    const cum = (s: string) => ` ${normalizeVi(s).replace(/[^a-z0-9]+/g, " ").trim()} `;
    // đặc điểm riêng của trang (không có thì chính nhãn đã chọn) + cách viết cùng nghĩa — đúng định nghĩa trang ở pseo.DAC_DIEM
    // ĐÚNG chữ trang URL dò trong tin (pseo.DAC_DIEM — anh 10/12/2026 "biển là theo biển", "sắp xếp kết quả cho đúng"): tin thuộc trang luôn đứng trên
    const CUNG_NGHIA: Record<string, string[]> = {
      "gần biển": ["sát biển", "ven biển", "view biển", "hướng biển", "mặt biển"], "ven biển": ["sát biển"],
      "view biển": ["hướng biển", "nhìn biển", "view trực diện biển"], "có hồ bơi": ["hồ bơi", "bể bơi"], "view sông Hàn": ["sông hàn"],
      "studio": ["căn hộ mini", "chung cư mini"], "full nội thất": ["đầy đủ nội thất", "nội thất đầy đủ", "full đồ"],
    };
    const dung = (filters.dacDiemTrang ? [filters.dacDiemTrang] : ddTim).flatMap((d) => [d, ...(CUNG_NGHIA[d] ?? [])]).map(cum);
    // "cách biển" chỉ là gần biển khi trong 1 km (cachBienGan — một luật với trang URL)
    const ganBienTrang = (filters.dacDiemTrang ?? "") === "gần biển";
    const ghiDung = (s: string) => { const c = cum(s); return dung.some((d) => c.includes(d)) || (ganBienTrang && cachBienGan(s)); };
    // tiêu đề nói BIỂN: mọi cách viết có chữ "biển" có dấu ("trực diện biển", "biển Mỹ Khê"…) — không lẫn "Biên" (Biên Hòa) như khi bỏ dấu
    const tieuDeBien = (l: Listing) => /biển/.test(l.title.normalize("NFC").toLowerCase());
    const tieuDeNhom = (l: Listing) => (bien && tieuDeBien(l)) || ddTim.some((d) => coDacDiemTin({ title: l.title }, d));
    const noiTin = (l: Listing) => { const p = l.location.split(",").map((s) => s.trim()); return p.length >= 2 ? `${normalizeVi(p[0])}|${normalizeVi(p[p.length - 1])}` : ""; };
    const demBien = new Map<string, number>();
    if (bien) for (const l of [...items, ...hetHan]) if (tieuDeBien(l)) { const k = noiTin(l); if (k) demBien.set(k, (demBien.get(k) ?? 0) + 1); }
    const khuLienQuan = (l: Listing) => (!!nhomDacDiem && thuocKhu(nhomDacDiem.khu, l)) || (bien && (demBien.get(noiTin(l)) ?? 0) >= 2);
    // tiêu đề + MÔ TẢ người đăng — đúng chữ trang URL dò (pseo.DAC_DIEM); không tính ô tự sinh searchText ("sổ hồng chính chủ" là pháp lý, không phải người đăng chính chủ)
    const bac = (l: Listing) => (ghiDung(l.title) ? 8 : 0) + (ghiDung(l.desc ?? "") ? 4 : 0) + (tieuDeNhom(l) ? 2 : 0) + (khuLienQuan(l) ? 1 : 0);
    // ĐẦU TRANG TỐI ĐA 7 NGÀY (anh 12/12/2026: "7 ngày là tin có kết quả KHỚP nhất, sau đó phải đổi sang tin cập nhật mới có kết quả tương
    // tự" · "đó là tối đa — có tin cập nhật khớp thì phải đưa lên đầu"): ① tin KHỚP NHẤT (bậc cao nhất) đăng / đẩy ≤ 7 ngày, mới nhất trước →
    // ② tin có đặc điểm còn lại (khớp nhất quá 7 ngày + khớp tương tự) → ③ tin còn lại; mỗi phần tin còn hạn trước, ngày đăng / đẩy MỚI NHẤT trước, cùng ngày tin VIP trước.
    const hh = new Set(ketQuaHetHan.map((l) => l.id));
    xepNhomKhop((ds) => {
      const cao = Math.max(0, ...ds.map(bac));
      const dau = (l: Listing) => cao > 1 && bac(l) === cao && !hh.has(l.id) && Date.now() - ngayTin(l) <= 7 * 864e5;
      const nhat = ds.filter(dau).sort(moiTruoc(hh)), khop = ds.filter((l) => !dau(l) && bac(l) > 1).sort(moiTruoc(hh));
      // KHÔNG TIN NÀO ĐỨNG ĐẦU QUÁ 7 NGÀY (anh 17/12/2026): chưa có tin mới trong 7 ngày → mỗi tuần tin khớp kế tiếp (còn hạn) lên thay chỗ đầu
      const con = khop.filter((l) => !hh.has(l.id)).slice(0, 10);
      if (!nhat.length && con.length > 1) { const len = con[Math.floor(Date.now() / (7 * 864e5)) % con.length]; khop.splice(khop.indexOf(len), 1); khop.unshift(len); }
      // tin ghi đúng đặc điểm → tin ở khu liên quan (phường ven biển…) → tin còn lại cùng loại hình, địa điểm (17/12/2026)
      return [...nhat, ...khop, ...ds.filter((l) => !dau(l) && bac(l) === 1).sort(moiTruoc(hh)), ...ds.filter((l) => bac(l) === 0).sort(moiTruoc(hh))];
    });
  }

  // TRANG ANH TẠO KHÔNG NÓI TỚI GIÁ / ĐẶC ĐIỂM (anh 17/12/2026): đúng địa điểm + loại hình, ngày cập nhật mới nhất trước, cùng ngày VIP trước
  // Khách tự chọn / gõ loại hình, địa điểm ra cùng bộ tin, cùng thứ tự với trang
  if ((filters.nhomTrang || filters.types.length || filters.locations.length) && xepMacDinh && !coTuKhoa && !timRe && !timTrungTam && !timTro && !ddTim.length) { const hh = new Set(ketQuaHetHan.map((l) => l.id)); xepNhomKhop((ds) => [...ds].sort(moiTruoc(hh))); }
  // Ý RIÊNG TRONG TITLE CỦA TRANG (anh 17/12/2026): tin ghi đúng ý đó đứng trước, cùng nhóm giữ nguyên thứ tự (thời gian / giá / đặc điểm)
  if (filters.nhomTrang?.uu.length && xepMacDinh && !coTuKhoa) {
    const uu = filters.nhomTrang.uu, hh = new Set(ketQuaHetHan.map((l) => l.id));
    const ghi = (l: Listing) => { const nd = `-${normalizeVi([l.title, l.desc, l.location, l.locationCu, l.projectName].filter(Boolean).join(" ")).replace(/[^a-z0-9]+/g, "-")}-`; return uu.some((c) => nd.includes(`-${c}-`)); };
    xepNhomKhop((ds) => { const co = ds.filter((l) => !hh.has(l.id) && ghi(l)), roi = new Set(co.map((l) => l.id)); return [...co, ...ds.filter((l) => !roi.has(l.id))]; });
  }

  // Đếm theo tỉnh: cùng bộ lọc đang chọn (loại hình, giá…), chỉ bỏ khu vực — lỗi 20/10/2026: "Bán condotel Đà Nẵng
  // theo khu vực" ghi Đà Nẵng (45) = mọi tin bán của tỉnh, trong khi trang chỉ có 3 tin condotel.
  const m = new Map<string, number>();
  // Tính CẢ tin hết hạn (anh 26/11/2026: "phải hiện đủ tất cả số lượng tin, còn + hết hạn")
  for (const { item: l } of smartFilter([...base, ...gocHetHan], { ...boNen, locations: [] }).filter((h) => h.tier === 1)) {
    if (l.banSao) continue; // bản kèm không phải tin riêng — không đếm
    const p = l.location.split(",").pop()?.trim() ?? "";
    if (p) m.set(p, (m.get(p) ?? 0) + 1);
  }

  const soTrang = Math.max(1, Math.ceil(ketQua.length / moiTrang));
  const trangHienTai = Math.min(Math.max(1, page), soTrang);
  const trang = ketQua.slice((trangHienTai - 1) * moiTrang, trangHienTai * moiTrang);
  const tangTheoId: Record<string, 1 | 2 | 3> = {};
  for (const l of trang) tangTheoId[l.id] = tierById.get(l.id) ?? 1;
  const boiDam: Record<string, string[]> = {};
  for (const l of trang) { const t = termsById.get(l.id); if (t?.length) boiDam[l.id] = t; }
  return {
    ketQua,
    trang,
    tong: ketQua.length,
    khop: (coTuKhoa ? chuTrong.length + khopDu.filter((l) => !daCo.has(l.id)).length : khopDu.length) + ketQuaHetHan.length, // tin là tin: hết hạn khớp đủ cũng đếm
    soTrang,
    trangHienTai,
    tangDau: trang[0] ? tierById.get(trang[0].id) ?? 1 : 1,
    boiDam,
    tangTheoId,
    khuVuc: [...m.entries()].sort((a, b) => b[1] - a[1]),
    tinhHieu: [...tinhChon],
    khoangRe,
    thongBao,
  };
}

/** Bộ lọc khởi đầu của trang danh sách: lọc theo địa chỉ + mặc định của trang (loại hình danh mục, tỉnh, bộ lọc pSEO).
 *  Dùng chung: ListingBrowser (trình duyệt) và trang 1 máy chủ dựng sẵn (lib/ketQuaDau) — hai nơi một cách tính. */
export function boLocKhoiDau(
  f: Filters,
  { initialTypes, initialProvince, initialFilters, muc }: { initialTypes?: string[]; initialProvince?: string; initialFilters?: Partial<Filters>; muc?: "ban" | "thue" },
): Filters {
  // ĐỊA CHỈ CÓ CÂU (?q= — bấm gợi ý, gửi link): các trường đọc từ câu THẮNG mặc định của trang (01/11/2026: bấm "căn hộ sơn trà…" sang trang
  // /mua-ban/can-ho-chung-cu/da-nang mà khu vực vẫn là cả Đà Nẵng). Cùng bộ đọc với ô tìm (locTuCau); câu vẫn giữ làm từ khoá.
  if (muc && f.keyword.trim()) {
    const c = locTuCau(f.keyword, muc);
    if (c.locations.length && !f.locations.length) f.locations = c.locations;
    if (c.types.length && !f.types.length) f.types = c.types;
    if (f.priceMin == null && f.priceMax == null) { f.priceMin = c.priceMin; f.priceMax = c.priceMax; }
    if (!f.beds) f.beds = c.beds;
    f.direction ||= c.direction; f.legal ||= c.legal; f.furnishing ||= c.furnishing;
    if (!f.dacDiem?.length && c.dacDiem?.length) f.dacDiem = c.dacDiem;
  }
  // Địa chỉ chưa chỉ định loại hình → lấy loại hình của danh mục đang xem
  if (initialTypes?.length && !f.types.length) f.types = [...initialTypes];
  // Trang khu vực: chưa chọn nơi nào → mặc định lọc đúng tỉnh của trang
  if (initialProvince && f.locations.length === 0) f.locations = [{ province: initialProvince }];
  if (initialFilters) {
    const g = initialFilters;
    if (g.locations?.length && f.locations.length === 0) f.locations = g.locations;
    if (g.types?.length && !f.types.length) f.types = [...g.types];
    if (g.priceMax != null && f.priceMax == null && f.priceMin == null) f.priceMax = g.priceMax;
    if (g.beds && !f.beds) f.beds = g.beds;
    if (g.direction && !f.direction) f.direction = g.direction;
    if (g.legal && !f.legal) f.legal = g.legal;
    // Trang pSEO dự án (04/12/2026): trường "Dự án" chọn sẵn → kết quả đúng dự án của URL
    if (g.project && !f.project) f.project = g.project;
    // Trang pSEO đặc điểm (pseo.ts boLocCua, 26/11/2026): chỉ khi trang truyền vào — bộ lọc thường không truyền hai ô này, không đổi
    if (g.keyword && !f.keyword.trim()) f.keyword = g.keyword;
    if (g.dacDiem?.length && !f.dacDiem?.length) f.dacDiem = [...g.dacDiem];
    if (g.dacDiemTrang && !f.dacDiemTrang) f.dacDiemTrang = g.dacDiemTrang;
    if (g.giuThuTu) f.giuThuTu = true;
    if (g.noiDuAn) f.noiDuAn = g.noiDuAn;
    if (g.nhomTrang) f.nhomTrang = g.nhomTrang;
  }
  return f;
}

// Điểm bản đồ của một tin — chuyển sang src/lib/diemBanDo.ts (bản đồ nhiều tin dùng thẳng, không kéo cả tệp lọc này).
export { diemTuTin } from "@/lib/diemBanDo";
