import { cungDuAn, normalizeVi } from "@/lib/filters";

// ============================================================================
// TÊN DỰ ÁN CHO Ô TÌM — chủ dự án 21/10/2026: "từ khoá ngắn ngoài các trường đã cấu trúc là TÊN DỰ ÁN; tên dài hay ngắn
// đều phải hiểu được TÊN LÕI". Nguồn THẬT: bảng Dự án + trường "Dự án" của tin đăng (tin thuộc dự án nào) — không dùng dự án
// mẫu trong data.ts (trước đây gợi ý tên dự án lấy từ mẫu nên tên thật như Sun Symphony, Golden Bay không bao giờ ra).
// ============================================================================
export type DuAnTen = {
  ten: string;          // tên đầy đủ ("Symphony 5 - Sun Symphony Residence Đà Nẵng")
  slug: string;         // mã dự án (trường details.project của tin / slug trang dự án)
  tinh: string;         // tỉnh/thành
  coTrang: boolean;     // có trang thông tin dự án /du-an/<slug>
  ban: number;          // số tin bán còn hạn thuộc dự án
  thue: number;         // số tin cho thuê còn hạn thuộc dự án
  cdt?: string;         // chủ đầu tư (hồ sơ dự án) — bảng chọn Chủ đầu tư mục Dự án
};

// Phần CHUNG không phải tên riêng: loại hình đứng đầu tên, tên tỉnh/thành, vài phường hay đi kèm tên dự án
const DAU_CHUNG = /^(the|du an|can ho( cao cap)?( \d+ sao)?|chung cu|khu do thi( moi)?|kdt|khu can ho|khu cong nghiep|toa nha|to hop)\s+/;
const DIA_DANH_DUOI = /\s+(da nang|danang|hue|nha trang|quy nhon|son tra|hoi an|phan thiet|binh dinh|khanh hoa|quang nam|quang tri|quang ngai|gia lai|lam dong|da lat|binh thuan|ha noi|ho chi minh|hcm|sai gon)$/;
const DUOI_CHUNG = /\s+(residences?|complex|tower|towers|city|plaza|apartment|apartments|central|center|centre|heights)$/;
// Cách gọi CHỈ LÀ ĐỊA DANH / CHỮ CHUNG thì không phải tên dự án (anh 08/11/2026: gõ "chung cu danang" bị đưa sang Dự án vì "Danang Plaza"
// bỏ đuôi còn "danang"). Khớp NGUYÊN cách gọi.
const KHONG_LA_TEN = /^(da nang|danang|hue|nha trang|quy nhon|son tra|hoi an|phan thiet|binh dinh|khanh hoa|quang nam|quang tri|quang ngai|gia lai|lam dong|da lat|dalat|binh thuan|ha noi|hanoi|ho chi minh|hcm|sai gon|saigon|viet nam|vietnam|mien trung|plaza|tower|city|center|central|residence|complex)$/;

/** Mọi cách gọi một dự án: tên đầy đủ, tên lõi, từng vế quanh dấu "-" — đã bỏ dấu, ≥ 4 ký tự */
export function cachGoiDuAn(ten: string): string[] {
  const ra = new Set<string>();
  const them = (x: string) => { const n = x.trim(); if (n.length >= 4 && !/^\d+$/.test(n) && !KHONG_LA_TEN.test(n)) ra.add(n); };
  const veGoc = [ten, ...ten.split(/\s+[-–—|]\s+/)];
  for (const v of veGoc) {
    let n = normalizeVi(v).replace(/[^a-z0-9]+/g, " ").trim();
    them(n);
    for (let i = 0; i < 3; i++) n = n.replace(DAU_CHUNG, "").replace(DIA_DANH_DUOI, "").trim();
    them(n);
    const ngan = n.replace(DUOI_CHUNG, "").trim();
    // Bỏ đuôi chung (Tower, Residence, Plaza…) chỉ khi phần còn lại vẫn đủ đặc trưng: "Sun Symphony Residence" → "sun symphony";
    // "Cora Tower" giữ nguyên ("cora" quá ngắn, dễ trùng chữ khác)
    if (ngan !== n && (ngan.split(" ").length >= 2 || ngan.length >= 5)) them(ngan);
    // Bỏ TÊN THƯƠNG HIỆU / chữ đầu khi còn ≥ 2 chữ: "Vinhomes Hải Vân Bay" → "hải vân bay" (khách hay gọi tắt như vậy)
    const tu = n.split(" ");
    if (tu.length >= 3) them(tu.slice(1).join(" "));
  }
  return [...ra];
}

