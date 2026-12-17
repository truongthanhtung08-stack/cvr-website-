// Danh mục đơn vị hành chính — HAI HỆ, ĐỦ TOÀN QUỐC.
//   • Hệ CŨ (ngày 30/06/2025, trước sáp nhập): `provincesOld` — 63 tỉnh · 696 quận/huyện · 10.035 phường/xã,
//     mỗi phường cũ kèm CHỈ SỐ phường mới tương ứng (ánh xạ chính thức, không phải dò tên);
//     471 xã bị chia về nhiều xã mới có thêm `them`.
//   • Hệ MỚI (sau sáp nhập 2025, cập nhật tới NQ 388/NQ-UBTVQH16): `provincesNew` — 34 tỉnh · 3.321 phường/xã.
//   Sinh lại bằng scripts/sinh-don-vi-hanh-chinh.mjs.
// Hai bảng đó là dữ liệu gốc, sinh tự động từ nguồn mở — không sửa tay. File này
// chỉ nối hai hệ lại với nhau (`provinceMergers`) và cung cấp hàm tra cứu.

// Dữ liệu qua diaDanhNguon: máy chủ có sẵn; trình duyệt nạp sau khi trang hiện (mảng rỗng tới lúc đó — xem useDiaDanh).
import { provincesNew, provincesOld, daCoDiaDanh, khiCoDiaDanh } from "./diaDanhNguon";

export type Ward = string;

export type District = {
  name: string;
  wards: Ward[];
  /** Tỉnh CŨ (trước sáp nhập 2025) mà quận/huyện này thuộc về. Phải ghi ở mọi tỉnh
   *  mới gộp từ NHIỀU tỉnh cũ — không ghi thì chọn "Địa chỉ cũ" sẽ ra những cặp
   *  sai như "Đà Nẵng → Hội An" (Hội An vốn thuộc Quảng Nam). */
  tinhCu?: string;
};

export type Province = {
  name: string;
  districts: District[];
};


// Quận/huyện của MỘT TỈNH CŨ. Cấp quận/huyện chỉ còn tồn tại ở hệ cũ, nên tham số
// ở đây là TÊN TỈNH TRƯỚC SÁP NHẬP ("Quảng Nam", "Bình Định"…).
//
// Bảng `provinces` là bảng LAI: khoá theo tên tỉnh MỚI nhưng cấp dưới là quận/huyện
// CŨ gộp chung của nhiều tỉnh cũ. Vì vậy phải quy về tỉnh mới để tìm, rồi lọc lại
// theo `tinhCu` — nếu không sẽ ra những cặp sai như "Đà Nẵng → Hội An".
function quanHuyenCua(provinceName: string): District[] {
  // Tên tỉnh CŨ → tra thẳng danh mục 63 tỉnh trước sáp nhập.
  const cu = provincesOld.find((x) => x.name === provinceName);
  if (cu) return cu.districts.map((d) => ({ ...d, tinhCu: provinceName }));
  // Tin cũ lưu theo TÊN MỚI ("Đà Nẵng", "Huế") → trả trọn quận/huyện của mọi tỉnh
  // cũ đã gộp vào, để dữ liệu đã đăng vẫn tra được.
  return quanHuyenToanTinh(provinceName);
}

// Toàn bộ quận/huyện CŨ nằm trong một tỉnh — gồm MỌI tỉnh cũ đã gộp vào nó.
// Dùng khi chỉ biết tên tỉnh hiện hành (bản đồ trả về) mà cần dò xem một địa danh
// thuộc tỉnh cũ nào: ghim ở Hội An, bản đồ nói "Đà Nẵng", tra bảng này ra Quảng Nam.
export function quanHuyenToanTinh(tenTinh: string): District[] {
  const tinhMoi = newProvinceOf(tenTinh);
  return provinces.find((p) => p.name === tinhMoi)?.districts ?? [];
}

// Lấy danh sách quận/huyện theo tên tỉnh cũ (rỗng nếu không khớp)
export function districtsOf(provinceName: string): string[] {
  return quanHuyenCua(provinceName).map((d) => d.name);
}

// Lấy danh sách phường/xã theo tỉnh cũ + quận/huyện (rỗng nếu không khớp)
export function wardsOf(provinceName: string, districtName: string): string[] {
  return quanHuyenCua(provinceName).find((d) => d.name === districtName)?.wards ?? [];
}

