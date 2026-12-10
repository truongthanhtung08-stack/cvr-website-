import { cayLoaiHinh } from "@/lib/categories";
import { khuVucTrongDiem, slugKhuVuc } from "@/lib/khuVuc";
import { wardsOfNew } from "@/lib/locations";
import { THANH_PHO, DAC_DIEM, GIA_RE_SLUG, PHAP_LY, KIET_SLUG, GIA_DUOI, CO_PHONG_NGU, GOM_VE_GIA_RE } from "@/lib/pseo";
import { chuanCau } from "@/lib/tuKhoaTrung";

// ============================================================================
// CẤU TRÚC TRANG CHUẨN (anh 10/12/2026: "các trang phải được sắp xếp logic với nhau để dễ quản lý, chỉnh sửa, thêm bớt" ·
// "tôi là người thêm nhóm từ khoá — bạn chỉ cấu trúc chuẩn để tôi tự thêm")
//   TỈNH → MỤC ĐÍCH → LOẠI HÌNH → trong một loại hình: trang lõi → thành phố → phường/xã → dự án → đặc điểm
//   LOẠI HÌNH TỔNG xếp trước: Nhà đất (mọi loại hình) · Nhà (mọi loại nhà) · Đất (mọi loại đất) · Căn hộ chung cư — có trang
//   thành phố nổi tiếng + phường/xã. LOẠI HÌNH CON xếp riêng phía sau, theo chuẩn hiện tại của web.
//   ĐẶC ĐIỂM xếp theo nhóm: Giá → Vị trí, view → Nhà, căn → Pháp lý, người bán.
// Chỉ dùng ở Admin → Từ khoá lõi (máy chủ): xếp bảng + ô chọn dựng URL. URL dựng ra đúng luật đọc đường dẫn của web (pseo.giaiMaDanhSach).
// ============================================================================

type Muc = "ban" | "thue";
export const LOAI_TONG = ["", "nha", "dat", "can-ho-chung-cu"];

export type LoaiKhung = { slug: string; ten: string; tong: boolean; phongNgu: boolean; cha?: string };
// chiNhaDat: chỉ trang Nhà đất (không loại hình) · chiPhongNgu: chỉ loại hình có phòng ngủ · chiLoai: chỉ khi đã chọn loại hình (pháp lý)
// quaThanhPho: ghép được sau thành phố ở trang Nhà đất (/mua-ban/<tỉnh>/<thành phố>/<đặc điểm>) — đúng luật đọc đường dẫn của web
export type DdKhung = { slug: string; ten: string; nhom: string; chiNhaDat?: boolean; chiPhongNgu?: boolean; chiLoai?: boolean; quaThanhPho: boolean };
export type NoiKhung = { slug: string; ten: string };
export type Khung = { tinh: { slug: string; ten: string; thanhPho: NoiKhung[]; phuong: NoiKhung[] }[]; loai: Record<Muc, LoaiKhung[]>; dacDiem: Record<Muc, DdKhung[]> };

// Loại hình một mục đích: tổng trước (đúng thứ tự LOAI_TONG), rồi loại con theo cây menu web (cha → con), mỗi loại một lần
function cayMuc(muc: Muc): LoaiKhung[] {
  const thu = (s: string) => { const i = LOAI_TONG.indexOf(s); return i < 0 ? 99 : i; };
  const tong: LoaiKhung[] = [{ slug: "", ten: "Nhà đất", tong: true, phongNgu: false }], con: LoaiKhung[] = [];
  const them = (laTong: boolean, slug: string, ten: string, cha?: string) => {
    if (![...tong, ...con].some((x) => x.slug === slug)) (laTong ? tong : con).push({ slug, ten, tong: laTong, phongNgu: CO_PHONG_NGU.includes(slug), ...(cha ? { cha } : {}) });
  };
  for (const n of [...cayLoaiHinh(muc)].sort((a, b) => thu(a.cha.slug) - thu(b.cha.slug))) {
    them(thu(n.cha.slug) < 99, n.cha.slug, n.cha.label);
    for (const c of n.con) them(false, c.slug, `${n.cha.label} › ${c.label === n.cha.label ? `${c.label} khác` : c.label}`, n.cha.slug);
  }
  // CÂY CHA → CON (anh 10/12/2026: "Nhà đất là loại hình tổng — mua bán Đà Nẵng; tương tự cho thuê Đà Nẵng"): Nhà đất (tổng) → Nhà + các
  // loại nhà → Đất + các loại đất → Căn hộ chung cư + loại con → các loại hình khác (cha rồi con). Loại con nằm ngay dưới cha của nó.
  const ra: LoaiKhung[] = [];
  for (const t of tong.sort((a, b) => thu(a.slug) - thu(b.slug))) ra.push(t, ...con.filter((c) => c.cha === t.slug));
  return [...ra, ...con.filter((c) => !ra.includes(c))];
}

