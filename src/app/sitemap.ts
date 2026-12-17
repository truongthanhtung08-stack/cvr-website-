import type { MetadataRoute } from "next";
import { getProjects, getArticles } from "@/lib/contentDb";
import { getListings, getListingsHetHan, getTinXetTrang } from "@/lib/listingsDb";
import { getChuyenGia, NGUONG_INDEX_HO_SO } from "@/lib/chuyenGiaDb";
import { duAnThuocNhom, findCategory, NGUONG_INDEX_DANH_MUC, nhomPseo, projectCategories, rentCategories, saleCategories, soTinDanhMuc } from "@/lib/categories";
import { packages, trangTienIchDat, utilityTools } from "@/lib/packages";
import { khuVucList, khuVucTrongDiem, slugKhuVuc, timKhuVuc } from "@/lib/khuVuc";
import { trangGiaNhaDat } from "@/lib/giaNhaDat";
import { banGocCua, duongDan, giaiMaDanhSach, tinDatChuan, trangGomVe, trangIndex } from "@/lib/pseo";
import { duAnTheoHoSo, phuongTheoDanhMuc } from "@/lib/trangCha";
import { NGUONG_INDEX_CDT, nhomChuDauTu } from "@/lib/chuDauTu";
import { duongDanTin } from "@/lib/duongDanTin";
import { dauThang } from "@/lib/thang";
import { ngaySuaTuKhoa, tatCaTuKhoaTrang } from "@/lib/tuKhoaLoiStore";
import { soVungDiemTin } from "@/components/TrangDiemTin";

// TỰ LÀM MỚI MỖI GIỜ. Trước đây để `force-static` (di sản thời GitHub Pages):
// sitemap chỉ sinh 1 lần lúc build, nên MỌI tin/dự án/bài viết đăng sau lần
// deploy gần nhất đều KHÔNG có trong sitemap → Google không biết mà vào lấy.
// 03/10/2026: đo thật bản lưu sẵn 9 tiếng chưa làm mới (Age 32920) → tin vừa hết hạn vẫn
// nằm trong sitemap. Dựng mới mỗi lượt đọc: dữ liệu bên dưới vẫn có cache theo thẻ
// "listings" (60s, xoá ngay khi tin hết hạn/duyệt) nên không chậm, mà luôn đúng.
export const dynamic = "force-dynamic";

