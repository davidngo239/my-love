# Khởi tạo Website Connect cho Sunny

Sunny dùng ô chat riêng trên website qua API My Love. Khi khách gọi `@thienthan` hoặc bật **Gọi Thiên thần**, API chuyển yêu cầu sang AI Automation Website Connect. Xác minh site Sunny trong Website Connect trước khi lưu cấu hình **Public**.

## Cấu hình API trên VPS

`WEBSITE_CHAT_RATE_KEY` là khóa riêng của backend AI Automation. Giữ khóa trong `deploy/production/.env` của **ai-automation**. Sunny dùng khóa riêng `MY_LOVE_MONITOR_SITE_KEY` ở backend My Love. Chỉ lưu tên biến trong Git.

Đợi các lượt agent đang chạy hoàn tất rồi dán khối lệnh sau trên VPS. Lệnh giữ khóa đang có hoặc tạo khóa với `openssl rand -hex 32` khi thiếu, thêm biến vào `services.api.environment` và tạo lại riêng container `api`.

```bash
(
  set -euo pipefail
  cd /opt/apps/ai-automation
  umask 077
  unset WEBSITE_CHAT_RATE_KEY

  python3 - <<'PY'
import re
import subprocess
from pathlib import Path

key = "WEBSITE_CHAT_RATE_KEY"
env_path = Path("deploy/production/.env")
compose_path = Path("deploy/production/compose.yaml")
lines = compose_path.read_text(encoding="utf-8").splitlines(keepends=True)


def child_entries(start, end):
    entries = [i for i in range(start, end)
               if lines[i].strip() and not lines[i].lstrip().startswith("#")]
    if not entries:
        return []
    indent = min(len(lines[i]) - len(lines[i].lstrip()) for i in entries)
    return [i for i in entries if len(lines[i]) - len(lines[i].lstrip()) == indent]


def block(name, start, end):
    entries = child_entries(start, end)
    for position, index in enumerate(entries):
        if re.fullmatch(rf"\s*{name}:[ \t]*(?:#.*)?", lines[index].rstrip("\r\n")):
            stop = entries[position + 1] if position + 1 < len(entries) else end
            return index, stop
    raise SystemExit(f"Không tìm thấy khối {name}: trong compose.yaml.")


services, services_end = block("services", 0, len(lines))
api, api_end = block("api", services + 1, services_end)
env, env_end = block("environment", api + 1, api_end)
entries = child_entries(env + 1, env_end)
if any(lines[i].lstrip().startswith("-") for i in entries):
    raise SystemExit("services.api.environment cần dùng dạng key: value.")

existing = [i for i in entries if re.match(rf"\s*{key}\s*:", lines[i])]
if len(existing) > 1:
    raise SystemExit(f"{key} bị khai báo trùng trong compose.yaml.")
indent_line = lines[entries[0]] if entries else lines[env]
indent = len(indent_line) - len(indent_line.lstrip()) + (0 if entries else 2)
entry = " " * indent + f"{key}: ${{{key}:-}}\n"
if existing:
    lines[existing[0]] = entry
else:
    lines[env] = lines[env].rstrip("\r\n") + "\n"
    lines.insert(env + 1, entry)

env_text = env_path.read_text(encoding="utf-8") if env_path.exists() else ""
pattern = re.compile(rf"^[ \t]*(?:export[ \t]+)?{key}[ \t]*=(.*)$", re.MULTILINE)
matches = list(pattern.finditer(env_text))
if len(matches) > 1:
    raise SystemExit(f"{key} bị khai báo trùng trong .env.")

value = matches[0][1].strip() if matches else ""
value = re.split(r"\s+#", value, maxsplit=1)[0]
if not value or value in ('""', "''") or value.startswith("#"):
    secret = subprocess.check_output(["openssl", "rand", "-hex", "32"], text=True).strip()
    assignment = f"{key}={secret}"
    if matches:
        match = matches[0]
        env_text = env_text[:match.start()] + assignment + env_text[match.end():]
    else:
        if env_text and not env_text.endswith("\n"):
            env_text += "\n"
        env_text += assignment + "\n"
    env_path.write_text(env_text, encoding="utf-8")

compose_text = "".join(lines)
if compose_text != compose_path.read_text(encoding="utf-8"):
    compose_path.write_text(compose_text, encoding="utf-8")
PY

  compose=(docker compose --env-file deploy/production/.env -f deploy/production/compose.yaml)
  "${compose[@]}" config --quiet
  "${compose[@]}" up -d --no-deps --wait api
  "${compose[@]}" exec -T api printenv WEBSITE_CHAT_RATE_KEY | grep -q .
  printf 'API đã nạp WEBSITE_CHAT_RATE_KEY.\n'
)
```

