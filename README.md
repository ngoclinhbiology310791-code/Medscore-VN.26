# MedScore VN

57 thang điểm và chỉ số lâm sàng cho bác sĩ nội khoa, dùng offline trên điện
thoại, đơn vị SI mặc định, song ngữ thuật ngữ. Dữ liệu phiên bệnh nhân và lịch
sử chỉ nằm trên máy của bạn.

| Chuyên khoa | Số thang |
|---|---|
| Tim mạch | 18 |
| Hô hấp | 8 |
| Nội tiết | 9 |
| Thận | 7 |
| Hồi sức – Cấp cứu (NEWS2, qSOFA, SOFA, khí máu động mạch) | 4 |
| Đột quỵ – Thần kinh (NIHSS, GCS, RACE, LAMS, ASPECTS, pc-ASPECTS, ABCD², mRS, ICH Score + ABC/2, Hunt & Hess, WFNS) | 11 |

## Nguyên tắc an toàn

App không điền số mặc định, nên không có kết quả nào hiện ra trước khi bạn
nhập đủ của người bệnh này. Xóa trắng một ô là xóa thật, kết quả cũ bị rút
ngay. Giá trị ngoài khoảng sinh lý bị chặn tại ô kèm gợi ý nhầm đơn vị; giá
trị sinh lý được nhưng ngoài khoảng thang điểm được xây dựng để dùng thì app
nói rõ là không áp dụng được, thay vì ép số về giới hạn rồi đưa ra một con số
trông chính xác.

Mục không đánh giá được cũng không thành 0 một cách im lặng: NIHSS ghi UN,
Glasgow đặt nội khí quản ghi VT và không có tổng. App chấm điểm và sàng lọc;
nó không tự ra chỉ định tiêu sợi huyết, lấy huyết khối hay ngừng chăm sóc.

## Dùng hằng ngày

- **Phiên bệnh nhân** không cần tên: tuổi, giới, cân nặng, chiều cao, huyết
  áp, nhịp tim, creatinine và đường huyết nhập một lần rồi tự đi theo mọi
  thang điểm. eGFR, GCS và MAP đã tính cũng tự điền sang thang cần chúng.
  Phiên tự xóa sau 30 phút không hoạt động, hoặc khi bấm "Bệnh nhân mới".
- **Gói tình huống**: rung nhĩ, bệnh thận mạn, COPD, đột quỵ cấp, nhiễm
  khuẩn/suy cơ quan và hội chứng vành cấp. Chuyển thang trong gói không mất
  dữ liệu, kết quả đã tính hiện tóm tắt và sao chép được cả gói.
- **Sao chép cho hồ sơ** gồm thông số đã nhập kèm đơn vị, điểm thành phần,
  kết quả, phiên giải, nguồn và thời điểm. Có lịch sử trên máy và bản in/PDF.
- Mỗi thang có mục khi nào dùng, giới hạn, cách tính và nguồn gốc.

## Đưa lên GitHub Pages

1. Tạo repository mới trên GitHub, ví dụ `medscore-vn`, để trống (không thêm
   README sẵn).
2. Trong thư mục này:

   ```bash
   git init
   git add .
   git commit -m "MedScore VN: 57 thang điểm, phiên bệnh nhân, offline"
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
js/app.js           giao diện, phiên, lịch sử, PWA
sw.js               cache offline
manifest.json       thông tin cài app
assets/             biểu tượng
tests/run-tests.js  kiểm thử bằng Node thuần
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
  không có vùng chính thức, nên con số tuyệt đối chỉ để tham khảo.
- Logic nhóm E của COPD vẫn theo GOLD 2025, vì GOLD 2026 đã điều chỉnh tiêu
  chí quanh một đợt cấp vừa và bản này chưa đối chiếu được hình đầy đủ của
  bản 2026. Nhãn trong app ghi đúng điều đó.
- Bảng phân độ suy hô hấp cấp chưa xác minh được văn bản gốc, nên app không
  còn gắn nhãn Bộ Y tế cho nó.
- Anion gap phụ thuộc máy xét nghiệm. Thang khí máu cho bạn đặt tâm của phòng
  xét nghiệm mình; delta dùng con số đó.
- Mốc điều trị đột quỵ đối chiếu văn bản AHA/ASA 2026 và ESO, chưa đối chiếu
  khuyến cáo Việt Nam hiện hành.

Xem [CHANGELOG.md](CHANGELOG.md) để biết từng thay đổi và các lỗi đã sửa.
