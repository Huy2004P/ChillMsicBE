# NCT Music Backend API Server

Backend API Server được phát triển bằng Node.js và Express, thiết kế theo mô hình **MVC / Clean Architecture** và tối ưu hóa tối đa để cung cấp các API nghe nhạc ổn định cho ứng dụng di động Flutter (kết nối trực tiếp với Graph API thực tế của NhacCuaTui).

---

## 🌟 Các Điểm Cải Tiến Mới
*   **Mô hình MVC / Clean Architecture:** Logic nghiệp vụ được tách biệt thành Services (NCT, Cache), Controller, và Routes để tăng tính mở rộng và dễ bảo trì.
*   **Audio Stream Proxy (`/api/stream/:songId`):** Giải quyết triệt để lỗi hết hạn đường dẫn stream và vấn đề CORS/IP. Hỗ trợ **HTTP Range Requests (Status 206)** giúp tua nhạc mượt mà trên Flutter.
*   **Autocomplete Search Suggestions (`/api/search/suggest`):** Gợi ý từ khóa tìm kiếm nhanh khi gõ phím với cơ chế tự động Fallback thông minh.
*   **Rate Limiting Protection:** Tích hợp bộ lọc giới hạn tần suất request (tối đa 300 requests / 15 phút trên mỗi IP) để tăng cường bảo mật.

---

## 📁 Cấu Trúc Thư Mục Dự Án
```text
├── server.js               # Điểm khởi chạy Express server & tích hợp Rate Limiter
├── package.json            # Quản lý thư viện phụ thuộc (Express, Rate Limit, NodeCache...)
├── .env                    # Cấu hình biến môi trường
├── routes/
│   └── music.js            # Khai báo các định tuyến API (Endpoints)
├── controllers/
│   └── musicController.js  # Nhận request, xử lý logic lưu cache và trả response
└── services/
    ├── cacheService.js     # Đóng gói và cấu hình thư viện node-cache
    └── nctService.js       # Gọi Graph API NCT, tải file lyrics và giải mã RC4
```

---

## 🚀 Hướng Dẫn Cài Đặt & Chạy Server

### 1. Cài đặt các gói phụ thuộc
Di chuyển vào thư mục gốc của backend và cài đặt các packages:
```bash
npm install
```

### 2. Cấu hình biến môi trường
Tạo file `.env` tại thư mục gốc:
```env
PORT=3000
NODE_ENV=development
```

### 3. Chạy Server
*   **Chế độ phát triển (Development - Tự động tải lại khi code thay đổi):**
    ```bash
    npm run dev
    ```
*   **Chế độ sản xuất (Production):**
    ```bash
    npm start
    ```

---

## 📡 Chi Tiết Các API Endpoints

### 1. Kiểm tra trạng thái Server
*   **Endpoint:** `GET /health`
*   **Mô tả:** Kiểm tra kết nối và trạng thái hoạt động của máy chủ.
*   **Dữ liệu trả về:**
    ```json
    {
      "status": "ok",
      "message": "NCT Music API Server is running successfully",
      "timestamp": "2026-06-14T01:00:00.000Z"
    }
    ```

### 2. Gợi ý từ khóa tìm kiếm nhanh (Autocomplete)
*   **Endpoint:** `GET /api/search/suggest?q=keyword`
*   **Mô tả:** Gợi ý các từ khóa khi người dùng nhập trên thanh tìm kiếm. Tự động fallback sang danh sách bài hát nổi bật nếu NCT API suggest bị chặn.
*   **Dữ liệu trả về:**
    ```json
    [
      "Son (Remix)",
      "Giá Như Chưa Từng Quen (Remix)",
      "SON",
      "Mashup Bánh Trôi Nước - Son",
      "Son"
    ]
    ```

### 3. Tìm kiếm bài hát
*   **Endpoint:** `GET /api/search?q=keyword`
*   **Mô tả:** Tìm kiếm danh sách các bài hát theo từ khóa.
*   **Dữ liệu trả về:**
    ```json
    [
      {
        "id": "vtEybe9NxLw7",
        "title": "Hãy Trao Cho Anh",
        "artist": "Sơn Tùng M-TP, Snoop Dogg",
        "thumbnail": "https://image-cdn.nct.vn/song/..."
      }
    ]
    ```

