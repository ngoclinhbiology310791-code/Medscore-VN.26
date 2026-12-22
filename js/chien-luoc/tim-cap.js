/* ============================================================================
   MedScore VN — Diễn giải & chiến lược sau điểm: TIM MẠCH CẤP
   heart · timi · grace · killip · scai · wells · spesi · qtc · map

   Lược đồ: docs/luoc-do-chien-luoc.md. Mỗi hàm nhận (s, r) — nhập liệu SI nội
   bộ và kết quả calc() của js/logic.js — rồi trả nội dung theo đúng dải điểm
   thật, hoặc null khi kết quả không đọc được chắc chắn.

   Ranh giới của cả file: app không tự ra chỉ định tiêu sợi huyết, can thiệp
   vành, lấy huyết khối, sốc điện, chống đông, vận mạch hay hỗ trợ tuần hoàn
   cơ học. Nội dung dưới đây trình bày tiêu chí, chống chỉ định phải kiểm và
   mốc thời gian của khuyến cáo để bác sĩ quyết. Người bệnh không ổn định thì
   ABC và hồi sức thắng việc tính điểm.

   Mốc đã đối chiếu lại (12/2026): thời điểm xâm lấn NSTE-ACS và tái tưới máu
   STEMI theo ESC ACS 2023, đặt cạnh ACC/AHA ACS 2025; đường chẩn đoán thuyên
   tắc phổi (PERC, D-dimer hiệu chỉnh tuổi, YEARS, hình ảnh thẳng) theo
   AHA/ACC PE 2026; định nghĩa giai đoạn SCAI 2026 (giảm tưới máu chứ không
   phải tụt áp hay tên thuốc); mục tiêu MAP sốc nhiễm khuẩn SSC 2026. Hai chỗ
   app cố ý không in số, giữ nguyên từ docs/moc-khuyen-cao.md: ngưỡng lactate
   cứng của bảng SCAI 2026 chi tiết, và hạng A–E thuyên tắc phổi AHA/ACC 2026
   gán cho từng người bệnh — chưa tiếp cận bảng gốc đủ để tự gán.
   ============================================================================ */

var CHIEN_LUOC = (typeof CHIEN_LUOC !== 'undefined') ? CHIEN_LUOC : {};

