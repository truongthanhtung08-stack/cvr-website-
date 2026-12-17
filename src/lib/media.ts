// Tiện ích media dùng chung: phân biệt ẢNH và VIDEO, và dựng URL nhúng cho
// YouTube/Vimeo. Video = link YouTube/Vimeo, hoặc tệp .mp4/.webm/.mov… (đã tải lên).

// MỘT luật đuôi tệp video cho cả web (asset.ts dùng chung) — mọi đuôi điện thoại / máy quay hay ra.
export const DUOI_VIDEO = /\.(mp4|m4v|mov|qt|webm|ogg|ogv|3gp|3g2|mkv|avi|wmv|flv|mpe?g|mts|m2ts|ts|hevc|h264|h265)(\?|#|$)/i;

export function isVideoUrl(url: string): boolean {
  return /youtube\.com|youtu\.be|vimeo\.com/i.test(url) || DUOI_VIDEO.test(url);
}

// LINK KHÔNG PHẢI ẢNH, KHÔNG PHÁT ĐƯỢC (anh 17/12/2026: "ảnh trống cuối phần ảnh"): luồng phát của trang nguồn (videodelivery.net/…/video.m3u8 —
// Cowork chép từ Nhà Tốt) và link trang web (bài Facebook, trang tin) nằm trong cột ảnh → web vẽ thành ô ảnh trống. Nạp tin, form đăng tin,
// trang tin cùng bỏ theo một luật này; video thật đi qua YouTube.
const LINK_LAC = /\.(m3u8|mpd)(\?|#|$)|^https?:\/\/(www\.|m\.|web\.)?(facebook|fb|tiktok|zalo|nhatot|chotot|batdongsan|instagram)\.(com|vn|me|watch)(\.vn)?\//i;
export const laAnhHayVideo = (url: unknown): url is string => typeof url === "string" && !!url.trim() && (isVideoUrl(url) || !LINK_LAC.test(url.trim()));

// Link YouTube/Vimeo → URL nhúng iframe. Tệp video trực tiếp → null (dùng thẻ <video>).
// rel=0: hết phim KHÔNG hiện gợi ý video của kênh khác (đối thủ) đè lên tin của mình.
export function videoEmbedUrl(url: string): string | null {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/i);
  // Bớt tối đa những thứ YouTube nhét thêm vào khung: gợi ý video kênh khác khi
  // hết (rel=0), chú thích nổi (iv_load_policy=3), logo lớn (modestbranding=1),
  // nút chia sẻ / xem sau (disablekb + fs=1 giữ lại đúng nút toàn màn hình).
  // Khách chỉ cần play, tua, âm lượng, toàn màn hình — càng ít nút càng dễ bấm.
  if (yt)
    return `https://www.youtube.com/embed/${yt[1]}?rel=0&modestbranding=1&playsinline=1&iv_load_policy=3&fs=1&color=white`;
  const vi = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  // Vimeo: tắt ảnh đại diện, tên kênh và nút chia sẻ trên khung phát.
  if (vi) return `https://player.vimeo.com/video/${vi[1]}?byline=0&portrait=0&title=0`;
  return null;
}

// KHUNG HÌNH CHỜ của video YouTube — để chỗ video trong thư viện ảnh KHÔNG phải là
// ô đen trơn. Mình không tự chứa video (tốn dung lượng) nên ít nhất phải có tấm hình
// như batdongsan. maxres không phải video nào cũng có → hỏng thì lùi về hq (luôn có).
export function videoPosterUrl(url: string): { hd: string; thuong: string } | null {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/i);
  if (!yt) return null;
  return {
    hd: `https://i.ytimg.com/vi/${yt[1]}/maxresdefault.jpg`,
    thuong: `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`,
  };
}
