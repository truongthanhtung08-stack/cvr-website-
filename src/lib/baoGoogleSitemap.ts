import { createSign } from "node:crypto";
import { after } from "next/server";

// ============================================================================
// BÁO GOOGLE ĐỌC LẠI SITEMAP KHI ANH DUYỆT (anh 10/12/2026: "cấu trúc API vào sitemap để tôi duyệt là Google nó đọc được và cập nhật")
// Search Console API · sitemaps.submit: gửi lại https://coastalland.vn/sitemap.xml → Google lấy lại sitemap, thấy lastmod mới của trang vừa
// đổi Title / trang mới (tuKhoaTrang[url].ngay) và xếp lịch đọc lại các trang đó. Đây là API Google cho phép (không phải Indexing API —
// API đó chỉ cho tin tuyển dụng / phát trực tiếp). Mỗi lần Duyệt một lệnh — không tốn thêm gói Vercel.
// Cần (anh cài một lần): tài khoản dịch vụ Google Cloud có bật Search Console API → Vercel env GOOGLE_SA_EMAIL + GOOGLE_SA_KEY (khoá riêng
// PEM) → thêm email tài khoản dịch vụ vào Search Console (Settings → Users and permissions) quyền Owner. Thiếu → bỏ qua, Admin báo "chưa cài".
// ============================================================================

const SITE = process.env.GSC_SITE || "https://coastalland.vn/";
const SITEMAP = "https://coastalland.vn/sitemap.xml";
const b64 = (x: string | Buffer) => Buffer.from(x).toString("base64url");

export type KqGoogle = { ok: boolean; nhan: string };

async function layToken(email: string, khoa: string): Promise<string> {
  const nay = Math.floor(Date.now() / 1000);
  const dau = `${b64(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64(JSON.stringify({
    iss: email, scope: "https://www.googleapis.com/auth/webmasters", aud: "https://oauth2.googleapis.com/token", iat: nay, exp: nay + 3600,
  }))}`;
  const ky = createSign("RSA-SHA256").update(dau).sign(khoa.replace(/\\n/g, "\n"));
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${dau}.${b64(ky)}` }),
  });
  const j = (await r.json().catch(() => ({}))) as { access_token?: string; error_description?: string; error?: string };
  if (!j.access_token) throw new Error(j.error_description || j.error || `Google từ chối khoá (${r.status})`);
  return j.access_token;
}

export async function baoGoogleSitemap(): Promise<KqGoogle> {
  // GOOGLE_SA_KEY nhận cả nguyên tệp JSON Google tải về (anh dán Ctrl+A) hoặc chỉ đoạn private_key. Không cần JSON đúng từng dấu:
  // lấy thẳng khối "-----BEGIN PRIVATE KEY----- … -----END PRIVATE KEY-----" và client_email trong chữ đã dán (dán thiếu / thừa dấu vẫn đọc được)
  const tho = process.env.GOOGLE_SA_KEY ?? "";
  const khoi = /-----BEGIN PRIVATE KEY-----[\s\S]*?-----END PRIVATE KEY-----/.exec(tho)?.[0];
  const khoa = khoi?.replace(/\\n/g, "\n");
  const email = /"client_email"\s*:\s*"([^"]+)"/.exec(tho)?.[1] || process.env.GOOGLE_SA_EMAIL;
  if (tho && !khoa) return { ok: false, nhan: `Khoá Google dán chưa đủ — thiếu ${tho.includes("BEGIN PRIVATE KEY") ? "dòng END PRIVATE KEY (dán bị cắt)" : "đoạn BEGIN PRIVATE KEY"} (đã dán ${tho.length} ký tự, tệp gốc ~2.300)` };
  if (!email || !khoa) return { ok: false, nhan: "Chưa cài khoá Google (GOOGLE_SA_EMAIL, GOOGLE_SA_KEY) — Google tự đọc sitemap theo lịch của Google" };
  try {
    const token = await layToken(email, khoa);
    const r = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/sitemaps/${encodeURIComponent(SITEMAP)}`, {
      method: "PUT", headers: { authorization: `Bearer ${token}` },
    });
    if (r.ok) return { ok: true, nhan: "Đã báo Google đọc lại sitemap" };
    const j = (await r.json().catch(() => ({}))) as { error?: { message?: string } };
    return { ok: false, nhan: `Google chưa nhận sitemap (${r.status}): ${j.error?.message ?? ""}`.trim() };
  } catch (e) {
    return { ok: false, nhan: `Không gửi được Google: ${e instanceof Error ? e.message : "lỗi"}` };
  }
}

/** Anh duyệt tin, lưu bài viết / dự án / nội dung ở Admin → báo Google đọc lại sitemap như lúc duyệt từ khoá (anh 17/12/2026). Chạy sau khi đã
 *  trả lời Admin nên không làm chậm nút bấm; lỗi thì bỏ qua (Google vẫn tự đọc sitemap theo lịch). */
export const baoGoogleSau = () => after(async () => { await baoGoogleSitemap(); });
