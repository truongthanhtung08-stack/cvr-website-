// ═══════════════════════════════════════════════════════════════════════════
// DANH MỤC LOẠI HÌNH THEO ĐƯỜNG DẪN RIÊNG (/mua-ban/can-ho-chung-cu …)
// ---------------------------------------------------------------------------
// Đây là NGUỒN DUY NHẤT cho:
//   · các mục trong menu Header (Mua bán · Cho thuê · Dự án)
//   · các trang danh mục thật /mua-ban/[loai], /cho-thue/[loai], /du-an/[loai]
//   · sitemap.xml
//
// Vì sao phải có: trước đây menu trỏ tới ~29 đường dẫn loại hình nhưng KHÔNG có
// trang nào nhận → /mua-ban/can-ho-chung-cu và /cho-thue/* trả 404, còn
// /du-an/* rơi vào trang chi tiết dự án và hiện "Không tìm thấy dự án" (soft 404).
// Đây đúng là nhóm từ khoá đáng giá nhất của một sàn BĐS
// ("căn hộ chung cư Đà Nẵng", "nhà riêng cho thuê Huế"…) nên phải là trang thật.
//
// `types` khớp đúng tên loại hình trong filters.ts (saleTypeGroups /
// rentTypeGroups) để trang danh mục lọc được bằng bộ lọc sẵn có.
// ═══════════════════════════════════════════════════════════════════════════

import { normalizeVi, typeGroupsFor, tenLoaiHinh } from "./filters";

export type Category = {
  slug: string;
  label: string;      // nhãn trong menu
  h1: string;         // tiêu đề H1 trên trang danh mục
  tuKhoa?: string;    // chữ người tìm gõ (bộ từ khoá 16/10/2026) — dùng cho tiêu đề trang pSEO; trống = h1
  title: string;      // thẻ <title> cho Google
  desc: string;       // thẻ description
  types: string[];    // các loại hình trong filters.ts thuộc danh mục này
};