/** Mọi URL đúng cấu trúc web của MỘT tỉnh (anh 10/12/2026: "làm cho Đà Nẵng trước" · "tạo hết trang, để trống từ khoá tôi điền"): mỗi mục đích →
 *  mỗi loại hình (cây cha → con) → trang lõi · thành phố + phường/xã (loại hình tổng) · đặc điểm ghép được. Chỉ URL qua luật đường dẫn web. */
export function khungUrlTinh(tinhSlug: string): { url: string; muc: Muc; tinh: string; loai: string }[] {
  const k = khungTrang(), t = k.tinh.find((x) => x.slug === tinhSlug);
  if (!t) return [];
  const ra: { url: string; muc: Muc; tinh: string; loai: string }[] = [];
  for (const muc of ["ban", "thue"] as Muc[]) for (const L of k.loai[muc]) {
    const goc = `/${muc === "ban" ? "mua-ban" : "cho-thue"}${L.slug ? `/${L.slug}` : ""}/${t.slug}`;
    // CHỈ LOẠI HÌNH CHA xếp theo khu vực — thành phố, phường/xã (anh 10/12/2026: "loại hình (nhà đất, nhà, đất, căn hộ) xếp theo khu vực" ·
    // "chỉ có loại hình cha là xếp theo phường xã"): cha = Nhà đất · Nhà · Đất · Căn hộ chung cư. Loại con + loại khác: lõi + đặc điểm.
    const noi = L.tong ? [...t.thanhPho, ...t.phuong] : [];
    for (const u of [goc, ...noi.map((n) => `${goc}/${n.slug}`), ...k.dacDiem[muc].map((d) => `${goc}/${d.slug}`)])
      if (!viTriTrang(u).sai && !ra.some((x) => x.url === u)) ra.push({ url: u, muc, tinh: t.ten, loai: L.ten.split(" › ").pop() ?? "" });
  }
  return ra;
}

