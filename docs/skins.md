# Đổi hình ảnh

Mỗi thứ trong game mang một **khóa**, ví dụ `hero.stonefather`, `tower.mountain`, `creep.deep.ranged`, `neutral.wolf`, `boss`. Một *skin* là bảng nối khóa với hình. Muốn đổi hình, bạn sửa đúng một dòng trong bảng đó.

## Đổi một nhân vật bằng file vẽ sẵn

Vẽ model khối trong [MagicaVoxel](https://ephtracy.github.io) (mặt nhìn về phía bạn), lưu `golem.vox` vào `public/assets/stacks/`, rồi sửa `src/skins/ancient/units.ts`:

```ts
'hero.stonefather': { stack: 'golem.vox', scale: 1.2 },
```

## Làm hẳn một bộ skin mới

Chép `src/skins/winter/index.ts`. Nó chỉ ghi những gì khác đi, phần còn lại lấy từ skin gốc:

```ts
export const winter = extendSkin(ancient, {
  id: 'winter', name: 'First Snow',
  units: { 'creep.mountain.melee': { stack: 'beasts/yeti', scale: 0.62 } },
  map: { mood: { mountain: [1.1, 1.2, 1.4], deep: [0.6, 0.7, 0.9] } },
});
```

Thêm nó vào `src/skins/index.ts`, rồi mở game với `?skin=winter`.

## `stack` nhận gì

| Giá trị | Nghĩa |
|---|---|
| `'golem.vox'` | File MagicaVoxel trong `public/assets/stacks/` |
| `'beasts/wolf'` | Tấm hình lát cắt có chuyển động, tạo bằng `npm run bake` từ model 3D |
| Một hàm | Vẽ khối bằng code, xem `src/skins/ancient/props.ts` |

Các tùy chọn khác (màu phủ, độ cao, ánh sáng, đổ sập từng lớp) có chú thích trong `src/skins/types.ts`.

## Các khóa

- **Nhân vật** (`units`): `hero.<id>`, `creep.<phe>.<melee|ranged|siege>`, `tower.<phe>`, `barracks.<phe>.<melee|ranged>`, `ancient.<phe>`, `fountain.<phe>`, `courier.<phe>`, `ward.<phe>.<watcher|seer>`, `neutral.<tên>`, `boss`. `<phe>` là `mountain` hoặc `deep`.
- **Đạn** (`projectiles`), **chiêu nổ** (`effects`), **vùng trên đất** (`zones`), **trạng thái** (`statuses`): theo tên chiêu.
- **Bản đồ** (`map`): màu đất, nước, cây, đá, ánh sáng ngày đêm, độ sáng từng phe (`mood`), sương (`haze`).

Không tìm thấy `hero.palemoon.attack` thì game thử `hero.palemoon`, rồi `hero`, rồi `default`, nên thiếu hình không làm hỏng trận.

`npm test` chạy trọn một trận và báo nếu có thứ gì chưa có hình hoặc chưa có tiếng.

## Đổi âm thanh

Trong `src/audio/soundbook.ts`, thay một dòng bằng file của bạn trong `public/assets/audio/`:

```ts
mountainSlam: { file: 'slam.mp3', gain: 1 },
```

## Ảnh có sẵn và ảnh tự vẽ

File trong `public/assets/stacks` do `npm run bake` tạo ra được nén thành một tấm ghép, vị trí từng lát nằm ở `rects` trong file JSON, nên không sửa trực tiếp bằng tay. Ảnh tự vẽ (mỗi hàng một khung hình, mỗi cột một lát, JSON không có `rects`) và file `.vox` vẫn dùng như cũ.
Hiệu ứng của mười tướng sau nằm ở `src/skins/ancient/legends.ts`, của quái và boss ở `src/skins/ancient/wilds.ts`.
