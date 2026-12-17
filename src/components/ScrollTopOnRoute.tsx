"use client";

import { viTriCanLuu } from "@/lib/khoaCuon";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

// ════════════════════════════════════════════════════════════════════════════
// VỊ TRÍ CUỘN — cơ chế chuẩn của một website
//
//   Mở trang mới (bấm tab, bấm mục menu, bấm thẻ tin, bấm Tìm)
//        → về ĐẦU TRANG THẬT (y = 0), tức chỗ THẤY LOGO. Header là loại dính
//          (sticky) nên ở y = 0 luôn hiện đầy đủ logo + menu.
//   Địa chỉ có neo (#ket-qua, #goi-vip…)
//        → KHÔNG ép về đầu, để trang cuộn tới đúng neo đó (đây là chủ ý:
//          bấm Tìm ở trang chủ phải nhảy thẳng tới khối kết quả).
//   Tải lại trang (F5, kéo xuống làm mới)
//        → về ĐÚNG chỗ đang đọc.
//   Quay lại / Tiến tới (cả tải lại trang lẫn điều hướng trong web)
//        → về ĐÚNG chỗ đã đọc ở trang đó.
//
// Vì sao phải tự làm: ta buộc phải đặt scrollRestoration = "manual" (không thì
// mở trang mới sẽ rơi vào giữa trang). Nhưng giá trị này lưu theo mục lịch sử
// nên F5 và Quay lại cũng dính "manual" → trình duyệt thôi khôi phục. Do đó ta
// tự ghi nhớ và tự cuộn lại.
// ════════════════════════════════════════════════════════════════════════════
const KEY = "cvr_vi_tri_cuon";
const TOI_DA = 30; // nhớ 30 trang gần nhất, tránh phình bộ nhớ phiên

type BanDo = Record<string, number>;

// Địa chỉ hiện tại KÈM tham số lọc — /mua-ban?tinh=Huế khác /mua-ban
const diaChi = () => window.location.pathname + window.location.search;

// Trang đang bị khoá cuộn (đang mở bộ xem ảnh / menu toàn màn hình): lúc đó
// body ở position:fixed và scrollY = 0 → KHÔNG được ghi đè vị trí thật đã lưu.
const dangKhoaCuon = () => document.body.style.position === "fixed";

function docBanDo(): BanDo {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) || "{}");
    return v && typeof v === "object" ? (v as BanDo) : {};
  } catch {
    return {};
  }
}

function ghiViTri(url: string, y: number) {
  try {
    const bd = docBanDo();
    bd[url] = y;
    const keys = Object.keys(bd);
    // Quá số trang cho phép → bỏ bớt mục cũ nhất (đứng đầu object)
    if (keys.length > TOI_DA) for (const k of keys.slice(0, keys.length - TOI_DA)) delete bd[k];
    sessionStorage.setItem(KEY, JSON.stringify(bd));
  } catch {
    /* chế độ riêng tư chặn sessionStorage → bỏ qua, không làm hỏng trang */
  }
}