// ═══════════════════════════════════════════════════════════════════════════
// HAI HỆ ĐƠN VỊ HÀNH CHÍNH — khách chọn 1 trong 2 (nút bật/tắt trên bộ lọc):
//   • "cu"  = TRƯỚC sát nhập — 3 cấp: Tỉnh → Quận/Huyện → Phường/Xã (dữ liệu `provincesOld`)
//   • "moi" = SAU sát nhập 2025 — 2 cấp: Tỉnh → Phường/Xã (dữ liệu `provincesNew`, bỏ Quận/Huyện)
// Áp dụng đồng bộ cho Dự án · Mua bán · Cho thuê, cả PC & Mobile.
// ═══════════════════════════════════════════════════════════════════════════
export type GeoMode = "cu" | "moi";

// Tên tỉnh/thành hệ MỚI — dùng cho select cấp 1 khi mode = "moi"
// GHI SẴN 34 tên (đúng thứ tự provincesNew) để bộ lọc, trang khu vực có ngay mà không phải chờ nạp địa danh ở trình
// duyệt. Danh mục 34 tỉnh do Nghị quyết 2025 định — sinh lại provincesNew có đổi tỉnh thì sửa cả dòng này.
export const provinceNamesNew: string[] = ["Hà Nội", "Cao Bằng", "Tuyên Quang", "Điện Biên", "Lai Châu", "Sơn La", "Lào Cai", "Thái Nguyên", "Lạng Sơn", "Quảng Ninh", "Bắc Ninh", "Phú Thọ", "Hải Phòng", "Hưng Yên", "Ninh Bình", "Thanh Hóa", "Nghệ An", "Hà Tĩnh", "Quảng Trị", "Huế", "Đà Nẵng", "Quảng Ngãi", "Gia Lai", "Khánh Hòa", "Đắk Lắk", "Lâm Đồng", "Đồng Nai", "Hồ Chí Minh", "Tây Ninh", "Đồng Tháp", "Vĩnh Long", "An Giang", "Cần Thơ", "Cà Mau"];

// Danh sách tỉnh/thành theo hệ đã chọn.
// Hệ CŨ = tên tỉnh TRƯỚC sáp nhập (63 tỉnh). Trước đây chỗ này trả về danh sách
// tỉnh MỚI nên chọn "Địa chỉ cũ" vẫn hiện "Đà Nẵng" rồi cho chọn quận "Hội An" —
// sai, vì trước sáp nhập Hội An thuộc Quảng Nam.
export function provinceNamesFor(mode: GeoMode): string[] {
  return mode === "moi" ? provinceNamesNew : oldProvinceNames;
}

// Phường/xã hệ MỚI của tỉnh chứa `provinceName` — nhận cả tên tỉnh cũ lẫn tên mới.
// Dùng làm phương án dự phòng khi một tỉnh cũ chưa có danh mục quận/huyện: thà cho
// chọn phường theo tên mới còn hơn để ô trống không chọn được gì.
export function wardsOfAny(provinceName: string): string[] {
  return wardsOfNew(newProvinceOf(provinceName));
}

// Phường/xã trực thuộc tỉnh (hệ MỚI — 2 cấp, không qua quận/huyện)
export function wardsOfNew(provinceName: string): string[] {
  return provincesNew.find((p) => p.name === provinceName)?.wards ?? [];
}