## Điền cấu hình Public

Tải lại **Website Connect → Sunny → Public**, rồi điền các trường sau.

- **Name** — `Thiên thần`
- **Role** — `Người bạn đồng hành của Sunny`
- **Description** *(nếu có)* — `Chào đón khách ghé thăm, kể câu chuyện của Sunny và giúp khách gửi lời chúc, thiệp hoặc quà kỷ niệm cho bé.`
- **Answer guidance** — Dán toàn bộ [hướng dẫn Thiên thần](website-chat-instructions.md), rồi thêm đoạn mô tả avatar bên dưới. Hướng dẫn có câu chuyện gia đình, link công khai và ký hiệu `[[gui-qua]]` để Sunny hiển thị nút **Gửi quà**.
- **Chat widgets** — Để danh sách trống cho Sunny. **Add widget** dành cho ô chat có ID cố định trong SDK hoặc script. Mỗi widget có trường ID, hướng dẫn và các cue dạng pill. Nếu bản cũ vẫn hiện lỗi `Enter widget settings as a JSON array.`, điền `[]` vào **Widget instructions and avatar cues** và chuyển phần mô tả avatar sang **Answer guidance**.
- **Allow public web search in website chat** — Chọn **Off** cho Sunny. Chế độ **On** cho phép agent tra cứu web công khai khi trả lời. Chế độ **Off** giữ chat hoạt động với hướng dẫn đã lưu và ngữ cảnh cuộc trò chuyện.

Nội dung mô tả avatar để thêm vào cuối **Answer guidance**

```text
Avatar là Thiên thần nhỏ với đôi cánh trong suốt, ánh vàng dịu và nụ cười nhẹ. Thiên thần vẫy tay khi chào khách và mỉm cười khi nghe lời chúc.
```

## Kết nối API My Love

API My Love (`www-api`) gửi lịch sử chat sang Website Connect để Thiên thần hiểu ngữ cảnh. Trong cấu hình chat của Sunny, bật **Accept conversation context from the website backend** và lưu **Website backend credential** bằng đúng giá trị `MY_LOVE_MONITOR_SITE_KEY` trên máy chạy `www-api`. Dùng khóa riêng 64 ký tự hex chữ thường dành cho site Sunny. `WEBSITE_CHAT_RATE_KEY` ở phần VPS dùng để giới hạn lượt trên AI Automation.

Trên `www-api`, kiểm tra `MY_LOVE_MONITOR_URL` trỏ tới Monitor, `MY_LOVE_MONITOR_SITE_ID` là ID site đã xác minh, và `MY_LOVE_MONITOR_PROFILE_URL` khớp với URL đã đăng ký, kể cả đường dẫn. Nạp lại cấu hình runtime của `www-api` nếu đã đổi các biến môi trường. Bản Website Connect chưa có hai ô cấu hình trên cần cập nhật Monitor hoặc dùng API cài đặt chat có xác thực theo tài liệu của `www-api`.

## Kiểm tra chat

Bảo đảm agent Thiên thần được gán một model qua kết nối API đang hoạt động. Website Chat từ chối kết nối `codex-app-server` của hệ thống với mã `WEBSITE_PROVIDER_UNSUPPORTED`. Chọn provider/model dành cho Thiên thần trong cấu hình riêng của agent.

Bấm **Save settings**, mở chat Sunny và gửi một tin mới `@thienthan Ba mẹ Sunny là ai?`. Kiểm tra câu trả lời nhắc đúng tên mẹ Hồng Cẩm, ba Hưng Ngô và hiện nút **Gửi quà**. Thử thêm một tin không có `@thienthan` khi **Gọi Thiên thần** đang tắt để kiểm tra chat chung. Các bước cấu hình này dùng bản frontend Sunny đang chạy.

Nếu tin đã xuất hiện nhưng Thiên thần báo bận, đối chiếu log `My Love chat provider failed` trên `www-api` với log `website-connect` trên AI Automation. `WEBSITE_CONTEXT_MODE_MISMATCH` chỉ ra chế độ nhận lịch sử chưa khớp. `WEBSITE_CONTEXT_KEY_REQUIRED` chỉ ra khóa riêng của site đang thiếu hoặc chưa khớp.
