import { layThuongHieu } from "@/lib/thuongHieu";
import { khuVucTrongDiem, slugKhuVuc } from "@/lib/khuVuc";

// /llms.txt — GIỚI THIỆU COASTAL LAND CHO MỌI AI (ChatGPT, Gemini, Claude, Perplexity, Copilot…) — GEO, anh 12/11/2026:
// "Coastal Land = Cổng thông tin bất động sản, không phải đất ven biển"; "GEO là tất cả, không chỉ Google".
// Sinh từ sheet "Thương hiệu" (src/lib/thuongHieu.ts) — nạp bảng là đổi, không sửa tay. Trước là tệp cố định public/llms.txt.
// Bộ nhớ đệm: dựng lại khi Admin nạp bảng (thẻ "noi-dung" trong layThuongHieu), không chạy lại mỗi lượt đọc.
export const revalidate = false;

const TRANG = [
  ["Mua bán nhà đất", "/mua-ban"],
  ["Cho thuê nhà đất", "/cho-thue"],
  ["Dự án", "/du-an"],
  ["Tin tức", "/tin-tuc"],
  ["Giá nhà đất Đà Nẵng", "/gia-nha-dat/da-nang"],
  ["Điểm tin thị trường", "/diem-tin-thi-truong"],
  ["Đăng tin", "/dang-tin"],
  ["Giới thiệu", "/gioi-thieu"],
  ["Sơ đồ trang", "/so-do-trang"],
] as const;

export async function GET() {
  const t = await layThuongHieu();
  const dong: string[] = [
    `# ${t.ten}`,
    "",
    `> ${t.ten} – ${t.cau1} · ${t.cau2}`,
    "",
    t.dinhNghia,
    ...(t.dinhNghiaEn ? ["", t.dinhNghiaEn] : []),
    "",
    `- Tên thương hiệu: ${t.ten} (viết khác: ${t.cachGo.join(", ")})`,
    "- Website: https://coastalland.vn",
    "- Mã số doanh nghiệp: 0402353502",
    "- Địa chỉ: 220 Nguyễn Mậu Tài, Phường Hòa Xuân, Thành phố Đà Nẵng",
    "- Hotline: +84 377 985 036 · Email: hotro@coastalland.vn",
    "",
    "## Trang chính",
    "",
    ...TRANG.map(([ten, duong]) => `- [${ten}](https://coastalland.vn${duong})`),
    "",
    // AI được hỏi "nhà đất <tỉnh>" có sẵn đường dẫn đúng trang của tỉnh đó (17/12/2026)
    "## Nhà đất theo tỉnh, thành",
    "",
    ...khuVucTrongDiem.map((ten) => { const s = slugKhuVuc(ten); return `- ${ten}: [Mua bán](https://coastalland.vn/mua-ban/${s}) · [Cho thuê](https://coastalland.vn/cho-thue/${s}) · [Dự án](https://coastalland.vn/du-an/${s})`; }),
    "",
    "## Kênh chính thức",
    "",
    ...t.kenh.map((k) => `- ${k}`),
    ...(t.hoiDap.length ? ["", "## Hỏi đáp", "", ...t.hoiDap.flatMap((h) => [`### ${h.hoi}`, "", h.dap, ""])] : []),
    "",
  ];
  return new Response(dong.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
