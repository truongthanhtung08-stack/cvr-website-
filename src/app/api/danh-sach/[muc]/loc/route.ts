import { NextResponse } from "next/server";
import { getListings, getListingsHetHan } from "@/lib/listingsDb";
import { goiKetQua } from "@/lib/ketQuaDau";
import { emptyFilters, type Filters, type SortKey } from "@/lib/filters";
import { soTheoLoai } from "@/lib/thuHepTin";
import { cauSeoTheoMuc } from "@/lib/goiYTrangChu";
import { locDanhSach, diemTuTin, TIN_MOI_TRANG, PER_PAGE } from "@/lib/locDanhSach";

// ============================================================================
// LỌC DANH SÁCH Ở MÁY CHỦ — chỉ gửi trang đang xem (#1b kế hoạch SEO, 17/10/2026)
// ----------------------------------------------------------------------------
// Trình duyệt gửi bộ lọc + sắp xếp + số trang → nhận 10 tin của trang đó, không tải cả kho.
// Dữ liệu tin lấy từ bộ nhớ đệm "listings" (1 giờ + xoá khi tin đổi thật) nên mỗi lần lọc
// không đọc lại Supabase. Chi phí (đã tính trước khi làm): ~30 ms CPU/lần lọc —
// 100.000 lượt lọc/tháng dưới 5.000 đ, nằm trong gói Vercel $20.
// ============================================================================

type YeuCau = {
  boLoc?: Partial<Filters>;
  sapXep?: SortKey;
  trang?: number;
  /** Số tin mỗi trang: PC 20 · điện thoại 10 (chỉ nhận hai số này) */
  moiTrang?: number;
  /** Khối "Tin tương tự": chỉ giữ đúng các tin này, đúng thứ tự máy chủ trang tin đã xếp */
  chiId?: string[];
  /** Trang chủ "Xem thêm": bỏ các tin đã hiện ở khối trên */
  boQuaId?: string[];
  /** Chế độ bản đồ: kèm điểm của MỌI tin khớp (bản nhẹ) */
  banDo?: boolean;
  /** Lần nạp đầu: kèm dữ liệu cho câu gợi ý trong ô tìm */
  goiY?: boolean;
  /** Kèm số tin theo loại hình để bảng chọn chỉ hiện loại còn khớp */
  matSo?: boolean;
};

// THU HẸP HAI CHIỀU: số tin theo loại hình — gốc chung lib/thuHepTin (cùng hàm với bộ lọc tổng trang chủ). Cùng lượt gọi lọc sẵn có — không
// thêm lượt gọi hàm; thêm ~1 lần duyệt kho tin (vài ms CPU).

const TOI_DA_GOI_Y = 300;

export async function POST(req: Request, { params }: { params: Promise<{ muc: string }> }) {
  const { muc } = await params;
  // "tat-ca": danh sách "Xem thêm" trang chủ — cả Mua bán lẫn Cho thuê, xếp chung theo cấp VIP như khối Bất động sản nổi bật (03/11/2026)
  if (muc !== "ban" && muc !== "thue" && muc !== "tat-ca") return NextResponse.json({ loi: "muc" }, { status: 404 });
  const caHai = muc === "tat-ca";
  const mucDoc: "ban" | "thue" = muc === "thue" ? "thue" : "ban"; // đơn vị giá khi đọc câu gõ
  const yc = (await req.json().catch(() => ({}))) as YeuCau;

  const [tatCa, hetHan] = await Promise.all([getListings(), getListingsHetHan()]);
  let tin = caHai ? tatCa : tatCa.filter((l) => ((l.purpose ?? "ban") === "thue" ? "thue" : "ban") === muc);
  if (yc.boQuaId?.length) {
    const bo = new Set(yc.boQuaId);
    tin = tin.filter((l) => !bo.has(l.id));
  }
  if (yc.chiId) {
    const theoId = new Map(tin.map((l) => [l.id, l]));
    tin = yc.chiId.map((id) => theoId.get(id)).filter((l): l is (typeof tin)[number] => Boolean(l));
  }

  const boLoc: Filters = { ...emptyFilters(), ...(yc.boLoc ?? {}) };
  // Chỉ đúng các tin được chỉ định (tin thuộc dự án, tin tương tự) → tin hết hạn cũng chỉ trong danh sách đó; trước 31/10/2026 chèn tin
  // hết hạn của CẢ WEB vào cuối nên 15 tin của dự án ra 4 trang
  const hetHanLoc = yc.chiId ? hetHan.filter((l) => yc.chiId!.includes(l.id)) : hetHan;
  const kq = locDanhSach(tin, hetHanLoc, mucDoc, boLoc, yc.sapXep ?? "moi", yc.trang ?? 1, yc.moiTrang === TIN_MOI_TRANG ? TIN_MOI_TRANG : PER_PAGE /* web gửi 20 (03/12/2026); Mini App không gửi → 10 như cũ */, tatCa, !caHai);

  return NextResponse.json({
    // Cùng một cách gói với trang 1 máy chủ dựng sẵn (lib/ketQuaDau): tinhHieu — tỉnh máy hiểu từ câu gõ, để ghi đúng dòng
    // "Gợi ý khác tại …" (lỗi 17/10/2026) · khoangRe — khách tìm "giá rẻ" · thongBao — không có tin đúng nhu cầu: câu nói rõ
    ...goiKetQua(kq),
    ...(yc.matSo
      ? {
          matSo: {
            loai: soTheoLoai(tin, boLoc),
          },
        }
      : {}),
    ...(yc.banDo ? { diem: kq.ketQua.filter((l) => !l.banSao).map(diemTuTin) } : {}),
    ...(yc.goiY
      ? { cauSeo: cauSeoTheoMuc(tatCa, mucDoc), goiY: tin.slice(0, TOI_DA_GOI_Y).map((l) => ({ purpose: l.purpose, type: l.type, location: l.location, badge: l.badge, price: l.price })) }
      : {}),
  });
}
