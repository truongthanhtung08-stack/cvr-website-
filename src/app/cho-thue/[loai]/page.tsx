import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ListingBrowser from "@/components/ListingBrowser";
import { goiNheBaiViet } from "@/lib/goiNhe";
import { ketQuaTrangDau } from "@/lib/ketQuaDau";
import Breadcrumb from "@/components/Breadcrumb";
import KhuVucLinks from "@/components/KhuVucLinks";
import { ListingListJsonLd } from "@/components/ListJsonLd";
import { getListings, getListingsHetHan, getTinXetTrang } from "@/lib/listingsDb";
import { titleTep, tuKhoaCuaTrang } from "@/lib/tuKhoaLoiStore";
import { getArticles } from "@/lib/contentDb";
import { findCategory, rentCategories, nhomPseo, NGUONG_INDEX_DANH_MUC, soTinDanhMuc } from "@/lib/categories";
// Trang NHÓM (Nhà, Văn phòng mặt bằng…) có trang gốc riêng — chuẩn thống nhất 17/10/2026, gộp loại hình cho dễ chọn
const DANH_MUC = [...rentCategories, ...nhomPseo("thue")];
import { demTinTheoKhuVuc, khuVucTrongDiem, moTaKhuVuc, slugKhuVuc, tieuDeKhuVuc, timKhuVuc } from "@/lib/khuVuc";
import { normalizeVi } from "@/lib/filters";
import LienKetPseo from "@/components/LienKetPseo";
import TuKhoaPhoBien from "@/components/TuKhoaPhoBien";
import { TRANG_DONG_BANG, giuSoCu, lienKetChoDu, lienKetLoaiHinh, moTaSoLieu, moTaTinh, cauTuKhoa, tuKhoaTrang, loiNhom } from "@/lib/pseo";
import { thangHienTai, tieuDeGoogle } from "@/lib/thang";

// ============================================================================
// /cho-thue/<slug> phục vụ HAI loại trang, phân biệt bằng chính slug:
//   · slug là LOẠI HÌNH (can-ho-chung-cu, nha-rieng…) → trang danh mục loại hình
//   · slug là KHU VỰC   (da-nang, hue, quang-ngai…)   → nhà đất cho thuê theo tỉnh
// Gộp vào một route để đường dẫn ngắn, sạch: /cho-thue/da-nang (chứ không phải
// /cho-thue/khu-vuc/da-nang) — đúng cách Batdongsan/Homedy làm; ngắn thì khách
// nhớ được và Google cũng chuộng hơn.
//
// Đây là nhóm từ khoá ĐÔNG NHẤT của ngành ("cho thuê nhà Đà Nẵng", "thuê căn hộ Huế"),
// trước đây web hoàn toàn không có cửa vào từ nhóm này.
// ============================================================================

// Mô tả quá ngắn (< 100 ký tự) → nối cụm câu chuẩn của cổng thông tin (SEO, 08/10/2026).
const moTaDu = (d: string) => (d.length < 100 ? `${d.replace(/[.\s]+$/, "")} — tin hình thật, liên hệ trực tiếp người cho thuê, lọc theo khu vực và mức giá.` : d);

export function generateStaticParams() {
  return [
    ...DANH_MUC.map((c) => ({ loai: c.slug })),
    // Chỉ dựng sẵn khu vực TRỌNG ĐIỂM; tỉnh khác vẫn vào được (dựng khi có khách).
    ...khuVucTrongDiem.map((t) => ({ loai: slugKhuVuc(t) })),
  ];
}

// Title = H1: Title Admin khi anh ghi cho URL; chưa ghi thì chữ mặc định (17/12/2026)
const tieuDeLoai = (c: { slug: string; title: string }) => titleTep(`/cho-thue/${c.slug}`) ?? `${c.title} ${thangHienTai()}`;
const tinhCua = (location: string) => location.split(",").pop()?.trim() ?? "";

