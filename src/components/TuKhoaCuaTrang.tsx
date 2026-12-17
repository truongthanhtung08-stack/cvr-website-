import TuKhoaPhoBien from "@/components/TuKhoaPhoBien";
import { getTinXetTrang } from "@/lib/listingsDb";
import { loiNhom, tuKhoaTrang } from "@/lib/pseo";
import { napTuKhoaLoi } from "@/lib/tuKhoaLoiDb";

// Khối "Tìm kiếm phổ biến" cho trang KHÔNG phải danh sách tin (Dự án, Tin tức, Giá nhà đất, Điểm tin thị trường) — anh 17/12/2026: "đảm bảo Google
// đọc được câu longtail của mỗi nhóm". Câu = Seed + Longtail anh ghi ở Admin → Từ khoá lõi cho đúng URL; chưa ghi thì không hiện gì.
export default async function TuKhoaCuaTrang({ path }: { path: string }) {
  await napTuKhoaLoi();
  const ds = tuKhoaTrang(path, await getTinXetTrang().catch(() => []));
  return <TuKhoaPhoBien loi={loiNhom(path) ?? ds[0]?.cau ?? ""} ds={ds} />;
}
