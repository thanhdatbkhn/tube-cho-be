# Tube Cho Bé (tube-cho-be)

Web app xem YouTube cho bé, chỉ phát video từ các kênh bố mẹ cho phép. Cài lên màn hình chính iPhone/Android như một app.
Không cần build: sửa file nào là có hiệu lực ngay khi tải lên GitHub Pages.

| File | Nội dung |
|---|---|
| `index.html` | Khung trang |
| `style.css` | Giao diện |
| `config.js` | **Cấu hình**: `YT_API_KEY`, `FIREBASE_CONFIG` |
| `app.js` | Phần chính: đăng nhập/đồng bộ Firebase, tải video YouTube, trang chủ, trang xem |
| `parent.js` | Phần Bố mẹ: PIN, chọn kênh, thêm kênh, tài khoản, góp ý |
| `install.js` | Hướng dẫn cài lên màn hình chính (tự nhận biết iOS/Android) |
| `channels.json` | Danh mục kênh có sẵn (`"default": true` = tích sẵn khi cài lần đầu) |
| `manifest.webmanifest`, `logo/` | Biểu tượng và thông tin cài app |
| `firestore.rules` | Quy tắc bảo mật, dán vào Firebase → Firestore → Rules |

## Phiên bản
`version.js` chứa số phiên bản dạng `yyyymmdd.(số giây trong ngày)`, hiện ở **Bố mẹ → Tài khoản**.
Bật tự cập nhật khi commit (chạy 1 lần sau khi clone): `git config core.hooksPath .githooks`
