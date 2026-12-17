import { tinThuocDuAn } from "@/lib/duAnTen";
import { provincesNew } from "@/lib/provincesNew";
import { getProjects } from "@/lib/contentDb";
import { slugKhuVuc, type KhuVuc } from "@/lib/khuVuc";
import { doanTheoSlug, trangChaChuaCoTin, khop, duongDan, danhDauGiaRe, TRANG_TOP, type Muc, type DieuKien } from "@/lib/pseo";
import { getListings, getListingsHetHan } from "@/lib/listingsDb";
import type { Listing } from "@/lib/data";
import { cungDuAn, type Filters } from "@/lib/filters";
import { cayLoaiHinh } from "@/lib/categories";

// Chỉ dùng ở máy chủ (route pSEO): bảng phường/xã 34 tỉnh nặng, không đưa vào mã trình duyệt.
// Tên phường/xã THẬT của tỉnh (danh mục hành chính mới) hoặc dự án THẬT (hồ sơ Admin) → URL đúng cấu trúc, chỉ là chưa có tin.
async function kiemNoiHayDuAn() {
  const duAn = await getProjects().catch(() => []);
  return (tinh: KhuVuc, slug: string) =>
    (provincesNew.find((p) => p.name === tinh.name)?.wards ?? []).some((w) => slugKhuVuc(w) === slug)
    || duAn.some((d) => d.slug === slug); // slug dự án là duy nhất; địa chỉ hồ sơ có thể còn ghi tỉnh cũ
}

/** Tên phường / xã THẬT của tỉnh theo danh mục hành chính mới — trang phường chưa có tin vẫn mở (anh 10/12/2026: "phải mở, dù là không tin") */
export const phuongTheoDanhMuc = (tinh: KhuVuc, slug: string): string | undefined =>
  (provincesNew.find((p) => p.name === tinh.name)?.wards ?? []).find((w) => slugKhuVuc(w) === slug);

/** Dự án THẬT theo hồ sơ Admin (slug duy nhất) — trang dự án chưa có tin vẫn mở */
export async function duAnTheoHoSo(): Promise<(slug: string) => { slug: string; ten: string } | undefined> {
  const duAn = await getProjects().catch(() => []);
  return (slug) => { const d = duAn.find((x) => x.slug === slug); return d ? { slug: d.slug, ten: d.name } : undefined; };
}

/** Trang cha để chuyển tạm khi URL đúng cấu trúc mà chưa có tin; null = URL sai (404). */
export async function trangChaKhiChuaCoTin(muc: Muc, loai: string, rest: string[]): Promise<string | null> {
  return trangChaChuaCoTin(muc, loai, rest, await kiemNoiHayDuAn());
}

/** Trang đúng trục (giá rẻ, đặc điểm, mức giá…) nhưng 0 tin khớp (cả tin hết hạn) → trang cha (bỏ đoạn cuối URL); trang top không chuyển.
 *  Anh 04/12/2026: "chưa có tin thì gom vào trang cha" — trang rỗng không để khách / Google thấy. */
export async function trangChaNeuRong(dk: DieuKien): Promise<string | null> {
  const duong = duongDan(dk);
  if (TRANG_TOP.has(duong)) return null;
  const [con, het] = await Promise.all([getListings().catch(() => []), getListingsHetHan().catch(() => [])]);
  if (!con.length && !het.length) return null; // mất kết nối CSDL: không chuyển nhầm
  if (dk.giaRe) danhDauGiaRe([...con, ...het]); // giá rẻ = dưới trung bình — phải tính mốc trước khi đếm (cùng mốc trang TrangPseo)
  if ([...con, ...het].some((l) => khop(l, dk))) return null;
  const p = duong.split("/").filter(Boolean);
  if (p.length <= 2) return null;
  if (p.length === 3 && dk.cat) {
    // Loại hình chưa có tin → về trang LOẠI HÌNH CHA cùng tỉnh (anh 04/12/2026: "về trang cha là đúng loại hình cha"; cây cayLoaiHinh,
    // vd Condotel → BĐS nghỉ dưỡng, Shophouse → Nhà); loại cha cũng chưa có tin thì trang đó tự về trang tỉnh.
    const cha = cayLoaiHinh(dk.muc).find((n) => n.con.some((c) => c.slug === dk.cat!.slug))?.cha;
    return cha && cha.slug !== dk.cat.slug ? `/${p[0]}/${cha.slug}/${p[2]}` : `/${p[0]}/${p[2]}`;
  }
  return `/${p.slice(0, -1).join("/")}`;
}

/** PHƯỜNG / XÃ CỦA DỰ ÁN (anh 17/12/2026: "mỗi dự án đều thuộc một địa điểm nhất định") — trong đúng tỉnh của trang (Vicoland Huế ≠ Vicoland Đà Nẵng):
 *  ① địa chỉ hồ sơ Admin → ② nơi của đa số tin thuộc dự án (theo trường Dự án, rồi theo tên trong tiêu đề; bán hay thuê, còn hay hết hạn) */
export async function noiCuaDuAn(dk: DieuKien, tin: Listing[]): Promise<Partial<Filters>> {
  if (!dk.duAn) return {};
  const { slug, ten } = dk.duAn, tinh = dk.tinh.name;
  const phuong = (diaChi = "") => (diaChi.endsWith(tinh) ? diaChi.split(",").map((x) => x.trim()).find((x) => /^(Phường|Xã|Đặc khu) /i.test(x)) : undefined);
  const dem = (ds: Listing[]) => {
    const so = new Map<string, number>();
    for (const l of ds) { const p = phuong(l.location); if (p) so.set(p, (so.get(p) ?? 0) + 1); }
    return [...so].sort((a, b) => b[1] - a[1])[0]?.[0];
  };
  const hoSo = (await getProjects().catch(() => [])).filter((p) => p.slug === slug || cungDuAn(p.name, ten));
  const ward = hoSo.map((p) => phuong(p.diaChiMoi)).find(Boolean)
    ?? dem(tin.filter((l) => tinThuocDuAn(l, dk.duAn!)))
    ?? dem(tin.filter((l) => doanTheoSlug(l.title, slug)));
  return ward ? { noiDuAn: { duAn: ten, province: tinh, ward } } : {};
}
