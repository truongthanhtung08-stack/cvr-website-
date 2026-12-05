import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { docBangTuKhoaLoi, docThuongHieu, type DongKeHoach } from "@/lib/tuKhoaLoiDoc";
import { getListings, getListingsHetHan } from "@/lib/listingsDb";
import { tatCaTrang, tieuDe, lienKetCho, NGUONG_INDEX, giuSoCu } from "@/lib/pseo";
import { docSoXinIndex, trangThaiIndex, type TrangThaiIndex } from "@/lib/xinIndex";
import { baoIndexNow } from "@/lib/indexNow";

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
    if (!g.title && k.title && !giuSoCu(k.trang)) g.title = k.title.replace(/\s+/g, " ").trim();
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
    if (r.status === 200) return { ok: true, tt: "co", nhan: "Trang có trên web" };
    if (ve && r.status >= 300 && r.status < 400) {
      const cha = new URL(ve, goc).pathname;
      return { ok: true, tt: "cha", cha, nhan: `Đúng cấu trúc, chưa có tin khớp → khách tạm sang ${cha}; có tin là trang tự hiện` };
    }
    if (r.status >= 500) return { ok: true, tt: "?", nhan: "Chưa kiểm được URL (máy chủ bận)" };
    return { ok: false, tt: "sai", nhan: "URL sai cấu trúc web (404) — chọn lại Mục đích / Loại hình / Tỉnh / Nơi / Đặc điểm" };
  } catch { return { ok: true, tt: "?", nhan: "Chưa kiểm được URL" }; }
}

export async function GET(req: Request) {
  const { admin, err } = await chiAdmin();
  if (err) return err;
  const kiem = new URL(req.url).searchParams.get("kiem");
  if (kiem) return NextResponse.json(await kiemDuong(new URL(req.url).origin, kiem.trim().replace(/^https?:\/\/(www\.)?coastalland\.vn/i, "").replace(/\/+$/, "") || "/"));
  const [web, nhap] = await Promise.all([docBan(admin, KHOA), docBan(admin, KHOA_NHAP)]);
  const dang = nhap ?? web;
  const { keHoach, ...gon } = web ?? {};
  void keHoach;
  return NextResponse.json({ ok: true, hienTai: web ? gon : null, nhap: nhap ? { capNhat: nhap.capNhat, tenTep: nhap.tenTep, ...soSanh(web, nhap) } : null,
    theoDoi: await theoDoi(admin, dang?.trang ?? {}, dang?.keHoach ?? []) });
}

