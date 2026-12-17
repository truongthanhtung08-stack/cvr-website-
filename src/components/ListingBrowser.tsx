"use client";

import { veDauTrang } from "@/lib/khoaCuon";
import { useDiaDanh } from "@/lib/useDiaDanh";
import { cauDaHieu } from "@/lib/locTuCau";
import { batDauTim, xongTim } from "@/components/VachTim";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import PhanTrang from "@/components/PhanTrang";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { duongDanSach } from "@/lib/duongDanTim";

// Bản đồ chỉ chạy phía trình duyệt (Leaflet đụng tới window) → nạp động, tắt SSR.
const MapView = dynamic(() => import("@/components/MapViewMo"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-sm text-cvr-muted">Đang tải bản đồ…</div>,
});
import TheTinMobile from "@/components/TheTinMobile";
import FilterBar from "@/components/FilterBar";
import { cauThanhBoLoc, boLocKhoiDau } from "@/lib/locDanhSach";
import { cumTuDam } from "@/components/Highlight";
import { newProvinceOf } from "@/lib/locations";
import { featuredListings, type Article, type Listing } from "@/lib/data";
import {
  filtersFromParams,
  filtersToParams,
  emptyFilters,
  hasActiveFilters,
  priceRangesFor,
  areaRangesFor,
  type Filters,
  type SortKey,
} from "@/lib/filters";
import { coTruongKhacLoai, demLoaiTu } from "@/lib/thuHepTin";
import { suaChinhTa } from "@/lib/smartSearch";
import { khoaThe } from "@/lib/nhanDoiHienThi";
import { locDanhSach, TIN_MOI_TRANG, type KetQuaLoc } from "@/lib/locDanhSach";
import { useXemThemTrang, HIEN_TRUOC } from "@/lib/useXemThemTrang";
import type { DiemBanDo } from "@/components/MapViewGoogle";
import type { TinGoiY } from "@/lib/searchHints";
import LuuTimKiem from "./LuuTimKiem";
import { boDuoiThang } from "@/lib/thang";
import CauSuaGoogle from "@/components/CauSuaGoogle";