// ── MUA BÁN (khớp menu Header) ─────────────────────────────────────────────
export const saleCategories: Category[] = [
  {
    slug: "can-ho-chung-cu", label: "Căn hộ chung cư",
    h1: "Bán căn hộ chung cư", title: `Bán căn hộ chung cư`,
    desc: `Mua bán căn hộ chung cư — giá thật, hình thật, lọc theo khu vực, diện tích và mức giá.`,
    types: ["Căn hộ", "Chung cư", "Căn hộ dịch vụ", "Condotel"],
  },
  {
    slug: "nha-rieng", label: "Nhà riêng",
    h1: "Bán nhà riêng", title: `Bán nhà riêng`,
    desc: `Mua bán nhà riêng, nhà trong hẻm — cập nhật liên tục, lọc theo quận/huyện và mức giá.`,
    types: ["Nhà riêng"],
  },
  {
    slug: "biet-thu-lien-ke", label: "Nhà biệt thự, liền kề",
    h1: "Bán biệt thự, nhà liền kề", tuKhoa: "Bán biệt thự", title: `Bán biệt thự, nhà liền kề`,
    desc: `Mua bán biệt thự, nhà liền kề — dự án và nhà lẻ, đầy đủ pháp lý.`,
    // Villa = biệt thự (chủ dự án 21/10/2026: "Villa biển gần Hội An" phải ra cả tin loại "Villa / Biệt thự biển")
    types: ["Nhà biệt thự / Liền kề", "Villa / Biệt thự biển"],
  },
  {
    slug: "nha-mat-pho", label: "Nhà mặt phố",
    h1: "Bán nhà mặt phố", title: `Bán nhà mặt phố`,
    desc: `Mua bán nhà mặt phố, nhà mặt tiền kinh doanh.`,
    types: ["Nhà mặt phố"],
  },
  {
    slug: "shophouse", label: "Shophouse, nhà phố thương mại",
    h1: "Bán shophouse, nhà phố thương mại", title: `Bán shophouse, nhà phố thương mại`,
    desc: `Mua bán shophouse, nhà phố thương mại — vị trí kinh doanh, dòng tiền cho thuê.`,
    types: ["Shophouse / Nhà phố thương mại"],
  },
  {
    // Con của nhóm Đất (chủ dự án 29/10/2026): đất nông nghiệp, đất vườn, đất trang trại — loại con ở ô "Loại đất"
    // THỨ TỰ = form đăng tin: Đất · Đất nền (07/11/2026)
    slug: "dat-nong-nghiep", label: "Đất", // "Đất" = các loại đất khác (anh 05/11/2026) — giữ địa chỉ trang
    h1: "Bán đất nông nghiệp", title: `Bán đất nông nghiệp, đất vườn, đất trang trại`,
    desc: `Mua bán đất nông nghiệp, đất vườn, đất trang trại.`,
    types: ["Đất khác"],
  },
  {
    // TÊN MỤC = MỘT NGUỒN cho menu ≡, form đăng tin, bộ lọc, trang tin, đường dẫn trang (anh 05/11 + 07/11/2026: "đổi loại hình ở menu tổng thì
    // mọi thứ phải đổi theo"). H1, tiêu đề Google giữ nguyên.
    slug: "dat-nen-du-an", label: "Đất nền",
    h1: "Bán đất nền dự án", tuKhoa: "Bán đất nền", title: `Bán đất nền dự án`,
    desc: `Mua bán đất nền dự án — pháp lý rõ ràng, giá theo từng phân khu.`,
    types: ["Đất nền / Đất nền dự án"],
  },
  {
    slug: "dat", label: "Đất",
    h1: "Bán đất", title: `Bán đất thổ cư, đất nông nghiệp`,
    desc: `Mua bán đất thổ cư, đất nông nghiệp — lọc theo diện tích và mức giá.`,
    types: ["Đất khác", "Đất nền / Đất nền dự án"],
  },
  {
    slug: "condotel", label: "Condotel",
    h1: "Bán condotel", title: `Bán condotel`,
    // ⚠️ KHÔNG viết "cam kết lợi nhuận" — Coastal Land là cổng thông tin, không
    // hứa lợi nhuận thay chủ đầu tư. Mức lợi nhuận (nếu có) do NGƯỜI ĐĂNG khai
    // trong trường "Cam kết lợi nhuận" của tin, không phải Coastal Land cam kết.
    desc: `Mua bán condotel, căn hộ khách sạn — vị trí ven biển, thông tin pháp lý rõ ràng.`,
    types: ["Condotel"],
  },
  {
    // Con của BĐS nghỉ dưỡng (cây menu 29/10/2026). Tin villa vẫn hiện cả ở trang Biệt thự, liền kề (chủ dự án 21/10/2026)
    slug: "villa-biet-thu-bien", label: "Villa, biệt thự biển",
    h1: "Bán villa, biệt thự biển", title: `Bán villa, biệt thự biển`,
    desc: `Mua bán villa, biệt thự biển nghỉ dưỡng.`,
    types: ["Villa / Biệt thự biển"],
  },
  // "Trang trại / Khu nghỉ dưỡng" (D18) tách đôi theo chủ dự án 29/10/2026 (D24): "Trang trại" đổi thành Homestay, Farmstay;
  // Khu nghỉ dưỡng trang riêng — cả hai thuộc nhóm BĐS nghỉ dưỡng. Đất trang trại thuần nông nghiệp → loại Đất nông nghiệp.
  // Đường dẫn cũ /mua-ban/trang-trai-nghi-duong chuyển hẳn về /mua-ban/khu-nghi-duong (next.config.ts).
  {
    slug: "homestay-farmstay", label: "Homestay, Farmstay",
    h1: "Bán homestay, farmstay", title: `Bán homestay, farmstay`,
    desc: `Mua bán homestay, farmstay.`,
    types: ["Homestay / Farmstay"],
  },
  {
    slug: "khu-nghi-duong", label: "Khu nghỉ dưỡng",
    h1: "Bán khu nghỉ dưỡng", title: `Bán khu nghỉ dưỡng, resort`,
    desc: `Mua bán khu nghỉ dưỡng, resort.`,
    types: ["Khu nghỉ dưỡng"],
  },
  {
    slug: "kho-nha-xuong", label: "Đất, kho bãi, nhà xưởng",
    h1: "Bán kho, nhà xưởng", tuKhoa: "Bán kho xưởng", title: `Bán kho, nhà xưởng, đất công nghiệp`,
    desc: `Mua bán kho bãi, nhà xưởng và đất công nghiệp.`,
    types: ["Kho / Nhà xưởng", "Đất công nghiệp"],
  },
  {
    slug: "bds-khac", label: "Bất động sản khác",
    h1: "Bán bất động sản khác", title: `Bán bất động sản khác`,
    desc: `Các loại bất động sản khác đang bán.`,
    types: ["Bất động sản khác"],
  },
];