export async function generateMetadata({ params }: { params: Promise<{ loai: string }> }): Promise<Metadata> {
  const { loai } = await params;

  const c = findCategory(DANH_MUC, loai);
  if (c) {
    // Cổng index (20/10/2026): danh mục chưa đủ 3 tin còn hạn → xem được nhưng KHÔNG cho Google lập chỉ mục (sitemap cũng bỏ).
    const tatCa = await getListings().catch(() => []);
    // Cổng đếm CẢ tin hết hạn — một luật với trang pSEO <loại>/<tỉnh> (getTinXetTrang, anh chốt 29/10 + 09/11/2026)
    const dmTin = soTinDanhMuc(await getTinXetTrang().catch(() => tatCa), c, "thue");
    const title = tieuDeLoai(c);
    // Mô tả có số liệu thật của các tin trong danh mục — câu chủ dự án duyệt 24/10/2026 (lib/pseo moTaSoLieu)
    const tinDm = tatCa.filter((l) => !l.banSao && ((l.purpose ?? "ban") === "thue" ? "thue" : "ban") === "thue" && c.types.includes(l.type));
    const description = moTaSoLieu(c.title, tinDm, "thue", !giuSoCu(`/cho-thue/${loai}`)) ?? moTaDu(c.desc);
    return {
      title: tieuDeGoogle(title),
      description,
      alternates: { canonical: `/cho-thue/${c.slug}` },
      openGraph: { title, description, url: `/cho-thue/${c.slug}`, type: "website" },
      ...(dmTin < NGUONG_INDEX_DANH_MUC && !tuKhoaCuaTrang(`/cho-thue/${c.slug}`) ? { robots: { index: false, follow: true } } : {}), // trang anh có trong bảng Admin luôn mở (11/12/2026)
    };
  }

  const kv = timKhuVuc(loai);
  if (!kv) return { title: "Không tìm thấy danh mục", robots: { index: false, follow: true } };

  // CHỐNG TRANG MỎNG: khu vực chưa có tin nào thì vẫn xem được nhưng KHÔNG cho
  // Google lập chỉ mục. Mở hàng loạt trang rỗng là cách nhanh nhất để cả tên
  // miền bị đánh giá thấp. Có tin là tự được index, không phải sửa code.
  const listings = await getListings().catch(() => []);
  const soTin = demTinTheoKhuVuc(listings.filter((l) => (l.purpose ?? "ban") === "thue"), kv.name);

  // Cổng index đếm CẢ tin hết hạn — một luật với trang pSEO (09/11/2026); soTin (còn hạn) giữ cho câu mô tả
  const soTinXet = demTinTheoKhuVuc((await getTinXetTrang().catch(() => listings)).filter((l) => (l.purpose ?? "ban") === "thue"), kv.name);
  const title = tieuDeKhuVuc("thue", kv.name);
  const tinTinh = listings.filter((l) => (l.purpose ?? "ban") === "thue" && normalizeVi(tinhCua(l.location)) === normalizeVi(kv.name));
  const description = cauTuKhoa(`/cho-thue/${kv.slug}`) ?? moTaTinh(title, tinTinh, "thue", kv.name, !giuSoCu(`/cho-thue/${loai}`)) ?? moTaKhuVuc("thue", kv.name, soTin); // câu duyệt 24/10/2026
  return {
    title,
    description,
    alternates: { canonical: `/cho-thue/${kv.slug}` },
    openGraph: { title, description, url: `/cho-thue/${kv.slug}`, type: "website" },
    ...(soTinXet < NGUONG_INDEX_DANH_MUC && !tuKhoaCuaTrang(`/cho-thue/${kv.slug}`) ? { robots: { index: false, follow: true } } : {}), // trang anh có trong bảng Admin luôn mở (11/12/2026) · cổng NGUONG_INDEX_DANH_MUC tin (2 tin từ 18/11/2026), đếm cả tin hết hạn (09/11/2026)
  };
}

