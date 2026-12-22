# MedScore VN

Đúng 42 thang điểm và chỉ số lâm sàng của bản đang dùng trên GitHub Pages,
không thêm và không bớt. App chạy offline trên điện thoại, máy tính bảng và
máy tính, đơn vị SI mặc định, song ngữ thuật ngữ. Mỗi con số đi kèm một câu
nghĩa, việc làm ngay, mốc thời gian và điều phải kiểm trước khi làm; phần còn
lại mở ra khi có thời gian đọc. App không lưu dữ liệu người
bệnh: mỗi thang mở ra là trống, chỉ danh sách yêu thích và tab dùng lần trước nằm trên máy bạn.

| Chuyên khoa | Số thang |
|---|---|
| Tim mạch | 18 |
| Hô hấp | 4 |
| Nội tiết | 8 |
| Thận | 6 |
| Cấp cứu (NEWS2, qSOFA, GCS, ABCD²) | 4 |
| Tiêu hóa – Gan (Child–Pugh, MELD 3.0) | 2 |

## Nguyên tắc an toàn

App không điền số đo mặc định, nên không có kết quả nào hiện ra trước khi bạn
nhập đủ của người bệnh này. Ngoại lệ duy nhất là vùng nguy cơ của SCORE2,
mặc định vùng Cao theo khuyến cáo lipid Việt Nam 2024, ghi rõ ngay trên ô và
đổi được. Xóa trắng một ô là xóa thật, kết quả cũ bị rút
ngay. Giá trị ngoài khoảng sinh lý bị chặn tại ô kèm gợi ý nhầm đơn vị; giá
trị sinh lý được nhưng ngoài khoảng thang điểm được xây dựng để dùng thì app
nói rõ là không áp dụng được, thay vì ép số về giới hạn rồi đưa ra một con số
trông chính xác.

Mục không đánh giá được cũng không thành 0 một cách im lặng: Glasgow đặt nội
khí quản ghi VT và không có tổng. Các giới hạn của chính công thức, như trần
creatinine của MELD 3.0, hiện ra cho người đọc thay vì âm thầm sửa số. App hỗ
trợ quyết định; nó trình bày tiêu chí và mốc để bác sĩ quyết, không tự ra chỉ
định can thiệp hay ngừng chăm sóc.

## Dùng hằng ngày

- **Sáu tab chuyên khoa, không có tab Tất cả**: lưới 3 × 2 trên điện thoại,
  một hàng trên máy tính, kèm số lượng. Tìm kiếm nhanh hơn cuộn, nên tìm
  kiếm làm việc đó thay cho tab Tất cả. Mở app là vào thẳng chuyên khoa dùng
  lần trước; lần đầu thì vào Tim mạch, hoặc Yêu thích nếu bạn đã ghim vài
  thang.
- **Ô tìm hiện sẵn trong thanh dính, ngôi sao ở hàng trên cùng**. Tìm kiếm luôn quét cả 42 thang,
  bất kể bạn đang ở chuyên khoa nào hay ở Yêu thích, và ô nhập nằm trong
  thanh dính nên chữ đang tìm không bị giấu mất khi cuộn. Đóng tìm kiếm là
  quay về đúng chỗ đang đứng trước đó. Trên máy tính, phím `/` mở tìm kiếm
  và Esc đóng nó. Ngôi sao mở danh sách thang đã ghim, kèm số lượng.
- Mỗi tab, mỗi gói và mỗi thang điểm có địa chỉ riêng trong URL (ví dụ
  `#/tab/acute`, `#/calc/gcs`), nên nút quay lại của trình duyệt làm việc
  đúng và chia sẻ được đường dẫn thẳng tới một tab. Đường dẫn cũ `#/tab/all`
  vẫn mở được, nó rơi về chuyên khoa dùng lần trước.
- **Lối tắt tình huống**: đau ngực, rung nhĩ, nhiễm khuẩn huyết, suy hô hấp,
  thận, xơ gan và nghi đột quỵ. Gói không giữ dữ liệu, mỗi thang nhập độc lập.
