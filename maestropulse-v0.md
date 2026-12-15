# MAESTROPULSE — Technical Specification & Implementation Blueprint

> **Description:** An autonomous, Renaissance inspired AI radio conductor engineered for listeners who crave a living broadcast without heavy local models or subscription walls. Guided by cloud intelligence and shaped by your real listening history, it curates endless musical sequences, lowers the volume as a track fades, speaks tailored transitions in your chosen voice, and ushers in the next movement with effortless poise.

---

## 1. Tổng Quan Dự Án & Triết Lý Thiết Kế

### 1.1. Mục tiêu cốt lõi
Xây dựng **MaestroPulse**, một ứng dụng web nghe nhạc trực tuyến tích hợp AI DJ cá nhân hóa hoàn toàn miễn phí, hoạt động như một đài phát thanh/chương trình radio có MC dẫn dắt thông minh.

### 1.2. Nguyên tắc kiến trúc (Bắt buộc tuân thủ)
1. **Zero Local LLM Bloat:** Tuyệt đối **không** sử dụng hay yêu cầu tải các mô hình ngôn ngữ cục bộ nặng nề (Ollama, Llama, v.v.). Toàn bộ suy luận ngữ nghĩa, phân tích gu nhạc và viết kịch bản chuyển cảnh được đẩy lên **Gemini Cloud API** (sử dụng API key miễn phí của người dùng).
2. **Zero Offline Music Library:** Không tải file nhạc MP3 về máy, không bắt người dùng quản lý thư mục nhạc thủ công. Phát trực tuyến thông qua `ytmusicapi` + **YouTube IFrame Player API**.
3. **Hybrid Aesthetic (Renaissance-Modern):** Giao diện 3 cột tối giản, tinh tế, kết hợp sự sang trọng, cổ điển của nghệ thuật Phục Hưng với sự sắc nét, chuẩn xác của hệ thống điều khiển sóng âm hiện đại.
4. **Prefetch & Batching First:** Mọi tác vụ gọi API (Gemini) và tạo giọng nói (`edge-tts`) phải được thực hiện theo cụm (batch) và nạp trước (prefetch) trong khi bài hát hiện tại đang phát, đảm bảo độ trễ chuyển bài bằng `0ms`.

---

## 2. Tech Stack & Môi Trường

### 2.1. Backend (Python 3.10+)
* **Web Framework:** `Flask` + `flask-cors` (nhẹ, dễ khởi chạy local).
* **AI Brain:** `google-genai` (SDK chính thức mới nhất của Google Gemini API, ưu tiên model `gemini-2.5-flash` hoặc `gemini-2.0-flash` trên free tier với chế độ `response_mime_type="application/json"`).
* **Music Discovery:** `ytmusicapi` (tìm kiếm bài hát, lọc ưu tiên `songs` / kênh `- Topic` để lấy `videoId` sạch).
* **Voice Synthesis (TTS):** `edge-tts` (tạo file `.mp3` lời dẫn ngắn gọn từ Microsoft Edge TTS, hỗ trợ đa ngôn ngữ: Tiếng Việt, Tiếng Anh, Tiếng Ý, Song ngữ).
* **Data Persistence:** Lưu trữ cục bộ bằng các tệp JSON chuẩn hóa (`taste_db.json`, `history_cache.json`) trong thư mục `data/`.

### 2.2. Frontend (Vanilla HTML5 / CSS3 / ES6+ JS)
* **Không dùng framework nặng:** Thuần HTML/CSS/JS để tải tức thì, dễ tùy biến và không cần bước build phức tạp.
* **Playback Engine:** YouTube IFrame Player API (`https://www.youtube.com/iframe_api`) kết hợp thẻ `<audio>` chuẩn của HTML5 cho giọng DJ.
* **Styling:** CSS Variables, Flexbox/Grid, hiệu ứng Glassmorphism nhẹ kết hợp tông màu tối (Dark Obsidian) và điểm nhấn vàng đồng/tím hoàng gia (Renaissance Gold & Electric Violet).

---

## 3. Cấu Trúc Thư Mục Dự Án

Khi khởi tạo hoặc sinh code, tuân thủ chính xác cấu trúc thư mục sau:

