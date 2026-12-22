# Thay đổi

## 22/12/2026 — Bản 2.3.0: đúng 42 thang đang dùng, giao diện giữa ca

- Số 2.3.0 là để vượt APK 2.2 (versionCode 4) của bản điền sẵn số từng nằm
  trên repo, chứ không phải ba bản bị bỏ qua. APK mới mang cùng tên gói
  `vn.linh.medscore`, versionCode 5, nhưng ký bằng khóa khác vì khóa debug
  của bản cũ không còn, nên phải gỡ bản cũ trước khi cài. APK không xin
  quyền nào, kể cả mạng.

- Danh sách quay về đúng 42 thang và sáu chuyên khoa của bản trên GitHub
  Pages, gồm Child–Pugh và MELD 3.0 đưa vào theo cùng chuẩn an toàn. Các mục
  phía dưới ghi lại nhánh 58 thang; nó không phải danh sách của bản này, và
  kiểm thử khóa chặt từng id để không thang nào lọt trở lại.
- Ô tìm hiện sẵn và Enter mở kết quả đầu, một hàng cho một thang, ô nhập lên
  đầu màn tính, mọi lựa chọn thành nút chạm thẳng, thanh dưới đưa tới mục còn
  thiếu hoặc việc làm ngay. Máy tính bảng dùng hai cột, có chế độ đêm, dấu
  phiên bản và thông báo bản mới.
- Kết quả đọc theo lớp: con số, nghĩa, việc làm ngay, mốc và điều phải kiểm ở
  lớp đầu; bước tiếp theo, giới hạn và điểm thành phần mở ra khi cần.

## 19/12/2026 — Cập nhật mốc khuyến cáo: SOFA-2 và thang thứ 58

- **SOFA-2 vào tab hồi sức**, nâng app lên 58 thang và 58 bài học. Sáu ô chọn
  mức cơ quan mang mô tả chính xác (sảng, P/F/S/F/ECMO, norepinephrin+epinephrin
  theo base, dopamin, hỗ trợ cơ học, thay thế thận), kèm chú thích mức cao nhất
  24 giờ, quy đổi base/bitartrate, GCS trước an thần và trần điều trị theo MAP.
  SOFA gốc vẫn gánh định nghĩa Sepsis-3; app không kết luận nhiễm khuẩn huyết
  từ SOFA-2, không in phần trăm tử vong hay dải màu điều trị. Chuỗi nhiễm khuẩn
  nay đi NEWS2, SOFA gốc cho định nghĩa, rồi SOFA-2 cho quỹ đạo, theo SSC 2026.
- **Các mốc đổi thật:** thẩm thấu hiệu quả >300 hoặc toàn phần >320
  (ADA/EASD 2024); GOLD 2026 với một đợt cấp vừa hoặc nặng đã là nhóm E, CAT
  thành CAAT; S/F nặng ≤148, phân dải trước làm tròn và chỉ khi SpO₂ ≤97%;
  MAP theo bối cảnh với khoảng 60–65 ở tuổi ≥65 trong sốc nhiễm khuẩn; QTc
  ≥450/460 ms kèm cả Bazett lẫn Fridericia; ACT 16–19/5–15; KFRE theo mốc
  KDIGO 2024 thay dải tự đặt; tần suất theo dõi CKD theo từng ô G–A; SCORE2
  mặc định vùng Cao và tách mục tiêu LDL-C khỏi ngưỡng thuốc; đường huyết theo
  bối cảnh ADA 2026; FINDRISC ModAsian mặc định; levothyroxine bỏ nhân 1,25
  thai kỳ; eGFR thêm cystatin C tùy chọn; CURB-65 bỏ luật ICU từ 4 điểm.
- **Bỏ những thứ văn bản gốc không có:** bảng ba mức suy hô hấp cấp không nằm
  trong 1493/QĐ-BYT 2015 nên màn hình nay là khí máu đối chiếu danh sách dấu
  hiệu định tính, không phân độ tự động; canxi hiệu chỉnh thành công cụ
  học/đối chiếu theo IOF/IFCC/EFLM 2026; các dải màu và năm giả kiểu
  "2024/2026" bị gỡ, thay bằng bản hiện hành thật (ESC rung nhĩ 2024, vành cấp
  ESC 2023 + ACC/AHA 2025, KDIGO CKD 2024, AKI 2012, SSC 2026, GINA/GOLD/ADA
  2026, ESC suy tim 2026, đột quỵ AHA/ASA 2026 với bất đồng ESO ghi rõ).
