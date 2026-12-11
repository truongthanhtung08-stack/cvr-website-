"use client";

import { Fragment, useEffect, useState } from "react";
import { nghiaCau } from "@/lib/tuKhoaTrung";

// ADMIN → TỪ KHOÁ LÕI (anh 09/11/2026): chỉnh HE-THONG-TU-KHOA.xlsx (sheet "Từ khoá lõi", cột "Lên web" = x) → lưu → tải lên đây
// → web tự đổi tiêu đề, H1, mô tả trang lõi + trang con, không cần Push. Luật đọc + luật an toàn: src/lib/tuKhoaLoiDoc.ts.
type KetQua = { doi: { trang: string; cu: string; moi: string }[]; giu: string[]; soDong: number };
type HienTai = KetQua & { tenTep?: string; capNhat?: string };
type DongTheoDoi = { trang: string; muc: "ban" | "thue"; tinh: string; tang: string; tuKhoa: string; soTin: number; duChuan: boolean; trongBang: boolean; daIndex: boolean; xin: string | null; ngayIndex?: string | null;
  loTrinh?: string; title?: string; mucTen?: string; tieuDeWeb?: string; longtail?: string; dacDiem?: string; nhom?: string; google?: number; coTrang?: boolean; chon?: boolean; noiToi?: boolean; thieu?: string[]; khuVuc?: string; loaiHinh?: string; loiGoc?: string; hang?: string; top?: boolean; lich?: string;
  cauTruc?: ViTri; lech?: string[] };