```text
MaestroPulse/
├── README.md                   # Giới thiệu dự án & hướng dẫn cài đặt nhanh
├── MAESTROPULSE_SPEC.md        # Tài liệu đặc tả kỹ thuật này
├── .env.example                # Mẫu biến môi trường (GEMINI_API_KEY, PORT, ...)
├── .gitignore                  # Bỏ qua .env, data/, static/dj_audio/, __pycache__/
├── requirements.txt            # Danh sách thư viện Python cần thiết
├── backend/
│   ├── __init__.py
│   ├── app.py                  # Entry point Flask server & định nghĩa REST API
│   ├── config.py               # Quản lý cấu hình, giọng đọc edge-tts, presets mood
│   ├── dj_engine.py            # Giao tiếp Gemini API (Batching + JSON Schema + Fallback)
│   ├── music_resolver.py       # Tìm kiếm & xác thực videoId qua ytmusicapi
│   ├── tts_engine.py           # Sinh audio lời dẫn bằng edge-tts & dọn dẹp file rác
│   └── taste_store.py          # Quản lý gu nhạc, lọc lịch sử Takeout, điểm Like/Skip
├── frontend/
│   ├── index.html              # Giao diện 3 cột chính
│   ├── css/
│   │   └── style.css           # Hệ thống giao diện Renaissance-Modern
│   └── js/
│       ├── api.js              # Giao tiếp với backend Flask
│       ├── player.js           # Điều khiển YouTube IFrame & vòng lặp canh nhịp 250ms
│       └── app.js              # State management, điều phối hàng đợi & sự kiện UI
└── data/                       # (Git-ignored) Dữ liệu người dùng & cache
    ├── taste_db.json           # Điểm số bài hát, nghệ sĩ, lịch sử Like/Skip
    └── history_cache.json      # Cache phân loại nhạc/video từ Google Takeout
```

---

## 4. Luồng Dữ Liệu & Thuật Toán Cốt Lõi

### 4.1. Luồng 1: Nhập & Phân Loại Gu Nhạc (`taste_store.py`)
Người dùng có thể bắt đầu bằng 1 trong 3 cách:
1. **Import Google Takeout (`watch-history.json` / `search-history.json`)** hoặc dán danh sách bài hát/playlist yêu thích.
2. **Quick Seed:** Nhập 3–5 nghệ sĩ/bài hát yêu thích trực tiếp trên giao diện.
3. **Guest Mode:** Chọn thẳng một Mood có sẵn để DJ tự khởi tạo.

**Quy trình lọc lịch sử 2 tầng (Tiết kiệm API & Chính xác):**
* **Tầng 1 (Rule-based Pre-filter - 0ms):**
  * *Loại bỏ ngay (`non_music`):* Tiêu đề chứa từ khóa không phải nhạc (`Review`, `Unboxing`, `Tutorial`, `How to`, `Vlog`, `Gameplay`, `Ep.`, `Tập `, `Part `, `Reaction`, `Podcast`, `Highlights`, `News`, `Bản tin`).
  * *Chấp nhận ngay (`music`):* Tên kênh kết thúc bằng `- Topic`, hoặc tiêu đề chứa `Official Audio`, `Official Music Video`, `Lyrics`, `Visualizer`, `Acoustic`, `Live Session`, `OST`.
  * *Đưa vào hàng chờ phân loại (`unsure`):* Các mục còn lại.
* **Tầng 2 (Gemini Batch Classification):**
  * Gom các mục `unsure` thành từng lô 50–100 mục, gửi lên Gemini để phân loại `music` / `non_music` kèm gắn nhãn sơ bộ: `mood` (`chill`, `focus`, `energetic`, `melancholic`) và `language` (`vi`, `en`, `it`, `instrumental`).
  * Lưu toàn bộ kết quả vào `data/history_cache.json` để không bao giờ phải phân loại lại các URL/tiêu đề cũ.

**Cấu trúc `data/taste_db.json`:**
```json
{
  "tracks": {
    "video_id_hoac_hash": {
      "title": "Lạ Lùng",
      "artist": "Vũ.",
      "mood": "chill",
      "language": "vi",
      "score": 5,
      "play_count": 3,
      "liked": true,
      "skipped": 0,
      "embed_blocked": false,
      "last_played": "2026-12-16T00:30:00Z"
    }
  },
  "recent_track_ids": ["id1", "id2", "..."],
  "disliked_artists": ["Artist X"]
}
```

