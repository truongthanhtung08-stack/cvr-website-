import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { docBangTuKhoaLoi, docThuongHieu, type DongKeHoach } from "@/lib/tuKhoaLoiDoc";
import { getListings, getListingsHetHan } from "@/lib/listingsDb";
import { tatCaTrang, tieuDe, lienKetCho, NGUONG_INDEX, giuSoCu } from "@/lib/pseo";
import { docSoXinIndex, trangThaiIndex, type TrangThaiIndex } from "@/lib/xinIndex";
import { baoIndexNow } from "@/lib/indexNow";
import { nghiaCau, chuTitle, timTrung, giuCauO } from "@/lib/tuKhoaTrung";
// TRÙNG TRONG MỘT TRANG = câu GIỐNG Y HỆT (chỉ khác hoa thường / dấu cách). Anh 12/12/2026: chặn theo nghĩa "rất ngu, bỏ chặn kiểu này" —
// khác dấu, đảo chữ, mua / bán, bđs / nhà đất… là câu KHÁC, thêm được. nghiaCau chỉ còn dùng để HIỆN khung câu trùng, không chặn.
const cauY = (x: string) => x.trim().replace(/\s+/g, " ").toLowerCase();
import { baoGoogleSitemap } from "@/lib/baoGoogleSitemap";
import { khungTrang, viTriTrang, lechVoiUrl, type ViTri } from "@/lib/cauTrucTrang";

// ============================================================================
// TỪ KHOÁ LÕI — API CHỈ DÀNH CHO ADMIN (anh 09/11/2026: "chỉnh bảng – lưu – tải lên là web tự cập nhật")
//   GET                    → bản đang chạy trên web (site_content "tu_khoa_loi")
//   POST multipart "tep"   → đọc tệp (sheet "Kế hoạch" + "Từ khoá lõi") theo luật tuKhoaLoiDoc.ts → BẢN NHÁP (chưa lên web)
//   POST ?duyet=1          → bản nháp lên web (site_content tu_khoa_loi), làm mới trang một lần · POST ?boNhap=1 → bỏ nháp
//                            + sheet "Thương hiệu" (nếu có) → thuongHieu: tên, 2 câu, định nghĩa, cách gõ, kênh, hỏi đáp (12/11/2026)
// ============================================================================
export const dynamic = "force-dynamic";

const loi = (message: string, status = 400) => NextResponse.json({ ok: false, message }, { status });

async function chiAdmin() {
  const ssr = await createClient();
  const { data: { user } } = await ssr.auth.getUser();
  if (!user) return { err: loi("Chưa đăng nhập", 401) };
  const { data: me } = await ssr.from("profiles").select("role").eq("id", user.id).single();
  if (me?.role !== "admin") return { err: loi("Chỉ quản trị viên", 403) };
  const admin = createAdminClient();
  if (!admin) return { err: loi("Thiếu SUPABASE_SERVICE_ROLE_KEY trên máy chủ.", 500) };
  return { admin };
}

// BẢNG THEO DÕI TRANG LÕI (anh 12/11/2026: "mở trang thấy rất lộn xộn — cái nào index rồi, chưa index, đủ thông tin, chưa đủ; tôi không
// theo dõi được"): mỗi trang lõi MỘT dòng — tầng tỉnh · loại hình + tỉnh · thành phố — số tin, đủ chuẩn index chưa (cùng cổng với
// sitemap), Đã index / Chưa index (+ ngày đã xin) — cùng luật với Admin → Xin index (src/lib/xinIndex.ts). Chỉ chạy khi anh mở trang này.
// + DÒNG ĐẶC ĐIỂM của bảng (13/11/2026): longtail → trang đích. Trang đã có trên web → số tin, đủ chuẩn, index lấy từ web (một luật
// với sitemap); chưa có trang → số tin trong bảng, trạng thái "Cần mở trang" / "Chưa đủ tin" như cột "Xin index" của bảng.
type DongTD = { trang: string; muc: "ban" | "thue"; tinh: string; tang: string; tuKhoa: string; soTin: number; duChuan: boolean; trongBang: boolean;
  loTrinh?: string; title?: string; mucTen?: string; tieuDeWeb?: string; longtail?: string; dacDiem?: string; nhom?: string; google?: number; coTrang?: boolean; ghiChu?: string; chon?: boolean; hang?: string; top?: boolean; lich?: string; noiToi?: boolean; thieu?: string[]; khuVuc?: string; loaiHinh?: string; loiGoc?: string; cauTruc?: ViTri; lech?: string[] } & TrangThaiIndex;