// ═══════════════════════════════════════════════════════════════════════════
// SÁT NHẬP 2025 — 63 TỈNH CŨ → 34 TỈNH MỚI
// Cho khách 2 lựa chọn: chọn theo tên tỉnh MỚI (sau sát nhập) hoặc tên tỉnh CŨ
// (trước sát nhập — nhiều người vẫn quen). Chọn tên cũ → tự quy về tỉnh mới để lọc.
//
// `provinceMergers`: tỉnh MỚI → danh sách tỉnh CŨ gộp vào (phần tử đầu = tên cũ
// tương ứng chính nó; Huế đổi tên từ "Thừa Thiên Huế"). Đây là NGUỒN SỰ THẬT —
// mọi danh sách/ánh xạ cũ↔mới dưới đây suy ra từ bảng này.
// Nguồn: Nghị quyết sắp xếp đơn vị hành chính cấp tỉnh 2025.
// ═══════════════════════════════════════════════════════════════════════════
export const provinceMergers: Record<string, string[]> = {
  // — 6 THÀNH PHỐ TRỰC THUỘC TW —
  "Hà Nội": ["Hà Nội"],
  "Huế": ["Thừa Thiên Huế"],
  "Hải Phòng": ["Hải Phòng", "Hải Dương"],
  "Đà Nẵng": ["Đà Nẵng", "Quảng Nam"],
  "Hồ Chí Minh": ["TP. Hồ Chí Minh", "Bình Dương", "Bà Rịa - Vũng Tàu"],
  "Cần Thơ": ["Cần Thơ", "Sóc Trăng", "Hậu Giang"],
  // — MIỀN NÚI & TRUNG DU BẮC BỘ —
  "Tuyên Quang": ["Tuyên Quang", "Hà Giang"],
  "Lào Cai": ["Lào Cai", "Yên Bái"],
  "Thái Nguyên": ["Thái Nguyên", "Bắc Kạn"],
  "Phú Thọ": ["Phú Thọ", "Vĩnh Phúc", "Hòa Bình"],
  "Bắc Ninh": ["Bắc Ninh", "Bắc Giang"],
  "Cao Bằng": ["Cao Bằng"],
  "Lạng Sơn": ["Lạng Sơn"],
  "Quảng Ninh": ["Quảng Ninh"],
  "Lai Châu": ["Lai Châu"],
  "Điện Biên": ["Điện Biên"],
  "Sơn La": ["Sơn La"],
  // — ĐỒNG BẰNG SÔNG HỒNG —
  "Hưng Yên": ["Hưng Yên", "Thái Bình"],
  "Ninh Bình": ["Ninh Bình", "Hà Nam", "Nam Định"],
  // — BẮC TRUNG BỘ & DUYÊN HẢI MIỀN TRUNG —
  "Thanh Hóa": ["Thanh Hóa"],
  "Nghệ An": ["Nghệ An"],
  "Hà Tĩnh": ["Hà Tĩnh"],
  "Quảng Trị": ["Quảng Trị", "Quảng Bình"],
  "Quảng Ngãi": ["Quảng Ngãi", "Kon Tum"],
  "Gia Lai": ["Gia Lai", "Bình Định"],
  "Khánh Hòa": ["Khánh Hòa", "Ninh Thuận"],
  "Đắk Lắk": ["Đắk Lắk", "Phú Yên"],
  "Lâm Đồng": ["Lâm Đồng", "Đắk Nông", "Bình Thuận"],
  // — ĐÔNG NAM BỘ & TÂY NAM BỘ —
  "Đồng Nai": ["Đồng Nai", "Bình Phước"],
  "Tây Ninh": ["Tây Ninh", "Long An"],
  "Vĩnh Long": ["Vĩnh Long", "Bến Tre", "Trà Vinh"],
  "Đồng Tháp": ["Đồng Tháp", "Tiền Giang"],
  "Cà Mau": ["Cà Mau", "Bạc Liêu"],
  "An Giang": ["An Giang", "Kiên Giang"],
};

// Danh sách tên tỉnh CŨ (63) — kèm tỉnh mới chứa nó. Nhóm theo tỉnh MỚI (cha),
// giữ thứ tự tỉnh mới và các tỉnh cũ được gộp vào trong provinceMergers.
export type OldProvince = { name: string; newName: string };
export const oldProvinces: OldProvince[] = provinceNamesNew
  .flatMap((newName) => (provinceMergers[newName] ?? [newName]).map((name) => ({ name, newName })));

// Tên các tỉnh CŨ — cho select cấp 1 ở chế độ "tỉnh cũ".
export const oldProvinceNames: string[] = oldProvinces.map((o) => o.name);

// Tỉnh cũ → tỉnh mới (quy đổi khi khách chọn theo tên cũ). Không khớp → trả chính nó.
export function newProvinceOf(oldName: string): string {
  return oldProvinces.find((o) => o.name === oldName)?.newName ?? oldName;
}

// Tỉnh mới → các tỉnh cũ gộp vào (để hiện chú thích "gồm …").
export function oldNamesOf(newName: string): string[] {
  return provinceMergers[newName] ?? [newName];
}

