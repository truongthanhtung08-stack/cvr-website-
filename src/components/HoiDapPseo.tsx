import Link from "next/link";
import DanhSachThuGon from "@/components/DanhSachThuGon";
import type { Listing } from "@/lib/data";
import { giaMoiM2 } from "@/lib/chiSoGia";
import { duongDan, giuSoCu, phuongCuaTin, tenCu, tieuDe, type DieuKien } from "@/lib/pseo";
import { thangHienTai } from "@/lib/thang";

// ============================================================================
// CÂU HỎI THƯỜNG GẶP CỦA TRANG pSEO (kế hoạch SEO mục 3 #17, 20/10/2026) — nội dung RIÊNG mỗi trang, tính từ
// chính các tin đang khớp trang: khoảng giá · giá mỗi m² ở mức giữa. Không in số tin (chốt 11/09).
// Máy chủ vẽ sẵn (Google đọc được) + FAQPage JSON-LD trùng NGUYÊN VĂN chữ trên trang (Google bắt buộc).
// Câu chữ: chủ dự án duyệt nguyên văn. Dưới 3 tin thì không hiện (trang cũng không mở cho Google).
// Chi phí: tính trong lúc dựng trang đã có bộ nhớ đệm — không thêm truy vấn, không thêm hàm máy chủ.
// ============================================================================

const soVi = (n: number) => (Math.round(n * 10) / 10).toLocaleString("vi-VN", { maximumFractionDigits: 1 });
const gia = (v: number) => (v >= 1e9 ? `${soVi(v / 1e9)} tỷ` : `${soVi(v / 1e6)} triệu`);

