# Tide & Stone

Game MOBA 5v5 chơi với bot trên trình duyệt. Ba đường, 10 tướng, 40 chiêu, hơn 80 món đồ, mỗi trận khoảng 30–40 phút.

```
npm install
npm run dev      # mở địa chỉ hiện ra trong trình duyệt
npm test         # kiểm tra luật chơi, món đồ, giao diện hình, âm thanh
npm run build    # đóng gói vào dist/
npm run sim -- 4 hard brutal   # cho bot đấu bot, xem thời lượng và phe thắng
```

Chơi: chuột phải để đi và đánh, Q W E R dùng chiêu, Z X C V B N dùng đồ, F mở cửa hàng, P tạm dừng và xem đủ phím.

## Code chia thế nào

| Thư mục | Việc | Biết về |
|---|---|---|
| `src/sim` | Luật chơi thuần, 30 nhịp/giây, cùng hạt giống cho cùng kết quả | không biết gì về hình và tiếng |
| `src/sim/heroes` | Mỗi tướng một file, mỗi chiêu một lớp kế thừa `Ability` | `sim` |
| `src/sim/ai` | Đội trưởng `TeamBrain` chọn kế hoạch, `BotController` chọn chế độ (đi đường, đánh, rút, đẩy...) | `sim` |
| `src/view` | Vẽ trận đấu bằng Three.js | `sim`, `skins` |
| `src/skins` | Mọi hình ảnh: nhân vật, trụ, lính, quái, đạn, hiệu ứng, bản đồ | `view` |
| `src/audio` | `soundbook.ts` liệt kê mọi âm thanh | `sim` |
| `src/input`, `src/ui`, `src/app` | Chuột phím, bảng giao diện, màn hình | tất cả |

Luật chơi chỉ phát sự kiện ("có chiêu này ở đây"). Hình, tiếng và giao diện lắng nghe. Vì vậy đổi hình không bao giờ đụng luật chơi.

- **Đổi hình một thứ bất kỳ:** xem [docs/skins.md](docs/skins.md).
- **Thêm tướng:** tạo file trong `src/sim/heroes`, thêm vào `index.ts`, rồi thêm hình cho khóa `hero.<id>`.
- **Nguồn hình và nhạc:** [docs/licenses.md](docs/licenses.md).