export default function ScrollTopOnRoute() {
  const pathname = usePathname();
  const lanDau = useRef(true);
  const quayLai = useRef(false); // vừa bấm Quay lại / Tiến tới
  // Bản chụp chỗ đã lưu NGAY lúc bấm Quay lại — trước khi trang cũ/mới phát sự kiện cuộn ghi đè (đo 08/11/2026: ‹ từ trang 2 về trang chủ
  // rơi y = 1.296 vì lúc đổi trang có nhịp cuộn ghi vào địa chỉ mới)
  const banChup = useRef<BanDo | null>(null);

  useEffect(() => {
    const onPop = () => { quayLai.current = true; banChup.current = docBanDo(); };
    // Người dùng CHẠM/BẤM/GÕ PHÍM = chủ động mở trang mới → huỷ cờ quay lại.
    // Bảo đảm bấm tab hay mục menu LUÔN về đầu trang (chỗ thấy logo), không bao
    // giờ bị cờ còn sót lại làm nhảy vào giữa trang.
    const huyCo = () => { quayLai.current = false; };
    window.addEventListener("popstate", onPop);
    window.addEventListener("pointerdown", huyCo, true);
    window.addEventListener("keydown", huyCo, true);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("pointerdown", huyCo, true);
      window.removeEventListener("keydown", huyCo, true);
    };
  }, []);

  useEffect(() => {
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";

    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    // "reload" = F5 · "back_forward" = mở lại từ lịch sử (tải cả trang)
    const taiLaiTrang = nav?.type === "reload" || nav?.type === "back_forward";
    const dauTien = lanDau.current;
    lanDau.current = false;

    // TRANG ĐĂNG TIN KHÔNG khôi phục chỗ cũ (chủ dự án 22/10/2026: "web lưu lại vị trí khách đang thao tác" → mở lại
    // là giật, nhảy lung tung vì form còn đang nạp bản nháp, trang dài ra từng nhịp). Luôn mở ở đầu trang, mục 1.
    const laTrangNhap = pathname.startsWith("/dang-tin");
    const nenKhoiPhuc = !laTrangNhap && ((dauTien && taiLaiTrang) || quayLai.current);
    quayLai.current = false;
    // Mở trang MỚI → chỗ đã lưu của lần xem trước (cùng địa chỉ) không còn đúng: ghi lại đầu trang ngay. Không ghi thì khách mở trang chủ,
    // chưa cuộn, sang Mua bán rồi ‹ → rơi về chỗ cũ của lần trước (đo 08/11/2026: về trang chủ ở y = 7.251 thay vì đầu trang).
    if (!nenKhoiPhuc) ghiViTri(diaChi(), 0);

    // Địa chỉ có NEO (#ket-qua, #goi-day-tin…) → đích là ĐẦU MỤC ĐÓ, không phải đầu trang. Trước đây chỉ "để trình duyệt tự cuộn"
    // — nhưng mở từ TRANG KHÁC trong web (menu Báo giá → Gói đẩy tin, trang Quy định → Gói tin đăng) thì Next giữ nguyên chỗ
    // cuộn của trang cũ → rơi vào chỗ bất kỳ (chủ dự án 22/10/2026 tối: "bấm vào đường liên kết ra trang có nó"). Nay tự cuộn
    // tới mục, bám theo khung hình như dưới cho tới khi trang đứng yên.
    let neo = "";
    if (!nenKhoiPhuc && window.location.hash) {
      try { neo = decodeURIComponent(window.location.hash.slice(1)); } catch { neo = ""; }
    }

    {
      // Khôi phục thì về đúng chỗ đã đọc; mở trang mới thì về ĐẦU TRANG.
      const daLuu = (banChup.current ?? docBanDo())[diaChi()];
      banChup.current = null;
      const y = nenKhoiPhuc ? (daLuu ?? 0) : 0;
      // Tải cả trang (F5 / mở lại từ lịch sử) mà chưa có chỗ đã lưu → trình duyệt đã ở đầu trang, để nguyên. QUAY LẠI TRONG WEB thì
      // KHÔNG được để nguyên dù chỗ đã đứng là đầu trang (y = 0): Next giữ chỗ cuộn của trang vừa rời → trang chủ nhảy xuống 2.500px
      // của trang Mua bán (đo 08/11/2026: Home → Mua bán → cuộn → ‹ về trang chủ lệch hẳn khỏi 3 menu).
      if (nenKhoiPhuc && dauTien && !(y > 0)) return;

      // BÁM THEO KHUNG HÌNH — kể cả khi về đầu trang. Bấm một thẻ tin từ giữa danh
      // sách dài: trình duyệt giữ nguyên vị trí cũ cho tới khi trang mới dựng
      // xong, rồi ảnh vào muộn lại đẩy trang cao lên. Cuộn đúng một nhịp là
      // trang dừng lưng chừng giữa bài, không lên tới đầu (chủ dự án báo
      // 11/9/2026). Lặp vài nhịp tới khi trang ổn định là hết.
      let con = true;
      // NHẢY TỨC THÌ, KHÔNG TRƯỢT MƯỢT.
      // globals.css đặt `html { scroll-behavior: smooth }` cho cả trang (để bấm neo
      // thì trượt êm). Nhưng ở đây trượt êm là hỏng: cuộn từ giữa danh sách về đầu
      // mất cả giây, mà mỗi khung hình lại gọi cuộn một lần nên animation khởi động
      // lại liên tục — đo thật 17/09/2026: mở một tin từ giữa danh sách thì trang
      // kẹt ở y = 53 hơn hai giây rồi mới bò về đầu. Ép `behavior: instant` cho
      // riêng thao tác này; neo trong trang vẫn trượt êm như cũ.
      // Đích cuộn: đầu mục #neo (trừ phần thanh dính trên đầu — scroll-padding-top của trang + scroll-margin của mục), hoặc y.
      // Mục chưa dựng xong → null, chờ nhịp sau.
      const dich = (): number | null => {
        if (!neo) return y;
        const el = document.getElementById(neo);
        if (!el) return null;
        const chua = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
        return Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - chua));
      };
      const ve = () => { const d = con ? dich() : null; if (d != null) window.scrollTo({ top: d, left: 0, behavior: "instant" }); };
      // Người dùng tự cuộn/chạm trong lúc đang khôi phục → DỪNG NGAY, không
      // được giật họ về chỗ cũ (đây là lỗi kinh điển của cách làm nhiều nhịp).
      const dung = () => { con = false; };
      const optsThuDong = { passive: true } as const;
      window.addEventListener("wheel", dung, optsThuDong);
      window.addEventListener("touchstart", dung, optsThuDong);
      window.addEventListener("keydown", dung);

      // GIỮ ĐẦU TRANG CHO TỚI KHI TRANG ĐỨNG YÊN — không chỉ vài nhịp rời rạc.
      // Đo thật 17/09/2026 trên coastalland.vn: bấm một thẻ tin từ giữa danh sách
      // thì trang tin dừng ở y = 53, không phải đầu trang. Lý do: sau khi mình cuộn
      // về 0, Next dựng xong nội dung rồi tự cuộn tới đầu vùng nội dung — việc đó
      // xảy ra MUỘN HƠN nhịp cuối cùng (400 ms) nên không còn ai kéo lại.
      // Nay bám theo từng khung hình trong ~1,2 giây: lệch quá 2px là kéo về ngay.
      // Khách tự cuộn/chạm/gõ phím thì dừng lập tức (dung() ở trên).
      // MỞ TRANG MỚI: 1,2 giây là đủ (chỉ cần giữ y = 0).
      // KHÔI PHỤC (F5 / Quay lại): cần lâu hơn — trang phải dựng đủ CHIỀU CAO thì
      // mới cuộn xuống sâu được. Đo 17/09/2026: F5 ở y = 2000 mà chỉ về được 1302
      // vì lúc khôi phục ảnh chưa vào, trang còn ngắn.
      const HAN = nenKhoiPhuc ? 4000 : 1200;
      const batDau = performance.now();
      let idFrame = 0;
      const url0 = diaChi();
      const bam = () => {
        // Địa chỉ đã đổi trong lúc đang bám (vd ‹ đóng danh sách ?muc= của trang chủ — cùng pathname nên effect này không chạy lại) → thôi
        // bám, kẻo kéo trang về chỗ của địa chỉ cũ (đo 08/11/2026: ‹ từ Tin tức về trang chủ rơi y = 600 thay vì chỗ bấm Xem thêm)
        if (!con || diaChi() !== url0) return;
        const d = dich();
        if (d != null && Math.abs(window.scrollY - d) > 2) window.scrollTo({ top: d, left: 0, behavior: "instant" });
        if (performance.now() - batDau < HAN) idFrame = requestAnimationFrame(bam);
      };

      ve();
      idFrame = requestAnimationFrame(bam);
      window.addEventListener("load", ve, { once: true });

      return () => {
        con = false;
        cancelAnimationFrame(idFrame);
        window.removeEventListener("load", ve);
        window.removeEventListener("wheel", dung);
        window.removeEventListener("touchstart", dung);
        window.removeEventListener("keydown", dung);
      };
    }
  }, [pathname]);

  // Ghi nhớ vị trí đang đọc theo nhịp cuộn (gộp bằng rAF cho nhẹ). Ghi liên tục
  // chứ không chỉ lúc rời trang, vì trên điện thoại sự kiện rời trang hay không kịp chạy.
  useEffect(() => {
    let cho = false;
    const luu = () => {
      if (cho || dangKhoaCuon()) return;
      cho = true;
      const url = diaChi(); // địa chỉ LÚC cuộn — rAF chạy sau, có thể đã sang trang khác (‹ về trang chủ ghi nhầm chỗ cuộn của trang vừa rời, đo 08/11/2026)
      requestAnimationFrame(() => {
        cho = false;
        if (!dangKhoaCuon() && diaChi() === url) ghiViTri(url, viTriCanLuu(url, window.scrollY));
      });
    };
    window.addEventListener("scroll", luu, { passive: true });
    window.addEventListener("pagehide", luu);
    return () => {
      window.removeEventListener("scroll", luu);
      window.removeEventListener("pagehide", luu);
    };
  }, [pathname]);

  return null;
}