---

### 4.2. Luồng 2: Kịch Bản Chuyển Cảnh Thông Minh (`dj_engine.py`)
Để DJ không bao giờ nói những câu vô hồn kiểu *"Sau đây là bài hát tiếp theo"*, Gemini phải nhận vào ngữ cảnh của **chuỗi bài nối tiếp** và viết lời dẫn theo từng cặp chuyển tiếp: **`(Bài N vừa kết thúc) ➔ (Bài N+1 sắp phát)`**.

**Cơ chế gọi Batch & Prefetch:**
* Mỗi request gọi Gemini sinh ra một đợt **`batch_size = 5` bài hát** kèm theo **5 lời dẫn chuyển cảnh**.
* Khi hàng đợi trên Frontend giảm xuống còn **`<= 2` bài**, Frontend tự động gọi ngầm `/api/batch` để nạp thêm đợt tiếp theo.

**Bắt buộc dùng JSON Schema chuẩn khi gọi Gemini:**
```json
{
  "batch_mood": "chill_night",
  "sequence": [
    {
      "from_track": { "title": "Lạ Lùng", "artist": "Vũ." },
      "to_track": { "title": "Chìm Sâu", "artist": "MCK" },
      "transition_type": "same_vibe",
      "dj_script": "Vừa rồi là giai điệu quen thuộc Lạ Lùng từ Vũ. Tiếp theo, hãy cùng lắng lại một chút với Chìm Sâu của MCK nhé."
    }
  ]
}
```
* **Ràng buộc cho `dj_script`:**
  * Độ dài tối đa: **1 đến 2 câu ngắn (khoảng 15–30 từ)**, tương đương thời lượng đọc **5 đến 7.5 giây**.
  * Phân loại `transition_type`:
    * `same_vibe`: Giữ nguyên mạch cảm xúc/tiết tấu.
    * `mood_shift`: Đổi gió có chủ đích (từ trầm sang sáng, hoặc từ sôi động sang lắng đọng).
    * `throwback`: Nhắc lại một bài hát từng được người dùng nghe nhiều hoặc bấm `Like`.
    * `discovery`: Giới thiệu một bài mới mẻ dựa trên nghệ sĩ tương đồng.
  * Hỗ trợ đa ngôn ngữ theo cấu hình người dùng: `vi` (Tiếng Việt), `en` (Tiếng Anh), `it` (Tiếng Ý - phục vụ luyện nghe), hoặc `bilingual` (Song ngữ Việt - Anh / Việt - Ý).

**Fallback Engine (Chống chết hệ thống khi rớt mạng / hết Quota API):**
* Nếu Gemini API trả về lỗi HTTP (429 Rate Limit, 500, Timeout) hoặc JSON hỏng:
  * Backend tự động bốc ngẫu nhiên 5 bài phù hợp từ `taste_db.json` (loại trừ `recent_track_ids` và `embed_blocked`).
  * Ghép tên bài/nghệ sĩ vào một kho **30+ mẫu câu chuyển cảnh viết sẵn** (chia theo `transition_type` và ngôn ngữ) để đảm bảo đài phát thanh không bao giờ bị ngắt quãng.

---

### 4.3. Luồng 3: Tìm Kiếm Nhạc & Tạo Audio (`music_resolver.py` & `tts_engine.py`)
1. **`music_resolver.py`:**
   * Nhận `title` + `artist` từ `dj_engine.py`.
   * Gọi `ytmusic.search(f"{title} {artist}", filter="songs", limit=3)`.
   * Ưu tiên lấy kết quả có `resultType == "song"` hoặc kênh chứa `- Topic` để đảm bảo chất lượng âm thanh chuẩn và hạn chế tối đa lỗi chặn nhúng (`Error 150`).
   * Kiểm tra xem `videoId` có nằm trong danh sách `embed_blocked` của `taste_db.json` không; nếu có, tự động chọn kết quả tiếp theo.
