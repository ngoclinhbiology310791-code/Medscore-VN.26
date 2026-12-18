# MedScore VN

58 thang điểm và chỉ số lâm sàng cho bác sĩ nội khoa, dùng offline trên điện
thoại, đơn vị SI mặc định, song ngữ thuật ngữ. App không lưu dữ liệu người
bệnh: mỗi thang mở ra là trống, chỉ danh sách yêu thích và tab dùng lần trước nằm trên máy bạn.

| Chuyên khoa | Số thang |
|---|---|
| Tim mạch | 18 |
| Hô hấp | 8 |
| Nội tiết | 9 |
| Thận | 7 |
| Hồi sức – Cấp cứu (NEWS2, qSOFA, SOFA gốc, SOFA-2, khí máu động mạch) | 5 |
| Đột quỵ – Thần kinh (NIHSS, GCS, RACE, LAMS, ASPECTS, pc-ASPECTS, ABCD², mRS, ICH Score + ABC/2, Hunt & Hess, WFNS) | 11 |

## Nguyên tắc an toàn

App không điền số đo mặc định, nên không có kết quả nào hiện ra trước khi bạn
nhập đủ của người bệnh này. Ngoại lệ duy nhất là vùng nguy cơ của SCORE2,
mặc định vùng Cao theo khuyến cáo lipid Việt Nam 2024, ghi rõ ngay trên ô và
đổi được. Xóa trắng một ô là xóa thật, kết quả cũ bị rút
ngay. Giá trị ngoài khoảng sinh lý bị chặn tại ô kèm gợi ý nhầm đơn vị; giá
trị sinh lý được nhưng ngoài khoảng thang điểm được xây dựng để dùng thì app
nói rõ là không áp dụng được, thay vì ép số về giới hạn rồi đưa ra một con số
trông chính xác.

Mục không đánh giá được cũng không thành 0 một cách im lặng: NIHSS ghi UN,
Glasgow đặt nội khí quản ghi VT và không có tổng. App chấm điểm và sàng lọc;
nó không tự ra chỉ định tiêu sợi huyết, lấy huyết khối hay ngừng chăm sóc.

## Dùng hằng ngày

- **Sáu tab chuyên khoa, không có tab Tất cả**: lưới 3 × 2 trên điện thoại,
  một hàng trên máy tính, kèm số lượng. Không ai cuộn thật 58 thẻ, nên tìm
  kiếm làm việc đó thay cho tab Tất cả. Mở app là vào thẳng chuyên khoa dùng
  lần trước; lần đầu thì vào Tim mạch, hoặc Yêu thích nếu bạn đã ghim vài
  thang.
- **Kính lúp và ngôi sao ở hàng trên cùng**. Tìm kiếm luôn quét cả 58 thang,
  bất kể bạn đang ở chuyên khoa nào hay ở Yêu thích, và ô nhập nằm trong
  thanh dính nên chữ đang tìm không bị giấu mất khi cuộn. Đóng tìm kiếm là
  quay về đúng chỗ đang đứng trước đó. Trên máy tính, phím `/` mở tìm kiếm
  và Esc đóng nó. Ngôi sao mở danh sách thang đã ghim, kèm số lượng.
- Mỗi tab, mỗi gói và mỗi thang điểm có địa chỉ riêng trong URL (ví dụ
  `#/tab/neuro`, `#/calc/nihss`), nên nút quay lại của trình duyệt làm việc
  đúng và chia sẻ được đường dẫn thẳng tới một tab. Đường dẫn cũ `#/tab/all`
  vẫn mở được, nó rơi về chuyên khoa dùng lần trước.
- **Lối tắt tình huống**: rung nhĩ, bệnh thận mạn, COPD, đột quỵ cấp, nhiễm
  khuẩn và đau ngực, xếp cùng thứ tự với chuỗi quyết định tương ứng. Đây chỉ
  là nhóm thang hay dùng cùng nhau; gói không giữ dữ liệu, mỗi thang trong gói
  bạn nhập độc lập.
- **Sao chép cho hồ sơ** gồm thông số đã nhập kèm đơn vị, điểm thành phần,
  kết quả, phiên giải, nguồn và thời điểm. Có bản in/PDF.
- Mỗi thang có mục khi nào dùng, giới hạn, cách tính và nguồn gốc ngay trong
  màn hình tính, vì thông tin an toàn phải dễ thấy lúc đang tính.

## Học tập

Nút quyển sách ở hàng trên cùng mở thư viện học; đó là nơi duy nhất để duyệt
phần học, nên trang chủ không dài thêm chút nào. Trong màn hình tính, nút
"Học thêm về thang này" nằm trong thẻ thông tin, dùng chung hàng với thanh
tiến độ. Đang tính dở mà bấm sang bài học rồi quay lại bằng nút của trình
duyệt thì số đã nhập và vị trí cuộn còn nguyên, kể cả sau vài liên kết chéo.
Chỗ cất tạm đó chỉ sống trong bộ nhớ cho chuyến đi học ấy: về trang chủ hay
mở thang khác là nó bị bỏ, nên mở thang từ trang chủ vẫn trống như cũ.

**Mười một chuỗi quyết định** đứng đầu thư viện: rung nhĩ, hội chứng vành
cấp, thuyên tắc huyết khối, suy tim, đột quỵ thiếu máu não cấp, xuất huyết
não và dưới nhện, nhiễm khuẩn nặng, bệnh thận, COPD và viêm phổi, phòng ngừa
tim mạch, toan kiềm và điện giải. Mỗi chuỗi là một sơ đồ dọc theo đúng thứ tự
câu hỏi nảy ra, trong đó những bước app không có — điện tâm đồ, CT, lactate,
hô hấp ký — mang nền xám, viền đứt và nhãn "Ngoài app". Sau sơ đồ là phần biến
dùng chung (vì sao ba thang cùng cao thường là một sinh lý xấu được đếm ba
lần), các bất đồng điển hình kèm câu hỏi nên hỏi tiếp, và mảnh còn thiếu.

**58 bài học**, mỗi bài một khung cố định: thang này thật ra đo gì, ra đời từ
đâu, nó gánh được quyết định nào, cách đọc con số, so với thang gần nhất, nó
đứng cùng các thang khác ra sao, chỗ hay sai, một ví dụ có số thật và nguồn.
Liên kết chéo trong văn bản đi thẳng tới bài của thang kia, và cuối bài có các
chuỗi chứa thang đó.

Phần học là `js/learn.js` (400 KB, khoảng 118 KB sau nén) và được tải lười ở
lần đầu bạn mở nó, vì nó lớn hơn toàn bộ phần tính cộng lại. Service worker
vẫn cache nó từ lúc cài, nên đọc offline được như tính offline.

## Đưa lên GitHub Pages

1. Tạo repository mới trên GitHub, ví dụ `medscore-vn`, để trống (không thêm
   README sẵn).
2. Trong thư mục này:

   ```bash
   git init
   git add .
   git commit -m "MedScore VN: 58 thang điểm, offline"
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
js/learn.js         58 bài học và 11 chuỗi quyết định, tải lười khi mở phần học
sw.js               cache offline
manifest.json       thông tin cài app
assets/             biểu tượng
tests/run-tests.js  kiểm thử bằng Node thuần
docs/moc-khuyen-cao.md  mốc, nguồn và lý do giữ/đổi cho 58 thang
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
