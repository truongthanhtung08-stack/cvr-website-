"use client";

import { Fragment, useEffect, useState } from "react";

// ADMIN → TỪ KHOÁ LÕI (anh 09/11/2026): chỉnh HE-THONG-TU-KHOA.xlsx (sheet "Từ khoá lõi", cột "Lên web" = x) → lưu → tải lên đây
// → web tự đổi tiêu đề, H1, mô tả trang lõi + trang con, không cần Push. Luật đọc + luật an toàn: src/lib/tuKhoaLoiDoc.ts.
type KetQua = { doi: { trang: string; cu: string; moi: string }[]; giu: string[]; soDong: number };
type HienTai = KetQua & { tenTep?: string; capNhat?: string };
type DongTheoDoi = { trang: string; muc: "ban" | "thue"; tinh: string; tang: string; tuKhoa: string; soTin: number; duChuan: boolean; trongBang: boolean; daIndex: boolean; xin: string | null; ngayIndex?: string | null;
  loTrinh?: string; title?: string; mucTen?: string; tieuDeWeb?: string; longtail?: string; dacDiem?: string; nhom?: string; google?: number; coTrang?: boolean; chon?: boolean; noiToi?: boolean; thieu?: string[]; khuVuc?: string; loaiHinh?: string; loiGoc?: string; hang?: string; top?: boolean; lich?: string };