2. **`tts_engine.py`:**
   * Nhận `dj_script` và mã giọng đọc `voice_id` (ví dụ: `vi-VN-NamMinhNeural`, `vi-VN-HoaiMyNeural`, `en-US-AndrewNeural`, `it-IT-DiegoNeural`).
   * Chạy `edge-tts` bất đồng bộ (`asyncio`) xuất ra tệp `frontend/static/dj_audio/<uuid>.mp3`.
   * Tự động xóa các tệp `.mp3` cũ hơn 20 phút mỗi khi sinh tệp mới để giữ ổ cứng luôn sạch sẽ.

---

### 4.4. Luồng 4: Vòng Lặp Canh Nhịp Chuyển Cảnh (`frontend/js/player.js`)

Đây là trái tim trải nghiệm của **MaestroPulse**, mô phỏng nhịp dẫn của một MC radio thực thụ trên nền **YouTube IFrame Player API**:

```text
[Trạng thái: PLAYING Track K] (Volume = 100%)
       │
       ▼  (Vòng lặp setInterval chạy mỗi 250ms)
[Kiểm tra: duration > 0 && (duration - currentTime) <= 7.5 giây]
       │
       ├──► CHƯA TỚI MỐC 7.5s: Giữ nguyên phát bình thường.
       │
       └──► ĐÃ VÀO VÙNG CHUYỂN CẢNH (isTransitioning = true):
              │
              ├─► BƯỚC 1 (Dimming): Hạ dần volume của YouTube Player từ 100 xuống 22
              │                     trong khoảng 1.5 giây (step mỗi 150ms).
              │
              ├─► BƯỚC 2 (DJ Voice): Phát file MP3 lời dẫn (Track K -> Track K+1)
              │                      qua thẻ HTML5 <audio id="dj-voice-player">.
              │
              └─► BƯỚC 3 (Chuyển sang Track K+1 theo chế độ đã chọn):
                    │
                    ├─► [Mode A - Mặc định / An toàn nhất]:
                    │     Đợi DJ nói xong (djAudio.onended) -> loadVideoById(Track K+1)
                    │     với volume khởi đầu = 25, sau đó tăng dần lên 100 trong 1.5s.
                    │
                    └─► [Mode B - Bơm dần (Early Cue)]:
                          Khi djAudio đạt 70% thời lượng -> loadVideoById(Track K+1)
                          ở volume = 15 -> khi djAudio kết thúc, kéo volume lên 100.
```

**Các chốt an toàn (Edge Cases) bắt buộc xử lý trên Frontend:**
1. **Autoplay Unlock:** Yêu cầu người dùng bấm nút **"Khởi động Đài DJ" (Start Broadcast)** ở lần đầu tiên vào trang để mở khóa quyền phát âm thanh của trình duyệt.
2. **Kết thúc sớm / Tua bài:** Nếu sự kiện `YT.PlayerState.ENDED` kích hoạt trước khi bước chuyển cảnh hoàn tất (ví dụ video bị cắt đuôi đột ngột), lập tức hủy interval hạ volume, để giọng DJ nói nốt (nếu đang nói) rồi chuyển ngay sang `Track K+1`.
3. **Lỗi Video Bị Chặn Nhúng (`onError` mã 100, 101, 150):**
   * Lập tức gửi `POST /api/report-error` kèm `videoId` về backend để đánh dấu `embed_blocked: true`.
   * Bỏ qua bài lỗi và gọi `loadVideoById` cho bài kế tiếp trong hàng đợi ngay lập tức.

---

## 5. Đặc Tả API Backend (`backend/app.py`)

