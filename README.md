# Tàn Nguyệt

Game nhập vai hành động góc nhìn từ trên xuống, chạy thẳng trên trình duyệt. Bạn chọn một trong 4 anh hùng, đi cùng 3 bot, phá ba phong ấn, hạ trùm rồi sang vùng tiếp theo.

Điểm khác biệt là **Vọng Ảnh**: game ghi lại sáu giây gần nhất của bạn. Nhấn `F` để gọi một bản sao chạy lại đúng đường đi và tung lại đúng các chiêu đó. Khi thanh đầy, cú đánh chí tử sẽ bị tua ngược.

## Chạy

Trang tĩnh, không cần cài hay build. Cần một máy chủ web vì trình duyệt không nạp ES module từ `file://`:

```
npm start      # http://localhost:8080
npm test       # kiểm tra luật chơi
```

## Điều khiển

| Phím | Việc |
| --- | --- |
| WASD | Chạy |
| Chuột trái, chuột phải | Đánh thường, chiêu Q |
| Q E R, X | Chiêu thức, chiêu cuối |
| Space, C | Lăn né, uống bình |
| F | Gọi Vọng Ảnh |
| I, K, P | Túi đồ, ngọc, Tinh Đồ |
| T | Tự đánh |

Điện thoại có cần chạy và nút bấm trên màn hình.

## Cấu trúc

- `src/core`: tiện ích chung (sự kiện, hẹn giờ, âm thanh tổng hợp, phím bấm, lưu trữ)
- `src/render`: đồ hoạ, không biết gì về luật chơi
- `src/world`: dựng địa hình và cảnh vật
- `src/game`: luật chơi
- `src/ui`: giao diện
- `src/data`: anh hùng, chiêu thức, trang phục, vùng đất

`src/main.js` là nơi duy nhất ghép các lớp cụ thể lại với nhau.

### Thêm nội dung

| Muốn thêm | Sửa ở |
| --- | --- |
| Trang phục, chiêu từ loại có sẵn | `data/heroes.js` |
| Loại chiêu mới | lớp con của `Skill` trong `game/skills.js` |
| Ngọc | một `Rune` trong `game/runes.js` |
| Đòn của quái, của trùm | lớp con của `Attack` (`monsters.js`) hoặc `Pattern` (`bosses.js`) |
| Vùng đất | `data/zones.js` |
| Người chơi thật qua mạng | một controller có hàm `decide()` như trong `game/controllers.js` |

Three.js r170 (giấy phép MIT) nằm trong `vendor/three`.