- `docs/moc-khuyen-cao.md` ghi mốc, nguồn, lý do giữ hay đổi cho đủ 58 thang,
  bất đồng giữa các hội, và những bảng chưa tiếp cận được văn bản gốc mà app cố
  ý không in con số. Bộ kiểm thử lên 222 ca với ca ở hai phía các mốc mới;
  `CACHE` lên `medscore-vn-v7-2026-12-19`.

## 19/12/2026 — Phần học tập: 57 bài và mười một chuỗi quyết định

- Trang chủ chỉ thêm đúng một nút quyển sách ở hàng trên cùng, cạnh ngôi sao
  và kính lúp; không lưới thẻ, không mục dài nào khác. Đo thật ở 390×844 thì
  đầu trang vẫn 64px, thanh dính 121px, thẻ đầu tiên vẫn ở 343px và cả trang
  vẫn 4082px, không đổi một pixel. Trên máy tính cũng vậy (309px và 1647px).
  Dòng phụ dưới tên app rút thành "57 thang điểm • Anh – Việt" để ba nút vừa
  một hàng trên điện thoại.
- Thư viện học (`#/learn`) là nơi duy nhất duyệt phần học: mười một chuỗi
  quyết định lên trước, rồi 57 bài theo chuyên khoa dạng danh sách gọn. Mỗi
  chuỗi (`#/chain/<id>`) là sơ đồ dọc thuần HTML/CSS, mỗi bước nói câu hỏi nó
  trả lời kèm ghi chú; bước có thang trong app có nút Tính và Học riêng, bước
  ngoài app mang nền xám, viền đứt, số rỗng và nhãn "Ngoài app" để thấy ngay
  app thiếu mảnh nào. Sau sơ đồ là biến dùng chung, bất đồng điển hình, mảnh
  còn thiếu và nguồn.
- Bài học của từng thang (`#/learn/<id>`) vào từ nút "Học thêm về thang này"
  trong thẻ thông tin, dùng chung hàng với thanh tiến độ, nên ô nhập đầu tiên
  chỉ xuống thêm 18px trên điện thoại (eGFR 274 → 292, NIHSS 321 → 339). Mục
  "Khi nào dùng, giới hạn..." vẫn ở nguyên chỗ. Trang đọc dùng chữ 17px, cột
  tối đa 700px trên máy tính, chỗ hay sai thành danh sách, ví dụ tách khối
  riêng, nguồn ở cuối, kèm các chuỗi chứa thang đó, nút Tính thang này và lối
  sang thang cùng chuyên khoa.
- Đang tính dở mà sang bài học rồi quay lại bằng nút trình duyệt thì số đã
  nhập, lựa chọn, kết quả và vị trí cuộn còn nguyên, kể cả sau vài liên kết
  chéo và cả khi đang ở trong gói tình huống. Chỗ cất tạm chỉ ở bộ nhớ và bị
  bỏ khi về trang chủ hay mở thang khác, nên mở thang từ trang chủ vẫn trống.
  Không có gì xuống localStorage ngoài yêu thích và tab dùng lần trước.
- `js/learn.js` nặng 375 KB (111 KB sau nén), lớn hơn phần tính cộng lại, nên
  nó được tải lười. Đo trên mạng giả lập 400 kbps không nén: mở app mất 7,1
  giây khi tải lười và 14,3 giây nếu nạp ngay. Service worker vẫn đưa nó vào
  cache CORE lúc cài, và bản kiểm tra tắt mạng thật mở được thư viện cùng
  chuỗi toan kiềm. `CACHE` lên `medscore-vn-v6-2026-12-19`.
- Gói tình huống khớp lại với chuỗi, không thêm gói mới: rung nhĩ thêm mEHRA;
  đau ngực đưa Killip lên trước GRACE vì Killip là biến đầu vào của GRACE, và
  thêm SCAI; đột quỵ cấp thêm tầng trước viện RACE cùng LAMS, ghi rõ chọn một
  theo quy trình địa phương; bệnh thận thêm KDIGO AKI cho lúc creatinine đang
  động; COPD xếp mMRC và CAT trước GOLD.