// Đặc điểm theo nhóm logic. NHÓM GIÁ RẺ (anh 10/12/2026: "giá rẻ, cần bán gấp, giá từ X tỷ xếp vào nhóm giá rẻ"): giá rẻ · giá tốt · dưới X.
// "Cần bán gấp", "giảm giá mạnh" không có trang riêng — web gom về trang giá rẻ (301) → câu từ khoá đó để ở trang /gia-re.
const NHOM_GIA = "Giá rẻ (gồm cần bán gấp, giảm giá mạnh)";
const NHOM_BIEN = "Biển (khu vực gần biển, trực diện biển, view biển)";
const TEN_DD: Record<string, string> = { "gan-bien": "gần biển (khu vực gần biển)", "ven-bien": "ven biển, sát biển" };
const NHOM_DD: [string, string[]][] = [
  [NHOM_GIA, [GIA_RE_SLUG, "gia-tot"]],
  // NHÓM BIỂN (anh 10/12/2026: "khu vực gần biển, trực diện biển, view biển" · "phân nhóm từ khoá theo từng đặc điểm ngoài nhóm chung"):
  // mỗi đặc điểm một trang, một nhóm từ khoá. Trang lọc qua CÙNG trường "view biển" (tin nói biển), tin ghi ĐÚNG đặc điểm của trang lên trước.
  [NHOM_BIEN, ["gan-bien", "ven-bien", "truc-dien-bien", "view-bien"]],
  ["View sông", ["view-song-han"]],
  ["Nhà, căn", ["mini", "studio", "nguyen-can", "full-noi-that", "co-ho-boi"]],
  ["Pháp lý, người bán", ["chinh-chu"]],
];
function dacDiemMuc(muc: Muc): DdKhung[] {
  const ds: DdKhung[] = [];
  const dd = (slug: string) => DAC_DIEM.find((d) => d.slug === slug && (!d.muc || d.muc === muc) && !GOM_VE_GIA_RE.has(d.slug));
  for (const [nhom, slugs] of NHOM_DD) {
    if (nhom === "Pháp lý, người bán" && muc === "ban") for (const p of PHAP_LY) ds.push({ slug: p.slug, ten: p.nhan, nhom, chiLoai: true, quaThanhPho: false });
    for (const s of slugs) {
      if (s === GIA_RE_SLUG) ds.push({ slug: s, ten: "giá rẻ", nhom, quaThanhPho: true });
      else { const d = dd(s); if (d) ds.push({ slug: d.slug, ten: TEN_DD[d.slug] ?? d.nhan, nhom, quaThanhPho: true }); }
    }
    if (nhom === NHOM_GIA) for (const g of GIA_DUOI[muc]) ds.push({ slug: g.slug, ten: g.nhan, nhom, quaThanhPho: true });
    if (nhom === "Nhà, căn") {
      for (const n of [1, 2, 3, 4]) ds.push({ slug: `${n}-phong-ngu`, ten: `${n} phòng ngủ`, nhom, chiPhongNgu: true, quaThanhPho: false });
      if (muc === "ban") ds.push({ slug: KIET_SLUG, ten: "nhà kiệt, hẻm", nhom, chiNhaDat: true, quaThanhPho: false });
    }
  }
  // đặc điểm mới thêm ở pseo.DAC_DIEM mà nhóm trên chưa xếp → tự hiện cuối danh sách
  for (const d of DAC_DIEM) if ((!d.muc || d.muc === muc) && !GOM_VE_GIA_RE.has(d.slug) && !ds.some((x) => x.slug === d.slug)) ds.push({ slug: d.slug, ten: d.nhan, nhom: "Khác", quaThanhPho: true });
  return ds;
}

let khung: Khung | null = null;
/** Khung chọn của Admin: 8 tỉnh (thành phố nổi tiếng + phường/xã), loại hình (tổng → con), đặc điểm theo nhóm */
export function khungTrang(): Khung {
  if (khung && khung.tinh.some((t) => t.phuong.length)) return khung;
  khung = {
    tinh: khuVucTrongDiem.map((ten) => ({
      slug: slugKhuVuc(ten), ten,
      thanhPho: THANH_PHO.filter((t) => slugKhuVuc(t.tinh) === slugKhuVuc(ten)).map((t) => ({ slug: t.slug, ten: t.name })),
      phuong: [...new Map(wardsOfNew(ten).map((w) => [slugKhuVuc(w), { slug: slugKhuVuc(w), ten: w }])).values()],
    })),
    loai: { ban: cayMuc("ban"), thue: cayMuc("thue") },
    dacDiem: { ban: dacDiemMuc("ban"), thue: dacDiemMuc("thue") },
  };
  return khung;
}

