# Tide & Stone: bản chơi thử ở mid

> **Bản này đã được thay thế.** Game hiện có đủ 3 đường, 5v5 và 10 tướng; xem README.md.

Trạng thái: **chờ duyệt**. Tên game là tên tạm.

![Phong cách hình ảnh](2026-12-27-mid-lane-look.png)

## Mục đích

Đích đến là game MOBA chạy trên trình duyệt: 3 lane, 5v5 với bot, ưu tiên hình ảnh và hiệu ứng.
Bản này là bước đầu: một lane, một tướng, một bot. Nó trả lời hai câu hỏi trước khi mở rộng:
đánh có sướng không, và trình duyệt có chạy mượt không.

## Người chơi sẽ thấy gì

- Mở trang là vào trận, điều khiển **Stonefather** ở mid, đối thủ là bot **Drowned King**.
- Chuột phải để đi hoặc đánh, QWER để dùng skill, S để dừng, Space để đưa camera về tướng.
- Mỗi bên có 1 trụ và lính ra mỗi 30 giây. Phá trụ đối phương là thắng, sau đó có nút chơi lại.
- Có last hit, vàng, kinh nghiệm, lên cấp và hồi sinh. Chưa có cửa hàng.

| Phím | Skill của Stonefather | Tác dụng |
|---|---|---|
| Q | Spine of the Earth | Hàng cọc đá trồi lên theo đường thẳng, gây sát thương và hất tung |
| W | Bronze Skin | Khiên đồng hấp thụ sát thương, vỡ ra thì gây sát thương xung quanh |
| E | Fault Line | Nện búa, đất nứt dung nham, làm chậm kẻ địch đứng trong vùng |
| R | Mountain's Wrath | Nhảy lên rồi giáng xuống vùng đã chọn, gây choáng diện rộng |

Drowned King có 4 skill: ném đinh ba, sóng đẩy lùi, xoáy nước làm chậm, và chiêu cuối gọi rồng nước.
Bot biết last hit, giữ khoảng cách, tung skill khi trúng tầm và rút lui khi máu thấp.

## Hình ảnh

- Pixel: vẽ cảnh 3D ở 640x360 rồi phóng to, có viền nét.
- Mọi điểm ảnh thuộc **một bảng 45 màu cổ**: đồng, xanh gỉ đồng, son đỏ, đất nung, chàm, ngà, mực.
- Không khí u ám: hoàng hôn, sương thấp, phế tích. Tên và chữ trong game bằng tiếng Anh.
- Luật dễ nhìn: nền luôn tối hơn nhân vật. Phe Mountain viền son cam, phe Deep viền xanh ngọc.
  Chỉ chiêu cuối được sáng rực. Cây tự mờ khi che tướng.
- Cảm giác đánh: khựng nhẹ khi trúng đòn, rung màn hình, số sát thương, tia lửa.

Tên tướng dự kiến:

- Mountain: Stonefather, Gravetusk, Emberwing, Thornshot, Rootcaller.
- Deep: Drowned King, Eelfang, Stormhex, Palemoon, Shellmaiden.

## Các cách đã cân nhắc

1. **Three.js, vẽ 3D thành pixel (đã chọn).** Hiệu ứng, ánh sáng và chuyển động có sẵn từ 3D,
   thêm tướng nhanh. Đổi lại phải canh hiệu năng.
2. **Sprite 2D vẽ tay.** Pixel thuần nhất và nhẹ nhất, nhưng mỗi tướng cần hàng trăm khung hình.
3. **Unity hoặc Godot xuất ra web.** Công cụ mạnh, nhưng tải lần đầu nặng và khó tinh chỉnh cho web.

## Kiến trúc (OOP, SOLID)

TypeScript, Vite, Vitest. Hai phần tách rời, phần hình ảnh phụ thuộc phần luật chơi, không ngược lại.

- `sim/`: luật chơi thuần, không biết Three.js, chạy 30 nhịp/giây cố định.
  - `Unit` là lớp gốc của `Hero`, `Creep`, `Tower`; hành vi được ghép từ `Health`, `Mover`, `Attacker`.
  - `Ability` là lớp trừu tượng. Mỗi skill là một lớp riêng, thêm skill không sửa phần lõi.
  - `StatusEffect`: choáng, chậm, khiên, hất tung.
  - `Controller` là interface, có `PlayerController` và `BotController`. Lõi không phân biệt người và bot.
  - `EventBus` phát sự kiện như `DamageDealt`, `AbilityCast`, `UnitDied`.
- `view/`: nghe sự kiện để vẽ. Gồm `UnitView`, `EffectFactory` (mỗi hiệu ứng một lớp), `PixelPipeline`, `Hud`.
- `main.ts`: nơi duy nhất ghép các phần lại.

Tách như vậy để kiểm thử được luật chơi mà không cần đồ họa, và để sau này đưa `sim/` lên server nếu chơi online.

## Tiêu chí hoàn thành

- Chơi được trọn một trận từ lúc vào đến lúc thắng hoặc thua, không lỗi.
- 60 khung hình/giây trên laptop phổ thông. **Chưa đo**: ảnh mẫu là cảnh tĩnh, nên đo ngay ở bước đầu.
  Nếu không đạt thì giảm cỏ, lá và bóng đổ trước.
- Có test cho sát thương, thời gian hồi, trạng thái, last hit, lên cấp và quyết định của bot.

## Chưa làm trong bản này

3 lane, rừng, cửa hàng, 8 tướng còn lại, chơi online, âm thanh, điện thoại.

## Tài nguyên

Nhân vật, vũ khí và chuyển động lấy từ KayKit (Kay Lousberg, CC0). Địa hình, cây và hiệu ứng tự dựng bằng code.
Không dùng tên, hình ảnh hay âm thanh của Valve.