// ── CHO THUÊ (khớp menu Header) ────────────────────────────────────────────
export const rentCategories: Category[] = [
  {
    slug: "can-ho-chung-cu", label: "Căn hộ chung cư",
    h1: "Cho thuê căn hộ chung cư", tuKhoa: "Cho thuê căn hộ", title: `Cho thuê căn hộ chung cư`,
    desc: `Cho thuê căn hộ chung cư — giá thuê theo tháng, đầy đủ nội thất, lọc theo khu vực.`,
    types: ["Căn hộ", "Chung cư", "Căn hộ dịch vụ", "Condotel"],
  },
  {
    // Condotel = loại con của Căn hộ chung cư (anh 10/12/2026)
    slug: "condotel", label: "Condotel",
    h1: "Cho thuê condotel", title: `Cho thuê condotel`,
    desc: `Cho thuê condotel, căn hộ khách sạn.`,
    types: ["Condotel"],
  },
  {
    slug: "nha-rieng", label: "Nhà riêng",
    h1: "Cho thuê nhà riêng", title: `Cho thuê nhà riêng`,
    desc: `Cho thuê nhà riêng nguyên căn — cập nhật liên tục.`,
    types: ["Nhà riêng"],
  },
  {
    slug: "biet-thu-lien-ke", label: "Nhà biệt thự, liền kề",
    h1: "Cho thuê biệt thự, nhà liền kề", tuKhoa: "Cho thuê biệt thự", title: `Cho thuê biệt thự, nhà liền kề`,
    desc: `Cho thuê biệt thự, nhà liền kề — ở dài hạn và lưu trú.`,
    types: ["Biệt thự / Liền kề"],
  },
  {
    slug: "nha-mat-pho", label: "Nhà mặt phố",
    h1: "Cho thuê nhà mặt phố", title: `Cho thuê nhà mặt phố`,
    desc: `Cho thuê nhà mặt phố, mặt tiền kinh doanh.`,
    types: ["Nhà mặt phố"],
  },
  {
    slug: "shophouse", label: "Shophouse, nhà phố thương mại",
    h1: "Cho thuê shophouse, nhà phố thương mại", title: `Cho thuê shophouse, nhà phố thương mại`,
    desc: `Cho thuê shophouse, nhà phố thương mại.`,
    types: ["Nhà phố thương mại"],
  },
  // CHO THUÊ ĐẤT (12/11/2026) — cùng cây với Mua bán: cha "Đất" + con Đất · Đất nền. Trang chỉ index khi đủ tin (NGUONG_INDEX_DANH_MUC).
  {
    slug: "dat-nong-nghiep", label: "Đất",
    h1: "Cho thuê đất", title: `Cho thuê đất nông nghiệp, đất vườn, đất trang trại`,
    desc: `Cho thuê đất nông nghiệp, đất vườn, đất trang trại.`,
    types: ["Đất khác"],
  },
  {
    slug: "dat-nen-du-an", label: "Đất nền",
    h1: "Cho thuê đất nền", title: `Cho thuê đất nền`,
    desc: `Cho thuê đất nền, mặt bằng đất trống.`,
    types: ["Đất nền / Đất nền dự án"],
  },
  {
    slug: "dat", label: "Đất",
    h1: "Cho thuê đất", title: `Cho thuê đất`,
    desc: `Cho thuê đất thổ cư, đất nông nghiệp, đất trống.`,
    types: ["Đất khác", "Đất nền / Đất nền dự án"],
  },
  {
    slug: "phong-tro", label: "Nhà trọ, phòng trọ",
    h1: "Cho thuê nhà trọ, phòng trọ", tuKhoa: "Cho thuê phòng trọ", title: `Cho thuê phòng trọ, nhà trọ`,
    desc: `Cho thuê phòng trọ, nhà trọ giá rẻ — gần trường học, khu công nghiệp.`,
    types: ["Nhà trọ / Phòng trọ"],
  },
  {
    // Homestay, Farmstay có cả mua bán lẫn cho thuê (chủ dự án 29/10/2026) — thuê nguyên căn / thuê để kinh doanh, không đặt phòng
    slug: "homestay-farmstay", label: "Homestay, Farmstay",
    h1: "Cho thuê homestay, farmstay", title: `Cho thuê homestay, farmstay`,
    desc: `Cho thuê homestay, farmstay nguyên căn.`,
    types: ["Homestay / Farmstay"],
  },
  {
    slug: "van-phong", label: "Văn phòng",
    h1: "Cho thuê văn phòng", title: `Cho thuê văn phòng`,
    desc: `Cho thuê văn phòng, toà nhà văn phòng — giá theo m²/tháng.`,
    types: ["Văn phòng"],
  },
  {
    slug: "cua-hang-ki-ot", label: "Cửa hàng, ki ốt",
    h1: "Cho thuê cửa hàng, ki ốt", tuKhoa: "Cho thuê mặt bằng", title: `Cho thuê mặt bằng, cửa hàng, ki ốt`,
    desc: `Cho thuê mặt bằng bán lẻ, cửa hàng, ki ốt.`,
    types: ["Mặt bằng / Cửa hàng bán lẻ"],
  },
  {
    // Bỏ chữ "đất" (12/11/2026): Cho thuê đã có mục Đất riêng — hai mục cùng chữ "đất" làm khách chọn nhầm
    slug: "kho-nha-xuong", label: "Đất, kho bãi, nhà xưởng",
    h1: "Cho thuê kho, nhà xưởng", tuKhoa: "Cho thuê kho xưởng", title: `Cho thuê kho bãi, nhà xưởng`,
    desc: `Cho thuê kho bãi, nhà xưởng.`,
    types: ["Thuê đất / Nhà xưởng / Kho bãi"],
  },
  {
    slug: "bds-khac", label: "Bất động sản khác",
    h1: "Cho thuê bất động sản khác", title: `Cho thuê bất động sản khác`,
    desc: `Các loại bất động sản khác đang cho thuê.`,
    types: ["Bất động sản khác"],
  },
];

