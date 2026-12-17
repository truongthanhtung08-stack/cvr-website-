import type { Metadata } from "next";
import TrangDiemTin, { soVungDiemTin, trangDiemTin } from "@/components/TrangDiemTin";
import { getPackage } from "@/lib/packages";
import { VUNG_BAO_CAO } from "@/lib/baoCaoThiTruong";

// Mỗi khu vực một trang — cùng mục con menu "Điểm tin thị trường" (anh 14/11/2026) + trang anh tạo ở Admin → Từ khoá lõi (17/12/2026).
// Title = H1 = Title Admin; URL không phải khu vực, không có trong Admin → 404 (trangDiemTin).
export function generateStaticParams() {
  return VUNG_BAO_CAO.map((v) => ({ vung: v.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ vung: string }> }): Promise<Metadata> {
  const t = await trangDiemTin((await params).vung);
  if (!t) return {};
  // trang có trong bảng Admin luôn mở cho Google; còn lại phải đủ số
  const mo = t.admin || (await soVungDiemTin()).some((x) => x.vung.id === t.vung?.id && x.du);
  return {
    title: t.tieuDe ?? `Điểm tin thị trường ${t.vung?.ten ?? t.ten}`, description: getPackage("bao-cao-thi-truong-bds")!.description, alternates: { canonical: t.duong },
    ...(mo ? {} : { robots: { index: false, follow: true } }),
  };
}

export default async function Page({ params }: { params: Promise<{ vung: string }> }) {
  return <TrangDiemTin vung={(await params).vung} />;
}