// ĐANG TOP (anh 21/11/2026): cột "Hạng Google" của file ghi "#2 /mua-ban/da-nang · #9 /cho-thue/…" → trang này hạng ≤ 10
const dangTop = (hang: string | undefined, duong: string) =>
  [...(hang ?? "").matchAll(/#(\d+)\s*(\/[^\s·]*)?/g)].some((m) => Number(m[1]) <= 10 && (!m[2] || m[2] === duong));
// Trang đang top / giữ bản cũ: bỏ câu trùng KHÔNG tự bỏ ở các trang này (luật TRANG_TOP) — anh chọn tay
const trangTop = (kh: DongKeHoach[]) => new Set(kh.filter((k) => k.tang === "Trang" && (giuSoCu(k.trang) || dangTop(k.hang, k.trang))).map((k) => k.trang));
async function theoDoi(admin: NonNullable<ReturnType<typeof createAdminClient>>, bang: Record<string, unknown>, keHoach: DongKeHoach[] = []) {
  const [con, het, so] = await Promise.all([getListings().catch(() => []), getListingsHetHan().catch(() => []), docSoXinIndex(admin)]);
  const tin = [...con, ...het]; // cùng bộ tin xét trang với sitemap (getTinXetTrang)
  const gSet = new Set(so.google?.ds ?? []);
  const dong = new Map<string, DongTD>();
  const moiTrang = tatCaTrang(tin);
  // LIÊN KẾT NỘI BỘ (anh 13/11/2026: "liên kết nội bộ chuẩn xác, ổn định"): trang nào được ít nhất một trang pSEO khác dẫn tới
  // bằng đúng khối liên kết đang vẽ trên web (lienKetChoDu). Trang tỉnh luôn có link từ chân trang + menu.
  const noiToi = new Set<string>();
  // = hợp của lienKetChoDu (khối theo tin còn hạn + phần thêm theo cả tin hết hạn). Chạy HAI lượt, mỗi lượt cùng một bộ tin để
  // tatCaTrang dùng lại bản tính sẵn (gọi xen kẽ hai bộ tin thì mỗi lần tính lại cả web — trước đo > 80 giây).
  const trangCon = [...tatCaTrang(con).values()];
  for (const p of trangCon) for (const g of lienKetCho(p.dk, con)) for (const l of g.links) if (l.href !== p.path) noiToi.add(l.href);
  for (const p of moiTrang.values()) for (const g of lienKetCho(p.dk, tin)) for (const l of g.links) if (l.href !== p.path) noiToi.add(l.href);
  tatCaTrang(tin); // để các bước dưới dùng bản tính sẵn của cả bộ tin
  // THIẾU GÌ — mỗi dòng một câu ngắn: chưa có trang / thiếu tin / chưa có link nội bộ / chưa xin index / đã xin, chờ Google
  const thieuCua = (d: DongTD): string[] => {
    const t: string[] = [];
    if (!d.trang) { t.push(d.soTin >= NGUONG_INDEX ? "Chưa có trang (đủ tin — cần mở)" : `Chưa có trang · thiếu ${Math.max(1, NGUONG_INDEX - d.soTin)} tin`); return t; }
    const tinh = d.trang.split("/").length <= 3; // trang tỉnh: luôn mở, không qua cổng pSEO
    if (!d.duChuan && !tinh) t.push(d.soTin < NGUONG_INDEX ? `Thiếu ${NGUONG_INDEX - d.soTin} tin` : "Trùng bộ tin với trang khác (Google chỉ cần một trang)");
    // khối liên kết chỉ dẫn tới trang đủ chuẩn → trang chưa đủ chuẩn không có link là đúng luật, chỉ báo khi trang đã đủ chuẩn
    if (!tinh && d.duChuan && !noiToi.has(d.trang)) t.push("Chưa có liên kết nội bộ trỏ tới");
    // ĐỒNG NHẤT FILE ↔ WEB ↔ GOOGLE (anh 13/11/2026): dòng LÕI có trang trên web mà tiêu đề web không chứa chữ lõi của file → Google đọc chữ khác file
    // Cách gõ cùng nghĩa coi như một (Bất động sản = Nhà đất, Chung cư = Căn hộ, Nhà mặt tiền = Nhà mặt phố); dòng tên cũ / thành phố trỏ
    // về trang tỉnh là đúng thiết kế (mô tả trang tỉnh đã kèm tên cũ) → không báo
    if (d.tieuDeWeb && d.tang && !/^Đặc điểm|^Ngoài|tên cũ/.test(d.tang)) {
      const bo = (x: string) => x.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/^(ban|cho thue|mua ban) /, "").replace(/ thang \d+.*$/, "")
        .replace(/^bat dong san /, "nha dat ").replace(/^(can ho chung cu|chung cu) /, "can ho ").replace(/^nha mat tien /, "nha mat pho ").replace(/^shophouse, nha pho thuong mai /, "shophouse ").trim();
      if (!bo(d.tieuDeWeb).includes(bo(d.tuKhoa))) t.push(`Tiêu đề web khác lõi: "${d.tieuDeWeb}"`);
    }
    if (!d.daIndex) t.push(d.xin ? `Đã xin ${d.xin.split("-").reverse().slice(0, 2).join("/")}, chờ Google` : d.duChuan || tinh ? "Chưa xin index" : "Chưa index");
    return t;
  };
  // MỘT BẢNG = ĐÚNG FILE (anh 13/11/2026): mỗi dòng của sheet "Từ khoá lõi" một dòng ở đây, giữ thứ tự file (Lộ trình CHA → CON),
  // trạng thái lấy từ web thật. Trang có trên web mà file chưa có dòng nào trỏ tới → thêm cuối, tầng "Ngoài bảng".
  const coTrongFile = new Set<string>();
  let i = 0;
  for (const k of keHoach) {
    const dich = k.trang.replace(/\s*\(chưa có\)$/, "").trim();
    // dạng gọn: MỖI DÒNG GIỮ ĐÚNG URL CỦA TITLE (anh 03/12 tối: mỗi trang một URL, đủ mọi loại hình; index theo chính trang đó, không mượn trang cha)
    const gon = k.tang === "Trang" && dich.startsWith("/");
    const duong = dich;
    const p = duong.startsWith("/") ? moiTrang.get(duong) : undefined;
    const trangKhac = !p && /^\/(gia-nha-dat|du-an|bao-cao-thi-truong|diem-tin-thi-truong|tin-tuc)(\/|$)/.test(duong); // trang giá, dự án: luôn mở, không qua cổng pSEO
    const co = !!p || trangKhac;
    if (co) coTrongFile.add(duong);
    dong.set(`f${i++}`, { trang: co || gon ? duong : "", muc: k.muc, tinh: k.noi, tang: k.tang, khuVuc: k.khuVuc, loaiHinh: k.loaiHinh, loiGoc: k.loiGoc, loTrinh: k.loTrinh, title: k.title, mucTen: k.tang === "Trang" ? k.loiGoc : undefined, tuKhoa: k.loi, tieuDeWeb: p ? tieuDe(p.dk) : "", longtail: k.longtail,
      hang: k.hang, top: dangTop(k.hang, duong), lich: /^\d{2}\/\d{2}$/.test(k.xin) ? k.xin : undefined, // lộ trình xin index (sheet Kế hoạch)
      dacDiem: k.dacDiem, nhom: k.nhom, google: k.google, soTin: p ? p.n : k.soTin, duChuan: p ? p.index : trangKhac, trongBang: true, coTrang: co, chon: !!k.chon,
      ...(co ? trangThaiIndex(duong, so, gSet) : { daIndex: false, xin: null }) });
  }
  for (const p of moiTrang.values()) {
    if (coTrongFile.has(p.path) || !(p.index || p.path.split("/").length === 3)) continue; // chỉ trang đủ chuẩn (hoặc trang tỉnh) mà file chưa có
    const d = p.dk;
    dong.set(p.path, { trang: p.path, muc: d.muc, tinh: d.tinh.name, tang: "Ngoài bảng (có trên web)", loTrinh: d.cat ? "2 · CON: Loại hình + địa điểm" : "1 · CHA: Bất động sản / Nhà đất + địa điểm",
      tuKhoa: tieuDe(d), tieuDeWeb: tieuDe(d), longtail: tieuDe(d), soTin: p.n, duChuan: p.index, trongBang: false, coTrang: true, ...trangThaiIndex(p.path, so, gSet) });
  }
  for (const d of dong.values()) {
    d.noiToi = !!d.trang && (d.trang.split("/").length <= 3 || noiToi.has(d.trang)); d.thieu = thieuCua(d);
    if (d.trang) d.cauTruc = viTriTrang(d.trang); // chỗ của trang trong cấu trúc chuẩn — Admin xếp bảng theo đây
    // Title Google lệch thứ URL lọc ra → báo (trang đang top / giữ bản cũ: web vẫn hiện Title cũ, không dùng Title của bảng → không báo)
    if (d.trang && d.title && d.tang === "Trang" && !giuSoCu(d.trang)) { const l = lechVoiUrl(d.trang, d.title); if (l.length) d.lech = l; }
  }
  return { nguong: NGUONG_INDEX, dong: [...dong.values()] };
}

// BẢN NHÁP → DUYỆT → LÊN WEB (anh 04/12/2026: "lên Admin là lên web — cần nút duyệt bổ sung để lên web"): nạp tệp, thêm / bớt câu,
// sửa Title · URL, thêm / xoá trang đều ghi vào bản nháp site_content "tu_khoa_loi_nhap" (web KHÔNG đọc khoá này). Bấm "Duyệt — đưa
// lên web" mới chép sang "tu_khoa_loi" (web đọc trang + tuKhoaTrang) và làm mới nội dung MỘT lần.
type BanTK = { trang?: Record<string, unknown>; doi?: unknown[]; giu?: string[]; soDong?: number; keHoach?: DongKeHoach[]; tenTep?: string; capNhat?: string;
  thuongHieu?: unknown; tuKhoaTrang?: Record<string, { loi?: string; ds: string[]; title?: string; ngay?: string }> | null };
const KHOA = "tu_khoa_loi", KHOA_NHAP = "tu_khoa_loi_nhap";
async function docBan(admin: NonNullable<ReturnType<typeof createAdminClient>>, key: string): Promise<BanTK | null> {
  const { data } = await admin.from("site_content").select("data").eq("key", key).limit(1);
  return (data?.[0]?.data ?? null) as BanTK | null;
}
const tachCau = (s?: string | null) => String(s ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
// Từ khoá theo trang dựng từ dòng "Trang" của kế hoạch — một URL nhiều dòng thì GỘP câu (04/12/2026); Title Google = tiêu đề trang, trang đang top giữ tiêu đề cũ
function dungTuKhoaTrang(keHoach: DongKeHoach[]) {
  const gop = new Map<string, { loi?: string; ds: Map<string, string>; title?: string }>();
  for (const k of keHoach) {
    if (k.tang !== "Trang" || !k.trang.startsWith("/")) continue;
    const seed = tachCau(k.loi), lt = tachCau(k.longtail);
    const g = gop.get(k.trang) ?? { ds: new Map<string, string>() };
    if (!g.loi && seed[0]) g.loi = seed[0].charAt(0).toLocaleUpperCase("vi") + seed[0].slice(1);
    for (const x of [...seed, ...lt]) if (!g.ds.has(x.toLowerCase())) g.ds.set(x.toLowerCase(), x);
    // trang đang top giữ Title đang chạy (anh 10/12/2026: "trang nào có top thì chỉ bổ sung, không thay đổi")
    if (!g.title && k.title) g.title = k.title.replace(/\s+/g, " ").trim(); // trang top cũng mang Title anh ghi (anh 10/12/2026: "không top gì hết")
    gop.set(k.trang, g);
  }
  return Object.fromEntries([...gop].map(([t, g]) => [t, { loi: g.loi, ds: [...g.ds.values()], ...(g.title ? { title: g.title } : {}) }]));
}
// So nháp với web: trang nào đổi Title / đổi câu / trang mới / trang bỏ
function soSanh(web: BanTK | null, nhap: BanTK) {
  const a = web?.tuKhoaTrang ?? {}, b = dungTuKhoaTrang(nhap.keHoach ?? []);
  const ds: { trang: string; viec: string }[] = [];
  for (const [t, x] of Object.entries(b)) {
    const y = a[t];
    if (!y) { ds.push({ trang: t, viec: "Trang mới" }); continue; }
    if ((x.title ?? "") !== (y.title ?? "")) ds.push({ trang: t, viec: `Title: ${y.title ?? "(mặc định)"} → ${x.title ?? "(mặc định)"}` });
    const ca = new Set(y.ds.map((z) => z.toLowerCase())), cb = new Set(x.ds.map((z) => z.toLowerCase()));
    const them = x.ds.filter((z) => !ca.has(z.toLowerCase())).length, bo = y.ds.filter((z) => !cb.has(z.toLowerCase())).length;
    if (them || bo) ds.push({ trang: t, viec: `Từ khoá +${them} / −${bo}` });
  }
  for (const t of Object.keys(a)) if (!b[t]) ds.push({ trang: t, viec: "Bỏ khỏi kế hoạch" });
  const loiDoi = JSON.stringify(web?.trang ?? {}) !== JSON.stringify(nhap.trang ?? {});
  return { ds, loiDoi };
}

// KIỂM URL TRÊN WEB (anh 04/12/2026: "thêm trang, URL … vào đúng vị trí, không nhảy lung tung"): mở chính URL đó trên web (không theo chuyển hướng)
//   200 → trang có · 307/308/301 → URL đúng cấu trúc nhưng chưa có tin, khách tạm sang trang cha · 404 → URL SAI cấu trúc web, không cho thêm.
async function kiemDuong(goc: string, duong: string) {
  try {
    const r = await fetch(new URL(duong, goc), { redirect: "manual", cache: "no-store" });
    const ve = r.headers.get("location");
    if (r.status === 200) {
      // Title web đang hiện của URL (= H1) — anh so với Title Google định đặt
      const the = /<title[^>]*>([^<]*)<\/title>/i.exec(await r.text().catch(() => ""))?.[1] ?? "";
      const tieuDeWeb = the.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
      return { ok: true, tt: "co", tieuDeWeb, nhan: tieuDeWeb ? `Trang có trên web · Title web: ${tieuDeWeb}` : "Trang có trên web" };
    }
    if (ve && r.status >= 300 && r.status < 400) {
      const cha = new URL(ve, goc).pathname;
      return { ok: true, tt: "cha", cha, nhan: `Đúng cấu trúc, chưa có tin khớp → khách tạm sang ${cha}; có tin là trang tự hiện` };
    }
    if (r.status >= 500) return { ok: true, tt: "?", nhan: "Chưa kiểm được URL (máy chủ bận)" };
    // đúng khung <mục>/[<loại>/]<tỉnh>[/<nơi>][/<đặc điểm>] mà web chưa có tên đó trong tin → Duyệt xong là trang mở (pseo.ts duAnTheoBang)
    if (!viTriTrang(duong).sai) return { ok: true, tt: "moi", nhan: "Trang mới — Duyệt xong là mở trên web" };
    return { ok: false, tt: "sai", nhan: "URL sai cấu trúc web (404) — chọn lại Mục đích / Loại hình / Tỉnh / Nơi / Đặc điểm" };
  } catch { return { ok: true, tt: "?", nhan: "Chưa kiểm được URL" }; }
}

export async function GET(req: Request) {
  const { admin, err } = await chiAdmin();
  if (err) return err;
  const kiem = new URL(req.url).searchParams.get("kiem");
  if (kiem) {
    // + Title anh định đặt (nếu gửi): Title có nói đúng thứ URL lọc ra không
    const duong = kiem.trim().replace(/^https?:\/\/(www\.)?coastalland\.vn/i, "").replace(/\/+$/, "") || "/";
    const title = new URL(req.url).searchParams.get("title") ?? "";
    return NextResponse.json({ ...(await kiemDuong(new URL(req.url).origin, duong)), lech: lechVoiUrl(duong, title) });
  }
  const [web, nhap] = await Promise.all([docBan(admin, KHOA), docBan(admin, KHOA_NHAP)]);
  const dang = nhap ?? web;
  const { keHoach, ...gon } = web ?? {};
  void keHoach;
  const kh = dang?.keHoach ?? [];
  // CÂU / TITLE TRÙNG GIỮA CÁC TRANG (anh 10/12/2026: "mỗi trang có nhóm từ khoá riêng, title riêng, URL riêng — không trùng"):
  // so như Google hiểu (không dấu = có dấu, hoa thường, dấu câu). Kèm trang gợi ý giữ câu + trang đang top (không tự bỏ ở đó).
  const top = trangTop(kh), tr = timTrung(kh);
  return NextResponse.json({ ok: true, hienTai: web ? gon : null, nhap: nhap ? { capNhat: nhap.capNhat, tenTep: nhap.tenTep, ...soSanh(web, nhap) } : null,
    theoDoi: await theoDoi(admin, dang?.trang ?? {}, kh), khung: khungTrang(),
    trung: { cau: tr.cau.map((g) => ({ ...g, top: g.trang.filter((t) => top.has(t)) })), title: tr.title } });
}

export async function POST(req: Request) {
  const { admin, err } = await chiAdmin();
  if (err) return err;
  const q = new URL(req.url).searchParams;
  // DUYỆT: chép bản nháp lên web, làm mới nội dung một lần
  if (q.get("duyet")) {
    const web = await docBan(admin, KHOA);
    // không có bản nháp → Duyệt lại đúng bảng đang trên web (anh 10/12/2026: "tao bấm vào là phải hiện lên để duyệt")
    const nhap = (await docBan(admin, KHOA_NHAP)) ?? web;
    if (!nhap) return loi("Chưa có bảng từ khoá");
    // CHẶN TRÙNG KHI DUYỆT (10/12/2026) — gồm cả câu từ tệp nạp: câu nằm ở thêm trang so với web, hoặc Title trùng trang khác → không
    // lên web. Câu trùng có sẵn trên web (chưa xử lý) không chặn — anh xử lý dần ở khung "Câu trùng giữa các trang".
    // Title trùng CÓ SẴN trên web không chặn (anh 10/12/2026: "duyệt không được thì làm sao") — chỉ chặn trùng MỚI; câu dính trang top không tính
    // DUYỆT KHÔNG BAO GIỜ BỊ CHẶN (anh 10/12/2026: "chặn trùng câu từ khoá chứ không phải chặn tao chỉnh sửa và duyệt" · "tao duyệt là phải
    // lên web"): câu trùng MỚI (cả hệ thống: trang khác trong bảng + câu lõi tự có của trang web khác) tự bị BỎ ở trang đặt sau, giữ ở trang
    // đang có trên web — rồi lên web, báo lại câu đã bỏ. Trùng có sẵn trên web để nguyên (anh tự xoá ở khung Câu trùng).
    // KHÔNG CHẶN TRÙNG (anh 10/12/2026 22:30: "cấm chặn tao" · "trùng thì tại sao phải xoá"): Duyệt không tự bỏ câu nào — một câu ở nhiều trang vẫn lên
    const boTrung: string[] = [];
    // NGÀY SỬA THEO TRANG (anh 05/12/2026: "cập nhật, bổ sung thường xuyên → sitemap phải nhật để Google cập nhật nhanh"): trang đổi Title /
    // hoặc trang mới / bỏ (đổi URL) → ngày = lúc Duyệt; trang không đổi giữ ngày cũ. Sitemap khai ngày này (lastmod) + báo IndexNow.
    const nay = new Date().toISOString(), cu = web?.tuKhoaTrang ?? {}, doi: string[] = [];
    const tuKhoaTrang: Record<string, { loi?: string; ds: string[]; title?: string; ngay?: string; top?: boolean }> = dungTuKhoaTrang(nhap.keHoach ?? []);
    // TRANG ĐANG TOP (anh 10/12/2026: "trang đã có top để nguyên, tôi chỉ việc bổ sung thêm từ khoá" — nhắc lại: "trang nào có top thì chỉ bổ sung,
    // không thay đổi"): giữ ĐÚNG Title đang chạy trên web (sửa Title ở bảng không lên web), đánh dấu top để trang xếp tin như cũ; Seed / Longtail thêm vẫn lên
    const topNhap = trangTop(nhap.keHoach ?? []);
    // anh 10/12/2026 22:58: "không top gì hết" · "tao tự biết" — Title, từ khoá lên web ĐÚNG như bảng anh duyệt; dấu top chỉ để trang xếp tin như cũ
    for (const [t, x] of Object.entries(tuKhoaTrang)) if (topNhap.has(t)) x.top = true;
    for (const [t, x] of Object.entries(tuKhoaTrang)) {
      const y = cu[t];
      // trang MỚI, đổi TITLE hoặc đổi TỪ KHOÁ (khối "Tìm kiếm phổ biến" trên trang đổi chữ) tính là đổi → ngày mới trong sitemap + báo Bing + báo Google
      // đọc lại (anh 10/12/2026: "trang top chỉ bổ sung thêm từ khoá — cái cần là kết nối API để gọi Google nó cập nhật"; thay luật 05/12)
      const cungTu = (m?: string[]) => [...new Set((m ?? []).map((z) => z.toLowerCase()))].sort().join("\n");
      const giong = !!y && (y.title ?? "") === (x.title ?? "") && cungTu(y.ds) === cungTu(x.ds);
      x.ngay = giong ? y.ngay : nay;
      if (!giong) doi.push(t);
    }
    for (const t of Object.keys(cu)) if (!tuKhoaTrang[t]) doi.push(t); // trang anh bỏ khỏi bảng: chữ trang về mặc định — cũng báo IndexNow
    const data = { ...nhap, thuongHieu: nhap.thuongHieu ?? web?.thuongHieu ?? null, tuKhoaTrang, capNhat: nay };
    const { error } = await admin.from("site_content").upsert({ key: KHOA, data });
    if (error) return loi(`Không lưu được: ${error.message}`, 500);
    await admin.from("site_content").delete().eq("key", KHOA_NHAP);
    // expire: 0 (anh 05/12/2026: "sửa thì phải hiện đúng"): "max" phục vụ bản CŨ cho lượt mở đầu sau Duyệt — anh mở trang thấy
    // Title cũ. Hết hạn ngay → lượt kế tiếp nhận bản mới. Chỉ chạy khi anh bấm Duyệt (vài lần/ngày) — chi phí như trước.
    revalidateTag("noi-dung", { expire: 0 });
    revalidateTag("listings", { expire: 0 });
    await baoIndexNow(doi); // Bing và các máy tham gia IndexNow
    // Google đọc lại sitemap (lastmod mới của trang đổi Title / trang mới) — chỉ khi có trang đổi
    const google = doi.length ? await baoGoogleSitemap() : { ok: true, nhan: "Không trang nào đổi Title / URL" };
    // ds: URL mới / đổi Title — anh tự xin index Google (Search Console); trang bỏ khỏi kế hoạch không cần xin
    return NextResponse.json({ ok: true, duyet: true, doi: doi.length, ds: doi.filter((t) => tuKhoaTrang[t]), google, boTrung });
  }
  if (q.get("boNhap")) {
    await admin.from("site_content").delete().eq("key", KHOA_NHAP);
    return NextResponse.json({ ok: true });
  }
  const form = await req.formData().catch(() => null);
  const tep = form?.get("tep");
  if (!(tep instanceof File)) return loi("Chưa chọn tệp .xlsx");
  if (tep.size > 10 * 1024 * 1024) return loi("Tệp lớn hơn 10 MB");
  let kq;
  let th: ReturnType<typeof docThuongHieu>;
  try {
    const buf = Buffer.from(await tep.arrayBuffer());
    kq = docBangTuKhoaLoi(buf);
    th = docThuongHieu(buf);
  } catch (e) {
    return loi(e instanceof Error ? e.message : "Không đọc được tệp");
  }
  if (th.loi) return loi(th.loi);
  // NẠP TỆP = VÀO BẢN NHÁP (chưa lên web). Tệp không có sheet Thương hiệu → giữ bản đã có.
  const web = await docBan(admin, KHOA);
  // NẠP TỆP — TRÙNG LÀ CHẶN NGAY (anh 10/12/2026): câu trùng mới trong tệp tự bị bỏ ở trang đặt sau (giữ ở trang đang có trên web), báo lại
  // KHÔNG CHẶN TRÙNG (anh 10/12/2026 22:30): câu trong tệp giữ nguyên, không tự bỏ câu trùng trang khác
  const boTrung: string[] = [];
  const data: BanTK = { trang: kq.trang, doi: kq.doi, giu: kq.giu, soDong: kq.soDong, keHoach: kq.keHoach, tenTep: tep.name, capNhat: new Date().toISOString(),
    thuongHieu: th.thuongHieu ?? web?.thuongHieu ?? null };
  const { error } = await admin.from("site_content").upsert({ key: KHOA_NHAP, data });
  if (error) return loi(`Không lưu được: ${error.message}`, 500);
  return NextResponse.json({ ok: true, ...kq, nhap: true, boTrung });
}

// PATCH — sửa BẢN NHÁP ngay trên Admin (anh 04/12/2026: "để tôi chỉnh sửa thêm bớt: từ khoá, trang, title, url"). Chưa có nháp → tạo từ bản web.
//   { trang, them, nhom }      thêm câu vào nhóm Seed hoặc Longtail (nhiều câu: xuống dòng hoặc ;)
//   { trang, bo }              bớt một câu
//   { trang, sua: { title?, url?, loaiHinh?, khuVuc?, muc? } }   sửa dòng (url mới: đổi đường dẫn mọi dòng của trang)
//   { themDong: { khuVuc, muc, loaiHinh, title, url, seed, longtail } }   thêm trang mới
//   { trang, xoa: true }       xoá trang khỏi kế hoạch
//   { giu: { cau, trang } }    câu trùng: giữ câu ở MỘT trang, bỏ ở mọi trang khác (10/12/2026)
//   { giuGoiY: true }          mọi câu trùng có trang gợi ý: giữ ở trang gợi ý — bỏ qua câu dính trang đang top (anh chọn tay)
// KHÔNG TRÙNG (10/12/2026): câu (Seed/Longtail) đã thuộc trang khác, Title đã dùng ở trang khác → không nhận. So như Google hiểu:
//   câu không dấu từ Google Planner = câu có dấu ("ban nha da nang" = "Bán nhà Đà Nẵng"). Cùng một trang giữ được cả hai cách gõ.
//   nghiaCau (cùng nghĩa) CHỈ để hiện khung "Câu trùng giữa các trang" — KHÔNG dùng để chặn (anh 12/12/2026: bỏ chặn theo nghĩa).
// CHỖ ĐÚNG CỦA MỘT DÒNG TRONG BẢNG (anh 04/12/2026: "hiện đúng vị trí, theo địa điểm và loại hình"): ngay sau dòng cuối cùng
//   ① cùng Mục đích + Loại hình + Tỉnh theo URL (/mua-ban/<loại>/<tỉnh>…) → ② cùng Tỉnh + Mục đích + Loại hình (chữ, không phân biệt hoa thường)
//   → ③ cùng Tỉnh + Mục đích → ④ cùng Tỉnh → cuối bảng.
function viTriDung(kh: DongKeHoach[], url: string, khuVuc: string, loaiHinh: string, muc: string): number {
  const p = url.split("/").filter(Boolean), goc = p.length >= 3 ? `/${p.slice(0, 3).join("/")}` : "";
  const thuong = (x: string | undefined) => (x ?? "").trim().toLowerCase();
  const kv = thuong(khuVuc), lh = thuong(loaiHinh);
  const sau = (dk: (k: DongKeHoach) => boolean) => { for (let i = kh.length - 1; i >= 0; i--) if (kh[i].tang === "Trang" && dk(kh[i])) return i + 1; return -1; };
  for (const dk of [
    (k: DongKeHoach) => !!goc && (k.trang === goc || k.trang.startsWith(goc + "/")),
    (k: DongKeHoach) => thuong(k.khuVuc) === kv && k.muc === muc && thuong(k.loaiHinh) === lh,
    (k: DongKeHoach) => thuong(k.khuVuc) === kv && k.muc === muc,
    (k: DongKeHoach) => thuong(k.khuVuc) === kv,
  ]) { const i = sau(dk); if (i >= 0) return i; }
  return kh.length;
}

export async function PATCH(req: Request) {
  const { admin, err } = await chiAdmin();
  if (err) return err;
  type Sua = { title?: string; url?: string; loaiHinh?: string; khuVuc?: string; muc?: string };
  const b = (await req.json().catch(() => ({}))) as { trang?: string; them?: string; chuyen?: boolean; nhom?: "seed" | "longtail"; bo?: string; sua?: Sua; xoa?: boolean;
    themDong?: { khuVuc?: string; muc?: string; loaiHinh?: string; title?: string; url?: string; seed?: string; longtail?: string; sau?: string };
    giu?: { cau?: string; trang?: string }; giuGoiY?: boolean };
  const data = (await docBan(admin, KHOA_NHAP)) ?? (await docBan(admin, KHOA));
  if (!data) return loi("Chưa nạp tệp từ khoá");
  const kh = (data.keHoach ??= []);
  // URL anh gõ thiếu dấu / đầu thì máy tự thêm, không báo lỗi (anh 10/12/2026: "cấm chặn dưới mọi hình thức")
  const chuanUrl = (u: string) => { const x = u.trim().replace(/^https?:\/\/(www\.)?coastalland\.vn/i, "").replace(/\/+$/, ""); return x.startsWith("/") ? x : `/${x}`; };
  const trang = chuanUrl(String(b.trang ?? ""));
  const dongCua = kh.filter((k) => k.trang === trang && k.tang === "Trang");
  const ghi = async (extra: Record<string, unknown> = {}) => {
    data.capNhat = new Date().toISOString();
    const { error } = await admin.from("site_content").upsert({ key: KHOA_NHAP, data });
    if (error) return loi(`Không lưu được: ${error.message}`, 500);
    return NextResponse.json({ ok: true, ...extra });
  };
  if (b.themDong) {
    const t = b.themDong, url = chuanUrl(String(t.url ?? ""));
    if (url === "/") return loi("Chưa ghi URL");
    const title = String(t.title ?? "").replace(/\s+/g, " ").trim();
    // URL ĐÃ CÓ → THÊM câu (và Title, trừ trang top) vào trang đó, không chặn (anh 10/12/2026: "tao thêm không được, sửa cũng không được")
    const daCo = kh.filter((k) => k.trang === url && k.tang === "Trang");
    if (daCo.length) {
      const cauCo = daCo.flatMap((k) => [...tachCau(k.loi), ...tachCau(k.longtail)]);
      // KHÔNG CHẶN TRÙNG (anh 10/12/2026 22:30): câu có ở trang khác vẫn thêm, trang kia giữ nguyên; chỉ bỏ câu đã có đúng chữ ở chính trang này
      // câu giống y hệt câu đã có ở chính trang này → không thêm, báo lại (cauY)
      const coK = new Set(cauCo.map(cauY)), trung: { cau: string; trang: string }[] = [], trungTrang: string[] = [];
      const loc = (ds: string[]) => ds.filter((c) => { const k = cauY(c); if (coK.has(k)) { trungTrang.push(c); return false; } coK.add(k); return true; });
      const s = loc(tachCau(String(t.seed ?? ""))), l = loc(tachCau(String(t.longtail ?? "").replace(/;/g, "\n")));
      daCo[0].loi = [daCo[0].loi, ...s].filter(Boolean).join("\n");
      daCo[0].longtail = [daCo[0].longtail, ...l].filter(Boolean).join("\n");
      if (title) { daCo[0].title = title; for (const k of daCo.slice(1)) k.title = ""; } // anh ghi Title là nhận, kể cả trang top (anh 10/12 22:55)
      return ghi({ them: true, gop: true, trung, trungTrang });
    }
    // TRÙNG LÀ CHẶN NGAY, CÒN LẠI KHÔNG CHẶN (anh 10/12/2026: "trùng là chặn ngay" · "cái gì cũng chặn thì sao mà làm"): câu đã thuộc trang
    // khác (cùng nghĩa, cả hệ thống) → không thêm câu đó, báo lại; trang + các câu còn lại vẫn thêm. Title trùng chỉ báo, không chặn.
    const tt = title ? chuTitle(kh).get(nghiaCau(title)) : undefined;
    // KHÔNG CHẶN TRÙNG (anh 10/12/2026 22:30): câu có ở trang khác vẫn thêm vào trang mới, trang kia giữ nguyên
    const tachSeed = tachCau(String(t.seed ?? "")), tachLong = tachCau(String(t.longtail ?? "").replace(/;/g, "\n"));
    // câu dán lặp y hệt trong chính trang mới → giữ một câu, báo lại (cauY)
    const daGap = new Set<string>(), trungTrang: string[] = [];
    const trung: { cau: string; trang: string }[] = [], khongTrung = (ds: string[]) => ds.filter((c) => { const k = cauY(c); if (daGap.has(k)) { trungTrang.push(c); return false; } daGap.add(k); return true; });
    // MỞ TRANG NÀO CŨNG ĐƯỢC (anh 10/12/2026 22:50: "tao mở trang nào là PHẢI được"): URL chưa có trên web (404) vẫn thêm — chỉ báo ở form
    const md = String(t.muc ?? "").trim() || (url.startsWith("/cho-thue") ? "Cho thuê" : "Mua bán");
    // "+ Thêm trang dưới dòng này": ngay sau dòng anh bấm; không thì chỗ đúng theo nhóm
    const sauDong = t.sau ? kh.map((k) => k.trang).lastIndexOf(chuanUrl(String(t.sau))) : -1;
    kh.splice(sauDong >= 0 ? sauDong + 1 : viTriDung(kh, url, String(t.khuVuc ?? ""), String(t.loaiHinh ?? ""), /thuê/i.test(md) ? "thue" : "ban"), 0, { khuVuc: String(t.khuVuc ?? "").trim(), loaiHinh: String(t.loaiHinh ?? "").trim(), loiGoc: md, loTrinh: "", tang: "Trang", muc: /thuê/i.test(md) ? "thue" : "ban",
      noi: String(t.khuVuc ?? "").trim(), loi: khongTrung(tachSeed).join("\n"), longtail: khongTrung(tachLong).join("\n"),
      dacDiem: "", nhom: "", google: 0, soTin: 0, title, trang: url, xin: "", chon: true });
    return ghi({ them: true, trung, trungTrang, titleTrung: tt || undefined });
  }
  if (b.giu) {
    const cau = String(b.giu.cau ?? "").trim(), o = chuanUrl(String(b.giu.trang ?? ""));
    if (!cau || !kh.some((k) => k.trang === o && k.tang === "Trang")) return loi("Thiếu câu hoặc trang");
    // anh chọn tay "Giữ ở đây" → bỏ câu ở các trang khác, kể cả trang top (anh 10/12/2026 22:58: "không top gì hết")
    return ghi({ giu: true, boO: giuCauO(kh, cau, o) });
  }
  if (b.giuGoiY) {
    let cau = 0, boO = 0; const boQua = 0;
    for (const g of timTrung(kh).cau) {
      if (!g.goiY) continue;
      boO += giuCauO(kh, g.cau, g.goiY); cau++;
    }
    return ghi({ cau, boQua, boO });
  }
  if (!trang.startsWith("/") || !dongCua.length) return loi("Không thấy trang trong kế hoạch");
  // ANH LÀM GÌ CŨNG ĐƯỢC (anh 10/12/2026 22:55: "tao làm gì thì cũng phải được" · "cấm chặn tao"): trang top cũng xoá / đổi URL, Title được trên Admin
  if (b.xoa) { data.keHoach = kh.filter((k) => !(k.trang === trang && k.tang === "Trang")); return ghi({ xoa: true }); }
  if (b.sua) {
    const s = b.sua;
    if (s.url !== undefined) {
      const moi = chuanUrl(s.url);
      if (moi === "/") return loi("Chưa ghi URL");
      // đổi URL: không chặn URL 404 hay URL đã có ở dòng khác (anh 10/12/2026 22:50) — một URL nhiều dòng thì web gộp câu
      for (const k of dongCua) k.trang = moi;
    }
    // Title trùng trang khác: vẫn lưu, chỉ báo (anh 10/12/2026: "chặn trùng là chặn trùng câu")
    const titleTrung = s.title?.trim() ? chuTitle(kh, trang).get(nghiaCau(s.title)) : undefined;
    if (s.title !== undefined) { dongCua[0].title = s.title.replace(/\s+/g, " ").trim(); for (const k of dongCua.slice(1)) k.title = ""; }
    if (s.loaiHinh !== undefined) for (const k of dongCua) k.loaiHinh = s.loaiHinh.trim();
    if (s.khuVuc !== undefined) for (const k of dongCua) { k.khuVuc = s.khuVuc.trim(); k.noi = s.khuVuc.trim(); }
    if (s.muc !== undefined) for (const k of dongCua) { k.loiGoc = s.muc.trim(); k.muc = /thuê/i.test(s.muc) ? "thue" : "ban"; }
    // Đổi URL / Tỉnh / Loại hình / Mục đích → dòng chuyển về đúng nhóm trong bảng (không nằm lạc chỗ cũ)
    if (s.url !== undefined || s.khuVuc !== undefined || s.loaiHinh !== undefined || s.muc !== undefined) {
      const conLai = kh.filter((k) => !dongCua.includes(k)), d = dongCua[0];
      conLai.splice(viTriDung(conLai, d.trang, d.khuVuc, d.loaiHinh, d.muc), 0, ...dongCua);
      data.keHoach = conLai;
    }
    const d0 = dongCua[0];
    return ghi({ sua: true, lech: [...(giuSoCu(d0.trang) ? [] : lechVoiUrl(d0.trang, d0.title)), ...(titleTrung ? [`Title cùng nghĩa với trang ${titleTrung}`] : [])] });
  }
  const bo = String(b.bo ?? "").trim().toLowerCase();
  if (bo) {
    const loc = (x?: string | null) => String(x ?? "").split("\n").filter((y) => y.trim().toLowerCase() !== bo).join("\n");
    for (const k of dongCua) { k.longtail = loc(k.longtail); k.loi = loc(k.loi); }
    return ghi({ bo: true });
  }
  const them = String(b.them ?? "").split(/[\r\n;\t]+/).map((x) => x.trim()).filter(Boolean);
  if (!them.length) return loi("Thiếu câu");
  // TRÙNG TRONG MỘT TRANG = câu giống y hệt (cauY) — việc DUY NHẤT máy chặn
  const co = new Set(dongCua.flatMap((k) => [...tachCau(k.longtail), ...tachCau(k.loi)]).map(cauY)), trungTrang: string[] = [];
  // không giới hạn số câu (anh 05/12/2026); câu trùng — với câu đã có hoặc trong cùng lần dán — chỉ giữ một
  // câu đã thuộc TRANG KHÁC (kể cả khác dấu) → không thêm, trả lại để anh thấy (10/12/2026)
  // TRÙNG LÀ CHẶN NGAY (anh 10/12/2026: "trùng là chặn ngay" · "chặn trùng là chặn trùng câu"): câu đã thuộc trang khác (cùng nghĩa, cả hệ
  // thống) → không thêm câu đó, báo ngay câu + trang đang chứa; các câu còn lại vẫn thêm. Ngoài câu trùng không chặn gì khác.
  // CHUYỂN CÂU (anh 10/12/2026): anh bấm "Chuyển" → câu bỏ ở trang đang giữ (kể cả trang top — anh tự chọn), thêm vào trang này.
  // Câu lõi tự có của trang web (H1 công thức, không nằm trong bảng) không chuyển được → vẫn báo trùng.
  // KHÔNG CHẶN TRÙNG (anh 10/12/2026 22:30: "tao thêm là phải được" · "trùng thì tại sao phải xoá"): câu có ở trang khác vẫn thêm vào
  // trang này, trang kia GIỮ NGUYÊN (không chuyển, không xoá). Chỉ bỏ câu đã có đúng chữ ở chính trang này.
  const trung: { cau: string; trang: string }[] = [], chuyen: { cau: string; trang: string }[] = [];
  const moi = them.filter((x) => { const k = cauY(x); if (co.has(k)) { trungTrang.push(x); return false; } co.add(k); return true; });
  if (b.nhom === "seed") dongCua[0].loi = [dongCua[0].loi, ...moi].filter(Boolean).join("\n");
  else dongCua[0].longtail = [dongCua[0].longtail, ...moi].filter(Boolean).join("\n");
  return ghi({ them: moi.length, trung, chuyen, trungTrang, loi: dongCua[0].loi, longtail: dongCua[0].longtail });
}