// ── NHÓM "NHÀ" CHỈ DÙNG CHO TRANG pSEO (không vào menu) ─────────────────────
// "bán nhà <nơi>" / "cho thuê nhà <nơi>" là nhóm từ khoá đông người gõ nhất (docs/BO-TU-KHOA-PSEO.md),
// gồm mọi loại nhà. Trang /mua-ban/nha/<tỉnh>…; cổng chống trùng tự giữ một trong "nhà" / "nhà riêng".
export const saleNhaPseo: Category = {
  slug: "nha", label: "Nhà", h1: "Bán nhà", title: "Bán nhà", desc: "Mua bán nhà",
  types: ["Nhà riêng", "Nhà mặt phố", "Nhà biệt thự / Liền kề", "Shophouse / Nhà phố thương mại", "Villa / Biệt thự biển"], // Nhà = mọi loại nhà (anh 17/12/2026)
};
export const rentNhaPseo: Category = {
  slug: "nha", label: "Nhà", h1: "Cho thuê nhà", title: "Cho thuê nhà", desc: "Cho thuê nhà",
  types: ["Nhà riêng", "Nhà mặt phố", "Nhà phố thương mại", "Biệt thự / Liền kề"],
};
// Trang NHÓM (chuẩn thống nhất 17/10/2026): gộp loại hình cùng nhóm — bấm nhóm ra mọi tin trong nhóm.
export const saleNghiDuongPseo: Category = {
  slug: "nghi-duong", label: "BĐS nghỉ dưỡng", h1: "Bán bất động sản nghỉ dưỡng", tuKhoa: "Bán bất động sản nghỉ dưỡng",
  title: "Bán bất động sản nghỉ dưỡng", desc: "Mua bán bất động sản nghỉ dưỡng: villa biển, homestay, farmstay, khu nghỉ dưỡng",
  types: ["Villa / Biệt thự biển", "Homestay / Farmstay", "Khu nghỉ dưỡng"],
};
export const rentVanPhongMatBangPseo: Category = {
  slug: "van-phong-mat-bang", label: "Văn phòng, mặt bằng", h1: "Cho thuê văn phòng, mặt bằng", tuKhoa: "Cho thuê văn phòng, mặt bằng",
  title: "Cho thuê văn phòng, mặt bằng", desc: "Cho thuê văn phòng, mặt bằng kinh doanh, cửa hàng, ki ốt",
  types: ["Văn phòng", "Mặt bằng / Cửa hàng bán lẻ"],
};
export const rentNghiDuongPseo: Category = {
  slug: "nghi-duong", label: "BĐS nghỉ dưỡng", h1: "Cho thuê bất động sản nghỉ dưỡng", title: "Cho thuê bất động sản nghỉ dưỡng",
  desc: "Cho thuê bất động sản nghỉ dưỡng: homestay, farmstay",
  types: ["Homestay / Farmstay"],
};
/** Trang nhóm theo mục đích — thêm nhóm mới: thêm một dòng. */
export const nhomPseo = (muc: "ban" | "thue"): Category[] =>
  muc === "thue" ? [rentNhaPseo, rentVanPhongMatBangPseo, rentNghiDuongPseo] : [saleNhaPseo, saleNghiDuongPseo];

