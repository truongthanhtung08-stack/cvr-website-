"use client";

import Link from "next/link";
import ListingSlider from "@/components/ListingSlider";
import ListingBrowser from "@/components/ListingBrowser";
import { useHomeSection } from "@/components/HomeExpand";
import type { Listing } from "@/lib/data";

// ── KHỐI TIN DÙNG CHUNG ──────────────────────────────────────────────────────
// Cấu trúc chuẩn áp cho MỌI phần danh sách tin (BĐS tương tự · tin của dự án…):
//   · Mặc định: SLIDE cuộn ngang.
//   · Nút "Xem thêm" → ra ĐÚNG bố cục trang danh sách: tin bên trái + CỘT PHẢI
//     (lọc theo giá, theo khu vực) + phân trang. Dùng lại chính ListingBrowser
//     của /mua-ban nên không lệch cấu trúc. KHÔNG có "Thu gọn".
export default function ListingShowcase({
  items,
  emptyNote = "Chưa có tin đăng ở mục này.",
  sectionKey = "showcase",
  purpose = "ban",
  heading,
  title,
  relevance = false,
  idsDayDu,
  khoangTren = "mt-khoi",
  daXem = false,
  xemThemDen,
}: {
  items: Listing[];
  emptyNote?: string;
  // Khoá của khối — bấm "Xem thêm" thì phần còn lại của trang ẩn đi.
  sectionKey?: string;
  // Mục đích của danh sách khi mở rộng (bán / cho thuê).
  purpose?: "ban" | "thue";
  heading?: string;
  // Tiêu đề của khối slide. Bấm "Xem thêm" thì ẩn đi vì danh sách xổ ra đã có
  // tiêu đề riêng — tránh hiện 2 lần cùng một chữ.
  title?: string;
  // Nguồn tin đã sắp theo độ liên quan → danh sách xổ ra giữ đúng thứ tự đó.
  relevance?: boolean;
  // Mã TẤT CẢ tin liên quan theo thứ tự (SEO 15/10/2026): có thì `items` chỉ cần 8 tin bản nhẹ cho
  // slide; bấm "Xem thêm" danh sách tự nạp dữ liệu đầy đủ (/api/danh-sach) đúng các tin này.
  idsDayDu?: string[];
  // Khoảng cách phía trên khối (trang tin: mt-14). Trang chủ truyền "" — khoảng cách do khung khối trang chủ lo, đồng đều mọi khối.
  khoangTren?: string;
  daXem?: boolean;
  // Có → "Xem thêm" sang hẳn trang danh mục này (Bất động sản tương tự ở trang tin, anh 03/12/2026), không mở danh sách tại chỗ
  xemThemDen?: string;
}) {
  const { expanded, hidden, toggle } = useHomeSection(sectionKey);

  // Khối khác đang mở danh sách → khối này ẩn (chỉ 1 khối hiện tại một thời điểm)
  if (hidden) return null;

  // Chưa có tin → VẪN dựng sẵn khung, chỉ báo trống.
  if (items.length === 0) {
    return (
      <div className={title ? khoangTren || undefined : undefined}>
        {title && <h2 className="mb-5 text-xl font-semibold tracking-tight text-cvr-ink sm:text-2xl">{title}</h2>}
        <p className="rounded-xl border border-dashed border-cvr-line bg-cvr-surface px-4 py-8 text-center text-sm text-cvr-muted">
          {emptyNote}
        </p>
      </div>
    );
  }

  // Đã bấm "Xem thêm" → danh sách theo trang + cột phải (KHÔNG chừa khoảng trống
  // phía trên: nội dung phía trên đã ẩn, danh sách nằm sát header).
  if (expanded) {
    // "Bất động sản đã xem" (chủ dự án 23/10/2026): "Xem thêm" ra danh sách BĐS theo trang CHUNG — giống "Xem thêm" khối
    // Bất động sản nổi bật (tên "Mua bán, cho thuê nhà đất", từ tin số 1), không phải danh sách riêng các tin đã xem.
    if (daXem) return <ListingBrowser heading="Mua bán, cho thuê nhà đất" purpose="ban" nguon="ban" nested />;
    return (
      <ListingBrowser
        heading={heading ?? (purpose === "thue" ? "Bất động sản cho thuê" : "Bất động sản mua bán")}
        purpose={purpose}
        {...(idsDayDu ? { nguon: purpose, chiId: idsDayDu } : { items })}
        relevance={relevance}
        nested
      />
    );
  }

  return (
    <div className={title ? khoangTren || undefined : undefined}>
      {title && <h2 className="mb-5 text-xl font-semibold tracking-tight text-cvr-ink sm:text-2xl">{title}</h2>}
      <ListingSlider items={items.slice(0, 8)} />
      {/* "Xem thêm" CHỈ KHI CẦN (chủ dự án 30/10/2026): còn tin ngoài 8 tin của slide — 1 vài tin thì slide đã đủ, không hiện nút.
          "Đã xem" luôn có: Xem thêm ra danh sách chung */}
      {(daXem || (idsDayDu?.length ?? items.length) > 8) && (
      <div className="mt-6 flex justify-center">
        {xemThemDen ? (
          <Link href={xemThemDen} className="btn-xemthem">
            Xem thêm
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </Link>
        ) : (
        <button
          type="button"
          onClick={toggle}
          className="btn-xemthem"
        >
          Xem thêm
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
        )}
      </div>
      )}
    </div>
  );
}