/** Khoá gộp hai cách viết của cùng một dự án ("goldenbay" và "golden bay") */
export function khoaDuAn(ten: string): string {
  const goi = cachGoiDuAn(ten);
  const loi = goi.sort((a, b) => a.length - b.length)[0] ?? normalizeVi(ten);
  return loi.replace(/\s+/g, "");
}

export type KhopDuAn = { duAn: DuAnTen; cach: string };

/** Câu khách gõ có nhắc tên dự án không — khớp TRỌN TỪ, cách gọi dài nhất thắng. dangGo: chữ cuối có thể đang gõ dở. */
/** TÊN CHỦ ĐẦU TƯ trong câu (anh 08/11/2026: đọc là Dự án khi câu có chữ "dự án", tên dự án hoặc tên chủ đầu tư) — bỏ phần pháp lý
 *  ("Công ty Cổ phần", "Tập đoàn"…), so trọn tên còn lại (≥ 5 ký tự). Trả tên chủ đầu tư như hồ sơ dự án. */
export function timChuDauTu(raw: string, ten: (string | undefined)[]): string | null {
  const q = ` ${normalizeVi(raw).replace(/[^a-z0-9]+/g, " ").trim()} `;
  let tot: { ten: string; c: string } | null = null;
  for (const t of new Set(ten.filter((x): x is string => !!x))) {
    const c = normalizeVi(t).replace(/[^a-z0-9]+/g, " ").trim()
      .replace(/^((tong )?cong ty|tap doan|tct)( (co phan|cp|tnhh|trach nhiem huu han)( mot thanh vien| mtv)?)?\s+/, "").trim();
    if (c.length >= 5 && q.includes(` ${c} `) && (!tot || c.length > tot.c.length)) tot = { ten: t, c };
  }
  return tot?.ten ?? null;
}

export function timDuAn(raw: string, ds: DuAnTen[], dangGo = false): KhopDuAn | null {
  const q = ` ${normalizeVi(raw).replace(/[^a-z0-9]+/g, " ").trim()} `;
  if (q.trim().length < 3) return null;
  // Khớp TRỌN TÊN (mọi chữ của cách gọi có trong câu) thắng khớp ĐANG GÕ DỞ (câu là phần đầu của cách gọi)
  let tron: KhopDuAn | null = null;
  let doDang: KhopDuAn | null = null;
  for (const d of ds) {
    for (const c of cachGoiDuAn(d.ten)) {
      if (q.includes(` ${c} `)) { if (!tron || c.length > tron.cach.length) tron = { duAn: d, cach: c }; }
      else if (dangGo && q.trim().length >= 4 && c.startsWith(q.trim()) && (!doDang || c.length < doDang.cach.length)) doDang = { duAn: d, cach: c };
    }
  }
  return tron ?? doDang;
}

// ── NẠP Ở TRÌNH DUYỆT (một lần mỗi lần mở trang, lúc khách bắt đầu tìm) ──────────────────────────────────────────────────
let _ds: DuAnTen[] | null = null;
let _dangNap: Promise<DuAnTen[]> | null = null;
export function dsDuAnDaNap(): DuAnTen[] | null {
  return _ds;
}
export function napDsDuAn(): Promise<DuAnTen[]> {
  _dangNap ??= fetch("/api/du-an/ten").then((r) => (r.ok ? r.json() : [])).then((ds: DuAnTen[]) => (_ds = ds)).catch(() => (_ds = []));
  return _dangNap;
}