// ── DỰ ÁN (khớp menu Header) — lọc theo trường `type` của dự án ─────────────
export const projectCategories: Category[] = [
  { slug: "can-ho-chung-cu", label: "Căn hộ chung cư", h1: "Dự án căn hộ chung cư", title: `Dự án căn hộ chung cư`, desc: `Danh sách dự án căn hộ chung cư — tiến độ, giá bán, mặt bằng và tiện ích.`, types: ["Căn hộ", "Chung cư"] },
  { slug: "khu-do-thi-moi", label: "Khu đô thị mới", h1: "Dự án khu đô thị mới", title: `Dự án khu đô thị mới`, desc: `Tra cứu dự án khu đô thị mới: vị trí, chủ đầu tư, quy mô, tình trạng, hình ảnh và tin mua bán, cho thuê trong dự án.`, types: ["Khu đô thị"] },
  { slug: "khu-nghi-duong", label: "Khu nghỉ dưỡng, sinh thái", h1: "Dự án khu nghỉ dưỡng, sinh thái", title: `Dự án nghỉ dưỡng, sinh thái`, desc: `Tra cứu dự án khu nghỉ dưỡng, sinh thái: vị trí, chủ đầu tư, quy mô, tình trạng, hình ảnh và tin mua bán, cho thuê trong dự án.`, types: ["Nghỉ dưỡng", "Sinh thái"] },
  { slug: "nha-o-xa-hoi", label: "Nhà ở xã hội", h1: "Dự án nhà ở xã hội", title: `Dự án nhà ở xã hội`, desc: `Tra cứu dự án nhà ở xã hội: vị trí, chủ đầu tư, quy mô, tình trạng, hình ảnh và tin mua bán, cho thuê trong dự án.`, types: ["Nhà ở xã hội"] },
  { slug: "cao-oc-van-phong", label: "Cao ốc văn phòng", h1: "Dự án cao ốc văn phòng", title: `Dự án cao ốc văn phòng`, desc: `Tra cứu dự án cao ốc văn phòng: vị trí, chủ đầu tư, quy mô, tình trạng, hình ảnh và tin mua bán, cho thuê trong dự án.`, types: ["Văn phòng"] },
  { slug: "trung-tam-thuong-mai", label: "Trung tâm thương mại", h1: "Dự án trung tâm thương mại", title: `Dự án trung tâm thương mại`, desc: `Tra cứu dự án trung tâm thương mại: vị trí, chủ đầu tư, quy mô, tình trạng, hình ảnh và tin mua bán, cho thuê trong dự án.`, types: ["Thương mại"] },
  { slug: "biet-thu-lien-ke", label: "Biệt thự, liền kề", h1: "Dự án biệt thự, liền kề", title: `Dự án biệt thự, liền kề`, desc: `Tra cứu dự án biệt thự, liền kề: vị trí, chủ đầu tư, quy mô, tình trạng, hình ảnh và tin mua bán, cho thuê trong dự án.`, types: ["Biệt thự", "Liền kề", "Villa"] },
  // Một dự án có thể có NHIỀU loại hình (chủ dự án 22/10/2026): đất nền, nhà phố, biệt thự/villa, shophouse…
  // → dự án hiện ở mọi nhóm nó có (so "chứa" trên trường type).
  { slug: "dat-nen", label: "Đất nền", h1: "Dự án đất nền", title: `Dự án đất nền`, desc: `Tra cứu dự án đất nền: vị trí, chủ đầu tư, quy mô, tình trạng, hình ảnh và tin mua bán trong dự án.`, types: ["Đất nền", "Đất"] },
  { slug: "nha-pho", label: "Nhà phố", h1: "Dự án nhà phố", title: `Dự án nhà phố`, desc: `Tra cứu dự án nhà phố: vị trí, chủ đầu tư, quy mô, tình trạng, hình ảnh và tin mua bán, cho thuê trong dự án.`, types: ["Nhà phố"] },
  { slug: "shophouse", label: "Shophouse", h1: "Dự án shophouse", title: `Dự án shophouse`, desc: `Tra cứu dự án shophouse: vị trí, chủ đầu tư, quy mô, tình trạng, hình ảnh và tin mua bán, cho thuê trong dự án.`, types: ["Shophouse"] },
];