// ── NỐI HAI HỆ TÊN TỈNH LẠI VỚI NHAU ────────────────────────────────────────
// Tin cũ lưu tên tỉnh CŨ, tin mới lưu tên tỉnh MỚI. Nếu tìm kiếm chỉ so đúng
// một tên thì dữ liệu bị chia đôi: chọn "Đà Nẵng" (mới) sẽ KHÔNG ra tin lưu là
// "Quảng Nam" (cũ) và ngược lại. Hàm này trả về MỌI tên tương đương của một
// tỉnh để bộ lọc khớp cả hai hệ — chủ dự án nhập theo hệ nào cũng tìm ra.
export function tenTinhTuongDuong(ten: string): string[] {
  const ds = new Set<string>([ten]);
  // Tên MỚI → thêm các tỉnh cũ đã gộp vào nó
  for (const cu of provinceMergers[ten] ?? []) ds.add(cu);
  // Tên CŨ → thêm tên mới sau sáp nhập
  const moi = oldProvinces.find((o) => o.name === ten)?.newName;
  if (moi) {
    ds.add(moi);
    // …và các tỉnh cũ "anh em" cùng gộp vào tỉnh mới đó thì KHÔNG thêm:
    // chọn "Quảng Nam" chỉ nên ra tin Quảng Nam + tin ghi theo tên mới,
    // không kéo luôn tin của tỉnh cũ khác.
  }
  return [...ds];
}

// ── BẢNG LAI: TỈNH MỚI → QUẬN/HUYỆN CŨ ──────────────────────────────────────
// Sinh tự động từ `provincesOld` (63 tỉnh trước sáp nhập) + `provinceMergers`,
// KHÔNG còn gõ tay. Trước đây bảng này nhập tay và chỉ có 8 tỉnh lõi Miền Trung,
// nên 43/63 tỉnh cũ không chọn được Quận/Huyện, và dữ liệu dễ lệch với danh mục
// gốc. Mỗi quận/huyện mang sẵn `tinhCu` để tra ngược ra tỉnh trước sáp nhập.
// Trình duyệt: mảng rỗng tới khi địa danh nạp xong rồi tự đổ vào (cùng một mảng, nơi dùng thấy ngay).
export const provinces: Province[] = [];
function dungProvinces() {
  if (provinces.length || !daCoDiaDanh()) return;
  provinces.push(...provinceNamesNew.map((tenMoi) => ({
    name: tenMoi,
    districts: (provinceMergers[tenMoi] ?? [tenMoi]).flatMap((tinhCu) =>
      (provincesOld.find((x) => x.name === tinhCu)?.districts ?? []).map((d) => ({
        name: d.name,
        wards: d.wards,
        tinhCu,
      })),
    ),
  })));
}
dungProvinces();
khiCoDiaDanh(dungProvinces);

// Tên các tỉnh/thành — dùng cho select cấp 1
export const provinceNames: string[] = provinceNamesNew;

// ── ÁNH XẠ CHÍNH THỨC CŨ ↔ MỚI (Nghị quyết 202/2025/QH15) ───────────────────
// provincesOld ghi sẵn: phường cũ thứ i thuộc quận d nằm ở phường mới `d.moi[i]`
// của tỉnh mới. Hai bảng tra dưới đây dựng MỘT LẦN khi nạp module, sau đó tra tức
// thì — không phải dò tên nữa, nên đúng 100% thay vì ~90%.

type ChoCu = { tinh: string; quan: string; phuong: string };

function khoaCu(tinh: string, quan: string, phuong: string): string {
  return `${chuanTen(tinh)}|${chuanTen(quan)}|${chuanTen(phuong)}`;
}

// Bỏ dấu + bỏ tiền tố cấp để hai nguồn tên khác nhau vẫn gặp nhau.
// Các cấp hành chính đứng trước tên riêng. "Đặc khu" là cấp MỚI từ 2025 (13 đảo).
//
// ⚠️ CẮT TIỀN TỐ PHẢI LÀM KHI CHỮ CÒN DẤU. Bỏ dấu trước rồi mới cắt thì "Tịnh Khê"
// hoá "tinh khe" và bị xén nhầm chữ "Tỉnh", chỉ còn trơ "khe" — cả nước có 91 địa
// danh dính bẫy này: Phương Sài · Phương Liệt · Quán Thánh · Quan Lạn · Quan Hoa ·
// Tịnh Thới · Tịnh Khê… Hậu quả: tra cũ ↔ mới trượt, tin ở những nơi đó mất hút
// khỏi tìm kiếm theo khu vực và dòng "Địa chỉ hệ cũ" cụt mất cấp phường.
const CAP_CO_DAU = /^(Thành phố|TP\.|TP|Tỉnh|Thị xã|TX\.|TX|Quận|Huyện|Phường|Xã|Thị trấn|Đặc khu)\s+/i;

