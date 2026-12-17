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
import { findCategory, saleCategories, nhomPseo, NGUONG_INDEX_DANH_MUC, soTinDanhMuc } from "@/lib/categories";
// Trang NHÓM (Nhà, BĐS nghỉ dưỡng…) có trang gốc riêng — chuẩn thống nhất 17/10/2026, gộp loại hình cho dễ chọn
const DANH_MUC = [...saleCategories, ...nhomPseo("ban")];
import { demTinTheoKhuVuc, khuVucTrongDiem, moTaKhuVuc, slugKhuVuc, tieuDeKhuVuc, timKhuVuc } from "@/lib/khuVuc";
import { normalizeVi } from "@/lib/filters";
import LienKetPseo from "@/components/LienKetPseo";
import TuKhoaPhoBien from "@/components/TuKhoaPhoBien";
import { TRANG_DONG_BANG, giuSoCu, lienKetChoDu, lienKetLoaiHinh, moTaSoLieu, moTaTinh, cauTuKhoa, tuKhoaTrang, loiNhom } from "@/lib/pseo";
import { thangHienTai, tieuDeGoogle } from "@/lib/thang";
import { trangGiaNhaDat } from "@/lib/giaNhaDat";

// ============================================================================
// /mua-ban/<slug> phục vụ HAI loại trang, phân biệt bằng chính slug:
//   · slug là LOẠI HÌNH (can-ho-chung-cu, nha-rieng…) → trang danh mục loại hình
//   · slug là KHU VỰC   (da-nang, hue, quang-ngai…)   → nhà đất bán theo tỉnh
// Gộp vào một route để đường dẫn ngắn, sạch: /mua-ban/da-nang (chứ không phải
// /mua-ban/khu-vuc/da-nang) — đúng cách Batdongsan/Homedy làm; ngắn thì khách
// nhớ được và Google cũng chuộng hơn.
//
// Đây là nhóm từ khoá ĐÔNG NHẤT của ngành ("nhà đất Đà Nẵng", "bán nhà Huế"),
// trước đây web hoàn toàn không có cửa vào từ nhóm này.
// ============================================================================

// Mô tả quá ngắn (< 100 ký tự) → nối cụm câu chuẩn của cổng thông tin (SEO, 08/10/2026).
const moTaDu = (d: string) => (d.length < 100 ? `${d.replace(/[.\s]+$/, "")} — tin hình thật, liên hệ trực tiếp người bán, lọc theo khu vực và mức giá.` : d);

export function generateStaticParams() {
  return [
    ...DANH_MUC.map((c) => ({ loai: c.slug })),
    // Chỉ dựng sẵn khu vực TRỌNG ĐIỂM; tỉnh khác vẫn vào được (dựng khi có khách).
    ...khuVucTrongDiem.map((t) => ({ loai: slugKhuVuc(t) })),
  ];
}

// Title = H1: Title Admin khi anh ghi cho URL; chưa ghi thì chữ mặc định (17/12/2026)
const tieuDeLoai = (c: { slug: string; title: string }) => titleTep(`/mua-ban/${c.slug}`) ?? `${c.title} ${thangHienTai()}`;
const tinhCua = (location: string) => location.split(",").pop()?.trim() ?? "";