### 4. Chi tiết bài hát và Lời nhạc (Lyrics)
*   **Endpoint:** `GET /api/song/:id`
*   **Mô tả:** Trả về thông tin chi tiết bài hát, lyric thường và timedLyric đã được giải mã RC4 tự động.
*   **Dữ liệu trả về:**
    ```json
    {
      "id": "qj0LPuW0rqPe",
      "title": "Come My Way",
      "artist": "Sơn Tùng M-TP, Tyga",
      "coverUrl": "https://image-cdn.nct.vn/song/...",
      "audioUrl": "https://stream.nct.vn/resa/...",
      "lyric": "[00:17.08]Baby, come near me now...",
      "timedLyric": "[00:17.08]Baby, come near me now...",
      "composer": "Không rõ",
      "duration": 192,
      "genre": "Afrobeats"
    }
    ```

### 5. Chi tiết Playlist / Album
*   **Endpoint:** `GET /api/playlist/:id`
*   **Mô tả:** Lấy danh sách các bài hát nằm trong một Playlist/Album.
*   **Dữ liệu trả về:**
    ```json
    {
      "id": "yt6reruMoLsf",
      "title": "Thư thả Thảnh thơi",
      "coverUrl": "https://image-cdn.nct.vn/focus/...",
      "artist": "Nhiều nghệ sĩ",
      "description": "Thả mình vào những giai điệu thư giãn...",
      "songs": [
        {
          "id": "Mj8DLXX0RdPG",
          "title": "Trust Exercise",
          "artist": "LE SSERAFIM",
          "coverUrl": "https://image-cdn.nct.vn/song/...",
          "audioUrl": "https://stream.nct.vn/...",
          "duration": 143
        }
      ]
    }
    ```

### 6. Bảng Xếp Hạng V-POP (Top 20)
*   **Endpoint:** `GET /api/chart`
*   **Mô tả:** Lấy danh sách 20 bài hát hot nhất hiện tại trên bảng xếp hạng Việt Nam.
*   **Dữ liệu trả về:**
    ```json
    {
      "chartName": "Bảng Xếp Hạng Nhạc Việt",
      "title": "Top 20 Nhạc Việt Hot Nhất",
      "updatedAt": "2026-06-14T00:00:00.000Z",
      "songs": [
        {
          "rank": 1,
          "id": "xLLyzXlyrRLa",
          "title": "Em (feat. SOOBIN)",
          "artist": "Binz, SOOBIN",
          "coverUrl": "https://image-cdn.nct.vn/song/...",
          "audioUrl": "https://stream.nct.vn/...",
          "duration": 296
        }
      ]
    }
    ```

### 7. Luồng Phát Nhạc Proxy (Hỗ trợ tua nhạc)
*   **Endpoint:** `GET /api/stream/:songId?quality=lossless`
*   **Mô tả:** Endpoint proxy trung gian. Đọc luồng nhạc từ NCT và chuyển tiếp về client.
*   **HTTP Range:** Hỗ trợ đầy đủ `Range: bytes=start-end` để trả về status `206 Partial Content`. Giúp ứng dụng di động tua nhanh bài hát dễ dàng.

---

## 🔒 Cơ Chế Bảo Mật & Giới Hạn Tần Suất (Rate Limiting)
Hệ thống sử dụng bộ lọc giới hạn tần suất request từ mỗi địa chỉ IP để chống spam và tấn công DDoS:
*   **Giới hạn:** Tối đa **300 requests trong mỗi 15 phút**.
*   Khi vượt quá giới hạn, server sẽ trả về HTTP status code **`429 Too Many Requests`** kèm thông tin cảnh báo:
    ```json
    {
      "error": "Too Many Requests",
      "message": "Too many requests from this IP, please try again after 15 minutes."
    }
    ```
