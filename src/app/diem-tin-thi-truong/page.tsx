import type { Metadata } from "next";
import TrangDiemTin, { trangDiemTin } from "@/components/TrangDiemTin";
import { getPackage } from "@/lib/packages";

// Điểm tin thị trường — menu riêng (anh 14/11/2026). Tiêu đề, mô tả giữ đúng chữ trang cũ /tien-ich/bao-cao-thi-truong-bds.
const p = getPackage("bao-cao-thi-truong-bds")!;
// Title = Title Google ở Admin → Từ khoá lõi (17/12/2026); chưa ghi thì giữ chữ cũ.
export const generateMetadata = async (): Promise<Metadata> => ({ title: (await trangDiemTin())?.tieuDe ?? p.title, description: p.description, alternates: { canonical: "/diem-tin-thi-truong" } });

export default function Page() {
  return <TrangDiemTin />;
}