// sitemap.xml (Next tự sinh khi build) — giúp Google phát hiện & lập chỉ mục nhanh.
// Gồm các trang tĩnh chính + trang chi tiết động (dự án, tin tức, bất động sản).
// Lỗi tải dữ liệu → CHỈ giữ trang tĩnh, KHÔNG làm hỏng build.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const SITE = "https://coastalland.vn";
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    "", "/mua-ban", "/cho-thue", "/du-an", "/tin-tuc",
    // KHÔNG đưa /so-sanh, /tin-luu, /tim-kiem vào sitemap: nội dung sinh theo
    // từng khách hoặc theo bộ lọc → Google coi là trang mỏng/trùng lặp.
    "/gioi-thieu", "/chuyen-gia", "/bao-gia-dang-tin", "/dang-tin",
    "/chuyen-gia/da-nang", "/chuyen-gia/hue", "/chuyen-gia/dang-ky",
    "/so-do-trang", // sơ đồ trang HTML gốc → /tim-nhanh/<tỉnh> → từng trang (10/12/2026)
  ].map((p) => ({
    url: `${SITE}${p}`,
    // Không ghi lastmod cho trang tĩnh: MASTER 6.4 chỉ cho ghi ngày nội dung đổi thật. Riêng /mua-ban, /cho-thue: tiêu đề
    // mang "tháng MM/YYYY" → đổi thật mỗi đầu tháng (08/11/2026).
    ...(p === "/mua-ban" || p === "/cho-thue" ? { lastModified: dauThang(now) } : {}),
    changeFrequency: "weekly" as const,
    priority: p === "" ? 1 : 0.8,
  }));

  // TRANG THÔNG TIN & PHÁP LÝ — ít thay đổi, nhưng Google dùng để chấm độ TIN CẬY
  // của một sàn (E-E-A-T): có địa chỉ, có điều khoản, có kênh khiếu nại rõ ràng.
  // Bỏ chúng ra ngoài sitemap là mất không một điểm cộng miễn phí.
  const infoRoutes: MetadataRoute.Sitemap = [
    "/lien-he", "/huong-dan", "/faq", "/quy-dinh", "/quy-che",
    "/dieu-khoan", "/bao-mat", "/tuyen-dung", "/gop-y",
  ].map((p) => ({ url: `${SITE}${p}`, changeFrequency: "monthly" as const, priority: 0.4 }));

  // Trang DANH MỤC loại hình — nhóm từ khoá quan trọng nhất của sàn
  // ("bán căn hộ chung cư Đà Nẵng", "cho thuê văn phòng Huế"…)
  // Cổng 3 tin (20/10/2026): danh mục mua bán / cho thuê chưa đủ 3 tin còn hạn đã noindex ở trang → không khai ở đây.
  // Cổng đếm CẢ tin hết hạn — cùng luật trang /mua-ban|cho-thue/<loại|tỉnh> + pSEO (09/11/2026)
  const tinDm = await getTinXetTrang().catch(() => []);
  const duAnDm = await getProjects().catch(() => []); // nhóm dự án chưa có dự án nào: không khai (22/10/2026)
  const categoryRoutes: MetadataRoute.Sitemap = [
    // Cùng danh sách với trang /mua-ban/[loai] (loại hình + nhóm cha Nhà, BĐS nghỉ dưỡng…) — trước 09/11/2026 sót nhóm cha: trang index mà không có trong sitemap
    ...[...saleCategories, ...nhomPseo("ban")].filter((c) => soTinDanhMuc(tinDm, c, "ban") >= NGUONG_INDEX_DANH_MUC).map((c) => `/mua-ban/${c.slug}`),
    ...[...rentCategories, ...nhomPseo("thue")].filter((c) => soTinDanhMuc(tinDm, c, "thue") >= NGUONG_INDEX_DANH_MUC).map((c) => `/cho-thue/${c.slug}`),
    ...projectCategories.filter((c) => duAnThuocNhom(duAnDm, c).length > 0).map((c) => `/du-an/${c.slug}`),
  ].map((p) => ({
    url: `${SITE}${p}`,
    // Trang loại hình mua bán / cho thuê mang "tháng MM/YYYY" trong tiêu đề → lastmod đầu tháng (08/11/2026)
    ...(p.startsWith("/du-an/") ? {} : { lastModified: dauThang(now) }),
    changeFrequency: "daily" as const, priority: 0.9,
  }));

  // Trang gói dịch vụ & công cụ tiện ích
  const toolRoutes: MetadataRoute.Sitemap = [...packages, ...utilityTools].filter(trangTienIchDat).map((t) => ({
    url: `${SITE}/tien-ich/${t.slug}`,
   
    changeFrequency: "monthly" as const,
    priority: 0.5,
  }));

  const dynamic: MetadataRoute.Sitemap = [];
  // Điểm tin thị trường — menu riêng, mỗi khu vực ĐỦ SỐ một trang (14/11/2026)
  try {
    const diemTin = (await soVungDiemTin()).filter((x) => x.du);
    if (diemTin.length) dynamic.push(...["/diem-tin-thi-truong", ...diemTin.map((x) => `/diem-tin-thi-truong/${x.vung.id}`)].map((p) => ({
      url: `${SITE}${p}`, changeFrequency: "monthly" as const, priority: 0.6,
    })));
  } catch {}
  try {
    const [projects, articles, listings, chuyenGia, tinHetHan] = await Promise.all([
      getProjects(), getArticles(), getListings(), getChuyenGia(), getListingsHetHan(),
    ]);
    // KHAI CẢ ẢNH của từng trang (sitemap ảnh). Bất động sản là ngành khách xem
    // BẰNG MẮT: rất nhiều người tìm qua Google Hình ảnh rồi mới bấm vào web.
    // Không khai thì ảnh tin gần như không bao giờ được lập chỉ mục.
    const anhTuyetDoi = (u?: string) => (!u ? [] : [u.startsWith("http") ? u : `${SITE}${u}`]);

    // ── TRANG THEO KHU VỰC — CHỈ khu vực ĐANG CÓ TIN ────────────────────────
    // /mua-ban/da-nang · /cho-thue/hue · /du-an/quang-ngai …
    // Nhóm truy vấn địa phương là nhóm đông nhất của ngành. Nhưng chỉ đưa vào
    // sitemap khu vực có tin thật: rải hàng loạt trang rỗng là cách nhanh nhất
    // để Google đánh giá thấp cả tên miền (trang khu vực rỗng đã tự gắn noindex).
    const tinhCua = (loc: string) => loc.split(",").pop()?.trim() ?? "";
    const demTheo = (arr: { location: string }[]) => {
      const m = new Map<string, number>();
      for (const x of arr) {
        const t = tinhCua(x.location);
        if (t) m.set(t, (m.get(t) ?? 0) + 1);
      }
      return m;
    };
    // Đếm cả tin hết hạn — cùng cổng với trang tỉnh (09/11/2026)
    const demBan = demTheo([...listings, ...tinHetHan].filter((l) => (l.purpose ?? "ban") === "ban"));
    const demThue = demTheo([...listings, ...tinHetHan].filter((l) => (l.purpose ?? "ban") === "thue"));
    const demDuAn = demTheo(projects);

    for (const [duong, dem] of [["/mua-ban", demBan], ["/cho-thue", demThue], ["/du-an", demDuAn]] as const) {
      for (const [ten, so] of dem) {
        // Tin mua bán / cho thuê: cổng 3 tin như trang (20/10/2026); dự án giữ luật cũ (có là khai)
        if (so <= 0 || (duong !== "/du-an" && so < NGUONG_INDEX_DANH_MUC)) continue;
        const kv = khuVucList.find((k) => k.name === ten);
        if (!kv) continue;
        dynamic.push({
          url: `${SITE}${duong}/${kv.slug}`,
          // Trang tỉnh mua bán / cho thuê: tiêu đề mang tháng → lastmod đầu tháng (08/11/2026)
          ...(duong === "/du-an" ? {} : { lastModified: dauThang(now) }),
          changeFrequency: "daily",
          // Trang khu vực đông tin đáng ưu tiên ngang trang danh mục loại hình
          priority: so >= 10 ? 0.9 : 0.7,
        });
      }
    }

    // ── TRANG pSEO (src/lib/pseo.ts) — CHỈ trang qua cổng chất lượng (≥ 3 tin còn hạn,
    // không trùng trang cha). lastmod = lần đăng/đẩy tin mới nhất của chính trang đó.
    // lastmod = muộn nhất của (tin mới nhất trên trang, đầu tháng) — tiêu đề "tháng MM/YYYY" đổi đầu tháng (08/11/2026).
    for (const p of trangIndex([...listings, ...tinHetHan])) { // cổng đếm cả tin hết hạn (29/10/2026)
      dynamic.push({
        url: `${SITE}${p.path}`,
        lastModified: new Date(Math.max(p.moiNhat || 0, dauThang(now).getTime())),
        changeFrequency: "daily",
        priority: 0.8,
      });
    }

    // TRANG ANH CÓ TRONG BẢNG ADMIN (đã Duyệt) → có trong sitemap (anh 11/12/2026: "url daklak lỗi không index được" — anh tạo trang + quyết
    // index; trang đúng cấu trúc bộ lọc là mở, Google phải biết URL). Chỉ URL mở 200 đúng chính nó: giải được bộ lọc, không chuyển hướng.
    {
      const tinXet = [...listings, ...tinHetHan], duAn = await duAnTheoHoSo();
      for (const [u] of tatCaTuKhoaTrang()) {
        // Điểm tin thị trường anh tạo ở Admin (gia-lai, khanh-hoa…) — khu vực đủ số đã khai ở trên
        if (/^\/diem-tin-thi-truong(\/[^/]+)?$/.test(u) && !dynamic.some((x) => x.url === `${SITE}${u}`)) dynamic.push({ url: `${SITE}${u}`, changeFrequency: "monthly", priority: 0.6 });
        const m = /^\/(mua-ban|cho-thue)\/([^/]+)(?:\/(.+))?$/.exec(u);
        if (!m) continue;
        const muc = m[1] === "mua-ban" ? "ban" as const : "thue" as const;
        const dk = m[3] ? giaiMaDanhSach(muc, m[2], m[3].split("/"), tinXet, phuongTheoDanhMuc, duAn) : null;
        const mo = m[3] ? !!dk && duongDan(dk) === u && !trangGomVe(dk) : !!(findCategory(muc === "ban" ? saleCategories : rentCategories, m[2]) || timKhuVuc(m[2]));
        if (mo) dynamic.push({ url: `${SITE}${u}`, lastModified: dauThang(now), changeFrequency: "daily", priority: 0.7 });
      }
    }

    // TRANG GIÁ NHÀ ĐẤT THEO TỈNH (kế hoạch SEO 5b-D3, 27/10/2026) — chỉ tỉnh qua cổng (≥ 2 loại hình có số)
    for (const t of khuVucTrongDiem) {
      const kv = timKhuVuc(slugKhuVuc(t));
      if (kv && trangGiaNhaDat(kv, [...listings, ...tinHetHan]).index) dynamic.push({ url: `${SITE}/gia-nha-dat/${kv.slug}`, changeFrequency: "weekly", priority: 0.8 });
    }

    // TRANG TỔNG HỢP KHU VỰC /tim-nhanh/<tỉnh> (anh 21/11/2026: "1 trang đọc nhiều trang") — tỉnh có ≥ 1 trang pSEO đang mở
    {
      const coTrang = new Set(trangIndex([...listings, ...tinHetHan]).map((p) => p.dk.tinh.slug));
      for (const t of khuVucTrongDiem) if (coTrang.has(slugKhuVuc(t))) dynamic.push({ url: `${SITE}/tim-nhanh/${slugKhuVuc(t)}`, changeFrequency: "daily", priority: 0.8 });
    }

    // TRANG CHỦ ĐẦU TƯ — chỉ chủ đầu tư có ≥ 2 dự án đã đăng (src/lib/chuDauTu.ts)
    for (const [cdt, g] of nhomChuDauTu(projects)) {
      if (g.duAn.length >= NGUONG_INDEX_CDT) dynamic.push({ url: `${SITE}/chu-dau-tu/${cdt}`, changeFrequency: "weekly", priority: 0.6 });
    }

    for (const p of projects) {
      dynamic.push({
        url: `${SITE}/du-an/${p.slug}`, changeFrequency: "weekly", priority: 0.7,
        // Chỉ ảnh thật của dự án — chưa có ảnh thì không gửi ảnh mẫu chung cho Google (30/10/2026)
        images: (p.photos ?? []).slice(0, 5).flatMap(anhTuyetDoi),
      });
    }
    for (const a of articles) {
      dynamic.push({
        url: `${SITE}/tin-tuc/${a.slug}`, changeFrequency: "monthly", priority: 0.6,
        images: anhTuyetDoi(a.image),
      });
    }
    // Ngày sửa THẬT (đẩy tin / đăng) — khai "vừa sửa" cho mọi trang thì Google thôi tin
    // ngày này và ít quay lại đọc.
    const ngayTin = (l: { bumpedAt?: string; postedAt?: string }) => {
      const d = new Date(l.bumpedAt ?? l.postedAt ?? "");
      return Number.isNaN(d.getTime()) ? now : d;
    };
    // Chỉ tin ĐẠT CHUẨN (≥ 3 ảnh thật, mô tả ≥ 100 ký tự) — tin chưa đạt gắn noindex ở trang tin.
    const tatCaTin = [...listings, ...tinHetHan];
    for (const l of listings.filter((x) => tinDatChuan(x) && !banGocCua(x, tatCaTin))) {
      dynamic.push({
        url: `${SITE}${duongDanTin(l)}`, lastModified: ngayTin(l), changeFrequency: "weekly", priority: 0.7,
        images: anhTuyetDoi(l.image),
      });
    }
    // TIN HẾT HẠN cũng khai (chủ dự án 08/10/2026): trang vẫn mở, vẫn lập chỉ mục.
    for (const l of tinHetHan.filter((x) => tinDatChuan(x) && !banGocCua(x, tatCaTin))) {
      dynamic.push({
        url: `${SITE}${duongDanTin(l)}`, lastModified: ngayTin(l), changeFrequency: "monthly", priority: 0.5,
        images: anhTuyetDoi(l.image),
      });
    }
    // HỒ SƠ CHUYÊN GIA — mỗi môi giới thật một trang, nội dung là tin thật của họ.
    // Đây là loại trang Google rất chuộng cho truy vấn "môi giới bất động sản
    // <khu vực>", mà lại sinh ra miễn phí từ dữ liệu đã có. Không khai vào sitemap
    // thì Google gần như không tự tìm ra (trang chỉ được link từ danh bạ).
    // CHỈ khai hồ sơ ĐỦ TIN (xem NGUONG_INDEX_HO_SO trong chuyenGiaDb.ts). Hồ sơ
    // mỏng đã tự gắn noindex; khai chúng trong sitemap nữa là vừa mời Google vào
    // một trang mình bảo đừng lập chỉ mục, vừa tự báo cáo là site nhiều trang mỏng.
    for (const cg of chuyenGia) {
      if (cg.soTin < NGUONG_INDEX_HO_SO || cg.laCongTy) continue;
      dynamic.push({
        url: `${SITE}/chuyen-gia/${cg.slug}`, changeFrequency: "weekly", priority: 0.6,
        images: anhTuyetDoi(cg.anh),
      });
    }
  } catch {
    // Bỏ qua — giữ nguyên các trang tĩnh.
  }

  // Trang anh vừa sửa Title / Seed / Longtail trên Admin → Từ khoá lõi rồi Duyệt: lastmod = ngày Duyệt (nếu muộn hơn) để Google đọc lại sớm
  // (anh 05/12/2026). Trang không sửa giữ ngày như cũ.
  // MỖI URL MỘT LẦN (10/12/2026): trang tỉnh /mua-ban/<tỉnh>, /cho-thue/<tỉnh> có cả ở nhóm danh mục lẫn nhóm pSEO → trước khai 2 lần
  // (15 URL). Gộp: giữ ưu tiên cao hơn, ngày sửa mới hơn.
  const ngay = (e: MetadataRoute.Sitemap[number]) => (e.lastModified ? new Date(e.lastModified).getTime() : 0);
  const motLan = new Map<string, MetadataRoute.Sitemap[number]>();
  for (const e of [...staticRoutes, ...infoRoutes, ...categoryRoutes, ...toolRoutes, ...dynamic]) {
    const c = motLan.get(e.url);
    if (!c) { motLan.set(e.url, e); continue; }
    const giu = (c.priority ?? 0) >= (e.priority ?? 0) ? c : e, moi = ngay(e) > ngay(c) ? e : c;
    motLan.set(e.url, moi.lastModified ? { ...giu, lastModified: moi.lastModified } : giu);
  }
  return [...motLan.values()].map((e) => {
    const sua = ngaySuaTuKhoa(e.url.slice(SITE.length) || "/");
    const cu = ngay(e);
    return sua > cu ? { ...e, lastModified: new Date(sua) } : e;
  });
}