export async function POST(req: Request) {
  const { admin, err } = await chiAdmin();
  if (err) return err;
  const q = new URL(req.url).searchParams;
  // DUYỆT: chép bản nháp lên web, làm mới nội dung một lần
  if (q.get("duyet")) {
    const nhap = await docBan(admin, KHOA_NHAP);
    if (!nhap) return loi("Không có bản nháp");
    const web = await docBan(admin, KHOA);
    // NGÀY SỬA THEO TRANG (anh 05/12/2026: "cập nhật, bổ sung thường xuyên → sitemap phải nhật để Google cập nhật nhanh"): trang đổi Title /
    // hoặc trang mới / bỏ (đổi URL) → ngày = lúc Duyệt; trang không đổi giữ ngày cũ. Sitemap khai ngày này (lastmod) + báo IndexNow.
    const nay = new Date().toISOString(), cu = web?.tuKhoaTrang ?? {}, doi: string[] = [];
    const tuKhoaTrang: Record<string, { loi?: string; ds: string[]; title?: string; ngay?: string }> = dungTuKhoaTrang(nhap.keHoach ?? []);
    for (const [t, x] of Object.entries(tuKhoaTrang)) {
      const y = cu[t];
      // chỉ trang MỚI (URL mới) hoặc đổi TITLE mới tính là đổi (anh 05/12/2026: "thay đổi URL, Trang, Title thì mới index lại; bổ sung từ khoá thì không")
      const giong = !!y && (y.title ?? "") === (x.title ?? "");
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
    await baoIndexNow(doi); // Bing và các máy tham gia IndexNow; Google đọc lastmod sitemap
    return NextResponse.json({ ok: true, duyet: true, doi: doi.length });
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
  const data: BanTK = { trang: kq.trang, doi: kq.doi, giu: kq.giu, soDong: kq.soDong, keHoach: kq.keHoach, tenTep: tep.name, capNhat: new Date().toISOString(),
    thuongHieu: th.thuongHieu ?? web?.thuongHieu ?? null };
  const { error } = await admin.from("site_content").upsert({ key: KHOA_NHAP, data });
  if (error) return loi(`Không lưu được: ${error.message}`, 500);
  return NextResponse.json({ ok: true, ...kq, nhap: true });
}

// PATCH — sửa BẢN NHÁP ngay trên Admin (anh 04/12/2026: "để tôi chỉnh sửa thêm bớt: từ khoá, trang, title, url"). Chưa có nháp → tạo từ bản web.
//   { trang, them, nhom }      thêm câu vào nhóm Seed hoặc Longtail (nhiều câu: xuống dòng hoặc ;)
//   { trang, bo }              bớt một câu
//   { trang, sua: { title?, url?, loaiHinh?, khuVuc?, muc? } }   sửa dòng (url mới: đổi đường dẫn mọi dòng của trang)
//   { themDong: { khuVuc, muc, loaiHinh, title, url, seed, longtail } }   thêm trang mới
//   { trang, xoa: true }       xoá trang khỏi kế hoạch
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
  const b = (await req.json().catch(() => ({}))) as { trang?: string; them?: string; nhom?: "seed" | "longtail"; bo?: string; sua?: Sua; xoa?: boolean;
    themDong?: { khuVuc?: string; muc?: string; loaiHinh?: string; title?: string; url?: string; seed?: string; longtail?: string; sau?: string } };
  const data = (await docBan(admin, KHOA_NHAP)) ?? (await docBan(admin, KHOA));
  if (!data) return loi("Chưa nạp tệp từ khoá");
  const kh = (data.keHoach ??= []);
  const chuanUrl = (u: string) => (u.trim().replace(/^https?:\/\/(www\.)?coastalland\.vn/i, "").replace(/\/+$/, "") || "/");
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
    if (!url.startsWith("/") || url === "/") return loi("URL phải bắt đầu bằng /");
    if (kh.some((k) => k.trang === url && k.tang === "Trang")) return loi("URL này đã có trong kế hoạch");
    const kq = await kiemDuong(new URL(req.url).origin, url);
    if (!kq.ok) return loi(kq.nhan);
    const md = String(t.muc ?? "").trim() || (url.startsWith("/cho-thue") ? "Cho thuê" : "Mua bán");
    // "+ Thêm trang dưới dòng này": ngay sau dòng anh bấm; không thì chỗ đúng theo nhóm
    const sauDong = t.sau ? kh.map((k) => k.trang).lastIndexOf(chuanUrl(String(t.sau))) : -1;
    kh.splice(sauDong >= 0 ? sauDong + 1 : viTriDung(kh, url, String(t.khuVuc ?? ""), String(t.loaiHinh ?? ""), /thuê/i.test(md) ? "thue" : "ban"), 0, { khuVuc: String(t.khuVuc ?? "").trim(), loaiHinh: String(t.loaiHinh ?? "").trim(), loiGoc: md, loTrinh: "", tang: "Trang", muc: /thuê/i.test(md) ? "thue" : "ban",
      noi: String(t.khuVuc ?? "").trim(), loi: tachCau(String(t.seed ?? "")).join("\n"), longtail: tachCau(String(t.longtail ?? "").replace(/;/g, "\n")).join("\n"),
      dacDiem: "", nhom: "", google: 0, soTin: 0, title: String(t.title ?? "").trim(), trang: url, xin: "", chon: true });
    return ghi({ them: true });
  }
  if (!trang.startsWith("/") || !dongCua.length) return loi("Không thấy trang trong kế hoạch");
  if (b.xoa) { data.keHoach = kh.filter((k) => !(k.trang === trang && k.tang === "Trang")); return ghi({ xoa: true }); }
  if (b.sua) {
    const s = b.sua;
    if (s.url !== undefined) {
      const moi = chuanUrl(s.url);
      if (!moi.startsWith("/") || moi === "/") return loi("URL phải bắt đầu bằng /");
      if (moi !== trang && kh.some((k) => k.trang === moi && k.tang === "Trang")) return loi("URL mới đã có ở dòng khác — một URL một trang");
      if (moi !== trang) { const kq = await kiemDuong(new URL(req.url).origin, moi); if (!kq.ok) return loi(kq.nhan); }
      for (const k of dongCua) k.trang = moi;
    }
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
    return ghi({ sua: true });
  }
  const bo = String(b.bo ?? "").trim().toLowerCase();
  if (bo) {
    const loc = (x?: string | null) => String(x ?? "").split("\n").filter((y) => y.trim().toLowerCase() !== bo).join("\n");
    for (const k of dongCua) { k.longtail = loc(k.longtail); k.loi = loc(k.loi); }
    return ghi({ bo: true });
  }
  const them = String(b.them ?? "").split(/[\r\n;\t]+/).map((x) => x.trim()).filter(Boolean);
  if (!them.length) return loi("Thiếu câu");
  const co = new Set(dongCua.flatMap((k) => [...tachCau(k.longtail), ...tachCau(k.loi)]).map((x) => x.toLowerCase()));
  // không giới hạn số câu (anh 05/12/2026); câu trùng — với câu đã có hoặc trong cùng lần dán — chỉ giữ một
  const moi = them.filter((x) => { const k = x.toLowerCase(); if (co.has(k)) return false; co.add(k); return true; });
  if (b.nhom === "seed") dongCua[0].loi = [dongCua[0].loi, ...moi].filter(Boolean).join("\n");
  else dongCua[0].longtail = [dongCua[0].longtail, ...moi].filter(Boolean).join("\n");
  return ghi({ them: moi.length, loi: dongCua[0].loi, longtail: dongCua[0].longtail });
}
