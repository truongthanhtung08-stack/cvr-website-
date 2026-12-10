import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { BreadcrumbJsonLd } from "@/components/Breadcrumb";
import { getTinXetTrang } from "@/lib/listingsDb";
import { khuVucTrongDiem, slugKhuVuc } from "@/lib/khuVuc";
import { trangIndex } from "@/lib/pseo";
import { tieuDeGoogle } from "@/lib/thang";

// ============================================================================
// /so-do-trang — SƠ ĐỒ TRANG HTML GỐC (anh 10/12/2026: "lưu ý cấu trúc sitemap (html) chuẩn cho Google vào truy xuất"): một trang dẫn
// tới mục chính + mỗi tỉnh (Mua bán · Cho thuê · Tìm nhanh = sơ đồ trang của tỉnh, liệt kê mọi trang đang mở cho Google theo cấu trúc).
// Google đi theo: sơ đồ gốc → sơ đồ tỉnh → từng trang. Chỉ link trang đang mở (cùng cổng sitemap.xml), không link trang 404.
// Trang tĩnh, đọc cùng bộ tin đã lưu đệm như /tim-nhanh — không thêm tải.
// ============================================================================

const TIEU_DE = "Sơ đồ trang nhà đất 8 tỉnh thành";
const MO_TA = "Mua bán, cho thuê nhà đất Đà Nẵng, Huế, Quảng Trị, Quảng Ngãi, Gia Lai, Khánh Hòa, Đắk Lắk, Lâm Đồng — mọi trang theo tỉnh, loại hình, khu vực.";

export const metadata: Metadata = {
  title: tieuDeGoogle(TIEU_DE),
  description: MO_TA,
  alternates: { canonical: "/so-do-trang" },
  openGraph: { title: TIEU_DE, description: MO_TA, url: "/so-do-trang", type: "website" },
};

const MUC_CHINH: [string, string][] = [
  ["/mua-ban", "Mua bán nhà đất"], ["/cho-thue", "Cho thuê nhà đất"], ["/du-an", "Dự án"], ["/tin-tuc", "Tin tức"],
  ["/gioi-thieu", "Giới thiệu"], ["/bao-gia-dang-tin", "Báo giá đăng tin"], ["/lien-he", "Liên hệ"],
];

export default async function SoDoTrang() {
  const mo = trangIndex(await getTinXetTrang());
  const tinh = khuVucTrongDiem.map((ten) => {
    const slug = slugKhuVuc(ten);
    return { ten, slug, soTrang: mo.filter((p) => p.dk.tinh.slug === slug).length };
  });
  return (
    <>
      <Header />
      <main className="flex-1 bg-white">
        <BreadcrumbJsonLd items={[{ name: "Sơ đồ trang", href: "/so-do-trang" }]} />
        <div className="mx-auto max-w-7xl px-4 pb-footer pt-6 sm:px-6 sm:pt-8 lg:px-8">
          <h1 className="text-xl font-semibold tracking-tight text-cvr-ink sm:text-2xl">{TIEU_DE}</h1>
          <p className="mt-2 max-w-[980px] text-[15px] leading-relaxed text-cvr-muted">{MO_TA}</p>
          <section className="mt-8">
            <h2 className="text-lg font-semibold text-cvr-ink">Mục chính</h2>
            <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
              {MUC_CHINH.map(([href, ten]) => <li key={href}><Link href={href} className="text-[15px] text-cvr-body hover:text-cvr-ink hover:underline">{ten}</Link></li>)}
            </ul>
          </section>
          <section className="mt-8">
            <h2 className="text-lg font-semibold text-cvr-ink">Theo tỉnh thành</h2>
            <div className="mt-3 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {tinh.map((t) => (
                <div key={t.slug}>
                  <h3 className="text-[15px] font-semibold text-cvr-ink">{t.ten}</h3>
                  <ul className="mt-2 space-y-1.5">
                    <li><Link href={`/mua-ban/${t.slug}`} className="text-[15px] text-cvr-body hover:text-cvr-ink hover:underline">Mua bán nhà đất {t.ten}</Link></li>
                    <li><Link href={`/cho-thue/${t.slug}`} className="text-[15px] text-cvr-body hover:text-cvr-ink hover:underline">Cho thuê nhà đất {t.ten}</Link></li>
                    {t.soTrang > 0 && <li><Link href={`/tim-nhanh/${t.slug}`} className="text-[15px] text-cvr-body hover:text-cvr-ink hover:underline">Tìm nhanh nhà đất {t.ten} · {t.soTrang} trang</Link></li>}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