// CÂY MENU LOẠI HÌNH CHA – CON (chủ dự án 29/10/2026, D24: "hệ thống hết lại cây menu mua bán / cho thuê, chuẩn và logic theo
// cha – con"). Một nguồn: nhóm cha = nhóm loại hình của bộ lọc (filters.ts) · trang cha = trang nhóm (nhomPseo) hoặc trang loại
// phủ đủ nhóm · con = các trang loại còn lại của nhóm. Trang loại thuộc nhóm chứa loại hình ĐẦU TIÊN của nó (Biệt thự, liền kề
// có cả villa biển → vẫn thuộc Nhà). Thêm loại / nhóm ở filters.ts + categories.ts là menu tự đủ.
export type NhanhMenu = { label: string; cha: Category; con: Category[] };
export function cayLoaiHinh(muc: "ban" | "thue"): NhanhMenu[] {
  const ds = muc === "thue" ? rentCategories : saleCategories;
  return typeGroupsFor(muc).flatMap((g) => {
    // thứ tự con = thứ tự loại hình trong nhóm (cây chung filters.ts) — menu ≡, form đăng tin, bộ lọc xếp giống nhau (07/11/2026)
    const cats = ds.filter((c) => g.items.includes(c.types[0])).sort((a, b) => g.items.indexOf(a.types[0]) - g.items.indexOf(b.types[0]));
    const cha = nhomPseo(muc).find((n) => n.label === g.label) ?? cats.find((c) => g.items.every((t) => c.types.includes(t))) ?? cats[0];
    if (!cha) return [];
    return [{ label: g.label === "Khác" ? cha.label : g.label, cha, con: cats.filter((c) => c !== cha) }];
  });
}