// ── THAM KHẢO GIÁ THEO KHU VỰC / DỰ ÁN (24/10/2026 — chủ dự án: "nghiên cứu web top đầu họ nói gì, cứ thế áp dụng").
// Khuôn câu đo trên Google 24/10: Batdongsan "Giá đất ở Đà Nẵng tháng 5/2026? … có giá từ 48,7 triệu/m² - 86,1 triệu/m²",
// "Tham khảo giá bán căn hộ chung cư Đà Nẵng · Khu vực có nhiều căn hộ: Hải Châu 54,4 - 282,2 tr/m²"; Nhà Tốt "Top 5 khu
// vực … Thuê chung cư Quận Liên Chiểu: 5,5 triệu - 15 triệu"; khung AI của Google "Mức giá thuê căn hộ theo khu vực".
// → BÁN tính theo m² (giaMoiM2: đất → m² đất · nhà → m² sàn thật · căn hộ → m² căn), THUÊ theo tháng. Mọi trang pSEO
// dùng chung, số tự tính từ chính tin của trang; ≥ 2 khu vực / dự án mới hiện. Tên dự án: chữ trong tin bỏ đuôi tên tỉnh
// ("Nera Garden Huế" = "Nera Garden") — hồ sơ dự án tên chuẩn do Cowork làm.
const khoangTu = (ds: number[], f: (n: number) => string) => {
  const a = f(Math.min(...ds)), b = f(Math.max(...ds));
  if (a === b) return a;
  const [x, dx] = a.split(" "), [, db] = b.split(" ");
  return dx && dx === db ? `từ ${x} đến ${b}` : `từ ${a} đến ${b}`; // "từ 33 đến 48 triệu/m²" — cùng đơn vị ghi một lần
};
const trieu = (donVi: string) => (n: number) => `${soVi(n / 1e6)} ${donVi}`;
function giaNhom(xs: Listing[], thue: boolean): string {
  if (thue) { const g = xs.map((l) => l.priceVnd ?? 0).filter((v) => v > 0); return g.length ? khoangTu(g, trieu("triệu/tháng")) : ""; }
  const g = xs.map(giaMoiM2).filter((v): v is number => v != null && v > 0);
  return g.length ? khoangTu(g, trieu("triệu/m²")) : "";
}
const TINH_DUOI = /\s+(Huế|Đà Nẵng|Quảng Ngãi|Quảng Trị|Nha Trang|Khánh Hòa|Gia Lai|Quy Nhơn|Lâm Đồng|Phan Thiết)$/i;
function nhomTheo(tin: Listing[], khoa: (l: Listing) => string | undefined, thue: boolean) {
  const m = new Map<string, Listing[]>();
  for (const l of tin) { const k = khoa(l)?.trim(); if (k) m.set(k, [...(m.get(k) ?? []), l]); }
  return [...m.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 5)
    .map(([ten, xs]) => ({ ten, gia: giaNhom(xs, thue) })).filter((x) => x.gia);
}
// MÓN (condotel, căn hộ 2 phòng ngủ…) + NƠI (Đà Nẵng; Sơn Trà, Đà Nẵng; đường …) — để đặt câu tự nhiên, không ghép máy
function monNoi(dk: DieuKien) {
  const noi = dk.duong ? `đường ${dk.duong}, ${dk.tinh.name}` : dk.thanhPho ? `${dk.thanhPho.name}, ${dk.tinh.name}` : dk.phuong ? `${dk.phuong}, ${dk.tinh.name}` : dk.tinh.name;
  const mon = tieuDe(dk).replace(noi, " ").replace(/^(Bán|Cho thuê|Mua bán)\s+/i, "").replace(/\s+/g, " ").trim().replace(/^\p{Lu}(?!\p{Lu})/u, (c) => c.toLowerCase()) || "nhà đất"; // "Giá đất Đà Nẵng", không "Giá Đất"
  // CỤM NGẮN khách gõ (chủ dự án 24/10/2026: "kết hợp ngắn vào long tail" — gợi ý Google: "chung cư huế giá", "căn hộ đà nẵng")
  const ngan = mon.replace(/^căn hộ chung cư/, "chung cư").replace(/^nhà riêng/, "nhà").replace(/^đất nền( dự án)?/, "đất");
  return { mon, noi, ngan };
}
// ── GIÁ THEO KHU VỰC — KHUÔN KHUNG AI CỦA GOOGLE (chủ dự án duyệt mẫu 27/10/2026, kế hoạch SEO mục 3 #24) ──
// Khung AI trả lời "căn hộ tháng 10 Đà Nẵng" theo mẫu: khu vực (tên quận cũ) → Dự án tiêu biểu → Mức giá tham khảo X – Y tỷ
// (diện tích A – B m²). Mỗi khu vực một mục H3 "Phường … (quận … cũ)": dự án trong khu vực · tổng giá · diện tích · giá/m² (bán).
// Tên cũ lấy từ địa chỉ cũ của chính tin (locationCu "Phường cũ, Quận cũ, Tỉnh"); cấp "quận/huyện" chỉ ghi khi biết chắc,
// chưa biết thì ghi "(… cũ)". Khu vực không có tên cũ (hoặc tên cũ trùng tỉnh, vd thành phố Huế) thì không ghi ngoặc.