- **Chép ngắn** là một đoạn cho diễn biến; **chép đầy đủ** giữ mọi thông số,
  điểm thành phần, chiến lược, nguồn, phiên bản và thời điểm. Có bản in/PDF.
  Dấu phiên bản nằm ở trang chủ, và app báo một dòng khi có bản mới thay vì tự
  tải lại giữa lúc đang nhập dở.
- Mỗi thang có mục khi nào dùng, giới hạn, cách tính và nguồn gốc ngay trong
  màn hình tính, vì thông tin an toàn phải dễ thấy lúc đang tính.

## Học tập

Nút quyển sách ở hàng trên cùng mở thư viện học; đó là nơi duy nhất để duyệt
phần học, nên trang chủ không dài thêm chút nào. Trong màn hình tính, nút
"Học thêm về thang này" nằm trong thẻ thông tin phía sau phần nhập liệu, nên phần học không chen vào
đường cấp cứu. Đang tính dở mà bấm sang bài học rồi quay lại bằng nút của trình
duyệt thì số đã nhập và vị trí cuộn còn nguyên, kể cả sau vài liên kết chéo.
Chỗ cất tạm đó chỉ sống trong bộ nhớ cho chuyến đi học ấy: về trang chủ hay
mở thang khác là nó bị bỏ, nên mở thang từ trang chủ vẫn trống như cũ.

**Bảy chuỗi quyết định** đứng đầu thư viện: rung nhĩ, hội chứng vành cấp,
thuyên tắc huyết khối, suy tim, nhiễm khuẩn nặng, bệnh thận và phòng ngừa
tim mạch. Mỗi chuỗi là một sơ đồ dọc theo đúng thứ tự
câu hỏi nảy ra, trong đó những bước app không có — điện tâm đồ, CT, lactate,
hô hấp ký — mang nền xám, viền đứt và nhãn "Ngoài app". Sau sơ đồ là phần biến
dùng chung (vì sao ba thang cùng cao thường là một sinh lý xấu được đếm ba
lần), các bất đồng điển hình kèm câu hỏi nên hỏi tiếp, và mảnh còn thiếu.

**42 bài học**, đúng một bài cho mỗi thang, mỗi bài một khung cố định: thang này thật ra đo gì, ra đời từ
đâu, nó gánh được quyết định nào, cách đọc con số, so với thang gần nhất, nó
đứng cùng các thang khác ra sao, chỗ hay sai, một ví dụ có số thật và nguồn.
Liên kết chéo trong văn bản đi thẳng tới bài của thang kia, và cuối bài có các
chuỗi chứa thang đó.

Phần học là `js/learn.js` và được tải lười ở
lần đầu bạn mở nó, vì nó lớn hơn toàn bộ phần tính cộng lại. Service worker
vẫn cache nó từ lúc cài, nên đọc offline được như tính offline.

## Đưa lên GitHub Pages

1. Tạo repository mới trên GitHub, ví dụ `medscore-vn`, để trống (không thêm
   README sẵn).
2. Trong thư mục này:

   ```bash
   git init
   git add .
   git commit -m "MedScore VN: 42 thang điểm, offline"
   git branch -M main
   git remote add origin https://github.com/<tên-của-bạn>/medscore-vn.git
   git push -u origin main
   ```

3. Trên GitHub vào **Settings → Pages**, mục *Build and deployment* chọn
   **Deploy from a branch**, nhánh `main`, thư mục `/ (root)`, rồi Save.
4. Sau một hai phút app ở `https://<tên-của-bạn>.github.io/medscore-vn/`.
   Mở bằng điện thoại một lần khi có mạng, rồi "Thêm vào màn hình chính" để
   dùng như app và mở được offline.

Mọi đường dẫn trong app đều tương đối, nên nó chạy đúng cả ở thư mục con của
GitHub Pages lẫn khi mở thẳng `index.html` trên máy. Riêng service worker cần
http/https, nên bản mở bằng `file://` chạy được nhưng không cài thành app.

**Mỗi lần phát hành bản mới, hãy đổi chuỗi `CACHE` trong `sw.js`.** Nếu quên,
điện thoại người dùng có thể giữ bản cũ trong cache.