- Sửa trích dẫn, không đụng công thức: TIMI STEMI là Morrow, Circulation 2000
  chứ không phải 2001; bài protein huyết thanh của Figge là J Lab Clin Med
  1991, còn bài anion gap và albumin là Crit Care Med 1998, trước đây hai
  chỗ này ghép sai tạp chí với năm. Mục thông tin và câu kết quả của áp lực
  thẩm thấu nay nói rõ đồng thuận ADA/EASD 2024 coi hiệu quả trên 300 hoặc
  toàn phần trên 320 là tăng thẩm thấu, trong khi app vẫn gắn cờ trên 320;
  ngưỡng chưa đổi và chờ người dùng quyết định.
- Rà soát chéo toàn bộ nội dung trước khi ghép: đủ 57 id khớp app, không bài
  rỗng hay trùng nguyên văn, 538 liên kết chéo render ra đều trỏ tới thang có
  thật, mọi bước chuỗi hợp lệ, không HTML lọt vào văn bản. Những chỗ đã sửa
  khi rà: chuỗi vành cấp xếp Killip sau GRACE trong khi chính ghi chú của nó
  bảo chấm trước; bước thẩm thấu trong chuỗi toan kiềm nhắc mốc 320 mà bỏ mất
  đồng thuận 2024, và để lọt mã `osm_ag` vào văn bản; mười một ví dụ thần kinh
  viết "hàm calc"; SpO2, PaCO2, FEV1 và dấu ngoặc kép thẳng được chuẩn hóa.
- Kiểm tra bằng trình duyệt thật ở 390×844 và 1280×800, gồm quét đủ 68 đường
  dẫn học tập, bấm liên kết chéo thật, đi học giữa chừng rồi quay lại và tới
  bằng nút trình duyệt, mở thẳng bằng hash của bài và chuỗi, hash lạ, và tắt
  mạng hẳn. Không tràn ngang, không vùng chạm dưới 44px ngoài liên kết trong
  câu văn, console sạch, 160/160 tests đạt.

## 19/12/2026 — Bỏ tab Tất cả, tìm kiếm thu thành kính lúp

- Không còn tab Tất cả. Danh sách 57 thẻ chẳng ai cuộn thật, mà tìm kiếm nay
  quét cả 57 thang nên nó làm đúng việc của tab đó. Còn sáu tab chuyên khoa
  trong lưới 3 × 2 trên điện thoại, một hàng trên máy tính.
- Tìm kiếm và Yêu thích thu thành nút kính lúp và nút ngôi sao ở hàng trên
  cùng. Bấm kính lúp thì ô nhập mở ra trong thanh dính và lấy tiêu điểm ngay,
  nên chữ đang tìm không bao giờ bị giấu mất khi cuộn xem kết quả. Đang tìm
  thì không tab nào được tô sáng, vì kết quả thuộc mọi chuyên khoa; xóa chữ
  hay bấm Đóng là về đúng tab và đúng vị trí cuộn trước đó. Phím `/` mở tìm
  kiếm trên máy tính, Esc đóng, và phím tắt chỉ chạy ở trang chủ nên nó không
  cướp phím của ô nhập trong màn hình tính.
- Thanh dính trên điện thoại xuống từ 177px còn 121px (máy tính 127 → 71px),
  và thẻ đầu tiên lên từ 487px còn 343px tính từ đỉnh màn hình. Lối tắt tình
  huống nay hiện ở mọi chuyên khoa nên nó thành một hàng vuốt ngang thay vì
  ba hàng xuống dòng.
- Mở app vào chuyên khoa dùng lần trước. Chưa có lần trước thì Tim mạch, trừ
  khi đã ghim vài thang thì vào Yêu thích. Đường dẫn cũ `#/tab/all` rơi về
  chỗ đó và tự sửa địa chỉ trên thanh URL, không trắng trang.
- Kiểm tra bằng trình duyệt thật ở 390×844 và 1280×800: mở lần đầu, mở lại
  sau khi đổi tab, đủ sáu tab (18/8/9/7/4/11), yêu thích trống và có dữ liệu,
  tìm "nihss" khi đang ở Tim mạch, tìm không dấu, tìm không có kết quả, xóa
  và đóng tìm kiếm, quay lại/tới, `#/tab/all` cũ, phím `/` và Esc. Không
  tràn ngang, không vùng chạm dưới 44px, console sạch, 160/160 tests đạt.
  Không chạm logic lâm sàng.

## 19/12/2026 — Bỏ phiên bệnh nhân và lịch sử, tab thấy hết