| Method | Endpoint | Mô tả | Payload / Response mẫu |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/status` | Kiểm tra trạng thái API key, số lượng bài trong `taste_db.json`, cấu hình hiện tại. | `{ "ready": true, "has_api_key": true, "total_tracks": 1420 }` |
| `POST` | `/api/config` | Lưu Gemini API Key, chọn Voice `edge-tts`, tần suất DJ (`every_track`, `every_2_tracks`, `mood_change_only`), chế độ chuyển bài (`mode_a`, `mode_b`). | Req: `{ "api_key": "...", "voice": "vi-VN-NamMinhNeural", ... }` |
| `POST` | `/api/batch` | Lấy một đợt 5 bài hát tiếp theo kèm `videoId`, metadata và URL file `.mp3` lời dẫn chuyển cảnh đã tạo sẵn. | Req: `{ "mood": "chill", "language": "vi", "current_track": {...} }`<br>Res: `{ "items": [ { "track": {...}, "dj_script": "...", "dj_audio_url": "/static/dj_audio/xxx.mp3", "transition_type": "same_vibe" } ] }` |
| `POST` | `/api/feedback` | Cập nhật điểm gu nhạc khi người dùng bấm **Thích (`like`)** hoặc **Bỏ qua (`skip`)**. | Req: `{ "video_id": "...", "action": "like" \| "skip", "elapsed_seconds": 12 }` |
| `POST` | `/api/import-history` | Upload file `watch-history.json` (Takeout) hoặc danh sách text bài hát để lọc & lưu cache. | Multipart form hoặc JSON `{ "raw_tracks": [...] }` |
| `POST` | `/api/report-error` | Đánh dấu `videoId` bị lỗi không nhúng được trên IFrame để lần sau không chọn lại. | Req: `{ "video_id": "..." }` |

---

## 6. Đặc Tả Giao Diện Người Dùng (`frontend/index.html`)

Bố cục **3 cột toàn màn hình (Desktop-first, responsive trên tablet/mobile)** theo phong cách **Renaissance-Modern**:

### Header Bar (Thanh trên cùng)
* **Bên trái:** Logo sóng âm cách điệu + Tên thương hiệu **`MaestroPulse`** + phụ đề nhỏ `AUTONOMOUS AI RADIO CONDUCTOR`.
* **Bên phải:**
  * Trạng thái kết nối: `Gemini Cloud • edge-tts • YouTube Music`.
  * Bộ đếm gu nhạc: `1,420 bài trong kho gu`.
  * Nút mở modal **Cài đặt API Key & Import Lịch sử**.

### Cột Trái: Cài Đặt & Tâm Trạng (Controls & Vibe)
1. **Chọn Vibe / Mood:**
   * `☕ Chill Đêm Khuya` (`chill`)
   * `📚 Tập Trung Học Bài` (`focus`)
   * `⚡ Năng Lượng & Sôi Động` (`energetic`)
   * `🌌 Tự Do Theo Gu` (`auto`)
   * `🎸 Lofi / Indie` (`indie`)
2. **Giọng DJ & Ngôn Ngữ:** Dropdown chọn giọng đọc thực tế từ `edge-tts` (Nam/Nữ Tiếng Việt, Tiếng Anh, Tiếng Ý, Song ngữ).
3. **Tần Suất DJ Nói:** Segmented control gồm 3 mức: `Mỗi bài` | `Cách 1 bài` | `Chỉ khi đổi vibe`.
4. **Chế Độ Chuyển Cảnh:** Toggle chọn `Nói xong mới vào bài mới` (Mặc định) hoặc `Bơm dần bài mới khi DJ nói`.
5. **Thống Kê Gu Nhạc:** Hiển thị số bài đã thích (`Liked`), số bài đã bỏ qua (`Skipped`).

### Cột Giữa: Sân Khấu Chính & Lời Dẫn DJ (Main Stage)
1. **Thẻ Bài Hát Đang Phát (Now Playing Card):**
   * Ảnh bìa (thumbnail độ phân giải cao), tên bài hát, tên nghệ sĩ.
   * Khung nhúng YouTube IFrame (có thể ẩn gọn thành visualizer sóng âm hoặc hiện khung video nhỏ tùy chọn).
   * Thanh tiến trình thời gian thực (`03:42 / 04:15`) kèm chỉ báo trạng thái chuyển cảnh (VD: *"7s còn lại • Đang hạ nhạc cho DJ vào..."*).
2. **Hộp Thoại DJ Trực Tiếp (Live DJ Commentary Box):**
   * Hiệu ứng viền phát sáng nhẹ khi DJ đang nói.
   * Hiển thị phụ đề câu dẫn chuyển cảnh mà DJ đang đọc để người dùng vừa nghe vừa theo dõi (rất hữu ích khi luyện nghe Tiếng Anh / Tiếng Ý).
3. **Cụm Điều Khiển & Phản Hồi:**
   * Nút `Play / Pause` lớn ở giữa.
   * Nút `♥ Thích` (tăng điểm gu ngay lập tức).
   * Nút `⏭ Skip bài` (ngắt bài hiện tại, trừ điểm nếu skip sớm < 20s, chuyển ngay sang bài kế tiếp).
   * Thanh trượt âm lượng tổng & hiển thị mức âm lượng hiện tại của nhạc nền (VD: `22% - Đang nhường lời cho DJ`).
4. **Audio Visualizer:** Dải sóng âm chuyển động mềm mại ở đáy cột giữa.

### Cột Phải: Hàng Đợi Đã Bắt Cặp (Paired Queue)
* Hiển thị danh sách 4–5 bài tiếp theo đã được nạp sẵn từ backend.
* Mỗi thẻ bài trong hàng đợi hiển thị:
  * Thumbnail nhỏ, tên bài, tên nghệ sĩ, thời lượng.
  * Nhãn lý do bắt cặp từ DJ (VD: `Giữ vibe chill`, `Bài quen thuộc`, `Khám phá mới`, `Đổi gió`).
  * Trạng thái sẵn sàng: chấm xanh báo hiệu **đã tạo sẵn audio lời dẫn DJ**.

---

## 7. Lộ Trình Triển Khai Từng Bước (Dành Cho Coding Agent)

Hãy thực hiện lần lượt theo 4 giai đoạn sau, kiểm thử chạy ổn định từng giai đoạn trước khi sang giai đoạn tiếp theo:

### Giai đoạn 1: Khởi tạo khung Backend & Kết nối Core
1. Tạo `requirements.txt` gồm: `flask`, `flask-cors`, `python-dotenv`, `google-genai`, `ytmusicapi`, `edge-tts`.
2. Xây dựng `backend/config.py`, `backend/tts_engine.py` (test sinh thử 1 file MP3 tiếng Việt và tiếng Anh), và `backend/music_resolver.py` (test tìm thử `videoId` của 3 bài hát qua `ytmusicapi`).
3. Xây dựng `backend/dj_engine.py` với prompt ép JSON Schema cho cặp chuyển tiếp `(from_track -> to_track)` và lớp Fallback mẫu câu khi không có API key hoặc lỗi mạng.

### Giai đoạn 2: Xây dựng `taste_store.py` & API `app.py`
1. Hoàn thiện lưu trữ JSON (`taste_db.json`, `history_cache.json`) cùng bộ lọc từ khóa 2 tầng cho file lịch sử Google Takeout.
2. Viết đầy đủ các endpoint trong `backend/app.py` (`/api/status`, `/api/config`, `/api/batch`, `/api/feedback`, `/api/import-history`, `/api/report-error`).
3. Cấu hình Flask phục vụ trực tiếp thư mục `frontend/` để người dùng chỉ cần chạy `python backend/app.py` và mở `http://127.0.0.1:5000`.

### Giai đoạn 3: Dựng Giao Diện 3 Cột & YouTube Player (`frontend/`)
1. Xây dựng `frontend/index.html` và `frontend/css/style.css` bám sát bố cục 3 cột Renaissance-Modern.
2. Viết `frontend/js/player.js` tích hợp YouTube IFrame API và vòng lặp `250ms` xử lý hạ âm lượng ở `7.5s` cuối, phát `<audio>` lời dẫn DJ và chuyển bài tiếp theo.
3. Xử lý bắt lỗi `onError` của YouTube Player để tự động nhảy bài và báo lỗi về backend.

### Giai đoạn 4: Tinh Chỉnh Trải Nghiệm & Đóng Gói
1. Kiểm tra cơ chế Prefetch ngầm khi hàng đợi còn `<= 2` bài để đảm bảo không bao giờ bị khựng nhạc.
2. Kiểm tra cơ chế tự dọn dẹp file MP3 cũ trong `frontend/static/dj_audio/`.
3. Viết `README.md` hoàn chỉnh với hướng dẫn lấy Gemini API key miễn phí, cách xuất Google Takeout và các lệnh chạy ứng dụng chỉ trong 3 bước.