// ============================================================================
// TITLE KHỚP URL (anh 10/12/2026: "kết quả hiện khi bấm vào Title Google phải đúng" · "nhóm từ khoá đi bởi Trang - Title Google - URL phải
// đồng nhất"): tin hiện trên trang do URL lọc (mục đích, loại hình, nơi, đặc điểm) → Title phải nói đúng thứ URL lọc ra, không hứa thứ trang
// không có. So không dấu. Trả từng chỗ lệch (rỗng = khớp). Chỉ báo, không tự sửa.
// ============================================================================
const CHU_LOAI: Record<string, string[]> = {
  nha: ["nha"], dat: ["dat"], "can-ho-chung-cu": ["can ho", "chung cu"], "nha-rieng": ["nha rieng", "nha nguyen can", "nha"],
  "nha-mat-pho": ["mat pho", "mat tien", "nha pho"], "biet-thu-lien-ke": ["biet thu", "lien ke", "villa"], shophouse: ["shophouse", "nha pho thuong mai"],
  "dat-nong-nghiep": ["dat nong nghiep", "dat vuon", "dat ruong", "dat trong cay", "dat"], "dat-nen-du-an": ["dat nen"], "villa-biet-thu-bien": ["villa", "biet thu"],
  condotel: ["condotel", "can ho khach san", "can ho"], "homestay-farmstay": ["homestay", "farmstay"], "khu-nghi-duong": ["nghi duong", "resort"],
  "nghi-duong": ["nghi duong", "resort", "villa", "condotel", "homestay", "farmstay", "khach san"], "kho-nha-xuong": ["kho", "xuong"],
  "phong-tro": ["phong tro", "nha tro"], "van-phong-mat-bang": ["van phong", "mat bang", "cua hang", "ki ot", "kiot"], "van-phong": ["van phong"],
  "cua-hang-ki-ot": ["cua hang", "ki ot", "kiot", "mat bang"],
};
const CHUNG = new Set(["nha", "dat"]); // chữ chung — không dùng để bắt "Title nói loại khác"
const CHU_DD: Record<string, string[]> = {
  [GIA_RE_SLUG]: ["gia re", "re nhat", "gia tot", "can ban gap", "ban gap", "giam gia", "ha gia", "cat lo"], // trang giá rẻ gồm cần bán gấp, giảm giá
  "full-noi-that": ["full noi that", "day du noi that", "noi that day du", "full do"],
  // nhóm biển: mỗi trang một đặc điểm → Title phải nói ĐÚNG đặc điểm của trang (tin ghi đúng chữ đó đứng đầu trang)
  "gan-bien": ["gan bien", "sat bien", "cach bien", "khu vuc bien"], "ven-bien": ["ven bien", "sat bien"],
  "truc-dien-bien": ["truc dien bien"], "view-bien": ["view bien", "huong bien", "nhin bien"],
  "co-ho-boi": ["ho boi", "be boi"], [KIET_SLUG]: ["kiet", "hem"], "so-do-so-hong": ["so do", "so hong"],
};
const coChu = (cau: string, w: string) => ` ${cau} `.includes(` ${w} `);
export function lechVoiUrl(url: string, title?: string | null): string[] {
  const t = chuanCau(title);
  if (!t) return [];
  const k = khungTrang();
  const p = url.split("/").filter(Boolean);
  if (p[0] !== "mua-ban" && p[0] !== "cho-thue") return [];
  const muc: Muc = p[0] === "cho-thue" ? "thue" : "ban";
  const vt = viTriTrang(url);
  if (vt.sai) return ["URL sai cấu trúc web"];
  const L = k.loai[muc].find((x) => x.slug === (k.tinh.some((tt) => tt.slug === p[1]) ? "" : p[1]))!;
  const rest = p.slice(L.slug ? 3 : 2);
  const tinh = k.tinh.find((tt) => tt.slug === p[L.slug ? 2 : 1])!;
  const lech: string[] = [];
  if (muc === "thue" && !coChu(t, "thue")) lech.push('thiếu "cho thuê"');
  if (muc === "ban" && coChu(t, "thue")) lech.push('Title nói "thuê" — URL là mua bán');
  if (!L.slug) { if (!["nha dat", "bat dong san", "bds"].some((w) => t.includes(w))) lech.push('thiếu "nhà đất" — URL ra mọi loại hình'); }
  else if (CHU_LOAI[L.slug] && !CHU_LOAI[L.slug].some((w) => coChu(t, w))) lech.push(`thiếu loại hình "${L.ten.split(" › ").pop()}"`);
  const [a, b] = rest;
  // Title nói loại hình mà URL không ra (URL có loại hình: chỉ ra chính loại đó + loại con của nó). Trước khi dò: bỏ chữ của chính loại
  // được ra ("nhà phố thương mại" của Shophouse không tính là "nhà phố") và chữ trong tên dự án của URL ("Ariyana Smart Condotel")
  if (L.slug) {
    const duoc = new Set([L.slug, ...k.loai[muc].filter((x) => x.cha === L.slug).map((x) => x.slug)]);
    let con = ` ${t} `;
    for (const w of [...duoc].flatMap((s) => CHU_LOAI[s] ?? []).sort((x, y) => y.length - x.length)) con = con.split(` ${w} `).join("  ");
    const laDuAn = a && !tinh.thanhPho.some((x) => x.slug === a) && !tinh.phuong.some((x) => x.slug === a) && !k.dacDiem[muc].some((d) => d.slug === a);
    if (laDuAn) for (const w of a.split("-")) con = con.split(` ${w} `).join("  ");
    const noi = new Set<string>();
    for (const ws of Object.values(CHU_LOAI)) for (const w of ws) if (!CHUNG.has(w) && coChu(con.trim(), w)) {
      const chu = Object.entries(CHU_LOAI).filter(([, x]) => x.includes(w)).map(([y]) => y);
      if (!chu.some((y) => duoc.has(y))) noi.add(w);
    }
    if (noi.size) lech.push(`Title nói "${[...noi].join('", "')}" — trang ${L.ten.split(" › ").pop()} không ra loại này`);
  }
  const tenNoi = (x: NoiKhung) => chuanCau(x.ten.replace(/^(phường|xã|đặc khu)\s+/i, ""));
  const tp = a ? tinh.thanhPho.find((x) => x.slug === a) : undefined, ph = a ? tinh.phuong.find((x) => x.slug === a) : undefined;
  const ddCua = (s?: string) => (s ? k.dacDiem[muc].find((d) => d.slug === s) : undefined);
  const dd = ddCua(b) ?? ddCua(a);
  if (!a || (dd && dd === ddCua(a))) { if (!t.includes(chuanCau(tinh.ten))) lech.push(`thiếu tỉnh "${tinh.ten}"`); }
  else if (tp || ph) { const n = tenNoi((tp ?? ph)!); if (!t.includes(n)) lech.push(`thiếu nơi "${(tp ?? ph)!.ten}"`); }
  else if (a && !dd) { // dự án: có ít nhất hai chữ liền nhau của tên dự án (tên dài thường viết gọn)
    const ch = a.split("-"), co2 = ch.length < 2 ? t.includes(ch[0]) : ch.slice(1).some((_, i) => t.includes(`${ch[i]} ${ch[i + 1]}`));
    if (!co2) lech.push(`thiếu tên dự án "${a}"`);
  }
  if (dd) { const ws = CHU_DD[dd.slug] ?? [chuanCau(dd.ten)]; if (!ws.some((w) => t.includes(w))) lech.push(`thiếu đặc điểm "${dd.ten}"`); }
  return lech;
}