const khoangDon = (ds: number[], f: (n: number) => string) => {
  const a = f(Math.min(...ds)), b = f(Math.max(...ds));
  if (a === b) return a;
  const [x, dx] = a.split(" "), [, db] = b.split(" ");
  return dx && dx === db ? `từ ${x} đến ${b}` : `từ ${a} đến ${b}`;
};
const m2 = (n: number) => `${soVi(n)} m²`;
export type KhuVucGia = { ten: string; cu: string; duAn: string[]; gia: string; phongNgu: string };
// Theo số phòng ngủ trong khu vực (khung AI từ khoá thứ 2, 27/10/2026: "Căn hộ 1 phòng ngủ / Studio: 12 – 30 triệu/tháng") —
// chỉ ghi khi khu vực có ≥ 2 nhóm phòng ngủ, mỗi nhóm một khoảng giá (bán: tổng giá · thuê: triệu/tháng).
function giaTheoPhongNgu(xs: Listing[], thue: boolean): string {
  const m = new Map<number, number[]>();
  for (const l of xs) if (l.beds && l.priceVnd) m.set(l.beds, [...(m.get(l.beds) ?? []), l.priceVnd]);
  if (m.size < 2) return "";
  return [...m.entries()].sort((a, b) => a[0] - b[0])
    .map(([pn, g]) => `${pn} phòng ngủ: ${thue ? khoangDon(g, trieu("triệu/tháng")) : khoangDon(g, gia)}`).join(" · ");
}
// Theo phân khúc giá (khung AI từ khoá thứ 2: "Căn hộ trung – cao cấp (65 – 133 m²): giá từ 3,4 tỷ đến 10,7 tỷ (ví dụ: Azura – Sơn Trà)").
// Chỉ trang BÁN; mốc theo tổng giá; ≥ 2 phân khúc có tin mới hiện. Tên phân khúc là mức giá (không tự xếp "cao cấp" thay khách).
const MOC_PK: [number, number, string][] = [[0, 2e9, "Dưới 2 tỷ"], [2e9, 5e9, "Từ 2 đến 5 tỷ"], [5e9, 10e9, "Từ 5 đến 10 tỷ"], [10e9, Infinity, "Trên 10 tỷ"]];
export type PhanKhuc = { ten: string; mo: string };
function phanKhucGia(tin: Listing[]): PhanKhuc[] {
  const ds = MOC_PK.map(([a, b, ten]) => {
    const xs = tin.filter((l) => (l.priceVnd ?? 0) >= a && (l.priceVnd ?? 0) < b && (l.priceVnd ?? 0) > 0);
    if (!xs.length) return null;
    const dt = xs.map((l) => l.areaM2 ?? 0).filter((v) => v > 0);
    const vd = [...new Set(xs.map((l) => { const da = l.projectName?.replace(TINH_DUOI, "").trim(); const p = phuongCuaTin(l); return da ? `${da}${p ? ` – ${p}` : ""}` : ""; }).filter(Boolean))].slice(0, 3);
    const mo = [`giá ${khoangDon(xs.map((l) => l.priceVnd!), gia)}`, dt.length ? `diện tích ${khoangDon(dt, m2)}` : ""].filter(Boolean).join(", ");
    return { ten, mo: `${mo[0].toUpperCase()}${mo.slice(1)}${vd.length ? ` (ví dụ: ${vd.join("; ")})` : ""}.` };
  }).filter((x): x is PhanKhuc => !!x);
  return ds.length >= 2 ? ds : [];
}
function giaKhuVuc(xs: Listing[], thue: boolean): string {
  const tien = xs.map((l) => l.priceVnd ?? 0).filter((v) => v > 0);
  const dt = xs.map((l) => l.areaM2 ?? 0).filter((v) => v > 0);
  if (!tien.length) return "";
  const phan = [`${thue ? "Giá thuê" : "Giá"} ${thue ? khoangDon(tien, trieu("triệu/tháng")) : khoangDon(tien, gia)}`];
  if (dt.length) phan.push(`diện tích ${khoangDon(dt, m2)}`);
  const motM2 = thue ? "" : giaNhom(xs, false).replace(/^từ /, "").replace(" đến ", " – ");
  return `${phan.join(", ")}${motM2 ? ` (${motM2})` : ""}.`;
}
export type GiaNhom = { hoi: string; tong: string; tieuDe: string; veTinh: { href: string; nhan: string }; veGia: { href: string; nhan: string }; duAn: { ten: string; gia: string }[]; khuVuc: { ten: string; gia: string }[]; tieuDeKV: string; tongKV: string; khuVucGia: KhuVucGia[]; phanKhuc: PhanKhuc[] };
// Khoảng giá một nhóm tin — dùng ở trang Giá nhà đất theo tỉnh (bán: tổng giá · thuê: triệu/tháng)
export function khoangGiaTin(tin: Listing[], thue: boolean): string {
  const g = tin.map((l) => l.priceVnd ?? 0).filter((v) => v > 0);
  return g.length ? (thue ? khoangDon(g, trieu("triệu/tháng")) : khoangDon(g, gia)) : "";
}
export function giaTheoNhom(dk: DieuKien, tin: Listing[]): GiaNhom | null {
  if (tin.length < 3) return null; // cùng cổng trang mở cho Google
  // Trang gộp nhiều loại hình ("nhà đất …") KHÔNG tính giá: luật chủ dự án 03/10 + 16/10/2026 — giá đúng khu vực, đúng loại
  // hình (đất ÷ m² đất · căn hộ ÷ m² căn · nhà ÷ m² sàn); trộn đất với căn hộ ra một khoảng giá là sai.
  if (!dk.cat) return null;
  const thue = dk.muc === "thue";
  const { mon, noi, ngan } = monNoi(dk);
  const tong = giaNhom(tin, thue);
  const thang = thangHienTai(), thueChu = thue ? "thuê " : "";
  const duAn = nhomTheo(tin, (l) => l.projectName?.replace(TINH_DUOI, ""), thue);
  // Tên khu vực kèm tên cũ (29/10/2026, chủ dự án: mọi chỗ có địa chỉ đồng bộ hệ cũ và mới — khách gõ cách nào cũng ra)
  const khuVuc = (dk.phuong || dk.duong ? [] : nhomTheo(tin, (l) => phuongCuaTin(l) || undefined, thue)).map((x) => {
    const c = tenCu(tin.filter((l) => phuongCuaTin(l) === x.ten), dk.tinh.name, x.ten);
    return c ? { ...x, ten: `${x.ten} (${c})` } : x;
  });
  // Giá theo khu vực (khuôn khung AI): mọi khu vực có tin, nhiều tin trước; ≥ 2 khu vực mới hiện
  const theoPhuong = new Map<string, Listing[]>();
  // Trang đường: không chia khu vực. Trang phường / nhóm một khu vực: một mục duy nhất (27/10/2026 — vẫn có dự án, giá, phòng ngủ)
  if (!dk.duong) for (const l of tin) { const p = phuongCuaTin(l); if (p) theoPhuong.set(p, [...(theoPhuong.get(p) ?? []), l]); }
  const khuVucGia = [...theoPhuong.entries()].sort((a, b) => b[1].length - a[1].length).map(([ten, xs]) => ({
    ten,
    cu: tenCu(xs, dk.tinh.name, ten),
    duAn: [...new Set(xs.map((l) => l.projectName?.replace(TINH_DUOI, "").trim()).filter((x): x is string => !!x))],
    gia: giaKhuVuc(xs, thue),
    phongNgu: giaTheoPhongNgu(xs, thue),
  })).filter((k) => k.gia);
  const tienAll = tin.map((l) => l.priceVnd ?? 0).filter((v) => v > 0), dtAll = tin.map((l) => l.areaM2 ?? 0).filter((v) => v > 0);
  const tongKV = !tienAll.length ? "" : `${thue ? "Giá thuê" : "Giá"} ${mon} ${noi} ${thang} ${thue ? khoangDon(tienAll, trieu("triệu/tháng")) : khoangDon(tienAll, gia)}${dtAll.length ? `, diện tích ${khoangDon(dtAll, m2)}` : ""}.`;
  return {
    tieuDeKV: khuVucGia.length >= 2 ? `Giá ${thue ? "thuê" : "bán"} ${mon} ${noi} theo khu vực ${thang}` : `Giá ${thue ? "thuê" : "bán"} ${mon} ${noi} ${thang}`,
    tongKV,
    khuVucGia,
    phanKhuc: thue || dk.duong || dk.giaDuoi ? [] : phanKhucGia(tin),
    // Hỏi theo cụm ngắn khách gõ; đáp ghi cả cụm ngắn lẫn tên đầy đủ: "Giá chung cư Huế, căn hộ chung cư tại Huế tháng 10/2026 từ …"
    hoi: `Giá ${thueChu}${ngan} ${noi} ${thang}?`,
    tong: !tong ? "" : ngan !== mon ? `Giá ${thueChu}${ngan} ${noi}, ${mon} tại ${noi} ${thang} ${tong}.` : `Giá ${thueChu}${mon} ${noi} ${thang} ${tong}.`,
    veGia: { href: `/gia-nha-dat/${dk.tinh.slug}`, nhan: `Giá nhà đất ${dk.tinh.name} ${thang}` },
    // Chữ neo về trang tỉnh = ĐÚNG CHỮ LÕI của trang tỉnh ("Nhà đất Đà Nẵng") — liên kết nội bộ dồn sức cho lõi (anh 12/11/2026); trang đang top giữ chữ cũ
    veTinh: { href: `/${thue ? "cho-thue" : "mua-ban"}/${dk.tinh.slug}`, nhan: giuSoCu(duongDan(dk)) ? `Xem thêm nhà đất ${thue ? "cho thuê " : ""}${dk.tinh.name}` : tieuDe({ muc: dk.muc, tinh: dk.tinh }) },
    tieuDe: `Tham khảo giá ${thue ? "thuê" : "bán"} ${mon} ${noi}`,
    duAn: duAn.length >= 2 ? duAn : [],
    khuVuc: khuVuc.length >= 2 ? khuVuc : [],
  };
}