// ── TIN THUỘC DỰ ÁN NÀO — MỘT LUẬT CHO CẢ WEB (anh 17/12/2026: "tin theo dự án, dự án theo tin" · "thường người đăng không chọn dự án, cần tin gắn
// với dự án" · cả dự án đã có lẫn sắp tạo). Dùng ở: trang dự án theo loại hình (pseo khop), bộ lọc Dự án (applyFilters), trang /du-an/<tên>, trang tin.
//   · Tin có ghi ô Dự án → cùng mã hoặc cùng TÊN LÕI ("Eco Garden" = "EcoGarden Huế"; "An Phú Thịnh Garden Tower" ≠ "Khu đô thị An Phú Thịnh").
//   · Tin KHÔNG ghi (hoặc ghi ô Dự án một tên khác / ghi lạc) → tên lõi đứng trọn chữ trong TIÊU ĐỀ hoặc ĐỊA CHỈ khách gõ; "gần / đối diện <dự án>", "đường <tên>" hay tên phường thì không phải.
const nhoLoi = new Map<string, string[]>(), nhoChu = new Map<string, string>();
const gonChu = (s: string) => { let x = nhoChu.get(s); if (x === undefined) { x = normalizeVi(s).replace(/[^a-z0-9]+/g, " ").trim(); if (nhoChu.size > 20000) nhoChu.clear(); nhoChu.set(s, x); } return x; };
export function tenLoiDuAn(ten: string): string[] {
  const co = nhoLoi.get(ten);
  if (co) return co;
  const ra = new Set<string>(), them = (x: string) => { if (x.replace(/ /g, "").length >= 5 && !KHONG_LA_TEN.test(x)) ra.add(x); };
  let n = gonChu(ten);
  them(n);
  for (let i = 0; i < 3; i++) n = n.replace(DAU_CHUNG, "").replace(DIA_DANH_DUOI, "").trim();
  them(n);
  const boDau = n.replace(/^(da nang|nha trang|quy nhon|phan thiet) (?=\S+ \S)/, ""); // "Đà Nẵng Golden Bay" → "golden bay"
  them(boDau);
  const ngan = boDau.replace(DUOI_CHUNG, "").trim();
  if (ngan.split(" ").length >= 2) them(ngan);
  const ds = [...ra];
  nhoLoi.set(ten, ds);
  return ds;
}
// Khu đô thị / khu công nghiệp / khu dân cư hay trùng tên đất ("KCN Phú Tài" ≠ "Phú Tài Residence", "KĐT Nam Đông Hà" ≠ phường Nam Đông Hà) → tin phải
// ghi cả chữ khu đứng trước tên
const DAU_KHU = /^(khu do thi|kdt|khu cong nghiep|kcn|cum cong nghiep|ccn|khu dan cu|kdc) /;
const DUOI_KHU = /(?:^| )(khu|khu do thi(?: moi)?|kdt|khu cong nghiep|kcn|cum cong nghiep|ccn|khu dan cu|kdc)$/;
const CHU_KHONG_PHAI = /(?:^| )(?:gan|canh|sat|doi dien|ke|view|duong|pho|huong|nhin ra|toi|den|cach)(?: du an| khu do thi| kdt| khu cong nghiep| kcn| khu dan cu| khu| chung cu)?$/;
export function tinThuocDuAn(
  l: { title: string; location: string; projectSlug?: string; projectName?: string; diaChiTim?: string; noiMoi?: { phuong: string }; noiCu?: { quan: string; phuong: string } },
  duAn: { slug?: string; ten?: string },
): boolean {
  const loi = [...new Set([...(duAn.ten ? tenLoiDuAn(duAn.ten) : []), ...(duAn.slug ? tenLoiDuAn(duAn.slug) : [])])];
  const laKhu = DAU_KHU.test(gonChu(duAn.ten ?? duAn.slug ?? ""));
  if (l.projectSlug || l.projectName) {
    if (duAn.slug && cungDuAn(l.projectSlug || l.projectName, duAn.slug)) return true;
    const lien = new Set(loi.map((x) => x.replace(/ /g, "")));
    return [l.projectName, l.projectSlug].some((x) => !!x && tenLoiDuAn(x).some((y) => lien.has(y.replace(/ /g, "")))) || coTenTrong(l, [l.title], loi, laKhu);
  }
  return coTenTrong(l, [l.title, l.diaChiTim ?? l.location], loi, laKhu);
}
function coTenTrong(l: { noiMoi?: { phuong: string }; noiCu?: { quan: string; phuong: string } }, cacChu: string[], loi: string[], laKhu: boolean): boolean {
  const tenNoi = new Set([l.noiMoi?.phuong, l.noiCu?.phuong, l.noiCu?.quan].filter(Boolean).map((x) => gonChu(x!).replace(/^(phuong|xa|quan|huyen|thanh pho|thi xa|dac khu) /, "")));
  for (const chu of cacChu) {
    const t = ` ${gonChu(chu)} `;
    for (const x of loi) {
      if (tenNoi.has(x)) continue;
      const i = t.indexOf(` ${x} `);
      if (i < 0) continue;
      const truoc = t.slice(0, i);
      if (laKhu && !DAU_KHU.test(x) && !DUOI_KHU.test(truoc)) continue;
      if (!CHU_KHONG_PHAI.test(truoc)) return true;
    }
  }
  return false;
}