type TheoDoi = { nguong: number; dong: DongTheoDoi[] };
type Nhap = { capNhat?: string; tenTep?: string; ds: { trang: string; viec: string }[]; loiDoi: boolean };
// Mọi sửa trên bảng ghi vào BẢN NHÁP — bấm "Duyệt — đưa lên web" mới lên web (anh 04/12/2026)
const vaNhap = async (body: Record<string, unknown>) => {
  const j = await (await fetch("/api/admin/tu-khoa-loi", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json().catch(() => ({ message: "Không gửi được" }));
  if (!j.ok) alert(j.message || "Không lưu được");
  return j as { ok?: boolean; loi?: string; longtail?: string };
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
  ["chua-xin", "Chưa xin"], ["da-xin", "Đã xin"], ["da-index", "Đã index"], ["top", "Đang top"], ["it-tin", "Thiếu tin"], ["tat-ca", "Tất cả"],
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
  // sửa một dòng trong bảng (theo URL) ngay trên màn hình sau khi nháp lưu xong
  const doiDong = (trang: string, f: (d: DongTheoDoi) => DongTheoDoi | null) => {
    setCoSua(true);
    setTd((t) => t && { ...t, dong: t.dong.flatMap((d) => (d.trang === trang && d.tang === "Trang" ? (f(d) ?? []) : [d])) });
  };
  const duyet = async (lenWeb: boolean) => {
    if (lenWeb && !confirm("Đưa bản nháp lên web?")) return;
    if (!lenWeb && !confirm("Bỏ bản nháp, bảng về như trên web?")) return;
    setDangGui(true);
    const j = await (await fetch(`/api/admin/tu-khoa-loi?${lenWeb ? "duyet" : "boNhap"}=1`, { method: "POST" })).json().catch(() => ({}));
    setDangGui(false);
    if (!j.ok) { setBao({ loi: j.message ?? "Lỗi" }); return; }
    setBao({ xong: lenWeb ? "Đã đưa lên web." : "Đã bỏ bản nháp." }); setCoSua(false); napHienTai();
  };

  const napHienTai = () =>
    fetch("/api/admin/tu-khoa-loi").then((r) => r.json()).then((j) => { if (j.ok) { setHienTai(j.hienTai); setTd(j.theoDoi ?? null); setNhap(j.nhap ?? null); setCoSua(false); } }).catch(() => {});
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
      else { setXem(null); setTep(null); setBao({ xong: "Đã nạp tệp vào bản nháp — xem thay đổi rồi bấm Duyệt." }); napHienTai(); }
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
        {bao?.loi && <p className="mt-3 text-sm font-medium text-red-600">{bao.loi}</p>}
        {bao?.xong && <p className="mt-3 text-sm font-medium text-emerald-700">{bao.xong}</p>}
        {xem && <div className="mt-4 border-t border-cvr-line pt-4"><Bang kq={xem} /></div>}
      </div>

      {(nhap || coSua) && (
        <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="mr-auto text-sm font-semibold text-cvr-ink">
              Bản nháp chưa lên web{nhap && !coSua ? ` · ${nhap.ds.length} thay đổi${nhap.loiDoi ? " · đổi chữ lõi trang" : ""}` : ""}
              {nhap?.tenTep && <span className="font-normal text-cvr-muted"> · {nhap.tenTep}</span>}
            </div>
            {coSua && <button type="button" onClick={napHienTai} className="rounded-lg border border-cvr-line bg-white px-3 py-2 text-sm">Xem thay đổi</button>}
            <button type="button" disabled={dangGui} onClick={() => duyet(false)} className="rounded-lg border border-cvr-line bg-white px-3 py-2 text-sm text-cvr-body disabled:opacity-50">Bỏ nháp</button>
            <button type="button" disabled={dangGui} onClick={() => duyet(true)} className="rounded-lg bg-cvr-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Duyệt — đưa lên web</button>
          </div>
          {nhap && !coSua && nhap.ds.length > 0 && (
            <details className="mt-2 text-sm"><summary className="cursor-pointer text-cvr-muted">Xem từng thay đổi</summary>
              <ul className="mt-2 max-h-72 space-y-0.5 overflow-y-auto">{nhap.ds.map((d, i) => <li key={i}><span className="text-cvr-muted">{d.trang}</span> · {d.viec}</li>)}</ul>
            </details>
          )}
        </div>
      )}

      <DanDaIndex xong={() => fetch("/api/admin/tu-khoa-loi").then((r) => r.json()).then((j) => { if (j.ok) setTd(j.theoDoi ?? null); })} />

      {td && (() => {
        // GỌN (anh 21/11/2026: "Admin rất lộn xộn — ngắn gọn, đơn giản"): MỘT DÒNG = MỘT TRANG; các câu cùng trỏ một trang
        // (Nhà đất / Bất động sản …, gần biển / ven biển) gộp chung dòng. Cột: Khu vực · Câu · Tin · Index · Hạng · Cần làm.
        const bo = (x: string) => x.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");
        const goc = td.dong.filter((d) => d.trongBang && (!muc || d.muc === muc) && (!kv || d.khuVuc === kv || (d.khuVuc ?? "").endsWith(" - " + kv) || (!d.khuVuc && d.tinh === kv)) && (!lh || d.loaiHinh === lh) && (!tim || bo(`${d.tinh} ${d.tuKhoa ?? ""} ${d.longtail ?? ""} ${d.title ?? ""} ${d.trang}`).includes(bo(tim))));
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
        const thieuTin = (d: DongTheoDoi) => !d.trang || (d.thieu ?? []).some((t) => /thiếu \d+ tin/i.test(t));
        const thuoc = (d: DongTheoDoi, l: Loc) =>
          l === "chua-xin" ? !!d.trang && !d.daIndex && !d.xin && !thieuTin(d) : l === "da-xin" ? !!d.trang && !d.daIndex && !!d.xin : l === "da-index" ? d.daIndex : l === "top" ? !!d.top : l === "it-tin" ? thieuTin(d) : true;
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
                {["Đà Nẵng", "Huế", "Khánh Hòa", "Gia Lai", "Lâm Đồng", "Đắk Lắk", "Quảng Trị", "Quảng Ngãi"].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <select value={lh} onChange={(e) => setLh(e.target.value)} className="rounded-full border border-cvr-line px-3 py-1.5 text-sm">
                <option value="">Mọi loại hình</option>
                {[...new Set(td.dong.filter((d) => d.trongBang).map((d) => d.loaiHinh ?? "").filter(Boolean))].map((t) => <option key={t} value={t}>{t}</option>)}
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
              {gon8 && <button type="button" onClick={() => setThemTrang((x) => !x)} className="rounded-lg bg-cvr-ink px-3 py-1.5 text-sm font-semibold text-white">+ Thêm trang</button>}
            </div>
            {themTrang && <ThemTrang xong={() => { setThemTrang(false); napHienTai(); }} />}
            <div className="mt-3 overflow-x-auto">
              <table className={`w-full text-sm ${gon8 ? "table-fixed" : "min-w-[860px]"}`}>
                {gon8 && (
                  <colgroup>
                    <col className="w-[84px]" /><col className="w-[88px]" /><col className="w-[96px]" /><col />
                    <col className="w-[210px]" /><col className="w-[170px]" /><col className="w-[104px]" /><col className="w-[60px]" /><col className="w-[56px]" />
                  </colgroup>
                )}
                <thead>
                  <tr className="border-b border-cvr-line text-left text-xs text-cvr-muted">
                    {gon8 ? (<>
                      <th className="px-3 py-2.5">Tỉnh thành</th><th className="px-3 py-2.5">Mục đích</th><th className="px-3 py-2.5">Loại hình</th><th className="px-3 py-2.5">Từ khoá (Seed · Longtail)</th>
                      <th className="px-3 py-2.5">Title Google</th><th className="px-3 py-2.5">Trang / URL</th><th className="px-2 py-2.5">Trạng thái index</th><th className="whitespace-nowrap px-2 py-2.5">Ngày</th><th className="whitespace-nowrap px-2 py-2.5">Hạng</th>
                    </>) : (<>
                    <th className="py-2 pr-2">Khu vực</th><th className="py-2 pr-2">Câu · trang</th><th className="py-2 pr-2 text-right">Tin</th>
                    <th className="py-2 pr-2">Index</th><th className="py-2 pr-2">Hạng</th><th className="py-2">Cần làm</th>
                    </>)}
                  </tr>
                </thead>
                <tbody>
                  {hien.slice(0, gon8 ? 1500 : 400).map((d, i, a) => gon8 ? (
                    <Fragment key={i}>
                    {(i === 0 || a[i - 1].khuVuc !== d.khuVuc || a[i - 1].loaiHinh !== d.loaiHinh) && (
                      <tr className="bg-cvr-surface"><td colSpan={9} className="px-3 py-2.5 text-[13px] font-semibold text-cvr-ink">{d.khuVuc} · {d.loaiHinh || "Khác"}</td></tr>
                    )}
                    <tr className="border-b border-cvr-line/60 align-top">
                      {/* Tỉnh thành · Mục đích · Loại hình sửa tại chỗ (vào bản nháp) */}
                      <td className="px-1 py-3 text-cvr-body"><OSua v={d.khuVuc ?? ""} luu={async (x) => { if ((await vaNhap({ trang: d.trang, sua: { khuVuc: x } })).ok) doiDong(d.trang, (y) => ({ ...y, khuVuc: x })); }} /></td>
                      <td className="px-1 py-3 text-cvr-body"><select value={d.mucTen ?? ""} onChange={async (e) => { const x = e.target.value; if ((await vaNhap({ trang: d.trang, sua: { muc: x } })).ok) doiDong(d.trang, (y) => ({ ...y, mucTen: x })); }}
                        className="w-full rounded border border-transparent bg-transparent py-0.5 text-sm hover:border-cvr-line">{[...new Set([d.mucTen ?? "", "Mua bán", "Cho thuê", "Dự án", "Thị trường", "Tin tức"])].map((x) => <option key={x}>{x}</option>)}</select></td>
                      <td className="px-1 py-3 text-cvr-body"><OSua v={d.loaiHinh ?? ""} luu={async (x) => { if ((await vaNhap({ trang: d.trang, sua: { loaiHinh: x } })).ok) doiDong(d.trang, (y) => ({ ...y, loaiHinh: x })); }} /></td>
                      {/* SEED và LONGTAIL hai cột riêng (anh 04/12/2026: "phải rõ ra nhóm seed, longtail"); × bớt câu, ô dưới thêm câu — vào bản nháp */}
                      <td className="px-3 py-3 leading-relaxed">{d.trang && <><div className="mb-0.5 text-[11px] font-semibold tracking-wide text-cvr-muted">SEED</div><DsCau s={d.tuKhoa} bo={async (c) => { if ((await vaNhap({ trang: d.trang, bo: c })).ok) doiDong(d.trang, (y) => ({ ...y, tuKhoa: (y.tuKhoa ?? "").split("\n").filter((z) => z.trim().toLowerCase() !== c.toLowerCase()).join("\n") })); }} />
                        <ThemCau trang={d.trang} nhom="seed" xong={(j) => doiDong(d.trang, (y) => ({ ...y, tuKhoa: j.loi ?? y.tuKhoa }))} /></>}
                      {d.trang && <><div className="mb-0.5 mt-3 border-t border-cvr-line pt-2 text-[11px] font-semibold tracking-wide text-cvr-muted">LONGTAIL</div><DsCau s={d.longtail ?? ""} bo={async (c) => { if ((await vaNhap({ trang: d.trang, bo: c })).ok) doiDong(d.trang, (y) => ({ ...y, longtail: (y.longtail ?? "").split("\n").filter((z) => z.trim().toLowerCase() !== c.toLowerCase()).join("\n") })); }} />
                        <ThemCau trang={d.trang} nhom="longtail" xong={(j) => doiDong(d.trang, (y) => ({ ...y, longtail: j.longtail ?? y.longtail }))} /></>}</td>
                      <td className="px-2 py-3 font-medium leading-snug text-cvr-ink"><OSua nhieuDong v={d.title || ""} luu={async (x) => { if ((await vaNhap({ trang: d.trang, sua: { title: x } })).ok) doiDong(d.trang, (y) => ({ ...y, title: x })); }} />
                        {d.tieuDeWeb && d.title && d.tieuDeWeb !== d.title && <div className="mt-1 px-1 text-[11px] font-normal text-amber-700">Web đang: {d.tieuDeWeb}</div>}</td>
                      <td className="px-2 py-3 text-xs leading-snug [overflow-wrap:anywhere]"><OSua nhieuDong v={d.trang} cls="text-cvr-blue" luu={async (x) => { if ((await vaNhap({ trang: d.trang, sua: { url: x } })).ok) doiDong(d.trang, (y) => ({ ...y, trang: x.replace(/^https?:\/\/(www\.)?coastalland\.vn/i, "").replace(/\/+$/, "") || "/" })); }} />
                        <div className="mt-1 flex gap-2 px-1"><a href={d.trang} target="_blank" rel="noreferrer" className="text-cvr-muted hover:underline">Mở trang</a>
                        <button type="button" className="text-cvr-faint hover:text-red-600" onClick={async () => { if (confirm(`Xoá trang ${d.trang} khỏi kế hoạch?`) && (await vaNhap({ trang: d.trang, xoa: true })).ok) doiDong(d.trang, () => null); }}>Xoá</button></div></td>
                      {/* 1 URL = 1 dòng: trạng thái index ghi theo URL, mọi câu trong dòng cùng trạng thái (anh 04/12/2026) — Chưa xin → Đã xin → Đã index */}
                      <td className="px-2 py-3 text-xs font-semibold">{!d.trang ? <span className="text-cvr-faint">—</span> : (
                        <select value={d.daIndex ? "da-co" : d.xin ? "da-xin" : ""} onChange={(e) => ghiIndex(d.trang, e.target.value as "" | "da-xin" | "da-co")}
                          className={`w-full rounded border border-cvr-line bg-white px-1 py-1 text-xs font-semibold ${d.daIndex ? "text-emerald-700" : d.xin ? "text-amber-700" : "text-cvr-muted"}`}>
                          <option value="">Chưa xin</option><option value="da-xin">Đã xin</option><option value="da-co">Đã index</option>
                        </select>)}</td>
                      <td className="whitespace-nowrap px-2 py-3 text-xs tabular-nums text-cvr-body">{d.daIndex ? (d.ngayIndex ? ngayVn(d.ngayIndex) : "") : d.xin ? ngayVn(d.xin) : ""}</td>
                      <td className="px-2 py-3 text-xs">{d.hang ? <span className={d.top ? "font-semibold text-emerald-700" : "text-cvr-body"}>{d.hang}</span> : <span className="text-cvr-faint">—</span>}</td>
                    </tr>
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
              {hien.length > 400 && <p className="py-3 text-center text-xs text-cvr-muted">Đang hiện 400 / {hien.length} dòng — gõ ô tìm để thu hẹp.</p>}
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
function ThemCau({ trang, nhom, xong }: { trang: string; nhom: "seed" | "longtail"; xong: (j: { loi?: string; longtail?: string }) => void }) {
  const [v, setV] = useState(""); const [dang, setDang] = useState(false);
  const gui = async () => {
    if (!v.trim() || dang) return; setDang(true);
    const j = await (await fetch("/api/admin/tu-khoa-loi", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ trang, them: v, nhom }) })).json().catch(() => ({}));
    setDang(false); if (j.ok) { xong(j); setV(""); } else alert(j.message || "Không lưu được");
  };
  return (
    <input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); gui(); } }}
      placeholder={nhom === "seed" ? "+ Thêm Seed (Enter)" : "+ Thêm Longtail (Enter)"} disabled={dang}
      className="mt-2 w-full rounded-md border border-dashed border-cvr-line px-2 py-1 text-xs placeholder:text-cvr-faint focus:border-cvr-ink focus:outline-none" />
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

// Thêm trang mới vào kế hoạch (vào bản nháp): Tỉnh thành · Mục đích · Loại hình · Seed · Longtail · Title Google · URL
function ThemTrang({ xong }: { xong: () => void }) {
  const [v, setV] = useState({ khuVuc: "", muc: "Mua bán", loaiHinh: "", seed: "", longtail: "", title: "", url: "" });
  const [dang, setDang] = useState(false);
  const o = (k: keyof typeof v, nhan: string, dai?: boolean) => (
    <label className={`block text-xs text-cvr-muted ${dai ? "sm:col-span-2" : ""}`}>{nhan}
      {dai ? <textarea value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} rows={3} placeholder="Mỗi dòng một câu" className="mt-1 w-full rounded-lg border border-cvr-line px-2 py-1.5 text-sm text-cvr-ink" />
        : <input value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} className="mt-1 w-full rounded-lg border border-cvr-line px-2 py-1.5 text-sm text-cvr-ink" />}
    </label>
  );
  const gui = async () => {
    if (!v.url.trim() || !v.title.trim()) { alert("Cần Title Google và URL"); return; }
    setDang(true); const j = await vaNhap({ themDong: v }); setDang(false);
    if (j.ok) xong();
  };
  return (
    <div className="mt-3 grid gap-3 rounded-xl border border-cvr-line bg-cvr-surface p-3 sm:grid-cols-4">
      {o("khuVuc", "Tỉnh thành")}
      <label className="block text-xs text-cvr-muted">Mục đích
        <select value={v.muc} onChange={(e) => setV({ ...v, muc: e.target.value })} className="mt-1 w-full rounded-lg border border-cvr-line bg-white px-2 py-1.5 text-sm text-cvr-ink">
          {["Mua bán", "Cho thuê", "Dự án", "Thị trường", "Tin tức"].map((x) => <option key={x}>{x}</option>)}
        </select>
      </label>
      {o("loaiHinh", "Loại hình")}{o("url", "URL (vd /mua-ban/da-nang/gia-re)")}
      {o("title", "Title Google", true)}{o("seed", "Seed", true)}{o("longtail", "Longtail", true)}
      <div className="flex items-end sm:col-span-1"><button type="button" disabled={dang} onClick={gui} className="w-full rounded-lg bg-cvr-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Thêm vào bản nháp</button></div>
    </div>
  );
}
