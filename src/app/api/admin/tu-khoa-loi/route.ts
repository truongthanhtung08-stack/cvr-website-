import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { docBangTuKhoaLoi, docThuongHieu, type DongKeHoach } from "@/lib/tuKhoaLoiDoc";
import { getListings, getListingsHetHan } from "@/lib/listingsDb";
import { tatCaTrang, tieuDe, lienKetCho, NGUONG_INDEX, giuSoCu } from "@/lib/pseo";
import { docSoXinIndex, trangThaiIndex, type TrangThaiIndex } from "@/lib/xinIndex";

// ============================================================================
// TỪ KHOÁ LÕI — API CHỈ DÀNH CHO ADMIN (anh 09/11/2026: "chỉnh bảng – lưu – tải lên là web tự cập nhật")
//   GET                    → bản đang chạy trên web (site_content "tu_khoa_loi")
//   POST multipart "tep"   → đọc HE-THONG-TU-KHOA.xlsx (sheet "Từ khoá lõi", cột "Lên web" = x) theo luật tuKhoaLoiDoc.ts
//                            → ghi site_content → làm mới trang (thẻ "noi-dung", "listings") → trả danh sách đổi / giữ
//                            + sheet "Thương hiệu" (nếu có) → thuongHieu: tên, 2 câu, định nghĩa, cách gõ, kênh, hỏi đáp (12/11/2026)
//   POST ?xemTruoc=1       → chỉ đọc tệp, trả danh sách đổi / giữ, KHÔNG ghi gì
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
  loTrinh?: string; title?: string; mucTen?: string; tieuDeWeb?: string; longtail?: string; dacDiem?: string; nhom?: string; google?: number; coTrang?: boolean; ghiChu?: string; chon?: boolean; hang?: string; top?: boolean; lich?: string; noiToi?: boolean; thieu?: string[]; khuVuc?: string; loaiHinh?: string; loiGoc?: string } & TrangThaiIndex;