// lienKet: thay link "Xem thêm nhà đất <tỉnh>" (trang Giá nhà đất theo tỉnh trỏ về đúng trang loại hình × tỉnh)
// coTrangGia: tỉnh đã có trang "Giá nhà đất <tỉnh>" mở cho Google (src/lib/giaNhaDat) — chỉ khi đó mới hiện liên kết sang trang giá
// cu: trang đang lên Google (TRANG_DONG_BANG) — vẽ ĐÚNG bản cũ (khối "Tham khảo giá" theo khu vực / dự án), không gì mới
export function GiaTheoNhomPseo({ g, lienKet, coTrangGia = false, cu = false, id = "gia-theo-nhom" }: { g: GiaNhom | null; lienKet?: { href: string; nhan: string }; coTrangGia?: boolean; cu?: boolean; id?: string }) {
  if (!g || (!g.duAn.length && !g.khuVuc.length && (cu || !g.khuVucGia.length))) return null;
  // Có ≥ 2 khu vực: khuôn khung AI (mẫu chủ dự án duyệt 27/10/2026) — mỗi khu vực một mục, dự án nằm trong khu vực
  if (!cu && g.khuVucGia.length) return (
    <section aria-labelledby={id} className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
      <h2 id={id} className="text-[20px] font-normal tracking-tight text-cvr-ink sm:text-[22px]">{g.tieuDeKV}</h2>
      <div className="max-w-[980px]">
        {g.tongKV && g.khuVucGia.length >= 2 && <p className="mt-3 text-[15px] leading-relaxed text-cvr-muted">{g.tongKV}</p>}
        {g.khuVucGia.map((k) => (
          <div key={k.ten} className="mt-4">
            {(g.khuVucGia.length >= 2 || k.cu) && <h3 className="text-[16px] font-semibold text-cvr-ink">{k.ten}{k.cu ? ` (${k.cu})` : ""}</h3>}
            {k.duAn.length > 0 && <p className="mt-1 text-[15px] leading-relaxed text-cvr-muted">Dự án: {k.duAn.join(", ")}</p>}
            <p className="mt-0.5 text-[15px] leading-relaxed text-cvr-muted">{k.gia}</p>
            {k.phongNgu && <p className="mt-0.5 text-[15px] leading-relaxed text-cvr-muted">{k.phongNgu}</p>}
          </div>
        ))}
        {g.phanKhuc.length > 0 && (
          <div className="mt-6">
            <h3 className="text-[16px] font-semibold text-cvr-ink">Theo mức giá</h3>
            <ul className="mt-2 space-y-1.5 text-[15px] leading-relaxed text-cvr-muted">
              {g.phanKhuc.map((p) => <li key={p.ten}><span className="font-medium text-cvr-ink">{p.ten}:</span> {p.mo}</li>)}
            </ul>
          </div>
        )}
        <Link href={(lienKet ?? g.veTinh).href} className="mt-4 inline-block text-[15px] font-medium text-cvr-ink underline underline-offset-4">{(lienKet ?? g.veTinh).nhan}</Link>
        {!lienKet && coTrangGia && <><span className="mx-2 text-cvr-faint">·</span><Link href={g.veGia.href} className="mt-4 inline-block text-[15px] font-medium text-cvr-ink underline underline-offset-4">{g.veGia.nhan}</Link></>}
      </div>
    </section>
  );
  const bang = (tieu: string, ds: { ten: string; gia: string }[]) => ds.length ? (
    <div className="mt-4">
      <h3 className="text-[16px] font-semibold text-cvr-ink">{tieu}</h3>
      <ul className="mt-2 space-y-1.5 text-[15px] leading-relaxed text-cvr-muted">
        {ds.map((x) => <li key={x.ten}><span className="font-medium text-cvr-ink">{x.ten}:</span> {x.gia}</li>)}
      </ul>
    </div>
  ) : null;
  return (
    <section aria-labelledby={id} className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
      <h2 id={id} className="text-[20px] font-normal tracking-tight text-cvr-ink sm:text-[22px]">{g.tieuDe}</h2>
      <div className="max-w-[980px]">
        {g.tong && <p className="mt-3 text-[15px] leading-relaxed text-cvr-muted">{g.tong}</p>}
        {bang("Theo khu vực", g.khuVuc)}
        {bang("Theo dự án", g.duAn)}
        <Link href={(lienKet ?? g.veTinh).href} className="mt-4 inline-block text-[15px] font-medium text-cvr-ink underline underline-offset-4">{(lienKet ?? g.veTinh).nhan}</Link>
        {!cu && !lienKet && coTrangGia && <><span className="mx-2 text-cvr-faint">·</span><Link href={g.veGia.href} className="mt-4 inline-block text-[15px] font-medium text-cvr-ink underline underline-offset-4">{g.veGia.nhan}</Link></>}
      </div>
    </section>
  );
}