type TheoDoi = { nguong: number; dong: DongTheoDoi[] };
// CẤU TRÚC TRANG CHUẨN (máy chủ dựng ở src/lib/cauTrucTrang.ts — 10/12/2026): chỗ của mỗi URL + khung chọn để anh tự dựng URL đúng luật web
type ViTri = { xep: string; nhom: string; tinh: string; muc: string; loai: string; kieu: string; sai?: boolean };
type NoiK = { slug: string; ten: string };
type LoaiK = { slug: string; ten: string; tong: boolean; phongNgu: boolean };
type DdK = { slug: string; ten: string; nhom: string; chiNhaDat?: boolean; chiPhongNgu?: boolean; chiLoai?: boolean; quaThanhPho: boolean };
type Khung = { tinh: { slug: string; ten: string; thanhPho: NoiK[]; phuong: NoiK[] }[]; loai: Record<"ban" | "thue", LoaiK[]>; dacDiem: Record<"ban" | "thue", DdK[]> };
type Trung = { cau: { cau: string; trang: string[]; goiY?: string; top: string[] }[]; title: { title: string; trang: string[] }[] };
type Nhap = { capNhat?: string; tenTep?: string; ds: { trang: string; viec: string }[]; loiDoi: boolean };
// Mọi sửa trên bảng ghi vào BẢN NHÁP — bấm "Duyệt — đưa lên web" mới lên web (anh 04/12/2026)
const vaNhap = async (body: Record<string, unknown>) => {
  const j = await (await fetch("/api/admin/tu-khoa-loi", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json().catch(() => ({ message: "Không gửi được" }));
  if (!j.ok) alert(j.message || "Không lưu được");
  return j as { ok?: boolean; loi?: string; longtail?: string; boO?: number; cau?: number; boQua?: number; lech?: string[] };
};
// Ô sửa tại chỗ: rời ô / Enter là lưu vào nháp
function OSua({ v, luu, cls, nhieuDong }: { v: string; luu: (x: string) => void; cls?: string; nhieuDong?: boolean }) {
  const xong = (x: string) => { if (x.trim() !== v.trim()) luu(x.trim()); };
  const chung = "w-full rounded border border-transparent bg-transparent px-1 py-0.5 hover:border-cvr-line focus:border-cvr-ink focus:bg-white focus:outline-none " + (cls ?? "");
  return nhieuDong
    ? <textarea key={v} defaultValue={v} rows={3} onBlur={(e) => xong(e.target.value)} className={chung + " resize-y"} />
    : <input key={v} defaultValue={v} onBlur={(e) => xong(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} className={chung} />;
}
// MỘT BẢNG = ĐÚNG FILE (13/11/2026): lọc theo trạng thái thật trên web
// Anh 21/11/2026: "link nào đã index, link mở chưa index, top — để có kế hoạch index hằng ngày" + trang thiếu tin để giao Cowork.
// "Mở cho Google, chưa index" = danh sách xin index hằng ngày (trang đủ chuẩn, chưa xin). "Ít / không có tin" = giao Cowork lọc tin.
const LOC = [
  ["chua-xin", "Chưa xin"], ["da-xin", "Đã xin"], ["da-index", "Đã index"], ["top", "Đang top"], ["it-tin", "Thiếu tin"], ["can-sua", "Title / URL cần sửa"], ["tat-ca", "Tất cả"],
] as const;
type Loc = (typeof LOC)[number][0];
const ngayVn = (s: string) => s.split("-").reverse().slice(0, 2).join("/");
// Ô nhiều câu: hiện 3 câu đầu, bấm xem hết
// bo: có thì mỗi câu có nút × để BỚT câu khỏi trang (anh 04/12/2026: "chỗ thêm bớt từ khoá")
function DsCau({ s, bo }: { s: string; bo?: (cau: string) => void }) {
  const ds = s.split("\n").map((x) => x.trim()).filter(Boolean);
  const cau = (c: string) => (
    // Mỗi câu một dòng riêng, có chấm đầu dòng + khoảng cách — câu dài xuống dòng không dính câu sau (anh 04/12/2026)
    <div key={c} className="group/c flex items-start gap-1.5 py-0.5">
      <span aria-hidden className="mt-[0.55em] h-1 w-1 shrink-0 rounded-full bg-cvr-faint" />
      <span className="min-w-0 flex-1 leading-snug">{c}</span>
      {bo && <button type="button" onClick={(e) => { e.preventDefault(); if (confirm(`Bỏ câu "${c}"?`)) bo(c); }} aria-label={`Bỏ câu ${c}`} className="shrink-0 px-1 text-cvr-faint hover:text-red-600">×</button>}
    </div>
  );
  if (ds.length <= 3) return <div className="text-cvr-body">{ds.map(cau)}</div>;
  return (
    <details className="text-cvr-body">
      <summary className="cursor-pointer">{ds.slice(0, 3).map(cau)}<span className="text-xs text-cvr-muted">+ {ds.length - 3} câu</span></summary>
      {ds.slice(3).map(cau)}
    </details>
  );
}

// Câu trùng đã tự bỏ khi nạp tệp / Duyệt (anh 10/12/2026: "chặn trùng câu, không chặn sửa và duyệt") — báo ngắn: câu · trang bị bỏ
const boTrungChu = (ds?: { cau: string; trang: string[] }[]) => ds?.length
  ? ` · Đã bỏ ${ds.length} câu trùng (giữ ở trang đang có): ${ds.slice(0, 5).map((g) => `"${g.cau}" khỏi ${g.trang.join(", ")}`).join(" · ")}${ds.length > 5 ? " …" : ""}`
  : "";

export default function TuKhoaLoiPage() {
  const [hienTai, setHienTai] = useState<HienTai | null>(null);
  const [td, setTd] = useState<TheoDoi | null>(null);
  const [loc, setLoc] = useState<Loc>("tat-ca");
  // ANH TỰ GHI trạng thái index từng URL ngay trên bảng (anh 04/12/2026: "tao là người làm việc đó") — một URL đổi thì mọi dòng cùng URL đổi
  const ghiIndex = async (duong: string, kq: "" | "da-xin" | "da-co") => {
    const r = await fetch("/api/admin/xin-index", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ duong, kq }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) { alert(j.loi || "Không lưu được"); return; }
    setTd((t) => t && { ...t, dong: t.dong.map((d) => (d.trang === duong ? { ...d, daIndex: j.daIndex, xin: j.xin, ngayIndex: j.ngayIndex } : d)) });
  };
  const [muc, setMuc] = useState<"" | "ban" | "thue">("");
  const [tim, setTim] = useState("");
  const [kv, setKv] = useState(""); // 7 khu vực (cột A của file)
  const [lh, setLh] = useState(""); // nhóm loại hình (cột "Loại hình" của file)
  const [tep, setTep] = useState<File | null>(null);
  const [xem, setXem] = useState<KetQua | null>(null);
  const [dangGui, setDangGui] = useState(false);
  const [bao, setBao] = useState<{ loi?: string; xong?: string } | null>(null);
  const [nhap, setNhap] = useState<Nhap | null>(null);
  const [coSua, setCoSua] = useState(false); // vừa sửa trên bảng, chưa tải lại danh sách thay đổi
  const [themTrang, setThemTrang] = useState(false);
  const [themNhom, setThemNhom] = useState<string | null>(null); // "+ Thêm trang" ngay tại nhóm Tỉnh · Loại hình của bảng
  const [khung, setKhung] = useState<Khung | null>(null);
  const [trung, setTrung] = useState<Trung | null>(null);
  const [vuaDuyet, setVuaDuyet] = useState<string[] | null>(null); // URL mới / đổi Title sau Duyệt — anh tự xin index Google
  // sửa một dòng trong bảng (theo URL) ngay trên màn hình sau khi nháp lưu xong
  const doiDong = (trang: string, f: (d: DongTheoDoi) => DongTheoDoi | null) => {
    setCoSua(true);
    setTd((t) => t && { ...t, dong: t.dong.flatMap((d) => (d.trang === trang && d.tang === "Trang" ? (f(d) ?? []) : [d])) });
  };
  // câu vừa CHUYỂN sang trang khác → bỏ khỏi dòng trang cũ trên bảng (cùng nghĩa, như máy chủ)
  const boChuyen = (ds?: { cau: string; trang: string }[]) => {
    const loc = (x: string | undefined, n: string) => (x ?? "").split("\n").filter((z) => nghiaCau(z) !== n).join("\n");
    for (const c of ds ?? []) { const n = nghiaCau(c.cau); doiDong(c.trang, (y) => ({ ...y, tuKhoa: loc(y.tuKhoa, n), longtail: loc(y.longtail, n) })); }
  };

  const duyet = async (lenWeb: boolean) => {
    if (lenWeb && !confirm(nhap || coSua ? "Đưa bản nháp lên web?" : "Duyệt lại bảng đang trên web?")) return;
    if (!lenWeb && !confirm("Bỏ bản nháp, bảng về như trên web?")) return;
    setDangGui(true);
    const j = await (await fetch(`/api/admin/tu-khoa-loi?${lenWeb ? "duyet" : "boNhap"}=1`, { method: "POST" })).json().catch(() => ({}));
    setDangGui(false);
    if (!j.ok) { setBao({ loi: j.message ?? "Lỗi" }); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    setBao({ xong: lenWeb ? `Đã đưa lên web · ${j.doi ?? 0} trang cập nhật ngày mới trong sitemap · ${j.google?.nhan ?? ""}${boTrungChu(j.boTrung)}` : "Đã bỏ bản nháp." }); setCoSua(false); napHienTai();
    if (lenWeb) setVuaDuyet(j.ds ?? []);
  };

  const napHienTai = () =>
    fetch("/api/admin/tu-khoa-loi").then((r) => r.json()).then((j) => { if (j.ok) { setHienTai(j.hienTai); setTd(j.theoDoi ?? null); setNhap(j.nhap ?? null); setKhung(j.khung ?? null); setTrung(j.trung ?? null); setCoSua(false); } }).catch(() => {});
  useEffect(() => { napHienTai(); }, []);

  const gui = async () => {
    const xemTruoc = false;
    if (!tep) return;
    setDangGui(true); setBao(null);
    const fd = new FormData();
    fd.append("tep", tep);
    try {
      const j = await (await fetch(`/api/admin/tu-khoa-loi${xemTruoc ? "?xemTruoc=1" : ""}`, { method: "POST", body: fd })).json();
      if (!j.ok) setBao({ loi: j.message ?? "Lỗi" });
      else if (xemTruoc) setXem(j);
      else { setXem(null); setTep(null); setBao({ xong: `Đã nạp tệp vào bản nháp — xem thay đổi rồi bấm Duyệt.${boTrungChu(j.boTrung)}` }); napHienTai(); }
    } catch {
      setBao({ loi: "Không gửi được tệp" });
    }
    setDangGui(false);
  };

  const Bang = ({ kq }: { kq: KetQua }) => (
    <div className="space-y-3 text-sm">
      <div>
        <div className="font-semibold text-cvr-ink">Tiêu đề trang theo tệp · {kq.doi.length} trang</div>
        <ul className="mt-1 space-y-1">
          {kq.doi.map((d) => (
            <li key={d.trang} className="text-cvr-body">
              <span className="text-cvr-muted">{d.trang}</span> · {d.cu} → <b>{d.moi}</b>
            </li>
          ))}
        </ul>
      </div>
      {kq.giu.length > 0 && (
        <div>
          <div className="font-semibold text-cvr-ink">Giữ tiêu đề cũ · {kq.giu.length} trang</div>
          <ul className="mt-1 space-y-1 text-cvr-muted">{kq.giu.map((g) => <li key={g}>{g}</li>)}</ul>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold tracking-tight text-cvr-ink">Từ khoá lõi</h1>

      <div className="rounded-2xl border border-cvr-line bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-cvr-ink px-4 py-2 text-sm font-semibold text-white transition hover:bg-cvr-ink/90">
            Chọn tệp HE-THONG-TU-KHOA.xlsx
            <input type="file" accept=".xlsx" className="hidden"
              onChange={(e) => { setTep(e.target.files?.[0] ?? null); setXem(null); setBao(null); e.target.value = ""; }} />
          </label>
          {tep && <span className="text-sm text-cvr-body">{tep.name}</span>}
          {tep && (
            <button type="button" disabled={dangGui} onClick={gui}
              className="rounded-lg border border-cvr-line px-4 py-2 text-sm font-medium text-cvr-body transition hover:border-cvr-ink hover:text-cvr-ink disabled:opacity-50">
              Nạp vào bản nháp
            </button>
          )}
        </div>
        {bao?.loi && <p className="mt-3 whitespace-pre-line text-sm font-medium text-red-600">{bao.loi}</p>}
        {bao?.xong && <p className="mt-3 text-sm font-medium text-emerald-700">{bao.xong}</p>}
        {xem && <div className="mt-4 border-t border-cvr-line pt-4"><Bang kq={xem} /></div>}
      </div>

      {/* thanh Duyệt LUÔN hiện (anh 10/12/2026) — không có bản nháp thì Duyệt lại đúng bảng đang trên web */}
      {(
        <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="mr-auto text-sm font-semibold text-cvr-ink">
              {nhap || coSua ? "Bản nháp chưa lên web" : "Bảng đang trên web"}{nhap && !coSua ? ` · ${nhap.ds.length} thay đổi${nhap.loiDoi ? " · đổi chữ lõi trang" : ""}` : ""}
              {nhap?.tenTep && <span className="font-normal text-cvr-muted"> · {nhap.tenTep}</span>}
            </div>
            {coSua && <button type="button" onClick={napHienTai} className="rounded-lg border border-cvr-line bg-white px-3 py-2 text-sm">Xem thay đổi</button>}
            {(nhap || coSua) && <button type="button" disabled={dangGui} onClick={() => duyet(false)} className="rounded-lg border border-cvr-line bg-white px-3 py-2 text-sm text-cvr-body disabled:opacity-50">Bỏ nháp</button>}
            <button type="button" disabled={dangGui} onClick={() => duyet(true)} className="rounded-lg bg-cvr-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Duyệt — đưa lên web</button>
          </div>
          {nhap && !coSua && nhap.ds.length > 0 && (
            <details className="mt-2 text-sm"><summary className="cursor-pointer text-cvr-muted">Xem từng thay đổi</summary>
              <ul className="mt-2 max-h-72 space-y-0.5 overflow-y-auto">{nhap.ds.map((d, i) => <li key={i}><span className="text-cvr-muted">{d.trang}</span> · {d.viec}</li>)}</ul>
            </details>
          )}
        </div>
      )}

      {vuaDuyet && (() => {
        // SAU DUYỆT (10/12/2026): trang mới / đổi Title — anh là người DUY NHẤT xin index Google (Search Console → Kiểm tra URL → Yêu cầu lập chỉ mục).
        // Web đã tự: làm mới trang (Title, H1 mới) · sitemap khai ngày sửa (lastmod) · báo Bing qua IndexNow. Google không có API xin index cho
        // trang thường → chia 3 nhóm để anh biết URL nào xin lại, URL nào xin lần đầu, URL nào chưa cần.
        const dongCua = (u: string) => td?.dong.find((d) => d.trang === u);
        const nhomCua = (u: string) => { const d = dongCua(u); return d?.daIndex ? 0 : d?.coTrang && d?.duChuan ? 1 : 2; };
        const NHOM = [
          "Đã index, đổi Title — Kiểm tra URL → Yêu cầu lập chỉ mục để Google lấy Title mới",
          "Trang mới mở cho Google — xin index lần đầu",
          "Chưa có tin — đang chuyển tạm về trang cha, chưa cần xin; có tin là trang tự mở và lên sitemap",
        ];
        const canXin = vuaDuyet.filter((u) => nhomCua(u) < 2);
        return (
          <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="mr-auto text-sm font-semibold text-cvr-ink">
                {vuaDuyet.length ? `Đã lên web · ${vuaDuyet.length} trang mới / đổi Title · ${canXin.length} cần xin index Google` : "Đã lên web · không có trang mới hay đổi Title — không cần xin index lại"}
              </div>
              {canXin.length > 0 && <button type="button" onClick={() => navigator.clipboard?.writeText(canXin.map((u) => `https://coastalland.vn${u}`).join("\n"))} className="rounded-lg border border-cvr-line bg-white px-3 py-1.5 text-sm">Chép {canXin.length} URL cần xin</button>}
              <button type="button" onClick={() => setVuaDuyet(null)} className="rounded-lg border border-cvr-line bg-white px-3 py-1.5 text-sm text-cvr-muted">Đóng</button>
            </div>
            {NHOM.map((ten, n) => {
              const ds = vuaDuyet.filter((u) => nhomCua(u) === n);
              return ds.length > 0 && (
                <div key={n} className="mt-3">
                  <div className={`text-xs font-semibold ${n === 2 ? "text-cvr-muted" : "text-emerald-800"}`}>{ten} ({ds.length})</div>
                  <ul className="mt-1 max-h-48 space-y-0.5 overflow-y-auto text-sm">{ds.map((u) => <li key={u}><a href={u} target="_blank" rel="noreferrer" className={n === 2 ? "text-cvr-muted hover:underline" : "text-cvr-blue hover:underline"}>https://coastalland.vn{u}</a></li>)}</ul>
                </div>
              );
            })}
          </div>
        );
      })()}

      <DanDaIndex xong={() => fetch("/api/admin/tu-khoa-loi").then((r) => r.json()).then((j) => { if (j.ok) setTd(j.theoDoi ?? null); })} />

      {trung && (trung.cau.length > 0 || trung.title.length > 0) && (
        <CauTrung trung={trung} doi={(t) => { setTrung(t); setCoSua(true); }} nap={napHienTai} />
      )}

      {td && (() => {
        // GỌN (anh 21/11/2026: "Admin rất lộn xộn — ngắn gọn, đơn giản"): MỘT DÒNG = MỘT TRANG; các câu cùng trỏ một trang
        // (Nhà đất / Bất động sản …, gần biển / ven biển) gộp chung dòng. Cột: Khu vực · Câu · Tin · Index · Hạng · Cần làm.
        const bo = (x: string) => x.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");
        // Tỉnh, Loại hình lọc theo CẤU TRÚC URL (đúng chỗ trang trên web); dòng chưa có URL lọc theo chữ của tệp như cũ
        const coKv = (d: DongTheoDoi) => (d.cauTruc?.tinh ? d.cauTruc.tinh === kv : d.khuVuc === kv || (d.khuVuc ?? "").endsWith(" - " + kv) || (!d.khuVuc && d.tinh === kv));
        const goc = td.dong.filter((d) => d.trongBang && (!muc || d.muc === muc) && (!kv || coKv(d)) && (!lh || (d.cauTruc?.loai || d.loaiHinh) === lh) && (!tim || bo(`${d.tinh} ${d.tuKhoa ?? ""} ${d.longtail ?? ""} ${d.title ?? ""} ${d.trang}`).includes(bo(tim))));
        const gom = new Map<string, DongTheoDoi & { cau: string[] }>();
        const dangTrang = goc.some((d) => d.tang === "Trang");
        for (const [i, d] of goc.entries()) {
          // dạng gọn: MỘT URL = MỘT DÒNG ADMIN (anh 04/12/2026: "bố trí Admin") — các dòng tệp cùng URL gộp câu vào một dòng, giữ thứ tự tệp
          const k = dangTrang ? (d.trang ? `trang|${d.trang}` : `dong|${i}`) : d.trang || `chua|${d.longtail}`;
          const c = gom.get(k);
          if (c && d.tang === "Trang") { // dạng gọn: trang đích chưa mở gom câu về trang cha đang mở
            c.tuKhoa = [c.tuKhoa, d.tuKhoa].filter(Boolean).join("\n"); c.longtail = [c.longtail, d.longtail].filter(Boolean).join("\n"); c.title ||= d.title;
          } else if (c) { if (d.longtail && !c.cau.includes(d.longtail)) c.cau.push(d.longtail); c.top ||= d.top; c.hang ||= d.hang; c.lich ||= d.lich; }
          else gom.set(k, { ...d, cau: d.longtail ? [d.longtail] : [] });
        }
        const ds = [...gom.values()];
        // BẢNG GỌN 8 CỘT (anh 03/12/2026): tệp nạp sheet "Kế hoạch" dạng một dòng một trang
        const gon8 = ds.some((d) => d.tang === "Trang");
        // XẾP THEO CẤU TRÚC (anh 10/12/2026: "các trang phải được sắp xếp logic để dễ quản lý, chỉnh sửa, thêm bớt"): Tỉnh → Mua bán / Cho thuê
        // → loại hình TỔNG (Nhà đất · Nhà · Đất · Căn hộ chung cư) → loại hình CON → trong loại: lõi → thành phố → phường/xã → dự án → đặc điểm
        if (gon8) ds.sort((a, b) => (a.cauTruc?.xep ?? "~").localeCompare(b.cauTruc?.xep ?? "~"));
        const nhomCua = (d: DongTheoDoi) => d.cauTruc?.nhom ?? `${d.khuVuc ?? ""} · ${d.loaiHinh || "Khác"}`;
        const thieuTin = (d: DongTheoDoi) => !d.trang || (d.thieu ?? []).some((t) => /thiếu \d+ tin/i.test(t));
        const thuoc = (d: DongTheoDoi, l: Loc) =>
          l === "chua-xin" ? !!d.trang && !d.daIndex && !d.xin && !thieuTin(d) : l === "da-xin" ? !!d.trang && !d.daIndex && !!d.xin : l === "da-index" ? d.daIndex : l === "top" ? !!d.top : l === "it-tin" ? thieuTin(d) : l === "can-sua" ? !!(d.lech?.length || d.cauTruc?.sai) : true;
        const dem = (l: Loc) => ds.filter((d) => thuoc(d, l)).length;
        const hien = ds.filter((d) => thuoc(d, loc));
        const canLam = (d: DongTheoDoi) => {
          if (!d.trang) return `Thiếu tin (${d.soTin}/1) — giao Cowork`;
          const it = (d.thieu ?? []).find((t) => /thiếu \d+ tin/i.test(t));
          if (it) return `${it} — giao Cowork`;
          if (d.daIndex) return d.top ? "Giữ top" : "Tra hạng";
          if (d.xin) return `Đã xin ${ngayVn(d.xin)}, chờ Google`;
          if ((d.thieu ?? []).some((t) => /Trùng bộ tin/.test(t))) return "Trùng tin trang khác — không xin";
          return d.lich ? `Xin index ngày ${d.lich}` : "Xin index";
        };
        const nut = (on: boolean) => `rounded-full px-3 py-1.5 text-[13px] font-medium ${on ? "bg-cvr-ink text-white" : "border border-cvr-line text-cvr-body hover:border-cvr-ink"}`;
        return (
          <div className="rounded-2xl border border-cvr-line bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="mr-auto text-base font-semibold text-cvr-ink">Kế hoạch từ khoá <span className="text-sm font-normal text-cvr-muted">· {ds.length} trang</span></h2>
              <select value={kv} onChange={(e) => setKv(e.target.value)} className="rounded-full border border-cvr-line px-3 py-1.5 text-sm">
                <option value="">8 tỉnh thành</option>
                {(khung?.tinh.map((t) => t.ten) ?? TINH_8).map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <select value={lh} onChange={(e) => setLh(e.target.value)} className="rounded-full border border-cvr-line px-3 py-1.5 text-sm">
                <option value="">Mọi loại hình</option>
                {/* thứ tự = cấu trúc: loại hình tổng trước, loại con sau */}
                {[...new Set([...(khung ? [...khung.loai.ban, ...khung.loai.thue].sort((a, b) => Number(b.tong) - Number(a.tong)).map((x) => x.ten) : []), ...td.dong.filter((d) => d.trongBang).map((d) => d.cauTruc?.loai || d.loaiHinh || "")])]
                  .filter((t) => t && td.dong.some((d) => d.trongBang && (d.cauTruc?.loai || d.loaiHinh) === t)).map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <div className="flex rounded-full bg-cvr-surface p-1 text-sm">
                {([["", "Tất cả"], ["ban", "Mua bán"], ["thue", "Cho thuê"]] as const).map(([k, t]) => (
                  <button key={k} type="button" onClick={() => setMuc(k)} className={`rounded-full px-4 py-1.5 font-medium ${muc === k ? "bg-cvr-ink text-white" : "text-cvr-muted"}`}>{t}</button>
                ))}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {LOC.map(([k, t]) => (
                <button key={k} type="button" onClick={() => setLoc(k)} className={nut(loc === k)}>
                  {t} <span className={loc === k ? "text-white/70" : "text-cvr-faint"}>{dem(k)}</span>
                </button>
              ))}
              <input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm câu, link…" className="ml-auto w-48 rounded-lg border border-cvr-line px-3 py-1.5 text-sm" />
              {gon8 && khung && <button type="button" onClick={() => setThemTrang((x) => !x)} className="rounded-lg bg-cvr-ink px-3 py-1.5 text-sm font-semibold text-white">+ Thêm trang</button>}
            </div>
            {gon8 && <p className="mt-2 text-xs text-cvr-muted">Xếp theo cấu trúc web: Tỉnh → Mua bán / Cho thuê → Nhà đất (tổng: /mua-ban/&lt;tỉnh&gt;) → Nhà + các loại nhà → Đất + các loại đất → Căn hộ chung cư → loại hình khác → trong mỗi loại: trang lõi → thành phố → phường/xã → dự án → đặc điểm. Phường/xã chỉ cho loại hình cha (Nhà đất · Nhà · Đất · Căn hộ chung cư). Mỗi trang một URL, một Title, một nhóm từ khoá riêng.</p>}
            {themTrang && khung && <ThemTrang khung={khung} xong={() => { setThemTrang(false); napHienTai(); }} />}
            <div className="mt-3 overflow-x-auto">
              <table className={`w-full text-sm ${gon8 ? "table-fixed" : "min-w-[860px]"}`}>
                {gon8 && (
                  <colgroup>
                    <col className="w-[108px]" /><col /><col className="w-[270px]" /><col className="w-[116px]" />

                  </colgroup>
                )}
                <thead>
                  <tr className="border-b border-cvr-line text-left text-xs text-cvr-muted">
                    {gon8 ? (<>
                      <th className="px-3 py-2.5">Tỉnh · Mục đích · Loại hình</th><th className="px-3 py-2.5">Từ khoá (Seed · Longtail)</th>
                      <th className="px-3 py-2.5">Title Google · URL</th><th className="px-2 py-2.5">Index · Ngày · Hạng</th>
                    </>) : (<>
                    <th className="py-2 pr-2">Khu vực</th><th className="py-2 pr-2">Câu · trang</th><th className="py-2 pr-2 text-right">Tin</th>
                    <th className="py-2 pr-2">Index</th><th className="py-2 pr-2">Hạng</th><th className="py-2">Cần làm</th>
                    </>)}
                  </tr>
                </thead>
                <tbody>
                  {hien.slice(0, gon8 ? 6000 : 400).map((d, i, a) => gon8 ? (
                    <Fragment key={i}>
                    {(i === 0 || nhomCua(a[i - 1]) !== nhomCua(d)) && (
                      <tr className="bg-cvr-surface"><td colSpan={4} className="px-3 py-2.5 text-[13px] font-semibold text-cvr-ink">{nhomCua(d)}
                        {khung && <button type="button" onClick={() => setThemNhom((x) => x === `${i}` ? null : `${i}`)} className="ml-3 rounded border border-cvr-line bg-white px-2 py-0.5 text-xs font-semibold text-cvr-ink">+ Thêm trang vào nhóm này</button>}
                        {themNhom === `${i}` && khung && <ThemTrang khung={khung} mau={d.trang} xong={() => { setThemNhom(null); napHienTai(); }} />}</td></tr>
                    )}
                    <tr className="border-b border-cvr-line/60 align-top">
                      {/* Tỉnh thành · Mục đích · Loại hình sửa tại chỗ (vào bản nháp) */}
                      <td className="space-y-1 px-1 py-3 text-cvr-body"><OSua v={d.khuVuc ?? ""} luu={async (x) => { if ((await vaNhap({ trang: d.trang, sua: { khuVuc: x } })).ok) napHienTai(); }} />
                      <select value={d.mucTen ?? ""} onChange={async (e) => { const x = e.target.value; if ((await vaNhap({ trang: d.trang, sua: { muc: x } })).ok) napHienTai(); }}
                        className="w-full rounded border border-transparent bg-transparent py-0.5 text-sm hover:border-cvr-line">{[...new Set([d.mucTen ?? "", "Mua bán", "Cho thuê", "Dự án", "Thị trường", "Tin tức"])].map((x) => <option key={x}>{x}</option>)}</select>
                      <OSua v={d.loaiHinh ?? ""} luu={async (x) => { if ((await vaNhap({ trang: d.trang, sua: { loaiHinh: x } })).ok) napHienTai(); }} /></td>
                      {/* SEED và LONGTAIL hai cột riêng (anh 04/12/2026: "phải rõ ra nhóm seed, longtail"); × bớt câu, ô dưới thêm câu — vào bản nháp */}
                      <td className="px-3 py-3 leading-relaxed">{d.trang && <><div className="mb-0.5 text-[11px] font-semibold tracking-wide text-cvr-muted">SEED</div><DsCau s={d.tuKhoa} bo={async (c) => { if ((await vaNhap({ trang: d.trang, bo: c })).ok) doiDong(d.trang, (y) => ({ ...y, tuKhoa: (y.tuKhoa ?? "").split("\n").filter((z) => z.trim().toLowerCase() !== c.toLowerCase()).join("\n") })); }} />
                        <ThemCau trang={d.trang} nhom="seed" xong={(j) => { boChuyen(j.chuyen); doiDong(d.trang, (y) => ({ ...y, tuKhoa: j.loi ?? y.tuKhoa })); }} /></>}
                      {d.trang && <><div className="mb-0.5 mt-3 border-t border-cvr-line pt-2 text-[11px] font-semibold tracking-wide text-cvr-muted">LONGTAIL</div><DsCau s={d.longtail ?? ""} bo={async (c) => { if ((await vaNhap({ trang: d.trang, bo: c })).ok) doiDong(d.trang, (y) => ({ ...y, longtail: (y.longtail ?? "").split("\n").filter((z) => z.trim().toLowerCase() !== c.toLowerCase()).join("\n") })); }} />
                        <ThemCau trang={d.trang} nhom="longtail" xong={(j) => { boChuyen(j.chuyen); doiDong(d.trang, (y) => ({ ...y, longtail: j.longtail ?? y.longtail })); }} /></>}</td>
                      <td className="px-2 py-3 font-medium leading-snug text-cvr-ink"><OSua nhieuDong v={d.title || ""} luu={async (x) => { const j = await vaNhap({ trang: d.trang, sua: { title: x } }); if (j.ok) doiDong(d.trang, (y) => ({ ...y, title: x, lech: j.lech?.length ? j.lech : undefined })); }} />
                        {d.tieuDeWeb && d.title && d.tieuDeWeb !== d.title && <div className="mt-1 px-1 text-[11px] font-normal text-amber-700">Web đang: {d.tieuDeWeb}</div>}
                        {/* TITLE KHỚP URL (10/12/2026): tin trên trang do URL lọc — Title phải nói đúng thứ URL ra, khách bấm từ Google mới thấy đúng */}
                        {d.lech && <div className="mt-1 px-1 text-[11px] font-normal text-red-700">Title lệch URL: {d.lech.join(" · ")}</div>}
                      <div className="mt-2 text-xs font-normal [overflow-wrap:anywhere]"><OSua nhieuDong v={d.trang} cls="text-cvr-blue" luu={async (x) => { if ((await vaNhap({ trang: d.trang, sua: { url: x } })).ok) napHienTai(); }} />
                        {d.cauTruc?.sai && <div className="px-1 text-[11px] text-red-700">URL sai cấu trúc web (trang 404) — sửa URL, hoặc xoá dòng rồi thêm lại bằng “+ Thêm trang”</div>}
                        <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 px-1">{d.cauTruc && <span className="text-cvr-faint">{d.cauTruc.kieu}</span>}
                        <a href={d.trang} target="_blank" rel="noreferrer" className="text-cvr-muted hover:underline">Mở trang</a>
                        <button type="button" className="text-cvr-faint hover:text-red-600" onClick={async () => { if (confirm(`Xoá trang ${d.trang} khỏi kế hoạch?`) && (await vaNhap({ trang: d.trang, xoa: true })).ok) doiDong(d.trang, () => null); }}>Xoá</button>
                        {khung && <button type="button" className="text-cvr-ink hover:underline" onClick={() => setThemNhom((x) => x === `d-${i}` ? null : `d-${i}`)}>+ Thêm trang cùng nhóm</button>}</div></div></td>
                      {/* 1 URL = 1 dòng: trạng thái index ghi theo URL, mọi câu trong dòng cùng trạng thái (anh 04/12/2026) — Chưa xin → Đã xin → Đã index */}
                      <td className="px-2 py-3 text-xs font-semibold">{!d.trang ? <span className="text-cvr-faint">—</span> : (
                        <select value={d.daIndex ? "da-co" : d.xin ? "da-xin" : ""} onChange={(e) => ghiIndex(d.trang, e.target.value as "" | "da-xin" | "da-co")}
                          className={`w-full rounded border border-cvr-line bg-white px-1 py-1 text-xs font-semibold ${d.daIndex ? "text-emerald-700" : d.xin ? "text-amber-700" : "text-cvr-muted"}`}>
                          <option value="">Chưa xin</option><option value="da-xin">Đã xin</option><option value="da-co">Đã index</option>
                        </select>)}
                      <div className="mt-1.5 whitespace-nowrap px-1 text-xs tabular-nums text-cvr-body">{d.daIndex ? (d.ngayIndex ? ngayVn(d.ngayIndex) : "") : d.xin ? ngayVn(d.xin) : ""}</div>
                      <div className="mt-1 px-1 text-xs">{d.hang ? <span className={d.top ? "font-semibold text-emerald-700" : "text-cvr-body"}>{d.hang}</span> : <span className="text-cvr-faint">—</span>}</div>
                      {/* trang có mở cho Google chưa (cùng cổng sitemap): mở thì xin index được; chưa mở thì lý do ngắn */}
                      {d.trang && <div className={`mt-1 px-1 text-[11px] font-normal leading-snug ${d.duChuan || d.trang.split("/").length <= 3 ? "text-emerald-700" : "text-amber-700"}`}>
                        {d.duChuan || d.trang.split("/").length <= 3 ? `Mở cho Google · ${d.soTin} tin` : ((d.thieu ?? []).find((t) => /tin|Trùng/i.test(t)) ?? "Chưa mở cho Google")}</div>}</td>
                    </tr>
                    {themNhom === `d-${i}` && khung && <tr><td colSpan={4} className="px-2 pb-3"><ThemTrang khung={khung} mau={d.trang} xong={() => { setThemNhom(null); napHienTai(); }} /></td></tr>}
                    </Fragment>
                  ) : (
                    <tr key={d.trang || d.longtail} className="border-b border-cvr-line/60 align-top">
                      <td className="py-2 pr-2 text-cvr-body">{d.khuVuc || d.tinh}</td>
                      <td className="py-2 pr-2">
                        {d.cau.map((c) => d.trang ? <a key={c} href={d.trang} target="_blank" rel="noreferrer" className="block font-medium text-cvr-blue hover:underline">{c}</a> : <div key={c} className="font-medium text-cvr-ink">{c}</div>)}
                        {d.trang ? <a href={d.trang} target="_blank" rel="noreferrer" className="text-xs text-cvr-muted hover:underline">https://coastalland.vn{d.trang}</a> : <span className="text-xs text-cvr-faint">chưa có trang</span>}
                      </td>
                      <td className="py-2 pr-2 text-right tabular-nums">{d.soTin}</td>
                      <td className="py-2 pr-2">{!d.trang ? <span className="text-cvr-faint">—</span> : d.daIndex ? <span className="font-medium text-emerald-700">Đã index</span> : <span className="font-medium text-amber-700">Chưa index</span>}</td>
                      <td className="py-2 pr-2 text-xs">{d.top ? <span className="font-semibold text-emerald-700">{d.hang}</span> : <span className="text-cvr-faint">{d.hang || "—"}</span>}</td>
                      <td className="py-2 text-xs text-cvr-body">{canLam(d)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!hien.length && <p className="py-4 text-center text-sm text-cvr-muted">Không có dòng nào.</p>}
              {hien.length > (gon8 ? 6000 : 400) && <p className="py-3 text-center text-xs text-cvr-muted">Đang hiện {gon8 ? 6000 : 400} / {hien.length} dòng — gõ ô tìm để thu hẹp.</p>}
            </div>
          </div>
        );
      })()}

      {hienTai && (
        <details className="rounded-2xl border border-cvr-line bg-white p-4 shadow-sm sm:p-5">
          <summary className="cursor-pointer text-sm text-cvr-muted">
            Lần nạp tệp gần nhất · {hienTai.capNhat ? new Date(hienTai.capNhat).toLocaleString("vi-VN") : ""} (bấm xem tiêu đề trang theo tệp)
          </summary>
          <div className="mt-3"><Bang kq={hienTai} /></div>
        </details>
      )}
    </div>
  );
}

// Thêm câu từ khoá cho trang ngay trên Admin (anh 03/12/2026)
function ThemCau({ trang, nhom, xong }: { trang: string; nhom: "seed" | "longtail"; xong: (j: { loi?: string; longtail?: string; chuyen?: { cau: string; trang: string }[] }) => void }) {
  const [v, setV] = useState(""); const [dang, setDang] = useState(false);
  type Kq = { ok?: boolean; message?: string; them?: number; loi?: string; longtail?: string; trung?: { cau: string; trang: string }[]; chuyen?: { cau: string; trang: string }[]; trungTrang?: string[] };
  const goi = async (them: string, chuyen?: boolean): Promise<Kq> =>
    (await fetch("/api/admin/tu-khoa-loi", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ trang, them, nhom, chuyen }) })).json().catch(() => ({}));
  const ds = (x?: { cau: string; trang: string }[]) => (x ?? []).slice(0, 12).map((y) => `"${y.cau}" — ${y.trang}`).join("\n");
  const gui = async () => {
    if (!v.trim() || dang) return; setDang(true);
    const j = await goi(v);
    if (j.ok) { xong(j); setV(""); }
    if (j.trungTrang?.length) alert(`${j.trungTrang.length} câu đã có trong trang này (cùng nghĩa) — không thêm:\n${j.trungTrang.slice(0, 12).join("\n")}`);
    // câu đã thuộc trang khác: hỏi CHUYỂN sang trang này (anh 10/12/2026: "thêm cũng không được, xoá cũng không xong thì làm sao")
    const tr = j.trung ?? [];
    if (tr.length && confirm(`${j.ok ? `Đã thêm ${j.them ?? 0} câu.\n\n` : ""}${tr.length} câu đang ở trang khác:\n${ds(tr)}\n\nChuyển sang trang này (bỏ ở trang kia)?`)) {
      const j2 = await goi(tr.map((x) => x.cau).join("\n"), true);
      if (j2.ok) { xong(j2); setV(""); if (j2.trung?.length) alert(`${j2.trung.length} câu không chuyển được — là tiêu đề trang trên web:\n${ds(j2.trung)}`); }
      else alert(j2.message || "Không lưu được");
    } else if (!j.ok && !tr.length) alert(j.message || "Không lưu được");
    setDang(false);
  };
  return (
    // Ô nhiều dòng (anh 05/12/2026: "thêm nhiều câu Seed, Longtail một lần"): dán nhiều dòng là giữ nguyên từng dòng, mỗi dòng một câu;
    // Enter = xuống dòng (gõ nhiều câu), bấm nút "Thêm" hoặc Ctrl+Enter = thêm hết. Máy chủ tách theo dòng / ";" / ô Excel.
    <div className="mt-2">
      <textarea value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); gui(); } }}
        rows={Math.min(8, Math.max(1, v.split("\n").length))}
        placeholder={nhom === "seed" ? "+ Thêm Seed — mỗi dòng một câu" : "+ Thêm Longtail — mỗi dòng một câu"} disabled={dang}
        className="block w-full resize-y rounded-md border border-dashed border-cvr-line px-2 py-1 text-xs placeholder:text-cvr-faint focus:border-cvr-ink focus:outline-none" />
      {v.trim() && <button type="button" onClick={gui} disabled={dang} className="mt-1 rounded bg-cvr-ink px-2 py-0.5 text-xs font-semibold text-white">{dang ? "Đang thêm…" : `Thêm ${v.split(/[\r\n;\t]+/).filter((x) => x.trim()).length} câu`}</button>}
    </div>
  );
}

// Dán link Google đã index → ghi "Đã index" (anh 03/12/2026: "có chỗ để tao dán link vào là đã index")
function DanDaIndex({ xong }: { xong: () => void }) {
  const [v, setV] = useState(""); const [dang, setDang] = useState(false); const [bao, setBao] = useState("");
  const gui = async () => {
    const ds = [...new Set(v.split(/\s+/).map((x) => x.trim()).filter(Boolean).map((x) => { try { return new URL(x, "https://coastalland.vn").pathname.replace(/\/$/, "") || "/"; } catch { return ""; } }).filter((x) => x.startsWith("/")))];
    if (!ds.length) return; setDang(true); let ok = 0;
    for (const duong of ds) { const j = await (await fetch("/api/admin/xin-index", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ duong, kq: "da-co" }) })).json().catch(() => ({})); if (j.ok) ok++; }
    setDang(false); setBao(`Đã ghi ${ok}/${ds.length} trang đã index`); setV(""); xong();
  };
  return (
    <div className="rounded-2xl border border-cvr-line bg-white p-4 shadow-sm sm:p-5">
      <h2 className="text-base font-semibold text-cvr-ink">Link đã index</h2>
      <textarea value={v} onChange={(e) => setV(e.target.value)} rows={3} placeholder="Dán link, mỗi dòng một link"
        className="mt-3 w-full rounded-lg border border-cvr-line px-3 py-2 text-sm focus:border-cvr-ink focus:outline-none" />
      <div className="mt-2 flex items-center gap-3">
        <button type="button" onClick={gui} disabled={dang || !v.trim()} className="rounded-lg bg-cvr-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Ghi đã index</button>
        {bao && <span className="text-sm text-emerald-700">{bao}</span>}
      </div>
    </div>
  );
}

// CÂU TRÙNG GIỮA CÁC TRANG (anh 10/12/2026: "mỗi trang có nhóm từ khoá riêng, title riêng, URL riêng — không trùng" · "câu từ khoá trên
// Google Planner có câu không dấu — chống trùng"): so như Google hiểu (không dấu = có dấu). Mỗi câu chỉ giữ ở MỘT trang: bấm "Giữ ở đây"
// → câu bị bỏ ở các trang còn lại (vào bản nháp, Duyệt mới lên web). "Giữ theo gợi ý": mọi câu có trang gợi ý (trang có đường dẫn khớp
// câu nhất) — câu dính trang đang top không tự bỏ, anh chọn tay. Câu trùng MỚI (thêm tay, nạp tệp) bị chặn ở bước Duyệt.
function CauTrung({ trung, doi, nap }: { trung: Trung; doi: (t: Trung) => void; nap: () => void }) {
  const [tim, setTim] = useState(""); const [dang, setDang] = useState(false); const [bao, setBao] = useState("");
  const bo = (x: string) => x.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");
  const tuGiu = trung.cau.filter((g) => g.goiY).length;
  const hien = trung.cau.filter((g) => !tim || bo(`${g.cau} ${g.trang.join(" ")}`).includes(bo(tim)));
  const giu = async (cau: string, trang: string) => {
    const j = await vaNhap({ giu: { cau, trang } });
    if (j.ok) doi({ ...trung, cau: trung.cau.filter((g) => g.cau !== cau) });
  };
  const giuGoiY = async () => {
    if (!confirm(`Giữ ${tuGiu} câu ở trang gợi ý, bỏ ở các trang còn lại? (vào bản nháp — Duyệt mới lên web)`)) return;
    setDang(true); const j = await vaNhap({ giuGoiY: true }); setDang(false);
    if (j.ok) { setBao(`Đã giữ ${j.cau ?? 0} câu ở trang gợi ý · bỏ ${j.boO ?? 0} lượt ở trang khác${j.boQua ? ` · ${j.boQua} câu dính trang top để anh chọn tay` : ""}. Bấm Duyệt để lên web.`); nap(); }
  };
  return (
    <details className="rounded-2xl border border-amber-300 bg-white p-4 shadow-sm sm:p-5">
      <summary className="cursor-pointer text-base font-semibold text-cvr-ink">
        Câu trùng giữa các trang <span className="text-sm font-normal text-cvr-muted">· {trung.cau.length} câu{trung.title.length ? ` · ${trung.title.length} Title trùng` : ""} — mỗi câu chỉ thuộc một trang</span>
      </summary>
      <p className="mt-2 text-xs text-cvr-muted">So như Google hiểu: không dấu = có dấu, không phân biệt hoa thường. Bấm <b>Giữ ở đây</b> — câu bị bỏ ở các trang còn lại (vào bản nháp). Câu trùng mới không Duyệt được.</p>
      {trung.title.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm">{trung.title.map((g) => <li key={g.title} className="text-red-700">Title &quot;{g.title}&quot; ở {g.trang.join(" · ")} — sửa Title một trang cho khác</li>)}</ul>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {tuGiu > 0 && <button type="button" disabled={dang} onClick={giuGoiY} className="rounded-lg bg-cvr-ink px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50">{dang ? "Đang giữ…" : `Giữ theo gợi ý (${tuGiu} câu)`}</button>}
        <input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm câu, link…" className="ml-auto w-56 rounded-lg border border-cvr-line px-3 py-1.5 text-sm" />
      </div>
      {bao && <p className="mt-2 text-sm text-emerald-700">{bao}</p>}
      <ul className="mt-3 max-h-[520px] divide-y divide-cvr-line/60 overflow-y-auto text-sm">
        {hien.slice(0, 200).map((g) => (
          <li key={g.cau} className="py-2">
            <div className="font-medium text-cvr-ink">{g.cau}</div>
            <div className="mt-1 space-y-0.5">
              {g.trang.map((t) => (
                <div key={t} className="flex flex-wrap items-center gap-2 text-xs">
                  <a href={t} target="_blank" rel="noreferrer" className="text-cvr-blue hover:underline [overflow-wrap:anywhere]">{t}</a>
                  {t === g.goiY && <span className="rounded bg-emerald-50 px-1.5 text-emerald-700">gợi ý</span>}
                  {g.top.includes(t) && <span className="rounded bg-amber-50 px-1.5 text-amber-700">đang top</span>}
                  <button type="button" onClick={() => giu(g.cau, t)} className="rounded border border-cvr-line px-1.5 py-0.5 font-semibold text-cvr-ink hover:border-cvr-ink">Giữ ở đây</button>
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {hien.length > 200 && <p className="pt-2 text-center text-xs text-cvr-muted">Đang hiện 200 / {hien.length} câu — gõ ô tìm để thu hẹp.</p>}
    </details>
  );
}

// THÊM TRANG THEO CẤU TRÚC CHUẨN (anh 10/12/2026: "tôi là người thêm nhóm từ khoá — bạn chỉ cấu trúc chuẩn để tôi tự thêm"): chọn
// 1. Mục đích → 2. Loại hình (TỔNG: Nhà đất · Nhà · Đất · Căn hộ chung cư — có thành phố nổi tiếng, phường/xã · CON: theo chuẩn web)
// → 3. Tỉnh → 4. Nơi (thành phố / phường, xã / dự án) → 5. Đặc điểm (theo nhóm: Giá · Vị trí, view · Nhà, căn · Pháp lý, người bán).
// URL dựng đúng luật đọc đường dẫn của web — ô Đặc điểm chỉ hiện mục ghép được với Loại hình + Nơi đang chọn. Máy chủ mở thử URL trước
// khi nhận (404 = sai cấu trúc → không thêm) và chặn câu / Title đã thuộc trang khác. Khung chọn lấy từ máy chủ (src/lib/cauTrucTrang.ts).
const TINH_8 = ["Đà Nẵng", "Huế", "Quảng Trị", "Quảng Ngãi", "Gia Lai", "Khánh Hòa", "Đắk Lắk", "Lâm Đồng"];
const slugVi = (x: string) => x.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
function ThemTrang({ khung, xong, mau }: { khung: Khung; xong: () => void; mau?: string }) {
  // Thêm tại nhóm có sẵn: Mục đích · Loại hình · Tỉnh điền sẵn theo URL của dòng đó
  const [v, setV] = useState(() => {
    const p = (mau ?? "").split("/").filter(Boolean);
    const muc: "ban" | "thue" = p[0] === "cho-thue" ? "thue" : "ban";
    const laTinh = (s?: string) => khung.tinh.some((t) => t.slug === s);
    const loai = p[1] && !laTinh(p[1]) && khung.loai[muc].some((x) => x.slug === p[1]) ? p[1] : "";
    const tinh = loai ? p[2] : p[1];
    return { muc, loai, tinh: tinh && laTinh(tinh) ? tinh : khung.tinh[0].slug, noi: "", duAn: "", dd: "", title: "", seed: "", longtail: "" };
  });
  const [urlTay, setUrlTay] = useState<string | null>(null);
  const [kq, setKq] = useState<{ ok?: boolean; tt?: string; nhan?: string; tieuDeWeb?: string; lech?: string[] } | null>(null);
  const [dang, setDang] = useState(false);
  const dsLoai = khung.loai[v.muc];
  const L = dsLoai.find((x) => x.slug === v.loai) ?? dsLoai[0];
  const T = khung.tinh.find((t) => t.slug === v.tinh) ?? khung.tinh[0];
  const laNhaDat = !L.slug;
  const noi = laNhaDat && v.noi === "@du-an" ? "" : v.noi; // dự án chỉ đi với loại hình
  const laTP = T.thanhPho.some((t) => t.slug === noi);
  // đặc điểm ghép được với Loại hình + Nơi đang chọn — đúng luật web: có loại hình thì sau tỉnh chỉ MỘT đuôi (nơi HOẶC đặc điểm);
  // Nhà đất ghép được thành phố + đặc điểm; phòng ngủ chỉ loại có phòng ngủ; pháp lý chỉ khi có loại hình; nhà kiệt, hẻm chỉ Nhà đất
  const hop = (d: DdK) => d.chiPhongNgu ? !laNhaDat && L.phongNgu && !noi : d.chiNhaDat ? laNhaDat && !noi : d.chiLoai ? !laNhaDat && !noi : !noi || (laNhaDat && laTP && d.quaThanhPho);
  const dsDd = khung.dacDiem[v.muc].filter(hop);
  const dd = dsDd.find((d) => d.slug === v.dd);
  const noiSlug = noi === "@du-an" ? slugVi(v.duAn) : noi;
  const urlDung = ["", v.muc === "thue" ? "cho-thue" : "mua-ban", L.slug, T.slug, noiSlug, dd?.slug ?? ""].filter((x, i) => i === 0 || x).join("/");
  const url = urlTay ?? urlDung;
  const dat = (k: keyof typeof v, x: string) => { setV({ ...v, [k]: x }); setUrlTay(null); setKq(null); };
  // Kiểm URL trên web + Title đang gõ có nói đúng thứ URL lọc ra không (khách bấm Title trên Google phải thấy đúng tin)
  const kiem = async (u = url) => { const j = await (await fetch(`/api/admin/tu-khoa-loi?kiem=${encodeURIComponent(u)}&title=${encodeURIComponent(v.title)}`)).json().catch(() => ({ ok: true, nhan: "Chưa kiểm được" })); setKq(j); return j; };
  const gui = async () => {
    // MỘT TRANG = URL + TITLE + NHÓM TỪ KHOÁ (anh 10/12/2026: "nhóm từ khoá đi bởi Trang - Title Google - URL phải đồng nhất")
    // Title / Seed để trống được — anh điền sau (anh 10/12/2026: "để trống từ khoá tôi điền vào" · "cái gì cũng chặn thì sao mà làm")
    if (noi === "@du-an" && !noiSlug) { alert("Gõ tên dự án"); return; }
    setDang(true);
    const k = await kiem();
    // URL chưa có trên web (404) vẫn thêm — chữ báo đã hiện ở form (anh 10/12/2026 22:50: "tao mở trang nào là PHẢI được")
    // Title lệch URL: chỉ hiện chữ ở form, không hỏi, không dừng (anh 10/12/2026: "cấm chặn dưới mọi hình thức")
    const j = await vaNhap({ themDong: { khuVuc: T.ten, muc: v.muc === "thue" ? "Cho thuê" : "Mua bán", loaiHinh: L.ten.split(" › ").pop(), title: v.title, url, seed: v.seed, longtail: v.longtail } });
    setDang(false);
    // trùng là chặn ngay: câu đã thuộc trang khác không thêm — báo câu + trang đang chứa; Title cùng nghĩa trang khác chỉ báo
    const jt = j as { ok?: boolean; gop?: boolean; trung?: { cau: string; trang: string }[]; titleTrung?: string; trungTrang?: string[] };
    if (jt.ok && (jt.gop || jt.trung?.length || jt.titleTrung || jt.trungTrang?.length)) alert([jt.gop ? `URL ${url} đã có — đã thêm câu vào trang đó.` : `Đã thêm trang ${url}.`,
      jt.trung?.length ? `${jt.trung.length} câu KHÔNG thêm — trùng câu đã thuộc trang khác:\n${jt.trung.slice(0, 12).map((x) => `"${x.cau}" — ${x.trang}`).join("\n")}` : "",
      jt.trungTrang?.length ? `${jt.trungTrang.length} câu trùng trong trang (cùng nghĩa) — không thêm:\n${jt.trungTrang.slice(0, 12).join("\n")}` : "",
      jt.titleTrung ? `Title cùng nghĩa với trang ${jt.titleTrung} — nên sửa cho khác.` : ""].filter(Boolean).join("\n\n"));
    if (j.ok) xong();
  };
  const hop1 = "mt-1 w-full rounded-lg border border-cvr-line bg-white px-2 py-1.5 text-sm text-cvr-ink";
  const o = (k: "title" | "seed" | "longtail", nhan: string) => (
    <label className="block text-xs text-cvr-muted sm:col-span-2">{nhan}
      <textarea value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} rows={k === "title" ? 2 : 3} placeholder={k === "title" ? "Nguyên văn Title Google — khác mọi trang khác" : "Mỗi dòng một câu — câu đã thuộc trang khác sẽ bị chặn"} className={hop1} />
    </label>
  );
  const nhomDd = [...new Set(dsDd.map((d) => d.nhom))];
  return (
    <div className="mt-3 grid gap-3 rounded-xl border border-cvr-line bg-cvr-surface p-3 sm:grid-cols-5">
      <label className="block text-xs text-cvr-muted">1. Mục đích
        <select value={v.muc} onChange={(e) => dat("muc", e.target.value)} className={hop1}><option value="ban">Mua bán</option><option value="thue">Cho thuê</option></select>
      </label>
      <label className="block text-xs text-cvr-muted">2. Loại hình
        <select value={L.slug} onChange={(e) => dat("loai", e.target.value)} className={hop1}>
          <optgroup label="Loại hình tổng (có thành phố, phường/xã)">{dsLoai.filter((x) => x.tong).map((x) => <option key={x.slug} value={x.slug}>{x.ten}</option>)}</optgroup>
          <optgroup label="Loại hình con">{dsLoai.filter((x) => !x.tong).map((x) => <option key={x.slug} value={x.slug}>{x.ten}</option>)}</optgroup>
        </select>
      </label>
      <label className="block text-xs text-cvr-muted">3. Tỉnh thành
        <select value={T.slug} onChange={(e) => setV({ ...v, tinh: e.target.value, noi: "", duAn: "" })} className={hop1}>{khung.tinh.map((t) => <option key={t.slug} value={t.slug}>{t.ten}</option>)}</select>
      </label>
      <label className="block text-xs text-cvr-muted">4. Nơi
        <select value={noi} onChange={(e) => dat("noi", e.target.value)} className={hop1}>
          <option value="">— Cả tỉnh —</option>
          {/* chỉ loại hình cha (Nhà đất · Nhà · Đất · Căn hộ chung cư) xếp theo khu vực — anh 10/12/2026: "chỉ có loại hình cha là xếp theo phường xã" */}
          {L.tong && T.thanhPho.length > 0 && <optgroup label="Thành phố nổi tiếng">{T.thanhPho.map((t) => <option key={t.slug} value={t.slug}>{t.ten}</option>)}</optgroup>}
          {L.tong && <optgroup label="Phường / xã">{T.phuong.map((t) => <option key={t.slug} value={t.slug}>{t.ten}</option>)}</optgroup>}
          {!laNhaDat && <optgroup label="Dự án"><option value="@du-an">Dự án (gõ tên)…</option></optgroup>}
        </select>
        {noi === "@du-an" && <input value={v.duAn} onChange={(e) => dat("duAn", e.target.value)} placeholder="Tên dự án, vd Sun Cosmo" className={hop1} />}
      </label>
      <label className="block text-xs text-cvr-muted">5. Đặc điểm
        <select value={dd?.slug ?? ""} onChange={(e) => dat("dd", e.target.value)} className={hop1} disabled={!dsDd.length}>
          <option value="">— Không —</option>
          {nhomDd.map((n) => <optgroup key={n} label={n}>{dsDd.filter((d) => d.nhom === n).map((d) => <option key={d.slug} value={d.slug}>{d.ten}</option>)}</optgroup>)}
        </select>
        {noi && !dsDd.length && <span className="mt-1 block">Đã chọn Nơi → trang không thêm đặc điểm</span>}
      </label>
      <label className="block text-xs text-cvr-muted sm:col-span-5">URL (tự dựng theo 1–5; sửa tay được)
        <div className="mt-1 flex gap-2">
          <input value={url} onChange={(e) => { setUrlTay(e.target.value); setKq(null); }} className="w-full rounded-lg border border-cvr-line px-2 py-1.5 font-mono text-sm text-cvr-ink" />
          <button type="button" onClick={() => kiem()} className="shrink-0 rounded-lg border border-cvr-line bg-white px-3 text-sm font-semibold text-cvr-ink">Kiểm URL</button>
          <a href={url} target="_blank" rel="noreferrer" className="shrink-0 rounded-lg border border-cvr-line bg-white px-3 py-1.5 text-sm text-cvr-ink">Mở</a>
        </div>
        {kq && <span className={`mt-1 block ${kq.ok === false ? "text-red-700" : kq.tt === "cha" ? "text-amber-700" : "text-green-700"}`}>{kq.nhan}
          {kq.tieuDeWeb && !v.title && <button type="button" onClick={() => setV({ ...v, title: kq.tieuDeWeb ?? "" })} className="ml-2 rounded border border-cvr-line bg-white px-1.5 text-cvr-ink">Dùng Title web</button>}</span>}
        {kq?.lech && kq.lech.length > 0 && <span className="mt-1 block text-red-700">Title lệch URL: {kq.lech.join(" · ")}</span>}
      </label>
      {o("title", "Title Google")}{o("seed", "Seed")}{o("longtail", "Longtail")}
      <div className="flex items-end sm:col-span-5"><button type="button" disabled={dang} onClick={gui} className="rounded-lg bg-cvr-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{dang ? "Đang kiểm URL…" : "Thêm vào bản nháp"}</button></div>
    </div>
  );
}