// ============================================================================
// CÂU TỪ KHOÁ THUỘC TRANG NÀO (anh 10/12/2026: "phân loại hình và nhóm từ khoá logic với mỗi trang và URL"): đọc câu như đọc đường dẫn web —
// mục đích (có "thuê" → Cho thuê) · loại hình (chữ dài nhất khớp, "nhà đất / bđs" = mọi loại hình) · tỉnh → thành phố → phường/xã · đặc điểm
// (giá rẻ gồm cần bán gấp, giảm giá; dưới X tỷ / triệu; biển; phòng ngủ…) → dựng URL rồi thử từ đủ ý đến ít ý, lấy URL ĐẦU TIÊN đúng luật
// đường dẫn web (viTriTrang). Câu không nói tỉnh → giữ tỉnh của trang đang chứa. "giá đất / bảng giá" (không mua bán, thuê) → Giá nhà đất.
// Tên dự án không đọc (để ở trang loại hình + tỉnh). Chỉ gợi ý — Admin hiện, anh bấm chuyển.
// ============================================================================
export function trangChoCau(cau: string, tu: string): string | null {
  const t = chuanCau(cau);
  const p = tu.split("/").filter(Boolean);
  if (!t || (p[0] !== "mua-ban" && p[0] !== "cho-thue")) return null;
  const k = khungTrang();
  const muc: Muc = coChu(t, "thue") ? "thue" : /\b(ban|mua)\b/.test(t) ? "ban" : p[0] === "cho-thue" ? "thue" : "ban";
  const tenNoi = (x: NoiKhung) => chuanCau(x.ten.replace(/^(phường|xã|đặc khu)\s+/i, ""));
  let tinh = k.tinh.find((x) => coChu(t, chuanCau(x.ten)));
  let tp: NoiKhung | undefined, ph: NoiKhung | undefined;
  for (const x of tinh ? [tinh] : k.tinh) { tp = x.thanhPho.find((c) => coChu(t, chuanCau(c.ten))); if (tp) { tinh ??= x; break; } }
  tinh ??= k.tinh.find((x) => x.ten === viTriTrang(tu).tinh);
  if (!tinh) return null;
  if (!tp) ph = tinh.phuong.map((w) => ({ w, n: tenNoi(w) })).filter((x) => x.n.includes(" ") && x.n !== chuanCau(tinh!.ten) && coChu(t, x.n))
    .sort((a, b) => b.n.length - a.n.length)[0]?.w;
  if (/\b(gia (nha )?dat|bang gia)\b/.test(t) && !/\b(ban|mua|thue)\b/.test(t)) return `/gia-nha-dat/${tinh.slug}`;
  const dsLoai = k.loai[muc];
  let loai = "";
  if (!/\b(nha dat|bat dong san|bds)\b/.test(t)) {
    const chu = dsLoai.flatMap((L, i) => (CHU_LOAI[L.slug] ?? []).map((w) => ({ L, i, w }))).filter((x) => coChu(t, x.w))
      .sort((a, b) => b.w.length - a.w.length || Number(b.L.tong) - Number(a.L.tong) || a.i - b.i);
    loai = chu[0]?.L.slug ?? "";
  }
  const dds = k.dacDiem[muc];
  const gd = t.match(/\bduoi (\d+) (ty|trieu)\b/);
  const dd = (gd && dds.find((d) => d.slug === `gia-duoi-${gd[1]}-${gd[2]}`))
    ?? dds.map((d) => ({ d, w: d.ten.replace(/\s*\(.*\)$/, "").split(",").map((x) => chuanCau(x)).filter((w) => w && coChu(t, w)).sort((x, y) => y.length - x.length)[0] ?? "" }))
      .filter((x) => x.w).sort((x, y) => y.w.length - x.w.length)[0]?.d
    ?? dds.find((d) => (CHU_DD[d.slug] ?? []).some((w) => coChu(t, w)));
  const noi = tp ?? ph;
  const goc = `/${muc === "thue" ? "cho-thue" : "mua-ban"}`;
  const url = (L: string, ...duoi: (string | undefined)[]) => [goc, L, tinh!.slug, ...duoi].filter(Boolean).join("/");
  const thu = [
    noi && dd ? url(loai, noi.slug, dd.slug) : "", noi ? url(loai, noi.slug) : "", dd ? url(loai, dd.slug) : "",
    dd ? url("", dd.slug) : "", noi ? url("", noi.slug) : "", url(loai), url(""),
  ].filter(Boolean);
  return thu.find((u) => !viTriTrang(u).sai) ?? null;
}
const MUC: [string, string][] = [["mua-ban", "Mua bán"], ["cho-thue", "Cho thuê"], ["du-an", "Dự án"], ["gia-nha-dat", "Giá nhà đất"],
  ["diem-tin-thi-truong", "Điểm tin thị trường"], ["bao-cao-thi-truong", "Báo cáo thị trường"], ["tin-tuc", "Tin tức"], ["tim-nhanh", "Tìm nhanh"]];