export function hoiDapPseo(dk: DieuKien, tin: Listing[], cu = false): { q: string; a: string }[] {
  if (!tin.length) return [];
  const thue = dk.muc === "thue";
  // CÂU HỎI THEO LỜI NGƯỜI MUA (chủ dự án 21/10/2026: bỏ kiểu ghép máy móc; bỏ hẳn câu "khu vực nào nhiều tin").
  const { mon, noi } = monNoi(dk);
  const ds: { q: string; a: string }[] = [];
  // ① Khuôn Batdongsan Google đang lấy làm mô tả (24/10/2026): "Giá … tháng 10/2026?" — bán theo m², thuê theo tháng
  const g = giaTheoNhom(dk, tin);
  if (g?.tong) ds.push({ q: g.hoi, a: g.tong });
  // ② Giá cả căn — câu chủ dự án duyệt 21/10/2026 (chỉ tin bán; tin thuê ① đã là giá theo tháng)
  const tien = tin.map((l) => l.priceVnd ?? 0).filter((v) => v > 0);
  if (!thue && tien.length) {
    const [a, b] = [gia(Math.min(...tien)), gia(Math.max(...tien))];
    ds.push({ q: `Giá bán ${mon} ở ${noi} khoảng bao nhiêu?`, a: `Theo thông tin mua bán trên thị trường, giá ${a === b ? a : `từ ${a} đến ${b}`}.` });
  }
  // ③ "Có những dự án nào" — câu Google gợi trong "Mọi người cũng hỏi"; ≥ 2 dự án mới hỏi
  if (g?.duAn.length) ds.push({ q: `Có những dự án ${mon} nào ở ${noi}?`, a: `${g.duAn.map((x) => `${x.ten} (${x.gia})`).join("; ")}.` });
  if (cu) return ds; // trang đang lên Google: đúng 3 câu cũ
  // ④ ⑤ CỘNG THÊM theo cách gõ khách hay dùng (chủ dự án 27/10/2026: "hiểu cả cách gõ… không để cái đã lên biến mất") —
  // "T10/2026" và "… ở khu vực nào". Chỉ thêm câu, không đổi tiêu đề / mô tả / dòng số liệu trang đang có hạng.
  const thangVietTat = thangHienTai().replace(/^tháng\s+/, "T");
  const dtAll = tin.map((l) => l.areaM2 ?? 0).filter((v) => v > 0);
  if (tien.length) {
    const kg = khoangGiaTin(tin, thue).replace(/^từ /, "");
    const dt = dtAll.length ? `, diện tích ${(() => { const a = Math.min(...dtAll), b = Math.max(...dtAll); return a === b ? `${soVi(a)} m²` : `từ ${soVi(a)} đến ${soVi(b)} m²`; })()}` : "";
    ds.push({ q: `Giá ${thue ? "thuê " : ""}${mon} ${noi} ${thangVietTat} bao nhiêu?`, a: `${kg.includes(" đến ") ? `Từ ${kg}` : kg.charAt(0).toUpperCase() + kg.slice(1)}${dt}.` });
  }
  // AI SEARCH (anh 04/12/2026, cột "AI Mode" tệp từ khoá: mặt bằng giá theo khu vực · phân khúc · kênh tra cứu Coastal Land; ≥ 5 câu,
  // gọn): giá theo khu vực thay câu "ở khu vực nào" (một câu, tối đa 5 khu vực) · mức giá (bán) · nơi tra cứu.
  if (g && g.khuVucGia.length >= 2) {
    ds.push({ q: `Giá ${thue ? "thuê " : ""}${mon} ${noi} theo khu vực?`, a: `${g.khuVucGia.slice(0, 5).map((k) => `${k.ten}: ${k.gia.replace(/\.$/, "").replace(/^Giá( thuê)? /, "")}`).join("; ")}.` });
  }
  if (g?.phanKhuc.length) ds.push({ q: `${mon.charAt(0).toUpperCase()}${mon.slice(1)} ${noi} có những mức giá nào?`, a: `${g.phanKhuc.map((p) => `${p.ten}: ${p.mo.replace(/\s*\(ví dụ:[^)]*\)/, "").replace(/\.$/, "").replace(/^Giá /, "")}`).join("; ")}.` });
  // ≥ 5 câu cho AI Search (anh 04/12/2026): diện tích + pháp lý lấy thẳng từ tin của trang
  if (dtAll.length) {
    const a = Math.min(...dtAll), b = Math.max(...dtAll);
    ds.push({ q: `Diện tích ${mon} ${noi} khoảng bao nhiêu m²?`, a: a === b ? `${soVi(a)} m².` : `Từ ${soVi(a)} đến ${soVi(b)} m².` });
  }
  const pl = new Map<string, number>();
  for (const l of tin) { const p = l.phapLy?.trim(); if (p) pl.set(p, (pl.get(p) ?? 0) + 1); }
  if (pl.size) ds.push({ q: `Pháp lý ${mon} ${noi} thế nào?`, a: `${[...pl].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([p, n]) => `${p}: ${n} tin`).join("; ")}.` });
  ds.push({ q: `Tra cứu, tìm tin ${mon} ${noi} ở đâu?`, a: `Trên Coastal Land (coastalland.vn), mục ${thue ? "Cho thuê" : "Mua bán"} ${dk.tinh.name}: tin có ảnh, giá, diện tích, vị trí trên bản đồ, cập nhật ${thangHienTai()}.` });
  return ds;
}