Người dùng test rồi chê phiên bệnh nhân phiền, và nói bấm tab như bị lỗi. Cả
hai đều có lý do thật, tái hiện được bằng trình duyệt:

- Hàng tab cũ rộng 984px trong khung 362px, nên Hồi sức và Đột quỵ nằm ngoài
  màn hình mà không có gì cho biết là vuốt được. Bấm tab khi đang cuộn sâu thì
  vị trí cuộn không đổi, màn hình rơi vào cuối danh sách mới. Tìm kiếm cũ vẫn
  dính vào tab mới, nên tìm "nihss" rồi bấm Đột quỵ chỉ ra một thẻ, còn tab
  Yêu thích trống thì báo "không tìm thấy" như lỗi. App cũng không có địa chỉ
  nào, bấm quay lại của trình duyệt là rời khỏi app.
- Nay tám tab nằm trong lưới 4 × 2 trên điện thoại (một hàng trên máy tính),
  nhãn ngắn kèm số lượng. Bấm tab xóa tìm kiếm đang dở và đưa về đầu danh
  sách. Ô tìm chỉ tìm trong tab đang mở và nói rõ điều đó, kèm nút "Tìm trong
  tất cả". Tab, gói và thang điểm đều có địa chỉ riêng trong hash
  (`#/tab/neuro`, `#/calc/nihss`, `#/bundle/stroke/nihss`); quay lại từ một
  thang thì về đúng tab và đúng vị trí cuộn cũ.
- Xóa hẳn phiên bệnh nhân, bệnh nhân mới, tự xóa 30 phút, số đo dùng chung,
  giá trị tự điền và lịch sử, cùng code và CSS của chúng. App tự dọn khóa
  localStorage cũ khi mở; chỉ yêu thích còn được lưu. Mỗi thang đứng độc lập
  và mở ra là trống. Gói tình huống thu thành một hàng nút lối tắt nhỏ, không
  giữ dữ liệu hay tóm tắt nữa. Sao chép hồ sơ và in/PDF giữ nguyên.
- Kiểm tra bằng trình duyệt thật ở 390×844 và 1280×800: bấm lần lượt tám tab
  (57/0/18/8/9/7/4/11), bấm khi cuộn sâu, bấm nhanh liên tiếp, bấm lại tab
  đang chọn, tìm kiếm chéo tab, ghim và bỏ ghim yêu thích, quay lại/tới bằng
  nút của trình duyệt qua trang chủ, tab, thang điểm và gói. Không tràn
  ngang, không vùng chạm dưới 44px, console sạch, 160/160 tests đạt.

## 19/12/2026 — Giao diện gọn sau khi render thật

- Chỉ ô tìm và tab chuyên khoa mới dính khi cuộn (131px thay vì đầu trang 431px trên điện thoại); tab một hàng cuộn ngang, ba nút công cụ một hàng, và bấm tab thì thẻ hiện ngay thay vì nằm sau lưới gói tình huống.
- Sửa lỗi nặng nhất: panel phiên bệnh nhân từng rộng 723px trong khung 360px nên không nhập được trên điện thoại; đồng thời `overflow-x:hidden` từng phá mọi thanh sticky, nên thanh trên và điều hướng gói cũng không dính. Nay 22 màn hình ở 390×844 và 1280×800 đều không tràn ngang, không vùng chạm dưới 44px, 160/160 tests đạt.

## 18/12/2026 — 57 thang điểm, phiên bệnh nhân, an toàn nhập liệu

### Thang điểm mới

Hồi sức – Cấp cứu nội: NEWS2 (đủ hai thang SpO₂, điểm đỏ đơn thông số giữ
riêng, chặn trẻ dưới 16 và thai kỳ), qSOFA (kèm cảnh báo độ nhạy của SSC
2021), SOFA gốc 1996 đủ sáu cơ quan và phân tích khí máu động mạch theo Berend
2014 — nhất quán nội tại, rối loạn nguyên phát kể cả khi pH bình thường, bù
trừ kỳ vọng, anion gap hiệu chỉnh albumin, delta gap/ratio và A–a.

Đột quỵ – Thần kinh: NIHSS 15 dòng có UN, GCS có VT/NT, RACE, LAMS, ASPECTS,
pc-ASPECTS, ABCD², mRS nền và hiện tại tách riêng, ICH Score kèm ABC/2,
Hunt & Hess và WFNS.