export async function generateMetadata({ params }: { params: Promise<{ loai: string }> }): Promise<Metadata> {
  const { loai } = await params;

  const c = findCategory(DANH_MUC, loai);
  if (c) {
    // Cổng index (20/10/2026): danh mục chưa đủ 3 tin còn hạn → xem được nhưng KHÔNG cho Google lập chỉ mục (sitemap cũng bỏ).
    const tatCa = await getListings().catch(() => []);
    // Cổng đếm CẢ tin hết hạn — một luật với trang pSEO <loại>/<tỉnh> (getTinXetTrang, anh chốt 29/10 + 09/11/2026)
    const dmTin = soTinDanhMuc(await getTinXetTrang().catch(() => tatCa), c, "ban");
    const title = tieuDeLoai(c);
    // Mô tả có số liệu thật của các tin trong danh mục — câu chủ dự án duyệt 24/10/2026 (lib/pseo moTaSoLieu)
    const tinDm = tatCa.filter((l) => !l.banSao && ((l.purpose ?? "ban") === "thue" ? "thue" : "ban") === "ban" && c.types.includes(l.type));
    const description = moTaSoLieu(c.title, tinDm, "ban", !giuSoCu(`/mua-ban/${loai}`)) ?? moTaDu(c.desc);
    return {
      title: tieuDeGoogle(title),
      description,
      alternates: { canonical: `/mua-ban/${c.slug}` },
      openGraph: { title, description, url: `/mua-ban/${c.slug}`, type: "website" },
      ...(dmTin < NGUONG_INDEX_DANH_MUC && !tuKhoaCuaTrang(`/mua-ban/${c.slug}`) ? { robots: { index: false, follow: true } } : {}), // trang anh có trong bảng Admin luôn mở (11/12/2026)
    };
  }

  const kv = timKhuVuc(loai);
  if (!kv) return { title: "Không tìm thấy danh mục", robots: { index: false, follow: true } };

  // CHỐNG TRANG MỎNG: khu vực chưa có tin nào thì vẫn xem được nhưng KHÔNG cho
  // Google lập chỉ mục. Mở hàng loạt trang rỗng là cách nhanh nhất để cả tên
  // miền bị đánh giá thấp. Có tin là tự được index, không phải sửa code.
  const listings = await getListings().catch(() => []);
  const soTin = demTinTheoKhuVuc(listings.filter((l) => (l.purpose ?? "ban") === "ban"), kv.name);

  // Cổng index đếm CẢ tin hết hạn — một luật với trang pSEO (09/11/2026); soTin (còn hạn) giữ cho câu mô tả
  const soTinXet = demTinTheoKhuVuc((await getTinXetTrang().catch(() => listings)).filter((l) => (l.purpose ?? "ban") === "ban"), kv.name);
  const title = tieuDeKhuVuc("ban", kv.name);
  const tinTinh = listings.filter((l) => (l.purpose ?? "ban") === "ban" && normalizeVi(tinhCua(l.location)) === normalizeVi(kv.name));
  const description = cauTuKhoa(`/mua-ban/${kv.slug}`) ?? moTaTinh(title, tinTinh, "ban", kv.name, !giuSoCu(`/mua-ban/${loai}`)) ?? moTaKhuVuc("ban", kv.name, soTin); // câu duyệt 24/10/2026
  return {
    title,
    description,
    alternates: { canonical: `/mua-ban/${kv.slug}` },
    openGraph: { title, description, url: `/mua-ban/${kv.slug}`, type: "website" },
    ...(soTinXet < NGUONG_INDEX_DANH_MUC && !tuKhoaCuaTrang(`/mua-ban/${kv.slug}`) ? { robots: { index: false, follow: true } } : {}), // trang anh có trong bảng Admin luôn mở (11/12/2026) · cổng NGUONG_INDEX_DANH_MUC tin (2 tin từ 18/11/2026), đếm cả tin hết hạn (09/11/2026)
  };
}