export default async function DanhMucChoThuePage({ params }: { params: Promise<{ loai: string }> }) {
  const { loai } = await params;
  const c = findCategory(DANH_MUC, loai);
  const kv = c ? null : timKhuVuc(loai);
  if (!c && !kv) notFound();

  const [listings, articles] = await Promise.all([getListings(), getArticles()]);
  const tinThue = listings.filter((l) => (l.purpose ?? "ban") === "thue");

  // Số tin từng tỉnh — cho khối liên kết khu vực cuối trang
  const demTheoTinh = (() => {
    const m = new Map<string, number>();
    for (const l of tinThue) {
      const t = tinhCua(l.location);
      if (t) m.set(t, (m.get(t) ?? 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  })();

  // ── TRANG KHU VỰC ─────────────────────────────────────────────────────────
  if (kv) {
    const ketQuaDau = await ketQuaTrangDau("thue", { initialProvince: kv.name });
    const tinTrongTinh = tinThue.filter((l) => normalizeVi(tinhCua(l.location)) === normalizeVi(kv.name));
    return (
      <>
        <ListingListJsonLd items={tinTrongTinh} heading={tieuDeKhuVuc("thue", kv.name)} path={`/cho-thue/${kv.slug}`} />
        <Header />
        <main className="flex-1 bg-white">
          <Breadcrumb
            items={[
              { name: "Nhà đất cho thuê", href: "/cho-thue" },
              { name: kv.name, href: `/cho-thue/${kv.slug}` },
            ]}
          />
          <ListingBrowser
            purpose="thue"
            heading={tieuDeKhuVuc("thue", kv.name)}
            cauTim={cauTuKhoa(`/cho-thue/${kv.slug}`)}
            nguon="thue" ketQuaDau={ketQuaDau}
            articles={goiNheBaiViet(articles)}
            initialProvince={kv.name}
          />
          {/* Bảng giá theo loại hình của cả tỉnh: ĐÃ GỠ (03/10/2026) — gộp tin nhiều phường ra một
              giá cho cả thành phố là sai luật "giá khu vực = số liệu đúng khu vực". Có số liệu chuẩn
              (docs/YEU-CAU-COWORK-LICH-SU-GIA.md) mới làm lại. */}
          <TuKhoaPhoBien loi={loiNhom(`/cho-thue/${kv.slug}`) ?? kv.name} ds={tuKhoaTrang(`/cho-thue/${kv.slug}`, [...listings, ...(await getListingsHetHan().catch(() => []))])} />
          <LienKetPseo nhom={lienKetChoDu({ muc: "thue", tinh: kv }, listings, await getListingsHetHan().catch(() => []))} path={`/cho-thue/${kv.slug}`} />
          <KhuVucLinks base="/cho-thue" demTheoTinh={demTheoTinh} tinhDangXem={kv.name} />
        </main>
        <Footer />
      </>
    );
  }

  // ── TRANG DANH MỤC LOẠI HÌNH (giữ nguyên như cũ, thêm khối khu vực cuối) ───
  const ketQuaDau = await ketQuaTrangDau("thue", { initialTypes: c!.types });
  return (
    <>
      {/* ItemList cho Google (28/10/2026, kế hoạch từ khoá — On-page nhóm A): đúng các tin trang đang hiện, cùng thứ tự. Không hiện gì
          trên màn hình. Trang đã lên Google (TRANG_DONG_BANG) giữ nguyên bản cũ. */}
      {!TRANG_DONG_BANG.has(`/cho-thue/${c!.slug}`) && (
        <ListingListJsonLd items={ketQuaDau.trang} heading={tieuDeLoai(c!)} path={`/cho-thue/${c!.slug}`} />
      )}
      <Header />
      <main className="flex-1 bg-white">
        <Breadcrumb
          items={[
            { name: "Nhà đất cho thuê", href: "/cho-thue" },
            { name: c!.label, href: `/cho-thue/${c!.slug}` },
          ]}
        />
        <ListingBrowser
          purpose="thue"
          heading={tieuDeLoai(c!)}
          nguon="thue" ketQuaDau={ketQuaDau}
          articles={goiNheBaiViet(articles)}
          initialTypes={c!.types}
        />
        <LienKetPseo nhom={lienKetLoaiHinh("thue", c!, listings)} path={`/cho-thue/${c!.slug}`} />
        <KhuVucLinks base="/cho-thue" demTheoTinh={demTheoTinh} trangLoai={TRANG_DONG_BANG.has(`/cho-thue/${c!.slug}`) ? undefined : lienKetLoaiHinh("thue", c!, listings)[0]?.links} tieuDe={`${c!.h1} theo khu vực`} />
      </main>
      <Footer />
    </>
  );
}
