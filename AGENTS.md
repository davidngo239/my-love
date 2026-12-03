# Sunny - Project context

## Mục tiêu
Website chào đón Sunny, con gái của ba mẹ. Đây là một không gian kỷ niệm tương tác, nơi mọi người có thể trò chuyện với thiên thần và gửi những món quà, lời chúc dành cho bé. Không biến website thành trang quyên góp, quảng cáo hay mạng xã hội có tài khoản riêng.

## Hiện trạng kỹ thuật
- Bản giao diện chuẩn: V67, tách từ `sunny-v66-social-compact.html`. HTML/CSS/JavaScript thuần, Canvas 2D và WebGL; chưa phải hệ thống 3D đầy đủ. Nguồn ở `src/`, `dist/` do build sinh ra, không sửa trực tiếp. `npm run dev` chạy local, `npm run build` build production, `npm run check` kiểm tra.
- Khi tách thành các module hoặc tích hợp vào dự án mới, giữ nguyên giao diện và hành vi đã thống nhất. Không thêm framework hay dependency nặng nếu không cần.
- Backend quà tặng, AI chat, tài khoản nhận chuyển khoản và URL mạng xã hội chưa cấu hình thật. Logic gửi quà hiện có adapter cục bộ để chạy độc lập.

## Thiết kế và trải nghiệm
- Toàn màn hình, responsive desktop/mobile. Phong cách huyền ảo, tím hồng, ánh vàng, hoa sen bảy màu, mẹ ôm bong bóng nước chứa Sunny. Sunny là tâm điểm; không để chữ, quà hay chat che bé.
- Intro là lời thư của ba, chuyển cảnh mềm, nhạc piano, nút Bỏ qua và Xem lại. Giữ chuyển động tự nhiên của sen, tóc, nước và tương tác bong bóng; không hover làm sen/camera dịch chuyển.
- Thiên thần bay, đậu, biểu cảm và trò chuyện. Thỉnh thoảng mời khách gửi yêu thương; click lời mời mở dialog gửi quà. Chat trong suốt, không khung nặng, luôn có ô nhập, mobile căn giữa. Không tự thêm quyền đặc biệt cho chat public.
- Tiêu đề Sunny lớn, căn giữa trên mobile. Góc phải là icon mắt (hiện/ẩn quà) và icon quà (mở Gửi quà), thỉnh thoảng tỏa sáng nhẹ. Góc trái là TikTok/Facebook xếp dọc, logo nhỏ và nút Follow bên dưới, font hệ thống.
- Tiếng Việt mặc định, không chọn ngôn ngữ. UI gọn, ít chữ, không nhãn demo, thông tin kỹ thuật, dữ liệu giả hay thao tác quản trị. Dialog rộng tối đa khoảng 636px, cao tự nhiên, chỉ scroll khi vượt 90% màn hình. Không thêm nút Quay lại.

## Quà tặng
- Chỉ 3 tab: **Gửi quà**, **Quà của Sunny**, **Chia sẻ**. Không login, bộ sưu tập cá nhân, bản đồ, tab thời gian hay lưu trữ quản trị trên UI khách.
- 12 kiểu quà: sao, hộp quà, trái tim, hoa, trăng, bướm, cầu vồng, pha lê, mặt trời, đèn, mây, bong bóng. Nút + nhập file riêng. Preview và chi tiết giữ hình dạng/chuyển động món quà.
- Tên quà (`title`) chỉnh sửa được, tách khỏi tên người gửi (`name`, mặc định Ẩn danh). Lời chúc điền sẵn, 24 kiểu chữ dạng lưới preview có scroll, màu/vị trí và checkbox hiện sẵn. Ba nút ghi âm/quay video/chọn file cùng một hàng; hiện hỗ trợ một tệp tối đa 20 MB, ghi âm/quay video tối đa 30 giây.
- Quà có chiều sâu, lơ lửng hoặc nổi trên nước, phản chiếu và chuyển động riêng; không che vùng trung tâm. Các mẫu hiện render động bằng Canvas/CSS; GIF thiết kế riêng chưa tích hợp. Ưu tiên animation thật, không dùng ảnh đứng im thay thế.
- Tên người gửi trên vật thể nhỏ, mờ. Hover chỉ hiện popover trong suốt với thông tin chính; rời chuột thì ẩn. Click mở chi tiết đầy đủ. Mobile chạm để mở chi tiết. Không tự bật popover sau khi gửi.
- Quà của Sunny là danh sách chung: tiêu đề, số lượng và card (3 cột desktop, 2 cột mobile), ảnh, tên quà, người gửi, ngày, lời chúc. Không filter, nhãn type, tên file hay nút Lưu tệp.
- Chia sẻ: thiệp Dear Sunny có nền sen và Sunny, lời chúc tối đa 420 ký tự, xuất ảnh và chia sẻ link. Quà mừng chuyển khoản là lựa chọn tự nguyện, chỉ hiện thông tin nhận khi khách chọn; không công khai số tiền, không xếp hạng hay kêu gọi donate.