// ĐANG TOP (anh 21/11/2026): cột "Hạng Google" của file ghi "#2 /mua-ban/da-nang · #9 /cho-thue/…" → trang này hạng ≤ 10
const dangTop = (hang: string | undefined, duong: string) =>
  [...(hang ?? "").matchAll(/#(\d+)\s*(\/[^\s·]*)?/g)].some((m) => Number(m[1]) <= 10 && (!m[2] || m[2] === duong));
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
  for (const d of dong.values()) { d.noiToi = !!d.trang && (d.trang.split("/").length <= 3 || noiToi.has(d.trang)); d.thieu = thieuCua(d); }
  return { nguong: NGUONG_INDEX, dong: [...dong.values()] };
}

export async function GET() {
  const { admin, err } = await chiAdmin();
  if (err) return err;
  const { data } = await admin.from("site_content").select("data").eq("key", "tu_khoa_loi").limit(1);
  const hienTai = (data?.[0]?.data ?? null) as { trang?: Record<string, unknown>; keHoach?: DongKeHoach[] } | null;
  const { keHoach, ...gon } = hienTai ?? {};
  return NextResponse.json({ ok: true, hienTai: hienTai ? gon : null, theoDoi: await theoDoi(admin, hienTai?.trang ?? {}, keHoach ?? []) });
}

export async function POST(req: Request) {
  const { admin, err } = await chiAdmin();
  if (err) return err;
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
  if (new URL(req.url).searchParams.get("xemTruoc")) return NextResponse.json({ ok: true, xemTruoc: true, ...kq, thuongHieu: th.thuongHieu });
  // Không có sheet Thương hiệu trong tệp → giữ bản thương hiệu đã nạp lần trước (không xoá mất)
  const { data: cu } = await admin.from("site_content").select("data").eq("key", "tu_khoa_loi").limit(1);
  const thuongHieu = th.thuongHieu ?? (cu?.[0]?.data as { thuongHieu?: unknown } | undefined)?.thuongHieu ?? null;
  // TỪ KHOÁ THEO TRANG (03/12/2026): sheet "Kế hoạch" dạng gọn (một dòng một trang) → khối "Tìm kiếm phổ biến" của chính trang đó trên web.
  // Tệp dạng cũ (không có dòng "Trang") → giữ bản đã nạp lần trước.
  const cuData = (cu?.[0]?.data ?? {}) as { tuKhoaTrang?: unknown };
  const dongTrang = kq.keHoach.filter((k) => k.tang === "Trang" && k.trang.startsWith("/"));
  // Một URL có NHIỀU dòng trong tệp (mỗi dòng một nhóm câu) → GỘP câu mọi dòng của URL đó (04/12/2026: trước ghi đè, chỉ còn câu dòng cuối)
  const gopTrang = new Map<string, { loi?: string; ds: Map<string, string>; title?: string }>();
  for (const k of dongTrang) {
    const seed = k.loi.split("\n").map((x) => x.trim()).filter(Boolean), lt = k.longtail.split("\n").map((x) => x.trim()).filter(Boolean);
    const g = gopTrang.get(k.trang) ?? { ds: new Map<string, string>() };
    if (!g.loi && seed[0]) g.loi = seed[0].charAt(0).toLocaleUpperCase("vi") + seed[0].slice(1);
    for (const x of [...seed, ...lt]) if (!g.ds.has(x.toLowerCase())) g.ds.set(x.toLowerCase(), x);
    // Title Google của tệp = tiêu đề trang trên web (anh 04/12/2026); trang đang top giữ tiêu đề cũ
    if (!g.title && k.title && !giuSoCu(k.trang)) g.title = k.title.replace(/\s+/g, " ").trim();
    gopTrang.set(k.trang, g);
  }
  const tuKhoaTrang = dongTrang.length ? Object.fromEntries([...gopTrang].map(([t, g]) => [t, { loi: g.loi, ds: [...g.ds.values()], ...(g.title ? { title: g.title } : {}) }])) : cuData.tuKhoaTrang ?? null;
  const data = { trang: kq.trang, doi: kq.doi, giu: kq.giu, soDong: kq.soDong, keHoach: kq.keHoach, tenTep: tep.name, capNhat: new Date().toISOString(), thuongHieu, tuKhoaTrang };
  const { error } = await admin.from("site_content").upsert({ key: "tu_khoa_loi", data });
  if (error) return loi(`Không lưu được: ${error.message}`, 500);
  // Tiêu đề, H1, mô tả trang lõi + trang con đổi theo → làm mới trang đọc nội dung Admin + trang danh sách
  revalidateTag("noi-dung", "max");
  revalidateTag("listings", "max");
  return NextResponse.json({ ok: true, ...kq, thuongHieu });
}

// PATCH { trang, them: string } → anh thêm câu từ khoá cho một trang ngay trong Admin (anh 03/12/2026: "chừa chỗ để tao thêm từ khoá").
// Ghi vào dòng Kế hoạch của trang + khối từ khoá trang trên web; mỗi lần thêm làm mới nội dung một lần.
export async function PATCH(req: Request) {
  const { admin, err } = await chiAdmin();
  if (err) return err;
  const b = (await req.json().catch(() => ({}))) as { trang?: string; them?: string; bo?: string };
  const trang = String(b.trang ?? "").trim(); const them = String(b.them ?? "").split(/\n|;/).map((x) => x.trim()).filter(Boolean);
  const bo = String(b.bo ?? "").trim().toLowerCase();
  if (!trang.startsWith("/") || (!them.length && !bo)) return loi("Thiếu trang hoặc câu");
  const { data: cu } = await admin.from("site_content").select("data").eq("key", "tu_khoa_loi").limit(1);
  const data = (cu?.[0]?.data ?? null) as { keHoach?: DongKeHoach[]; tuKhoaTrang?: Record<string, { loi?: string; ds: string[] }> } | null;
  if (!data) return loi("Chưa nạp tệp từ khoá");
  // BỚT câu (anh 04/12/2026: "chỗ thêm bớt từ khoá"): bỏ câu khỏi mọi dòng của trang (Seed + Longtail) + khối từ khoá trang trên web
  if (bo) {
    const loc = (s: string) => s.split("\n").filter((x) => x.trim().toLowerCase() !== bo).join("\n");
    for (const k of data.keHoach ?? []) if (k.trang === trang && k.tang === "Trang") { k.longtail = loc(k.longtail); k.loi = loc(k.loi); }
    const t = data.tuKhoaTrang?.[trang]; if (t) t.ds = t.ds.filter((x) => x.toLowerCase() !== bo);
    const { error } = await admin.from("site_content").upsert({ key: "tu_khoa_loi", data });
    if (error) return loi(`Không lưu được: ${error.message}`, 500);
    revalidateTag("noi-dung", "max");
    return NextResponse.json({ ok: true, bo: true });
  }
  const dong = (data.keHoach ?? []).find((k) => k.trang === trang && k.tang === "Trang");
  if (!dong) return loi("Không thấy trang trong kế hoạch");
  const co = new Set(dong.longtail.split("\n").map((x) => x.trim().toLowerCase()));
  const moi = them.filter((x) => !co.has(x.toLowerCase()));
  dong.longtail = [dong.longtail, ...moi].filter(Boolean).join("\n");
  const tk = (data.tuKhoaTrang ??= {}); const t = (tk[trang] ??= { ds: [] });
  t.ds = [...new Map([...t.ds, ...moi].map((x) => [x.toLowerCase(), x])).values()];
  const { error } = await admin.from("site_content").upsert({ key: "tu_khoa_loi", data });
  if (error) return loi(`Không lưu được: ${error.message}`, 500);
  if (moi.length) revalidateTag("noi-dung", "max");
  return NextResponse.json({ ok: true, them: moi.length, longtail: dong.longtail });
}