(function () {
  'use strict';

  /* Tiêu chí nguy cơ rất cao của NSTE-ACS — dùng chung cho HEART/TIMI/GRACE vì
     chúng lật mọi dải điểm: có một tiêu chí là đường xâm lấn ngay, bất kể điểm. */
  var NSTE_RAT_CAO = 'mất ổn định huyết động hoặc sốc tim, đau ngực tái diễn/kháng trị dù đã điều trị nội khoa, rối loạn nhịp đe dọa tính mạng hoặc ngừng tuần hoàn, biến chứng cơ học, suy tim cấp rõ ràng do thiếu máu, thay đổi ST động tái diễn (nhất là ST chênh lên từng lúc)';

  var NGUON_ACS = 'ESC hội chứng vành cấp 2023; ACC/AHA hội chứng vành cấp 2025 (không có bản ACS 2026)';
  var NGUON_PE = 'AHA/ACC thuyên tắc phổi cấp 2026; ESC thuyên tắc phổi 2019';

  /* Kiểm trước mọi quyết định kháng tiểu cầu/chống đông trong hội chứng vành
     cấp. App không in liều nạp: phác đồ và thuốc sẵn có khác nhau theo viện. */
  var KIEM_CHAY_MAU_ACS = [
    'Chảy máu đang hoạt động, tiền sử xuất huyết nội sọ, đột quỵ gần đây, phẫu thuật/chấn thương lớn gần đây, tăng huyết áp chưa kiểm soát',
    'Thuốc chống đông/kháng tiểu cầu đang dùng, tiền sử giảm tiểu cầu do heparin, dị ứng aspirin, nguy cơ chảy máu cao (tuổi cao, nhẹ cân, bệnh thận, thiếu máu)',
    'Bóc tách động mạch chủ đã được nghĩ tới chưa — kháng tiểu cầu và chống đông cho một ca bóc tách là tai họa'
  ];

  /* Chống chỉ định tiêu sợi huyết cần đối chiếu với bảng của cơ sở. Đây là
     danh sách kiểm, không phải bảng nguyên văn và không phải giấy phép. */
  var KIEM_TIEU_SOI_HUYET = [
    'Xuất huyết nội sọ bất kỳ lúc nào, đột quỵ thiếu máu trong 6 tháng, u/dị dạng mạch nội sọ, chấn thương đầu hoặc phẫu thuật sọ gần đây',
    'Chảy máu tiêu hóa trong tháng qua, rối loạn đông máu đã biết, nghi bóc tách động mạch chủ, chọc dò không ép được gần đây',
    'Tăng huyết áp nặng chưa kiểm soát, điều trị chống đông đường uống, thai kỳ hoặc tuần đầu sau sinh, phẫu thuật lớn/chấn thương lớn trong 3 tuần — đối chiếu bảng chống chỉ định của cơ sở trước khi quyết'
  ];

  function so(x) { var n = +x; return Number.isFinite(n) ? n : null; }

  /* ==========================================================================
     HEART — đau ngực cấp tại cấp cứu. Dải: 0–3 thấp, 4–6 trung bình, 7–10 cao.
     Hàm đọc thêm chính ô troponin/ECG đã nhập: điểm thấp mà troponin đã tăng
     thì chiến lược không được nghe như yên tâm.
     ========================================================================== */
  CHIEN_LUOC['heart'] = function (s, r) {
    var sc = r && so(r.val);
    if (sc === null || sc < 0 || sc > 10) return null;
    var tropTang = +s.t > 0, ecgThieuMau = +s.e === 2;

    if (sc <= 3) {
      var lech = tropTang || ecgThieuMau;
      return {
        nghia: 'HEART ' + sc + '/10 nằm ở dải thấp của đoàn hệ thẩm định (biến cố tim mạch lớn 6 tuần khoảng 1,7% ở dải 0–3).' +
          (lech ? ' Nhưng ở người này điểm thấp đang che một dữ kiện không thấp: ' +
            (tropTang ? 'troponin ban đầu đã trên giới hạn bình thường' : '') +
            (tropTang && ecgThieuMau ? ' và ' : '') +
            (ecgThieuMau ? 'ECG có ST chênh có ý nghĩa' : '') +
            '. Tổng điểm thấp vì tuổi trẻ/ít yếu tố nguy cơ không hủy được dữ kiện đó.' : ' Dải này mở cửa cho đường loại trừ sớm, nó không tự cho ai về nhà.'),
        khong: 'HEART không chẩn đoán và không loại trừ nhồi máu cơ tim: ô troponin của thang là một mẫu ban đầu, trong khi quyết định loại trừ thuộc về động học troponin độ nhạy cao. Thang cũng im lặng trước bóc tách động mạch chủ, thuyên tắc phổi, tràn khí màng phổi và viêm cơ tim.',
        ngay: lech ? [
          'Không đi đường xuất viện sớm dựa trên tổng điểm này; xử trí theo dữ kiện bất thường nhất, không theo tổng',
          'Theo dõi nhịp liên tục, ECG nối tiếp (nhất là khi đau lại), troponin độ nhạy cao nối tiếp theo phác đồ cơ sở',
          'Hội chẩn tim mạch sớm: troponin tăng hoặc ST chênh có ý nghĩa đặt người bệnh vào đường hội chứng vành cấp bất kể HEART'
        ] : [
          'Hoàn tất chu kỳ troponin độ nhạy cao của cơ sở trước khi bàn chuyện về: một mẫu âm tính rất sớm sau khởi đau chưa loại trừ được gì',
          'ECG lại nếu đau tái diễn hoặc ECG đầu chưa kết luận được; giữ theo dõi trong lúc chờ mẫu nối tiếp',
          'Nghĩ hết các nguyên nhân nguy hiểm ngoài vành trong lúc chờ, vì HEART thấp không nói gì về chúng'
        ],
        tiep: lech ? [
          'Động học troponin + ECG nối tiếp để xác định nhồi máu cơ tim cấp hay tổn thương cơ tim do nguyên nhân khác',
          'Siêu âm tim tại giường khi nghi biến chứng, suy tim hoặc chẩn đoán phân biệt cần phân xử',
          'Thời điểm chụp mạch theo tiêu chí nguy cơ của ESC 2023 (xem GRACE), không theo HEART'
        ] : [
          'Nếu troponin nối tiếp không tăng, ECG không thiếu máu tiến triển, hết đau, huyết động ổn, không rối loạn nhịp/suy tim: cân nhắc xuất viện kèm hẹn tái khám và hướng dẫn quay lại rõ ràng',
          'Thăm dò ngoại trú (CT mạch vành hoặc nghiệm pháp gắng sức) tùy xác suất còn lại và phác đồ cơ sở — ACC/AHA 2025 coi CT mạch vành là hợp lý khi chẩn đoán còn chưa chắc ở nguy cơ thấp–trung bình',
          'Yếu tố nguy cơ tìm thấy lần này (huyết áp, lipid, đường, thuốc lá) cần một địa chỉ theo dõi cụ thể, không phải lời dặn chung'
        ],
        moc: 'ECG trong 10 phút từ tiếp xúc y tế đầu tiên. Troponin độ nhạy cao nối tiếp sau 1–2 giờ theo ACC/AHA 2025 (phác đồ 0/1 hay 0/2 giờ của ESC 2023 tùy xét nghiệm cơ sở); xét nghiệm troponin thường thì 3–6 giờ.',
        loaiTru: [
          'Điều kiện xuất viện phải đủ cả gói: troponin nối tiếp đủ chu kỳ không tăng, ECG ổn, hết đau, huyết động ổn định, không rối loạn nhịp hay suy tim, nguyên nhân nguy hiểm khác đã xét, có hẹn tái khám và đường quay lại. Thiếu một điều là điểm thấp không đủ',
          'Khởi đau rất gần thời điểm lấy mẫu đầu, đau đang tiếp diễn, hoặc người bệnh không quay lại được khi đau lại — đều là lý do giữ lại dù điểm thấp'
        ],
        nguon: 'Six 2008, Backus 2013; ' + NGUON_ACS
      };
    }

    if (sc <= 6) {
      return {
        nghia: 'HEART ' + sc + '/10 là dải giữa (biến cố tim mạch lớn 6 tuần khoảng 16,6% trong đoàn hệ thẩm định): quá cao để cho về theo điểm, chưa tự nó nói được đây là hội chứng vành cấp.',
        khong: 'Tính lại HEART không giải quyết được dải này. Thang không phân biệt nhồi máu cơ tim típ 1 với tổn thương cơ tim do cung–cầu, suy thận hay nhiễm khuẩn huyết, và phần trăm của đoàn hệ không phải xác suất của riêng người này.',
        ngay: [
          'Giữ theo dõi nhịp, troponin độ nhạy cao nối tiếp và ECG nối tiếp — động học hai thứ đó quyết định bước tiếp, không phải điểm',
          'Aspirin là nền của đường hội chứng vành cấp khi không có chống chỉ định; các thuốc kháng tiểu cầu/chống đông còn lại theo phác đồ cơ sở và thời điểm chụp mạch dự kiến (ESC 2023 chống lại việc nạp ức chế P2Y12 thường quy khi giải phẫu vành chưa rõ và xâm lấn sớm đã định)',
          'Kiểm ngay tiêu chí nguy cơ rất cao: ' + NSTE_RAT_CAO + ' — có một tiêu chí là rời dải giữa ngay lập tức'
        ],
        tiep: [
          'Hội chẩn tim mạch trong ca: troponin động học kiểu nhồi máu hoặc ECG động đưa người bệnh vào nhóm xâm lấn sớm',
          'Troponin không động và hết đau: CT mạch vành hoặc thăm dò thiếu máu trước xuất viện/theo lịch gần, tùy phác đồ cơ sở',
          'Siêu âm tim khi cần phân xử chẩn đoán phân biệt hoặc đánh giá chức năng thất trái trước quyết định xâm lấn',
          'Chấm GRACE khi chẩn đoán NSTE-ACS đã rõ hơn — HEART là thang triage đau ngực, GRACE mới gắn với thời điểm chụp mạch'
        ],
        moc: 'Troponin độ nhạy cao nối tiếp sau 1–2 giờ (ACC/AHA 2025). Nếu thành NSTE-ACS nguy cơ cao: xâm lấn sớm trong 24 giờ nên được cân nhắc (ESC 2023); tiêu chí nguy cơ rất cao thì xâm lấn ngay, trong 2 giờ.',
        loaiTru: KIEM_CHAY_MAU_ACS.concat([
          'Đau kháng trị, ST động tái diễn hoặc rối loạn nhịp trong lúc theo dõi là tiêu chí leo thang, không phải lý do chờ mẫu troponin tiếp theo'
        ]),
        nguon: 'Six 2008, Backus 2013; ' + NGUON_ACS
      };
    }

    return {
      nghia: 'HEART ' + sc + '/10 là dải cao (biến cố tim mạch lớn 6 tuần khoảng 50–65% trong đoàn hệ thẩm định). Ở dải này câu hỏi không còn là có giữ lại hay không, mà là đường hội chứng vành cấp chạy nhanh tới đâu.',
      khong: 'Điểm cao vẫn không tự nó phân biệt STEMI, NSTEMI hay tổn thương cơ tim thứ phát, và không thay ECG trong quyết định tái tưới máu. Nó cũng không cho biết giải phẫu vành hay nguy cơ chảy máu.',
      ngay: [
        'Đường hội chứng vành cấp của cơ sở ngay, không chờ thang khác: theo dõi nhịp liên tục có khả năng sốc điện, đường truyền, ECG nối tiếp',
        'ECG có ST chênh lên dai dẳng hoặc tương đương STEMI thì đồng hồ tái tưới máu đã chạy từ lúc chẩn đoán ECG — troponin không được làm chậm quyết định đó',
        'Kiểm tiêu chí nguy cơ rất cao (' + NSTE_RAT_CAO + ') và gọi tim mạch can thiệp song song, không nối tiếp',
        'Kháng tiểu cầu/chống đông theo phác đồ cơ sở sau khi kiểm chảy máu; oxy chỉ khi giảm oxy máu'
      ],
      tiep: [
        'STEMI: can thiệp vành tiên phát khi dây dẫn qua tổn thương được trong 120 phút từ chẩn đoán ECG; không kịp và triệu chứng dưới 12 giờ thì tiêu sợi huyết là lựa chọn phải cân nhắc ngay, rồi chuyển trung tâm can thiệp không chờ dấu hiệu tái tưới máu',
        'NSTE-ACS: thời điểm chụp mạch theo tiêu chí ESC 2023 — ngay trong 2 giờ nếu nguy cơ rất cao, sớm trong 24 giờ nếu nguy cơ cao (gồm NSTEMI xác nhận, ST/T động, ST chênh lên thoáng qua, GRACE >140)',
        'Siêu âm tim khi huyết động không ổn hoặc nghi biến chứng cơ học, nhưng không để nó làm chậm tái tưới máu ở STEMI rõ',
        'Cơ sở không có can thiệp: chuyển tuyến là một phần của điều trị, gọi sớm khi đồng hồ còn cho phép'
      ],
      moc: 'ECG trong 10 phút. STEMI: can thiệp tiên phát trong 120 phút từ chẩn đoán ECG (mục tiêu 60 phút nếu đã ở trung tâm can thiệp, 90 phút nếu phải chuyển); tiêu sợi huyết, khi được chọn, trong 10 phút từ chẩn đoán. NSTE-ACS nguy cơ rất cao: xâm lấn trong 2 giờ; nguy cơ cao: trong 24 giờ (ESC 2023).',
      loaiTru: KIEM_CHAY_MAU_ACS.concat(KIEM_TIEU_SOI_HUYET),
      nguon: 'Six 2008, Backus 2013; ' + NGUON_ACS
    };
  };

  /* ==========================================================================
     TIMI — hai thang riêng, hai bệnh cảnh riêng. UA/NSTEMI 0–7 (≤2 / 3–4 / ≥5),
     STEMI 0–14 (≤2 / 3–5 / ≥6 theo dải màu của logic.js).
     ========================================================================== */
  CHIEN_LUOC['timi'] = function (s, r) {
    var sc = r && so(r.val);
    if (sc === null) return null;

    if (s.m === 'nstemi') {
      var pct = [4.7, 4.7, 8.3, 13.2, 19.9, 26.2, 40.9, 40.9][Math.min(Math.max(sc, 0), 7)];
      var chung = {
        khong: 'TIMI UA/NSTEMI ra đời từ đoàn hệ thử nghiệm năm 2000, trước troponin độ nhạy cao và can thiệp thường quy: nó xếp thứ tự nguy cơ tốt hơn là nó dự báo phần trăm cho người bệnh hôm nay. ESC 2023 gắn thời điểm chụp mạch vào tiêu chí lâm sàng và GRACE, không vào TIMI; ACC/AHA 2025 để thang điểm hỗ trợ chứ không ra lệnh cho bác sĩ.',
        nguon: 'Antman 2000; ' + NGUON_ACS
      };
      if (sc <= 2) return Object.assign({
        nghia: 'TIMI ' + sc + '/7 (UA/NSTEMI), dải thấp: tử vong/nhồi máu/tái tưới máu khẩn 14 ngày khoảng ' + pct + '% trong đoàn hệ gốc.',
        ngay: [
          'Điểm thấp không tự cho về: hoàn tất troponin độ nhạy cao nối tiếp và ECG nối tiếp theo phác đồ cơ sở trước',
          'Kiểm tiêu chí nguy cơ rất cao và cao của ESC 2023 bằng lâm sàng — một tiêu chí có mặt thì TIMI thấp không giữ người bệnh ở đường bảo tồn được'
        ],
        tiep: [
          'Không có tiêu chí nguy cơ cao và troponin không động: chiến lược xâm lấn chọn lọc, với CT mạch vành hoặc thăm dò thiếu máu phân xử trước xuất viện hoặc theo lịch gần',
          'Chấm GRACE để có con số mà khuyến cáo thật sự gắn mốc thời gian vào',
          'Hẹn tái khám và hướng dẫn quay lại cụ thể nếu đi đường ngoại trú'
        ],
        moc: 'Troponin độ nhạy cao nối tiếp sau 1–2 giờ (ACC/AHA 2025). Không có mốc chụp mạch nào gắn với TIMI thấp; mốc thuộc về tiêu chí nguy cơ của ESC 2023.',
        loaiTru: [
          'Đau đang tiếp diễn, ST động, troponin động học kiểu nhồi máu, suy tim hay rối loạn nhịp — mỗi thứ đều đưa người bệnh ra khỏi đường chọn lọc bất kể TIMI'
        ].concat(KIEM_CHAY_MAU_ACS.slice(2))
      }, chung);
      if (sc <= 4) return Object.assign({
        nghia: 'TIMI ' + sc + '/7 (UA/NSTEMI), dải giữa: biến cố 14 ngày khoảng ' + pct + '% trong đoàn hệ gốc. Đây là dải mà tiêu chí lâm sàng đi kèm quyết định nhiều hơn chính con số.',
        ngay: [
          'Nhập viện theo dõi nhịp, troponin và ECG nối tiếp; điều trị nội khoa hội chứng vành cấp theo phác đồ cơ sở sau khi kiểm chảy máu',
          'Xếp người bệnh theo tiêu chí ESC 2023 ngay trong ca: nguy cơ rất cao (' + NSTE_RAT_CAO + '), nguy cơ cao (NSTEMI xác nhận, ST/T động, ST chênh lên thoáng qua, GRACE >140), hay chưa có tiêu chí nào',
          'Chấm GRACE — nó, chứ không phải TIMI, là con số nằm trong tiêu chí xâm lấn sớm'
        ],
        tiep: [
          'Có tiêu chí nguy cơ cao: chụp mạch trong thời gian nằm viện, sớm trong 24 giờ nên được cân nhắc',
          'Chưa có tiêu chí cao nhưng còn yếu tố trung gian (đái tháo đường, suy thận, LVEF giảm, can thiệp/bắc cầu trước, GRACE 109–140): ACC/AHA 2025 đặt chụp mạch trước xuất viện, trong 72 giờ, ở mức hợp lý cho nhóm trung gian; ESC 2023 thiên về chọn lọc khi không có tiêu chí cao — phác đồ cơ sở chọn một đường và ghi rõ',
          'Siêu âm tim đánh giá LVEF và biến chứng trước quyết định xâm lấn'
        ],
        moc: 'Nguy cơ rất cao: xâm lấn ngay trong 2 giờ. Nguy cơ cao: trong 24 giờ nên cân nhắc (ESC 2023). Trung gian: trong 72 giờ/trước xuất viện theo ACC/AHA 2025, chọn lọc theo ESC 2023.',
        loaiTru: KIEM_CHAY_MAU_ACS.concat([
          'ESC 2023 chống lại nạp ức chế P2Y12 thường quy khi giải phẫu vành chưa rõ và xâm lấn sớm đã định — kiểm thời điểm chụp mạch trước khi quyết thuốc'
        ])
      }, chung);
      return Object.assign({
        nghia: 'TIMI ' + sc + '/7 (UA/NSTEMI), dải cao: biến cố 14 ngày khoảng ' + pct + '% trong đoàn hệ gốc. Lợi ích của chiến lược xâm lấn trong các thử nghiệm tập trung đúng ở đầu này của thang.',
        ngay: [
          'Theo dõi nhịp liên tục, hội chẩn tim mạch can thiệp trong ca, không để việc hoàn thiện hồ sơ đi trước cuộc gọi',
          'Kiểm tiêu chí nguy cơ rất cao (' + NSTE_RAT_CAO + '): có mặt thì đây là xâm lấn ngay, không phải xâm lấn sớm',
          'Điều trị nội khoa hội chứng vành cấp theo phác đồ cơ sở; đau kháng trị trong lúc chờ là tiêu chí leo thang'
        ],
        tiep: [
          'Chụp mạch sớm trong 24 giờ khi có tiêu chí nguy cơ cao của ESC 2023 — ở dải TIMI này hiếm khi không có tiêu chí nào, nhưng vẫn phải gọi tên tiêu chí cụ thể trong hồ sơ',
          'Cơ sở không can thiệp được: chuyển tuyến sớm trong cửa sổ 24 giờ, sớm hơn nhiều nếu không ổn định',
          'Siêu âm tim, chức năng thận, huyết sắc tố và nguy cơ chảy máu chuẩn bị cho thủ thuật; đường vào quay được ưu tiên khi can thiệp (ACC/AHA 2025)'
        ],
        moc: 'Xâm lấn ngay trong 2 giờ nếu nguy cơ rất cao; sớm trong 24 giờ nên cân nhắc nếu nguy cơ cao (ESC 2023).',
        loaiTru: KIEM_CHAY_MAU_ACS.concat([
          'Nguy cơ chảy máu cao hoặc bệnh đồng mắc nặng có thể đổi đường xâm lấn — đó là quyết định chung với người bệnh và tim mạch, không phải hệ quả tự động của điểm'
        ])
      }, chung);
    }

    if (s.m !== 'stemi') return null;
    var mort = [0.8, 1.6, 2.2, 4.4, 7.3, 12.4, 16.1, 23.4, 26.8, 35.9][Math.min(Math.max(sc, 0), 9)];
    var khongStemi = 'TIMI STEMI được dựng trong thời tiêu sợi huyết (InTIME-II, 2000) nên phần trăm tử vong tuyệt đối cao hơn thời can thiệp tiên phát; giá trị còn lại của nó là xếp thứ tự và gọi tên các yếu tố làm ca này nặng. Nó không quyết định có tái tưới máu hay không — ECG, thời gian triệu chứng và huyết động quyết định chuyện đó, và không ai được chờ tính điểm xong mới kích hoạt phòng can thiệp.';
    var mocStemi = 'ECG trong 10 phút. Can thiệp tiên phát khi dây dẫn qua tổn thương được trong 120 phút từ chẩn đoán ECG (mục tiêu 60 phút tại trung tâm can thiệp, 90 phút khi chuyển). Không kịp 120 phút và triệu chứng dưới 12 giờ: tiêu sợi huyết trong 10 phút từ chẩn đoán khi được chọn, rồi chuyển ngay; ST giảm dưới 50% sau 60–90 phút là tái tưới máu thất bại cần can thiệp cứu vãn, thành công thì chụp mạch trong 2–24 giờ (ESC 2023).';
    if (sc <= 2) return {
      nghia: 'TIMI STEMI ' + sc + '/14, đầu thấp của thang (tử vong 30 ngày khoảng ' + mort + '% trong đoàn hệ gốc). Thấp ở đây nghĩa là ít yếu tố nặng đi kèm, không nghĩa là được chậm.',
      khong: khongStemi,
      ngay: [
        'Đồng hồ tái tưới máu chạy như mọi STEMI: kích hoạt can thiệp tiên phát hoặc đường tiêu sợi huyết theo thời gian tới được phòng can thiệp, không theo điểm',
        'Theo dõi nhịp có khả năng sốc điện, kháng tiểu cầu/chống đông theo phác đồ cơ sở sau khi kiểm chảy máu'
      ],
      tiep: [
        'Sau tái tưới máu: theo dõi ít nhất 24 giờ, siêu âm tim đánh giá LVEF và biến chứng',
        'Tái tưới máu toàn bộ tổn thương không thủ phạm là chuyện của ê-kíp can thiệp ở người ổn định; dải điểm thấp không tự quyết chuyện đó',
        'Dự phòng thứ phát và phục hồi chức năng tim mạch lên kế hoạch trước xuất viện'
      ],
      moc: mocStemi,
      loaiTru: KIEM_TIEU_SOI_HUYET.concat(['Triệu chứng trên 12 giờ và đã hết đau, ổn định: tiêu sợi huyết không còn là đường; còn thiếu máu đang diễn, suy tim hay rối loạn nhịp thì can thiệp vẫn phải bàn ngay']),
      nguon: 'Morrow 2000; ' + NGUON_ACS
    };
    if (sc <= 5) return {
      nghia: 'TIMI STEMI ' + sc + '/14, dải giữa (tử vong 30 ngày khoảng ' + mort + '% trong đoàn hệ gốc). Các điểm cộng ở đây thường là tuổi, thành trước, nhịp nhanh hoặc đến muộn — mỗi thứ gợi một việc cụ thể hơn là tổng số.',
      khong: khongStemi,
      ngay: [
        'Tái tưới máu theo đồng hồ STEMI, đồng thời xử lý yếu tố đã cộng điểm: nhịp nhanh và tụt áp cần tìm nguyên nhân (đau, suy tim, nhồi máu thất phải, rối loạn nhịp) chứ không chỉ ghi nhận',
        'ECG chuyển đạo phải khi nhồi máu thành dưới, V7–V9 khi nghi thành sau; chuẩn bị xử trí rối loạn nhịp tái tưới máu'
      ],
      tiep: [
        'Đơn vị hồi sức tim mạch sau thủ thuật; siêu âm tim sớm tìm biến chứng cơ học và LVEF',
        'Đến muộn trên 4 giờ đã cộng điểm: kỳ vọng cơ tim cứu được ít hơn, nhưng còn đau/thiếu máu đang diễn thì cửa sổ chưa đóng',
        'Theo dõi suy tim và rối loạn nhịp trong 24–48 giờ đầu; biến chứng cơ học (thủng vách, đứt cơ nhú, vỡ thành tự do) hay tới muộn hơn, thường ngày 2–7, nên một đợt xấu đi đột ngột ở ngày thứ tư vẫn là siêu âm tại giường ngay chứ không phải chuyện đã qua cửa sổ'
      ],
      moc: mocStemi,
      loaiTru: KIEM_TIEU_SOI_HUYET.concat(['Nhồi máu thất phải: nitrat và lợi tiểu có thể làm sụp huyết áp — kiểm chuyển đạo phải trước khi dùng']),
      nguon: 'Morrow 2000; ' + NGUON_ACS
    };
    return {
      nghia: 'TIMI STEMI ' + sc + '/14, dải cao (tử vong 30 ngày ' + (sc >= 9 ? '35,9% cho cả nhóm trên 8 điểm' : 'khoảng ' + mort + '%') + ' trong đoàn hệ gốc). Ở dải này thường đã có tụt áp, Killip II–IV hoặc tuổi rất cao — tức là sốc hoặc sắp sốc, không chỉ là một động mạch tắc.',
      khong: khongStemi,
      ngay: [
        'Gọi song song tim mạch can thiệp và hồi sức: tái tưới máu động mạch thủ phạm là điều trị sốc quan trọng nhất, nhưng người bệnh cần được đỡ huyết động trong lúc tới được phòng can thiệp',
        'Chấm SCAI để có ngôn ngữ chung về giảm tưới máu và quỹ đạo; lactate, khí máu, siêu âm tại giường tìm biến chứng cơ học (hở hai lá cấp, thủng vách liên thất, vỡ thành tự do, chèn ép tim)',
        'Vận mạch/tăng co bóp và hỗ trợ tuần hoàn cơ học là quyết định của ê-kíp sốc theo phác đồ cơ sở — app không chọn thuốc hay thiết bị; việc của cấp cứu là gọi ê-kíp sớm và không làm chậm tái tưới máu'
      ],
      tiep: [
        'Can thiệp chỉ động mạch thủ phạm trong sốc là mặc định được khuyến cáo ủng hộ; tổn thương còn lại xử lý theo giai đoạn',
        'Biến chứng cơ học: phẫu thuật tim mạch vào cuộc ngay, vì can thiệp vành một mình không sửa được lỗ thủng',
        'Không có can thiệp tại chỗ: tiêu sợi huyết khi đủ điều kiện và chuyển tuyến khẩn, kể cả khi huyết động xấu — cân nhắc cùng trung tâm nhận',
        'Hồi sức tim mạch, theo dõi lactate và tưới máu nối tiếp, chấm lại SCAI sau mỗi thay đổi lớn'
      ],
      moc: mocStemi + ' Sốc tim thì không có cửa sổ 12 giờ để vin vào: tái tưới máu càng sớm càng tốt.',
      loaiTru: KIEM_TIEU_SOI_HUYET.concat([
        'Ngừng tuần hoàn kèm hồi phục thần kinh chưa chắc: vẫn bàn tái tưới máu với ê-kíp, đồng thời ghi rõ tiên lượng thần kinh là phần chưa biết'
      ]),
      nguon: 'Morrow 2000; ' + NGUON_ACS + '; SCAI SHOCK 2026'
    };
  };

  /* ==========================================================================
     GRACE bảng gốc 2003 — <109 / 109–140 / >140. >140 là một tiêu chí nguy cơ
     cao của ESC 2023, không phải y lệnh chụp mạch.
     ========================================================================== */
  CHIEN_LUOC['grace'] = function (s, r) {
    var sc = r && so(r.val);
    if (sc === null) return null;
    var khong = 'Đây là nomogram tử vong nội viện gốc 2003: app không gắn phần trăm sáu tháng của mô hình khác vào nó, và GRACE 2.0 ngoài kia có thể cho số khác cho cùng một người. Thang không chứa nguy cơ chảy máu, suy yếu, bệnh đồng mắc nặng hay nguyện vọng người bệnh — những thứ thật sự đổi quyết định xâm lấn. Ở STEMI, tái tưới máu không bao giờ chờ GRACE.';
    var nang = [];
    if (+s.kil >= 3) nang.push('Killip ' + s.kil);
    if (s.arr) nang.push('ngừng tuần hoàn lúc vào');
    if (+s.sbp < 100) nang.push('huyết áp tâm thu dưới 100');
    var canhBao = nang.length ? ' Lưu ý chính các ô đã nhập (' + nang.join(', ') + ') tự chúng đã là tiêu chí nguy cơ rất cao hoặc gần đó, bất kể tổng điểm rơi vào dải nào.' : '';

    if (sc < 109) return {
      nghia: 'GRACE ' + sc + ' điểm, dải thấp của nomogram nội viện gốc.' + canhBao,
      khong: khong + ' Điểm thấp cũng không hủy được một tiêu chí lâm sàng nguy cơ cao đang có mặt.',
      ngay: [
        'Đối chiếu tiêu chí ESC 2023 bằng lâm sàng trước khi yên tâm: NSTEMI xác nhận bằng troponin, ST/T động hay ST chênh lên thoáng qua đều là nguy cơ cao dù GRACE thấp',
        'Troponin độ nhạy cao nối tiếp, ECG nối tiếp, theo dõi trong lúc chờ động học'
      ],
      tiep: [
        'Không tiêu chí cao nào: chiến lược xâm lấn chọn lọc theo ESC 2023, CT mạch vành hoặc thăm dò thiếu máu phân xử',
        'Có tiêu chí cao dù điểm thấp: đi theo tiêu chí, và ghi rõ trong hồ sơ vì sao không đi theo điểm',
        'Dự phòng thứ phát theo chẩn đoán cuối cùng, không theo GRACE'
      ],
      moc: 'Không có mốc chụp mạch gắn với GRACE <109. Mốc chỉ xuất hiện khi có tiêu chí: rất cao trong 2 giờ, cao trong 24 giờ nên cân nhắc (ESC 2023).',
      loaiTru: ['Đau kháng trị, ST động tái diễn, suy tim cấp, rối loạn nhịp đe dọa tính mạng — mỗi thứ lật dải thấp ngay lập tức'],
      nguon: 'GRACE gốc 2003; ' + NGUON_ACS
    };
    if (sc <= 140) return {
      nghia: 'GRACE ' + sc + ' điểm, dải giữa (109–140) của nomogram nội viện gốc. Hai hội thật sự khác nhau ở đúng dải này, nên phác đồ cơ sở phải chọn trước một đường.' + canhBao,
      khong: khong,
      ngay: [
        'Nhập viện theo dõi nhịp, troponin/ECG nối tiếp, điều trị nội khoa theo phác đồ cơ sở',
        'Xếp tiêu chí ESC 2023: rất cao (' + NSTE_RAT_CAO + ') hay cao (NSTEMI xác nhận, ST/T động, ST chênh lên thoáng qua) — có tiêu chí thì dải giữa không còn là chuyện chính'
      ],
      tiep: [
        'ESC 2023: không tiêu chí cao thì xâm lấn chọn lọc. ACC/AHA 2025: nhóm trung gian (GRACE 109–140, đái tháo đường, suy thận, LVEF <40%, can thiệp/bắc cầu trước, đau sau nhồi máu sớm) chụp mạch trước xuất viện trong 72 giờ là hợp lý',
        'Siêu âm tim (LVEF), chức năng thận và nguy cơ chảy máu thường là dữ kiện phân xử giữa hai đường đó',
        'Hội chẩn tim mạch trong ngày để chốt đường và thời điểm, thay vì để người bệnh trôi qua cửa sổ 72 giờ'
      ],
      moc: 'Rất cao: 2 giờ. Cao: 24 giờ nên cân nhắc (ESC 2023). Trung gian thuần túy: trong 72 giờ/trước xuất viện theo ACC/AHA 2025, chọn lọc theo ESC 2023.',
      loaiTru: KIEM_CHAY_MAU_ACS.concat(['Suy thận nặng, thiếu máu, nguy cơ chảy máu cao đổi cán cân xâm lấn — bàn riêng, đừng để điểm quyết hộ']),
      nguon: 'GRACE gốc 2003; ' + NGUON_ACS
    };
    return {
      nghia: 'GRACE ' + sc + ' điểm, trên 140: đây là một tiêu chí nguy cơ cao đích danh trong ESC 2023, và lợi ích của xâm lấn sớm trong thử nghiệm TIMACS tập trung đúng ở nhóm trên 140.' + canhBao,
      khong: khong + ' Trên 140 cũng không nói được giải phẫu vành sẽ hợp can thiệp, bắc cầu hay điều trị nội khoa.',
      ngay: [
        'Kiểm tiêu chí nguy cơ rất cao trước (' + NSTE_RAT_CAO + '): có mặt thì mốc là 2 giờ chứ không phải 24 giờ',
        'Hội chẩn tim mạch can thiệp trong ca, theo dõi nhịp liên tục, điều trị nội khoa theo phác đồ cơ sở',
        'ESC 2023 chống lại nạp ức chế P2Y12 thường quy khi giải phẫu chưa rõ và xâm lấn sớm đã định — chốt thời điểm chụp mạch rồi mới chốt thuốc'
      ],
      tiep: [
        'Chụp mạch trong thời gian nằm viện; sớm trong 24 giờ nên được cân nhắc theo ESC 2023. Đây là khuyến cáo cân nhắc kèm tiêu chí, không phải y lệnh tự động của app',
        'Chuẩn bị thủ thuật: chức năng thận, huyết sắc tố, nhóm máu, nguy cơ chảy máu, dị ứng thuốc cản quang, siêu âm tim',
        'Không can thiệp được tại chỗ: chuyển tuyến trong cửa sổ 24 giờ, gọi sớm khi còn chọn được giờ'
      ],
      moc: 'Xâm lấn ngay trong 2 giờ nếu nguy cơ rất cao; sớm trong 24 giờ nên cân nhắc khi GRACE >140 hoặc tiêu chí cao khác (ESC 2023, ACC/AHA 2025 cùng hướng).',
      loaiTru: KIEM_CHAY_MAU_ACS.concat([
        'Bệnh đồng mắc giới hạn tiên lượng, suy yếu nặng hoặc người bệnh từ chối xâm lấn: điểm cao mở cuộc bàn luận, nó không kết thúc cuộc bàn luận'
      ]),
      nguon: 'GRACE gốc 2003; ' + NGUON_ACS
    };
  };

  /* ==========================================================================
     Killip I–IV — mô tả lâm sàng lúc khám. Không phần trăm tử vong cố định.
     ========================================================================== */
  CHIEN_LUOC['killip'] = function (s, r) {
    var c = s && s.c;
    if (!r || ['I', 'II', 'III', 'IV'].indexOf(c) < 0) return null;
    var khong = 'Killip là ảnh chụp lâm sàng một thời điểm, không phải chức năng thất trái: phổi khô không có nghĩa tim bình thường, và ran ẩm có thể là viêm phổi hay bệnh phổi mạn. App không in phần trăm tử vong cố định vì con số đó đổi mạnh theo thời đại tái tưới máu. Thang cũng không nói nguyên nhân — biến chứng cơ học phải được tìm bằng siêu âm, không suy từ độ.';
    var nguon = 'Killip 1967; ' + NGUON_ACS;

    if (c === 'I') return {
      nghia: 'Killip I: chưa thấy suy tim sung huyết trên lâm sàng lúc khám này.',
      khong: khong,
      ngay: [
        'Đường hội chứng vành cấp chạy theo ECG và thời gian như thường; độ I không cho phép chậm tái tưới máu',
        'Khám lại phổi, tĩnh mạch cổ và tưới máu ngoại vi theo diễn tiến — Killip đổi độ trong vài giờ đầu là chuyện thường'
      ],
      tiep: [
        'Siêu âm tim trong đợt nằm viện đánh giá LVEF, vì lâm sàng yên không loại trừ giảm chức năng đáng kể',
        'Chấm GRACE với Killip này; theo dõi nhịp ít nhất 24 giờ sau tái tưới máu'
      ],
      moc: 'Không có mốc riêng cho Killip I; mốc thuộc về tái tưới máu STEMI (120 phút) hoặc tiêu chí xâm lấn NSTE-ACS.',
      loaiTru: ['Nhồi máu thành dưới kèm tụt áp: nghĩ thất phải trước khi dùng nitrat/lợi tiểu, dù phổi khô'],
      nguon: nguon
    };
    if (c === 'II') return {
      nghia: 'Killip II: sung huyết nhẹ–vừa — ran khu trú, T3 hoặc tĩnh mạch cổ nổi. Tim đã bắt đầu không theo kịp, dù chưa phù phổi.',
      khong: khong,
      ngay: [
        'Ngồi đầu cao, oxy khi giảm oxy máu, theo dõi nhịp và huyết áp sát; lợi tiểu/nitrat theo huyết áp và phác đồ cơ sở, không theo độ',
        'Tái tưới máu vẫn là điều trị gốc: khi đây là suy tim cấp rõ ràng do thiếu máu đang diễn, nó là tiêu chí nguy cơ rất cao ở NSTE-ACS — ran khu trú đơn độc thì bác sĩ phải gọi tên mức đó, độ II không tự quyết',
        'Tránh dịch truyền thường quy; mỗi bolus cần một lý do và một lần khám lại phổi'
      ],
      tiep: [
        'Siêu âm tim sớm: LVEF, hở hai lá, biến chứng cơ học, áp lực đổ đầy',
        'X-quang ngực, khí máu khi khó thở rõ, chức năng thận và điện giải trước lợi tiểu kéo dài',
        'Đơn vị hồi sức tim mạch; khám lại để bắt chuyển độ III sớm'
      ],
      moc: 'Suy tim cấp rõ ràng do thiếu máu ở NSTE-ACS là tiêu chí xâm lấn ngay trong 2 giờ (ESC 2023). STEMI giữ đồng hồ 120 phút.',
      loaiTru: [
        'Huyết áp thấp hoặc nhồi máu thất phải: nitrat và lợi tiểu có thể làm sụp tuần hoàn',
        'Chẹn beta sớm khi còn sung huyết/tụt áp có thể đẩy vào sốc — thời điểm dùng thuộc về ê-kíp điều trị, không mặc định trong giờ đầu'
      ],
      nguon: nguon
    };
    if (c === 'III') return {
      nghia: 'Killip III: phù phổi cấp trong nhồi máu cơ tim. Hô hấp và tái tưới máu là hai đồng hồ chạy song song, không phải nối tiếp.',
      khong: khong,
      ngay: [
        'ABC trước: ngồi thẳng, oxy, thông khí không xâm lấn khi suy hô hấp và không có chống chỉ định; chuẩn bị đường thở xâm lấn nếu không đáp ứng hoặc tri giác giảm',
        'Gọi tim mạch can thiệp và hồi sức song song — phù phổi do thiếu máu đang diễn là tiêu chí nguy cơ rất cao, phòng can thiệp là một phần của hồi sức',
        'Lợi tiểu/nitrat theo huyết áp theo phác đồ cơ sở; huyết áp thấp kèm phù phổi là sốc đang tới, không phải ca lợi tiểu đơn thuần',
        'Siêu âm tại giường ngay khi làm được: hở hai lá cấp do đứt cơ nhú và thủng vách liên thất đều trình diện đúng thế này'
      ],
      tiep: [
        'Chụp mạch/tái tưới máu khẩn; biến chứng cơ học thì phẫu thuật tim mạch vào cuộc ngay',
        'Hồi sức tim mạch, khí máu nối tiếp, theo dõi nước tiểu và lactate để bắt chuyển sang sốc',
        'Chấm SCAI ngay khi có giảm tưới máu — từ đó SCAI, không phải Killip, là thang theo quỹ đạo'
      ],
      moc: 'NSTE-ACS kèm suy tim cấp do thiếu máu: xâm lấn ngay trong 2 giờ (ESC 2023). STEMI: 120 phút, và suy hô hấp không phải lý do hoãn nếu đường thở đã được đỡ.',
      loaiTru: [
        'Thông khí không xâm lấn: nôn, tri giác giảm, không bảo vệ được đường thở, huyết động sụp — đổi đường thở thay vì cố',
        'Chẹn beta, chẹn canxi giảm co bóp trong lúc phù phổi cấp có thể làm sụp tuần hoàn'
      ],
      nguon: nguon + '; SCAI SHOCK 2026'
    };
    return {
      nghia: 'Killip IV: sốc tim — tụt áp kèm giảm tưới máu mô, không chỉ một con số huyết áp hơi thấp. Đây là ca nặng nhất của nhồi máu cơ tim và thời gian tới tái tưới máu là biến số sửa được lớn nhất.',
      khong: khong + ' Killip IV cũng không phân tầng được bên trong sốc: hai người cùng độ IV có thể cách nhau rất xa về quỹ đạo.',
      ngay: [
        'Kích hoạt ê-kíp sốc/tim mạch can thiệp/hồi sức ngay, chấm SCAI để cả ê-kíp nói cùng một ngôn ngữ về giảm tưới máu và quỹ đạo',
        'Lactate, khí máu, đường truyền lớn, theo dõi huyết áp xâm lấn khi làm được; siêu âm tại giường tìm biến chứng cơ học và chèn ép tim',
        'Vận mạch/tăng co bóp theo phác đồ cơ sở để giữ tưới máu trong lúc tới tái tưới máu — app không chọn thuốc hay liều; dịch chỉ khi thật sự thiếu thể tích hoặc nhồi máu thất phải, từng lượng nhỏ có khám lại'
      ],
      tiep: [
        'Tái tưới máu động mạch thủ phạm khẩn, không vin vào cửa sổ 12 giờ; trong sốc, can thiệp chỉ thủ phạm là mặc định',
        'Biến chứng cơ học: phẫu thuật khẩn. Hỗ trợ tuần hoàn cơ học là quyết định của ê-kíp sốc tại trung tâm có khả năng đó — gọi sớm, vì chuyển tuyến muộn thường là chuyển tuyến không còn kịp',
        'Theo dõi lactate, nước tiểu, tri giác nối tiếp và chấm lại SCAI sau mỗi thay đổi điều trị lớn'
      ],
      moc: 'Xâm lấn ngay (trong 2 giờ là trần của ESC 2023 cho nguy cơ rất cao, không phải mục tiêu thong thả). Mỗi giờ chậm tái tưới máu trong sốc đều đắt.',
      loaiTru: [
        'Đừng để chụp CT, chờ troponin hay hoàn thiện xét nghiệm đứng trước phòng can thiệp khi ECG và lâm sàng đã đủ',
        'Hồi phục thần kinh chưa chắc sau ngừng tuần hoàn: ghi rõ phần chưa biết và bàn với ê-kíp, đừng tự quyết một mình ở cấp cứu'
      ],
      nguon: nguon + '; SCAI SHOCK 2026'
    };
  };

  /* ==========================================================================
     SCAI A–E (2026) + ký hiệu (A). Ranh giới B/C là giảm tưới máu; D là quỹ đạo
     xấu đi/không cải thiện dù đã điều trị; E là sụp tuần hoàn thật hoặc sắp.
     Không ngưỡng lactate cứng, không phần trăm tử vong, không chọn thiết bị.
     ========================================================================== */
  CHIEN_LUOC['scai'] = function (s, r) {
    var st = s && s.st;
    if (!r || ['A', 'B', 'C', 'D', 'E'].indexOf(st) < 0) return null;
    var arr = !!s.arr;
    var khong = 'SCAI mô tả mức nặng và quỹ đạo, nó không chẩn đoán nguyên nhân sốc và không chọn thuốc hay thiết bị. Cường độ điều trị hay tên máy đang chạy không tự định giai đoạn (SCAI 2026 nói rõ điều này), huyết áp bình thường cũng không bảo đảm tưới máu đủ. App chưa tiếp cận bảng chi tiết SCAI 2026 nên không in ngưỡng lactate cứng cho từng giai đoạn — đối chiếu bảng của cơ sở. Một lần chấm không phải câu chuyện: giai đoạn phải được chấm lại.';
    var themA = arr ? ' Ký hiệu (A) đi kèm vì có ngừng tuần hoàn và khả năng hồi phục thần kinh chưa chắc: nó không tự nâng giai đoạn, nhưng nó bắt mọi quyết định leo thang phải nói rõ phần tiên lượng thần kinh còn chưa biết.' : '';
    var nguon = 'SCAI SHOCK Classification Expert Consensus Update 2026; ESC ACS 2023, ACC/AHA ACS 2025 cho bối cảnh nhồi máu';

    var bang = {
      A: {
        nghia: 'SCAI A — có nguy cơ: huyết động ổn định, chưa giảm tưới máu, nhưng bệnh cảnh (nhồi máu lớn, suy tim mất bù, bệnh van nặng) đặt người bệnh vào tầm sốc.' + themA,
        ngay: [
          'Điều trị bệnh gốc đúng tốc độ của nó; ở giai đoạn này phòng sốc rẻ hơn chữa sốc rất nhiều',
          'Đặt ngưỡng gọi lại cụ thể cho điều dưỡng và bác sĩ trực: huyết áp, nhịp, nước tiểu, tri giác, khó thở',
          'Tránh các cú đẩy vào sốc không cần thiết: dịch quá tay, chẹn beta sớm khi sung huyết, an thần sâu không chuẩn bị huyết động'
        ],
        tiep: [
          'Siêu âm tim đánh giá chức năng hai thất và biến chứng; lactate nền khi bệnh cảnh đáng ngại',
          'Chấm lại SCAI khi tình trạng đổi hoặc sau thủ thuật lớn',
          'Biết trước ê-kíp sốc/trung tâm nhận là ai, trước khi cần tới họ'
        ],
        moc: 'Không có mốc thời gian riêng cho giai đoạn A; mốc thuộc về bệnh gốc (ví dụ tái tưới máu STEMI).',
        loaiTru: ['Yên tâm quá mức vì huyết áp đẹp: giảm tưới máu có thể đi trước tụt áp, nhất là ở người trẻ còn bù tốt']
      },
      B: {
        nghia: 'SCAI B — bắt đầu: huyết động đã bất ổn (tụt áp, nhịp nhanh, huyết động hệ thống bất thường) nhưng chưa có bằng chứng giảm tưới máu mô. Ranh giới B sang C là tưới máu, không phải một con số huyết áp.' + themA,
        ngay: [
          'Tìm và sửa nguyên nhân ngay: thiếu máu đang diễn, rối loạn nhịp, thiếu thể tích thật, chèn ép tim, biến chứng cơ học, thuốc vừa dùng',
          'Đo tưới máu thay vì đoán: lactate, tri giác, da và đổ đầy mao mạch, nước tiểu, khí máu',
          'Báo hồi sức/tim mạch sớm ở giai đoạn này — cuộc gọi ở B thường ngăn được cuộc gọi ở D'
        ],
        tiep: [
          'Siêu âm tại giường, theo dõi huyết áp sát hoặc xâm lấn khi diễn tiến không rõ',
          'Lactate nối tiếp và chấm lại SCAI sau mỗi can thiệp; quỹ đạo quan trọng hơn một giá trị',
          'Chuẩn bị sẵn đường leo thang (giường hồi sức, ê-kíp sốc, khả năng chuyển tuyến) trong lúc người bệnh còn chuyển được an toàn'
        ],
        moc: 'Không có mốc phút chính thức cho B; tinh thần của SCAI 2026 là đánh giá lại nối tiếp và không chờ giảm tưới máu mới gọi ê-kíp.',
        loaiTru: [
          'Dịch bolus phản xạ khi phổi đã sung huyết hoặc thất trái suy nặng',
          'Kết luận "chưa sốc" chỉ từ huyết áp trong khi chưa đo lactate/nước tiểu'
        ]
      },
      C: {
        nghia: 'SCAI C — kinh điển: đã có giảm tưới máu mô trên lâm sàng hoặc sinh hóa cần điều trị, thường kèm tụt áp. Giai đoạn này không được định nghĩa bằng thuốc đang dùng.' + themA,
        ngay: [
          'Kích hoạt ê-kíp sốc: hồi sức, tim mạch can thiệp, phẫu thuật tim mạch khi nghi biến chứng cơ học; một đầu mối điều phối thay vì nhiều cuộc gọi rời',
          'Nguyên nhân là điều trị: tái tưới máu thủ phạm ở nhồi máu, sửa rối loạn nhịp, giải chèn ép, xử lý biến chứng cơ học. Vận mạch/tăng co bóp đỡ tưới máu trong lúc làm việc đó, theo phác đồ cơ sở — app không chọn thuốc hay liều',
          'Đường truyền lớn, huyết áp xâm lấn, lactate/khí máu, ống thông tiểu, siêu âm tại giường; cân nhắc theo dõi huyết động xâm lấn theo khả năng cơ sở'
        ],
        tiep: [
          'Đánh giá lại tưới máu theo giờ: lactate xu hướng, nước tiểu, tri giác, da. Không cải thiện là thông tin, không phải thất bại cá nhân — nó đổi giai đoạn thành D và đổi cuộc bàn luận',
          'Hỗ trợ tuần hoàn cơ học: quyết định của ê-kíp sốc tại trung tâm có thiết bị và kinh nghiệm; việc của tuyến đầu là gọi và chuyển sớm khi còn kịp, kèm chống chỉ định đã kiểm',
          'Tìm sốc hỗn hợp (nhiễm khuẩn, chảy máu, thuyên tắc phổi) khi diễn tiến không khớp một nguyên nhân'
        ],
        moc: 'Nhồi máu kèm sốc: tái tưới máu khẩn, trần 2 giờ của ESC 2023 cho nguy cơ rất cao. Với sốc nói chung, SCAI 2026 nhấn đánh giá lại nối tiếp thay vì một mốc phút duy nhất.',
        loaiTru: [
          'Trước hỗ trợ tuần hoàn cơ học/chuyển tuyến: chảy máu đang hoạt động, tổn thương thần kinh không hồi phục đã rõ, bệnh đồng mắc giới hạn tiên lượng, đường vào mạch máu, nguyện vọng người bệnh và gia đình',
          'Leo thang vận mạch mãi mà không hỏi lại nguyên nhân và không gọi ê-kíp sốc'
        ]
      },
      D: {
        nghia: 'SCAI D — xấu đi: sốc nặng thêm hoặc không cải thiện dù đã điều trị ban đầu. Theo SCAI 2026, D là thất bại của chiến lược đỡ ban đầu, và chính quỹ đạo đó là chỉ định đổi chiến lược.' + themA,
        ngay: [
          'Nói thẳng trong ê-kíp là chiến lược hiện tại không đủ; thêm một vận mạch nữa theo quán tính không phải là đổi chiến lược',
          'Rà lại nguyên nhân bị bỏ sót: biến chứng cơ học mới, tái tắc, chèn ép tim, chảy máu, nhiễm khuẩn, thuyên tắc phổi, suy thất phải',
          'Ê-kíp sốc đầy đủ tại giường hoặc qua điện thoại với trung tâm nhận ngay bây giờ, gồm phẫu thuật tim mạch và hỗ trợ tuần hoàn cơ học'
        ],
        tiep: [
          'Cân nhắc leo thang hỗ trợ tuần hoàn, tái tưới máu bổ sung hoặc phẫu thuật theo nguyên nhân — quyết định của ê-kíp sốc, với chống chỉ định và tiên lượng thần kinh nói rõ',
          'Chuyển tuyến, nếu còn là lựa chọn, phải quyết ở D chứ đừng chờ E: người bệnh E thường không còn chuyển an toàn được nữa',
          'Hỗ trợ cơ quan song song: thông khí, thận, toan chuyển hóa; lactate và tưới máu nối tiếp để biết chiến lược mới có ăn thua không',
          'Trao đổi sớm và thật với gia đình về mức nặng và các đường còn lại'
        ],
        moc: 'Không có mốc phút chính thức; D tự nó là mốc — quyết định leo thang hoặc chuyển tuyến thuộc về giờ này, không phải ca sau.',
        loaiTru: [
          'Chống chỉ định hỗ trợ cơ học/phẫu thuật phải kiểm trước khi hứa với gia đình: thần kinh, chảy máu, bệnh đồng mắc, đường vào mạch',
          'Chuyển tuyến một người bệnh đang sụp mà không có ê-kíp và thiết bị đi kèm tương xứng'
        ]
      },
      E: {
        nghia: 'SCAI E — nguy kịch: sụp tuần hoàn thật hoặc sắp xảy ra, sốc kháng trị, có thể kèm ngừng tuần hoàn. Quyết định ở đây tính bằng phút và phải có ê-kíp đầy đủ, không phải một bác sĩ với một thang điểm.' + themA,
        ngay: [
          'Hồi sức theo ABC và phác đồ ngừng tuần hoàn khi cần; gọi ê-kíp sốc, can thiệp, phẫu thuật tim mạch, gây mê hồi sức cùng lúc',
          'Nguyên nhân sửa được trong vài phút vẫn phải tìm: chèn ép tim, tràn khí áp lực, rối loạn nhịp, tắc mạch vành thủ phạm, biến chứng cơ học',
          'Hỗ trợ tuần hoàn ngoài cơ thể/cơ học, khi cơ sở có và người bệnh đủ điều kiện, là quyết định của ê-kíp theo tiêu chí của trung tâm — app không ra chỉ định và không thay tiêu chí đó'
        ],
        tiep: [
          'Nếu tuần hoàn lập lại: tái tưới máu/sửa nguyên nhân khẩn, hồi sức sau ngừng tuần hoàn, đánh giá thần kinh theo thời gian chứ không kết luận sớm',
          'Nếu không có đường leo thang khả thi: quyết định giới hạn điều trị thuộc về ê-kíp điều trị cùng gia đình, dựa trên toàn cảnh — không bao giờ dựa trên một mình chữ E',
          'Ghi rõ thời gian, quỹ đạo SCAI và lý do từng quyết định lớn'
        ],
        moc: 'Phút, không phải giờ. Không khuyến cáo nào cho một mốc phút duy nhất cho E; tốc độ thuộc về phác đồ ê-kíp sốc của cơ sở.',
        loaiTru: [
          'Tiêu chí hỗ trợ ngoài cơ thể của trung tâm (thời gian ngừng tuần hoàn, thần kinh, bệnh đồng mắc, chảy máu) phải đối chiếu ngay, vì cửa sổ đủ điều kiện đóng nhanh',
          'Đừng dùng giai đoạn E một mình để ngừng chăm sóc, và đừng dùng nó một mình để bắt buộc leo thang'
        ]
      }
    };
    var b = bang[st];
    return { nghia: b.nghia, khong: khong, ngay: b.ngay, tiep: b.tiep, moc: b.moc, loaiTru: b.loaiTru, nguon: nguon };
  };

  /* ==========================================================================
     Wells — PE (≤4/>4 và <2/2–6/>6) và DVT (<2/≥2 và ≤0/1–2/≥3).
     Đường PE theo AHA/ACC 2026: xác suất thấp → PERC; thấp/trung bình →
     D-dimer hiệu chỉnh tuổi hoặc YEARS; cao → hình ảnh thẳng. Mỗi phác đồ là
     một gói đã thẩm định — không trộn ngưỡng của gói này vào gói kia.
     ========================================================================== */
  CHIEN_LUOC['wells'] = function (s, r) {
    var sc = r && so(r.val);
    if (sc === null) return null;
    var donVi = 'Ngưỡng D-dimer ở đây là đơn vị tương đương fibrinogen (FEU, ngưỡng thường 500 µg/L). Phòng xét nghiệm báo DDU thì con số khác hẳn và không quy đổi tùy tiện được — kiểm đơn vị trước khi áp ngưỡng';

    if (s.m === 'pe') {
      var khong = 'Wells cho xác suất trước xét nghiệm, không chẩn đoán thuyên tắc phổi và không xếp độ nặng. Hai mục 3 điểm đều là phán đoán lâm sàng nên cùng một người bệnh có thể nhận điểm khác nhau giữa hai bác sĩ. D-dimer cũng chỉ có nghĩa trong gói phác đồ đã chọn: ngưỡng cố định, hiệu chỉnh tuổi và YEARS được thẩm định riêng, trộn chúng vô điều kiện là tự chế một phác đồ chưa ai kiểm chứng. App không có trang tính PERC hay YEARS riêng; tiêu chí của chúng ghi đủ ở đây khi dải điểm này thật sự cần tới.';
      var years = 'YEARS đếm ba mục: dấu hiệu huyết khối tĩnh mạch sâu, ho ra máu, thuyên tắc phổi là chẩn đoán khả dĩ nhất. Không mục nào thì D-dimer dưới 1000 µg/L FEU loại trừ được; từ một mục thì ngưỡng là 500';
      var tuoi = 'D-dimer hiệu chỉnh tuổi (trên 50 tuổi: tuổi × 10 µg/L FEU) là đường thay thế được AHA/ACC 2026 ủng hộ ngang hàng';
      if (sc < 2) return {
        nghia: 'Wells PE ' + sc + ' điểm: thấp ở mô hình ba mức (<2), ít khả năng ở hai mức (≤4). Đây là dải duy nhất mà việc không xét nghiệm gì thêm có thể là đáp án đúng — nhưng chỉ qua PERC, không qua cảm giác.',
        khong: khong,
        ngay: [
          'Nếu xác suất lâm sàng tổng thể thật sự thấp (dưới khoảng 15%), đối chiếu đủ 8 mục PERC: tuổi <50, nhịp <100, SpO₂ ≥95%, không ho ra máu, không dùng estrogen, không tiền sử huyết khối tĩnh mạch, không sưng một chân, không phẫu thuật/chấn thương phải nằm viện trong 4 tuần',
          'Đủ cả 8 mục: thuyên tắc phổi coi như loại trừ không cần D-dimer hay hình ảnh, theo đường AHA/ACC 2026. Thiếu một mục là PERC không đạt — không có PERC gần đúng',
          'Mất ổn định huyết động thì bỏ qua mọi thang: hồi sức và hình ảnh khẩn'
        ],
        tiep: [
          'PERC không đạt: D-dimer theo gói của cơ sở. ' + years + '. ' + tuoi,
          'D-dimer dưới ngưỡng của gói đã chọn: dừng đường thuyên tắc phổi, tìm nguyên nhân khác cho triệu chứng',
          'D-dimer trên ngưỡng: CT động mạch phổi là hình ảnh được ưu tiên; siêu âm tĩnh mạch chi dưới trước khi có dấu hiệu chân rõ hoặc cần tránh cản quang'
        ],
        moc: 'Không có mốc giờ cho dải thấp ổn định; mốc là thứ tự đúng — PERC trước D-dimer, D-dimer trước hình ảnh.',
        loaiTru: [
          'PERC chỉ dùng khi xác suất tổng thể đã thấp; áp PERC lên người bệnh mình thật ra đang lo là dùng sai công cụ',
          'Chiến lược D-dimer được thẩm định ở người chưa dùng chống đông trong 24 giờ trước; thai kỳ có đường YEARS thích ứng riêng',
          donVi
        ],
        nguon: 'Wells gốc; ' + NGUON_PE
      };
      if (sc <= 6) return {
        nghia: 'Wells PE ' + sc + ' điểm: trung bình ở ba mức (2–6)' + (sc > 4 ? ', nhưng đã sang "nhiều khả năng" (>4) ở hai mức — đúng chỗ hai mô hình bất đồng, và phác đồ cơ sở phải nói trước nó đi theo mô hình nào.' : ', vẫn "ít khả năng" (≤4) ở hai mức.'),
        khong: khong + ' PERC không thuộc dải này: xác suất không còn đủ thấp để một bộ câu hỏi âm tính kết thúc việc.',
        ngay: [
          'D-dimer theo trọn gói của cơ sở, nếu người bệnh ổn định và phác đồ cho phép D-dimer ở xác suất này. ' + years,
          tuoi + ' — chọn một gói, đừng lấy ngưỡng dễ dãi nhất của mỗi gói',
          'Cân nhắc chống đông trong lúc chờ khi nghi ngờ đủ cao, hình ảnh sẽ chậm và nguy cơ chảy máu thấp; đó là quyết định lâm sàng theo phác đồ cơ sở, app không ra y lệnh'
        ],
        tiep: [
          'D-dimer trên ngưỡng của gói, hoặc phác đồ cơ sở không cho D-dimer ở mức này: CT động mạch phổi',
          'CT dương tính: chấm sPESI, đánh giá thất phải và troponin để xếp độ nặng — Wells hết việc tại đây',
          'Suy thận nặng, dị ứng cản quang, thai kỳ: siêu âm tĩnh mạch chi dưới và/hoặc xạ hình thông khí–tưới máu theo khả năng cơ sở'
        ],
        moc: 'Hình ảnh trong ca khi D-dimer dương tính; chống đông điều trị sớm trong 24 giờ đầu gắn với tử vong thấp hơn khi thuyên tắc phổi đã xác nhận (AHA/ACC 2026).',
        loaiTru: [
          donVi,
          'D-dimer sau khi đã chống đông, ung thư tiến triển, viêm/nhiễm khuẩn nặng, hậu phẫu: ngưỡng loại trừ kém tin cậy hoặc gần như luôn dương tính — cân nhắc hình ảnh thẳng',
          'Trước chống đông chờ hình ảnh: chảy máu đang hoạt động, phẫu thuật/chấn thương gần đây, giảm tiểu cầu nặng, thuốc chống đông đang dùng'
        ],
        nguon: 'Wells gốc; ' + NGUON_PE
      };
      return {
        nghia: 'Wells PE ' + sc + ' điểm: cao ở cả hai mô hình (>6 ba mức, >4 hai mức). Ở xác suất này D-dimer âm tính cũng không đủ để loại trừ, nên nó chỉ làm chậm việc.',
        khong: khong,
        ngay: [
          'Hình ảnh thẳng, bỏ D-dimer: CT động mạch phổi được ưu tiên (AHA/ACC 2026, khuyến cáo mạnh cho xác suất cao)',
          'Ổn định ABC, oxy theo SpO₂, đường truyền; kiểm huyết động kỹ vì tụt áp đổi toàn bộ đường đi',
          'Chống đông trong lúc chờ hình ảnh thường được cân nhắc khi nguy cơ chảy máu thấp và hình ảnh không có ngay — quyết định của bác sĩ theo phác đồ cơ sở, sau khi kiểm chống chỉ định'
        ],
        tiep: [
          'Mất ổn định huyết động và không chuyển tới CT an toàn được: siêu âm tim tại giường tìm quá tải thất phải, gọi ê-kíp thuyên tắc phổi/hồi sức ngay',
          'Xác nhận xong: sPESI + thất phải + troponin + lactate khi nặng để xếp độ nặng và nơi điều trị',
          'CT âm tính ở xác suất cao vẫn cần một lời giải thích cho bệnh cảnh, và đôi khi một thăm dò thứ hai — bàn với chẩn đoán hình ảnh thay vì đóng hồ sơ'
        ],
        moc: 'Hình ảnh khẩn trong ca; sốc hoặc tụt áp dai dẳng thì đường tái tưới máu được bàn ngay, không chờ đủ xét nghiệm.',
        loaiTru: [
          'Trước chống đông/tiêu sợi huyết: chảy máu đang hoạt động, xuất huyết nội sọ từng có, đột quỵ hay phẫu thuật sọ gần đây, chấn thương lớn gần đây, giảm tiểu cầu nặng',
          'Dịch bolus lớn ở suy thất phải có thể làm xấu thêm; đặt nội khí quản và an thần sâu cũng vậy — chuẩn bị huyết động trước'
        ],
        nguon: 'Wells gốc; ' + NGUON_PE
      };
    }

    if (s.m !== 'dvt') return null;
    var khongDvt = 'Wells DVT cho xác suất trước xét nghiệm của huyết khối tĩnh mạch sâu chi dưới có triệu chứng; nó không nói gì về huyết khối chi trên, huyết khối không triệu chứng hay thuyên tắc phổi đi kèm. Điểm 2 là chỗ hai mô hình bất đồng (nhiều khả năng ở hai mức, trung bình ở ba mức) nên phác đồ cơ sở phải chọn trước. D-dimer hay siêu âm thẳng đi theo trọn gói đã chọn, không trộn ngưỡng.';
    if (sc <= 0) return {
      nghia: 'Wells DVT ' + sc + ' điểm: thấp (≤0 ba mức, <2 hai mức).',
      khong: khongDvt,
      ngay: [
        'D-dimer độ nhạy cao là bước phân xử thường quy ở dải này: âm tính thì huyết khối tĩnh mạch sâu coi như loại trừ, không cần siêu âm',
        'Tìm nguyên nhân khác cho cái chân sưng đau — viêm mô tế bào, vỡ nang Baker, chấn thương cơ đều hay gặp hơn ở dải này'
      ],
      tiep: [
        'D-dimer dương tính: siêu âm đè ép tĩnh mạch chi dưới',
        'Dặn quay lại rõ ràng nếu sưng đau tăng, khó thở hay đau ngực xuất hiện'
      ],
      moc: 'Không có mốc giờ; D-dimer trong ca là đủ ở người ổn định.',
      loaiTru: [donVi, 'Đã dùng chống đông, triệu chứng kéo dài nhiều ngày, huyết khối chỉ ở bắp chân xa: D-dimer âm tính kém yên tâm hơn'],
      nguon: 'Wells gốc; ASH chẩn đoán huyết khối tĩnh mạch 2018 (phác đồ D-dimer/siêu âm của cơ sở quyết định gói)'
    };
    if (sc <= 2) return {
      nghia: 'Wells DVT ' + sc + ' điểm: trung bình ở ba mức (1–2)' + (sc === 2 ? ', nhưng điểm 2 đã là "nhiều khả năng" ở mô hình hai mức — phác đồ cơ sở quyết định D-dimer còn được đứng trước siêu âm hay không.' : ', ít khả năng ở hai mức.'),
      khong: khongDvt,
      ngay: [
        'Theo gói của cơ sở: D-dimer độ nhạy cao trước, hoặc siêu âm đè ép thẳng khi D-dimer nhiều khả năng dương tính sẵn (ung thư, hậu phẫu, viêm nặng, thai kỳ)',
        'Siêu âm sẽ chậm và nghi ngờ đủ cao: cân nhắc chống đông trong lúc chờ sau khi kiểm chảy máu — quyết định lâm sàng, app không ra y lệnh'
      ],
      tiep: [
        'Siêu âm âm tính mà D-dimer dương tính hoặc lâm sàng còn đáng ngại: siêu âm lại sau khoảng một tuần hoặc siêu âm toàn bộ chân, tùy phác đồ',
        'Huyết khối xác nhận: hỏi triệu chứng phổi, đánh giá nguy cơ chảy máu và nguyên nhân (ung thư, bất động, estrogen, tiền sử) trước khi chốt chống đông và thời gian'
      ],
      moc: 'Siêu âm trong ngày khi D-dimer dương tính; nếu phải chờ, quyết định chống đông chờ phải được ghi rõ thay vì để trống.',
      loaiTru: [donVi, 'Trước chống đông: chảy máu đang hoạt động, phẫu thuật/chấn thương gần đây, giảm tiểu cầu, suy thận nặng, thai kỳ (đổi lựa chọn thuốc)'],
      nguon: 'Wells gốc; ASH chẩn đoán huyết khối tĩnh mạch 2018 (phác đồ D-dimer/siêu âm của cơ sở quyết định gói)'
    };
    return {
      nghia: 'Wells DVT ' + sc + ' điểm: cao (≥3 ba mức, ≥2 hai mức). D-dimer âm tính ở dải này không đủ để đóng việc.',
      khong: khongDvt,
      ngay: [
        'Siêu âm đè ép tĩnh mạch thẳng, không để D-dimer đứng cổng',
        'Kiểm dấu hiệu nặng của chi: đau dữ dội, tím, căng cứng, mất mạch — huyết khối chậu–đùi nặng và phlegmasia là ca mạch máu khẩn, không phải ca siêu âm thường',
        'Chống đông trong lúc chờ siêu âm thường được cân nhắc khi nguy cơ chảy máu thấp — sau khi kiểm chống chỉ định, theo phác đồ cơ sở'
      ],
      tiep: [
        'Siêu âm âm tính ở xác suất cao: chưa xong — siêu âm lại nối tiếp, siêu âm toàn bộ chân hoặc hình ảnh tĩnh mạch chậu tùy bệnh cảnh',
        'Xác nhận: tầm soát triệu chứng thuyên tắc phổi, nguyên nhân và nguy cơ chảy máu; ung thư chưa biết chỉ tầm soát có chọn lọc theo lâm sàng, không quét toàn thân thường quy',
        'Huyết khối chậu–đùi nặng, triệu chứng nặng hoặc đe dọa chi: hội chẩn mạch máu/can thiệp về lấy huyết khối — app không ra chỉ định thủ thuật'
      ],
      moc: 'Siêu âm khẩn trong ca; đe dọa chi thì hội chẩn mạch máu ngay, không chờ lịch siêu âm thường.',
      loaiTru: ['Trước chống đông: chảy máu đang hoạt động, xuất huyết nội sọ, phẫu thuật/chấn thương gần đây, giảm tiểu cầu nặng, tăng huyết áp chưa kiểm soát'],
      nguon: 'Wells gốc; ASH chẩn đoán huyết khối tĩnh mạch 2018 (phác đồ D-dimer/siêu âm của cơ sở quyết định gói)'
    };
  };

  /* ==========================================================================
     sPESI 0 / ≥1 — độ nặng sau khi thuyên tắc phổi đã xác nhận. Hàm đọc chính
     ô huyết áp/SpO₂ đã nhập để không nói chung chung khi có dấu hiệu nặng.
     App không tự gán hạng A–E của AHA/ACC 2026.
     ========================================================================== */
  CHIEN_LUOC['spesi'] = function (s, r) {
    var sc = r && so(r.val);
    if (sc === null || sc < 0 || sc > 6) return null;
    var khong = 'sPESI không chứa thất phải, troponin, lactate hay kích thước cục huyết khối, và từ 1 điểm không phải thuyên tắc phổi nguy cơ cao: nhóm nặng nhất đòi mất ổn định huyết động (sốc, tụt áp dai dẳng, ngừng tuần hoàn). AHA/ACC 2026 xếp thuyên tắc phổi theo hạng A–E, trong đó điểm độ nặng chỉ là một đầu vào; app chưa tiếp cận chi tiết từng hạng trong văn bản gốc nên không tự gán hạng cho người bệnh này.';
    var nguon = 'Jiménez 2010; ' + NGUON_PE;

    if (sc === 0) return {
      nghia: 'sPESI 0/6: điểm độ nặng thấp, không mục nào dương tính. Đây là điều kiện cần cho đường điều trị ngoại trú hoặc xuất viện sớm, chưa phải giấy xuất viện.',
      khong: khong,
      ngay: [
        'Đối chiếu phần sPESI không hỏi: đau kiểm soát được chưa, có cần oxy không, nguy cơ chảy máu, chức năng thận, thuốc đang dùng, người bệnh có uống thuốc đều và quay lại được không',
        'Thất phải giãn rõ trên CT hoặc troponin tăng, nếu đã có, vẫn đáng một cuộc bàn với tim mạch dù điểm 0'
      ],
      tiep: [
        'Chống đông đường uống trực tiếp là đường thường quy khi đủ điều kiện (AHA/ACC 2026 ưu tiên DOAC hơn kháng vitamin K); lựa chọn và liều theo chức năng thận, cân nặng, tương tác và phác đồ cơ sở — app không in liều',
        'Hẹn theo dõi cụ thể trong tuần đầu, hướng dẫn dấu hiệu chảy máu và khó thở tăng, kế hoạch xét lại thời gian chống đông ở mốc 3–6 tháng theo yếu tố khởi phát',
        'Ung thư, thai kỳ, suy thận nặng, hội chứng kháng phospholipid: đường thuốc khác, hội chẩn trước khi chốt'
      ],
      moc: 'Chống đông điều trị sớm trong 24 giờ đầu. Liên hệ theo dõi trong tuần đầu và khám lại trước 3 tháng theo AHA/ACC 2026.',
      loaiTru: [
        'Chảy máu đang hoạt động hoặc nguy cơ chảy máu cao, giảm tiểu cầu nặng, phẫu thuật sắp tới',
        'Không có điều kiện theo dõi ngoại trú thật (ở xa, không liên lạc được, không mua được thuốc) — điểm 0 không sửa được điều đó'
      ],
      nguon: nguon
    };

    var nang = [];
    if (s.sbp) nang.push('huyết áp tâm thu dưới 100');
    if (s.spo2) nang.push('SpO₂ dưới 90%');
    if (s.hr) nang.push('nhịp từ 110');
    return {
      nghia: 'sPESI ' + sc + '/6: điểm độ nặng tăng, không còn thấp.' +
        (nang.length ? ' Chính các ô đã nhập (' + nang.join(', ') + ') là dấu hiệu sinh lý, không chỉ là tuổi hay bệnh nền, nên người này cần được xếp độ nặng đầy đủ ngay trong ca.' : ' Điểm đến từ tuổi/bệnh nền chứ chưa từ sinh lý, nhưng đường ngoại trú vẫn đã đóng cho tới khi thất phải và troponin được biết.'),
      khong: khong,
      ngay: [
        'Nhập viện theo dõi; kiểm huyết động kỹ trước tiên vì tụt áp dai dẳng/sốc đổi toàn bộ đường điều trị, kể cả khi huyết áp lúc chấm điểm chưa sụp',
        'Chống đông điều trị sớm sau khi kiểm chảy máu; khi cần thuốc tiêm trước, AHA/ACC 2026 ưu tiên heparin trọng lượng phân tử thấp hơn heparin không phân đoạn ở phần lớn người bệnh nhập viện, trừ khi suy thận nặng, nguy cơ chảy máu cao hoặc thủ thuật/ECMO đang được tính tới',
        'Lactate, khí máu khi khó thở rõ, ECG; oxy theo SpO₂. Dịch truyền thận trọng từng lượng nhỏ — thất phải quá tải xấu đi với bolus lớn'
      ],
      tiep: [
        'Hình ảnh thất phải (CT đã có hoặc siêu âm tim) và troponin tách nhóm trung bình-cao khỏi trung bình-thấp; cả hai bất thường là nhóm cần theo dõi sát nhất trong số người còn ổn định huyết động',
        'Ê-kíp thuyên tắc phổi (PERT) hoặc hội chẩn tim mạch–hồi sức cho nhóm độ nặng tăng, theo tổ chức của cơ sở',
        'Tái tưới máu (tiêu sợi huyết toàn thân, can thiệp qua ống thông, phẫu thuật) thuộc về sốc/tụt áp dai dẳng và một số ca xấu đi được chọn lọc; tiêu sợi huyết thường quy ở người ổn định gây hại do chảy máu. App trình bày ranh giới đó, quyết định thuộc về ê-kíp',
        'Xấu đi trong lúc theo dõi (tụt áp, lactate tăng, oxy xấu dần) là chỉ định bàn lại tái tưới máu cứu vãn ngay, không chờ lịch'
      ],
      moc: 'Chống đông trong 24 giờ đầu, sớm hơn khi nặng. Theo dõi sát 24–72 giờ đầu ở nhóm trung bình-cao; sốc thì đường tái tưới máu tính bằng phút.',
      loaiTru: KIEM_TIEU_SOI_HUYET.concat([
        'Trước chống đông: chảy máu đang hoạt động, giảm tiểu cầu nặng, phẫu thuật/chấn thương gần đây',
        'Đặt nội khí quản và an thần sâu ở suy thất phải có thể làm sụp tuần hoàn — chuẩn bị vận mạch và ê-kíp trước'
      ]),
      nguon: nguon
    };
  };

  /* ==========================================================================
     QTc — chưa kéo dài / kéo dài (≥450 nam, ≥460 nữ) / rõ (≥470/480) / ≥500.
     Hàm tính lại từ qt/hr đúng như logic.js để biết công thức nào gắn nhãn.
     Không liều thuốc chống xoắn đỉnh: phác đồ rối loạn nhịp của cơ sở quyết.
     ========================================================================== */
  CHIEN_LUOC['qtc'] = function (s, r) {
    if (!r) return null;
    var qt = so(s.qt), hr = so(s.hr);
    if (!qt || !hr) return null;
    var rr = 60 / hr;
    var baz = Math.round(qt / Math.sqrt(rr)), fri = Math.round(qt / Math.cbrt(rr));
    var cucTri = hr < 60 || hr > 100;
    var pref = cucTri ? fri : baz, congThuc = cucTri ? 'Fridericia' : 'Bazett';
    var lim = s.sex === 'male' ? 450 : 460, p99 = s.sex === 'male' ? 470 : 480;
    var khong = 'QTc là một phép hiệu chỉnh, không phải nguy cơ xoắn đỉnh của riêng người này: QRS rộng, rung nhĩ, sóng U dính sóng T, đo sai chuyển đạo và nhịp cực trị đều làm số kém tin cậy, và Bazett (' + baz + ' ms) với Fridericia (' + fri + ' ms) có thể nằm hai phía của cùng một mốc. Nguy cơ thật còn nằm ở thuốc, kali/magie, nhịp chậm và khoảng nghỉ dài — những thứ thang không chứa.';
    var nguon = 'Bazett/Fridericia 1920; AHA/ACC/HRS về QT kéo dài mắc phải và xoắn đỉnh';

    if (pref < lim) return {
      nghia: 'QTc ' + pref + ' ms theo ' + congThuc + ', chưa tới mốc kéo dài ' + lim + ' ms cho giới này.',
      khong: khong + ' Một QTc bình thường hôm nay cũng không bảo đảm cho đơn thuốc ngày mai.',
      ngay: [
        'Không việc gì phải làm vì con số này một mình; ghi lại làm nền nếu sắp dùng thuốc kéo dài QT',
        'Kiểm nhanh danh sách thuốc khi kê thêm thuốc chống loạn nhịp, kháng sinh macrolid/fluoroquinolon, chống nôn hay chống loạn thần'
      ],
      tiep: [
        'ECG lại sau khi bắt đầu hoặc tăng liều thuốc kéo dài QT, nhất là khi có suy thận/gan, hạ kali hoặc nhịp chậm',
        'Điện giải khi bệnh cảnh gợi ý (nôn, tiêu chảy, lợi tiểu) chứ không vì QTc này'
      ],
      moc: '',
      loaiTru: ['QRS rộng hoặc máy đo tự động nghi ngờ: đo tay trước khi tin con số'],
      nguon: nguon
    };
    if (pref < 500) return {
      nghia: 'QTc ' + pref + ' ms theo ' + congThuc + (pref >= p99 ? ', đã qua khoảng ' + p99 + ' ms tức bách phân vị 99 — kéo dài rõ, không còn là dao động đo.' : ', qua mốc kéo dài ' + lim + ' ms nhưng chưa tới 500 ms.'),
      khong: khong,
      ngay: [
        'Rà soát thuốc là việc có ích nhất lúc này: thuốc kéo dài QT đang dùng, tương tác làm tăng nồng độ, thuốc mới thêm gần đây. Dừng hay đổi thuốc nào là quyết định của bác sĩ điều trị cùng dược lâm sàng, cân với chỉ định của thuốc đó',
        'Kiểm kali, magie, canxi, chức năng thận; bù điện giải theo phác đồ cơ sở',
        'Hỏi ngất, tiền sử gia đình đột tử, và xem ECG cũ: kéo dài mới xuất hiện khác hẳn kéo dài đã có từ lâu'
      ],
      tiep: [
        'ECG lại sau khi sửa điện giải/thuốc để biết QTc có rút lại không; theo dõi nhịp khi còn nhiều yếu tố chồng nhau',
        'Tránh chồng thêm thuốc kéo dài QT; ghi cảnh báo vào hồ sơ/đơn thuốc',
        'Hội chẩn tim mạch khi nghi QT dài bẩm sinh, ngất không giải thích được, hoặc QTc không rút sau khi đã sửa nguyên nhân mắc phải'
      ],
      moc: 'ECG kiểm tra lại trong ca hoặc trong ngày tùy mức chồng yếu tố; không khuyến cáo nào cho một mốc giờ duy nhất ở dải này.',
      loaiTru: [
        'Nhịp chậm, khoảng nghỉ dài sau ngoại tâm thu, hạ kali/magie: tổ hợp này nguy hiểm hơn con số QTc một mình gợi ý',
        'Đo tay lại khi QRS rộng, rung nhĩ hay sóng U rõ trước khi đổi điều trị lớn vì một con số máy in'
      ],
      nguon: nguon
    };
    return {
      nghia: 'QTc ' + pref + ' ms theo ' + congThuc + ', từ 500 ms trở lên: mốc cảnh báo mạnh bất kể giới, nguy cơ xoắn đỉnh tăng rõ từ đây.',
      khong: khong + ' Trên 500 cũng không nói được xoắn đỉnh sẽ xảy ra, và dưới 500 không hứa là không — đây là mốc hành động, không phải lời tiên tri.',
      ngay: [
        'Theo dõi nhịp liên tục có khả năng sốc điện ngay; xác nhận lại bằng đo tay nhưng đừng để việc đo lại làm chậm theo dõi',
        'Ngừng các thuốc kéo dài QT có thể ngừng được và kiểm/bù kali, magie, canxi theo phác đồ cơ sở — quyết định thuốc cụ thể thuộc về bác sĩ điều trị, app không in liều',
        'Hội chẩn tim mạch/hồi sức trong ca; chuẩn bị sẵn đường xử trí xoắn đỉnh của cơ sở (magie tĩnh mạch, tăng nhịp nền bằng tạo nhịp hoặc thuốc khi xoắn đỉnh tái diễn do nhịp chậm, sốc điện khi không mạch) để ê-kíp quyết ngay nếu nó xảy ra'
      ],
      tiep: [
        'Tìm nguyên nhân đầy đủ: thuốc và tương tác, điện giải, suy thận/gan, nhịp chậm/block nhĩ thất, thiếu máu cơ tim, tăng áp lực nội sọ, QT dài bẩm sinh lộ diện',
        'ECG nối tiếp tới khi QTc rút rõ; giường theo dõi cho tới lúc đó',
        'Ghi cảnh báo thuốc vào hồ sơ và dặn người bệnh mang danh sách thuốc cần tránh'
      ],
      moc: 'Theo dõi ngay trong ca; xoắn đỉnh không mạch là ngừng tuần hoàn và đi theo phác đồ hồi sức của cơ sở, không theo thang điểm.',
      loaiTru: [
        'Thuốc chống loạn nhịp kéo dài QT thêm (nhóm Ia/III) có thể làm xoắn đỉnh nặng hơn — kiểm trước mọi thuốc chống loạn nhịp ở người này',
        'Nhịp chậm và khoảng nghỉ dài là ngòi nổ thường gặp nhất; chẹn beta hay thuốc làm chậm nhịp thêm cần cân nhắc rất kỹ'
      ],
      nguon: nguon
    };
  };

  /* ==========================================================================
     MAP — ngoài sốc nhiễm khuẩn chỉ báo số, không nhãn nguy cơ. Trong sốc
     nhiễm khuẩn: SSC 2026, 65 mmHg, tuổi ≥65 là khoảng 60–65.
     ========================================================================== */
  CHIEN_LUOC['map'] = function (s, r) {
    var m = r && so(r.val);
    if (m === null) return null;

    if (s.ctx !== 'septic') return {
      nghia: 'MAP ' + m + ' mmHg từ huyết áp ' + s.sbp + '/' + s.dbp + '. Ngoài sốc nhiễm khuẩn, app cố ý không gắn nhãn nguy cơ hay mục tiêu cho con số này.',
      khong: '65 mmHg là mục tiêu ban đầu của sốc nhiễm khuẩn, không phải ngưỡng tưới máu của mọi người; và một MAP cao cũng không có nhãn chung tách khỏi bệnh cảnh — đột quỵ thiếu máu, xuất huyết não, chấn thương sọ não, tăng huyết áp mạn và thai kỳ đều có khung riêng. Áp lực cũng chưa phải lưu lượng: mạch co mạnh có thể giữ MAP đẹp trong khi mô đang thiếu tưới máu.',
      ngay: [
        'Đọc con số cùng tưới máu thật: tri giác, da và đổ đầy mao mạch, nước tiểu, lactate khi có lý do',
        'Đặt nó vào khung của bệnh cảnh đang điều trị thay vì so với 65 theo thói quen'
      ],
      tiep: [
        'Nghi sốc: phân loại sốc trước (tim, phân bố, giảm thể tích, tắc nghẽn) vì cùng một MAP dẫn tới điều trị ngược nhau',
        'Đo lại đúng kỹ thuật khi con số không khớp lâm sàng: cỡ băng, tay, tư thế, rung nhĩ'
      ],
      moc: '',
      loaiTru: ['Đừng đuổi một MAP "đẹp" bằng dịch hay vận mạch khi chưa biết bệnh cảnh đòi gì'],
      nguon: 'SSC 2026 cho bối cảnh sốc nhiễm khuẩn; ngoài bối cảnh đó app không áp mục tiêu nào'
    };

    var gia = +s.age >= 65;
    var mucTieu = gia ? 'khoảng 60–65 mmHg' : '65 mmHg';
    var duoi = gia ? m < 60 : m < 65;
    var trong = gia ? (m >= 60 && m <= 65) : m >= 65;
    var khong = 'Đạt áp lực chưa chứng minh tưới máu đã đủ, và SSC 2026 không khuyên đuổi lactate về bình thường bằng dịch. Mục tiêu ban đầu cũng không phải mục tiêu cho cả đợt bệnh: tăng huyết áp mạn, bệnh thận hay tưới máu còn xấu có thể khiến ê-kíp chọn khác đi, với lý do ghi rõ. Phân biệt với định nghĩa Sepsis-3 (cần vận mạch giữ MAP ≥65 kèm lactate >2 mmol/L dù đã bù dịch) — đó là tiêu chí gọi tên, không phải mục tiêu điều trị cho mọi tuổi.';
    var nguon = 'Surviving Sepsis Campaign 2026; Sepsis-3 2016 cho định nghĩa';

    if (duoi) return {
      nghia: 'MAP ' + m + ' mmHg, dưới mục tiêu ban đầu ' + mucTieu + (gia ? ' cho tuổi từ 65' : '') + ' của SSC 2026 trong sốc nhiễm khuẩn.',
      khong: khong,
      ngay: [
        'Hồi sức sốc nhiễm khuẩn chạy trọn gói chứ không chỉ đuổi con số: lactate, cấy máu trước kháng sinh khi không làm chậm, kháng sinh sớm, dịch tinh thể theo phác đồ cơ sở và đáp ứng thật',
        'MAP còn thấp trong hoặc sau dịch: norepinephrine là vận mạch đầu tay của SSC 2026, và đường ngoại vi tạm thời tốt hơn là chờ đường trung tâm trong khi áp lực vẫn sụp. Thuốc, liều và đường dùng theo phác đồ cơ sở — app không ra y lệnh',
        'Tìm ổ nhiễm và kiểm soát ổ song song; vận mạch không thay được việc dẫn lưu một ổ áp xe'
      ],
      tiep: [
        'Lactate nối tiếp cùng đổ đầy mao mạch, tri giác, nước tiểu để biết hồi sức có ăn thua không; dịch tiếp theo cá thể hóa theo đáp ứng, không phản xạ theo lactate',
        'Huyết áp xâm lấn khi vận mạch leo thang; siêu âm tim khi nghi thành phần tim hoặc không đáp ứng như kỳ vọng',
        'Vận mạch thứ hai, corticoid và hỗ trợ cơ quan theo phác đồ sốc của cơ sở'
      ],
      moc: 'Kháng sinh càng sớm càng tốt, trong giờ đầu khi sốc rõ; lactate lại sau 2–4 giờ khi ban đầu trên 2 mmol/L. Mục tiêu MAP ban đầu ' + mucTieu + ' (SSC 2026; giữ đúng một con số là không thực tế, khoảng quanh nó mới là cách làm).',
      loaiTru: [
        'Dịch quá tay ở suy tim/suy thận: khám phổi và đánh giá đáp ứng dịch trước mỗi bolus tiếp',
        'Tụt áp không phải do nhiễm khuẩn (chảy máu, thuyên tắc phổi, chèn ép tim) — sốc hỗn hợp hay bị bỏ sót đúng ở bước này'
      ],
      nguon: nguon
    };
    if (trong) return {
      nghia: 'MAP ' + m + ' mmHg, ' + (gia ? 'trong khoảng ban đầu ' + mucTieu + ' cho tuổi từ 65' : m > 80 ? 'đã vượt xa mục tiêu ban đầu 65 mmHg — câu hỏi không còn là nâng áp lực mà là vận mạch có đang thừa không và tưới máu có theo kịp không' : 'đã đạt mục tiêu ban đầu ' + mucTieu + ' của SSC 2026') + '.',
      khong: khong,
      ngay: [
        'Đừng dừng hồi sức ở con số áp lực: lactate, đổ đầy mao mạch, tri giác và nước tiểu mới nói tưới máu đã theo kịp chưa',
        'Không cần đẩy MAP cao hơn mục tiêu theo thói quen; SSC 2026 khuyến cáo 65 hơn là mục tiêu cao hơn' + (gia ? ', và ở tuổi này khoảng 60–65 là đủ làm mục tiêu ban đầu' : '')
      ],
      tiep: [
        'Lactate nối tiếp; dịch thêm chỉ khi còn đáp ứng dịch và tưới máu còn thiếu, không phải để lactate về bình thường bằng mọi giá',
        'Giảm vận mạch dần khi tưới máu giữ được; kiểm soát ổ nhiễm và xuống thang kháng sinh theo kết quả cấy',
        'Theo dõi quá tải dịch trong 24–72 giờ tới, khi giai đoạn hồi sức chuyển sang giai đoạn rút dịch'
      ],
      moc: 'Lactate lại sau 2–4 giờ khi ban đầu trên 2 mmol/L (SSC 2026).',
      loaiTru: ['MAP đạt mà lactate tăng, nước tiểu mất hoặc tri giác xấu đi: đó là hồi sức chưa đủ hoặc chẩn đoán chưa đúng, không phải thành công'],
      nguon: nguon
    };
    return {
      nghia: 'MAP ' + m + ' mmHg, trên khoảng ban đầu ' + mucTieu + ' cho tuổi từ 65 của SSC 2026.',
      khong: khong,
      ngay: [
        'Nếu đang dùng vận mạch, đây là lúc hỏi có giảm được không: SSC 2026 gợi ý khoảng 60–65 ở tuổi từ 65 thay vì khoảng cao hơn, vì đẩy áp lực cao hơn không cho thêm lợi ích mà thêm phơi nhiễm vận mạch',
        'Kiểm tưới máu trước khi giảm: lactate, nước tiểu, tri giác, da. Tưới máu xấu mà áp lực cao là bài toán khác, không giải bằng thêm vận mạch'
      ],
      tiep: [
        'Giảm vận mạch từng bước có theo dõi; mục tiêu cá thể hóa cao hơn cần một lý do cụ thể ghi trong hồ sơ (ví dụ tăng huyết áp mạn nặng kèm tưới máu thận còn xấu)',
        'Rà lại dịch đã cho và dấu hiệu quá tải; lactate nối tiếp tới khi xu hướng rõ'
      ],
      moc: 'Lactate lại sau 2–4 giờ khi ban đầu trên 2 mmol/L (SSC 2026).',
      loaiTru: ['Đừng giảm vận mạch chỉ vì một lần đo cao khi tưới máu chưa ổn hoặc đo chưa đáng tin'],
      nguon: nguon
    };
  };
})();