export default function ListingBrowser({
  heading,
  purpose = "ban",
  items: itemsTuMayChu,
  itemsHetHan: hetHanTuMayChu,
  nguon,
  ketQuaDau,
  soLieu,
  cauTim,
  initialFilters,
  chiId,
  boQuaId,
  relevance = false,
  nested = false,
  trangChu = false,
  initialTypes,
  initialProvince,
  duongTrang,
  trangDau,
  sapXepDau,
}: {
  heading: string;
  // PHÂN TRANG THẬT CHO GOOGLE (24/10/2026 — Search Console: 306 trang chưa được ghé; ?trang=N máy chủ trả lại đúng 10 tin
  // trang 1 nên Google không lần được tới tin trang sau). Có `duongTrang` ("/mua-ban") thì nút số trang là đường dẫn
  // <duongTrang>/trang/N — trang dựng sẵn ở máy chủ đúng 10 tin của trang đó; khách bấm vẫn đổi trang tại chỗ.
  duongTrang?: string;
  // Đang đứng ở /<duongTrang>/trang/N → danh sách mở sẵn trang N (máy chủ đã dựng ketQuaDau đúng trang này).
  trangDau?: number;
  // Kiểu xếp mở sẵn khi đường dẫn không có ?sapxep (trang giá rẻ: rẻ → cao, anh 21/11/2026). Không truyền → như cũ.
  sapXepDau?: SortKey;
  // Mục đích trang: "ban" = mua bán · "thue" = cho thuê — lọc nguồn tin + danh mục loại hình.
  purpose?: "ban" | "thue";
  // Tin từ Supabase (server truyền xuống) — không truyền thì dùng dữ liệu mẫu.
  items?: Listing[];
  // Tin ĐÃ HẾT HẠN (getListingsHetHan) — xếp SAU toàn bộ tin còn hạn, thẻ gắn nhãn
  // "Tin hết hạn" (chủ dự án chốt 03/10/2026). Chỉ lấy tin khớp ĐỦ bộ lọc / từ khoá.
  // Không truyền (danh sách "Xem thêm" ở trang chủ, tin tương tự…) → tự nạp từ
  // /api/tin-het-han lúc danh sách mở ra — để MỌI danh sách đều có tin hết hạn ở cuối.
  itemsHetHan?: Listing[];
  // Bài viết cho cột phải "Bài viết được quan tâm" (trang Mua bán / Cho thuê).
  // Không truyền → khối này không hiện (vd khi nhúng trong trang chi tiết tin).
  articles?: Article[];
  // Danh sách "tin tương tự": nguồn đã sắp theo độ liên quan → mặc định giữ đúng
  // thứ tự đó (thay vì Mới nhất) và thêm lựa chọn sắp xếp "Liên quan nhất".
  relevance?: boolean;
  // Đặt bên trong một trang đã có khung max-w-7xl + lề ngang (trang chi tiết tin,
  // chi tiết dự án…) → BỎ khung riêng, nếu không lề bị cộng dồn gấp đôi.
  nested?: boolean;
  // Mở từ "Xem thêm" ở trang chủ (chủ dự án 23/10/2026): tiêu đề là H2 (trang chủ chỉ một H1), không dòng phụ
  trangChu?: boolean;
  // Trang DANH MỤC (/mua-ban/can-ho-chung-cu…): mở sẵn đúng loại hình của danh mục.
  // Khách vẫn bỏ chọn / đổi lọc bình thường — đây chỉ là giá trị khởi đầu.
  initialTypes?: string[];
  // Trang KHU VỰC (/mua-ban/da-nang…): mở sẵn đúng tỉnh/thành đang xem.
  initialProvince?: string;
  // NẠP DỮ LIỆU Ở TRÌNH DUYỆT (SEO 15/10/2026): trang danh sách lớn không nhét dữ liệu tin vào
  // HTML nữa mà truyền `nguon`; danh sách tự nạp /api/danh-sach/<nguon> (CDN lưu sẵn, mọi trang
  // dùng chung).
  nguon?: "ban" | "thue" | "tat-ca";
  // TRANG 1 MÁY CHỦ DỰNG SẴN (SEO 21/10/2026, lib/ketQuaDau): kết quả lọc mặc định của trang → HTML có sẵn tin thật khách
  // nhìn thấy, không còn chờ /api/danh-sach mới hiện danh sách.
  ketQuaDau?: KetQuaLoc;
  // Trang pSEO: bật sẵn bộ lọc theo đường dẫn (giá, phòng ngủ, pháp lý, hướng, phường…).
  // Địa chỉ có tham số lọc riêng thì tham số đó thắng.
  initialFilters?: Partial<Filters>;
  // Khối "Tin tương tự" (trang tin): dữ liệu nạp từ `nguon`, chỉ giữ ĐÚNG các tin này theo ĐÚNG thứ tự
  // liên quan máy chủ đã xếp — để HTML trang tin không phải chở dữ liệu đầy đủ của hàng trăm tin.
  chiId?: string[];
  // Trang chủ "Xem thêm": bỏ các tin đã hiện ở khối trên (danh sách bắt đầu từ tin tiếp theo)
  boQuaId?: string[];
  // Trang pSEO: dòng số liệu riêng của trang dưới H1 (giá rao · diện tích · cập nhật) — thay câu chung
  soLieu?: string;
  /** Câu từ khoá của trang nhóm (pseo.cauTuKhoa) — hiện ngay dưới H1 */
  cauTim?: string;
}) {
  // coDiaDanh trong điều kiện tính lại của các useMemo dùng địa danh: dữ liệu về sau lần tính đầu thì phải tính lại
  const coDiaDanh = useDiaDanh(); // địa danh nạp sau khi trang hiện — về tới thì vẽ lại (20/10/2026)
  // ĐỌC ĐỊA CHỈ SAU KHI TRANG MỞ (SEO 21/10/2026): không dùng useSearchParams — hook đó bắt Next bỏ dựng danh sách ở máy
  // chủ (HTML chỉ còn khung chờ). Máy chủ dựng theo bộ lọc mặc định của trang; trình duyệt đọc ?q, ?trang… rồi áp ngay sau.
  const [params, setParams] = useState(() => new URLSearchParams());
  const [daDocDiaChi, setDaDocDiaChi] = useState(false);

  // Trang không nạp từ máy chủ (tin tương tự truyền thẳng…): lọc ngay ở trình duyệt.
  const items = useMemo(() => itemsTuMayChu ?? featuredListings, [itemsTuMayChu]);
  const [hetHanNap, setHetHanNap] = useState<Listing[]>([]);
  useEffect(() => {
    if (hetHanTuMayChu || nguon) return;
    let huy = false;
    fetch("/api/tin-het-han")
      .then((r) => (r.ok ? r.json() : []))
      .then((ds: Listing[]) => { if (!huy) setHetHanNap(ds); })
      .catch(() => {});
    return () => { huy = true; };
  }, [hetHanTuMayChu, nguon]);
  const itemsHetHan = hetHanTuMayChu ?? hetHanNap;

  const boLocTu = (params: URLSearchParams): Filters =>
    boLocKhoiDau(filtersFromParams(params), { initialTypes, initialProvince, initialFilters, muc: purpose });
  const sapXepTu = (params: URLSearchParams): SortKey => {
    const sx = params.get("sapxep");
    return sx === "gia-tang" || sx === "gia-giam" || sx === "dt-giam" || sx === "gia-m2" ? sx : sapXepDau ?? (relevance ? "lien-quan" : "moi");
  };
  const trangTu = (params: URLSearchParams) => {
    const n = parseInt(params.get("trang") ?? "1", 10);
    return Number.isFinite(n) && n > 0 ? n : 1;
  };
  const [filtersSong, setFiltersState] = useState<Filters>(() => boLocTu(params));
  // ĐỌC LẠI CÂU KHI ĐỊA DANH VỀ (07/11/2026: "bán nhà quy nhơn" chỉ ra Gia Lai): trang mở ra đọc câu lúc dữ liệu phường / quận chưa nạp →
  // chỉ có tỉnh, rồi giữ luôn. Địa danh về mà khách CHƯA đổi trường nào → đọc lại để có đủ tỉnh / thành – phường / xã (cả hai hệ).
  // Khu vực hiện CHỈ CÓ TỈNH (đọc lúc chưa có địa danh) mà câu đọc lại ra nơi CHI TIẾT HƠN trong cùng tỉnh → thay bằng nơi chi tiết đó.
  // Các trường khác giữ nguyên; khách tự chọn phường / quận thì không đụng.
  useEffect(() => {
    if (!coDiaDanh || !filtersSong.keyword.trim()) return;
    const hien = filtersSong.locations;
    if (hien.some((l) => l.district || l.ward)) return;
    const moi = boLocTu(new URLSearchParams(window.location.search)).locations;
    // so tỉnh qua bảng sáp nhập ("hội an" đọc sớm ra tỉnh cũ Quảng Nam → nay là Đà Nẵng)
    const tinh = new Set(hien.map((l) => newProvinceOf(l.province)));
    if (!moi.some((l) => l.district || l.ward) || (hien.length && !moi.every((l) => tinh.has(newProvinceOf(l.province))))) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- đọc lại khu vực một lần khi địa danh về
    setFiltersState((f) => ({ ...f, locations: moi }));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- khi địa danh về hoặc câu đổi
  }, [coDiaDanh, filtersSong.keyword]);
  // GÕ MƯỢT (chủ dự án 20/10/2026: màn tìm điện thoại "rất giật và lag"): ô tìm dùng bộ lọc SỐNG (filtersSong) nên chữ hiện
  // ngay; danh sách, đếm kết quả, sửa chính tả dùng bản HOÃN — React dựng lại danh sách lúc rảnh, không chặn từng phím gõ.
  const filtersHoan = useDeferredValue(filtersSong);
  // TỪ KHOÁ CHỈ TÍNH KHI KHÁCH BẤM TÌM (chủ dự án 21/10/2026: "hiểu từ khoá không vội như vậy" — gõ dở "hải" mà thanh lọc đã nhảy
  // Hải Tân). Đang gõ: chỉ hiện gợi ý, KHÔNG lọc lại, KHÔNG gọi máy chủ mỗi phím (trước đây mỗi chữ cái một lượt /loc — tốn hàm
  // Vercel). Bấm Tìm / Enter / chọn gợi ý (sự kiện "cvr-tim") hoặc xoá hết chữ → mới áp từ khoá. Từ khoá trên địa chỉ = đã tìm.
  const tuKhoaSong = useRef(filtersSong.keyword);
  tuKhoaSong.current = filtersSong.keyword;
  const [tuKhoaDaTim, setTuKhoaDaTim] = useState(() => filtersSong.keyword);
  useEffect(() => { if (!filtersSong.keyword.trim()) setTuKhoaDaTim(""); }, [filtersSong.keyword]);
  const filters = useMemo(() => ({ ...filtersHoan, keyword: tuKhoaDaTim }), [filtersHoan, tuKhoaDaTim]);
  // ?sapxep=gia-tang (ô tìm thông minh: câu có "giá rẻ" → giá thấp trước)
  const [sort, setSort] = useState<SortKey>(() => sapXepTu(params));
  // Chế độ BẢN ĐỒ (kiểu Batdongsan): bật là cả trang chuyển sang xem bản đồ,
  // marker chạy theo đúng bộ lọc đang áp dụng.
  const [mapMode, setMapMode] = useState(false);
  // BẤM TÌM PHẢI THẤY KẾT QUẢ ĐỔI (chủ dự án 17/10/2026: "không thể đứng yên như vậy, hãy học Google"): mỗi lần
  // tìm, khối kết quả được vẽ lại với chuyển động mờ → rõ, trồi lên nhẹ.
  const [lanTim, setLanTim] = useState(0);
  useEffect(() => {
    // Bấm tìm mà bộ lọc không đổi (không nạp gì) → báo xong luôn cho vạch xanh chung tắt
    const tang = () => {
      setLanTim((n) => n + 1);
      window.setTimeout(() => setTuKhoaDaTim(tuKhoaSong.current), 0); // chờ ô tìm ghi chữ xong rồi mới chốt từ khoá
      window.setTimeout(() => { if (!dangNap.current) xongTim(); }, 150);
    };
    window.addEventListener("cvr-tim", tang);
    return () => window.removeEventListener("cvr-tim", tang);
  }, []);
  // SỐ TRANG NẰM TRONG ĐỊA CHỈ (?trang=3) — bắt buộc, đừng bỏ.
  // Trước đây số trang chỉ nằm trong bộ nhớ: khách đang ở trang 3, bấm vào một tin
  // rồi bấm Back là văng về trang 1, phải bấm lại 3 lần. Ghi vào địa chỉ thì bấm
  // Back trình duyệt trả đúng ?trang=3, mà gửi link cho nhau cũng ra đúng trang.
  const [page, setPage] = useState(() => trangDau ?? trangTu(params));
  // PC 20 tin · điện thoại 10 tin mỗi trang (22/10/2026) — đọc lúc mở trang, cùng lúc đọc địa chỉ (lần gọi lọc đầu đã mang số này)
  // 03/12/2026 (anh): 20 tin/trang cả điện thoại lẫn máy tính — hiện 10 trước, "Xem thêm" ra đủ 20 (useXemThemTrang)
  const moiTrang = TIN_MOI_TRANG;
  // Địa chỉ có ?q, ?trang, ?sapxep… → áp ngay khi trang mở (máy chủ đã dựng sẵn bản không tham số)
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    if (sp.toString()) {
      const f = boLocTu(sp);
      setParams(sp);
      setFiltersState(f);
      setTuKhoaDaTim(f.keyword);
      setSort(sapXepTu(sp));
      setPage(trangTu(sp));
    }
    setDaDocDiaChi(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ đọc địa chỉ một lần lúc mở trang
  }, []);

  // Đổi bộ lọc → luôn quay về trang 1
  const setFilters = (f: Filters) => { setFiltersState(f); setPage(1); ghiTrangVaoDiaChi(1); };

  // Bấm sang trang khác → hiện NGAY từ tin đầu tiên của trang đó (nhảy thẳng lên
  // đầu danh sách, không phải cuộn tay). Áp dụng cho mọi danh sách phân trang.
  // MỖI TRANG MỘT BƯỚC LỊCH SỬ (anh 08/11/2026: "đứng trang thứ n bấm Back về trang chủ là sai"): Back / ‹ lùi n → n−1 → … → 1,
  // từ trang 1 mới ra chỗ khách vào danh sách — như trang danh sách của các cổng nhà đất lớn (mỗi trang một đường dẫn thật).
  // Đổi BỘ LỌC vẫn thay tại chỗ (setFilters → ghiTrangVaoDiaChi(1) không thêm bước).
  const goPage = (p: number) => { setPage(p); ghiTrangVaoDiaChi(p, true); window.scrollTo({ top: 0 }); };
  // Back / Forward giữa các trang của chính danh sách → đọc lại số trang từ địa chỉ
  useEffect(() => {
    const onPop = () => {
      const m = window.location.pathname.match(/\/trang\/(\d+)$/);
      setPage(m ? Number(m[1]) : trangTu(new URLSearchParams(window.location.search)));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Đường dẫn ?trang=N cho nút phân trang — Google lần theo để tới tin ở các trang sau.
  // Không lọc gì thêm (địa chỉ chỉ có ?trang hoặc trống) → dùng đường dẫn phân trang thật <duongTrang>/trang/N.
  const chiCoTrang = (sp: URLSearchParams) => [...sp.keys()].every((k) => k === "trang");
  const linkTrang = (p: number) => {
    if (duongTrang && chiCoTrang(params)) return p > 1 ? `${duongTrang}/trang/${p}` : duongTrang;
    const sp = new URLSearchParams(params.toString());
    if (p > 1) sp.set("trang", String(p));
    else sp.delete("trang");
    const q = sp.toString();
    return q ? `?${q}` : "?";
  };

  // Ghi ?trang=N vào địa chỉ mà KHÔNG tải lại trang (replaceState, không thêm bước
  // lịch sử — để nút Back vẫn quay ra chỗ khách vào danh sách, không phải bấm Back
  // đúng bằng số lần đổi trang).
  function ghiTrangVaoDiaChi(p: number, themBuoc = false) {
    if (typeof window === "undefined") return;
    const u = new URL(window.location.href);
    if (duongTrang && chiCoTrang(u.searchParams)) {
      u.pathname = p > 1 ? `${duongTrang}/trang/${p}` : duongTrang;
      u.search = "";
      (themBuoc ? window.history.pushState : window.history.replaceState).call(window.history, window.history.state, "", u);
      return;
    }
    // Đang ở /<duongTrang>/trang/N mà khách lọc thêm → về đường dẫn gốc + tham số (bộ lọc áp trên toàn danh sách)
    if (duongTrang && u.pathname.startsWith(`${duongTrang}/trang/`)) u.pathname = duongTrang;
    if (p > 1) u.searchParams.set("trang", String(p));
    else u.searchParams.delete("trang");
    (themBuoc ? window.history.pushState : window.history.replaceState).call(window.history, window.history.state, "", u);
  }

  // LỌC Ở MÁY CHỦ (#1b kế hoạch SEO, 17/10/2026): trang có `nguon` gửi bộ lọc + trang đang xem
  // tới /api/danh-sach/<nguon>/loc, chỉ nhận 10 tin của trang đó — không tải cả kho tin.
  const [mayChu, setMayChu] = useState<(KetQuaLoc & { diem?: DiemBanDo[]; matSo?: { loai: [string, number][] } }) | null>(ketQuaDau ?? null);
  const daCoGoiY = useRef(false);
  const [goiY, setGoiY] = useState<TinGoiY[]>([]);
  // câu SEO, pSEO của mục (tên các trang pSEO đang có tin) — chữ chạy trong ô tìm theo đúng trang đang xem (01/11/2026)
  const [cauSeo, setCauSeo] = useState<{ nhan: string; href: string }[]>([]);
  // SỬA CHÍNH TẢ KIỂU GOOGLE: gõ sai một chữ cái ("phog") → tìm theo câu đã sửa và báo "Đang hiển thị kết quả cho …";
  // khách bấm "Tìm kiếm thay thế cho …" (?nguyenvan=1) thì tìm đúng nguyên chữ đã gõ.
  const nguyenVan = params.get("nguyenvan") === "1";
  const cauSua = useMemo(() => (!nguyenVan && filters.keyword.trim() ? suaChinhTa(filters.keyword) : null), [nguyenVan, filters.keyword, coDiaDanh]);
  // DÒNG GOOGLE viết từ CÁI WEB ĐÃ HIỂU (loại hình, nơi — anh 07/11/2026), không phải câu sửa từng chữ
  const cauHien = useMemo(() => (!nguyenVan && coDiaDanh && filters.keyword.trim() ? cauDaHieu(filters.keyword, purpose) : null), [nguyenVan, filters.keyword, coDiaDanh, purpose]); // eslint-disable-line react-hooks/exhaustive-deps
  const locThat = cauSua ? { ...filters, keyword: cauSua } : filters;
  const linkNguyenVan = (() => { const sp = new URLSearchParams(params.toString()); sp.set("q", filters.keyword); sp.set("nguyenvan", "1"); return `?${sp.toString()}`; })();
  // TRƯỜNG MỤC ĐÍCH Ở DANH SÁCH TỔNG (anh 08/11/2026: "vẫn phải cần mục đích vào ô lọc"): Tất cả · Mua bán · Cho thuê, lọc ngay tại chỗ
  // (nạp /api/danh-sach/ban|thue thay cho tat-ca), giữ thứ tự VIP như khối trang chủ. Ghi ?md=ban|thue vào địa chỉ (thay tại chỗ) để F5 giữ.
  const [mucDichTong, setMucDichTong] = useState<"tat-ca" | "ban" | "thue">("tat-ca");
  useEffect(() => {
    if (nguon !== "tat-ca") return;
    const md = new URLSearchParams(window.location.search).get("md");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (md === "ban" || md === "thue") setMucDichTong(md);
  }, [nguon]);
  const nguonNap = nguon === "tat-ca" ? mucDichTong : nguon;
  const doiMucDichTong = (v: "tat-ca" | "ban" | "thue") => {
    veDauTrang(); // chọn Mua bán / Cho thuê cũng hiện kết quả từ đầu trang như mọi trường lọc (anh 26/11/2026)
    setMucDichTong(v);
    setPage(1);
    const u = new URL(window.location.href);
    if (v === "tat-ca") u.searchParams.delete("md"); else u.searchParams.set("md", v);
    u.searchParams.delete("trang");
    window.history.replaceState(window.history.state, "", u);
  };
  const yeuCau = JSON.stringify({ boLoc: locThat, sapXep: sort, trang: page, moiTrang, chiId, boQuaId, banDo: mapMode, matSo: true });
  const choDiaDanh = filters.keyword.trim() !== "" && !coDiaDanh;
  const dangNap = useRef(false); // không từ khoá thì luôn false → không gọi thêm lần nào
  useEffect(() => {
    if (!nguon || !daDocDiaChi) return;
    // Có từ khoá → chờ địa danh về (sửa chính tả cần nó) rồi mới hỏi MỘT lần — hỏi ngay thì phải hỏi lại khi câu sửa xong (tốn lượt gọi hàm)
    if (choDiaDanh) return;
    let huy = false;
    dangNap.current = true;
    window.dispatchEvent(new Event("cvr-tim-nap")); // vạch xanh chung chạy tới khi danh sách hiện
    const lanDau = !daCoGoiY.current; // lần nạp đầu kèm dữ liệu câu gợi ý trong ô tìm
    fetch(`/api/danh-sach/${nguonNap}/loc`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: lanDau ? JSON.stringify({ ...JSON.parse(yeuCau), goiY: true }) : yeuCau,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (huy) return;
        dangNap.current = false;
        xongTim();
        if (!d) return;
        setMayChu(d);
        if (d.goiY) { setGoiY(d.goiY); daCoGoiY.current = true; }
        if (d.cauSeo) setCauSeo(d.cauSeo);
      })
      .catch(() => { if (!huy) { dangNap.current = false; xongTim(); } });
    return () => { huy = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ gọi lại khi yêu cầu đổi (hoặc địa danh vừa về)
  }, [nguonNap, yeuCau, choDiaDanh, daDocDiaChi]);
  const taiCho = useMemo(
    () => (nguon ? null : locDanhSach(items, itemsHetHan, purpose, locThat, sort, page, moiTrang)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- locThat suy ra từ filters + cauSua
    [nguon, items, itemsHetHan, purpose, filters, cauSua, sort, page, coDiaDanh, moiTrang],
  );
  const kq = nguon ? mayChu : taiCho;
  // Bảng chọn chỉ hiện lựa chọn còn tin, theo mọi trường KHÁC đã chọn (máy chủ đếm sẵn — 01/11/2026)
  const matSo = mayChu?.matSo;
  const demLoai = useMemo(() => (matSo ? (loai: string) => demLoaiTu(matSo.loai, loai) : undefined), [matSo]);
  const khoaKetQua = `${lanTim}-${JSON.stringify(filters)}`;
  const khoaKetQuaDau = useRef(khoaKetQua);
  const pageItems = kq?.trang ?? [];
  // BÔI ĐẬM KIỂU GOOGLE (anh 18/10 + 07/11/2026: "bôi theo từ, cụm từ"): bôi CỤM máy hiểu từ câu khách tìm — loại hình ("căn hộ"),
  // tên nơi ("Quy Nhơn"), đặc điểm, phần nội dung còn lại — không bôi chữ lẻ trong cụm ("hộ" của "căn hộ"). Một bộ cho mọi tin trên trang.
  const cumDam = useMemo(() => cumTuDam(filters.keyword), [filters.keyword, coDiaDanh]); // eslint-disable-line react-hooks/exhaustive-deps -- coDiaDanh: đọc lại khi địa danh về
  const totalPages = kq?.soTrang ?? 1;
  const current = kq?.trangHienTai ?? 1;
  const { moHet, mo: moXemThem } = useXemThemTrang(`${khoaKetQua}|${sort}|${current}`);
  const conAn = !moHet && pageItems.length > HIEN_TRUOC; // còn tin 11–20 đang ẩn
  const anTu = (i: number) => (conAn && i >= HIEN_TRUOC ? " hidden" : "");
  const provinces = kq?.khuVuc ?? [];
  const coTuKhoa = filters.keyword.trim().length > 0;
  // KHÔNG CHÈN DÒNG "Bất động sản tương tự" GIỮA DANH SÁCH (anh 07/11/2026: có kết quả thì không ghi tương tự) — danh sách xếp liền theo độ
  // chính xác; không tin nào đúng thì nhãn ở ĐẦU danh sách (TIER_LABEL) đã nói
  const active = hasActiveFilters(filters);
  // TỪ KHOÁ CHUẨN (chủ dự án 17/10/2026: gõ câu thì phải hiện Huế · Căn hộ · Dưới 2 tỷ, không phải câu thô):
  // ô tìm giữ nguyên câu khách gõ; trường lọc + thẻ bên dưới hiện đúng tiêu chí máy đã hiểu.
  // Thẻ lọc hiểu từ câu: chỉ theo từ khoá ĐÃ TÌM — đang gõ dở thì thanh lọc giữ nguyên
  const hieu = useMemo(() => {
    if (filtersSong.keyword !== tuKhoaDaTim) return null;
    return cauThanhBoLoc(filtersSong, purpose);
  }, [filtersSong, tuKhoaDaTim, purpose, coDiaDanh]); // eslint-disable-line react-hooks/exhaustive-deps -- coDiaDanh: tính lại khi địa danh về
  // Địa chỉ thay cho câu đã hết vai. Bảng chọn trường điện thoại đóng bằng history.back() → trình duyệt trả lại địa chỉ CŨ (?q= câu cũ)
  // → mỗi lần lùi về đúng trang này mà địa chỉ còn câu cũ thì ghi lại địa chỉ mới.
  const boCau = useRef<{ cau: string; url: string } | null>(null);
  const thayCauCu = () => {
    const b = boCau.current;
    if (!b) return;
    const u = new URL(window.location.href);
    if (u.pathname === new URL(b.url).pathname && u.searchParams.get("q") === b.cau) window.history.replaceState(window.history.state, "", b.url);
  };
  useEffect(() => {
    window.addEventListener("popstate", thayCauCu);
    return () => window.removeEventListener("popstate", thayCauCu);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- thayCauCu chỉ đọc ref
  }, []);
  // KHÁCH SỬA TRƯỜNG LỌC = CÂU ĐÃ TÌM HẾT VAI (chủ dự án 02/11/2026: "sửa, Đặt lại trường lọc vẫn ra lại trường của câu search cũ" —
  // gốc: trường được đọc lại từ câu MỖI LẦN vẽ, nên bỏ trường nào câu điền lại trường đó). Đổi trường (không phải gõ chữ): các trường
  // khách đang thấy thành bộ lọc thật, từ khoá chỉ còn phần câu máy chưa đọc thành trường ("view biển"…); ?q= cũ trên địa chỉ thay
  // bằng các trường — tải lại / Quay lại không đưa câu cũ về.
  // ĐỔI TRƯỜNG = TRANG KẾT QUẢ MỚI (chủ dự án 02/11/2026: "đổi khu vực, đổi loại hình thì phải ra kết quả mới" — "sao đổi vẫn ghi lại
  // trường cũ"): trang Mua bán / Cho thuê dựng sẵn theo một bộ trường (vd /cho-thue/can-ho-chung-cu/da-nang: tiêu đề, dòng giá, địa chỉ
  // đều của Đà Nẵng). Đổi trường mà vẫn đứng đó thì danh sách đổi còn tiêu đề, địa chỉ ghi trường cũ → mở đúng trang của bộ trường mới
  // (trang sạch nếu có, không thì trang mục + tham số). theo luật MỘT VÒNG TÌM (FilterBar diKetQua — Quay lại về điểm xuất phát); bảng chọn
  // điện thoại ĐANG MỞ (Đặt lại, tick từng mục…) thì chỉ lọc tại chỗ, khách bấm Áp dụng / đóng bảng mới sang trang mới — không đóng bảng
  // giữa chừng.
  const router = useRouter();
  const urlTheoTruong = (f: Filters): string | null => {
    if (nested || trangChu || (nguon !== "ban" && nguon !== "thue")) return null;
    const goc = purpose === "thue" ? "/cho-thue" : "/mua-ban";
    const sach = duongDanSach(purpose, { ...f, keyword: "" });
    const dich = sach ?? goc;
    const kw = f.keyword.trim();
    const p = sach ? new URLSearchParams(kw ? { q: kw } : {}) : filtersToParams(f);
    if (!sach) p.set("mode", purpose === "thue" ? "Cho thuê" : "Mua bán");
    const url = p.toString() ? `${dich}?${p.toString()}` : dich;
    // CÙNG TRANG nhưng bộ lọc khác → vẫn ghi địa chỉ mới (lỗi 16, 07/11/2026: đổi Khu vực "Huế +2" mà địa chỉ vẫn Nha Trang — tải lại,
    // gửi link, Quay lại là mất bộ lọc). Chỉ bỏ qua khi địa chỉ đã đúng y hệt.
    const dangO = window.location.pathname.replace(/\/trang\/\d+$/, "");
    if (dich === dangO && new URLSearchParams(window.location.search).toString() === new URLSearchParams(url.split("?")[1] ?? "").toString()) return null;
    return url;
  };
  const coBuocBang = () => Object.keys((history.state ?? {}) as Record<string, unknown>).some((k) => k === "cvrLoc" || k.startsWith("cvrBang"));
  const choDi = useRef<Filters | null>(null); // bộ trường chờ bảng chọn đóng để sang trang
  const diTheoTruong = () => {
    const f = choDi.current;
    if (!f || coBuocBang()) return;
    choDi.current = null;
    const url = urlTheoTruong(f);
    if (!url) return;
    batDauTim();
    // cùng luật một vòng tìm với ô tìm (FilterBar diKetQua): đang ở trang kết quả (cvrKq) → thay; đang ở điểm xuất phát → bước mới
    try { sessionStorage.setItem("cvr-kq-den", url.split("?")[0]); } catch { /* bỏ qua */ }
    if ((history.state as Record<string, unknown> | null)?.cvrKq) router.replace(url, { scroll: false });
    else router.push(url, { scroll: false });
  };
  useEffect(() => {
    const onPop = () => window.setTimeout(diTheoTruong, 0);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ đọc ref
  }, []);
  const doiBoLoc = (nf: Filters) => {
    // CHỌN / ĐỔI BẤT KỲ TRƯỜNG LỌC NÀO (hoặc bấm tìm) → kết quả mới hiện TỪ ĐẦU TRANG (anh 26/11/2026). Trước đây chỉ trường làm đổi trang
    // (Khoảng giá…) mới về đầu; Loại BĐS lọc tại chỗ nên khách vẫn đứng giữa trang, tưởng không có gì đổi.
    // Bảng chọn đang mở (khoá cuộn) thì scrollTo không ăn, đóng bảng trang trả về chỗ cũ → veDauTrang đặt chỗ trả về = đầu trang
    veDauTrang();
    const doiTruong = nf.keyword === filtersSong.keyword || !nf.keyword.trim();
    if (doiTruong) {
      // GIỮ NGUYÊN CÂU KHÁCH GÕ trong ô và trên địa chỉ, như Google (07/11/2026: câu đọc hết thành trường — "đất giá rẻ hòa xuân" — thì
      // phần chữ còn lại rỗng, ô tìm bị xoá trắng). Trường đọc từ câu đã nằm trong nf; câu đổi theo trường đã có capNhatCau (lỗi 7)
      const f2 = nf;
      const dich = urlTheoTruong(f2);
      if (dich) {
        choDi.current = f2;
        // CÙNG TRANG (chỉ khác bộ lọc trên địa chỉ): trang không dựng lại → phải ÁP BỘ LỌC TẠI CHỖ rồi ghi địa chỉ (07/11/2026: ghi
        // ?loai=Căn hộ mà nút trường, danh sách vẫn như cũ). Khác trang → sang trang đó như trước.
        const cungTrang = dich.split("?")[0] === window.location.pathname.replace(/\/trang\/\d+$/, "");
        if (!coBuocBang()) { diTheoTruong(); if (!cungTrang) return; }
      } else choDi.current = null;
    }
    if (hieu && nf.keyword === filtersSong.keyword) {
      // GIỮ CÂU trong ô (anh 07/11/2026: đổi Lọc thêm mà ô tìm bị xoá trắng, mất dòng "Đang hiển thị kết quả cho …"). Câu nói khác trường
      // mới thì FilterBar capNhatCau đã viết lại câu theo trường; câu không nhắc trường vừa đổi thì giữ nguyên
      const moi = nf;
      setTuKhoaDaTim(nf.keyword);
      setFilters(moi);
      const u = new URL(window.location.href);
      const coCau = u.searchParams.has("q");
      const giu = ["mode", "sapxep"].map((k) => [k, u.searchParams.get(k)] as const);
      u.search = filtersToParams(moi).toString();
      giu.forEach(([k, v]) => { if (v) u.searchParams.set(k, v); });
      if (coCau) { boCau.current = { cau: filtersSong.keyword, url: u.href }; thayCauCu(); }
      // ĐỊA CHỈ LUÔN THEO TRƯỜNG MỚI (anh 07/11/2026: chọn An Giang + Bắc Ninh bấm Tìm — danh sách đổi mà địa chỉ vẫn Đà Nẵng, tải lại / Quay lại
      // là về Đà Nẵng): trước đây chỉ ghi khi địa chỉ còn ?q=
      else if (u.href !== window.location.href) window.history.replaceState(window.history.state, "", u.href);
      return;
    }
    if (nf.keyword !== filtersSong.keyword) boCau.current = null; // khách gõ câu mới → câu mới làm chủ địa chỉ
    setFilters(nf);
  };

  // Đang nạp dữ liệu (danh sách không có trang 1 dựng sẵn, vd "Xem thêm" trang chủ) → chưa vẽ gì
  if (nguon && !mayChu) return null;

  return (
    // PC: thanh lọc nằm SÁT header, không chừa khoảng trống (file V3 10.08.2026).
    // trangChu: dưới là khối "Tìm kiếm phổ biến" của trang chủ, không phải footer — đáy như mọi khối trang chủ (23/10/2026)
    <div className={nested ? "pt-1 sm:pt-6" : `mx-auto max-w-7xl px-4 pt-0 sm:px-6 sm:pt-4 lg:px-8 ${trangChu ? "pb-0 sm:pb-7" : "pb-footer"}`}>
      {/* ── Phần trên kiểu Homedy (gọn): thanh lọc → tiêu đề + bộ đếm.
           Trang cấp 1 KHÔNG dùng breadcrumb (menu đã chỉ vị trí — chuẩn Apple). ── */}
      {/* Máy tính: thanh tìm gọn trong CỘT TIN bên trái (= lg:col-span-3 của lưới 4 cột, khe 24px), như Batdongsan — chủ dự án 18/10/2026 */}
      {/* ĐIỆN THOẠI: khối tìm + lọc DÍNH ngay dưới thanh "‹ Mua bán" khi cuộn (chủ dự án 02/11/2026: "bộ lọc là trái tim — cố định khi cuộn") */}
      <div className="khoi-loc-dinh lg:w-[calc(75%-6px)] max-sm:sticky max-sm:top-[calc(var(--hdr)+var(--at))] max-sm:[html:has(.thanh-quay-lai)_&]:top-[calc(var(--hdr)+var(--backbar-h)+var(--at))] max-sm:z-20 max-sm:shadow-[0_1px_0_rgba(0,0,0,0.08)] max-sm:has-[[data-man-tim].flex]:z-[90]">
        <FilterBar
          value={hieu ? { ...hieu, keyword: filtersSong.keyword } : filtersSong}
          onChange={doiBoLoc}
          // danh sách tổng: chọn Cho thuê thì các trường khác (Loại BĐS, mốc giá triệu/tháng…) đổi theo cho thuê — một bộ lọc nối liền
          purpose={nguon === "tat-ca" && mucDichTong !== "tat-ca" ? mucDichTong : purpose}
          onMap={() => setMapMode((v) => !v)}
          mapActive={mapMode}
          // Câu gợi ý chạy trong ô tìm bám theo TIN MỚI + TIN HOT của chính trang này
          hintItems={nguon ? goiY : items}
          cauSeo={cauSeo}
          soKetQua={mayChu?.khop}
          // Đủ toàn quốc khi khách chưa chọn gì khác; chỉ thu gọn theo các trường KHÁC khách đã chọn (chủ dự án 01/11/2026)
          // Toàn quốc LUÔN đủ tỉnh thành: chọn nơi chưa có tin thì kết quả ra gợi ý tương tự (chủ dự án 01/11/2026)
          demLoai={coTruongKhacLoai(filters) ? demLoai : undefined}
          mucDichTong={nguon === "tat-ca" ? { gia: mucDichTong, doi: doiMucDichTong } : undefined}
        />
      </div>

      {/* (Bỏ hàng chip bộ lọc đang áp dụng 18/10/2026 — chủ dự án: trùng với các trường lọc phía trên, không có tác dụng SEO
          vì chỉ vẽ ở máy khách. Gỡ lọc bằng chính trường lọc hoặc nút "Xoá lọc".) */}

      {/* TIÊU ĐỀ và HÀNG ĐIỀU KHIỂN nằm CÙNG MỘT HÀNG (tiêu đề trái · chế độ xem +
          sắp xếp phải) — trước đây điều khiển chiếm riêng một hàng, chừa một dải
          trống ngang giữa tiêu đề và danh sách tin. */}
      {/* id="ket-qua": mốc để bấm Tìm / Enter / chọn gợi ý là CUỘN THẲNG xuống đây,
          khách thấy trang chạy ngay cả khi kết quả không đổi. scroll-mt bù header. */}
      {cauHien && <CauSuaGoogle cauSua={cauHien} goc={filters.keyword} linkNguyenVan={linkNguyenVan} />}
      <div id="ket-qua" className="mt-4 flex scroll-mt-20 flex-wrap items-end justify-between gap-x-4 gap-y-2 sm:scroll-mt-24">
        <div className="min-w-0">
          {trangChu || nested
            // danh sách tổng: tiêu đề theo trường Mua bán · Cho thuê đang chọn (anh 08/11/2026)
            ? <h2 className="text-xl font-semibold tracking-tight text-cvr-ink sm:text-2xl">{nguon === "tat-ca" && mucDichTong === "ban" ? "Nhà đất bán" : nguon === "tat-ca" && mucDichTong === "thue" ? "Nhà đất cho thuê" : heading}</h2>
            // h2 ẩn: thẻ tin là h3 — đủ bậc H1 → H2 → H3 cho Google đọc cấu trúc trang (17/12/2026)
            // Một cỡ chuẩn cho tiêu đề danh sách (23/10/2026): điện thoại 20px vừa một dòng ("Mua bán nhà đất tháng 10/2026"), máy tính 24px — như tiêu đề khối trang chủ
            : <><h1 className="text-xl font-semibold tracking-tight text-cvr-ink sm:text-2xl">{heading}</h1><h2 className="sr-only">Danh sách {heading}</h2></>}
          {/* KHÔNG in số lượng tin ra đây — web đang ít tin, nói ra là tự phơi
              điểm yếu với khách (chủ dự án chốt 11/9/2026). Câu này chỉ còn nói
              phạm vi hoạt động. Ẩn trên mobile cho gọn như trước. */}
          {/* khách tìm "giá rẻ" → khoảng giá của riêng phân khúc rẻ (kq.khoangRe), không phải cả trang */}
          {cauTim && !trangChu ? <p className="mt-1 text-sm text-cvr-body">{cauTim}</p> : null}
          {trangChu ? null : kq?.khoangRe || soLieu ? (
            <p className="mt-1 text-sm text-cvr-muted">{kq?.khoangRe || soLieu}</p>
          ) : active ? (
            <p className="mt-1 hidden text-sm text-cvr-muted sm:block">Bất động sản phù hợp.</p>
          ) : null /* bỏ dòng "Tin mua bán, cho thuê nhà đất mới nhất." (23/10/2026: sai — trang Mua bán chỉ có tin bán, không xếp theo mới nhất) */}
        </div>
        <div className="flex flex-1 flex-wrap items-center justify-end gap-3">
              {/* XEM BẢN ĐỒ — chỉ ĐIỆN THOẠI. Máy tính: nút nằm sát ô tìm trong thanh lọc như Batdongsan
                  (FilterBar, 18/10/2026) — mỗi màn hình một lối vào bản đồ. */}
              <button
                type="button"
                onClick={() => setMapMode((v) => !v)}
                aria-pressed={mapMode}
                // NỀN XANH cho dễ thấy — thống nhất với nút bản đồ ở tab Dự án.
                // Đang mở bản đồ thì đậm hơn một nấc để biết mình đang ở chế độ nào.
                className={`mr-auto inline-flex min-h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[13px] font-semibold text-white transition sm:hidden ${
                  mapMode ? "bg-cvr-blue-ink" : "bg-cvr-blue hover:bg-cvr-blue-ink"
                }`}
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.9} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 4.5l6 2.4 5-2.4v14.4l-5 2.4-6-2.4-5 2.4V4.9l5-2.4v16.8" />
                </svg>
                {mapMode ? "Xem danh sách" : "Xem bản đồ"}
              </button>
              {/* Đang lọc → cho lưu bộ lọc để nhận tin mới khớp (Tìm kiếm đã lưu). */}
              {active && <LuuTimKiem key={filtersToParams(filters).toString()} purpose={purpose} filters={filters} />}
              {active && (
                <button
                  type="button"
                  onClick={() => setFilters(emptyFilters())}
                  // điện thoại: nút này nằm ở cuối hàng trường lọc (FilterBar) — ở đây chỉ máy tính
                  className="hidden items-center gap-1.5 rounded-lg border border-cvr-line px-3 py-1.5 text-xs font-medium sm:inline-flex text-cvr-body transition hover:border-cvr-ink hover:text-cvr-ink"
                >
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                  Xoá lọc
                </button>
              )}
              <select
                aria-label="Sắp xếp"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                className="hidden h-9 rounded-lg border border-cvr-line bg-white px-3 text-xs text-cvr-ink outline-none transition focus:border-cvr-ink sm:block"
              >
                {relevance && <option value="lien-quan">Liên quan nhất</option>}
                <option value="moi">Mới nhất</option>
                <option value="gia-tang">Giá thấp → cao</option>
                <option value="gia-giam">Giá cao → thấp</option>
                <option value="dt-giam">Diện tích lớn nhất</option>
                {purpose === "ban" && <option value="gia-m2">Giá/m² thấp nhất</option>}
              </select>
        </div>
      </div>

      {/* ═══ CHẾ ĐỘ BẢN ĐỒ ═══ marker là viên GIÁ, bấm ra thẻ mini dẫn tới tin.
          Bấm "Xem danh sách" để quay lại. */}
      {mapMode && (
        <div className="mt-4 overflow-hidden rounded-xl border border-cvr-line">
          <div className="h-[62vh] min-h-[380px] w-full">
            {/* Bản đồ hiện CẢ tin hết hạn (chủ dự án 10/10/2026) — tin vẫn hiển thị trên web */}
            {nguon
              ? <MapView diem={mayChu?.diem ?? []} />
              : <MapView items={(taiCho?.ketQua ?? []).filter((l) => !l.banSao)} />}
          </div>
          <p className="border-t border-cvr-line bg-cvr-surface px-3 py-2 text-xs text-cvr-muted">
            Bấm vào viên giá để xem nhanh tin.
          </p>
        </div>
      )}

      {/* Máy tính: cột tin 3/4 · cột lọc 1/4 (chủ dự án 18/10/2026: cho phần nội dung bên trái to ra) */}
      <div className={`mt-4 grid grid-cols-1 gap-6 sm:mt-3 lg:grid-cols-4 ${mapMode ? "hidden" : ""}`}>

        {/* CỘT TRÁI: danh sách tin */}
        {/* Hiệu ứng hiện kết quả chỉ chạy khi khách tìm / đổi lọc — KHÔNG chạy lúc mở trang: đo 21/10/2026 trên điện thoại chậm,
            hiệu ứng mờ dần lúc mở trang làm ảnh tin đầu hiện trễ ~2,5 giây dù ảnh đã tải xong. */}
        <div key={khoaKetQua} className={`${khoaKetQua !== khoaKetQuaDau.current ? "anim-ket-qua " : ""}lg:col-span-3`}>
          {pageItems.length > 0 ? (
            <>
              {/* không ghi nhãn "tương tự" — xếp theo độ chính xác (anh 07/11/2026); chỉ còn câu báo khi không có tin */}
              {(active || coTuKhoa) && kq?.thongBao && <p className="mb-3 text-sm font-medium text-cvr-body">{kq.thongBao}</p>}
              {/* MOBILE (< 640px): LUÔN thẻ dọc — ảnh trên, nội dung dưới (thuần CSS,
                  không phụ thuộc JS → chắc chắn đúng trên mọi máy) */}
              {/* Tràn sát 2 mép màn hình, khe xám giữa các thẻ — hạn chế viền trắng (chủ dự án 09/10/2026);
                  24/10/2026: khe 10px xám vừa (#e5e5ea — đậm hơn làm chìm dải màu 1px trên thẻ VIP) cho rõ từng tin, thẻ vẫn vuông (cùng chuẩn trang chủ) */}
              <div className="reveal is-visible cards-stagger -mx-4 grid grid-cols-1 gap-2.5 bg-[#e5e5ea] sm:hidden">
                {pageItems.flatMap((item, i) => [(
                  // Thẻ theo cấp (chuẩn 09/10/2026, docs/THE-TIN-THEO-CAP.md); tin hết hạn CÙNG thẻ, nhãn "Tin hết hạn" (anh 26/11/2026)
                  <div key={khoaThe(item)} className={anTu(i).trim() || undefined}><TheTinMobile item={item} terms={cumDam} uuTien={i === 0} /></div>
                )])}
              </div>
              {/* DESKTOP (≥ 640px): MỖI TIN MỘT HÀNG, nội dung đúng thẻ điện thoại theo cấp, khung ảnh theo cấp (TheTinMobile pc, chủ dự án
                  18/10/2026) — trang nào cũng đủ hàng, không ô trống. Tin hết hạn giữ hàng cũ có nhãn "Tin hết hạn". */}
              {/* 24/10/2026 (chủ dự án): mỗi tin là khối bo góc 12px, không viền, NỀN TRẮNG như trang chủ máy tính (bóng nhẹ để tách khỏi nền trang),
                  cách nhau 20px — cùng kiểu các khối lọc bên phải */}
              <div className="reveal is-visible cards-stagger hidden sm:flex sm:flex-col sm:gap-5">
                {pageItems.flatMap((item, i) => [(
                  <div key={khoaThe(item)} className={`overflow-hidden rounded-xl bg-white shadow-lux${anTu(i)}`}><TheTinMobile item={item} terms={cumDam} pc uuTien={i === 0} /></div>
                )])}
              </div>

              {/* 10 tin đầu → "Xem thêm" ra đủ 20 tin của trang → rồi mới tới phân trang (anh 03/12/2026). Phân trang vẫn nằm
                  trong HTML (ẩn) để Google theo link sang trang 2, 3… */}
              {conAn && (
                <div className="mt-8 flex justify-center">
                  <button type="button" onClick={moXemThem} className="btn-xemthem">
                    Xem thêm
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
                  </button>
                </div>
              )}
              <div className={conAn ? "hidden" : undefined}>
                <PhanTrang
                  hienTai={current}
                  tong={totalPages}
                  doiTrang={goPage}
                  taoLink={linkTrang}
                  className="mt-10"
                />
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-none border border-dashed border-cvr-line py-20 text-center">
              <p className="text-cvr-body">{kq?.thongBao ?? "Không tìm thấy bất động sản phù hợp."}</p>
              <button type="button" onClick={() => setFilters(emptyFilters())} className="mt-5 rounded-lg bg-cvr-ink px-5 py-2 text-sm font-semibold text-white transition hover:bg-cvr-body">Xoá bộ lọc</button>
            </div>
          )}
        </div>

        {/* CỘT PHẢI: sidebar lọc nhanh */}
        <aside className="lg:col-span-1">
          {/* Cột phải DÍNH CỐ ĐỊNH khi cuộn, cao hơn màn hình thì cuộn trong khung */}
          <div className="no-scrollbar sticky top-20 flex max-h-[calc(100vh-6rem)] flex-col gap-5 overflow-y-auto">
            {/* Lọc theo khoảng giá — mua bán = tỷ · cho thuê = triệu/tháng. Khối cột phải (giá, diện tích, khu vực) đi CÙNG ĐƯỜNG với thanh lọc
                (doiBoLoc — anh 10/12/2026: "bấm chọn trường phải hiện lên đầu trang, kể cả nhóm giá, diện tích bố trí khác với bộ lọc"): kết quả
                hiện từ đầu trang, địa chỉ theo trường, trùng trang pSEO thì sang trang đó như chọn ở thanh lọc */}
            <SidebarFilter title={purpose === "thue" ? "Lọc theo giá thuê (tháng)" : "Lọc theo khoảng giá"}>
              {priceRangesFor(purpose).map((r) => {
                const on = filters.priceMin === r.min && filters.priceMax === r.max;
                return (
                  <SidebarLink
                    key={r.label}
                    active={on}
                    onClick={() => doiBoLoc(on
                      ? { ...filters, priceMin: null, priceMax: null }
                      : { ...filters, priceMin: r.min, priceMax: r.max })}
                  >
                    {r.label}
                  </SidebarLink>
                );
              })}
            </SidebarFilter>

            {/* Lọc theo diện tích */}
            <SidebarFilter title="Lọc theo diện tích">
              {areaRangesFor(purpose, filters.types).map((r) => {
                const on = filters.areaMin === r.min && filters.areaMax === r.max;
                return (
                  <SidebarLink
                    key={r.label}
                    active={on}
                    onClick={() => doiBoLoc(on
                      ? { ...filters, areaMin: null, areaMax: null }
                      : { ...filters, areaMin: r.min, areaMax: r.max })}
                  >
                    {r.label}
                  </SidebarLink>
                );
              })}
            </SidebarFilter>

            {/* Bất động sản theo khu vực — ĐIỆN THOẠI ẨN (chủ dự án 21/10/2026: trùng khối liên kết khu vực ngay bên dưới) */}
            <SidebarFilter title={`${trangChu ? (purpose === "thue" ? "Bất động sản cho thuê" : "Bất động sản mua bán") : boDuoiThang(heading)} theo khu vực`} className="hidden lg:block">
              {provinces.map(([prov, count]) => {
                const on = filters.locations.some((l) => l.province === prov && !l.district && !l.ward);
                return (
                  <SidebarLink
                    key={prov}
                    active={on}
                    count={count}
                    onClick={() => doiBoLoc(on
                      ? { ...filters, locations: filters.locations.filter((l) => !(l.province === prov && !l.district && !l.ward)) }
                      : { ...filters, locations: [...filters.locations, { province: prov }] })}
                  >
                    {prov}
                  </SidebarLink>
                );
              })}
            </SidebarFilter>

            {/* (Bỏ khối "Bài viết được quan tâm" 18/10/2026 — chủ dự án: bài lạc đề với trang tìm, trên điện thoại bị cắt cụt) */}
          </div>
        </aside>

      </div>
    </div>
  );
}

// ── Sidebar lọc nhanh (giống .product-right của Homedy) ──────────────────────
// Điện thoại (chủ dự án 21/10/2026): mỗi khối là MỘT HÀNG nút vuốt ngang — trước là lưới 2 cột dài gần 3 màn hình.
// Máy tính giữ nguyên lưới 2 cột.
function SidebarFilter({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    // Máy tính (chủ dự án 24/10/2026): khối bo góc 12px, không viền, nền trắng + bóng nhẹ như thẻ tin; điện thoại giữ nguyên.
    <div className={`rounded-none border border-cvr-line bg-white p-3 shadow-lux lg:rounded-xl lg:border-0 lg:p-4 ${className}`}>
      <p className="mb-2 text-sm font-semibold text-cvr-ink lg:mb-2.5">{title}</p>
      <ul className="no-scrollbar -mx-3 flex gap-1.5 overflow-x-auto px-3 lg:mx-0 lg:grid lg:grid-cols-2 lg:overflow-visible lg:px-0">{children}</ul>
    </div>
  );
}

function SidebarLink({ active, onClick, count, children }: { active: boolean; onClick: () => void; count?: number; children: React.ReactNode }) {
  return (
    <li className="shrink-0 lg:shrink">
      <button
        type="button"
        onClick={onClick}
        className={`flex w-full items-center justify-center gap-1 whitespace-nowrap rounded-md border px-3 py-1.5 text-center text-[12px] transition lg:whitespace-normal lg:rounded-xl lg:px-2 ${
          active
            ? "border-cvr-ink bg-cvr-ink font-semibold text-white"
            : "border-cvr-line bg-cvr-surface text-cvr-body hover:border-cvr-ink hover:text-cvr-ink"
        }`}
      >
        {/* PC: không cắt chữ (anh 26/11/2026: "Dưới 500 tr…" bị che) — ô hẹp thì xuống dòng */}
        <span className="truncate lg:overflow-visible lg:whitespace-normal">{children}</span>
        {count != null && (
          <span className={active ? "text-white/70" : "text-cvr-faint"}>({count})</span>
        )}
      </button>
    </li>
  );
}