## Data flow và API
- Optimistic update: Gửi ngay → tạo ID/layout ổn định → cập nhật state → đóng dialog → hiện quà ngay + thông báo đã gửi. Không chờ API/IndexedDB. Không tạo trùng khi double click hoặc retry.
- State là nguồn render. IndexedDB `sunny-love-universe` giữ `giftCache` (danh sách đã xác nhận) và `giftOutbox` (payload/file đang chờ). localStorage chỉ giữ trạng thái từng operation, không lưu cả danh sách.
- Mở web: hydrate cache/outbox song song với GET; merge pending để phản hồi cũ không làm mất quà mới. Gửi lần đầu + 3 retry (600ms/1.5s/3s); vẫn lỗi thì lưu failed, retry sau 24h khi mở lại hoặc trang còn hoạt động. Thành công cập nhật cache và xóa outbox/journal. Giữ nguyên ID, `Idempotency-Key`, layout khi retry.
- Gift schema: `id`, `kind`, `shape`, `title`, `name`, `nameStyle`, `text`, `color`, `placement`, `public`, `state`, `created`, `updatedAt`, `layout.desktop/mobile` (`x`, `y` chuẩn hóa, `size`, `depth`), media/signature metadata. Không tính lại layout ngẫu nhiên mỗi lần tải.
- `window.SunnyGiftConfig = { baseURL: '/api/sunny' }` trước gift script, hoặc `SunnyGiftAPI.useHTTP('/api/sunny')`. GET/POST `/gifts`, PUT/DELETE `/gifts/:id` dưới base URL. Backend bảo đảm idempotency, giữ ID/layout và chỉ trả dữ liệu được phép xem.
- Chat: `SunnyAngelChat.setTransport(async ({message,messages}) => replyText)`. Social: `SunnySocial.configure({tiktok,facebook})`. Chuyển khoản: `SunnyUniverse.configureGiftTransfer({bank,account,beneficiary,qrImage,memo})`. Chi tiết sync/API trong `docs/gift-api.md`.

## Quy tắc khi phát triển
- Chỉ sửa phạm vi được yêu cầu; không làm mất các tính năng cũ. Kiểm tra thao tác thực tế, không chỉ kiểm tra syntax.
- Test 320×568, 390×844, 430×932, desktop và mobile xoay ngang; gửi quà, nhập media, click/hover, cache, mất mạng, retry, reload. Chú ý WebView chặn storage/media, bàn phím mobile và CSS override cũ.
- Tối ưu render: không vẽ lại toàn cảnh vô ích, giới hạn preview ngoài viewport, giảm tải khi tab ẩn và khi có nhiều quà. Mục tiêu 60 FPS; chưa xác nhận đạt trên thiết bị thật.
- Backend phải kiểm duyệt quà công khai, xác thực/giới hạn upload, chống spam, bảo vệ dữ liệu của trẻ và các API quản trị. Không nhúng secret, không tin quyền từ client, không chạy file người dùng tải lên. Không coi kiểm thử giả lập là xác nhận production.

## SEO và build
- Dùng `site.config.json` để cấu hình domain thật, title/description, URL social và API; không hardcode domain giả. Preview `noindex`, production sinh canonical, OG/Twitter, JSON-LD, sitemap và robots; deploy `dist/`. Trang `/about/` có nội dung HTML tĩnh, link thật từ thư ba và link về trang chủ. Không tạo trang rỗng, keyword stuffing hoặc ẩn chữ dành riêng cho crawler.
- Giữ CSS theo thứ tự cascade hiện có; JS defer theo dependency order `config → scene → angel → chat → gifts → mobile → social → integrations`. Build fingerprint asset; cache immutable cho asset hash, HTML revalidate. Giữ đúng ảnh OG 1200×630. Không đưa secret vào config public.
- Đo Core Web Vitals sau deploy; LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 là mục tiêu, không mặc định coi đã đạt. Không index nội dung riêng tư; chưa kết nối backend thật.