const so = (n: number) => String(n).padStart(3, "0");

// sai: URL mua bán / cho thuê KHÔNG theo luật đường dẫn web (loại hình, tỉnh không có; quá nhiều đuôi; đặc điểm không ghép được) → web 404
export type ViTri = { xep: string; nhom: string; tinh: string; muc: string; loai: string; kieu: string; sai?: boolean };
/** Chỗ của một URL trong cấu trúc: khoá xếp + tên nhóm "Tỉnh · Mục đích · Loại hình" + kiểu trang (lõi / thành phố / phường / dự án / đặc điểm) */
export function viTriTrang(url: string): ViTri {
  const k = khungTrang();
  const p = url.split("/").filter(Boolean);
  const mi = MUC.findIndex(([s]) => s === p[0]);
  const laMB = mi === 0 || mi === 1;
  const muc: Muc = mi === 1 ? "thue" : "ban";
  const tinhCua = (s?: string) => k.tinh.findIndex((t) => t.slug === s);
  let ti = -1, loai = "", rest: string[] = [];
  if (laMB && tinhCua(p[1]) < 0 && p[2]) { loai = p[1]; ti = tinhCua(p[2]); rest = p.slice(3); }
  else { ti = tinhCua(p[1]); rest = p.slice(2); }
  if (ti < 0 && p[1]) { const tp = THANH_PHO.find((t) => t.slug === p[1]); if (tp) { ti = tinhCua(slugKhuVuc(tp.tinh)); rest = [p[1], ...rest]; } } // /diem-tin-thi-truong/nha-trang
  const tinh = k.tinh[ti];
  const dsLoai = k.loai[muc];
  const li = laMB ? dsLoai.findIndex((x) => x.slug === loai) : 0;
  const tenLoai = laMB ? (dsLoai[li]?.ten ?? loai) : "";
  const dds = k.dacDiem[muc];
  const ddi = (s?: string) => dds.findIndex((d) => d.slug === s);
  const [a, b] = rest;
  const kieu = !a ? 0 : tinh?.thanhPho.some((t) => t.slug === a) ? 1 : ddi(a) >= 0 ? 4 : tinh?.phuong.some((w) => w.slug === a) ? 2 : 3;
  // đặc điểm theo thứ tự nhóm; thành phố + đặc điểm nằm ngay dưới trang thành phố
  const phu = kieu === 4 ? so(ddi(a)) : b ? `${a}|${so(ddi(b) + 1)}` : `${a ?? ""}|000`;
  const tenMuc = mi >= 0 ? MUC[mi][1] : "Trang khác";
  // ĐÚNG LUẬT ĐƯỜNG DẪN WEB (pseo.giaiMaDanhSach): có loại hình → sau tỉnh tối đa MỘT đuôi; Nhà đất → tối đa hai đuôi khi là thành phố + đặc
  // điểm ghép được, không có trang dự án; phòng ngủ chỉ loại có phòng ngủ, pháp lý chỉ khi có loại hình, nhà kiệt hẻm chỉ Nhà đất
  let sai = false;
  if (laMB) {
    const L = dsLoai[li], d = dds[ddi(a)];
    if (ti < 0 || li < 0) sai = true;
    else if (L.slug) sai = rest.length > 1;
    else sai = rest.length > 2 || kieu === 3 || (rest.length === 2 && !(kieu === 1 && dds[ddi(b)]?.quaThanhPho));
    if (!sai && kieu === 4 && d) sai = !!(d.chiPhongNgu && !L.phongNgu) || !!(d.chiNhaDat && L.slug) || !!(d.chiLoai && !L.slug);
  }
  return {
    ...(sai ? { sai } : {}),
    xep: [so(ti < 0 ? 99 : ti), so(mi < 0 ? 99 : mi), so(li < 0 ? 99 : li), kieu, phu].join("|"),
    nhom: [tinh?.ten ?? "Khác", tenMuc, tenLoai].filter(Boolean).join(" · "),
    tinh: tinh?.ten ?? "", muc: tenMuc, loai: tenLoai, kieu: ["Trang lõi", "Thành phố", "Phường/xã", "Dự án", "Đặc điểm"][kieu],
  };
}