## Cấu trúc

```
index.html          khung giao diện
css/app.css         toàn bộ kiểu dáng, gồm bản in
js/logic.js         thang điểm, kiểm tra nhập liệu, gói, văn bản hồ sơ
                    (logic thuần: không DOM, không localStorage)
js/app.js           giao diện, điều hướng theo hash, yêu thích, PWA
js/chien-luoc/*.js  diễn giải và chiến lược sau điểm, thiếu file vẫn chạy
js/learn.js         42 bài học và 7 chuỗi quyết định, tải lười khi mở phần học
sw.js               cache offline
manifest.json       thông tin cài app
assets/             biểu tượng
tests/run-tests.js  kiểm thử bằng Node thuần
docs/moc-khuyen-cao.md  mốc và nguồn của lần rà soát trước, gồm cả thang nay không còn trong app
```

## Kiểm thử

```bash
node tests/run-tests.js
```

Không cần cài gói nào. Mỗi ca ghi nguồn đối chiếu: tính tay độc lập từ công
thức hoặc bảng gốc, biểu đồ đã công bố, hoặc ví dụ trong bài gốc. Kết quả kỳ
vọng viết cứng trong file test, nên test sẽ thất bại nếu công thức lệch.

## Giới hạn cần biết

- Bốn vùng hiệu chuẩn của SCORE2 và SCORE2-Diabetes là của châu Âu; Việt Nam
  không có vùng chính thức. Vùng Cao chỉ là mặc định theo khuyến cáo lipid
  Việt Nam 2024, không phải hiệu chuẩn cho Việt Nam.
- Các hội bất đồng ở vài chỗ và app ghi rõ thay vì chọn im lặng: GOLD 2026 so
  với Bộ Y tế COPD 2023 (ABCD) và ERS/ATS (LLN), PSI của ATS/IDSA so với
  CURB-65 của NICE, pc-ASPECTS 6 theo AHA so với ESO.
- Suy hô hấp cấp là danh sách khí máu và dấu hiệu theo 1493/QĐ-BYT 2015, không
  phải thang điểm: văn bản mô tả nặng và nguy kịch bằng chữ nên app không phân
  độ tự động.
- Một số bảng chưa tiếp cận được văn bản gốc (SCAI 2026 chi tiết, hạng A–E
  thuyên tắc phổi, NT-proBNP theo tuổi, hiệu đính Stroke 2026), nên app không
  in con số cho chúng.
- Anion gap phụ thuộc máy xét nghiệm. Thang khí máu cho bạn đặt tâm của phòng
  xét nghiệm mình; delta dùng con số đó.
- Hướng dẫn đột quỵ Bộ Y tế là 5331/QĐ-BYT 2020, nên các mốc AHA/ASA 2026 trong
  app không được ghi là theo Bộ Y tế.

Bảng đầy đủ cho từng thang nằm ở
[docs/moc-khuyen-cao.md](docs/moc-khuyen-cao.md).

Xem [CHANGELOG.md](CHANGELOG.md) để biết từng thay đổi và các lỗi đã sửa.

## APK Android

`medscore-vn.apk` ở gốc repo là cùng bản web này đóng trong vỏ WebView, và
nó **không xin quyền nào, kể cả mạng**. Hệ điều hành vì thế không cho app
mở kết nối, nên app chạy y hệt nhau khi mất sóng và số liệu không có đường
rời khỏi máy. Liên kết DOI của bài gốc là thứ duy nhất mở ra ngoài, bằng
trình duyệt hệ thống, khi bạn thật sự bấm vào nó.

Bản 2.3.0 (versionCode 5) ký bằng khóa mới vì khóa debug của APK 2.2 cũ
không còn. Android không cho cài đè khi chữ ký khác nhau, nên hãy gỡ bản cũ
trước rồi cài bản này; danh sách yêu thích trong APK cũ sẽ mất theo, còn bản
trên GitHub Pages thì không liên quan. Các bản sau dùng lại khóa này và cài
đè bình thường.
