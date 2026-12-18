# Thay đổi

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
