import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ListingBrowser from "@/components/ListingBrowser";
import ListingShowcase from "@/components/ListingShowcase";
import { ketQuaTrangDau } from "@/lib/ketQuaDau";
import { BreadcrumbJsonLd } from "@/components/Breadcrumb";
import LienKetPseo from "@/components/LienKetPseo";
import TuKhoaPhoBien from "@/components/TuKhoaPhoBien";
import HoiDapPseo, { hoiDapPseo, giaTheoNhom, GiaTheoNhomPseo } from "@/components/HoiDapPseo";
import { ListingListJsonLd } from "@/components/ListJsonLd";
import { goiNheTin, goiNheBaiViet } from "@/lib/goiNhe";
import { tierRank } from "@/lib/packages";
import type { Listing } from "@/lib/data";
import { getListings, getListingsHetHan, getTinXetTrang } from "@/lib/listingsDb";
import { getArticles } from "@/lib/contentDb";
import { TRANG_DONG_BANG, TRANG_GIU_THEM, TRANG_TOP, danhDauGiaRe, tinTuongTuTrang, boLocCua, nhomTrangCua, giuSoCu, duongDan, duongDanPhanCap, khop, lienKetCho, moTa, soLieuTrang, tatCaTrang, tieuDe, titleGoogle, cauTuKhoa, tuKhoaTrang, loiNhom, type DieuKien } from "@/lib/pseo";
import { tieuDeGoogle } from "@/lib/thang";
import { titleTep, tuKhoaCuaTrang } from "@/lib/tuKhoaLoiStore";
import { trangGiaNhaDat } from "@/lib/giaNhaDat";
import { giaMoiM2 } from "@/lib/chiSoGia";
import { noiCuaDuAn } from "@/lib/trangCha";

// ============================================================================
// TEMPLATE 1 — DYNAMIC LISTING (pSEO). Dùng chung cho mọi trục: loại × tỉnh, phường,
// mức giá, pháp lý, phòng ngủ, kiệt/hẻm, đường, hướng.
// Khối: breadcrumb → H1 có tháng → thanh lọc + danh sách tin thật + bản đồ (ListingBrowser
// đang chạy, chỉ nhận đúng tin khớp điều kiện) → liên kết nội bộ.
// ============================================================================

const QUA_BO_LOC = true;

export async function metadataPseo(dk: DieuKien): Promise<Metadata> {
  const [tin, tinXet] = await Promise.all([getListings().catch(() => []), getTinXetTrang()]);
  const trang = tatCaTrang(tinXet).get(duongDan(dk)); // cổng đếm cả tin hết hạn (29/10/2026)
  // Một câu một đặc điểm (anh 21/11/2026): trang giá rẻ không thêm "tháng" — "Nhà đất Đà Nẵng giá rẻ"
  const path = duongDan(dk);
  // TITLE THEO CÔNG THỨC (anh 26/11/2026, tệp "Phân tích từ khóa và cấu trúc pSEO" + KE-HOACH-TU-KHOA sheet plan final):
  // {Mua Bán | Cho Thuê} {Loại hình} {Khu vực} {Giá Rẻ} T{MM}/{YYYY} — giữ phần đầu; thêm "Giá Rẻ" khi phần đầu < 45 ký tự và trang không
  // có bộ lọc riêng; thêm tháng khi cả câu ≤ 52 ký tự. H1 giữ nguyên. Trang đang top / giữ bản cũ (giuSoCu): title như cũ.
  const title = titleGoogle(dk); // một chỗ dùng chung với Admin → Xin index (pseo.ts)
  const description = cauTuKhoa(path) ?? moTa(dk, tin.filter((l) => khop(l, dk)));
  return {
    // Title của tệp từ khoá giữ NGUYÊN VĂN (anh 04/12/2026), không cắt như title công thức; quá dài chỉ bỏ đuôi thương hiệu
    title: titleTep(path) ? (`${title} | COASTAL LAND`.length <= 65 ? title : { absolute: title }) : tieuDeGoogle(title),
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, type: "website" },
    // TRANG ANH CÓ TRONG BẢNG ADMIN (đã Duyệt) → luôn mở cho Google: anh tạo trang + quyết index (anh 11/12/2026), máy không noindex trang anh tạo
    ...(trang?.index || tuKhoaCuaTrang(path) ? {} : { robots: { index: false, follow: true } }),
  };
}

