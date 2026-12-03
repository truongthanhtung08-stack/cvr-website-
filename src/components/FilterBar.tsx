"use client";

import { useDiaDanh } from "@/lib/useDiaDanh";
import { duongDanCau, goiYTheoY } from "@/lib/goiYTheoY";
import { useGoiYThat } from "@/lib/useGoiYThat";
import { timDuAn, napDsDuAn, dsDuAnDaNap, type DuAnTen, timChuDauTu } from "@/lib/duAnTen";
import { daCoDiaDanh, napDiaDanh } from "@/lib/diaDanhNguon";
import { startTransition, useContext, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useNutQuayLai } from "@/lib/khoaCuon";
import { useAnKhiCuon } from "@/lib/useAnKhiCuon";
import { useRouter } from "next/navigation";
import { createPortal, flushSync } from "react-dom";
import FilterDropdown, { PanelActions, FilterDropdownGroup, ChanBangContext } from "@/components/FilterDropdown";
import { districtsOf, wardsOf, wardsOfNew, provinceNamesFor, choCuCua, phuongMoiCua, phuongMoiCuaQuan, oldNamesOf, newProvinceOf, chuanTen, type GeoMode } from "@/lib/locations";
import {
  typeGroupsFor,
  priceRangesFor,
  areaRangesFor,
  bedroomOptions,
  directionOptions,
  priceRangeText,
  areaRangeText,
  normalizeVi,
  applyFilters,
  khopTen,
  diemTen,
  sameLocation,
  MAX_LOCATIONS,
  legalOptions,
  furnishingOptions,
  dacDiemChoLoai,
  emptyFilters,
  filtersToParams,
  hasActiveFilters,
  type Filters,
  type LocationSel,
  tenLoaiHinh,
} from "@/lib/filters";
import { suggest, type Suggestion } from "@/lib/suggest";
import { chuChuaHieu, docMucDich, goiYNoiLong, parseQuery, suaChinhTa } from "@/lib/smartSearch";
import { cauLuu, yCau, lichSuGon } from "@/lib/lichSuTim";
import { gopCau, locTuCau } from "@/lib/locTuCau";
import { tenLoaiHinhMenu } from "@/lib/categories";
import { hintsFor, listingHints, pageHints, type HintMode, type TinGoiY } from "@/lib/searchHints";
import { useTypingPlaceholder } from "@/lib/useTypingPlaceholder";
import { cuonToiKetQua } from "@/lib/scroll";
import { docSo } from "@/lib/docSo";

const RECENT_KEY = "cvr-recent-search"; // lịch sử tìm kiếm (localStorage)
const GEO_MODE_KEY = "cl-geo-mode"; // hệ đơn vị hành chính đã chọn: "cu" | "moi" (localStorage)

// Icon dòng gợi ý — kiểu Google: đồng hồ (lịch sử) · kính lúp (gợi ý) · mũi tên chèn ↖.
const ICON_CLOCK = "M12 8v4l2.5 2.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z";
const ICON_SEARCH = "M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z";
const ICON_INSERT = "M18 18L6 6M6 6h8M6 6v8"; // ↖ chèn gợi ý vào ô tìm
// Thanh lọc kiểu Homedy — fully controlled qua props value/onChange.

// Ô gõ màn tìm TỰ GIÃN theo chữ — ĐÚNG cách ô trang chủ (TimTrangChu): ô trống để cao tự nhiên một dòng, KHÔNG đo (đo lúc
// màn tìm vừa mở thì chữ gợi ý còn xuống dòng, ô ra cao sai tỷ lệ tới khi gõ — chủ dự án 20/10/2026); ô đang ẩn đo ra 0 thì đo lại sau.
function gianO(el: HTMLTextAreaElement | null) {
  if (!el || el.dataset.daDo === el.value) return;
  el.dataset.daDo = el.value;
  if (!el.value) { el.style.height = ""; return; }
  el.style.height = "auto";
  if (!el.scrollHeight) { el.style.height = ""; delete el.dataset.daDo; return; }
  el.style.height = `${Math.max(36, el.scrollHeight)}px`;
}

