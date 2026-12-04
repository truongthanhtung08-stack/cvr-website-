import { provincesNew } from "@/lib/provincesNew";
import { getProjects } from "@/lib/contentDb";
import { slugKhuVuc, type KhuVuc } from "@/lib/khuVuc";
import { trangChaChuaCoTin, type Muc } from "@/lib/pseo";

// Chỉ dùng ở máy chủ (route pSEO): bảng phường/xã 34 tỉnh nặng, không đưa vào mã trình duyệt.
// Tên phường/xã THẬT của tỉnh (danh mục hành chính mới) hoặc dự án THẬT (hồ sơ Admin) → URL đúng cấu trúc, chỉ là chưa có tin.
async function kiemNoiHayDuAn() {
  const duAn = await getProjects().catch(() => []);
  return (tinh: KhuVuc, slug: string) =>
    (provincesNew.find((p) => p.name === tinh.name)?.wards ?? []).some((w) => slugKhuVuc(w) === slug)
    || duAn.some((d) => d.slug === slug); // slug dự án là duy nhất; địa chỉ hồ sơ có thể còn ghi tỉnh cũ
}

/** Trang cha để chuyển tạm khi URL đúng cấu trúc mà chưa có tin; null = URL sai (404). */
export async function trangChaKhiChuaCoTin(muc: Muc, loai: string, rest: string[]): Promise<string | null> {
  return trangChaChuaCoTin(muc, loai, rest, await kiemNoiHayDuAn());
}