export default async function DanhMucMuaBanPage({ params }: { params: Promise<{ loai: string }> }) {
  const { loai } = await params;
  const c = findCategory(DANH_MUC, loai);
  const kv = c ? null : timKhuVuc(loai);
  if (!c && !kv) notFound();

  const [listings, articles] = await Promise.all([getListings(), getArticles()]);
  const tinBan = listings.filter((l) => (l.purpose ?? "ban") === "ban");

  // Số tin từng tỉnh — cho khối liên kết khu vực cuối trang
  const demTheoTinh = (() => {
    const m = new Map<string, number>();
    for (const l of tinBan) {
      const t = tinhCua(l.location);
      if (t) m.set(t, (m.get(t) ?? 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  })();

  // ── TRANG KHU VỰC ─────────────────────────────────────────────────────────
  if (kv) {
    const ketQuaDau = await ketQuaTrangDau("ban", { initialProvince: kv.name });
    const tinTrongTinh = tinBan.filter((l) => normalizeVi(tinhCua(l.location)) === normalizeVi(kv.name));
    const hetHan = await getListingsHetHan().catch(() => []);
    // MỘT THỰC THỂ (08/11/2026): trang Giá nhà đất của tỉnh có trong sitemap nhưng không trang nào dẫn tới (vd /gia-nha-dat/lam-dong)
    // → trang tỉnh (cha trong breadcrumb của trang giá) dẫn tới, cùng cổng với sitemap. Chỉ thêm một nhóm vào khối liên kết đang có.
    const nhomLienKet = lienKetChoDu({ muc: "ban", tinh: kv }, listings, hetHan);
    if (trangGiaNhaDat(kv, [...listings, ...hetHan]).index) {
      nhomLienKet.push({ tieuDe: "Giá nhà đất", links: [{ href: `/gia-nha-dat/${kv.slug}`, nhan: `Giá nhà đất ${kv.name} ${thangHienTai()}` }] });
    }
    return (
      <>
        <ListingListJsonLd items={tinTrongTinh} heading={tieuDeKhuVuc("ban", kv.name)} path={`/mua-ban/${kv.slug}`} />
        <Header />
        <main className="flex-1 bg-white">
          <Breadcrumb
            items={[
              { name: "Nhà đất bán", href: "/mua-ban" },
              { name: kv.name, href: `/mua-ban/${kv.slug}` },
            ]}
          />
          <ListingBrowser
            purpose="ban"
            heading={tieuDeKhuVuc("ban", kv.name)}
            cauTim={cauTuKhoa(`/mua-ban/${kv.slug}`)}
            nguon="ban" ketQuaDau={ketQuaDau}
            articles={goiNheBaiViet(articles)}
            initialProvince={kv.name}
          />
          {/* Bảng giá theo loại hình của cả tỉnh: ĐÃ GỠ (03/10/2026) — gộp tin nhiều phường ra một
              giá cho cả thành phố là sai luật "giá khu vực = số liệu đúng khu vực". Có số liệu chuẩn
              (docs/YEU-CAU-COWORK-LICH-SU-GIA.md) mới làm lại. */}
          <TuKhoaPhoBien loi={loiNhom(`/mua-ban/${kv.slug}`) ?? kv.name} ds={tuKhoaTrang(`/mua-ban/${kv.slug}`, [...listings, ...hetHan])} />
          <LienKetPseo nhom={nhomLienKet} path={`/mua-ban/${kv.slug}`} />
          <KhuVucLinks base="/mua-ban" demTheoTinh={demTheoTinh} tinhDangXem={kv.name} />
        </main>
        <Footer />
      </>
    );
  }

  // ── TRANG DANH MỤC LOẠI HÌNH (giữ nguyên như cũ, thêm khối khu vực cuối) ───
  const ketQuaDau = await ketQuaTrangDau("ban", { initialTypes: c!.types });
  return (
    <>
      {/* ItemList cho Google (28/10/2026, kế hoạch từ khoá — On-page nhóm A): đúng các tin trang đang hiện, cùng thứ tự. Không hiện gì
          trên màn hình. Trang đã lên Google (TRANG_DONG_BANG) giữ nguyên bản cũ. */}
      {!TRANG_DONG_BANG.has(`/mua-ban/${c!.slug}`) && (
        <ListingListJsonLd items={ketQuaDau.trang} heading={tieuDeLoai(c!)} path={`/mua-ban/${c!.slug}`} />
      )}
      <Header />
      <main className="flex-1 bg-white">
        <Breadcrumb
          items={[
            { name: "Nhà đất bán", href: "/mua-ban" },
            { name: c!.label, href: `/mua-ban/${c!.slug}` },
          ]}
        />
        <ListingBrowser
          purpose="ban"
          heading={tieuDeLoai(c!)}
          nguon="ban" ketQuaDau={ketQuaDau}
          articles={goiNheBaiViet(articles)}
          initialTypes={c!.types}
        />
        <LienKetPseo nhom={lienKetLoaiHinh("ban", c!, listings)} path={`/mua-ban/${c!.slug}`} />
        <KhuVucLinks base="/mua-ban" demTheoTinh={demTheoTinh} trangLoai={TRANG_DONG_BANG.has(`/mua-ban/${c!.slug}`) ? undefined : lienKetLoaiHinh("ban", c!, listings)[0]?.links} tieuDe={`${c!.h1} theo khu vực`} />
      </main>
      <Footer />
    </>
  );
}