export default function HoiDapPseo({ hoiDap }: { hoiDap: { q: string; a: string }[] }) {
  if (!hoiDap.length) return null;
  return (
    <section aria-labelledby="hoi-dap" className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: hoiDap.map((h) => ({ "@type": "Question", name: h.q, acceptedAnswer: { "@type": "Answer", text: h.a } })),
          }),
        }}
      />
      <h2 id="hoi-dap" className="text-[20px] font-normal tracking-tight text-cvr-ink sm:text-[22px]">Câu hỏi thường gặp</h2>
      {/* GỌN (anh 04/12/2026): mỗi câu một dòng bấm mở (<details>), mọi câu đóng, hiện 3 câu đầu + Xem thêm / Thu gọn (anh 04/12: "chỉ hiện tiêu đề gọn"). Chữ trả lời vẫn nằm trong HTML (Google đọc +
          FAQPage trùng nguyên văn); bấm từ Google / Chế độ AI (#:~:text=… hoặc #hoi-dap-N) trình duyệt tự mở đúng câu và cuộn tới. */}
      <DanhSachThuGon the="div" anBangCss soHien={3} className="mt-3 max-w-[980px] divide-y divide-cvr-line border-y border-cvr-line">
        {hoiDap.map((h, i) => (
          <details key={h.q} id={`hoi-dap-${i + 1}`} className="group scroll-mt-24 py-3">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-3 text-[16px] font-semibold text-cvr-ink [&::-webkit-details-marker]:hidden">
              <span>{h.q}</span><span aria-hidden className="mt-0.5 text-cvr-faint transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="mt-1.5 text-[15px] leading-relaxed text-cvr-muted">{h.a}</p>
          </details>
        ))}
      </DanhSachThuGon>
    </section>
  );
}
