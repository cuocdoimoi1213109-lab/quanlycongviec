# Lịch Trình & Công Việc Cá Nhân (Mobile-first PWA)

Ứng dụng web/PWA quản lý công việc hàng ngày theo lịch trình cá nhân, thiết kế phong cách **Modern Dark Glassmorphism**, 100% tiếng Việt, tối ưu cho màn hình điện thoại và hỗ trợ **nhập nhanh bằng giọng nói tiếng Việt**.

## Tính năng nổi bật

- **Tab Hôm nay (Daily Agenda):** Thanh lịch tuần `T2` → `CN`, hiển thị sự kiện nhiều ngày, phân tầng rõ ràng (Cả ngày / Theo giờ → Việc trong ngày không gắn giờ).
- **Tab Ưu tiên & Sắp tới:** Lịch mini 3 tuần, khối *Việc sắp tới*, thanh tuần mở rộng hiển thị giờ bắt đầu và **Ma trận Eisenhower 2×2** (Quan trọng & Gấp, Quan trọng, Gấp, Để sau).
- **Tab Lịch tháng:** Widget **Tiến độ năm** (12 thanh viên thuốc) và lưới lịch tháng đầy đủ với thanh sự kiện kéo dài nhiều ngày liền mạch.
- **Nhập nhanh bằng Giọng nói (Smart Voice Input):** Nhận diện tiếng Việt tự nhiên (Web Speech API + fallback Smart Text Input cho iOS/Android), tự tách ngày/dải ngày, giờ/khung giờ, mức ưu tiên, nhắc nhở và hiển thị Smart Preview Chips.
- **Studio Giao Diện (Live Preview):** Tải ảnh nền cá nhân (tự nén & lưu vào `IndexedDB`), 8 mẫu hình nền dịu mắt, tinh chỉnh độ phủ tối / độ mờ / độ đục thẻ kính, cùng 5 phông chữ tiếng Việt hiện đại.

## Chạy cục bộ

```bash
npm install
npm run dev
```

## Build production

```bash
npm run build
```