export default function FilterBar({
  value,
  onChange,
  onSearch,
  onMap,
  mapActive = false,
  compact = false,
  leading,
  overlayLeading,
  nenSang = false,
  purpose = "ban",
  hintMode,
  hintItems,
  hangLoc,
  goiYRieng,
  soKetQua,
  nhanXem,
  demTheoNoi,
  demLoai,
  cauSeo,
  mucDichTong,
}: {
  value: Filters;
  onChange: (f: Filters) => void;
  // Kiểu Google: ra kết quả NGAY. Có thể truyền bộ lọc kèm (khi bấm gợi ý/lịch sử) để
  // điều hướng đúng lựa chọn vừa chọn, không dính state cũ.
  onSearch?: (f?: Filters) => void;
  // Bấm "Bản đồ" — bật/tắt chế độ bản đồ (nút nằm cạnh ô tìm, kiểu Batdongsan).
  onMap?: () => void;
  mapActive?: boolean;
  compact?: boolean;
  // Nội dung đứng đầu dòng 1 (vd: tab Mua bán/Cho thuê/Dự án) — chỉ dùng ở chế độ compact.
  leading?: React.ReactNode;
  /** Nội dung đầu màn tìm toàn màn hình (điện thoại) — vd tab Mua bán/Cho thuê/Dự án. Trống = dùng leading. */
  overlayLeading?: React.ReactNode;
  /** Ô tìm lớn nằm trên NỀN SÁNG (trang chủ bỏ Hero ảnh, 17/10/2026) — PC chữ đen, không kiểu kính trên ảnh tối. */
  nenSang?: boolean;
  // Mục đích trang → danh mục loại hình tương ứng (mua bán vs cho thuê).
  purpose?: "ban" | "thue";
  // Bộ câu gợi ý chạy trong ô tìm. Mặc định theo purpose; trang chủ truyền thêm
  // "duan" khi đang ở tab Dự án (purpose của Dự án vẫn là "ban").
  hintMode?: HintMode;
  // Kho tin để dựng câu gợi ý theo TIN MỚI + TIN HOT (đổi theo từng đợt đăng tin).
  // Không truyền → dùng bộ câu theo cơ cấu.
  hintItems?: TinGoiY[];
  /** MỘT KHUÔN cho trang Dự án (chủ dự án 01/11/2026): cùng ô tìm, cùng màn tìm, cùng nút Làm mới — chỉ thay HÀNG TRƯỜNG LỌC
   *  (Toàn quốc · Dự án · Loại hình · Chủ đầu tư · Lọc thêm) và GỢI Ý khi gõ (dự án khớp tên / chủ đầu tư). */
  hangLoc?: React.ReactNode;
  goiYRieng?: (kw: string) => Suggestion[];
  /** Số kết quả khớp đúng lựa chọn → nút lối ra "Xem N tin" ở đáy mỗi bảng chọn */
  soKetQua?: number;
  /** Chữ nút lối ra do trang tự ghi (trang Dự án: "Xem N dự án") */
  nhanXem?: string;
  /** Số tin theo nơi / theo loại, tính theo mọi trường KHÁC đã chọn → bảng chọn chỉ hiện cái còn tin (01/11/2026) */
  demTheoNoi?: (l: LocationSel) => number;
  demLoai?: (loai: string) => number;
  /** Câu SEO, pSEO của mục (tên trang pSEO có tin, kèm đường dẫn) — chữ chạy trong ô tìm theo đúng trang đang xem */
  cauSeo?: { nhan: string; href: string }[];
  /** Danh sách TỔNG ở trang chủ: trường Mua bán · Cho thuê đứng đầu hàng lọc, lọc tại chỗ (anh 08/11/2026). Trang khác không truyền. */
  mucDichTong?: { gia: "tat-ca" | "ban" | "thue"; doi: (v: "tat-ca" | "ban" | "thue") => void };
}) {
  // coDiaDanh trong điều kiện tính lại của các useMemo dùng địa danh: dữ liệu về sau lần tính đầu thì phải tính lại
  const coDiaDanh = useDiaDanh(); // địa danh nạp sau khi trang hiện — về tới thì vẽ lại (20/10/2026)
  const f = value;
  // Danh mục loại hình theo đúng mục đích trang
  const typeGroups = typeGroupsFor(purpose);
  const typeOptions = typeGroups.flatMap((g) => g.items);
  // LỖI 7 (anh 07/11/2026): đổi trường (khu vực · loại · giá · diện tích · phòng ngủ) mà câu trong ô nói khác → câu đổi theo các trường
  // mới ("bán đất huế" + đổi khu vực Đà Nẵng → "bán đất Đà Nẵng"). Câu không nhắc trường nào (vd tên đường) thì giữ nguyên.
  const capNhatCau = (moi: Filters): Filters => {
    const kw = f.keyword.trim();
    if (!kw || moi.keyword !== f.keyword) return moi;
    // CHỌN NHIỀU NƠI (anh 07/11/2026: "khi chọn nhiều tỉnh thành tốt nhất không ghi câu từ khoá — chỉ hiện đúng trường khách chọn và kết quả"):
    // không ghép được một câu cho đúng → ô trống, các trường nói thay
    const doiNoi = JSON.stringify(moi.locations) !== JSON.stringify(f.locations);
    if (doiNoi && moi.locations.length > 1) return { ...moi, keyword: "" };
    const c = locTuCau(kw, purpose);
    const khacNoi = c.locations.length > 0 && !(c.locations.length === moi.locations.length && c.locations.every((x) => moi.locations.some((y) => sameLocation(x, y))));
    const khacLoai = c.types.length > 0 && JSON.stringify([...c.types].sort()) !== JSON.stringify([...moi.types].sort());
    const khacGia = (c.priceMin != null || c.priceMax != null) && (c.priceMin !== moi.priceMin || c.priceMax !== moi.priceMax);
    const khacDt = (c.areaMin != null || c.areaMax != null) && (c.areaMin !== moi.areaMin || c.areaMax !== moi.areaMax);
    const khacPn = !!c.beds && c.beds !== moi.beds;
    if (!(khacNoi || khacLoai || khacGia || khacDt || khacPn)) return moi;
    return { ...moi, keyword: cauTuTruong(moi, purpose, typeGroups) };
  };
  const set = (patch: Partial<Filters>) => onChange("keyword" in patch ? { ...f, ...patch } : capNhatCau({ ...f, ...patch }));
  const hh = compact ? "h-12" : "h-10"; // compact = thanh tìm kiếm LỚN ở Hero · trang danh sách = gọn

  // Gợi ý CHẠY CHỮ trong ô tìm — SÁT đúng mục đang đứng (mua bán / cho thuê / dự án)
  // và bám TIN MỚI + TIN HOT trong kho (có kho tin thì dựng động, không thì theo cơ cấu).
  // Người dùng đã gõ chữ → dừng chạy để không giật dưới tay họ.
  const mode = hintMode ?? purpose;
  // Trang ĐÃ CÓ LỌC (VD căn hộ Khánh Hòa) → không chạy câu mẫu nơi khác ("Nhà riêng Đà Nẵng…" lạc trang —
  // chủ dự án 17/10/2026), đứng yên đúng câu của ô tìm trang chủ.
  const coLocSan = hasActiveFilters(f);
  // Trang đã lọc sẵn (trang theo từ khoá SEO): chữ chạy = từ khoá của chính trang + đi sâu theo tin thật (searchHints.pageHints, 01/11/2026)
  const hintTrang = () => {
    if (!hintItems?.length || mode === "duan" || f.locations.length > 1) return null;
    const l0 = f.locations[0];
    const loaiG = gomLoai(f.types, typeGroups);
    const loai = loaiG.length === 1 ? loaiG[0].nhan.toLowerCase().replace(/,\s*/g, " ") : ""; // "căn hộ chung cư" — đúng chữ từ khoá trang, không dấu phẩy
    const tinh = l0 ? (l0.ward ? `${l0.ward.replace(/^(Phường|Xã|Thị trấn|Đặc khu)\s+/i, "")}, ${l0.province}` : l0.province) : "";
    const bl = { ...f, keyword: "" };
    const ds = pageHints(hintItems, mode === "thue" ? "thue" : "ban", loai, l0?.ward ? "" : tinh,
      (l) => applyFilters([{ id: "", title: "", area: "", ...l }], bl).length > 0);
    // phường đã chọn: câu gốc ghi đủ "phường, tỉnh"
    return l0?.ward ? [`${mode === "thue" ? "Cho thuê" : "Bán"} ${loai || "nhà đất"} ${tinh}`, ...ds.slice(1)] : ds;
  };
  // CÂU SEO CỦA CHÍNH TRANG (chủ dự án 01/11/2026: "câu chạy phải là câu SEO, pSEO của mỗi phần — hiện tất cả chạy chung một câu"):
  // trang /mua-ban/can-ho-chung-cu/da-nang chạy tên chính trang đó rồi các trang con (phường, giá…); trang mục (/mua-ban) chạy các trang
  // pSEO nhiều tin nhất của mục. Đọc đường dẫn lúc trang đã mở (máy chủ dựng như cũ).
  const cauSeoTrang = (): string[] | null => {
    if (!cauSeo?.length || typeof window === "undefined") return null;
    const p = window.location.pathname.replace(/\/trang\/\d+$/, "").replace(/\/$/, "");
    const cua = cauSeo.filter((c) => c.href === p || c.href.startsWith(p + "/"));
    const ds = (cua.length ? cua : cauSeo).map((c) => c.nhan);
    return ds.length ? ds.slice(0, 8) : null;
  };
  const hintPhrases = useMemo(
    () => cauSeoTrang() ?? (coLocSan ? hintTrang() ?? ["Tìm nhà đất theo khu vực, dự án…"]
      : hintItems && hintItems.length > 0 && mode !== "duan"
      ? listingHints(hintItems, mode)
      : hintsFor(mode)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hintTrang đọc f + nhóm loại của trang
    [hintItems, mode, coLocSan, f, cauSeo],
  );
  // chỉ dừng chạy khi khách đã gõ chữ (trang lọc sẵn nay cũng chạy câu theo từ khoá của trang)
  const goiYChay = useTypingPlaceholder(hintPhrases, f.keyword.trim().length > 0);

  // Autocomplete đa tầng: Khu vực · Loại hình · Sản phẩm · Dự án · Tin tức.
  // Khi chạm vào ô (chưa gõ) → hiện Lịch sử + Gợi ý phổ biến (mô hình Homedy).
  const router = useRouter();
  const [sugOpen, setSugOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [recent, setRecent] = useState<Suggestion[]>([]);
  const boxRef = useRef<HTMLDivElement>(null); // vùng ô tìm — để bấm-ra-ngoài thì đóng gợi ý
  const inputRef = useRef<HTMLInputElement>(null); // để nút Chèn/Xoá đưa con trỏ về ô
  const overlayInputRef = useRef<HTMLTextAreaElement>(null); // ô nhập của trang tìm toàn màn hình (mobile)
  const [overlay, setOverlay] = useState(false); // MOBILE: chạm ô → mở trang tìm TOÀN MÀN HÌNH kiểu Google
  // Nút Quay lại điện thoại đóng màn tìm, không rời trang (hàm chung, 22/10/2026). Mọi lối đóng để CHUYỂN TRANG gọi
  // boQuaLui() trước (tự lùi lúc trang mới đang vào có thể đá khách về trang cũ).
  // ĐÓNG MÀN TÌM: ẩn THẲNG trên trang rồi mới báo React (anh 07/11/2026: bấm ‹ 5 lần không thoát) — màn tìm mở bằng cách gỡ lớp "hidden" trực
  // tiếp (moTimDt); nếu lượt cập nhật mở (startTransition) bị bỏ, React tưởng màn vẫn đóng → setOverlay(false) không vẽ lại, màn tìm kẹt
  const dongMan = () => { const m = document.querySelector<HTMLElement>("[data-man-tim]"); if (m) { m.classList.add("hidden"); m.classList.remove("flex"); } setOverlay(false); };
  const boQuaLui = useNutQuayLai(overlay, () => dongMan());
  // Điện thoại (đo sau khi trang mở — máy chủ dựng như máy tính, không lệch HTML)
  const [laDt, setLaDt] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- đọc cỡ màn hình một lần khi trang mở
  useEffect(() => { setLaDt(window.matchMedia("(max-width: 639px)").matches); }, []);
  // Mở màn tìm + đưa con trỏ vào ô gõ trong CÙNG cú chạm (flushSync): iPhone chỉ bật bàn phím khi focus nằm trong cú chạm
  // Dựng sẵn màn tìm 1,2 s sau khi trang mở (điện thoại) — lúc chạm không phải dựng
  const [sanSangDt, setSanSangDt] = useState(false);
  useEffect(() => {
    if (!laDt) return;
    const id = setTimeout(() => setSanSangDt(true), 1200);
    return () => clearTimeout(id);
  }, [laDt]);
  const moTimDt = () => {
    const man = document.querySelector<HTMLElement>("[data-man-tim]");
    if (man && overlayInputRef.current) {
      // đã dựng sẵn: hiện ngay + con trỏ vào ô gõ trong cú chạm; cập nhật trạng thái làm sau, không chặn cú chạm
      man.classList.remove("hidden");
      man.classList.add("flex");
      overlayInputRef.current.focus({ preventScroll: true });
      startTransition(() => setOverlay(true));
    } else {
      flushSync(() => setOverlay(true));
      overlayInputRef.current?.focus({ preventScroll: true });
    }
  };

  useEffect(() => {
    try {
      const r = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- đọc localStorage một lần khi mở (có từ trước)
      if (Array.isArray(r)) setRecent(r);
    } catch { /* bỏ qua localStorage lỗi */ }
  }, []);

  // Ẩn gợi ý: đóng khi chạm/bấm RA NGOÀI ô tìm. Dùng "pointerdown" (bao cả CHẠM,
  // chuột, bút) — "mousedown" cũ không ăn chắc trên điện thoại nên panel bị kẹt.
  // Thêm phím Esc để đóng.
  useEffect(() => {
    if (!sugOpen) return;
    const close = () => { setSugOpen(false); setActiveIdx(-1); };
    const onDoc = (e: Event) => {
      // bấm trong BẢNG TRƯỜNG (Toàn quốc, Loại BĐS… — dựng ngoài ô tìm) hoặc trong MÀN GÕ không phải bấm ra ngoài: gợi ý / tìm kiếm gần
      // đây giữ nguyên (01/11/2026: chọn trường, Áp dụng xong màn gõ trống trơn — "biến mất")
      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest(".cvr-sheet, .cvr-sheet-scrim") || overlay) return;
      if (!boxRef.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("pointerdown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [sugOpen, overlay]);

  // LỊCH SỬ LƯU CÂU ĐÃ SỬA ĐÚNG, CÙNG Ý CHỈ MỘT DÒNG (07/11/2026: "dat nen nen hoa xuân", "đát nên hoa xuan"… là 5 dòng cùng một ý)
  const pushRecent = (s: Suggestion) => {
    setRecent((prev) => {
      const next = [s, ...prev.filter((x) => yCau(x.label) !== yCau(s.label))].slice(0, 6);
      try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* noop */ }
      return next;
    });
  };
  const clearRecent = () => {
    setRecent([]);
    try { localStorage.removeItem(RECENT_KEY); } catch { /* noop */ }
  };
  // Xoá RIÊNG một mục trong lịch sử (dấu × ở cuối dòng) — kiểu Google.
  const removeRecent = (label: string) => {
    setRecent((prev) => {
      const next = prev.filter((x) => x.label !== label);
      try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* noop */ }
      return next;
    });
  };
  // LƯU CHÍNH CHỮ NGƯỜI GÕ vào lịch sử khi bấm Tìm / nhấn Enter.
  // Trước đây chỉ lưu khi bấm vào một dòng gợi ý — mà phần lớn người dùng gõ
  // xong là bấm Tìm luôn, nên lịch sử gần như trống.
  const luuTuKhoaDaGo = () => {
    const go = f.keyword.trim();
    const kw = cauLuu(go); // lưu câu đã sửa đúng (lib/lichSuTim — một luật mọi ô tìm)
    if (kw.length >= 2) pushRecent({ label: kw, kind: "Gợi ý", sub: "Từ khoá đã tìm", keyword: kw });
  };

  // ── CHẠY TÌM (một cửa cho: nút Tìm · Enter · bấm dòng gợi ý) ───────────────
  // LUÔN có phản hồi, dù khớp hay không khớp tin nào:
  //   • Trang có onSearch (trang chủ) → sang trang kết quả.
  //   • Trang danh sách tự lọc tại chỗ → CUỘN xuống khối kết quả (#ket-qua).
  // Kèm trạng thái "đang tìm" ~0,7s để khách thấy máy đang chạy, không tưởng đứng yên.
  // ĐIỀU HƯỚNG TÌM CHUẨN — MỘT VÒNG TÌM (chủ dự án 02/11/2026: "chỗ đang vào gõ ở đâu — làm một vòng — quay lại, đích là chỗ đang gõ"):
  // trang khách đứng gõ lần đầu (trang chủ, hoặc Mua bán / Cho thuê / Dự án vào từ menu) là ĐIỂM XUẤT PHÁT. Kết quả → đổi trường → gõ
  // mới → kết quả… mỗi trang kết quả THAY trang kết quả trước trong lịch sử (trang kết quả mang dấu cvrKq), nên bấm Quay lại MỘT LẦN là
  // về điểm xuất phát. Gõ ở điểm xuất phát thì trang kết quả đầu là bước MỚI (điểm xuất phát còn nguyên phía sau). Màn tìm điện thoại
  // đang giữ một bước lịch sử riêng (nút ← đóng màn tìm) → lùi bỏ bước đó trước rồi mới sang trang. Câu vừa gõ đi theo sang trang mới.
  const diKetQua = (url: string, cau: string) => {
    try { if (cau) sessionStorage.setItem("cvr-cau:" + url.split("?")[0], cau); } catch { /* bỏ qua */ }
    // ĐÍCH TRÙNG TRANG ĐANG ĐỨNG (anh 07/11/2026: "bấm search, ra bảng, bấm tiếp — không search được"): đi tới cùng địa chỉ thì trang
    // không đổi gì → vẫn chạy tìm: báo khối kết quả + cuộn tới kết quả, như bấm Tìm
    const giai = (u: string) => { try { return decodeURIComponent(u).replace(/\/$/, ""); } catch { return u; } };
    if (giai(url) === giai(window.location.pathname + window.location.search)) {
      window.dispatchEvent(new Event("cvr-tim"));
      cuonToiKetQua();
      return;
    }
    boQuaLui();
    const st = (history.state ?? {}) as Record<string, unknown>;
    if (dangLui.current) { dangLui.current = url; return; } // gọi lặp (Enter + gửi form) trong lúc đang lùi: chỉ đổi đích, không lùi thêm
    const di = (u: string) => (st.cvrKq ? router.replace(u) : router.push(u));
    if (!Object.keys(st).some((k) => k.startsWith("cvrBang"))) return di(url);
    dangLui.current = url;
    const sau = () => {
      window.removeEventListener("popstate", sau);
      window.setTimeout(() => { const u = dangLui.current; dangLui.current = ""; if (u) di(u); }, 0);
    };
    window.addEventListener("popstate", sau);
    history.back();
  };
  const dangLui = useRef("");
  const [dangTim, setDangTim] = useState(false);
  // cauMoi: câu khách vừa BẤM (gợi ý / tìm kiếm gần đây chỉ có chữ) — đọc lại câu như gõ + Enter, kể cả trùng câu đã tìm (07/11/2026)
  // boQuaCau: tìm theo TRƯỜNG vừa chọn, KHÔNG đọc lại câu trong ô (câu cũ từng đè lên trường mới — anh 07/11/2026)
  const chayTim = (next?: Filters, luu = true, cauMoi?: string, boQuaCau = false) => {
    setSugOpen(false);
    dongMan();
    setActiveIdx(-1);
    if (luu) luuTuKhoaDaGo();
    setDangTim(true);
    window.setTimeout(() => setDangTim(false), 1200);
    // Báo khối kết quả chạy chuyển động (kể cả khi bộ lọc không đổi) — khách thấy trang vừa tìm
    window.dispatchEvent(new Event("cvr-tim"));
    const kw = (cauMoi ?? f.keyword).trim();
    // câu mới phải đọc lại: câu chưa tìm, hoặc khách vừa bấm chọn một câu (trường đã đổi khác câu thì câu bấm vào làm chủ — lỗi 15, 17)
    const docCau = !boQuaCau && (cauMoi != null || kw !== daTim);
    // TÊN DỰ ÁN CHƯA NẠP (khách gõ nhanh rồi Enter ngay — danh sách nạp khi bắt đầu gõ): chờ nạp xong rồi mới đọc mục đích, không thì gõ
    // trọn tên dự án vẫn ở lại Mua bán / Cho thuê (02/11/2026)
    if (!next && kw && dsDuAnDaNap() === null) { void napDsDuAn().then(() => chayTim(next, false, cauMoi, boQuaCau)); return; }
    // ĐỊA DANH CHƯA NẠP (trình duyệt nạp sau): chờ xong mới đọc câu — không thì "can ho nhu hanh son" mất Ngũ Hành Sơn (07/11/2026)
    if (!next && kw && !daCoDiaDanh()) { void napDiaDanh().then(() => chayTim(next, luu, cauMoi, boQuaCau)); return; }
    const dsDa = dsDuAnDaNap() ?? dsDuAn;
    // CÂU NÓI MỤC ĐÍCH KHÁC TAB ĐANG ĐỨNG → SANG ĐÚNG TAB (chủ dự án 02/11/2026: "đứng ở Mua bán gõ cho thuê phải đổi qua Cho thuê",
    // Mua bán · Cho thuê · Dự án như nhau). DÙNG CHUNG bộ đọc mục đích của ô tìm trang chủ (docMucDich + gõ trọn tên dự án = Dự án,
    // y hệt mucDichCau ở TimTrangChu — chủ dự án 02/11/2026). Sang tab mới bằng diKetQua: Quay lại về đúng trang đang đứng gõ.
    if (!next && kw && docCau && (!onSearch || mode === "duan")) {
      const md = docMucDich(kw, () => dsDa.length > 0 && (!!timDuAn(kw, dsDa, false) || !!timChuDauTu(kw, dsDa.map((d) => d.cdt))));
      if (md && md !== (mode === "duan" ? "duan" : purpose)) {
        setDaTim(kw);
        const da = timDuAn(kw, dsDa);
        if (md === "duan") {
          if (da?.duAn.coTrang) return diKetQua(`/du-an/${da.duAn.slug}`, kw);
          const p = filtersToParams({ ...emptyFilters(), keyword: kw });
          p.set("mode", "Dự án");
          return diKetQua(`/du-an?${p.toString()}`, kw);
        }
        const goc = md === "thue" ? "/cho-thue" : "/mua-ban";
        if (da) return diKetQua(`${goc}?duan=${encodeURIComponent(da.duAn.ten)}`, kw);
        const u = duongDanCau(md, kw);
        if (u) return diKetQua(u, kw);
        const q = filtersToParams({ ...emptyFilters(), keyword: kw });
        q.set("mode", md === "thue" ? "Cho thuê" : "Mua bán");
        return diKetQua(`${goc}?${q.toString()}`, kw);
      }
    }
    if (onSearch) { boQuaLui(); return onSearch(next ?? (cauMoi != null ? { ...f, keyword: cauMoi } : undefined)); }
    // TRANG KẾT QUẢ: khách gõ CÂU MỚI rồi bấm Tìm → câu mới thắng bộ lọc cũ (chủ dự án 17/10/2026: đang ở
    // "nhà Đà Nẵng" gõ "Phòng trọ cho thuê tại Huế" mà vẫn ra Đà Nẵng). Câu máy hiểu trọn → sang đúng trang sạch
    // như ô tìm trang chủ; câu còn chi tiết riêng → lọc lại từ đầu theo câu (khu vực · loại hình · giá tách từ câu).
    if (!next && kw && mode === "duan" && docCau) { apDungCau(kw); return; }
    if (!next && kw && mode !== "duan" && docCau) {
      setDaTim(kw);
      // GÕ ĐÚNG TÊN DỰ ÁN (21/10/2026): như ô tìm trang chủ — nói rõ mua/thuê hoặc đang ở trang Mua bán/Cho thuê → tin thuộc dự án
      const da = timDuAn(kw, dsDa);
      if (da) {
        const m = parseQuery(kw).purpose ?? purpose;
        return diKetQua(`${m === "thue" ? "/cho-thue" : "/mua-ban"}?duan=${encodeURIComponent(da.duAn.ten)}`, kw);
      }
      const u = duongDanCau(purpose, kw);
      // câu khách gõ LUÔN đi theo sang trang (?q=) — trang kết quả mới hiện được dòng "Đang hiển thị kết quả cho …" (anh 07/11/2026:
      // "gợi ý Google thay thế đâu" — gõ "chung cu hue" sang /mua-ban/can-ho-chung-cu/hue mất câu)
      if (u && u !== window.location.pathname) return diKetQua(`${u.split("?")[0]}?${new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(u.split("?")[1] ?? "")), q: kw }).toString()}`, kw);
      // Địa chỉ trang đi theo câu mới (tải lại / gửi link vẫn đúng câu khách tìm). Đang ở trang con cố định nơi
      // (VD /cho-thue/nha/da-nang) → về trang mục đích gốc, không để lọc cố định của trang con đè câu mới.
      const goc = purpose === "thue" ? "/cho-thue" : "/mua-ban";
      const q = filtersToParams({ ...emptyFilters(), keyword: kw });
      q.set("mode", purpose === "thue" ? "Cho thuê" : "Mua bán");
      if (window.location.pathname !== goc) return diKetQua(`${goc}?${q.toString()}`, kw);
      onChange(gopCau(f, kw, purpose));
      window.history.replaceState(window.history.state, "", `${goc}?${q.toString()}`);
    }
    cuonToiKetQua();
  };
  // ĐỌC MỘT CÂU VÀO CÁC TRƯỜNG LỌC TẠI CHỖ — một đường cho Mua bán, Cho thuê, Dự án (cùng bộ đọc locTuCau):
  // Mua bán / Cho thuê: khu vực · loại hình · giá · phòng ngủ · lọc thêm, cả câu giữ làm từ khoá (vòng 2 dò nội dung)
  // Dự án: khu vực · loại hình (cùng cây loại hình), phần chưa đọc được (tên dự án, chủ đầu tư…) làm từ khoá
  const apDungCau = (cau: string) => {
    setSugOpen(false); dongMan(); setActiveIdx(-1);
    setDaTim(cau);
    // Ô tìm HIỆN ĐÚNG CÂU VỪA TÌM (01/11/2026): Dự án đọc hết câu vào trường thì từ khoá còn lại rỗng → ô từng hiện lại câu CŨ từ trang
    // chủ, gõ tiếp bị nối vào câu cũ ("căn hộ sơn tràcăn hộ sơn trà")
    setCauCu(cau);
    tuCau.current = true;
    try { sessionStorage.setItem("cvr-cau:" + window.location.pathname, cau); } catch { /* bỏ qua */ }
    if (mode === "duan") {
      // Dự án: chỉ Khu vực · Loại hình đọc từ câu; trường khách tự chọn (chủ đầu tư, tình trạng…) giữ; phần chưa đọc làm từ khoá
      const g = gopCau(f, cau, "ban");
      onChange({ ...f, locations: g.locations, types: g.types, tinhTrang: g.tinhTrang, keyword: chuChuaHieu(cau.replace(/(^|\s)dự\s+án(?=\s|$)/gi, " ")).replace(/,/g, "") });
    } else onChange(gopCau(f, cau, purpose));
    window.history.replaceState(window.history.state, "", `${window.location.pathname}?${filtersToParams({ ...emptyFilters(), keyword: cau }).toString()}`);
    cuonToiKetQua();
  };
  // câu đã tìm gần nhất — bấm Tìm lại cùng câu thì giữ nguyên các trường khách tự chỉnh sau đó
  const [daTim, setDaTim] = useState(f.keyword.trim());
  // Câu khách vừa gõ ở trang chủ rồi được đưa tới trang sạch (pSEO) — hiện lại trong ô để SỬA TIẾP như Google
  // (chủ dự án 17/10/2026). Chỉ để hiện; khách sửa là thành từ khoá thật. Đọc sau khi dựng trang (máy chủ không có sessionStorage).
  const [cauCu, setCauCu] = useState("");
  const [veChoGo, setVeChoGo] = useState(false); // trang này là trang kết quả của một vòng tìm → hiện nút ‹ về chỗ đang gõ
  // ĐIỆN THOẠI, ĐANG CUỘN (lên hay xuống) khi khối lọc đã dính trên đầu → thu gọn hàng trường lọc, chỉ chừa thanh tìm; DỪNG CUỘN thì hiện
  // lại (chủ dự án 02/11/2026: "cuộn xuống, cuộn lên thì ẩn, dừng lại thì hiện ra"). Chỉ khi dải lọc nằm trong khối dính (.khoi-loc-dinh:
  // trang chủ → Xem thêm, Mua bán, Cho thuê, Dự án). Thanh menu dưới cùng KHÔNG đụng tới.
  // KHÔNG XÊ DỊCH MÀN HÌNH: khi khối đã dính, hàng trường lọc NỔI ngay dưới thanh tìm (đè lên nội dung, không chiếm chỗ) → ẩn / hiện chỉ đổi
  // độ mờ, danh sách bên dưới không nhảy. dinh: bật khi cuộn quá mốc 80px, tắt khi về gần đầu (hai mốc khác nhau — không chập chờn ở ranh).
  // gắn theo dõi đúng lúc khung dải lọc có trên trang (lần dựng đầu có trang chưa có khung — useRef + [] thì không bao giờ gắn lại)
  const [daiLoc, setDaiLoc] = useState<HTMLDivElement | null>(null);
  const [dinh, setDinh] = useState(false);
  // Ẩn / hiện hàng trường khi cuộn: BỘ ĐO CHUNG với thanh dưới (08/11/2026 — cuộn xuống quá 12px mới ẩn, cuộn lên hiện ngay, dừng tay hiện
  // lại; hai thanh cùng nhịp). Trước: chạm vuốt là ẩn ngay → đọc chậm thì hàng trường nhấp nháy.
  const dangCuon = useAnKhiCuon();
  useEffect(() => {
    const khoi = daiLoc?.closest<HTMLElement>(".khoi-loc-dinh");
    if (!khoi) return;
    const dt = window.matchMedia("(max-width: 639px)");
    // ĐO MỖI LẦN CUỘN (không đo một lần lúc mở — trang chủ → Xem thêm mở danh sách đúng lúc trang đang nhảy, mốc đo lúc đó sai, phải cuộn
    // rất xa hàng trường mới ẩn: lỗi chủ dự án báo 02/11/2026): khối đã chạm chỗ dính sát logo và đã cuộn quá 80px thì bật; về gần đầu
    // trang hoặc khối rời chỗ dính thì tắt (hai mốc khác nhau — không chập chờn ở ranh)
    // tính NGAY trong lúc cuộn (một lần đo vị trí, rất nhẹ) — không chờ khung vẽ: trình duyệt hoãn khung vẽ khi trang chạy nền thì kẹt trạng thái
    const tinh = () => {
      const y = window.scrollY;
      const sat = khoi.getBoundingClientRect().top <= parseFloat(getComputedStyle(khoi).top) + 1;
      setDinh((cu) => dt.matches && sat && (cu ? y > 4 : y > 80));
    };
    // (Chỉ khách cuộn thật, bỏ vuốt trong bảng chọn — nay do bộ đo chung useAnKhiCuon lo.)
    tinh();
    window.addEventListener("scroll", tinh, { passive: true });
    return () => window.removeEventListener("scroll", tinh);
  }, [daiLoc]);
  const gonKhiCuon = dinh && dangCuon;
  useEffect(() => {
    try {
      // QUAY LẠI CHỖ ĐANG GÕ (chủ dự án 02/11/2026): câu gõ ở trang này nằm theo ĐÚNG BƯỚC LỊCH SỬ của trang (history.state.cvrCau) —
      // từ trang kết quả sau bấm Quay lại thì ô tìm hiện lại đúng câu đã gõ ở đây; vào trang bằng menu là bước mới, không có câu cũ
      // TRANG KẾT QUẢ CỦA VÒNG TÌM: trang mở ra từ ô tìm / đổi trường được đánh dấu cvrKq trên bước lịch sử của nó (xem diKetQua)
      const st = (history.state ?? {}) as Record<string, unknown>;
      const sCau = sessionStorage.getItem("cvr-cau:" + window.location.pathname);
      const tuTruong = sessionStorage.getItem("cvr-kq-den") === window.location.pathname;
      const s = sCau || (typeof st.cvrCau === "string" ? st.cvrCau : "");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- đọc một lần khi mở trang
      if (s) setCauCu(s);
      if (s || sCau || tuTruong) history.replaceState({ ...st, ...(s ? { cvrCau: s } : {}), ...(sCau || tuTruong ? { cvrKq: 1 } : {}) }, "");
      if (tuTruong) sessionStorage.removeItem("cvr-kq-den");
      setVeChoGo(!!(sCau || tuTruong || st.cvrKq) && history.length > 1);
      // ĐỌC MỘT LẦN RỒI BỎ (02/11/2026): để lại thì lần sau vào trang này bằng menu câu cũ lại hiện ra; tải lại trang đã có ?q= giữ câu
      sessionStorage.removeItem("cvr-cau:" + window.location.pathname);
    } catch { /* bỏ qua */ }
  }, []);
  // KHÁCH ĐÃ XOÁ CÂU (×, xoá tay, Làm mới) → XOÁ HẾT MỌI CHỖ GIỮ CÂU, không chỗ nào làm câu cũ hiện lại (chủ dự án 02/11/2026:
  // "bấm về trang chủ, hiện lại câu đó dù đã xoá" — "xử lý triệt để"): câu ghi tạm của trang chủ + mọi trang, và ?q= trên địa chỉ
  // (tải lại / Quay lại). Các trường lọc đang chọn (Khánh Hòa, Căn hộ…) ghi lại vào địa chỉ thay cho câu, tải lại vẫn đúng kết quả.
  // KHÁCH SỬA TRƯỜNG LỌC → câu cũ hết vai, ô tìm không hiện lại câu đó (02/11/2026 — cùng gốc với ListingBrowser doiBoLoc). Đọc câu vào
  // trường (apDungCau) cũng đổi trường: bỏ qua đúng lần đó.
  const khoaTruong = JSON.stringify({ ...f, keyword: "" });
  const truongCu = useRef(khoaTruong);
  const tuCau = useRef(false);
  useEffect(() => {
    if (khoaTruong === truongCu.current) return;
    truongCu.current = khoaTruong;
    if (tuCau.current) { tuCau.current = false; return; }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- trường vừa đổi do khách chọn
    if (!f.keyword.trim()) setCauCu("");
  }, [khoaTruong, f.keyword]);
  const coCau = (f.keyword || cauCu).trim().length > 0;
  const daCoCau = useRef(false);
  useEffect(() => {
    if (coCau) { daCoCau.current = true; return; }
    if (!daCoCau.current) return;
    try {
      sessionStorage.removeItem("cvr-tim-cuoi");
      Object.keys(sessionStorage).filter((k) => k.startsWith("cvr-cau:")).forEach((k) => sessionStorage.removeItem(k));
    } catch { /* bỏ qua */ }
    const u = new URL(window.location.href);
    if (u.searchParams.has("q")) {
      // ghi lại địa chỉ ĐÚNG THEO CÁC TRƯỜNG ĐANG CHỌN (anh 07/11/2026: chọn An Giang + Bắc Ninh, ô trống, mà địa chỉ giữ kv=Đà Nẵng — trước đây
      // chỉ thêm tham số còn thiếu, không thay khu vực cũ). Giữ mode / sapxep.
      const giu = ["mode", "sapxep"].map((k) => [k, u.searchParams.get(k)] as const);
      u.search = filtersToParams({ ...f, keyword: "" }).toString();
      giu.forEach(([k, v]) => { if (v) u.searchParams.set(k, v); });
      window.history.replaceState(window.history.state, "", u);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy khi ô vừa bị xoá trống
  }, [coCau]);

  const typed = f.keyword.trim().length > 0;
  // Panel: đang gõ → cụm khớp chữ gõ; CHẠM VÀO Ô CHƯA GÕ → lịch sử tìm + gợi ý phổ biến của đúng mục
  // (chủ dự án 17/10/2026: "Airbnb chỉ cần bấm vào là nó hiện thông minh về gợi ý").
  // lịch sử cũ (lưu trước khi sửa) cũng hiện theo câu đã sửa, cùng ý chỉ một dòng — không lặp lại "đát nên hoa xuan" (07/11/2026)
  const recentShown = useMemo(() => lichSuGon(recent).slice(0, 5), [recent, coDiaDanh]); // eslint-disable-line react-hooks/exhaustive-deps -- coDiaDanh: sửa lại khi địa danh về

  // ── LOẠI DẦN GỢI Ý LẠC ĐỀ ────────────────────────────────────────────────
  // Câu đã nêu RÕ mục đích (mua bán / cho thuê / dự án) hoặc loại hình → bỏ các
  // gợi ý thuộc mục đích & loại hình KHÁC cho chính xác. Từ khoá CHUNG CHUNG
  // (không nêu gì) → giữ nguyên, cứ hiển thị đủ để người dùng tự chọn.
  // Gõ sai chính tả / dính chữ ("Căn họi … tạiphan thiết") → hiểu theo câu đã sửa, như Google
  // GÕ MƯỢT (chủ dự án 20/10/2026): chữ trong ô hiện ngay; sửa chính tả + dò gợi ý (nặng: cả bộ địa danh) chạy trên bản HOÃN
  // của từ khoá — React làm lúc rảnh, không chặn phím gõ. Gợi ý theo kịp ngay khi khách ngừng tay.
  const kwHoan = useDeferredValue(f.keyword);
  // Tên dự án THẬT — nạp một lần khi khách bắt đầu gõ (lib/duAnTen), dùng chung với ô tìm trang chủ
  const [dsDuAn, setDsDuAn] = useState<DuAnTen[]>(() => dsDuAnDaNap() ?? []);
  useEffect(() => { if (kwHoan.trim() && !dsDuAn.length) void napDsDuAn().then(setDsDuAn); }, [kwHoan, dsDuAn.length]);
  const kwHieu = useMemo(() => (kwHoan.trim() ? suaChinhTa(kwHoan) ?? kwHoan : kwHoan), [kwHoan, coDiaDanh]); // eslint-disable-line react-hooks/exhaustive-deps
  const yDinh = parseQuery(kwHieu);
  const mucDich = yDinh.purpose ?? purpose;
  const roNghia = yDinh.purpose != null || yDinh.types.length > 0;
  const HREF_MUC_DICH: Record<string, string> = { "/mua-ban": "ban", "/cho-thue": "thue", "/du-an": "duan" };
  const dungY = (s: Suggestion) => {
    if (!roNghia) return true;
    if (s.kind === "Mục đích") return HREF_MUC_DICH[s.href ?? ""] === mucDich;
    if (s.kind === "Loại hình" && s.type) {
      if (!typeOptions.includes(s.type)) return false; // danh mục của mục đích khác
      if (!yDinh.types.length) return true;
      const n = normalizeVi(s.type);
      return yDinh.types.some((t) => n.includes(normalizeVi(t)));
    }
    return true;
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- dungY suy ra từ kwHieu + typeOptions
  const typedHits = useMemo(() => (typed ? suggest(kwHieu, 12).filter(dungY).slice(0, 6) : []), [typed, kwHieu, typeOptions, purpose, coDiaDanh]);
  // LUÔN có gợi ý (kiểu Google): gõ mà không khớp gì → hiện GỢI Ý PHỔ BIẾN thay vì để trống.
  const noHits = typed && typedHits.length === 0;
  // GỢI Ý BẬC THANG — dựng từ chính câu đang gõ, xếp từ khớp đầy đủ → nới dần.
  // VD "Đất nền tại Đà Nẵng giá dưới 3 tỷ" → [Đất nền · Đà Nẵng · dưới 3 tỷ] →
  // [Đất nền · Đà Nẵng] → [Tất cả đất nền] → [BĐS tại Đà Nẵng] → [BĐS dưới 3 tỷ].
  // GỢI Ý THEO DỮ LIỆU THẬT dùng chung mọi ô tìm (máy chủ đếm tin — lib/goiYThat, chủ dự án 21/10/2026): mục đích + loại hình +
  // khu vực + đặc điểm, chỉ câu có tin, giá và nơi thực tế. Máy chủ lỗi → gợi ý theo ý câu ở máy khách (goiYTheoY) làm dự phòng.
  // trang Dự án (hintMode duan): gợi ý máy chủ của mục Dự án — đọc loại hình, tỉnh thành, mục đích trong câu (gợi ý tổng, lib/goiYTong)
  // GỢI Ý THEO MỤC ĐÍCH CỦA CÂU (chủ dự án 02/11/2026: "gõ câu mới, mục đích khác trang hiện tại thì phải chuyển qua đúng tab"): câu nói
  // rõ mục đích (bộ đọc chung docMucDich, như trang chủ) → gợi ý của mục đó, bấm vào là sang đúng tab; câu không nói → mục trang đang đứng
  const mucCau = useMemo(() => (typed ? docMucDich(kwHieu, () => dsDuAn.length > 0 && (!!timDuAn(kwHieu, dsDuAn, false) || !!timChuDauTu(kwHieu, dsDuAn.map((d) => d.cdt)))) : null), [typed, kwHieu, dsDuAn]);
  const mucGoiY = mucCau ?? (hintMode === "duan" ? "duan" : purpose === "thue" ? "thue" : "ban");
  // GỢI Ý GIỮ MỤC ĐÍCH CỦA CÂU (lỗi 9, 07/11/2026: gõ "bán đất huế" ở Cho thuê → gợi ý "đất nền tại huế", mất chữ "bán")
  const coMucDich = (nhan: string, m: string) => {
    const n = normalizeVi(nhan);
    if (/^(ban|mua|cho thue|thue|can mua|can thue|du an)/.test(n)) return nhan;
    return m === "thue" ? `cho thuê ${nhan}` : m === "ban" ? `bán ${nhan}` : nhan;
  };
  const goiYThatDs = useGoiYThat(typed ? kwHieu : "", mucGoiY, !compact);
  const bacThang: Suggestion[] = useMemo(() => (typed
    ? (goiYThatDs ?? goiYTheoY(kwHieu, mucGoiY === "thue" ? "thue" : "ban", dsDuAn)).map((g) => ({ label: coMucDich(g.nhan, mucGoiY), kind: "Gợi ý" as const, href: g.href }))
    : []), [typed, kwHieu, mucGoiY, coDiaDanh, dsDuAn, goiYThatDs]); // eslint-disable-line react-hooks/exhaustive-deps
  // CHƯA GÕ → CHỈ những lần khách đã tìm, như Google (chủ dự án 17/10/2026: bỏ "gợi ý phổ biến" toàn tên tỉnh trơn — vô dụng)
  // Bỏ gợi ý khớp ký tự kiểu Google (địa danh trùng tên tỉnh khác, "Tất cả biệt thự"…) — chủ dự án 21/10/2026: chỉ gợi ý theo ý câu
  // Ô TÌM PHẢI HƠN CHỌN TRƯỜNG (chủ dự án 01/11/2026, ảnh trang Dự án gõ "Căn ho" chỉ ra một tên dự án): gõ là đọc TỈNH THÀNH · LOẠI
  // HÌNH · MỤC ĐÍCH (gợi ý máy chủ — "Dự án căn hộ chung cư tại…", dự án đúng loại, Bán / Cho thuê), rồi mới đến dự án khớp tên theo
  // các trường đang chọn (goiYRieng), không lặp
  // ĐANG GÕ → CÂU ĐÃ TÌM TRƯỚC ĐÂY bắt đầu bằng chữ đang gõ lên ĐẦU, biểu tượng đồng hồ, như Google (anh 07/11/2026: "nhận từ cũ tao gõ")
  const goDau = normalizeVi(f.keyword.trim());
  const ganDayKhop = typed ? recent.filter((r) => { const n = normalizeVi(r.label); return n.startsWith(goDau) && n !== goDau; }).slice(0, 3) : [];
  const goiYGo = goiYRieng && mucGoiY === "duan" ? [...bacThang, ...goiYRieng(kwHoan).filter((s) => !bacThang.some((b) => b.href === s.href || b.label === s.label))] : bacThang;
  const panelItems: Suggestion[] = typed
    ? [...ganDayKhop, ...goiYGo.filter((s) => !ganDayKhop.some((r) => normalizeVi(r.label) === normalizeVi(s.label)))]
    : recentShown; // tên dự án (chữ Anh) không qua sửa chính tả
  const soLichSu = typed ? ganDayKhop.length : recentShown.length; // số dòng đầu là lịch sử (đồng hồ, có nút xoá)
  // Câu dài hiếm khi khớp NGUYÊN VĂN một mục nào — nhưng nếu bóc được tiêu chí
  // (loại hình · phường/quận · giá…) thì KHÔNG được báo "không có kết quả",
  // phải nói đã hiểu gì và gợi ý theo đúng tiêu chí đó.
  const hieuY = bacThang.length > 0;
  // KHÔNG bao giờ báo "không có kết quả" ngay lúc gõ: lúc này mới chỉ chưa khớp
  // DANH MỤC, chưa hề dò vào tin. Dòng đầu panel vẫn tìm được bằng chính chữ đó.
  const dongDanDat = hieuY
    ? "Gợi ý theo tiêu chí trong câu bạn gõ:"
    : `Tìm “${f.keyword.trim()}” trong toàn bộ tin đăng, hoặc chọn gợi ý:`;

  const applySuggestion = (s: Suggestion) => {
    pushRecent(s);
    setSugOpen(false);
    dongMan();
    setActiveIdx(-1);
    // GỢI Ý CÂU CHO CHÍNH TRANG ĐANG ĐỨNG (/mua-ban?q=…, /du-an?q=…): đổi địa chỉ thôi thì trang không đọc lại (chỉ đọc địa chỉ lúc
    // mở) — danh sách đứng yên, bấm "không có tác dụng gì" (01/11/2026). Đọc câu đổ thẳng vào các trường lọc tại chỗ.
    if (s.href) {
      const u = new URL(s.href, window.location.origin);
      const cau = u.searchParams.get("q");
      if (cau && u.pathname === window.location.pathname.replace(/\/trang\/\d+$/, "").replace(/\/$/, "")) { apDungCau(cau); return; }
    }
    // Sản phẩm / Dự án / Tin tức → mở thẳng trang chi tiết (đã là "kết quả").
    if (s.href) {
      if (/^\/(mua-ban|cho-thue)(\/|\?|$)|^\/du-an(\?|$)/.test(s.href)) return diKetQua(s.href, s.label);
      boQuaLui();
      router.push(s.href);
      return;
    }
    // Dựng bộ lọc MỚI từ gợi ý rồi RA KẾT QUẢ NGAY (kiểu Google) — truyền thẳng bộ lọc
    // vừa dựng cho onSearch, tránh dùng state cũ.
    let next: Filters = f;
    if (s.patch) {
      // Gợi ý bậc thang: đổ THẲNG nhiều trường lọc cùng lúc.
      // · Bậc dựng từ TIÊU CHÍ (loại hình/khu vực/giá) → xoá ô từ khoá (tiêu chí đã ở bộ lọc).
      // · Bậc dựng từ CHÍNH CHỮ người gõ → giữ nguyên từ khoá.
      next = { ...f, ...(s.patch.keyword != null ? s.patch : { ...s.patch, keyword: "" }) };
    } else if (s.kind === "Khu vực" && s.province) {
      // Thêm khu vực vào danh sách ĐA CHỌN (không ghi đè, không trùng, tối đa 5).
      const sel: LocationSel = { province: s.province, district: s.district || undefined, ward: s.ward || undefined };
      const dup = f.locations.some((l) => sameLocation(l, sel));
      const locations = dup || f.locations.length >= MAX_LOCATIONS ? f.locations : [...f.locations, sel];
      next = { ...f, locations, keyword: "" };
    } else if (s.kind === "Loại hình" && s.type) {
      next = { ...f, types: f.types.includes(s.type) ? f.types : [...f.types, s.type], keyword: "" };
    } else if (s.keyword) {
      // CÂU CHỈ CÓ CHỮ (tìm kiếm gần đây, gợi ý câu): ĐỌC LẠI CÂU như gõ + Enter — câu làm chủ các trường (chủ dự án 07/11/2026: bấm
      // "bán căn hộ nha trang" khi đang lọc Đà Nẵng "phải search ra Nha Trang"; trước đây gắn chữ vào trường cũ → 0 tin)
      onChange({ ...f, keyword: s.keyword });
      chayTim(undefined, false, s.keyword);
      return;
    }
    onChange(next);
    // Bấm một dòng gợi ý = ra kết quả NGAY (không phải bấm thêm nút Tìm):
    // trang chủ → sang trang kết quả · trang danh sách → cuộn xuống kết quả.
    chayTim(next, false); // đã pushRecent(s) ở trên, không lưu lại lần nữa
  };

  // Nút ↖ — CHÈN gợi ý vào ô tìm để sửa tiếp, KHÔNG tìm/điều hướng ngay (kiểu Google).
  const insertSuggestion = (s: Suggestion) => {
    set({ keyword: s.keyword || s.label });
    setSugOpen(true);
    setActiveIdx(-1);
    // Con trỏ đứng CUỐI câu vừa chép vào (chủ dự án 20/10/2026) — chờ ô nhận chữ mới rồi mới đặt
    requestAnimationFrame(() => {
      const o = (overlay ? overlayInputRef : inputRef).current;
      if (!o) return;
      o.focus();
      o.setSelectionRange(o.value.length, o.value.length);
      o.scrollTop = o.scrollHeight;
    });
  };

  // Điều hướng bằng phím trong panel gợi ý.
  const onKeyNav = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!sugOpen) { setSugOpen(true); return; }
      setActiveIdx((i) => Math.min(i + 1, panelItems.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      if (sugOpen && activeIdx >= 0 && panelItems[activeIdx]) {
        e.preventDefault();
        applySuggestion(panelItems[activeIdx]);
      } else {
        // Enter (PC & điện thoại): LUÔN chạy tìm — kể cả khi chưa có gợi ý nào khớp.
        chayTim();
      }
    } else if (e.key === "Escape") {
      setSugOpen(false);
      setActiveIdx(-1);
    }
  };


  const areaLabel = areaRangeText(f.areaMin, f.areaMax);
  const priceLabel = priceRangeText(f.priceMin, f.priceMax);
  const locLabel = nhanNoi(f.locations);
  const typeLabel = nhanLoai(f.types, typeGroups); // mục cha + số mục con (02/11/2026)
  // Lọc thêm ĐẶC THÙ theo ý định: mua bán = Hướng + Pháp lý · cho thuê = Nội thất.
  // + 2 công tắc Tin xác thực / Môi giới chuyên nghiệp (đã gộp vào drawer "Lọc thêm").
  const moreCount =
    (f.project ? 1 : 0) +
    (f.beds ? 1 : 0) +
    (purpose === "ban" ? (f.direction ? 1 : 0) + (f.legal ? 1 : 0) : (f.furnishing ? 1 : 0)) +
    (f.verified ? 1 : 0) + (f.broker ? 1 : 0) + (f.dacDiem?.length ?? 0);

  // LỐI RA của mỗi bảng chọn (chủ dự án 01/11/2026): một nút "Xem N tin" ghi đúng số kết quả theo lựa chọn — bấm là đóng bảng, tới kết quả
  const chuXem = nhanXem ?? (soKetQua != null ? `Xem ${soKetQua} tin` : "Tìm kiếm");
  // CƠ CHẾ CHỌN TRƯỜNG (chủ dự án, đã chốt): trường CHỌN MỘT (giá, diện tích, chủ đầu tư, dự án, tình trạng) bấm chọn là TỰ TÌM;
  // trường CHỌN NHIỀU (khu vực, loại hình, lọc thêm) tick xong bấm ÁP DỤNG là TỰ TÌM — hiện ra kết quả.
  // Đổi trường xong: câu cũ trong ô không còn là "câu đã tìm" — Enter / bấm lại câu đó thì đọc lại câu (lỗi 15, 07/11/2026)
  const xongTruong = (close: () => void) => { close(); chayTim(undefined, true, undefined, true); setDaTim(""); };
  // TRƯỜNG CHỌN NHIỀU = BẢN NHÁP (chủ dự án 07/11/2026, tệp yêu cầu 03/11 mục 2: "trường nào chọn mà có nhiều trường, chỉ search khi bấm
  // Áp dụng"): tick / bỏ tick / Đặt lại trong bảng chỉ ghi vào nháp — kết quả, địa chỉ trang KHÔNG đổi. Bấm Áp dụng mới đưa nháp vào bộ
  // lọc và tìm MỘT lần. Đóng bảng không Áp dụng → bỏ nháp. (Trước: mỗi cú tick đổi kết quả, tick trọn một nhóm là trang nhảy ngay.)
  const [nhap, setNhap] = useState<Filters | null>(null);
  const g = nhap ?? f; // giá trị hiện trong bảng chọn nhiều đang mở
  const setN = (patch: Partial<Filters>) => setNhap((n) => ({ ...(n ?? f), ...patch }));
  const moNhap = (mo: boolean) => { if (!mo) setNhap(null); }; // đóng bảng = bỏ nháp chưa Áp dụng
  const apDungNhap = (close: () => void) => {
    const n = nhap;
    close();
    const moi = n ? capNhatCau(n) : null;
    if (moi) onChange(moi);
    // TÌM ĐÚNG THEO TRƯỜNG VỪA CHỌN (anh 07/11/2026: chọn An Giang + Bắc Ninh, bấm Tìm mà nhảy về Đà Nẵng): truyền thẳng bộ lọc mới — không
    // để chayTim đọc lại CÂU CŨ trong ô ("nhà đất đà nẵng") rồi câu cũ đè lên trường mới
    chayTim(onSearch && moi ? moi : undefined, true, undefined, true);
    setDaTim("");
  };
  const loiRaNhap = (close: () => void, datLai: () => void) => <NutXem nhan={chuXem} onClick={() => apDungNhap(close)} onReset={datLai} />;
  // Điện thoại: mỗi ô rộng vừa nội dung (hàng cuộn ngang). Máy tính: các ô CHIA ĐỀU hàng, chọn xong không đổi cỡ (01/11/2026).
  // PC: mỗi trường rộng ít nhất bằng chữ (anh 26/11/2026: "Mua bán · Cho thuê bị che"), dư chỗ giãn đều, màn hẹp xuống hàng — không cắt chữ
  const ddClass = "shrink-0 sm:min-w-fit sm:flex-1";

  // ===== "Loại nhà đất" — dòng 2 (bố cục Batdongsan) =====
  const typeDropdown = (
    <FilterDropdown label="Loại BĐS" summary={typeLabel} active={f.types.length > 0} panelClassName="w-72" compact={compact} className={ddClass} onMo={moNhap}>
      {({ close }) => {
        // LOGIC CHỌN LOẠI HÌNH (chủ dự án 20/10/2026): chưa chọn loại nào = TẤT CẢ (không lọc). Bấm "Tất cả" = bỏ lọc;
        // đang "Tất cả" mà bấm một loại = chỉ loại đó; chọn đủ mọi loại = quay về "Tất cả" (không hiện "13 loại hình").
        // Chọn nhiều → ghi NHÁP (g / setN), Áp dụng mới tìm (07/11/2026)
        const doiLoai = (t: string, checked: boolean) => {
          const next = checked ? g.types.filter((x) => x !== t) : [...g.types, t];
          setN({ types: typeOptions.every((x) => next.includes(x)) ? [] : next });
        };
        return (
          <div>
            <DaChon muc={loaiTheoCha(g.types, typeGroups).map((nh) => ({ nhan: nh.nhan, bo: () => setN({ types: g.types.filter((y) => !nh.cac.includes(y)) }) }))} macDinh="Tất cả loại nhà đất" />
            {/* "Tất cả" KHÔNG lặp hai lần (chủ dự án 01/11/2026): chưa chọn gì thì dòng đã chọn trên cùng ghi "Tất cả …"; bỏ chọn bằng × hoặc Đặt lại */}

            <div className="mt-1 space-y-1.5 pr-1">
              {/* NHÓM CÓ MỤC ĐÃ CHỌN LÊN ĐẦU, trong nhóm mục đã chọn lên trước — chốt lúc mở bảng (02/11/2026) */}
              <DaChonLenDau ds={(() => {
                // LUÔN ĐỦ LỰA CHỌN (anh 07/11/2026: "chọn gì thì có quyền chọn, search ra có hay không thì theo dữ liệu") — không ẩn loại không có tin
                return typeGroups.map((g0) => ({ ...g0, du: g0.items }));
              })()}
                khoa={(nh) => nh.label} daChon={(nh) => nh.items.some((t) => g.types.includes(t))}>
              {(dsNhom) => dsNhom.map((nh) => (
                <div key={nh.label}>
                  {/* Bấm NHÓM = chọn cả nhóm; muốn chi tiết thì bấm loại con (chủ dự án 01/11/2026) */}
                  {(() => {
                    const ca = nh.items.every((t) => g.types.includes(t));
                    const doiNhom = () => {
                      // TICK NHÓM = CẢ NHÓM (07/11/2026: trước chỉ lấy loại đang có tin → nút ghi "Căn hộ, chung cư (2)", tick Đất ra trang đất nền dự án)
                      const next = ca ? g.types.filter((x) => !nh.du.includes(x)) : [...new Set([...g.types, ...nh.du])];
                      setN({ types: typeOptions.every((x) => next.includes(x)) ? [] : next });
                    };
                    return (
                      <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 pb-0.5 pt-1.5 text-sm font-semibold text-cvr-ink transition hover:bg-black/5">
                        <input type="checkbox" checked={ca} onChange={doiNhom} className="h-4 w-4 shrink-0 accent-cvr-blue" />
                        <span className="truncate">{nh.label}</span>
                      </label>
                    );
                  })()}
                  <DaChonLenDau ds={nh.items} khoa={(t) => t} daChon={(t) => g.types.includes(t)}>
                  {(dsLoai) => dsLoai.map((t) => {
                    const checked = g.types.includes(t);
                    return (
                      <label
                        key={t}
                        className="flex cursor-pointer items-center gap-2.5 rounded-lg py-1.5 pl-8 pr-2 text-sm text-cvr-ink/80 transition hover:bg-black/5"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => doiLoai(t, checked)}
                          className="h-4 w-4 shrink-0 accent-cvr-blue"
                        />
                        <span className="flex-1 truncate">{tenLoai(t)}</span>
                        {/* bỏ số đếm cạnh lựa chọn (anh 07/11/2026: kết quả do dữ liệu quyết định) */}
                      </label>
                    );
                  })}
                  </DaChonLenDau>
                </div>
              ))}
              </DaChonLenDau>
            </div>

            {loiRaNhap(close, () => setN({ types: [] }))}
          </div>
        );
      }}
    </FilterDropdown>
  );

  // ===== Các dropdown chi tiết — dòng 2 (thứ tự hiển thị xếp ở phần return) =====
  // Khu vực — ĐA CHỌN (tối đa 5) theo tầng Tỉnh→Quận→Phường (kiểu Batdongsan)
  const locationDropdown = (
      <FilterDropdown label="Toàn quốc" tieuDe="Khu vực" giuCo summary={locLabel} active={f.locations.length > 0} panelClassName="w-96" compact={compact} className={ddClass} onMo={moNhap}>
        {({ close }) => (<>
          {/* Chọn nhiều khu vực → NHÁP, Áp dụng mới tìm (07/11/2026) */}
          <LocationPanel
            locations={g.locations}
            onChange={(locations) => setN({ locations })}
            demTheoNoi={demTheoNoi}
            // "Xong" = kết thúc chọn VÀ ra kết quả ngay (đóng bảng rồi chạy tìm),
            // không phải chỉ đóng bảng để khách ngồi đoán đã tìm hay chưa.
            onClose={() => apDungNhap(close)}
            onApDung={() => apDungNhap(close)}
            onDatLai={() => setN({ locations: [] })}
          />
          </>
        )}
      </FilterDropdown>
  );


  // Khoảng giá (tên nhãn kiểu Batdongsan)
  const priceDropdown = (
      <FilterDropdown label="Khoảng giá" summary={priceLabel} active={f.priceMin != null || f.priceMax != null} panelClassName="w-80" compact={compact} className={ddClass}>
        {({ close }) => (<>
          <DaChon muc={priceLabel ? [{ nhan: priceLabel, bo: () => { set({ priceMin: null, priceMax: null }); xongTruong(close); } }] : []} onBoHet={() => set({ priceMin: null, priceMax: null })} />
          <RangePanel
            key={`${f.priceMin}-${f.priceMax}`}
            unit="tỷ"
            step={0.5}
            sliderMax={50}
            min={f.priceMin}
            max={f.priceMax}
            presets={priceRangesFor(purpose)}
            onPick={(min, max) => set({ priceMin: min, priceMax: max })}
            onReset={() => set({ priceMin: null, priceMax: null })}
            onApply={() => xongTruong(close)}
          />
          {/* trường CHỌN MỘT: không nút Áp dụng — bấm mốc / phím Tìm / thả thanh trượt là tìm (chủ dự án 01/11/2026) */}
        </>)}
      </FilterDropdown>
  );

  // Diện tích
  const areaDropdown = (
      <FilterDropdown label="Diện tích" summary={areaLabel} active={f.areaMin != null || f.areaMax != null} panelClassName="w-80" compact={compact} className={ddClass}>
        {({ close }) => (<>
          <DaChon muc={areaLabel ? [{ nhan: areaLabel, bo: () => { set({ areaMin: null, areaMax: null }); xongTruong(close); } }] : []} onBoHet={() => set({ areaMin: null, areaMax: null })} />
          <RangePanel
            key={`${f.areaMin}-${f.areaMax}`}
            unit="m²"
            step={10}
            sliderMax={purpose === "thue" ? 5000 : 500}
            min={f.areaMin}
            max={f.areaMax}
            presets={areaRangesFor(purpose, f.types)}
            onPick={(min, max) => set({ areaMin: min, areaMax: max })}
            onReset={() => set({ areaMin: null, areaMax: null })}
            onApply={() => xongTruong(close)}
          />
          {/* trường CHỌN MỘT: không nút Áp dụng (như Khoảng giá) */}
        </>)}
      </FilterDropdown>
  );

  // "Lọc" — phòng ngủ + hướng + pháp lý/nội thất (đứng ĐẦU dòng 2, kiểu Batdongsan)
  const moreDropdown = (
      <FilterDropdown
        label="Lọc thêm"
        summary={moreCount ? `Lọc thêm (${moreCount})` : ""}
        active={moreCount > 0}
        panelClassName="w-80"
        className={ddClass}
        compact={compact}
        onMo={moNhap}
      >
        {({ close }) => (
          <div className="space-y-4">
            {/* Lọc thêm CHỈ thứ mục Mua bán / Cho thuê cần (chủ dự án 01/11/2026: Dự án đã có mục riêng — không nhồi vào đây); dự án
                đang lọc (đến từ ô tìm) vẫn hiện ở Đã chọn để bỏ */}
            <DaChon muc={[
              ...(g.project ? [{ nhan: g.project, bo: () => setN({ project: "" }) }] : []),
              ...(g.beds ? [{ nhan: g.beds === 5 ? "5+ PN" : `${g.beds} PN`, bo: () => setN({ beds: 0 }) }] : []),
              ...(g.direction ? [{ nhan: g.direction, bo: () => setN({ direction: "" }) }] : []),
              ...(g.legal ? [{ nhan: g.legal, bo: () => setN({ legal: "" }) }] : []),
              ...(g.furnishing ? [{ nhan: g.furnishing, bo: () => setN({ furnishing: "" }) }] : []),
              ...(g.verified ? [{ nhan: "Tin xác thực", bo: () => setN({ verified: false }) }] : []),
              ...(g.broker ? [{ nhan: "Môi giới chuyên nghiệp", bo: () => setN({ broker: false }) }] : []),
              ...(g.dacDiem ?? []).map((d) => ({ nhan: tenDacDiem(d), bo: () => setN({ dacDiem: (g.dacDiem ?? []).filter((x) => x !== d) }) })),
            ]} onBoHet={() => setN({ project: "", beds: 0, direction: "", legal: "", furnishing: "", verified: false, broker: false, dacDiem: [] })} />
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-cvr-muted">Số phòng ngủ</p>
              <div className="flex flex-wrap gap-1.5">
                {bedroomOptions.map((n) => (
                  <Chip key={n} active={g.beds === n} onClick={() => setN({ beds: g.beds === n ? 0 : n })}>
                    {n === 5 ? "5+ PN" : `${n} PN`}
                  </Chip>
                ))}
              </div>
            </div>
            {purpose === "ban" && (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-cvr-muted">Hướng nhà</p>
                <div className="flex flex-wrap gap-1.5">
                  {directionOptions.map((d) => (
                    <Chip key={d} active={g.direction === d} onClick={() => setN({ direction: g.direction === d ? "" : d })}>
                      {d}
                    </Chip>
                  ))}
                </div>
              </div>
            )}
            {/* Đặc thù theo ý định: MUA BÁN → Pháp lý · CHO THUÊ → Nội thất */}
            {purpose === "ban" ? (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-cvr-muted">Pháp lý</p>
                <div className="flex flex-wrap gap-1.5">
                  {legalOptions.map((x) => (
                    <Chip key={x} active={g.legal === x} onClick={() => setN({ legal: g.legal === x ? "" : x })}>
                      {x}
                    </Chip>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-cvr-muted">Nội thất</p>
                <div className="flex flex-wrap gap-1.5">
                  {furnishingOptions.map((x) => (
                    <Chip key={x} active={g.furnishing === x} onClick={() => setN({ furnishing: g.furnishing === x ? "" : x })}>
                      {x}
                    </Chip>
                  ))}
                </div>
              </div>
            )}
            <NhomDacDiem chon={g.dacDiem ?? []} types={g.types} onDoi={(ds) => setN({ dacDiem: ds })} />
            {/* Công tắc chuyển từ thanh chính vào đây (theo mockup): Tin xác thực · Môi giới chuyên nghiệp */}
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-cvr-muted">Lọc khác</p>
              <div className="space-y-1">
                <SwitchRow label="Tin xác thực" checked={g.verified} onChange={(v) => setN({ verified: v })} />
                <SwitchRow label="Môi giới chuyên nghiệp" checked={g.broker} onChange={(v) => setN({ broker: v })} />
              </div>
            </div>
            {/* Lọc thêm gồm NHIỀU trường → NHÁP, Áp dụng mới tìm (07/11/2026) */}
            {loiRaNhap(close, () => setN({ project: "", beds: 0, direction: "", legal: "", furnishing: "", verified: false, broker: false, dacDiem: [] }))}
          </div>
        )}
      </FilterDropdown>
  );

  // ===== Danh sách gợi ý — DÙNG CHUNG cho dropdown (desktop) & trang tìm toàn màn hình (mobile) =====
  const suggestionRows = panelItems.map((s, i) => {
    const header = !typed
      ? i === 0 && recentShown.length > 0 ? "recent" : i === recentShown.length ? "popular" : ""
      : "";
    return (
      <div key={`${s.label}-${i}`}>
        {header === "popular" && (
          <div className="px-2.5 pb-1 pt-2 text-[12px] font-semibold text-cvr-muted">Gợi ý phổ biến</div>
        )}
        {header === "recent" && (
          <div className="flex items-center justify-between px-2.5 pb-1 pt-1 text-[12px] font-semibold text-cvr-muted">
            <span>Tìm kiếm gần đây</span>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={clearRecent} className="text-cvr-muted transition hover:text-cvr-ink hover:underline">Xoá tất cả</button>
          </div>
        )}
        <div className={`group flex items-center rounded-lg pr-1 transition ${i === activeIdx ? "bg-black/[0.06]" : "hover:bg-black/5"}`}>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            // CHỈ CHUỘT THẬT DI CHUYỂN mới đánh dấu dòng (lỗi 3, 07/11/2026): ngón tay / con trỏ đứng sẵn chỗ danh sách hiện ra đã "chọn" dòng
            // đầu → Enter lấy câu gợi ý thay câu khách gõ
            onPointerMove={(e) => { if (e.pointerType === "mouse") setActiveIdx(i); }}
            onClick={() => applySuggestion(s)}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[15px]"
          >
            <span className="flex w-5 shrink-0 justify-center text-cvr-muted">
              <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.7} viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d={i < soLichSu ? ICON_CLOCK : ICON_SEARCH} />
              </svg>
            </span>
            <span className="min-w-0 flex-1 break-words"><HighlightLabel label={s.label} q={typed ? f.keyword : ""} /></span>
          </button>
          {/* ↖ Chèn gợi ý vào ô tìm để sửa tiếp (không tìm ngay) — kiểu Google */}
          <button
            type="button"
            aria-label="Chèn vào ô tìm kiếm"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => { e.stopPropagation(); insertSuggestion(s); }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-cvr-faint transition hover:bg-black/10 hover:text-cvr-ink active:scale-95"
          >
            <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d={ICON_INSERT} />
            </svg>
          </button>
          {/* × — XOÁ RIÊNG dòng lịch sử này (chỉ hiện với mục "Tìm kiếm gần đây") */}
          {i < soLichSu && (
            <button
              type="button"
              aria-label={`Xoá "${s.label}" khỏi lịch sử`}
              title="Xoá khỏi lịch sử"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => { e.stopPropagation(); removeRecent(s.label); }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-cvr-faint transition hover:bg-black/10 hover:text-cvr-ink active:scale-95"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>
    );
  });

  // ===== CÁC TRƯỜNG LỌC — KHAI MỘT LẦN, MỖI MÁY ĐẶT ĐÚNG MỘT CHỖ (01/11/2026) =====
  // Điện thoại: trong màn gõ, ngay dưới ô gõ · Máy tính: ngay dưới ô tìm ngoài trang. Không bao giờ dựng hai nơi cùng lúc — dựng hai nơi
  // thì bấm một nút mở cả bảng của nơi kia (hai bảng chồng nhau).
  // Trường MỤC ĐÍCH (chỉ danh sách tổng): trường chọn một — chọn là lọc ngay, không nút Áp dụng
  const NHAN_MD = { "tat-ca": "Tất cả", ban: "Mua bán", thue: "Cho thuê" } as const;
  const mucDichDropdown = mucDichTong ? (
      <FilterDropdown label="Mua bán · Cho thuê" tieuDe="Mua bán · Cho thuê" summary={mucDichTong.gia === "tat-ca" ? undefined : NHAN_MD[mucDichTong.gia]} active={mucDichTong.gia !== "tat-ca"} panelClassName="w-64" compact={compact} className={ddClass}>
        {({ close }) => (
          <div className="py-1">
            {(["tat-ca", "ban", "thue"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => { mucDichTong.doi(v); close(); }}
                className={`flex min-h-[44px] w-full items-center justify-between px-4 text-left text-[15px] active:bg-cvr-surface ${mucDichTong.gia === v ? "font-semibold text-cvr-ink" : "text-cvr-body"}`}
              >
                {NHAN_MD[v]}
                {mucDichTong.gia === v && <svg className="h-4 w-4 text-cvr-blue" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24" aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
              </button>
            ))}
          </div>
        )}
      </FilterDropdown>
  ) : null;

  const cacTruong = hangLoc ?? <>
    {mucDichDropdown}
    {locationDropdown}
    {typeDropdown}
    {priceDropdown}
    {areaDropdown}
    {moreDropdown}
  </>;

  // ===== Ô từ khoá + nút tìm kiếm (dùng chung) =====
  const searchBox = (
    <>
    {/* Trang danh sách: ô tìm co giãn hết khung, nút "Xem bản đồ" nằm SÁT MÉP PHẢI
        → không còn mảng trống hụt bên phải như khi giới hạn bề ngang. */}
    <div ref={boxRef} className={compact ? "flex w-full gap-2.5" : "flex w-full gap-2.5"}>
      {/* NÚT VỀ CHỖ ĐANG GÕ (chủ dự án 02/11/2026: "chưa có nút điều hướng về chỗ đang gõ"): chỉ hiện ở trang kết quả của một vòng tìm
          (cvrKq) — bấm là về đúng trang khách đứng gõ tìm (luật một vòng tìm: trang kết quả thay nhau nên một bước lùi là về chỗ gõ) */}
      {!compact && veChoGo && (
        <button type="button" aria-label="Quay lại chỗ đang tìm" title="Quay lại chỗ đang tìm" onClick={() => history.back()}
          // Trang đã có thanh "‹ tên trang" (BackBar — trang tin, dự án mở danh sách "Xem thêm" tại chỗ) → không vẽ ‹ thứ hai (anh 03/12/2026)
          className="-ml-1 -mr-1.5 flex h-10 w-7 shrink-0 items-center justify-center rounded-full text-cvr-ink active:bg-cvr-surface sm:h-12 max-lg:[html:has(.thanh-quay-lai)_&]:hidden">
          {/* cùng kiểu nút ‹ của màn tìm (mũi tên trơn), gọn, cao bằng ô tìm, căn giữa theo ô */}
          <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24" aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
        </button>
      )}
      <div className={compact ? "relative flex-1" :"relative flex h-10 min-w-0 flex-1 items-center rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.12)] ring-1 ring-black/12 transition sm:bg-cvr-surface sm:shadow-none focus-within:ring-2 focus-within:ring-cvr-blue/40 sm:h-12 sm:rounded-xl sm:ring-1"}>
        {/* Kính lúp trái — trang Mua bán / Cho thuê: HIỆN cả trên điện thoại cho khách nhận ra ngay là ô tìm (chủ dự án
            20/10/2026); ô tìm lớn ở Hero điện thoại vẫn ẩn (đã có nút tìm xanh) */}
        <svg className={`pointer-events-none absolute top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-cvr-muted ${compact ? "left-4 hidden sm:block" : "left-3.5 sm:left-4"}`} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" />
        </svg>
        <input
          ref={inputRef}
          type="text"
          value={f.keyword || cauCu}
          onChange={(e) => { setCauCu(""); set({ keyword: e.target.value }); setSugOpen(true); setActiveIdx(-1); }}
          // Kiểu Google: MOBILE → chạm ô mở TRANG TÌM TOÀN MÀN HÌNH · DESKTOP → xổ dropdown gợi ý.
          // ĐIỆN THOẠI: ô trên trang CHỈ LÀ NÚT CHẠM (readOnly — chủ dự án 01/11/2026: "giật khi bấm vào ô search, làm mượt chuẩn Google").
          // Trước đây chạm → bàn phím bật → tắt ô → mở màn tìm → bàn phím bật lại: bàn phím bật–tắt–bật, trang co giãn hai lần. Nay chạm là
          // mở ngay màn tìm và đưa con trỏ vào ô gõ trong CÙNG cú chạm — bàn phím bật đúng một lần.
          readOnly={laDt}
          onClick={() => { if (laDt) moTimDt(); }}
          onFocus={() => { if (!laDt) setSugOpen(true); }}
          onKeyDown={onKeyNav}
          // Gợi ý CHẠY CHỮ theo đúng mục (mua bán / cho thuê / dự án)
          placeholder={sugOpen ? "" : goiYChay} // đã chạm ô → chữ chạy tắt, ô trống (02/11/2026: không để dòng mờ đứng in, xoá vẫn hiện lại)
          aria-label="Tìm theo từ khoá, khu vực, loại hình, dự án, tin"
          autoComplete="off"
          role="combobox"
          aria-expanded={sugOpen}
          className={
            compact
              // MOBILE: ô nằm trên NỀN TRẮNG → nền xám nhạt Apple cho thấy rõ khung.
              // DESKTOP: vẫn trắng + đổ bóng vì nằm đè trên ảnh Hero tối.
              // Đệm phải NỚI RA khi đã gõ để chừa chỗ nút xoá ×.
              // DESKTOP: ô nằm TRONG khối trắng của Hero → nền xám nhạt, không đổ
              // bóng (nếu để trắng + bóng sẽ thành "khối lồng khối").
              // DESKTOP: chừa chỗ cho nút "Tìm kiếm" NẰM TRONG ô (không tách rời).
              ? `h-11 w-full rounded-xl border border-transparent bg-cvr-surface pl-4 ${typed ? "pr-[5.5rem]" : "pr-14"} text-[15px] text-cvr-ink placeholder-cvr-faint ring-1 ring-black/5 outline-none transition focus:ring-2 focus:ring-cvr-blue/50 focus:placeholder:text-transparent sm:h-12 sm:pl-11 ${typed ? "sm:pr-[11.5rem]" : "sm:pr-[8.5rem]"} ${nenSang ? "sm:bg-white sm:text-cvr-ink sm:placeholder-cvr-faint sm:ring-cvr-line sm:focus:ring-cvr-blue/50" : "sm:bg-white/[0.08] sm:text-white sm:placeholder-white/70 sm:ring-white/30 sm:focus:ring-white/60"}`
              : "h-full w-full min-w-0 flex-1 border-none bg-transparent pl-10 pr-4 text-[15px] text-cvr-ink placeholder-cvr-faint outline-none focus:placeholder:text-transparent sm:pl-11 sm:pr-3"
          }
        />
        {/* Nút XOÁ (×) trong ô — kiểu Google, hiện khi đã gõ (chỉ ô tìm lớn/Hero) */}
        {compact && (f.keyword || cauCu).trim().length > 0 && (
          <button
            type="button"
            aria-label="Xoá từ khoá"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => { setCauCu(""); set({ keyword: "" }); setSugOpen(true); inputRef.current?.focus(); }}
            className="absolute right-[3.25rem] top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-cvr-faint transition hover:bg-black/5 hover:text-cvr-ink active:scale-95 sm:right-3"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
        {/* MOBILE (Hero): nút SEARCH XANH nằm NGAY TRONG ô tìm — cao BẰNG khung, 1 dòng duy nhất */}
        {/* Nút tìm DESKTOP — nằm NGAY TRONG ô tìm, sát mép phải (không tách khối) */}
        {compact && onSearch && (
          <button
            type="button"
            onClick={() => chayTim()}
            className="absolute bottom-1.5 right-1.5 top-1.5 hidden items-center justify-center gap-2 rounded-lg bg-cvr-blue px-6 text-[14px] font-semibold text-white transition hover:bg-cvr-blue-ink active:scale-95 sm:flex"
          >
            {dangTim && <Spinner />}
            {dangTim ? "Đang tìm…" : "Tìm kiếm"}
          </button>
        )}
        {compact && onSearch && (
          <button
            type="button"
            aria-label="Tìm kiếm"
            onClick={() => chayTim()}
            className="absolute right-1 top-1 bottom-1 flex w-11 items-center justify-center rounded-lg bg-cvr-blue text-white transition active:scale-95 sm:hidden"
          >
            {dangTim ? <Spinner size={20} /> : (
            <svg className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth={2.4} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" />
            </svg>
            )}
          </button>
        )}
        {/* Nút XOÁ nhanh (×) cho ô tìm TRANG DANH SÁCH — hiện khi đã gõ, đồng bộ với Hero. */}
        {!compact && (f.keyword || cauCu).trim().length > 0 && (
          <button
            type="button"
            aria-label="Xoá từ khoá"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => { setCauCu(""); set({ keyword: "" }); setSugOpen(true); inputRef.current?.focus(); }}
            className="mr-1 hidden h-8 w-8 shrink-0 items-center justify-center rounded-full text-cvr-faint transition hover:bg-black/5 hover:text-cvr-ink active:scale-95 sm:flex"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        )}
        {/* Nút Tìm kiếm NẰM TRONG thanh tìm (kiểu Batdongsan) — trang danh sách.
            MOBILE: BIỂU TƯỢNG Search cao BẰNG khung · DESKTOP: giữ NGUYÊN nút chữ. */}
        {!compact && (
          <>
            {/* (Bỏ nút kính lúp xanh trên điện thoại 18/10/2026 — chủ dự án: bàn phím đã có phím Tìm khi chạm ô) */}
            <button
              type="button"
              aria-label="Tìm kiếm"
              onClick={() => chayTim()}
              // máy tính: m-1.5 + h-9 = vừa khít ô tìm h-12 (48px) như Batdongsan
              className="m-1.5 hidden h-9 shrink-0 items-center justify-center gap-2 rounded-lg bg-cvr-blue px-5 text-sm font-semibold text-white transition hover:bg-cvr-blue-ink active:scale-95 sm:flex"
            >
              {dangTim && <Spinner />}
              {dangTim ? "Đang tìm…" : "Tìm kiếm"}
            </button>
          </>
        )}
        {sugOpen && panelItems.length > 0 && (
          <div className="anim-xo-xuong absolute left-0 right-0 top-full z-[120] mt-1.5 rounded-2xl bg-white p-1.5 shadow-xl shadow-black/15 ring-1 ring-black/5">
            {/* Nút THOÁT tìm kiếm — chạm là tắt panel gợi ý + đóng bàn phím. Hiện cả PC & Mobile. */}
            <div className="pointer-events-none sticky top-0 z-10 flex h-7 justify-end">
              <button
                type="button"
                aria-label="Thoát tìm kiếm"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => {
                  setSugOpen(false);
                  setActiveIdx(-1);
                  (document.activeElement as HTMLElement | null)?.blur?.();
                }}
                className="pointer-events-auto -mt-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-white text-cvr-muted hover:bg-cvr-surface active:bg-cvr-surface"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            {suggestionRows}
          </div>
        )}
      </div>
      {/* (Hero) Nút tìm đã nằm TRONG ô tìm ở trên — không còn nút rời bên ngoài. */}
      {/* MÁY TÍNH: "Xem bản đồ" đứng SÁT ô tìm, cùng chiều cao — bố trí như Batdongsan (chủ dự án 18/10/2026).
          Điện thoại vẫn dùng nút cạnh tiêu đề (ListingBrowser) — mỗi màn hình chỉ MỘT lối vào bản đồ. */}
      {!compact && onMap && (
        <button
          type="button"
          onClick={onMap}
          aria-pressed={mapActive}
          className={`hidden h-12 shrink-0 items-center gap-2 rounded-xl px-5 text-[15px] font-semibold text-white transition sm:inline-flex ${mapActive ? "bg-cvr-blue-ink" : "bg-cvr-blue hover:bg-cvr-blue-ink"}`}
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.9} viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 4.5l6 2.4 5-2.4v14.4l-5 2.4-6-2.4-5 2.4V4.9l5-2.4v16.8" />
          </svg>
          {mapActive ? "Xem danh sách" : "Xem bản đồ"}
        </button>
      )}
    </div>

    {/* BẤM TÌM → VẠCH CHẠY MÉP TRÊN MÀN HÌNH: dùng vạch chung VachTim (sự kiện "cvr-tim" trong chayTim), chạy tới khi kết quả hiện (21/10/2026) */}
    {/* ===== MOBILE: TRANG TÌM TOÀN MÀN HÌNH kiểu Google — chạm ô tìm là mở ===== */}
    {/* DỰNG SẴN MÀN TÌM (ẩn) trên điện thoại sau khi trang rảnh — chạm ô tìm chỉ việc hiện ra, con trỏ vào ô gõ ngay (moTimDt, 01/11/2026) */}
    {(overlay || sanSangDt) && (
      <div data-man-tim className={`${overlay ? "flex" : "hidden"} fixed inset-0 z-[80] flex-col bg-white sm:hidden`}>{/* hiện NGAY như Google, không trượt (chủ dự án 20/10/2026: giật) */}
        {/* MẪU MÀN TÌM TRANG DỰ ÁN (chủ dự án 18/10/2026: "lấy mẫu thanh search Dự án, làm giống nhau cho cả 3"): một hàng
            ← · ô gõ có × · nút tìm tròn xanh; ngay dưới là hàng trường lọc. z-[80]: dưới bảng chọn của trường lọc (z-100). */}
        <div className="flex items-center gap-1 border-b border-cvr-line px-2 py-1.5">
          {/* Nút ← và ô gõ gọn lại, vừa sát (chủ dự án 20/10/2026) */}
          <button
            type="button"
            aria-label="Đóng tìm kiếm"
            onClick={() => { dongMan(); setActiveIdx(-1); }}
            className="flex h-10 w-9 shrink-0 items-center justify-center rounded-full text-cvr-ink active:bg-cvr-surface"
          >
            <svg className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
          </button>
          <div className="relative flex-1">
            {/* Gõ dài thì ô TỰ GIÃN thêm dòng (tối đa 4 dòng) để khách thấy hết mình đang viết gì. */}
            <textarea
              ref={(el) => {
                overlayInputRef.current = el;
                // CHỈ ĐO KHI CHỮ ĐỔI — đo ở mọi lần vẽ bắt cả trang tính lại bố cục, gõ bị khựng (đo 20/10/2026)
                gianO(el); // như ô gõ trang chủ: ô trống cao tự nhiên một dòng, chỉ đo khi có chữ
              }}
              autoFocus={overlay} // dựng sẵn (ẩn) thì không tự giành con trỏ
              rows={1}
              value={f.keyword || cauCu}
              onChange={(e) => {
                setCauCu("");
                set({ keyword: e.target.value.replace(/\n/g, " ") });
                setActiveIdx(-1);
                gianO(e.currentTarget);
              }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); chayTim(); return; } onKeyNav(e); }} // phím Tìm: chạy tìm thật (có vạch chạy báo đang tìm)
              placeholder="" // màn tìm đã mở: chữ gợi ý KHÔNG chạy (18/10/2026), ô TRỐNG — không chữ mờ in sẵn (02/11/2026: "xoá vẫn cứ hiện lại")
              aria-label="Tìm kiếm"
              autoComplete="off"
              enterKeyHint="search"
              onFocus={(e) => { const o = e.currentTarget; o.setSelectionRange(o.value.length, o.value.length); }} // con trỏ cuối từ khoá
              className="no-scrollbar block max-h-[112px] min-h-[36px] w-full resize-none overflow-y-auto rounded-[18px] border border-transparent bg-cvr-surface py-[5px] pl-4 pr-10 text-[16px] leading-6 text-cvr-ink placeholder-cvr-faint outline-none ring-2 ring-cvr-blue/40 focus:placeholder:text-transparent"
            />
            {(f.keyword || cauCu).trim().length > 0 && (
              <button
                type="button"
                aria-label="Xoá từ khoá"
                onClick={() => { setCauCu(""); set({ keyword: "" }); overlayInputRef.current?.focus(); }}
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-cvr-faint active:bg-black/5"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            )}
          </div>
          {/* (Bỏ nút kính lúp tròn 18/10/2026 — chủ dự án; tìm bằng phím Tìm của bàn phím) */}
        </div>
        {/* ĐIỆN THOẠI: HÀNG TRƯỜNG LỌC CHỈ NẰM TRONG MÀN GÕ, ngay dưới ô gõ (chủ dự án 01/11/2026: "menu dưới ô search ngoài trang không có
            tác dụng gì thì hiển thị ở đó làm gì"): ngoài trang chỉ còn ô tìm; chạm ô tìm → màn gõ có ← · ô gõ · hàng trường lọc · gợi ý. */}
        {/* như web thật: hàng trường ở cả màn search lẫn ngoài trang — mỗi lúc dựng một hàng (màn search mở / đóng), không hai bảng chồng nhau */}
        {!compact && laDt && overlay && (
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto border-b border-cvr-line px-3 py-2">
            {/* Nút "Làm mới" cả trong MÀN TÌM — giống hàng trường lọc ngoài trang (chủ dự án 20/10/2026). Chỉ xét các TRƯỜNG LỌC, không xét
                chữ đang gõ: gõ chữ đầu tiên làm nút bật ra ở đầu hàng, đẩy cả hàng sang phải — giật (đo 01/11/2026); xoá chữ có nút × của ô gõ */}
            {hasActiveFilters({ ...f, keyword: "" }) && (
              <button type="button" aria-label="Làm mới" title="Làm mới" onClick={() => { setCauCu(""); onChange(emptyFilters()); }} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-cvr-line bg-white text-cvr-blue-ink transition active:scale-90 active:bg-cvr-surface">{/* Làm mới = BIỂU TƯỢNG đậm ở đầu hàng lọc (chủ dự án 20/10/2026) */}<svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2.4} viewBox="0 0 24 24" aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M20 20v-5h-5M5.6 15A7 7 0 0018 17.4M18.4 9A7 7 0 006 6.6" /></svg></button>
            )}
            {cacTruong}
          </div>
        )}
        {/* GIỮ CHỖ HÀNG TRƯỜNG LỌC (anh 13/11/2026: "cho nó mượt"): màn tìm dựng sẵn hiện ngay bằng lớp CSS, hàng trường lọc tới sau
            một nhịp (startTransition) — trước đây chèn vào đẩy danh sách xuống 49px. Giữ đúng chỗ (py-2 + nút 32 + viền 1) để không xô. */}
        {!compact && laDt && !overlay && <div aria-hidden className="h-[49px] shrink-0 border-b border-cvr-line" />}
        {/* CHỌN MỤC ĐÍCH (Dự án · Mua bán · Cho thuê) — đặt TRONG trang tìm của
            điện thoại, ngay dưới ô nhập. Ngoài Hero mobile chỉ để đúng ô tìm cho
            gọn; vào đây mới có đủ chỗ chọn, và chọn xong bấm Tìm là ra ĐÚNG mục. */}
        {/* Kéo danh sách gợi ý → hạ bàn phím (kiểu Google) */}
        <div onTouchMove={() => overlayInputRef.current?.blur()} className="flex-1 overflow-y-auto p-1.5">
          {noHits && !goiYRieng && (
            <p className="px-2.5 pb-1.5 pt-2 text-[13px] text-cvr-muted">
              {dongDanDat}
            </p>
          )}
          {suggestionRows}
        </div>
      </div>
    )}
    </>
  );

  // Compact (Hero): kiểu "bay" trên ảnh — tab canh giữa + 1 thanh tìm kiếm LỚN,
  // KHÔNG hộp nền, KHÔNG dàn dropdown (lọc chi tiết nằm ở trang kết quả).
  // Autocomplete thông minh (khu vực · loại hình · dự án · tin) vẫn nằm trong ô tìm (suggest.ts).
  if (compact) {
    return (
      <div className="flex flex-col gap-2 sm:gap-2">
        {/* Dòng 1: tab (menu) — canh giữa, gạch chân tab đang chọn.
            MOBILE: ẩn — Hero chỉ còn ĐÚNG 1 dòng ô tìm kiếm cho gọn. */}
        {/* Hàng tab MỤC ĐÍCH — CHỈ trên máy tính. Điện thoại chật, ngoài Hero chỉ
            để đúng ô tìm; phần chọn mục đích chuyển vào TRANG TÌM TOÀN MÀN HÌNH
            (xem khối overlay bên dưới) nơi có đủ chỗ. */}
        {leading && <div className="hidden justify-center sm:flex">{leading}</div>}
        {/* Dòng 2: thanh tìm kiếm lớn */}
        {searchBox}
      </div>
    );
  }

  // Mặc định (trang danh sách/tìm kiếm): bố cục Batdongsan, da Apple —
  // DÒNG 1: Loại nhà đất (dẫn đầu) + ô tìm kiếm + Bản đồ ·
  // DÒNG 2: Khu vực · Dự án · Mức giá · Diện tích · Lọc thêm · Đặt lại (phải).
  return (
    <FilterDropdownGroup>
      {/* MOBILE: KHÔNG khung (viền/bóng), KHÔNG padding ngang → thanh tìm rộng hết bề ngang trang.
          DESKTOP: giữ thẻ như cũ. */}
      {/* SÁT HEADER: khung lọc không chừa lề trên (mt-0), chỉ có đệm trong 8px */}
      {/* MÁY TÍNH bố trí như Batdongsan (chủ dự án 18/10/2026): KHÔNG khung bao — hàng 1 ô tìm cao 48px + "Xem bản đồ",
          hàng 2 các trường lọc, dưới cùng một đường kẻ. Hai hàng ở mọi bề rộng → không bao giờ tràn mép phải. */}
      {/* NỀN BỘ LỌC trên điện thoại (chủ dự án 01/11/2026: "cần cái nền, kiểu đơn giản để nhìn là biết ngay bộ lọc, cả 4 phần"): dải nền xám nhạt tràn hết bề ngang bao ô tìm + hàng trường lọc; ô tìm, nút trường lọc trắng nổi trên nền — kiểu Google. Máy tính giữ nguyên. */}
      <div ref={setDaiLoc} className="relative -mx-4 rounded-none bg-cvr-surface px-4 pb-0.5 pt-1 sm:mx-0 sm:mt-0 sm:border-b sm:border-cvr-line sm:bg-white sm:px-0 sm:pb-4 sm:pt-3">
        <div className="flex flex-col gap-2 sm:gap-3">
          <div className="min-w-0">{searchBox}</div>
          {/* Hàng chip lọc — CUỘN NGANG trên mobile (kiểu Batdongsan), tự xuống hàng trên desktop.
              -mx-2.5/px-2.5 để dải chip tràn sát mép thẻ, cuộn mượt hết bề rộng. */}
          {/* ĐIỆN THOẠI: ngoài trang KHÔNG có hàng trường lọc — nằm trong màn gõ (chủ dự án 01/11/2026). Máy tính giữ nguyên hàng này.
              Điện thoại không dựng hàng này — các trường đã nằm trong màn gõ (cacTruong) */}
          {/* ĐANG CUỘN (khối lọc đã dính trên đầu, điện thoại): hàng trường lọc THU GỌN, chỉ chừa thanh tìm (chủ dự án 02/11/2026: "khi cuộn
              xuống hoặc lên thì ẩn cái menu dưới thanh lọc, chỉ chừa lại mỗi thanh search"); cuộn về đầu trang thì hiện lại */}
          {(!laDt || !overlay) && <div className={`no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5 chuyen-an-hien sm:static sm:flex-wrap sm:overflow-visible sm:bg-transparent sm:px-0 sm:pb-0 sm:opacity-100 sm:shadow-none sm:transform-none ${dinh ? "absolute inset-x-0 top-full bg-cvr-surface px-4 pb-2 shadow-[0_1px_0_rgba(0,0,0,0.08)]" : ""} ${gonKhiCuon ? "pointer-events-none -translate-y-2 opacity-0" : "opacity-100"}`}>
            {/* ĐÃ BỎ chip "Bản đồ" ở hàng ngay dưới thanh tìm kiếm — bị trùng với
                nút "Xem bản đồ" nằm cạnh ô tìm phía trên. */}
            {/* Thứ tự chuẩn (mockup Mục I phần 2): Khu vực · Dự án · Loại BĐS · Mức giá · Diện tích · Lọc thêm.
                2 công tắc Tin xác thực / Môi giới chuyên nghiệp đã chuyển vào "Lọc thêm". */}
            {/* Nút "Làm mới" (xoá hết lọc) Ở ĐẦU HÀNG TRƯỜNG LỌC trên điện thoại — ngay cạnh các trường vừa chọn (chủ dự án 18/10/2026) */}
            {hasActiveFilters(f) && (
              <button type="button" aria-label="Làm mới" title="Làm mới" onClick={() => { setCauCu(""); onChange(emptyFilters()); }} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-cvr-line bg-white text-cvr-blue-ink transition active:scale-90 active:bg-cvr-surface sm:hidden">{/* Làm mới = BIỂU TƯỢNG đậm ở đầu hàng lọc (chủ dự án 20/10/2026) */}<svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2.4} viewBox="0 0 24 24" aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M20 20v-5h-5M5.6 15A7 7 0 0018 17.4M18.4 9A7 7 0 006 6.6" /></svg></button>
            )}
            {cacTruong}
            {/* Bỏ nút "Đặt lại" (chủ dự án 17/10/2026): trùng việc với nút "Xoá lọc" cạnh tiêu đề kết quả */}
          </div>}
          {/* Màn tìm đang mở (điện thoại): hàng trường ngoài trang nhường cho hàng trong màn tìm — GIỮ CHỖ đúng cao 34px để đóng màn tìm
              trang phía sau không nhảy (anh 13/11/2026: "cho nó mượt") */}
          {laDt && overlay && !dinh && <div aria-hidden className="h-[34px] sm:hidden" />}
        </div>
      </div>
    </FilterDropdownGroup>
  );
}


/** Nhãn trường khu vực đã chọn — cùng cách ghi với dòng đã chọn trong bảng ("Đà Nẵng › Hải Châu, Hòa Cường"; nhiều nhánh thì +N).
 *  MỘT hàm dùng chung cho Mua bán · Cho thuê · Dự án · trang chủ (01/11/2026). */
// MỘT DÒNG = MỤC CHA + SỐ MỤC CON (chủ dự án 02/11/2026: chọn nhiều nơi thì nút ra một chuỗi rất dài): "Cà Mau" (cả tỉnh) ·
// "Cà Mau (3)" (3 phường / quận) · nhiều tỉnh "Cà Mau (3) +1". Cùng cách ghi với dòng đã chọn trong bảng (tinhDaChon).
export function tinhDaChon(locations: LocationSel[]): { tinh: string; so: number; nhan: string }[] {
  const m = new Map<string, number>();
  const mot = new Map<string, string>(); // tên nơi con khi tỉnh chỉ có MỘT nơi con
  for (const l of locations) {
    const con = l.ward || l.district;
    const tinh = l.cu ? `${l.province} (cũ)` : l.province; // Gia Lai cũ ≠ Gia Lai mới
    m.set(tinh, (m.get(tinh) ?? 0) + (con ? 1 : 0));
    if (con && !mot.has(tinh)) mot.set(tinh, con.replace(/^(Phường|Xã|Thị trấn|Đặc khu|Quận|Huyện|Thị xã|Thành phố)\s+/i, ""));
  }
  // MỘT nơi con → ghi thẳng tên nơi đó (chủ dự án 07/11/2026: "Khánh Hòa (1)" mà thật là Nha Trang — khách tưởng chọn cả tỉnh)
  // NHIỀU nơi con → nơi đầu + số còn lại, không kiểu "Huế (2)" (anh 07/11/2026): "Vỹ Dạ, Huế +1"
  return [...m.entries()].map(([tinh, so]) => ({ tinh, so, nhan: so === 1 ? `${mot.get(tinh)}, ${tinh}` : so ? `${mot.get(tinh)}, ${tinh} +${so - 1}` : tinh }));
}
/** Câu tìm dựng từ các trường đang chọn (lỗi 7): mục đích + loại + khu vực + giá + diện tích — chữ người gõ, không ghi số đếm */
export function cauTuTruong(f: Filters, purpose: "ban" | "thue", nhom: { label: string; items: string[] }[]): string {
  const bo = (x: string) => x.replace(/\s*\(\d+\)$/, "");
  const loai = loaiTheoCha(f.types, nhom).map((x) => bo(x.nhan).toLowerCase()).slice(0, 2).join(", ");
  const noi = tinhDaChon(f.locations).map((x) => bo(x.nhan)).slice(0, 3).join(", ");
  const gia = priceRangeText(f.priceMin, f.priceMax).toLowerCase();
  const dt = areaRangeText(f.areaMin, f.areaMax).toLowerCase();
  const pn = f.beds ? `${f.beds} phòng ngủ` : "";
  return [purpose === "thue" ? "cho thuê" : "bán", loai || "nhà đất", pn, noi, gia && `giá ${gia}`, dt && `diện tích ${dt}`].filter(Boolean).join(" ");
}
export function nhanNoi(locations: LocationSel[]): string {
  const ds = tinhDaChon(locations);
  if (!ds.length) return "";
  // nhiều tỉnh → MỘT Ô: tên tỉnh đầu + SỐ NƠI CÒN LẠI đã chọn (anh 07/11/2026: "số hiển thị phải đúng" — Đông Khánh Sơn (Khánh Hòa) +
  // Ba Tơ, Bình Sơn (Quảng Ngãi) = "Khánh Hòa +2", không "+1")
  if (ds.length > 1) return `${ds[0].tinh} +${locations.filter((l) => l.province !== ds[0].tinh).length}`;
  return ds[0].nhan;
}

// ===== Bộ phận con =====

// Bộ chọn khu vực ĐA TẦNG + ĐA CHỌN (kiểu Batdongsan): duyệt Tỉnh→Quận→Phường,
// thêm cả tỉnh/quận hoặc chọn tới phường; mỗi khu vực là 1 chip (tối đa MAX_LOCATIONS).
export function LocationPanel({
  locations: locGoc, onChange: onChangeGoc, demTheoNoi, onApDung, onDatLai,
}: {
  locations: LocationSel[];
  /** Trang có dữ liệu ít (Dự án): đếm số kết quả của một nơi → CHỈ hiện nơi CÓ kết quả, kèm số (chủ dự án 01/11/2026: không cho
   *  khách chọn nơi trống rồi cụt đường). Không truyền → hiện đủ danh mục như cũ (Mua bán / Cho thuê). */
  demTheoNoi?: (l: LocationSel) => number;
  onChange: (locations: LocationSel[]) => void;
  // Đóng panel từ bên trong (nút "Xong") — trước đây chỉ đóng được bằng cách
  // bấm ra ngoài, người dùng không biết đã chọn xong hay chưa.
  onClose?: () => void;
  /** NÚT ĐÁY do bảng tự vẽ (07/11/2026): chỉ ở danh sách tỉnh (Đặt lại · Áp dụng); vào tỉnh thì không có nút đáy */
  onApDung?: () => void;
  onDatLai?: () => void;
}) {
  useDiaDanh(); // địa danh nạp sau khi trang hiện — về tới thì vẽ lại (20/10/2026)
  // SO NƠI BỎ CHỮ CẤP (07/11/2026): câu gõ "hòa xuân" lưu "Hòa Xuân", bảng ghi "Phường Hòa Xuân" — cùng một nơi → tick, lên đầu, chữ xanh
  const boCap = (x?: string) => normalizeVi((x ?? "").replace(/^(Phường|Xã|Thị trấn|Đặc khu|Quận|Huyện|Thị xã|Thành phố)\s+/i, ""));
  const cungNoi = (a: LocationSel, b: LocationSel) => a.province === b.province && boCap(a.district) === boCap(b.district) && boCap(a.ward) === boCap(b.ward) && !!a.cu === !!b.cu;
  const [q, setQ] = useState("");
  const [prov, setProv] = useState(""); // đường dẫn đang duyệt (chưa cam kết)
  const [dist, setDist] = useState("");
  // Đổi tầng (Toàn quốc → tỉnh → phường) = cuộn bảng về đầu, không đứng lưng chừng danh sách mới (chủ dự án 01/11/2026: vuốt chọn lên
  // xuống phải đúng)
  const gocRef = useRef<HTMLDivElement>(null);
  // Ô TÌM CHỈ LÀ KÍNH LÚP (chủ dự án 02/11/2026: "bỏ ô search") — bấm kính lúp mới hiện chỗ gõ; đổi tầng thì cất lại
  const [moTim, setMoTim] = useState(false);
  useEffect(() => {
    let el: HTMLElement | null = gocRef.current?.parentElement ?? null;
    while (el && getComputedStyle(el).overflowY !== "auto") el = el.parentElement;
    el?.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- đổi tầng thì cất chỗ gõ
    setMoTim(false);
  }, [prov, dist]);
  // ĐẶT LẠI (bỏ hết nơi đã chọn) = về đầu: danh sách tỉnh, xoá chữ đang gõ (02/11/2026: bấm Đặt lại mà bảng vẫn đứng trong tỉnh cũ)
  const rong = locGoc.length === 0;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- về đầu khi bỏ hết
    if (rong) { setProv(""); setDist(""); setQ(""); setMoTim(false); }
  }, [rong]);
  // Hệ đơn vị hành chính: "moi" (sau sát nhập 2025 — 2 cấp) hoặc "cu" (trước — 3 cấp).
  // Nhớ lựa chọn để áp đồng bộ cho Dự án · Mua bán · Cho thuê (cả PC & Mobile).
  const [mode, setMode] = useState<GeoMode>("moi");
  // MỖI LẦN MỞ BẢNG LÀ HỆ MỚI (07/11/2026): trước đây nhớ hệ cũ vào máy (kể cả khi máy TỰ đổi lúc bấm một nơi đã chọn theo hệ cũ)
  // → lần nào mở cũng ra danh sách tỉnh cũ lồng trong tỉnh mới, khách không hiểu. Hệ cũ chỉ khi khách tự gạt công tắc, trong lần mở đó.
  // ĐỔI HỆ CŨ ↔ MỚI = ĐỔI LUÔN những nơi đã chọn sang hệ kia (chủ dự án 01/11/2026: "chuyển đổi qua lại phải đồng bộ") — dùng bảng
  // sáp nhập của web; nơi không có trong bảng thì giữ nguyên (không đoán). Kết quả lọc không đổi vì bộ lọc vẫn khớp cả hai hệ.
  const doiHe = (ls: LocationSel[], m: GeoMode, tu: GeoMode = "moi"): LocationSel[] => {
    const ra: LocationSel[] = [];
    const them = (l: LocationSel) => { if (!ra.some((x) => cungNoi(x, l))) ra.push(l); };
    for (const l of ls) {
      if (m === "cu") {
        if (l.ward && !l.district) {
          const cu = choCuCua(l.province, l.ward);
          if (cu.length) cu.forEach((c) => them({ province: c.tinh, district: c.quan, ward: c.phuong }));
          else them(l);
        } else if (!l.district && !l.ward) {
          // tỉnh CŨ (Bình Định, hoặc Gia Lai cũ đánh dấu cu) giữ nguyên; tỉnh MỚI = mọi tỉnh cũ gộp vào nó
          if (tu === "cu" || l.cu || newProvinceOf(l.province) !== l.province) them({ province: l.province });
          else oldNamesOf(l.province).forEach((p) => them({ province: p }));
        } else if (l.district) {
          // quận cũ đi với TÊN TỈNH MỚI ("Phan Thiết, Lâm Đồng" — đọc từ câu) → đúng tỉnh cũ chứa quận đó (Bình Thuận → Phan Thiết)
          const tinhCu = oldNamesOf(l.province).find((p) => districtsOf(p).some((d) => chuanTen(d) === chuanTen(l.district!))) ?? l.province;
          them({ ...l, province: tinhCu });
        } else them(l);
      } else {
        if (l.ward && l.district) {
          const moi = phuongMoiCua(l.province, l.district, l.ward);
          them(moi ? { province: moi.tinh, ward: moi.phuong } : l);
        } else if (l.district) {
          // tỉnh ghi theo tên MỚI hay CŨ đều tra được quận cũ ("Phan Thiết" với Lâm Đồng hay Bình Thuận)
          const ws = [...new Set([l.province, ...oldNamesOf(l.province)].flatMap((p) => phuongMoiCuaQuan(p, l.district!)))];
          if (ws.length) ws.forEach((w) => them({ province: newProvinceOf(l.province), ward: w }));
          else them(l);
        } else if (l.ward) them({ province: newProvinceOf(l.province), ward: l.ward }); // đã là phường hệ mới → giữ nguyên (trước bị rơi tên phường)
        else {
          // TỈNH CŨ → hệ mới (anh 07/11/2026: chọn ngược hệ cũ → mới phải giữ đúng phần đã chọn): đủ mọi tỉnh cũ gộp vào tỉnh mới mới
          // thành cả tỉnh mới; thiếu thì giữ tỉnh cũ đó (Bình Định; Gia Lai cũ trùng tên → đánh dấu cu)
          const moi = newProvinceOf(l.province);
          const chon = new Set(ls.filter((x) => !x.district && !x.ward).map((x) => x.province));
          if (l.cu || (tu === "moi" && l.province === moi)) them(l); // đang ở hệ mới: tên tỉnh mới = cả tỉnh mới
          else if (oldNamesOf(moi).every((p) => chon.has(p))) them({ province: moi });
          else {
            // CHỈ ĐỂ HIỆN, ĐỒNG BỘ THEO BẢNG SÁP NHẬP (anh 08/11/2026: "2 hệ phải đồng bộ"): tỉnh cũ thiếu phần → tỉnh mới "–", bên trong tick
            // đúng các phường mới gộp từ tỉnh cũ đó (An Giang cũ trong An Giang mới; Kiên Giang để trống)
            // bên trong KHÔNG tick sẵn phường nào (anh 08/11/2026: "không chọn là chọn toàn bộ, chọn là chọn 1 phường xã tao muốn")
            them(l.province === moi ? { province: moi, cu: true } : { province: l.province });
          }
        }
      }
    }
    return ra; // không cắt: đổi hệ là đổi CÁCH GỌI, không được làm rơi nơi khách đã chọn (01/11/2026)
  };
  // MỞ BẢNG = QUY LỰA CHỌN VỀ ĐÚNG HỆ ĐANG XEM (07/11/2026: câu "hòa xuân" đọc thành phường hệ cũ Hòa Xuân, Cẩm Lệ → bảng hệ mới không tick
  // Phường Hòa Xuân). Một lần lúc mở; đổi hệ thì switchMode quy đổi.
  // MỘT LỰA CHỌN, HAI CÁCH XEM (anh 07/11/2026: "tao chỉ chọn nơi tao cần" — gạt hệ từng đổi hẳn nơi đã chọn sang hệ kia, một phường mới nở
  // thành cả chục phường cũ, bấm Tìm ra "Minh An, Quảng Nam +25"). Nơi đã chọn (locGoc) GIỮ NGUYÊN theo hệ khách chọn (heGoc); bảng chỉ
  // HIỆN theo hệ đang xem (doiHe). Khách chọn / bỏ ngay trong hệ đang xem thì lựa chọn mới tính theo hệ đó.
  const [heGoc, setHeGoc] = useState<GeoMode>("moi");
  const locations = useMemo(() => doiHe(locGoc, mode, heGoc), [locGoc, mode, heGoc]); // eslint-disable-line react-hooks/exhaustive-deps
  const onChange = (ls: LocationSel[]) => { setHeGoc(mode); onChangeGoc(ls); };
  const switchMode = (m: GeoMode) => {
    if (m === mode) return;
    const moi = doiHe(locGoc, m, heGoc); // chỉ để biết ở lại tỉnh nào — không đổi nơi đã chọn
    // ĐỒNG BỘ HAI HỆ (anh 07/11/2026): đang xem trong một tỉnh thì đổi hệ vẫn Ở LẠI tỉnh đó theo tên của hệ kia (Đà Nẵng mới ↔ Đà Nẵng /
    // Quảng Nam cũ — ưu tiên tỉnh cũ có nơi đã chọn), không nhảy về danh sách tỉnh. Nơi đã chọn lên đầu, chữ xanh như mọi tầng.
    let tinh = "";
    if (prov) {
      if (m === "cu") {
        const cu = oldNamesOf(prov);
        tinh = cu.find((t) => moi.some((l) => l.province === t)) ?? cu[0] ?? "";
      } else tinh = newProvinceOf(prov);
    }
    setMode(m); setProv(tinh); setDist(""); setQ("");
  };

  const isNew = mode === "moi";
  // Hệ mới: Tỉnh → thẳng tới Phường/Xã (bỏ Quận/Huyện). Hệ cũ: Tỉnh → Quận/Huyện → Phường/Xã.
  const wardList = isNew ? (prov ? wardsOfNew(prov) : []) : (prov && dist ? wardsOf(prov, dist) : []);
  const level: "province" | "district" | "ward" =
    !prov ? "province"
      : isNew ? "ward"
      : !dist ? "district" : wardList.length ? "ward" : "district";

  // Mỗi tầng xếp A–Z theo tên riêng (bỏ chữ Phường/Xã/Quận/Huyện… khi so) — khách dò tên nhanh (chủ dự án 01/11/2026)
  const tenRieng = (x: string) => normalizeVi(x.replace(/^(Phường|Xã|Thị trấn|Đặc khu|Quận|Huyện|Thị xã|Thành phố)\s+/i, ""));
  const soSanhTenTinh = (a: string, b: string) => a.localeCompare(b, "vi", { sensitivity: "base" });
  const list = [...(level === "province" ? provinceNamesFor(mode) : level === "district" ? districtsOf(prov) : wardList)];
  // Hệ địa chỉ cũ: giữ tỉnh cũ được nhóm theo tỉnh mới cha từ locations.ts; các tầng khác vẫn A–Z.
  if (level === "province") list.sort(soSanhTenTinh); // hệ cũ cũng A–Z phẳng như hệ mới (07/11/2026)
  else list.sort((a, b) => tenRieng(a).localeCompare(tenRieng(b), "vi"));
  const nq = normalizeVi(q);
  const noiCua = (name: string): LocationSel =>
    !prov ? { province: name } : !isNew && !dist ? { province: prov, district: name } : isNew ? { province: prov, ward: name } : { province: prov, district: dist, ward: name };
  // tầng tỉnh hệ mới: gõ TÊN TỈNH CŨ cũng ra tỉnh mới (Bình Định → Gia Lai) — bộ lọc phải đọc được tỉnh / thành – phường / xã (07/11/2026)
  const khopTinh = (x: string) => khopTen(x, q) || (isNew && level === "province" && oldNamesOf(x).some((c) => khopTen(c, q)));
  // cùng điểm: tên BẮT ĐẦU bằng chữ khách gõ đứng trước ("gia" → Gia Lai trước An Giang — 08/11/2026)
  const dauTen = (x: string) => (tenRieng(x).startsWith(nq) ? 1 : 0);
  const filtered = (nq ? list.filter(khopTinh).sort((x, y) => diemTen(y, q) - diemTen(x, q) || dauTen(y) - dauTen(x)) : list); // luôn đủ tỉnh / phường để chọn, không ẩn nơi chưa có tin (anh 07/11/2026); số tin vẫn ghi bên cạnh
  // TẦNG NÀO TÌM TẦNG ĐÓ (anh 01/11 + 07/11/2026: "đây là mục tìm TỈNH / THÀNH PHỐ"): danh sách tỉnh chỉ tìm tỉnh / thành (kể cả tên tỉnh cũ);
  // vào tỉnh rồi mới tìm phường / xã của tỉnh đó. Không đưa phường cả nước ra danh sách tỉnh.
  const phuongKhop: { t: string; w: string }[] = [];

  // TỐI ĐA ${MAX_LOCATIONS} KHU VỰC = đếm theo HÀNG ĐÃ CHỌN (mỗi tỉnh một mục) — thêm phường trong tỉnh đã chọn không tính thêm;
  // đổi hệ cũ / mới tách một phường mới thành nhiều phường cũ cũng không làm "đầy" (07/11/2026)
  const soNoi = (ls: LocationSel[]) => tinhDaChon(ls).length;
  const full = soNoi(locations) >= MAX_LOCATIONS;

  // CÁCH CHỌN NHƯ NGƯỜI BÌNH THƯỜNG (chủ dự án 01/11/2026): bấm TỈNH = chọn cả tỉnh ngay + mở danh sách phường; bấm PHƯỜNG = chọn
  // phường đó (thay "toàn bộ tỉnh"), bấm thêm phường = chọn thêm (tối đa ${MAX_LOCATIONS}); bỏ hết phường = về toàn bộ tỉnh. Chọn là lọc
  // ngay — không nút "Thêm cả", không "Áp dụng". Hệ cũ: Tỉnh → Quận/Huyện → Phường/Xã cùng cách.
  // hệ mới: tỉnh CŨ đã chọn (Bình Định, Gia Lai cũ) thuộc tỉnh mới gộp nó → tỉnh mới hiện dấu "–" (một phần)
  const cungTinh = (l: LocationSel, p: string) => l.province === p || (isNew && newProvinceOf(l.province) === p);
  const caTinh = (l: LocationSel, p: string) => l.province === p && !l.district && !l.ward && !l.cu;
  const cungQuan = (l: LocationSel, p: string, d: string) => l.province === p && !!l.district && boCap(l.district) === boCap(d);
  // Chọn xong một tầng → TẮT BÀN PHÍM (khách vừa gõ tìm tỉnh): bàn phím còn bật thì che hết danh sách tầng dưới (ảnh chủ dự án 01/11/2026)
  const tatPhim = () => (document.activeElement as HTMLElement | null)?.blur?.();
  // ĐANG GÕ Ô TÌM KHU VỰC (chủ dự án 01/11/2026, báo 4 lần — ảnh Bắc Kạn, "Hồ", Bắc Giang): bàn phím bật thì danh sách phải hiện NGAY
  // DƯỚI ô tìm. Thu gọn phần trên (nơi đã chọn, công tắc hệ địa chỉ, tiêu đề tầng) + đánh dấu bảng để ẩn hai nút đáy — đặt thẳng trên
  // bảng khi ô tìm nhận / mất con trỏ, không phụ thuộc trình duyệt có đo bàn phím hay hiểu :has không. Mất con trỏ thì đợi một nhịp
  // mới hiện lại phần trên, để chạm vào dòng trong danh sách không làm danh sách xê dịch dưới tay.
  // 02/11/2026: phần trên KHÔNG thu gọn nữa (ẩn / hiện làm bảng nhảy lên xuống) — chỉ còn đánh dấu bảng để ẩn hai nút đáy lúc gõ
  const henTim = useRef(0);
  const danhDauBang = (bat: boolean) => { const b = gocRef.current?.closest(".cvr-sheet"); if (b) { if (bat) b.setAttribute("data-tim-noi", "1"); else b.removeAttribute("data-tim-noi"); } };
  // 07/11/2026 (anh: "cho gọn lại, bỏ … để có không gian cho ô tìm và bàn phím ảo"): ĐIỆN THOẠI đang gõ ô tìm → ẩn hàng đã chọn + công tắc
  // sáp nhập, ô tìm lên đầu bảng, danh sách kín phần trên bàn phím; rời ô tìm thì hiện lại đủ (máy tính giữ nguyên)
  const [goTim, setGoTim] = useState(false);
  const vaoTim = () => { clearTimeout(henTim.current); danhDauBang(true); if (window.innerWidth < 640) setGoTim(true); };
  const raTim = () => { clearTimeout(henTim.current); henTim.current = window.setTimeout(() => { danhDauBang(false); setGoTim(false); }, 250); };
  useEffect(() => () => { clearTimeout(henTim.current); danhDauBang(false); }, []);
  // KHÁCH TẮT BÀN PHÍM mà ô tìm còn giữ con trỏ (nút ẩn bàn phím / vuốt xuống — ảnh máy anh 08/11/2026) → rời ô tìm: hiện lại công tắc
  // địa chỉ mới / cũ, bảng về đủ cao. Chỉ khi trình duyệt có báo bàn phím (visualViewport co rồi giãn lại); Zalo không báo thì giữ như cũ.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!goTim || !vv) return;
    let daCo = false;
    const doi = () => {
      const phim = window.innerHeight - vv.height - vv.offsetTop;
      if (phim > 80) daCo = true;
      else if (daCo && document.activeElement instanceof HTMLInputElement && document.activeElement.name === "loc-nhanh-khu-vuc") document.activeElement.blur();
    };
    doi();
    vv.addEventListener("resize", doi);
    return () => vv.removeEventListener("resize", doi);
  }, [goTim]);
  // Cất chỗ gõ (×, đổi tầng, Đặt lại) mà ô gõ biến mất khi còn con trỏ thì không có lần "mất con trỏ" — tự hiện lại hai nút đáy
  useEffect(() => {
    // ô tìm biến mất (×, đổi tầng, chọn) khi còn con trỏ thì không có onBlur → cũng trả công tắc địa chỉ mới / cũ về (lỗi anh 08/11/2026: mất công tắc)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!moTim) { clearTimeout(henTim.current); danhDauBang(false); setGoTim(false); }
  }, [moTim]);
  const chonTinh = (p: string) => {
    tatPhim();
    if (!locations.some((l) => cungTinh(l, p)) && !full) onChange([...locations, { province: p }]);
    setProv(p); setDist(""); setQ("");
  };
  const chonQuan = (d: string) => {
    tatPhim();
    if (!locations.some((l) => cungQuan(l, prov, d))) {
      const conLai = locations.filter((l) => !(cungTinh(l, prov) && !l.district && !l.ward));
      if (soNoi([...conLai, { province: prov, district: d }]) <= MAX_LOCATIONS) onChange([...conLai, { province: prov, district: d }]);
    }
    setDist(d); setQ("");
  };
  const toanBo: LocationSel = isNew || !dist ? { province: prov } : { province: prov, district: dist };
  const laToanBo = (l: LocationSel) => cungNoi(l, toanBo);
  const phuongCua = (w: string): LocationSel => (isNew ? { province: prov, ward: w } : { province: prov, district: dist, ward: w });
  const doiPhuong = (w: string) => {
    const sel = phuongCua(w);
    // tỉnh đang hiện tick CHUYỂN TỪ HỆ KIA (anh 08/11/2026: "tao muốn chọn 1 phường xã của Bắc Ninh") → bấm phường = chỉ còn phường đó
    if (heGoc !== mode && locations.some((l) => cungTinh(l, prov))) {
      onChange([...locations.filter((l) => !cungTinh(l, prov)), sel]);
      return;
    }
    const daChon = locations.some((l) => cungNoi(l, sel));
    let next = daChon ? locations.filter((l) => !cungNoi(l, sel)) : [...locations.filter((l) => !laToanBo(l)), sel];
    const conPhuong = next.some((l) => l.province === prov && (isNew || l.district === dist) && !!l.ward);
    if (daChon && !conPhuong) next = [...next, toanBo]; // bỏ hết phường → về toàn bộ tỉnh / quận
    if (soNoi(next) > MAX_LOCATIONS) return;
    onChange(next);
  };
  // tầng TỈNH: chọn cả tỉnh = tick đủ · chỉ chọn phường / quận trong tỉnh = MỘT PHẦN (dấu "–"), bấm ô → chọn cả tỉnh (07/11/2026)
  // CHỌN MỘT PHẦN (dấu "–") ở tầng tỉnh VÀ tầng quận hệ cũ (07/11/2026: quận chỉ chọn vài phường mà hiện tick trọn)
  const motPhan = (name: string) => level === "province"
    ? !locations.some((l) => caTinh(l, name)) && locations.some((l) => cungTinh(l, name))
    : level === "district" && !locations.some((l) => cungQuan(l, prov, name) && !l.ward) && locations.some((l) => cungQuan(l, prov, name));
  const daChon = (name: string) =>
    level === "province" ? locations.some((l) => cungTinh(l, name))
      : level === "district" ? locations.some((l) => cungQuan(l, prov, name))
      : locations.some((l) => cungNoi(l, phuongCua(name)));
  const pick = (name: string) => (level === "province" ? chonTinh(name) : level === "district" ? chonQuan(name) : doiPhuong(name));
  // NƠI ĐÃ CHỌN LÊN ĐẦU, TÔ XANH (chủ dự án 01/11/2026): cập nhật thứ tự ngay khi chọn.
  // CHỐT THỨ TỰ lúc mở bảng / đổi tầng (07/11/2026: bấm chọn tỉnh là dòng nhảy lên đầu ngay dưới ngón tay — bấm tiếp trúng tỉnh khác)
  const khoaTang = `${mode}|${prov}|${dist}`;
  // CHỌN LÀ LÊN ĐẦU NGAY, CHỮ XANH (anh 08/11/2026, nói 2 ngày) — mọi tầng, cả hai hệ. BỎ CHỌN THÌ DÒNG ĐỨNG YÊN tại chỗ tới khi đổi tầng /
  // mở lại bảng (anh 08/11/2026: bỏ Bình Thuận là dòng nhảy đi, bấm tiếp trúng An Giang dưới ngón tay)
  const dauRef = useRef<{ khoa: string; ds: Set<string> }>({ khoa: "", ds: new Set() });
  const dangChon = list.filter(daChon);
  if (dauRef.current.khoa !== khoaTang) dauRef.current = { khoa: khoaTang, ds: new Set(dangChon) };
  else dangChon.forEach((x) => dauRef.current.ds.add(x));
  const dauTang = dauRef.current.ds;
  const xepLen = nq ? filtered : [...filtered.filter((x) => dauTang.has(x)), ...filtered.filter((x) => !dauTang.has(x))];
  const nhomTinhCu = false as boolean // bỏ nhóm tỉnh cũ theo tỉnh mới (07/11/2026: lồng hai tầng khách không hiểu) — danh sách phẳng
    ? [...new Set(list.map(newProvinceOf))]
        .sort((a, b) =>
          (nq ? 0 : Number(list.some((ten) => newProvinceOf(ten) === b && dauTang.has(ten))) - Number(list.some((ten) => newProvinceOf(ten) === a && dauTang.has(ten))))
          || soSanhTenTinh(a, b))
        .map((cha) => ({
          cha,
          con: xepLen
            .filter((ten) => newProvinceOf(ten) === cha)
            .sort((a, b) => nq ? 0 : Number(dauTang.has(b)) - Number(dauTang.has(a)) || soSanhTenTinh(a, b)),
        }))
        .filter((nhom) => nhom.con.length > 0)
    : [];
  const renderTinh = (name: string) => {
    const on = daChon(name);
    // CHỌN / BỎ CHỌN MỘT KIỂU cho mọi tầng, cả hệ mới lẫn hệ cũ (chủ dự án 02/11/2026 — cùng ô tick bảng Loại hình):
    // ô tick trái = chọn / bỏ chọn · tên tỉnh, quận (có ›) = mở cấp con (chưa chọn thì chọn luôn — cách đã chốt 01/11) ·
    // phường: bấm cả dòng = chọn / bỏ chọn.
    const phan = motPhan(name);
    const doiTick = () => {
      if (level === "ward") return doiPhuong(name);
      if (phan) return onChange(locations.filter((l) => (level === "province" ? !cungTinh(l, name) : !cungQuan(l, prov, name)))); // ô có dấu "–" (chọn một phần) bấm = BỎ CHỌN cả nơi đó (anh 07/11 + 08/11/2026)
      if (on) return onChange(locations.filter((l) => (level === "province" ? !cungTinh(l, name) : !cungQuan(l, prov, name))));
      if (level === "province") { if (!full) onChange([...locations, { province: name }]); return; }
      const conLai = locations.filter((l) => !(cungTinh(l, prov) && !l.district && !l.ward));
      if (soNoi([...conLai, { province: prov, district: name }]) <= MAX_LOCATIONS) onChange([...conLai, { province: prov, district: name }]);
    };
    return (
      // VÙNG BẤM TO TRÊN ĐIỆN THOẠI (anh 08/11/2026: "nút chọn to lên để dễ chọn / bỏ chọn, kể cả bấm › chọn phường xã"): ô tick 44×44, ô vuông 20 px,
      // nút › 48×44, dòng cao 44 px, chữ 15 px; máy tính giữ cỡ cũ (sm:)
      <div key={name} className={`flex min-h-[44px] items-center rounded-lg transition hover:bg-black/5 sm:min-h-0 ${on ? "font-semibold text-cvr-blue-ink" : "text-cvr-ink/80"}`}>
        <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center sm:h-auto sm:w-auto sm:py-1.5 sm:pl-2 sm:pr-1">
          <input type="checkbox" checked={on && !phan} ref={(el) => { if (el) el.indeterminate = phan; }} onChange={doiTick} aria-label={`${on && !phan ? "Bỏ chọn" : "Chọn"} ${name}`} className="h-5 w-5 accent-cvr-blue sm:h-4 sm:w-4" />
        </label>
        {/* Ô VUÔNG = chọn / bỏ chọn · BẤM TÊN = vào phường / xã của tỉnh đó (anh 07/11/2026: "bấm vào là ra, chứ không phải bỏ chọn").
            Vào rồi quay ra bằng nút "‹ Tên tỉnh" đầu bảng để chọn tiếp tỉnh khác. Tầng phường: bấm tên = chọn / bỏ chọn. */}
        <button
          type="button"
          onClick={() => (level === "ward" ? doiTick() : pick(name))}
          className="flex min-h-[44px] min-w-0 flex-1 items-center justify-between gap-2 py-2 pl-1 pr-2 text-left text-[15px] sm:min-h-0 sm:pl-1.5 sm:text-sm"
        >
          <span className="truncate">{name}</span>
          {/* bỏ số đếm cạnh lựa chọn (anh 07/11/2026: kết quả do dữ liệu quyết định) */}
        </button>
        {/* NÚT › VÀO PHƯỜNG / XÃ = ô riêng cuối dòng, vạch ngăn, vùng bấm 44×36 (anh 07/11/2026: "nút › chọn phường cho chuẩn") */}
        {level !== "ward" && (
          <button type="button" onClick={() => pick(name)} aria-label={`Chọn phường / xã của ${name}`} className="flex h-11 w-12 shrink-0 items-center justify-center rounded-lg text-cvr-ink/60 active:bg-black/5 sm:h-9 sm:w-11">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.4} viewBox="0 0 24 24" aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M9 6l6 6-6 6" /></svg>
          </button>
        )}
      </div>
    );
  };
  // TẦNG NÀO TÌM TẦNG ĐÓ (chủ dự án 01/11/2026: "đây là chọn Tỉnh / Thành phố"): ô gõ chỉ lọc đúng danh sách tầng đang mở — tầng tỉnh ra tỉnh
  // thành, vào tỉnh rồi mới tìm phường (đã bỏ tìm phường cả nước ở tầng tỉnh).


  return (
    // CAO CỐ ĐỊNH trên điện thoại — vào tỉnh / Đặt lại / gõ tìm, bảng không co giãn, nhảy dưới tay (02/11/2026)
    // shrink-0: khung theo đúng chiều dài danh sách — co lại thì dòng đã chọn (dính trên cùng) trôi mất khi cuộn
    <div ref={gocRef} className={`${goTim ? "" : "min-h-[60dvh]"} shrink-0 sm:min-h-0`}>
      {/* KHÔNG ẨN phần trên khi gõ (02/11/2026: ẩn / hiện làm bảng nhảy lên xuống) — chỉ hai nút đáy ẩn lúc gõ (data-tim-noi) */}
      {/* BỎ HÀNG "Đà Nẵng ×" (anh 07/11/2026): khách chọn / bỏ chọn thẳng trên danh sách tỉnh thành (ô tick) */}
      {/* Công tắc: Tìm theo địa chỉ MỚI sau sáp nhập (2025). Bật = hệ mới 2 cấp
          (Tỉnh/Thành → Phường/Xã); Tắt = hệ cũ 3 cấp (Tỉnh → Quận/Huyện → Phường/Xã). */}
      {!goTim && <button
        type="button"
        role="switch"
        aria-checked={isNew}
        onClick={() => switchMode(isNew ? "cu" : "moi")}
        className={`flex mb-1.5 w-full items-center justify-between gap-3 rounded-lg bg-cvr-blue/[0.06] px-3 py-1.5 text-left transition hover:bg-cvr-blue/[0.1]`}
      >
        <span className="text-[13px] font-semibold text-cvr-ink">Tìm theo địa chỉ mới sau sáp nhập</span>
        <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${isNew ? "bg-cvr-blue" : "bg-black/20"}`}>
          <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${isNew ? "left-[18px]" : "left-0.5"}`} />
        </span>
      </button>}

      {/* TIÊU ĐỀ TẦNG + KÍNH LÚP — khách biết đang chọn cấp nào (01/11/2026); không khung ô tìm, bấm kính lúp mới gõ (02/11/2026) */}
      {(!moTim || level !== "province") && (
        <div className="mb-1 flex items-center justify-between gap-2 px-0.5">
          {/* MỘT DÒNG ĐẦU MỖI TẦNG (anh 07/11/2026): tầng tỉnh = "Chọn Tỉnh / Thành phố"; vào tỉnh / quận = nút "‹ Bắc Ninh" — bấm là quay ra
              tầng trên. Bỏ breadcrumb "Toàn quốc › …", bỏ dòng "Chọn Phường / Xã của …" và dòng "Toàn bộ …" (tỉnh đã chọn ở tầng trên). */}
          {level === "province"
            ? <p className="min-w-0 truncate text-[13px] font-semibold text-cvr-ink">Chọn Tỉnh / Thành phố</p>
            : <button type="button" onClick={() => { if (dist) setDist(""); else setProv(""); setQ(""); }} className="-ml-2 flex min-h-[44px] min-w-0 items-center gap-1 rounded-lg px-2 py-1.5 text-base font-semibold text-cvr-blue-ink active:bg-black/5 sm:min-h-0 sm:text-[15px]">
                <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2.4} viewBox="0 0 24 24" aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M15 18l-6-6 6-6" /></svg>
                <span className="truncate">{dist || prov}</span>
              </button>}
          {/* nút ‹ luôn hiện kể cả đang gõ tìm (anh 07/11/2026: mở ô tìm trong phường là mất đường quay ra) */}
          {!moTim && <button type="button" onClick={() => setMoTim(true)} aria-label="Tìm" className="-mr-1 flex h-11 w-11 shrink-0 sm:h-9 sm:w-9 items-center justify-center rounded-full text-cvr-ink transition hover:bg-black/5 active:bg-black/5">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" />
            </svg>
          </button>}
        </div>
      )}
      {moTim && <div className="relative">
        <svg className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cvr-faint" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" />
        </svg>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoFocus
          onFocus={vaoTim}
          onBlur={raTim}
          // Chrome thấy chữ "quận/huyện", "tỉnh/thành" tưởng ô điền ĐỊA CHỈ → bật thanh tự điền (chìa khoá · thẻ · ghim) chồng lên bàn phím,
          // che thêm danh sách (ảnh chủ dự án 01/11/2026). Đây là ô LỌC, không phải ô địa chỉ → tắt tự điền, sửa chính tả.
          name="loc-nhanh-khu-vuc"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="search"
          placeholder={level === "province" ? "Tìm tỉnh/thành…" : level === "district" ? "Tìm quận/huyện…" : "Tìm phường/xã…"}
          aria-label="Lọc nhanh khu vực"
          className="h-11 w-full rounded-lg border border-black/12 bg-black/[0.03] pl-9 pr-11 text-base text-cvr-ink placeholder-cvr-faint outline-none focus:border-cvr-blue/60 sm:h-9 sm:pr-10 sm:text-sm"
        />
        {/* Cất chỗ gõ, về lại kính lúp */}
        <button type="button" onClick={() => { setQ(""); setMoTim(false); }} aria-label="Đóng tìm" className="absolute right-0.5 top-1/2 flex h-10 w-10 sm:h-8 sm:w-8 -translate-y-1/2 items-center justify-center rounded-full text-cvr-muted active:bg-black/5">
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>}

      {/* Danh sách bấm chọn */}
      <div className="mt-2 space-y-0.5">
        {full && level === "province" && <p className="px-2 py-2 text-center text-xs font-medium text-cvr-blue-ink">Đã đạt tối đa {MAX_LOCATIONS} khu vực</p>}
        {filtered.length === 0 && phuongKhop.length === 0 && <p className="px-2 py-3 text-center text-sm text-cvr-faint">Không có kết quả</p>}
        {phuongKhop.map(({ t, w }) => {
          const sel: LocationSel = { province: t, ward: w };
          const on = locations.some((l) => cungNoi(l, sel));
          const doi = () => {
            if (on) return onChange(locations.filter((l) => !cungNoi(l, sel)));
            const next = [...locations.filter((l) => !(l.province === t && !l.district && !l.ward)), sel];
            if (soNoi(next) <= MAX_LOCATIONS) onChange(next);
          };
          return (
            <label key={`${t}|${w}`} className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5 text-[15px] transition hover:bg-black/5 sm:min-h-0 sm:gap-2.5 sm:px-2 sm:text-sm ${on ? "font-semibold text-cvr-blue-ink" : "text-cvr-ink/80"}`}>
              <input type="checkbox" checked={on} onChange={doi} className="h-5 w-5 shrink-0 accent-cvr-blue sm:h-4 sm:w-4" />
              <span className="truncate">{w}, {t}</span>
            </label>
          );
        })}
        {/* Nơi đã chọn (xanh, đậm) nằm ĐẦU danh sách, còn lại A–Z — thứ tự chốt lúc mở bảng / chuyển tầng (xepLen), đang bấm thì không
            đổi chỗ (chủ dự án 01/11/2026: vuốt, chọn không được nhảy). */}
        {nhomTinhCu.length
          ? nhomTinhCu.map(({ cha, con }) => (
              <div key={cha} className="pt-1">
                <p className="px-2 pb-1 pt-1.5 text-xs font-semibold text-cvr-ink">{cha}</p>
                <div className="ml-3 space-y-0.5 border-l border-black/10 pl-2">{con.map(renderTinh)}</div>
              </div>
            ))
          : xepLen.map(renderTinh)}
      </div>
            {/* Đặt lại · Tìm CHỈ ở danh sách tỉnh (anh 07/11/2026: "không cần để 2 CTA đó" ở phường). Vào phường rồi quay ra bằng "‹ Tên tỉnh":
          mọi nơi đã chọn GIỮ NGUYÊN qua lại (nháp chung), không phải chọn lại */}
      {onApDung && level === "province" && <NutXem onClick={onApDung} onReset={() => { dauRef.current = { khoa: "", ds: new Set() }; onDatLai?.(); }} tatDatLai={!locations.length} />}

    </div>
  );
}

// Danh sách dự án — LỌC ĐỘNG theo khu vực đã chọn (kiểu Batdongsan): chọn Đà Nẵng
// → chỉ hiện dự án Đà Nẵng. Chưa chọn khu vực → hiện tất cả.
export function ProjectPanel({
  locations, project, onPick, ds, hienSan = false,
}: {
  locations: LocationSel[];
  project: string;
  onPick: (name: string) => void;
  /** Danh sách dự án thật trang cha có sẵn (trang /du-an, 01/11/2026); không truyền → như cũ */
  ds?: { slug: string; name: string; location: string; developer: string }[];
  /** Đã thu hẹp bằng trường trước (khu vực, loại hình, chủ đầu tư) → hiện sẵn danh sách; không thì gõ mới hiện */
  hienSan?: boolean;
}) {
  const [q, setQ] = useState("");
  // DỰ ÁN THẬT (chủ dự án 01/11/2026 — trước đây lấy dự án MẪU trong data.ts): trang cha truyền ds, không thì nạp danh mục dự án
  // của web (/api/du-an/ten — hồ sơ dự án + dự án ghi trên tin, chỉ biết tỉnh/thành → khu vực so theo tỉnh)
  const [napDs, setNapDs] = useState<{ slug: string; name: string; location: string; developer: string }[]>([]);
  useEffect(() => {
    if (ds) return;
    void napDsDuAn().then((x) => setNapDs(x.map((d) => ({ slug: d.slug, name: d.ten, location: d.tinh, developer: d.cdt ?? "" }))));
  }, [ds]);
  const inArea = (loc: string) =>
    locations.length === 0 ||
    locations.some((l) => loc.includes(l.province) && (!ds || ((!l.district || loc.includes(l.district)) && (!l.ward || loc.includes(l.ward)))));
  const base = (ds ?? napDs).filter((p) => inArea(p.location)).sort((a, b) => a.name.localeCompare(b.name, "vi"));
  const nq = normalizeVi(q);
  // TRƯỜNG CHỌN (chủ dự án 01/11/2026): chưa gõ thì không bày cả danh sách — gõ tên dự án / chủ đầu tư mới hiện đúng dự án khớp để chọn
  const list = nq ? base.filter((p) => khopTen(`${p.name} ${p.location} ${p.developer}`, q))
      // XẾP: trùng TÊN dự án trước, rồi chủ đầu tư, cuối cùng địa chỉ (gõ "sun" → Sun Galaxy trước dự án của chủ đầu tư Sun)
      .map((p) => ({ p, d: diemTen(p.name, q) * 100 + diemTen(p.developer, q) * 10 + diemTen(p.location, q) }))
      .sort((x, y) => y.d - x.d)
      .map((x) => x.p) : hienSan || locations.length ? base : [];

  return (
    <div>
      <div className="relative">
        <svg className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cvr-faint" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" />
        </svg>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Tìm dự án…"
          aria-label="Tìm dự án"
          autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
          className="h-9 w-full rounded-lg border border-black/12 bg-black/[0.03] pl-9 pr-3 text-sm text-cvr-ink placeholder-cvr-faint outline-none focus:border-cvr-blue/60"
        />
      </div>
      <div className="mt-2 space-y-0.5">
        {nq && list.length === 0 && (
          <p className="px-2 py-3 text-center text-sm text-cvr-faint">
            {locations.length ? "Chưa có dự án ở khu vực đã chọn" : "Không có dự án khớp"}
          </p>
        )}
        {list.map((p) => {
          const active = project === p.name;
          return (
            <button
              key={p.slug}
              type="button"
              onClick={() => onPick(p.name)}
              className={`flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left text-sm transition ${active ? "bg-cvr-blue/10 text-cvr-blue-ink" : "text-cvr-ink/80 hover:bg-black/5"}`}
            >
              <span className="truncate font-medium">{p.name}</span>
              <span className="truncate text-[11px] text-cvr-faint">{p.location}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Toggle bật/tắt kiểu Batdongsan (Tin xác thực · Môi giới chuyên nghiệp) — công tắc iOS/Apple.
// Hàng công tắc trong drawer "Lọc thêm" (nhãn trái · switch phải) — kiểu Apple.
export function SwitchRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 rounded-lg px-1 py-1.5 text-left text-sm text-cvr-ink transition hover:bg-black/[0.03]"
    >
      <span className="font-medium">{label}</span>
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? "bg-cvr-blue" : "bg-black/15"}`} aria-hidden>
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${checked ? "translate-x-[18px]" : "translate-x-0.5"}`}
        />
      </span>
    </button>
  );
}

// Tô KIỂU GOOGLE (chủ dự án 17/10/2026, đồng bộ ô tìm trang chủ): chữ khách ĐÃ GÕ để thường, phần máy GỢI Ý THÊM in đậm.
// So theo từng chữ, không phân biệt dấu; chữ cuối có thể đang gõ dở ("Đà N" → "Đà Nẵng" để thường).
function HighlightLabel({ label, q }: { label: string; q: string }) {
  const daGo = normalizeVi(q).split(/[^a-z0-9]+/).filter(Boolean);
  if (!daGo.length) return <span className="text-cvr-ink">{label}</span>;
  return (
    <span className="text-cvr-ink">
      {label.split(/(\s+)/).map((w, i) => {
        const n = normalizeVi(w).replace(/[^a-z0-9]/g, "");
        return !n || daGo.includes(n) || n.startsWith(daGo[daGo.length - 1]) ? w : <b key={i} className="font-semibold">{w}</b>;
      })}
    </span>
  );
}

/** ĐẶC ĐIỂM trong Lọc thêm — MỘT khối cho mọi bộ lọc (Mua bán · Cho thuê · trang chủ). Nút lấy từ dacDiemOptions (filters.ts), cùng bảng
 *  ô tìm đọc câu: gõ "view biển" là nút View biển sáng (07/11/2026). Chọn nhiều — tin phải có đủ. */
export const tenDacDiem = (d: string) => d.charAt(0).toUpperCase() + d.slice(1);
export function NhomDacDiem({ chon, onDoi, types }: { chon: string[]; onDoi: (ds: string[]) => void; types: string[] }) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-cvr-muted">Đặc điểm</p>
      <div className="flex flex-wrap gap-1.5">
        {dacDiemChoLoai(types, chon).map((d) => {
          const on = chon.includes(d);
          return <Chip key={d} active={on} onClick={() => onDoi(on ? chon.filter((x) => x !== d) : [...chon, d])}>{tenDacDiem(d)}</Chip>;
        })}
      </div>
    </div>
  );
}

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
        active ? "border-cvr-blue bg-cvr-blue text-white" : "border-black/15 text-cvr-ink/75 hover:border-cvr-blue/50 hover:text-cvr-ink"
      }`}
    >
      {children}
    </button>
  );
}

