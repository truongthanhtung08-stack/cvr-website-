import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import TrangPseo, { metadataPseo } from "@/components/TrangPseo";
import { getListings, getListingsHetHan, getTinXetTrang } from "@/lib/listingsDb";
import { giaiMaDanhSach, trangGomVe, trangIndex } from "@/lib/pseo";
import { trangChaKhiChuaCoTin, phuongTheoDanhMuc, duAnTheoHoSo } from "@/lib/trangCha";

// pSEO Template 1 — /cho-thue/<loại>/<tỉnh>[/<phường | mức giá | pháp lý | phòng ngủ>] và /cho-thue/<tỉnh>/<phường>
// Luật lập chỉ mục + tiêu đề: src/lib/pseo.ts.

async function dieuKien(loai: string, duong: string[]) {
  const [con, het, duAn] = await Promise.all([getListings().catch(() => []), getListingsHetHan().catch(() => []), duAnTheoHoSo()]);
  return giaiMaDanhSach("thue", loai, duong, [...con, ...het], phuongTheoDanhMuc, duAn);
}

// Dựng sẵn trang đã qua cổng chất lượng; trang khác dựng khi có khách vào.
export async function generateStaticParams() {
  const tin = await getTinXetTrang(); // cổng đếm cả tin hết hạn (29/10/2026)
  return trangIndex(tin)
    .filter((p) => p.path.startsWith("/cho-thue/"))
    .map((p) => p.path.split("/").slice(2))
    .map(([loai, ...duong]) => ({ loai, duong }));
}

export async function generateMetadata({ params }: { params: Promise<{ loai: string; duong: string[] }> }): Promise<Metadata> {
  const { loai, duong } = await params;
  const dk = await dieuKien(loai, duong);
  if (!dk) return { title: "Không tìm thấy trang", robots: { index: false, follow: true } };
  return metadataPseo(dk);
}

export default async function Page({ params }: { params: Promise<{ loai: string; duong: string[] }> }) {
  const { loai, duong } = await params;
  const dk = await dieuKien(loai, duong);
  if (!dk) {
    // URL đúng cấu trúc (phường / dự án / đặc điểm…) mà chưa có tin → tạm về trang cha; có tin là trang tự hiện (anh 04/12/2026)
    const cha = await trangChaKhiChuaCoTin("thue", loai, duong);
    if (cha) redirect(cha);
    notFound();
  }
  const ve = trangGomVe(dk); // giảm giá mạnh / cần bán gấp → trang giá rẻ (pseo.ts GOM_VE_GIA_RE)
  if (ve) permanentRedirect(ve);
  // 0 tin vẫn MỞ trang, tin hiện theo bộ lọc (tương đối → liên quan) — không chuyển về trang cha (anh 10/12/2026: "phải mở, dù là không tin")
  return <TrangPseo dk={dk} />;
}
