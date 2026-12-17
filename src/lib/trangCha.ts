import { provincesNew } from "@/lib/provincesNew";
import { getProjects } from "@/lib/contentDb";
import { slugKhuVuc, type KhuVuc } from "@/lib/khuVuc";
import { trangChaChuaCoTin, khop, duongDan, danhDauGiaRe, TRANG_TOP, type Muc, type DieuKien } from "@/lib/pseo";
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

/** Phường / xã của dự án (anh 17/12/2026): theo hồ sơ Admin, chưa có hồ sơ thì theo chính tin của dự án (mục nào cũng được, còn hay hết hạn) */
export async function noiCuaDuAn(dk: DieuKien, tin: Listing[]): Promise<Partial<Filters>> {
  if (!dk.duAn) return {};
  const { slug, ten } = dk.duAn;
  const ho = (await getProjects().catch(() => [])).find((p) => p.slug === slug || cungDuAn(p.name, ten));
  const dc = ho?.diaChiMoi ?? tin.find((l) => cungDuAn(l.projectSlug || l.projectName, slug))?.location ?? "";
  const ward = dc.split(",").map((x) => x.trim()).find((x) => /^(Phường|Xã|Đặc khu) /i.test(x));
  return ward && dc.includes(dk.tinh.name) ? { noiDuAn: { duAn: ten, province: dk.tinh.name, ward } } : {};
}