// CÂY LOẠI HÌNH CHO Ô CHỌN (form khách + admin đăng tin) — KHỚP A–Z VỚI MENU WEB (chủ dự án 05/11/2026: "từ admin, khách chọn đến
// hiển thị trên web theo loại hình này; loại cha phải có mục chọn là Đất"). Cha = tên nhóm menu (cayLoaiHinh) · con = loại hình
// lưu trong tin (giá trị KHÔNG đổi — tin cũ, tệp nạp, trang lọc vẫn khớp) · chữ hiện của con = tên trang menu khi trang đó chỉ
// gồm đúng loại hình này ("Đất khác" → "Các loại đất khác"), không thì tên loại hình (tenLoaiHinh).
// Nhóm Đất (chủ dự án 05/11/2026: "Đất = các loại đất khác" · "Loại hình: Đất - đất nền - đất nền dự án" · "3 cái này là loại
// hình, đặc điểm thuộc loại hình này bố trí mục con"): ba con Đất · Đất nền · Đất nền dự án. Giá trị LƯU không đổi: "Đất" = "Đất khác"
// (trang /mua-ban/dat-nong-nghiep); "Đất nền" và "Đất nền dự án" cùng loại hình "Đất nền / Đất nền dự án", phân biệt bằng ô Loại đất
// (mã chọn "<loại hình>::<loại đất>" — tachChonLoaiHinh tách ra). Đặc điểm của loại nằm ở mục Đặc điểm ngay dưới.
export const TACH_CHON = "::";
const DAT_NEN = "Đất nền / Đất nền dự án";
// tên của loại hình lấy từ TÊN MỤC MENU (saleCategories / rentCategories) — ở đây chỉ còn mục chọn ghép loại đất "Đất nền dự án"
const TEN_CHON: Record<string, string> = { [`${DAT_NEN}${TACH_CHON}Đất nền dự án`]: "Đất nền dự án" };
const THU_TU_CHON: Record<string, string[]> = { "Đất": ["Đất khác", DAT_NEN, `${DAT_NEN}${TACH_CHON}Đất nền dự án`] };
export function tachChonLoaiHinh(v: string): { type: string; loaiCon: string } {
  const [type, loaiCon = ""] = v.split(TACH_CHON);
  return { type, loaiCon };
}
/** Tên loại hình hiện cho khách — ĐÚNG TÊN MỤC ĐÃ CHỌN trong ô chọn (Căn hộ · Đất nền · Nhà riêng…), dùng chung form khách, form admin,
 *  trang tin. KHÔNG ghép tên nhóm cha vào trước (chủ dự án 05/11/2026 bác "Căn hộ, chung cư · Căn hộ" — lặp chữ). */
export function tenLoaiHinhDayDu(type: string, purpose: string | null | undefined, landType?: string): string {
  return tenLoaiHinhMenu(giaTriChonLoaiHinh(type, landType), purpose === "thue" || purpose === "can-thue" ? "thue" : "ban");
}
/** Loại đất đã nằm trong tên loại hình (Đất nền dự án) → trang tin không lặp dòng "Loại đất". */
export function loaiConDaTrongTen(type: string, key: string, value: string): boolean {
  return key === "landType" && giaTriChonLoaiHinh(type, value) !== type;
}
/** Ô Đặc điểm theo đúng mục đã chọn trong nhóm Đất: "Đất nền" — ô Loại đất bỏ "Đất nền dự án" (đã là loại hình riêng);
 *  "Đất nền dự án" — ẩn ô Loại đất (đã xác định khi chọn loại hình) và Diện tích đất ở. Loại khác: giữ nguyên. */
export function oTheoMucChon<F extends { key: string; options?: string[] }>(fields: F[], type: string, landType: string | undefined): F[] {
  if (type !== DAT_NEN) return fields;
  // Đất nền dự án: ô Loại đất riêng (loaiDatDuAn — 12/11/2026) thay landType (landType đã là "Đất nền dự án")
  if (landType === "Đất nền dự án") return fields.filter((f) => f.key !== "landType" && f.key !== "resiArea"); // đất nền dự án đã là đất ở
  return fields.filter((f) => f.key !== "loaiDatDuAn").map((f) => (f.key === "landType" ? { ...f, options: (f.options ?? []).filter((o) => o !== "Đất nền dự án") } : f));
}
/** Giá trị đang chọn cho ô chọn loại hình (gộp loại đất khi là "Đất nền dự án"). */
export function giaTriChonLoaiHinh(type: string, loaiCon: string | undefined): string {
  const ma = `${type}${TACH_CHON}${loaiCon ?? ""}`;
  return TEN_CHON[ma] ? ma : type;
}
export function nhomChonLoaiHinh(muc: "ban" | "thue"): { label: string; items: string[] }[] {
  return typeGroupsFor(muc).map((g) => ({
    label: g.label === "Khác" ? "Bất động sản khác" : g.label,
    items: THU_TU_CHON[g.label] && g.items.every((t) => THU_TU_CHON[g.label].includes(t)) ? THU_TU_CHON[g.label] : g.items,
  }));
}
export function tenLoaiHinhMenu(type: string, muc: "ban" | "thue"): string {
  if (TEN_CHON[type]) return TEN_CHON[type];
  const c = (muc === "thue" ? rentCategories : saleCategories).find((x) => x.types.length === 1 && x.types[0] === type);
  return c ? c.label : tenLoaiHinh(type);
}

