import type { DongKeHoach } from "@/lib/tuKhoaLoiDoc";

// ============================================================================
// MỖI TRANG MỘT NHÓM TỪ KHOÁ RIÊNG · TITLE RIÊNG · URL RIÊNG — KHÔNG TRÙNG (anh 10/12/2026)
// Một câu (Seed / Longtail) chỉ thuộc MỘT trang; một Title chỉ thuộc MỘT trang. So câu theo cách Google hiểu: không phân biệt hoa thường,
// dấu, dấu câu ("Bán nhà Đà Nẵng" = "ban nha da nang"). Dùng ở route Admin → Từ khoá lõi: chặn câu / Title mới trùng trang khác,
// liệt kê câu trùng có sẵn + gợi ý trang giữ câu (anh tự bấm, vào bản nháp, Duyệt mới lên web).
// ============================================================================

export const chuanCau = (x?: string | null) =>
  String(x ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
// CÙNG NGHĨA = MỘT CÂU, theo cách Google truy xuất (anh 10/12/2026 · luật 22/11: "nhà đất đà nẵng = bất động sản đà nẵng = mua bán nhà đất
// đà nẵng"): ngoài dấu / hoa thường / dấu câu, hai câu là MỘT khi chỉ khác ở: chữ mục đích mua bán (Google hiểu mặc định là mua bán; "thuê" vẫn
// là câu khác) · nhà đất = bất động sản = bđs · căn hộ = chung cư = căn hộ chung cư · tháng nào cũng là "tháng" (web tự đổi tháng) · chữ nối
// tại / ở / thành phố · thứ tự chữ. Đặc điểm KHÔNG gộp (giá rẻ ≠ giá tốt ≠ cần bán gấp, gần biển ≠ ven biển — mỗi cái một trang).
const CUM_NGHIA: [RegExp, string][] = [
  [/\b(bat dong san|bds)\b/g, "nha dat"], [/\bcan ho chung cu\b/g, "can ho"], [/\bchung cu\b/g, "can ho"], [/\b(cho thue|can thue)\b/g, "thue"],
  [/\b(mua ban|can ban|can mua|ban|mua)\b/g, " "], [/\bthang \d{1,2}( \d{4})?\b/g, "thang"], [/\bt\d{1,2} \d{4}\b/g, "thang"], [/\b(tai|o|thanh pho|tp)\b/g, " "],
];
export const nghiaCau = (x?: string | null) => {
  let s = ` ${chuanCau(x)} `;
  for (const [re, t] of CUM_NGHIA) s = s.replace(re, ` ${t} `);
  return [...new Set(s.split(" ").filter(Boolean))].sort().join(" ");
};
const tach = (s?: string | null) => String(s ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
export const cauCuaDong = (k: DongKeHoach) => [...tach(k.loi), ...tach(k.longtail)];
const laTrang = (k: DongKeHoach) => k.tang === "Trang" && k.trang.startsWith("/");

/** Câu (đã chuẩn hoá) → trang đang giữ, bỏ qua trang `tru` (trang đang sửa) */
export function chuCau(kh: DongKeHoach[], tru = ""): Map<string, string> {
  const m = new Map<string, string>();
  for (const k of kh) if (laTrang(k) && k.trang !== tru) for (const c of cauCuaDong(k)) { const n = nghiaCau(c); if (n && !m.has(n)) m.set(n, k.trang); }
  return m;
}
/** Title (đã chuẩn hoá) → trang, bỏ qua trang `tru` */
export function chuTitle(kh: DongKeHoach[], tru = ""): Map<string, string> {
  const m = new Map<string, string>();
  for (const k of kh) if (laTrang(k) && k.trang !== tru && k.title?.trim()) { const n = nghiaCau(k.title); if (n && !m.has(n)) m.set(n, k.trang); }
  return m;
}

// GỢI Ý TRANG GIỮ CÂU: trang có đường dẫn khớp câu nhất. Mỗi đoạn URL (mục đích, loại hình, tỉnh, nơi, đặc điểm) có chữ trong câu → +1,
// không có → −1; bằng điểm thì đoạn khớp dài hơn thắng ("đất nền" thắng "đất"). Câu là Seed ĐẦU của trang (chữ lõi, tiêu đề khối
// "Tìm kiếm phổ biến") → trang đó giữ. Vẫn hoà → không gợi ý, anh chọn.
const CHU_LOAI: Record<string, string[]> = {
  dat: ["dat"], "dat-nen-du-an": ["dat nen"], "dat-nong-nghiep": ["nong nghiep", "dat vuon", "dat ruong"], "kho-nha-xuong": ["kho", "xuong", "cong nghiep"],
  "nha-rieng": ["nha rieng", "nha"], nha: ["nha nguyen can", "nha vuon", "nha"], "nha-mat-pho": ["mat pho", "mat tien", "nha pho"],
  "biet-thu-lien-ke": ["biet thu", "lien ke", "villa"], shophouse: ["shophouse", "nha pho thuong mai"], "can-ho-chung-cu": ["can ho", "chung cu"],
  condotel: ["condotel"], "homestay-farmstay": ["homestay", "farmstay"], "nghi-duong": ["nghi duong", "khach san", "resort", "du lich"],
  "van-phong-mat-bang": ["van phong", "mat bang"], "phong-tro": ["phong tro"], "nha-kiet-hem": ["kiet", "hem"],
  "gia-nha-dat": ["gia"], "diem-tin-thi-truong": ["thi truong", "dau tu"], "bao-cao-thi-truong": ["bao cao", "thi truong"], "du-an": ["du an"], "tin-tuc": ["tin tuc"],
};
const chuDoan = (seg: string): string[] => {
  if (CHU_LOAI[seg]) return CHU_LOAI[seg];
  const pn = /^(\d)-phong-ngu$/.exec(seg);
  if (pn) return [`${pn[1]} phong ngu`, `${pn[1]}pn`];
  if (seg === "so-do-so-hong") return ["so do", "so hong"];
  return [seg.replace(/^(phuong|xa|dac-khu)-/, "").replace(/^gia-(duoi)/, "$1").replace(/-/g, " ")];
};
const co = (cau: string, w: string) => ` ${cau} `.includes(` ${w} `);
function diem(cau: string, url: string): [number, number] {
  const p = url.split("/").filter(Boolean);
  const thue = co(cau, "thue"), ban = co(cau, "ban") || co(cau, "mua");
  const goc = cau.replace(/\b(nha dat|bat dong san|bds)\b/g, " ").replace(/\s+/g, " ").trim(); // chữ chung, không phải loại hình
  let s = 0, dai = 0;
  p.forEach((seg, i) => {
    if (i === 0 && seg === "mua-ban") { s += thue ? -1 : ban ? 1 : 0; return; } // không chữ mục đích: Google hiểu là mua bán
    if (i === 0 && seg === "cho-thue") { s += thue ? 1 : -1; return; }
    const w = chuDoan(seg).find((x) => co(goc, x));
    if (w) { s += 1; dai += w.length; } else s -= 1;
  });
  return [s, dai];
}
export function goiYTrang(cau: string, ds: string[], seedDau: Map<string, Set<string>>): string | undefined {
  const n = chuanCau(cau);
  const loi = ds.filter((t) => seedDau.get(t)?.has(nghiaCau(cau)));
  if (loi.length === 1) return loi[0];
  if (loi.length > 1) return undefined;
  const xep = ds.map((t) => ({ t, d: diem(n, t) })).sort((a, b) => b.d[0] - a.d[0] || b.d[1] - a.d[1]);
  return xep.length > 1 && xep[0].d[0] === xep[1].d[0] && xep[0].d[1] === xep[1].d[1] ? undefined : xep[0]?.t;
}

export type CauTrung = { cau: string; trang: string[]; goiY?: string };
export type TitleTrung = { title: string; trang: string[] };
/** Câu và Title đang nằm ở hơn một trang */
export function timTrung(kh: DongKeHoach[]): { cau: CauTrung[]; title: TitleTrung[] } {
  const cau = new Map<string, { cau: string; trang: Set<string> }>(), title = new Map<string, { title: string; trang: Set<string> }>();
  const seedDau = new Map<string, Set<string>>(), daCoTitle = new Set<string>();
  for (const k of kh) {
    if (!laTrang(k)) continue;
    const s0 = tach(k.loi)[0];
    if (s0) (seedDau.get(k.trang) ?? seedDau.set(k.trang, new Set()).get(k.trang)!).add(nghiaCau(s0));
    for (const c of cauCuaDong(k)) { const n = nghiaCau(c); if (n) (cau.get(n) ?? cau.set(n, { cau: c, trang: new Set() }).get(n)!).trang.add(k.trang); }
    // một URL một Title: Title đầu tiên của URL (như lúc lên web)
    if (k.title?.trim() && !daCoTitle.has(k.trang)) { daCoTitle.add(k.trang); const n = nghiaCau(k.title); (title.get(n) ?? title.set(n, { title: k.title.trim(), trang: new Set() }).get(n)!).trang.add(k.trang); }
  }
  return {
    cau: [...cau.values()].filter((g) => g.trang.size > 1).map((g) => ({ cau: g.cau, trang: [...g.trang], goiY: goiYTrang(g.cau, [...g.trang], seedDau) })),
    title: [...title.values()].filter((g) => g.trang.size > 1).map((g) => ({ title: g.title, trang: [...g.trang] })),
  };
}

/** Câu trùng MỚI của bản nháp so với web: câu nằm ở nhiều trang hơn trên web (câu trùng có sẵn trên web chưa xử lý thì không chặn) */
export function trungMoi(nhap: DongKeHoach[], web: DongKeHoach[]): CauTrung[] {
  const cu = new Map(timTrung(web).cau.map((g) => [nghiaCau(g.cau), g.trang.length]));
  return timTrung(nhap).cau.filter((g) => g.trang.length > (cu.get(nghiaCau(g.cau)) ?? 1));
}

/** Title trùng MỚI của bản nháp so với web (anh 10/12/2026: Title trùng có sẵn trên web không được chặn Duyệt — anh sửa dần) */
export function titleTrungMoi(nhap: DongKeHoach[], web: DongKeHoach[]): TitleTrung[] {
  const cu = new Map(timTrung(web).title.map((g) => [nghiaCau(g.title), g.trang.length]));
  return timTrung(nhap).title.filter((g) => g.trang.length > (cu.get(nghiaCau(g.title)) ?? 1));
}

/** Giữ câu ở MỘT trang: bỏ câu đó (cùng cách hiểu) khỏi mọi trang khác. Trả số trang đã bỏ. */
/** CHẶN TRÙNG CÂU, KHÔNG CHẶN SỬA / DUYỆT (anh 10/12/2026: "chặn trùng câu từ khoá chứ không phải chặn tao chỉnh sửa và duyệt" · "trên cả hệ
 *  thống"): câu cùng nghĩa MỚI nằm ở thêm trang (so với web) → giữ ở trang đang có câu đó trên web (chưa có thì trang đầu tiên trong bảng),
 *  BỎ ở trang khác. Trùng có sẵn trên web để nguyên (anh tự xoá ở khung Câu trùng). Sửa thẳng `nhap`, trả lại câu đã bỏ + trang bị bỏ. */
export function boCauTrungMoi(nhap: DongKeHoach[], web: DongKeHoach[], them: Map<string, string> = new Map()): CauTrung[] {
  const trangWeb = new Map<string, Set<string>>();
  for (const k of web) if (laTrang(k)) for (const c of cauCuaDong(k)) { const n = nghiaCau(c); if (n) (trangWeb.get(n) ?? trangWeb.set(n, new Set()).get(n)!).add(k.trang); }
  const bo: CauTrung[] = [];
  for (const g of timTrung(nhap).cau) {
    const n = nghiaCau(g.cau), cu = trangWeb.get(n) ?? new Set<string>();
    if (g.trang.filter((t) => !cu.has(t)).length === 0) continue; // chỉ trùng có sẵn trên web
    const giu = [...cu].find((t) => g.trang.includes(t)) ?? g.trang[0];
    const truoc = g.trang.filter((t) => t !== giu && !cu.has(t));
    giuCauO(nhap, g.cau, giu, cu);
    if (truoc.length) bo.push({ cau: g.cau, trang: truoc, goiY: g.goiY });
  }
  // câu là câu LÕI tự có của trang web khác (H1 công thức, trang chưa có dòng trong bảng) → bỏ ở trang đặt sai
  if (them.size) for (const k of nhap) {
    if (!laTrang(k)) continue;
    for (const c of cauCuaDong(k)) { const o = them.get(nghiaCau(c)); if (o && o !== k.trang && !trangWeb.get(nghiaCau(c))?.has(k.trang)) { giuCauO(nhap, c, o, trangWeb.get(nghiaCau(c))); bo.push({ cau: c, trang: [k.trang], goiY: o }); } }
  }
  return bo;
}

export function giuCauO(kh: DongKeHoach[], cau: string, trang: string, chua?: Set<string>): number {
  const n = nghiaCau(cau);
  const coCau = (s?: string | null) => tach(s).some((x) => nghiaCau(x) === n);
  const loc = (s?: string | null) => tach(s).filter((x) => nghiaCau(x) !== n).join("\n");
  const bo = new Set<string>();
  for (const k of kh) {
    if (!laTrang(k) || k.trang === trang || chua?.has(k.trang)) continue; // chua: trang đang top — để nguyên câu
    if (coCau(k.loi)) { k.loi = loc(k.loi); bo.add(k.trang); }
    if (coCau(k.longtail)) { k.longtail = loc(k.longtail); bo.add(k.trang); }
  }
  return bo.size;
}
