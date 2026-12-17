import type { Listing } from "@/lib/data";
import { giaMoiM2 } from "@/lib/chiSoGia";
import { normalizeVi } from "@/lib/filters";

// MỘT LUẬT "GIÁ RẺ" CHO CẢ TRANG URL LẪN BỘ LỌC WEB (anh 13/11 + 21/11/2026: "giá rẻ = giá/m² dưới trung bình cùng loại hình + tỉnh";
// 10/12/2026: "tôi duyệt là phải lên web và ra đúng kết quả"): tin giá rẻ = giá/m² (giaMoiM2 — đúng mẫu số theo loại hình) THẤP HƠN trung
// bình của tin cùng mục đích + cùng tỉnh + cùng loại hình (nhóm từ 3 tin có giá/m²). Trước đây bộ lọc lấy "1/3 tin giá thấp nhất" còn trang
// URL lấy "dưới trung bình" → trang giá rẻ ra lẫn tin không thuộc trang.
/** Chữ cùng nhóm giá rẻ trong tiêu đề / mô tả / Title trang (anh 17/12/2026: "cần bán gấp, giá giảm mạnh, giá rẻ… thì liên quan đến giá rẻ") */
export const CHU_GIA_RE = /giá (rẻ|tốt|hời|giảm)|bán gấp|cần bán nhanh|giảm giá|hạ giá|cắt lỗ|giảm (sâu|mạnh)|ngộp|ngột bank/i;

export function tinGiaRe(tin: Listing[]): Set<string> {
  const nhom = new Map<string, { id: string; v: number }[]>();
  for (const l of tin) {
    const v = giaMoiM2(l);
    if (v == null || !(v > 0)) continue;
    const muc = (l.purpose ?? "ban") === "thue" ? "thue" : "ban";
    const k = `${muc}|${normalizeVi(l.location.split(",").pop()?.trim() ?? "")}|${l.type}`;
    (nhom.get(k) ?? nhom.set(k, []).get(k)!).push({ id: l.id, v });
  }
  const re = new Set<string>();
  for (const ds of nhom.values()) {
    if (ds.length < 3) continue;
    const tb = ds.reduce((a, x) => a + x.v, 0) / ds.length;
    for (const x of ds) if (x.v < tb) re.add(x.id);
  }
  return re;
}
