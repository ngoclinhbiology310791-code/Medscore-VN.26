# Lược đồ diễn giải & chiến lược sau điểm — MedScore VN

Mỗi file `js/chien-luoc/<nhóm>.js` đăng ký vào đối tượng toàn cục `CHIEN_LUOC`:

```js
var CHIEN_LUOC = (typeof CHIEN_LUOC !== 'undefined') ? CHIEN_LUOC : {};
CHIEN_LUOC['nihss'] = function (s, r) {
  return {
    nghia: 'Một hai câu: con số này nghĩa là gì ở người bệnh này, theo đúng dải điểm.',
    khong: 'Nó không nói được điều gì (giới hạn quyết định, không phải lời rào chung chung).',
    ngay: ['Việc làm ngay, cụ thể', '...'],
    tiep: ['Xét nghiệm/thăm dò/hội chẩn/chuyển tuyến tiếp theo'],
    moc: 'Mốc thời gian của khuyến cáo nếu có, hoặc chuỗi rỗng',
    loaiTru: ['Chống chỉ định / điều kiện loại trừ phải kiểm trước khi làm'],
    nguon: 'Nguồn + năm thật, ví dụ AHA/ASA đột quỵ 2026'
  };
};
```

- `s` là nhập liệu (đơn vị SI nội bộ), `r` là kết quả của `calc()` trong `js/logic.js`
  (`r.val`, `r.unit`, `r.lv`, `r.bVi`, `r.vi`, `r.parts`...). Hàm phải chịu được mọi
  trạng thái mà `calc()` trả về, kể cả "không tính được"; không chắc thì trả `null`.
- Nội dung phải đổi theo dải điểm thật. Hai dải khác nhau mà chiến lược giống hệt nhau
  là chưa đạt, trừ khi khuyến cáo thật sự nói vậy.
- App hỗ trợ quyết định cho bác sĩ: không tự ra chỉ định tiêu sợi huyết, lấy huyết khối,
  sốc điện, đặt nội khí quản hay ngừng chăm sóc. Trình bày tiêu chí, chống chỉ định và
  mốc thời gian để bác sĩ quyết. Người bệnh không ổn định thì ABC thắng việc tính điểm.
- Liều thuốc chỉ khi khuyến cáo ghi rõ, kèm nguồn trong `nguon`. Phác đồ từng viện khác
  nhau thì để mở và nói thẳng.
- Mốc theo khuyến cáo chính thức mới nhất tới 12/2026; không có bản 2026 thì ghi đúng
  năm thật, không dùng dự thảo làm chính thức, không bịa phần Việt Nam. Đối chiếu
  `docs/moc-khuyen-cao.md` trước, kiểm lại bằng web khi cần và ghi rõ nếu mốc đã đổi.
- Tiếng Việt của bác sĩ cấp cứu giữa ca: ngắn, cụ thể, không nhãn nguy cơ cho thang quy đổi.
- Không sửa `js/logic.js`, `js/app.js`, CSS hay thang của nhóm khác. Không thêm/bỏ thang.