Mốc AHA/ASA 2026 đã đối chiếu văn bản gốc (*Stroke* 2026;57:e316–e436). Tắc
thân nền NIHSS ≥ 10 trong 24 giờ là đúng nhưng phải kèm mRS nền 0–1 và
pc-ASPECTS ≥ 6; lõi lớn ASPECTS 3–5 cũng đúng, và guideline còn cho ASPECTS
0–2 ở cấp COR 2a trong điều kiện chọn lọc. Hai điều app cố ý **không** lập
trình: ngưỡng NIHSS để tiêu sợi huyết, vì guideline xét khiếm khuyết gây tàn
phế chứ không xét điểm; và luật nhập viện theo ABCD², vì không xác minh được
ngưỡng như vậy còn ESO 2021 thì khuyến cáo không phân loại chỉ bằng điểm.

### An toàn nhập liệu

- Bỏ mọi giá trị số mặc định và mọi giá trị dự phòng kiểu `+s.cr||95`. Trước
  đây xóa trắng một ô vẫn giữ giá trị cũ, còn nhập 0 thì rơi về mặc định.
- Nhận dấu phẩy thập phân. Kiểm tra hai mức: ngoài khoảng sinh lý thì không
  tính, ngoài khoảng áp dụng thì nói rõ không áp dụng được.
- Bỏ việc ép số về giới hạn ở SCORE2, SCORE2-Diabetes, KFRE, Devine và non-HDL.
- Ô tích phải được rà soát mới có điểm, để điểm 0 là một quyết định.
- Cả 57 thang có khi nào dùng, giới hạn, cách tính và nguồn; DOI chỉ ghi khi
  xác minh được.

### Lỗi lâm sàng đã sửa trong 42 thang cũ

1. **SCORE2-Diabetes** thiếu tương tác tuổi × đái tháo đường và gắn sai hệ số
   vào tuổi chẩn đoán. Nữ 65 tuổi trong ca kiểm thử đi từ 13,3% về đúng 12,3%.
2. **Wells DVT** gộp liệt/bó bột với nằm liệt giường/phẫu thuật thành một mục,
   làm mất một điểm có thể có.
3. **Áp lực thẩm thấu** cộng urea rồi so với mốc HHS 320. Nay tách hiệu quả
   khỏi toàn phần, nên suy thận không còn tự đẩy qua mốc.
4. **KDIGO AKI** không hỏi thời gian. Nay +26,5 µmol/L chỉ tính trong 48 giờ,
   tăng gấp lần cần mốc 7 ngày, và chưa rõ thời gian thì không phân độ.
5. **CRB-65** trước đây chỉ là CURB-65 bỏ trống một mục; nay có thang 0–4 và
   ngưỡng riêng. **QTc** trước đây hiện Fridericia nhưng gắn nhãn bằng Bazett.
6. **GRACE** đổi tên đúng thành bảng điểm gốc 2003 thay vì GRACE 2.0; xác suất
   H₂FPEF về số đã công bố; P/F không còn bịa PaO₂ khi chưa có khí máu và
   không chẩn đoán ARDS bằng một tỷ số.

### Nhãn khuyến cáo

Dạng "2024/2026" bị bỏ vì nó che mất câu hỏi logic thuộc về bản nào. ESC rung
nhĩ về 2024, KDIGO CKD về 2024 và AKI về 2012 (bản 2026 còn là dự thảo), ESC
hội chứng vành cấp 2023, SCAI 2022, SCORE2-Diabetes về ESC 2023, natri hiệu
chỉnh về Katz/Hillier. GINA 2026 và ESC/EAS 2025 xác minh được nên giữ. GOLD
ghi "2025 (logic hiện tại)" vì bản 2026 đã đổi tiêu chí nhóm E mà logic chưa
đổi theo.

### Phiên, gói và hồ sơ

Phiên bệnh nhân không tên với số đo dùng chung, giá trị suy ra, nút bệnh nhân
mới và tự xóa sau 30 phút. Sáu gói tình huống có điều hướng và tóm tắt phiên.
Sao chép hồ sơ kèm đủ thông số và điểm thành phần, lịch sử trên máy có nút
xóa toàn bộ, và bản in chỉ in kết quả.

ZIP base64 nhúng trong file gốc đã được bỏ; manifest, service worker và biểu
tượng nằm thành file thật trong repo.