export function RangePanel({
  unit, step, sliderMax, min, max, presets, onPick, onApply,
}: {
  unit: string;
  step: number;
  sliderMax: number; // mốc tối đa của thanh trượt (kéo tới cuối = không giới hạn)
  min: number | null;
  max: number | null;
  presets: { label: string; min: number; max: number | null }[];
  onPick: (min: number | null, max: number | null) => void;
  onReset: () => void;
  onApply: () => void;
}) {
  // Bản nháp cho ô nhập tuỳ chỉnh (chỉ ghi vào filter khi rời ô)
  const [draftMin, setDraftMin] = useState(min == null ? "" : String(min));
  const [draftMax, setDraftMax] = useState(max == null ? "" : String(max));

  const commit = (mn: string, mx: string) => {
    const a = mn.trim() === "" ? null : docSo(mn, { nghin3: false });
    const b = mx.trim() === "" ? null : docSo(mx, { nghin3: false });
    onPick(Number.isNaN(a as number) ? null : a, Number.isNaN(b as number) ? null : b);
  };

  // Giá trị hiện tại cho thanh trượt (rỗng = 0 / hết mốc)
  const lo = draftMin.trim() === "" ? 0 : Math.max(0, docSo(draftMin, { nghin3: false }) || 0);
  const hi = draftMax.trim() === "" ? sliderMax : Math.min(sliderMax, docSo(draftMax, { nghin3: false }) || sliderMax);
  const pct = (v: number) => Math.max(0, Math.min(100, (v / sliderMax) * 100));
  const onSlide = (nlo: number, nhi: number) => {
    const a = nlo <= 0 ? "" : String(nlo);
    const b = nhi >= sliderMax ? "" : String(nhi); // kéo tới cuối = không giới hạn trên
    // ĐANG KÉO chỉ đổi nháp (lỗi 5, 07/11/2026: mỗi nấc kéo đổi bộ lọc → trang tìm lại liên tục, giật); THẢ TAY mới ghi + tìm một lần
    setDraftMin(a);
    setDraftMax(b);
  };
  const thaTay = () => { commit(draftMin, draftMax); onApply(); };

  return (
    <div>
      {/* Thanh trượt 2 đầu kiểu Homedy */}
      <div className="relative mb-3 h-5">
        <div className="absolute top-1/2 h-1 w-full -translate-y-1/2 rounded-full bg-black/10" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-cvr-blue"
          style={{ left: `${pct(lo)}%`, right: `${100 - pct(hi)}%` }}
        />
        <input
          className="cvr-range absolute left-0 top-0 h-5 w-full"
          type="range" min={0} max={sliderMax} step={step} value={lo}
          aria-label={`Tối thiểu (${unit})`}
          onChange={(e) => onSlide(Math.min(Number(e.target.value), hi), hi)}
          onPointerUp={thaTay} // thả tay khỏi thanh trượt = tìm (trường chọn một, không nút Áp dụng — chủ dự án 01/11/2026)
        />
        <input
          className="cvr-range absolute left-0 top-0 h-5 w-full"
          type="range" min={0} max={sliderMax} step={step} value={hi}
          aria-label={`Tối đa (${unit})`}
          onChange={(e) => onSlide(lo, Math.max(Number(e.target.value), lo))}
          onPointerUp={thaTay}
        />
      </div>

      {/* Ô nhập khoảng tuỳ chỉnh */}
      <div className="flex items-center gap-2">
        {/* type="text" chứ KHÔNG "number": trình duyệt loại bỏ dấu phẩy nên gõ
            "4,2" là ô trống trơn. Hàm commit() đã hiểu cả dấu phẩy lẫn dấu chấm. */}
        <input
          type="text" inputMode="decimal" enterKeyHint="search" placeholder="Tối thiểu"
          value={draftMin}
          onChange={(e) => setDraftMin(e.target.value)}
          onBlur={() => commit(draftMin, draftMax)}
          onKeyDown={(e) => { if (e.key === "Enter") { commit(draftMin, draftMax); onApply(); } }}
          className="h-10 w-full rounded-lg border border-black/12 bg-black/[0.03] px-3 text-sm text-cvr-ink placeholder-cvr-faint outline-none focus:border-cvr-blue/60"
        />
        <span className="text-cvr-faint">–</span>
        <input
          type="text" inputMode="decimal" enterKeyHint="search" placeholder="Tối đa"
          value={draftMax}
          onChange={(e) => setDraftMax(e.target.value)}
          onBlur={() => commit(draftMin, draftMax)}
          onKeyDown={(e) => { if (e.key === "Enter") { commit(draftMin, draftMax); onApply(); } }}
          className="h-10 w-full rounded-lg border border-black/12 bg-black/[0.03] px-3 text-sm text-cvr-ink placeholder-cvr-faint outline-none focus:border-cvr-blue/60"
        />
        <span className="shrink-0 text-xs text-cvr-faint">{unit}</span>
      </div>

      {/* Khoảng có sẵn */}
      <div className="mt-3 space-y-0.5">
        {presets.map((p) => {
          const active = min === p.min && (max ?? null) === (p.max ?? null);
          return (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setDraftMin(String(p.min));
                setDraftMax(p.max == null ? "" : String(p.max));
                // CHỌN MỘT = XONG (chủ dự án 01/11/2026: "có 1 lựa chọn thì áp dụng cái gì"): bấm mốc là đóng bảng; trong màn gõ chỉ
                // đóng bảng và tìm (xongTruong)
                onPick(p.min, p.max);
                onApply();
              }}
              // CÙNG KIỂU DÒNG bảng Khu vực / Loại BĐS (chủ dự án 02/11/2026: "cân đối, dễ nhìn"): ô tròn trái (chọn MỘT) — bảng chọn
              // nhiều dùng ô vuông; cùng cỡ chữ, cùng khoảng dòng; đang chọn chữ xanh đậm
              className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm transition hover:bg-black/5 ${
                active ? "font-semibold text-cvr-blue-ink" : "text-cvr-ink/80"
              }`}
            >
              {/* TRƯỜNG CHỌN MỘT không cần dấu chọn (anh 07/11/2026) — mốc đang chọn chữ xanh đậm */}
              {p.label}
            </button>
          );
        })}
      </div>

      {/* CHỌN LÀ LỌC NGAY — không nút Đặt lại · Áp dụng (chủ dự án 01/11/2026: mỗi mức nhu cầu có lựa chọn, không ép khách bấm thêm) */}
    </div>
  );
}

/** TÊN LOẠI HÌNH hiện ở bộ lọc = TÊN MỤC MENU (categories.tenLoaiHinhMenu) — một nguồn với menu ≡, form đăng tin, trang tin (07/11/2026) */
export const tenLoai = (t: string) => tenLoaiHinhMenu(t, typeGroupsFor("ban").some((g) => g.items.includes(t)) ? "ban" : "thue");

/** Loại đã chọn gom theo NHÓM (chủ dự án 01/11/2026: chọn "Nhà" là một lựa chọn, không bung 4 loại con) — trọn nhóm → tên nhóm */
export function gomLoai(types: string[], nhom: { label: string; items: string[] }[]): { nhan: string; cac: string[] }[] {
  const ra: { nhan: string; cac: string[] }[] = [];
  const daGom = new Set<string>();
  for (const g of nhom) if (g.items.length > 1 && g.items.every((x) => types.includes(x))) { ra.push({ nhan: g.label, cac: g.items }); g.items.forEach((x) => daGom.add(x)); }
  for (const x of types) if (!daGom.has(x)) ra.push({ nhan: tenLoaiHinh(x), cac: [x] });
  return ra;
}

/** MỤC ĐÃ CHỌN LÊN ĐẦU (chủ dự án 02/11/2026: "tương tự như địa điểm, trường nào chọn nhiều, trường đã chọn thì cho lên đầu") —
 *  thứ tự CHỐT LÚC MỞ BẢNG như bảng Khu vực: đang bấm chọn thì không đổi chỗ (không nhảy dưới tay), mở lại thì mục đã chọn nằm trên cùng. */
export function DaChonLenDau<T>({ ds, khoa, daChon, children }: { ds: T[]; khoa: (x: T) => string; daChon: (x: T) => boolean; children: (ds: T[]) => React.ReactNode }) {
  const [dau] = useState(() => new Set(ds.filter(daChon).map(khoa)));
  return <>{children([...ds.filter((x) => dau.has(khoa(x))), ...ds.filter((x) => !dau.has(khoa(x)))])}</>;
}

/** Loại đã chọn theo MỤC CHA + SỐ MỤC CON (chủ dự án 02/11/2026 — cùng cách ghi trường Khu vực): trọn nhóm → "Nhà" ·
 *  một phần → "Nhà (2)" · loại lẻ ngoài nhóm → tên loại. Chỉ để GHI NHÃN nút / dòng đã chọn (câu SEO vẫn dùng gomLoai). */
export function loaiTheoCha(types: string[], nhom: { label: string; items: string[] }[]): { nhan: string; cac: string[] }[] {
  const ra: { nhan: string; cac: string[] }[] = [];
  const daGom = new Set<string>();
  for (const g of nhom) {
    const cac = g.items.filter((x) => types.includes(x));
    if (!cac.length || g.items.length < 2) continue;
    // không ghi kiểu "Đất (1)" (anh 07/11/2026): trọn nhóm → tên nhóm cha · một loại con → tên loại con · nhiều → loại đầu + số còn lại
    ra.push({ nhan: cac.length === g.items.length ? g.label : cac.length === 1 ? tenLoai(cac[0]) : `${tenLoai(cac[0])} +${cac.length - 1}`, cac });
    cac.forEach((x) => daGom.add(x));
  }
  for (const x of types) if (!daGom.has(x)) ra.push({ nhan: tenLoai(x), cac: [x] });
  return ra;
}
export const nhanLoai = (types: string[], nhom: { label: string; items: string[] }[]) => {
  const ds = loaiTheoCha(types, nhom);
  return !ds.length ? "" : ds.length > 1 ? `${ds[0].nhan} +${ds.length - 1}` : ds[0].nhan;
};

// ĐÃ CHỌN đầu mọi bảng chọn (chủ dự án 01/11/2026: khách thấy rõ mình chọn gì; chọn 1, 2, 3 mục thì xoá từng mục được, nhiều mục
// cha – con thì nút Đặt lại). Chỉ các mục đã chọn, mỗi mục một dấu × — không chữ giải thích. muc: tên ĐỦ ("Phường Vỹ Dạ, Huế") + cách xoá.
export function DaChon({ muc, macDinh = "Tất cả" }: { muc: { nhan: string; bo: () => void; mo?: () => void }[]; onBoHet?: () => void; macDinh?: string }) {
  // GIỮ CHỖ CỐ ĐỊNH kể cả khi chưa chọn gì (chủ dự án 01/11/2026: vuốt / chọn không được nhảy): dòng này hiện ra hay mất đi không đẩy
  // danh sách bên dưới chạy dưới tay khách. DÍNH TRÊN CÙNG khi cuộn — khách luôn thấy mình đang chọn gì.
  return (
    <div className="sticky -top-3 z-10 -mx-1 -mt-3 mb-1.5 h-[42px] bg-white px-1 pb-1 pt-3">
      {/* -top-3 -mt-3 pt-3: dính sát MÉP TRÊN bảng, phủ luôn phần đệm 12px của bảng — trước đây danh sách cuộn lộ ra trong khe đệm phía trên, chữ "Cao Bằng" đè lên ô đã chọn (lỗi kinh niên, 07/11/2026) */}
      {/* MỘT HÀNG cố định (dài thì vuốt ngang) — chọn thêm không đẩy danh sách bên dưới chạy dưới tay khách (01/11/2026) */}
      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
        {/* chưa chọn gì → hiện lựa chọn đang áp (Toàn quốc / Tất cả), không để dòng trống (01/11/2026) */}
        {!muc.length && <span className="inline-flex shrink-0 items-center rounded-full border border-cvr-line bg-cvr-surface px-3 py-1 text-[13px] font-semibold text-cvr-muted">{macDinh}</span>}
        {muc.map((m) => (
          <span key={m.nhan} className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-cvr-blue/40 bg-cvr-blue/[0.06] py-1 pl-3 pr-1.5 text-[13px] font-semibold text-cvr-ink">
            {m.mo ? <button type="button" onClick={m.mo} className="text-left">{m.nhan}</button> : <span>{m.nhan}</span>}
            {/* vùng bấm 28px (ngón tay), hình × giữ cỡ cũ — âm lề để viên không to ra */}
            <button type="button" onClick={m.bo} aria-label={`Xoá ${m.nhan}`} className="-my-1 -mr-1 flex h-7 w-7 items-center justify-center rounded-full text-cvr-muted transition hover:bg-black/5 hover:text-cvr-ink active:bg-black/10">
              <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2.4} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </span>
        ))}
      </div>
    </div>
  );
}

// LỐI RA đáy bảng chọn = NÚT CHUẨN đã chốt cho mọi bảng: Đặt lại · Áp dụng (chủ dự án 20/10/2026, nhắc lại 01/11/2026 — không thêm
// nút kiểu khác), dính đáy bảng để danh sách dài vẫn luôn thấy (luật 0A1).
export function NutXem({ onClick, onReset, chuNut, tatDatLai }: { nhan?: string; onClick: () => void; onReset: () => void; chuNut?: string; tatDatLai?: boolean }) {
  // ĐIỆN THOẠI (bảng trượt): vẽ vào ĐÁY CỐ ĐỊNH của bảng, ngoài phần cuộn — không còn "dính đáy" trong phần cuộn (02/11/2026: trên
  // Samsung Internet hàng nút trôi lên giữa danh sách). Một chỗ cho mọi bảng: Khu vực, Loại hình, Giá, Diện tích, Lọc thêm, Dự án…
  const chan = useContext(ChanBangContext);
  if (chan) {
    if (!chan.el) return null; // đáy chưa gắn xong (một nhịp lúc mở bảng)
    return createPortal(
      <div className="an-khi-go-phim pb-4">
        <PanelActions onReset={onReset} onApply={onClick} chuNut={chuNut} tatDatLai={tatDatLai} />
      </div>,
      chan.el,
    );
  }
  return (
    // LUÔN ở ĐÁY bảng (mt-auto — bảng nội dung ngắn nút cũng không lơ lửng giữa màn), dính sát đáy khi cuộn, trùm cả phần đệm đáy.
    // ĐANG GÕ (bàn phím bật) thì ẩn (an-khi-go-phim — chủ dự án 01/11/2026, ảnh: chạm "Tìm tỉnh/thành" thì hai nút đè mất danh sách,
    // luật 0A1 không che chỗ khách thao tác); hạ bàn phím là hiện lại, như Google
    <div className="an-khi-go-phim sticky -bottom-4 -mx-1 -mb-4 mt-auto bg-white px-1 pb-4 sm:-bottom-3 sm:-mb-3 sm:pb-3">
      <PanelActions onReset={onReset} onApply={onClick} chuNut={chuNut} tatDatLai={tatDatLai} />
    </div>
  );
}

// Vòng xoay "đang tìm" — hiện trong nút Tìm ngay khi bấm/Enter, để khách BIẾT
// máy đang chạy dù kết quả có khớp hay không.
function Spinner({ size = 16 }: { size?: number }) {
  return (
    <svg
      className="animate-spin"
      style={{ width: size, height: size }}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity={0.3} strokeWidth={2.6} />
      <path d="M21 12a9 9 0 00-9-9" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" />
    </svg>
  );
}
