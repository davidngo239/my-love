# Sunny Web V67

Website tương tác chào đón Sunny. V67 giữ giao diện và logic V66, chuyển sang project HTML/CSS/JS có build tĩnh và SEO, không thêm framework, không cần cài dependency.

## Chạy ngay

Yêu cầu Node.js 18+.

```bash
npm run dev
```

Mở http://localhost:5173. Lệnh này build preview vào `dist/` rồi khởi động server cục bộ. `npm run preview` chỉ build preview. Khi chưa có domain, `npm run build` cũng sinh bản preview có `noindex`. `npm run serve` phục vụ bản đã build. Không sửa trực tiếp `dist/` vì sẽ bị tạo lại.

## Cấu trúc

```text
src/
  index.html                # Trang chủ, markup cảnh V66
  about/index.html          # Câu chuyện Sunny, HTML tĩnh
  assets/
    css/                    # scene, chat, gifts, responsive, gift-media, social
    js/                     # scene, angel, chat, gifts, mobile, social
    images/                 # Art, depth map, sprite, OG, favicon
    audio/                  # Piano
site.config.json            # Domain, metadata, URL kênh, API, chuyển khoản
scripts/
  build.mjs                 # Metadata + fingerprint assets + sitemap/robots
  serve.mjs                 # Server preview, gzip, cache, HTTP status, audio range
  check.mjs                 # Kiểm tra cú pháp và asset
AGENTS.md                   # Bối cảnh và quy tắc cho Codex
 docs/gift-api.md           # Hợp đồng API hiện tại
 dist/                      # Output preview đã build sẵn
```

## Publish với domain thật

1. Điền `siteUrl` (HTTPS origin, không có path) trong `site.config.json`. Điền link TikTok/Facebook thật. `giftApiBaseURL` trỏ tới API My Love trong `www-api`. Preview mặc định dùng adapter cục bộ. Đặt `SUNNY_GIFT_API` để thử API thật. `giftTransfer` chỉ chứa thông tin nhận chuyển khoản công khai khi chủ site đã cấu hình, không chứa secret. Đặt `giftTransferEnabled` thành `true` để hiện mục Quà mừng Sunny khi đã có thông tin nhận quà. Chat chung dùng API My Love. Thiên thần trả lời qua AI Automation Website Connect khi có tag `@thienthan`. Đặt `SUNNY_MONITOR_PROOF` khi xác minh site và `SUNNY_CHAT_API` khi dùng API khác cấu hình mặc định.
2. `npm run build` và `npm run check`. Build production cần `siteUrl` thật, không dùng domain giả. `SUNNY_SITE_URL` và `SUNNY_GIFT_API` có thể override config từ môi trường build.
3. Deploy **nội dung bên trong `dist/`** lên web server/CDN. Dùng HTTPS, giữ đường dẫn `/about/` đến `about/index.html`, trả HTTP 404 cho URL sai (không fallback mọi URL về index). Các asset tên chứa hash: `Cache-Control: public, max-age=31536000, immutable`; HTML, robots, sitemap: revalidate (`no-cache` hoặc TTL ngắn). Bật gzip/Brotli cho HTML/CSS/JS/JSON/XML và hỗ trợ Range cho âm thanh. Giữ asset phiên bản cũ trong thời gian chuyển deploy để các tab đang mở không bị lỗi.
4. Gửi `https://<domain-thật>/sitemap.xml` qua Google Search Console, kiểm tra URL Inspection, PageSpeed Insights, Facebook Sharing Debugger. Đo LCP/INP/CLS trên thiết bị thật sau deploy.

Bản preview để `noindex,follow`, không tạo sitemap hay canonical giả. Bản production sinh canonical URL, Open Graph URL và ảnh OG tuyệt đối, JSON-LD `WebSite`/`WebPage`/`AboutPage`, `robots.txt`, `sitemap.xml` cho hai trang có nội dung thực. Sitemap chỉ liệt kê URL công khai. Chỉ cấu hình production khi site sẵn sàng xuất bản. Không thêm route nội dung rỗng chỉ vì SEO.

## Backend và bảo mật

- Làm theo [hướng dẫn khởi tạo Website Connect cho Sunny](docs/website-connect-setup.md) để cấu hình agent Thiên thần, đặt biến môi trường trên VPS và thử chat công khai.
- Tham khảo `docs/gift-api.md` và `AGENTS.md`. Giữ API, ID/layout, optimistic update, retry, cache/outbox từ V66. API xác thực và kiểm tra upload trước khi lưu, rồi chỉ trả dữ liệu khách được phép xem. Không index lời chúc riêng tư, media riêng tư, thông tin nhận tiền, khu vực quản trị; robots.txt không phải biện pháp bảo mật. Backend xử lý CORS, chống spam và idempotency. Trước khi mở public cần kiểm tra backend thật, lưu trữ thật, chat, kênh social và quyền riêng tư của bé.
- `window.SunnyGiftConfig` được khai báo trước gift engine ở config build. URL social có href ngay trong HTML production khi được cấu hình. Thiết lập khác giữ nguyên public API `SunnySocial`, `SunnyAngelChat`, `SunnyUniverse`.
- V67 không tự thêm tracker, quảng cáo, tài khoản, hay dữ liệu giả. Không nhúng token/API key vào file frontend.

## Phạm vi tối ưu

Không còn nhúng 13 tài nguyên base64 trong HTML/CSS/JS. Asset content hash, nén HTTP, nhạc preload none, JS defer theo đúng thứ tự, font bộ chọn chữ vẫn tải khi cần theo logic hiện có. Trang chủ HTML khoảng 21 KB thay vì 3,8 MB; **đây là giảm kích thước tài liệu HTML, không phải giảm 99% tổng băng thông**. Cảnh/angel vẫn dùng engine V66, ảnh art được bảo toàn; render FPS và Core Web Vitals chưa đo trên production. Font script chính vẫn có Google Fonts và fallback cục bộ; có thể self-host sau khi có font và license hợp lệ.

## Test

`npm run check` xác nhận syntax JS, metadata, asset tồn tại. Đã thử phục vụ mọi file bằng HTTP, gzip, cache immutable. Đã test chức năng gửi quà và chi tiết trên Chromium desktop 1366×768, mobile 390×844 với asset build nạp trực tiếp do browser sandbox chặn localhost, và fallback không JavaScript/trang giới thiệu. Chưa test end-to-end trình duyệt truy cập domain thật hay đo FPS/Core Web Vitals. Không coi các bài test này là kiểm định production.