export default async function TrangPseo({ dk }: { dk: DieuKien }) {
  const [listings, articles, hetHan] = await Promise.all([getListings(), getArticles(), getListingsHetHan()]);
  if (dk.giaRe) danhDauGiaRe([...listings, ...hetHan]); // mốc trung bình trên cả bộ tin — cùng mốc với sitemap (pseo.ts)
  const path = duongDan(dk);
  // H1 = Title Google của tệp từ khoá (anh 04/12/2026: "Title Google và title trên web là 1"); không có → như cũ
  // trang chưa có Title riêng: H1 = đúng Title Google công thức (anh 05/12/2026: "đồng nhất Title Google"); trang top / giữ cũ: như cũ
  const heading = titleGoogle(dk);
  // MỌI TRANG pSEO MỘT CẤU TRÚC (anh 26/11/2026: "cả ngàn trang pSEO, không riêng giá rẻ"; "không trang nào mỏng"; giá rẻ là một trong
  // nhiều đặc điểm). Danh sách theo mức chính xác: ① đúng 100% câu của trang → ② cùng loại hình + nơi (bỏ đặc điểm / giá / phòng ngủ /
  // pháp lý / hướng) → ③ cùng loại hình cả tỉnh → ④ cùng mục đích cả tỉnh. Mỗi mức VIP → Basic → mới nhất (giá rẻ: rẻ → cao);
  // tin còn hạn hết các mức rồi mới đến tin hết hạn (cùng thứ tự mức). Trang đang top / giữ bản cũ (giuSoCu): như cũ.
  const items = listings.filter((l) => khop(l, dk)); // đúng 100% — ItemList cho Google + số liệu trang
  const giaSapXep = (l: Listing) => (dk.muc === "ban" ? giaMoiM2(l) : l.priceVnd) ?? Infinity;
  const ngay = (l: Listing) => Date.parse(l.bumpedAt ?? l.postedAt ?? "") || 0;
  const phu = (a: Listing, b: Listing) => (dk.giaRe ? giaSapXep(a) - giaSapXep(b) : ngay(b) - ngay(a));
  const MUC: DieuKien[] = [
    dk,
    { muc: dk.muc, tinh: dk.tinh, cat: dk.cat, phuong: dk.phuong, thanhPho: dk.thanhPho },
    { muc: dk.muc, tinh: dk.tinh, cat: dk.cat },
    // ④ cả tỉnh mọi loại hình CHỈ cho trang Nhà đất (không loại hình). Trang có loại hình (Đất, Căn hộ, Nhà…) dừng ở ③ — không chen
    // căn hộ / nhà vào trang đất (anh 04/12/2026: "chính xác → tương đối → theo loại hình, không thể đất mà chen căn hộ hay nhà vào")
    ...(dk.cat ? [] : [{ muc: dk.muc, tinh: dk.tinh }]),
  ];
  const mucCua = (l: Listing) => { const i = MUC.findIndex((m) => khop(l, m)); return i < 0 ? 9 : i; };
  const theoMuc = (ds: Listing[], vip: boolean) => ds.map((l) => ({ l, m: mucCua(l) })).filter((x) => x.m < 9)
    .sort((a, b) => a.m - b.m || (vip ? tierRank(a.l.badge) - tierRank(b.l.badge) : 0) || phu(a.l, b.l)).map((x) => x.l);
  const motCauTruc = !giuSoCu(path);
  const danhSach = motCauTruc ? theoMuc(listings, true) : items;
  const danhSachHetHan = motCauTruc ? theoMuc(hetHan, false) : [];
  // MỌI trục hiện kết quả qua CÙNG bộ lọc của web (pseo.ts boLocCua, anh 26/11/2026): 100% → chính xác → tương đối → liên quan,
  // mỗi mức VIP → còn hạn → hết hạn → ngày đăng. Đặc điểm / kiệt / đường đi qua ô từ khoá.
  // trang top cũng xếp tin ĐÚNG như bộ lọc (anh 10/12/2026 23:10: "không top gì hết" · "kết quả đúng bộ lọc")
  const boLoc = { ...boLocCua(dk), ...(await noiCuaDuAn(dk, [...listings, ...hetHan])), ...nhomTrangCua(dk) };
  const quaTuKhoa = !!(dk.giaRe || dk.dacDiem || dk.kiet || dk.duong);
  const soLieu = soLieuTrang(items, dk.muc, !giuSoCu(path));
  // Trang 1 máy chủ dựng sẵn (lib/ketQuaDau, 21/10/2026): HTML có tin thật khách nhìn thấy — thay khung chờ + danh sách ẩn cũ
  const ketQuaDau = await ketQuaTrangDau(dk.muc, { initialFilters: boLoc });
  // ItemList khai cho Google cùng THỨ TỰ tin khách thấy (anh 17/12/2026: "Admin, web, bộ lọc, Google đọc phải cùng một kết quả")
  const viTri = new Map(ketQuaDau.trang.map((l, i) => [l.id, i]));
  const itemsTheoTrang = [...items].sort((a, b) => (viTri.get(a.id) ?? 1e6) - (viTri.get(b.id) ?? 1e6));
  // Trang ít tin (< 8 — dưới một dải thẻ): thêm "Bất động sản tương tự" dưới danh sách (anh 18/11/2026). Trang đang top / đóng băng giữ nguyên.
  // Trang đặc điểm: bộ lọc đã xếp sẵn tin liên quan trong danh sách → không thêm khối riêng (khỏi lặp tin).
  // HTML nhẹ như trang tin: 8 thẻ bỏ mô tả, "Xem thêm" tự nạp theo mã.
  const phoBien = tuKhoaTrang(path, [...listings, ...hetHan]);
  const daPhoBien = new Set(phoBien.map((t) => t.href).filter(Boolean));
  const tuongTu = !motCauTruc && !quaTuKhoa && items.length < 8 && !TRANG_TOP.has(path) && !TRANG_DONG_BANG.has(path) ? tinTuongTuTrang(listings, dk, items) : [];
  const tuongTuNhe = tuongTu.slice(0, 8).map(({ desc: _d, searchText: _s, ...the }) => the);
  return (
    <>
      <ListingListJsonLd items={itemsTheoTrang} heading={heading} path={path} />
      <Header />
      <main className="flex-1 bg-white">
        {/* Đường dẫn phân cấp: CHỈ cho Google (JSON-LD) — không hiện trên màn hình (chủ dự án 17/10/2026: dòng này nằm
            trên ô tìm làm rối; điện thoại đã có thanh "← Quay lại"). SEO không mất: Google đọc từ dữ liệu cấu trúc. */}
        <BreadcrumbJsonLd items={duongDanPhanCap(dk)} />
        {/* MỌI TRANG QUA BỘ LỌC WEB (anh 04/12/2026: "bấm vào link → theo bộ lọc → theo kết quả"): mở trang = bộ lọc đã chọn sẵn
            theo Title (loại hình · khu vực · giá · đặc điểm) và kết quả đúng như khách tự chọn bộ lọc — không chen loại hình khác. */}
        {!QUA_BO_LOC && motCauTruc ? (
          // giữ đúng thứ tự máy chủ đã xếp (mức chính xác · VIP → Basic → mới / rẻ · còn hạn rồi hết hạn)
          <ListingBrowser purpose={dk.muc} heading={heading} soLieu={soLieu} cauTim={cauTuKhoa(path)} items={goiNheTin(danhSach)} itemsHetHan={goiNheTin(danhSachHetHan)} sapXepDau="lien-quan" articles={goiNheBaiViet(articles)} />
        ) : (
          <ListingBrowser purpose={dk.muc} heading={heading} soLieu={soLieu} cauTim={cauTuKhoa(path)} nguon={dk.muc} ketQuaDau={ketQuaDau} initialFilters={boLoc} articles={goiNheBaiViet(articles)} />
        )}
        {tuongTu.length > 0 && (
          <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
            <ListingShowcase
              items={tuongTuNhe} idsDayDu={tuongTu.map((l) => l.id)}
              sectionKey="bds-tuong-tu-pseo"
              purpose={dk.muc}
              title="Bất động sản tương tự"
              heading="Bất động sản tương tự"
              relevance
            />
          </div>
        )}
        {/* Trang đang lên Google (TRANG_DONG_BANG): giữ đúng bản cũ — khối giá cũ, 3 câu hỏi đáp cũ */}
        {/* Trang "giữ cũ + thêm mới" (TRANG_GIU_THEM): khối giá cũ giữ nguyên ở trên, khối theo phường + quận cũ thêm ở dưới */}
        {TRANG_GIU_THEM.has(path) && <GiaTheoNhomPseo g={giaTheoNhom(dk, items)} coTrangGia={trangGiaNhaDat(dk.tinh, [...listings, ...hetHan]).index} cu />}
        <GiaTheoNhomPseo g={giaTheoNhom(dk, items)} coTrangGia={trangGiaNhaDat(dk.tinh, [...listings, ...hetHan]).index} cu={TRANG_DONG_BANG.has(path)} id={TRANG_GIU_THEM.has(path) ? "gia-theo-khu-vuc" : undefined} />
        <HoiDapPseo hoiDap={hoiDapPseo(dk, items, TRANG_DONG_BANG.has(path))} />
        {/* KHỐI DƯỚI TRANG MỘT LOGIC (anh 04/12/2026): phổ biến = câu của chính trang (tệp từ khoá) · liên quan = trang khác, chữ liên kết =
            ĐÚNG Title của trang đích (1 Title = 1 URL), không lặp trang đã có ở phổ biến / trang đang xem */}
        <TuKhoaPhoBien loi={loiNhom(path) || heading} ds={phoBien} />
        <LienKetPseo nhom={lienKetCho(dk, [...listings, ...hetHan]).map((g) => ({ ...g, links: g.links.filter((l) => l.href !== path && !daPhoBien.has(l.href)) })).filter((g) => g.links.length)} path={path} />
      </main>
      <Footer />
    </>
  );
}