/** Bỏ tiền tố cấp, GIỮ NGUYÊN dấu: "Thành phố Hội An" → "Hội An", "Tịnh Khê" → "Tịnh Khê". */
export function boTienToCap(t: string): string {
  return (t || "").trim().replace(CAP_CO_DAU, "");
}

// Bỏ dấu tiếng Việt, gom khoảng trắng, chuẩn hoá dấu gạch nối.
function moc(t: string): string {
  const khongDau = Array.from((t || "").normalize("NFD"))
    .filter((ch) => { const m = ch.codePointAt(0) ?? 0; return m < 0x300 || m > 0x36f; })
    .join("")
    .split("đ").join("d")
    .split("Đ").join("d")
    .replace(/[‘’`]/g, "'") // "Ea H’Leo" = "Ea H'Leo"
    .toLowerCase();
  return soLaMaCuoi(khongDau
    .split("-").map((x) => x.trim()).join(" - ")
    .split(" ").filter(Boolean).join(" ")
    .trim());
}
// SỐ LA MÃ CUỐI TÊN = SỐ THƯỜNG (07/11/2026): bảng địa danh ghi "Hải Châu I", tin và khách ghi "Hải Châu 1" — cùng một nơi
const LA_MA: Record<string, string> = { i: "1", ii: "2", iii: "3", iv: "4", v: "5", vi: "6", vii: "7", viii: "8", ix: "9", x: "10" };
export function soLaMaCuoi(t: string): string {
  const m = t.match(/^(.+) (i{1,3}|iv|vi{0,3}|ix|x)$/);
  return m ? `${m[1]} ${LA_MA[m[2]]}` : t;
}

/** Tên riêng: bỏ dấu VÀ bỏ tiền tố cấp — "Thành phố Hội An" và "Hội An" thành một. */
export function chuanTen(t: string): string {
  return moc(boTienToCap(t));
}

/** Như chuanTen nhưng GIỮ cấp, viết gọn một lối: "Thành phố Quảng Ngãi" và
 *  "TP. Quảng Ngãi" cùng ra "tp. quang ngai", còn tỉnh "Quảng Ngãi" ra "quang ngai".
 *  Cần nó để phân biệt huyện/thành phố trùng tên tỉnh. */
export function chuanTenCap(t: string): string {
  const x = moc(t);
  if (x.startsWith("thanh pho ")) return "tp. " + x.slice(10).trim();
  if (x.startsWith("thi xa ")) return "tx. " + x.slice(7).trim();
  return x;
}

// Như chuanTen nhưng GIỮ cấp, viết gọn về một lối: "Thành phố Quảng Ngãi" và
// "TP. Quảng Ngãi" cùng ra "tp. quang ngai", còn tỉnh "Quảng Ngãi" ra "quang ngai".

const _cuSangMoi = new Map<string, { tinh: string; phuong: string }>();
const _moiSangCu = new Map<string, ChoCu[]>();
// Tra ĐÚNG TÊN ĐẦY ĐỦ trước: cùng một huyện có thể có "Thị trấn Mường Tè" và "Mường Tè"
// (xã) — bỏ tiền tố cấp thì hai cái thành một, cái sau đè cái trước, đổi hệ ra nhầm xã.
const _cuSangMoiDu = new Map<string, { tinh: string; phuong: string }>();
function khoaCuDu(tinh: string, quan: string, phuong: string): string {
  // Giữ cả DẤU: cùng huyện có "Hoằng Phú" và "Hoằng Phụ", "Nậm Càn" và "Nậm Cắn".
  const coDau = (phuong || "").normalize("NFC").trim().toLowerCase().split(/\s+/).join(" ");
  return `${chuanTen(tinh)}|${chuanTenCap(quan)}|${coDau}`; // "TP. Cao Lãnh" ≠ "Huyện Cao Lãnh"
}
// Tên cũ hơn theo phường MỚI — cho ô tìm: gõ "An Hải Tây" vẫn ra Phường An Hải.
const _tenCuHon = new Map<string, string[]>();
function ghiTenCuHon(tinhMoi: string, phuongMoi: string, ten: string) {
  const k = `${chuanTen(tinhMoi)}|${chuanTen(phuongMoi)}`;
  _tenCuHon.set(k, [...(_tenCuHon.get(k) ?? []), ten]);
}
// Ghi theo thứ tự: tên chính thức trước, tên cũ hơn sau — cái đã có KHÔNG bị đè.
function ganCuSangMoi(tinh: string, quan: string, phuong: string, v: { tinh: string; phuong: string }) {
  const du = khoaCuDu(tinh, quan, phuong);
  if (!_cuSangMoiDu.has(du)) _cuSangMoiDu.set(du, v);
  const gon = khoaCu(tinh, quan, phuong);
  if (!_cuSangMoi.has(gon)) _cuSangMoi.set(gon, v);
}
// Dựng LÚC CẦN TRA lần đầu, không dựng lúc tải trang: hơn mười nghìn phường xã cũ, dựng sẵn tốn ~300ms làm trang chủ chậm
// bấm được (đo 17/10/2026)
let _daDung = false;
function dungBang() {
if (_daDung || !daCoDiaDanh()) return; // trình duyệt chưa nạp địa danh → chưa dựng (dựng lúc rỗng là hỏng tới khi tải lại trang)
_daDung = true;
for (const p of provincesOld) {
  const tinhMoi = newProvinceOf(p.name);
  const dsPhuongMoi = provincesNew.find((x) => x.name === tinhMoi)?.wards ?? [];
  for (const d of p.districts) {
    for (let i = 0; i < d.wards.length; i++) {
      const pm = dsPhuongMoi[d.moi[i]];
      if (!pm) continue;
      ganCuSangMoi(p.name, d.name, d.wards[i], { tinh: tinhMoi, phuong: pm });
      const k = `${chuanTen(tinhMoi)}|${chuanTen(pm)}`;
      const ds = _moiSangCu.get(k);
      const cho: ChoCu = { tinh: p.name, quan: d.name, phuong: d.wards[i] };
      if (ds) ds.push(cho);
      else _moiSangCu.set(k, [cho]);
    }
    // Huyện đảo KHÔNG có xã (Côn Đảo, Lý Sơn, Bạch Long Vĩ…) nay là đặc khu → đặc khu tra
    // ngược ra được huyện cũ (cấp xã để trống — huyện đó vốn không có xã).
    if (d.dk != null && dsPhuongMoi[d.dk]) {
      const k = `${chuanTen(tinhMoi)}|${chuanTen(dsPhuongMoi[d.dk])}`;
      const cho: ChoCu = { tinh: p.name, quan: d.name, phuong: "" };
      const ds = _moiSangCu.get(k);
      if (ds) ds.push(cho);
      else _moiSangCu.set(k, [cho]);
    }
    // TÊN CŨ HƠN (xã gộp trước 30/06/2025, vd "An Hải Tây") — chỉ tra chiều cũ → mới.
    for (const [w, j] of d.cu ?? []) {
      const pm = dsPhuongMoi[j];
      if (pm) { ganCuSangMoi(p.name, d.name, w, { tinh: tinhMoi, phuong: pm }); ghiTenCuHon(tinhMoi, pm, `${w}, ${d.name}`); }
    }
    // Xã cũ bị CHIA về nhiều xã mới: phần còn lại cũng phải tra ngược ra được xã cũ
    // (chiều cũ → mới vẫn lấy phần chính ở `moi`, không đoán theo số nhà).
    for (const [i, j] of d.them ?? []) {
      const pm = dsPhuongMoi[j];
      if (!pm) continue;
      const k = `${chuanTen(tinhMoi)}|${chuanTen(pm)}`;
      const cho: ChoCu = { tinh: p.name, quan: d.name, phuong: d.wards[i] };
      const ds = _moiSangCu.get(k);
      if (ds) ds.push(cho);
      else _moiSangCu.set(k, [cho]);
    }
  }
  // HUYỆN ĐÃ GIẢI THỂ trước 30/06/2025 (vd Đạ Tẻh) — chỉ tra chiều cũ → mới.
  for (const h of p.huyenCuHon ?? []) {
    for (const [w, j] of h.cu) {
      const pm = dsPhuongMoi[j];
      if (pm) { ganCuSangMoi(p.name, h.name, w, { tinh: tinhMoi, phuong: pm }); ghiTenCuHon(tinhMoi, pm, `${w}, ${h.name}`); }
    }
  }
}
}

/** Phường/xã CŨ → tên theo hệ mới. Không có trong bảng → null (không đoán). */
export function phuongMoiCua(tinhCu: string, quanCu: string, phuongCu: string) {
  dungBang();
  return _cuSangMoiDu.get(khoaCuDu(tinhCu, quanCu, phuongCu)) ?? _cuSangMoi.get(khoaCu(tinhCu, quanCu, phuongCu)) ?? null;
}

/** Phường/xã MỚI → những chỗ cũ đã gộp vào nó (một phường mới thường gộp 2–4 phường cũ). */
/** Tên phường/xã cũ hơn (gộp trước 30/06/2025) nay thuộc phường mới này — chỉ để tìm. */
export function tenCuHonCua(tinhMoi: string, phuongMoi: string): string[] {
  dungBang();
  return _tenCuHon.get(`${chuanTen(tinhMoi)}|${chuanTen(phuongMoi)}`) ?? [];
}

export function choCuCua(tinhMoi: string, phuongMoi: string): ChoCu[] {
  dungBang();
  return _moiSangCu.get(`${chuanTen(tinhMoi)}|${chuanTen(phuongMoi)}`) ?? [];
}

/** Cả quận/huyện CŨ này nay nằm ở những phường/xã mới nào (không trùng lặp). */
export function phuongMoiCuaQuan(tinhCu: string, quanCu: string): string[] {
  const p = provincesOld.find((x) => chuanTen(x.name) === chuanTen(tinhCu));
  const d = p?.districts.find((x) => chuanTenCap(x.name) === chuanTenCap(quanCu) || chuanTen(x.name) === chuanTen(quanCu));
  if (!p || !d) return [];
  const ds = provincesNew.find((x) => x.name === newProvinceOf(p.name))?.wards ?? [];
  const ra = new Set<string>();
  for (const i of d.moi) { const w = ds[i]; if (w) ra.add(w); }
  for (const [, j] of d.them ?? []) { const w = ds[j]; if (w) ra.add(w); }
  // Huyện đảo không có xã (Bạch Long Vĩ, Cồn Cỏ…) → nay là đặc khu.
  if (d.dk != null && ds[d.dk]) ra.add(ds[d.dk]);
  return [...ra];
}

// CỤM PHƯỜNG / XÃ CÙNG TÊN (anh 17/12/2026: "Nha Trang gom tất cả: Bắc, Nam, Tây Nha Trang… tương tự cho tất cả phường xã của 8 địa điểm"):
// người tìm nói "Nha Trang", "Hội An", "Ninh Hòa", "An Nhơn" là nói cả vùng → phường mang đúng tên đó gồm thêm các phường / xã chỉ khác chữ
// hướng hoặc số ("Bắc Nha Trang", "Hội An Đông", "Đạ Tẻh 2"). Một chiều: "Phường Bắc Nha Trang" vẫn chỉ là chính nó.
const nhoCum = new Map<string, string[]>();
const boCap = (x: string) => x.replace(/^(Phường|Xã|Đặc khu|Thị trấn)\s+/i, "").trim();
export function cumPhuong(tinh: string, phuong: string): string[] {
  const khoa = `${tinh}|${phuong}`, co = nhoCum.get(khoa);
  if (co) return co;
  const ds = wardsOfNew(tinh);
  if (!ds.length) return [phuong]; // địa danh chưa nạp xong → lần sau tính lại
  const ten = boCap(phuong);
  const kem = ds.filter((x) => {
    const t = boCap(x);
    if (t === ten || !` ${t} `.includes(` ${ten} `)) return false;
    return /^(Bắc|Nam|Đông|Tây|Trung|Thượng|Hạ|\d+)$/.test(` ${t} `.replace(` ${ten} `, " ").trim());
  });
  const ra = [phuong, ...kem];
  nhoCum.set(khoa, ra);
  return ra;
}