export function findCategory(list: Category[], slug: string): Category | undefined {
  return list.find((c) => c.slug === slug);
}

// LOẠI HÌNH CỦA TIN → ĐÚNG MỘT MỤC TRONG CÂY (anh 17/12/2026: "cấu trúc loại hình cha – con cho chuẩn", khớp Admin đăng tin + Admin từ khoá).
// Tin cũ / tệp nạp ghi tên không còn trong cây ("Kho, nhà xưởng, đất", "Căn hộ chung cư", "Đất nền / Đất", "Biệt thự / Villa"…) trước đây không
// vào trang loại hình nào (đo 17/12: 8 tin mất). Nay đọc về mục cùng nghĩa của đúng mục đích; chữ lạ → "Bất động sản khác". Không đổi dữ liệu.
const VE_MUC: [RegExp, RegExp][] = [
  [/condotel/, /^condotel/], [/can ho dich vu|chung cu mini/, /^can ho dich vu/], [/can ho/, /^can ho$/], [/chung cu/, /^chung cu/],
  [/shophouse|nha pho thuong mai/, /shophouse|nha pho thuong mai/], [/biet thu bien/, /villa|biet thu/], [/biet thu|lien ke|villa/, /lien ke/],
  [/mat pho|mat tien/, /^nha mat pho/], [/phong tro|nha tro/, /phong tro/], [/van phong/, /^van phong/], [/mat bang|cua hang|ki ?ot/, /^mat bang/],
  [/homestay|farmstay/, /homestay/], [/nghi duong|resort/, /nghi duong|homestay/], [/kho|xuong/, /xuong/], [/dat cong nghiep/, /^dat cong nghiep|xuong/],
  [/dat nen/, /^dat nen/], [/^dat/, /^dat khac/], [/^nha( rieng| o| pho| cap| vuon| nguyen can)?/, /^nha rieng/],
];
export function loaiTheoCay(type: string, muc: "ban" | "thue"): string {
  const muc1 = typeGroupsFor(muc).flatMap((g) => g.items);
  if (!type || muc1.includes(type)) return type;
  const t = normalizeVi(type);
  if (/^(khach san|nha nghi|nha hang|toa nha)/.test(t)) return "Bất động sản khác";
  const dich = VE_MUC.find(([tu]) => tu.test(t))?.[1];
  return (dich && muc1.find((x) => dich.test(normalizeVi(x)))) || "Bất động sản khác";
}

// CỔNG INDEX CHO TRANG DANH MỤC GỐC (chủ dự án 20/10/2026: "cái gì không đủ tiêu chí thì không index") — cùng ngưỡng
// với trang pSEO (NGUONG_INDEX, src/lib/pseo.ts). Đếm tin còn hạn đúng mục đích + đúng loại hình của danh mục, bỏ bản kèm.
// Dùng ở metadata trang /mua-ban/<loại>, /cho-thue/<loại> và ở sitemap — hai nơi luôn khớp nhau.
export const NGUONG_INDEX_DANH_MUC = 2; // anh 18/11/2026: cùng cổng 2 tin với pSEO (trước 3)
export function soTinDanhMuc(ds: { type: string; purpose?: string; banSao?: unknown }[], c: Category, muc: "ban" | "thue"): number {
  return ds.filter((l) => !l.banSao && ((l.purpose ?? "ban") === "thue" ? "thue" : "ban") === muc && c.types.includes(l.type)).length;
}

// Dự án thuộc nhóm loại hình — một dự án có nhiều loại hình thì thuộc nhiều nhóm (22/10/2026).
// Dùng chung cho trang /du-an/<nhóm> và sitemap (nhóm chưa có dự án nào: không index, không khai sitemap).
export function duAnThuocNhom<T extends { type?: string | null }>(projects: T[], c: Category): T[] {
  const bo = (x: string) => x.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
  const keys = c.types.map(bo);
  return projects.filter((p) => { const t = bo(p.type ?? ""); return keys.some((k) => t.includes(k)); });
}
