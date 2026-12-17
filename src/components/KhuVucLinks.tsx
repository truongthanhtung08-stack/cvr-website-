import Link from "next/link";
import DanhSachThuGon from "@/components/DanhSachThuGon";
import { khuVucList, khuVucTrongDiem, slugKhuVuc } from "@/lib/khuVuc";

// ============================================================================
// KHỐI LIÊN KẾT "XEM THEO KHU VỰC" — đặt cuối trang danh sách.
// ----------------------------------------------------------------------------
// Hai công dụng, cả hai đều quan trọng:
//   1. KHÁCH: đang xem nhà đất bán, muốn xem riêng Đà Nẵng hay Huế → bấm một cái.
//   2. GOOGLE: đây là ĐƯỜNG BÒ tới các trang khu vực. Trang nào không có liên
//      kết trỏ tới thì gần như không được lập chỉ mục, dù có nằm trong sitemap.
//
// Chỉ liệt kê khu vực CÓ TIN + các khu vực trọng điểm (vùng đang phủ sóng) —
// không rải hết 34 tỉnh để tránh dẫn khách vào trang trống.
// ============================================================================
export default function KhuVucLinks({
  base,
  demTheoTinh,
  tinhDangXem,
  sat = false,
  trangLoai,
  tieuDe,
}: {
  base: "/mua-ban" | "/cho-thue" | "/du-an";
  // [tên tỉnh, số tin] — lấy từ chính dữ liệu của trang
  demTheoTinh: [string, number][];
  tinhDangXem?: string;
  // Trang Mua bán / Cho thuê: khối "Tìm kiếm phổ biến" ngay dưới — thu đệm đáy
  sat?: boolean;
  // Trang loại hình CẢ NƯỚC (vd /mua-ban/condotel): trỏ thẳng trang loại hình × tỉnh ĐÃ MỞ cho Google (vd /mua-ban/condotel/da-nang),
  // chữ neo đúng từ khoá người gõ ("Bán condotel Đà Nẵng"). Search Console 27/10/2026: Google xếp trang cả nước cho từ khoá có tên tỉnh
  // vì trang cả nước gần như không trỏ xuống trang tỉnh. Không có trang tỉnh nào mở thì giữ khối tỉnh như cũ.
  trangLoai?: { href: string; nhan: string }[];
  tieuDe?: string;
}) {
  const dem = new Map(demTheoTinh);
  const ten = Array.from(
    new Set([...demTheoTinh.filter(([, n]) => n > 0).map(([t]) => t), ...khuVucTrongDiem]),
  ).filter((t) => khuVucList.some((k) => k.name === t) && t !== tinhDangXem);

  const coTrangLoai = !!trangLoai?.length;
  if (ten.length === 0 && !coTrangLoai) return null;

  const nhan = coTrangLoai && tieuDe ? tieuDe :
    base === "/cho-thue" ? "Cho thuê theo khu vực" : base === "/du-an" ? "Dự án theo khu vực" : "Nhà đất bán theo khu vực";

  return (
    // sat: trang Mua bán / Cho thuê — khối "Tìm kiếm phổ biến" ngay dưới đã có đệm trên, cộng dồn từng hở ~150px (18/10/2026)
    // sat + điện thoại: kéo lên sát khối lọc phía trên cho đều 20px (khung danh sách có sẵn 48px đệm đáy) — 21/10/2026
    // sat + máy tính (24/10/2026): kéo lên 16px để cách phân trang ĐÚNG 40px như mọi khoảng giữa các khối (thẻ → phân trang 40,
    // khối này → "Tìm kiếm phổ biến" 40); khung bo 12px không viền như thẻ tin.
    <section className={`mx-auto max-w-7xl px-4 ${sat ? "-mt-7 pb-4 lg:-mt-4" : "pb-14"} sm:px-6 lg:px-8`}>
      <div className="rounded-2xl border border-cvr-line bg-white p-5 shadow-lux lg:rounded-xl lg:border-0">
        <h2 className="text-base font-semibold tracking-tight text-cvr-ink sm:text-lg">{nhan}</h2>
        <DanhSachThuGon anBangCss soHien={8} className="mt-3 flex flex-wrap gap-2">
          {coTrangLoai ? trangLoai!.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="inline-flex items-center gap-1.5 rounded-full border border-cvr-line bg-cvr-surface px-3.5 py-1.5 text-sm text-cvr-ink transition hover:border-cvr-blue hover:text-cvr-blue-ink"
            >
              {l.nhan}
            </Link>
          )) : ten.map((t) => {
            const n = dem.get(t) ?? 0;
            return (
              <Link
                key={t}
                href={`${base}/${slugKhuVuc(t)}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-cvr-line bg-cvr-surface px-3.5 py-1.5 text-sm text-cvr-ink transition hover:border-cvr-blue hover:text-cvr-blue-ink"
              >
                {t}
                {n > 0 && <span className="text-[12px] text-cvr-faint">{n}</span>}
              </Link>
            );
          })}
        </DanhSachThuGon>
      </div>
    </section>
  );
}
