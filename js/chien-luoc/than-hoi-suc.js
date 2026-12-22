/* ============================================================================
   Chiến lược sau điểm — Thận và hồi sức cấp cứu (8 thang trong bản đang dùng)
   egfr, crcl, kdigo_ckd, kdigo_aki, fena, fwd, news2, qsofa

   Mỗi hàm đọc đúng nhập liệu s (đơn vị SI nội bộ) và kết quả r của calc()
   trong js/logic.js, rồi đổi nội dung theo dải điểm thật. App trình bày tiêu
   chí để bác sĩ quyết: không tự chỉ định lọc máu, kháng sinh, dịch truyền
   hay mức chăm sóc. Người bệnh không ổn định thì ABC thắng việc tính điểm.
   ============================================================================ */
var CHIEN_LUOC = (typeof CHIEN_LUOC !== 'undefined') ? CHIEN_LUOC : {};

(function () {
  'use strict';

  /* Số kiểu Việt Nam, bỏ số 0 thừa ở đuôi. */
  function so(x, d) {
    var v = Number(x);
    if (!isFinite(v)) return String(x);
    var t = v.toFixed(d == null ? 0 : d);
    if (t.indexOf('.') >= 0) t = t.replace(/0+$/, '').replace(/\.$/, '');
    return t.replace('.', ',');
  }
  function co(x) { return x != null && x !== '' && isFinite(Number(x)); }

  /* --------------------------------------------------------------------------
     eGFR (CKD-EPI 2021) — hạng G của lần đo này, không phải chẩn đoán CKD.
     Việc đầu tiên ở mọi dải thấp là tách cấp khỏi mạn, vì cùng một con số
     dẫn tới hai việc hoàn toàn khác nhau.
     -------------------------------------------------------------------------- */
  CHIEN_LUOC['egfr'] = function (s, r) {
    if (!r || !co(r.val)) return null;
    var e = +r.val;
    var coCys = co(s.cys);
    var khongChung =
      'Một lần đo không chẩn đoán bệnh thận mạn (cần bất thường kéo dài ít nhất 3 tháng), ' +
      'không cho biết nguyên nhân, và không thay uACR để phân tầng nguy cơ. Công thức giả định ' +
      'creatinine ổn định, nên khi creatinine đang lên hoặc xuống nhanh, eGFR luôn chậm hơn mức lọc thật.';
    var nguon = 'KDIGO bệnh thận mạn 2024; CKD-EPI 2021 (Inker 2021)';
    var loaiTruChung = [
      'Khối cơ rất thấp hoặc rất cao, cắt cụt, suy dinh dưỡng, bệnh thần kinh cơ, ăn nhiều đạm/bổ sung creatine: creatinine lệch khỏi mức lọc' +
        (coCys ? ' — đã có cystatin C nên số chính đỡ lệ thuộc khối cơ hơn' : ' — cân nhắc cystatin C nếu quyết định nằm sát một mốc'),
      'Thuốc chặn bài tiết creatinine ở ống thận (trimethoprim, cimetidine, một số thuốc ức chế tyrosine kinase) làm creatinine tăng mà mức lọc không đổi',
      'Đang lọc máu, suy thận cấp đang diễn tiến, hoặc thai kỳ: không diễn giải eGFR như mức lọc ổn định'
    ];

    if (e >= 90) return {
      nghia: 'eGFR ' + so(e) + ' là hạng G1 của lần đo này. Mức lọc còn bảo tồn, nhưng bệnh thận vẫn có thể đang hoạt động ở phía albumin niệu hoặc cặn niệu mà con số này không nhìn thấy.',
      khong: khongChung,
      ngay: [
        'Không cần xử trí thận cấp chỉ vì con số này; đối chiếu creatinine cũ xem đây có phải nền của người bệnh không',
        'Đo huyết áp và rà soát yếu tố nguy cơ (đái tháo đường, tăng huyết áp, bệnh tim mạch) để quyết có cần sàng lọc thận hay không'
      ],
      tiep: [
        'Người có nguy cơ: uACR kèm tổng phân tích nước tiểu, vì G1 kèm albumin niệu vẫn là bệnh thận mạn',
        'Chỉ cần siêu âm thận khi có dấu hiệu gợi ý (tắc nghẽn, sỏi, thận đa nang, tiểu máu không rõ nguyên nhân)'
      ],
      moc: 'Bất thường phải tồn tại ít nhất 3 tháng mới gọi là bệnh thận mạn.',
      loaiTru: loaiTruChung,
      nguon: nguon
    };

    if (e >= 60) return {
      nghia: 'eGFR ' + so(e) + ' là hạng G2, mức lọc giảm nhẹ. Ở người lớn tuổi đây có thể chỉ là lão hóa thận, nhưng nếu creatinine vừa mới đổi thì nó là chuyện của hôm nay chứ không phải của tuổi.',
      khong: khongChung,
      ngay: [
        'So creatinine cũ trước tiên: tăng ≥26,5 µmol/L trong 48 giờ hoặc ≥1,5 lần trong 7 ngày là đường tổn thương thận cấp, không phải đường bệnh thận mạn',
        'Kiểm tra thể tích, huyết áp và thuốc đang dùng (NSAID, ức chế hệ renin-angiotensin, lợi tiểu) nếu số này mới xuất hiện'
      ],
      tiep: [
        'uACR và cặn niệu để biết có tổn thương thận thật hay không; G2 không albumin niệu và không dấu hiệu khác thì chưa phải bệnh thận mạn',
        'Lặp lại creatinine sau ít nhất 3 tháng nếu cần xác nhận mạn tính, sớm hơn nếu nghi cấp tính'
      ],
      moc: 'Xác nhận mạn tính sau ≥3 tháng; nghi cấp thì lặp lại trong 24–48 giờ.',
      loaiTru: loaiTruChung,
      nguon: nguon
    };

    if (e >= 45) return {
      nghia: 'eGFR ' + so(e) + ' là hạng G3a. Nếu kéo dài trên 3 tháng thì đây đã là bệnh thận mạn dù không có albumin niệu, và nguy cơ tim mạch bắt đầu nặng hơn nguy cơ phải lọc máu.',
      khong: khongChung,
      ngay: [
        'Tách cấp khỏi mạn bằng creatinine cũ và nước tiểu trước khi gắn nhãn giai đoạn',
        'Rà soát liều mọi thuốc thải qua thận và thuốc độc thận; NSAID và thuốc cản quang cần cân nhắc kỹ từ dải này',
        'Đo huyết áp chuẩn hóa, kiểm tra phù và thể tích'
      ],
      tiep: [
        'uACR, cặn niệu, điện giải, bicarbonate, canxi/phospho, hemoglobin; siêu âm thận nếu chưa rõ nguyên nhân',
        'Đánh giá điều kiện dùng ức chế hệ renin-angiotensin và SGLT2i theo huyết áp, kali, albumin niệu, đái tháo đường và suy tim — KDIGO 2024 khuyến cáo SGLT2i khi eGFR ≥20 kèm đái tháo đường týp 2, hoặc uACR ≥20 mg/mmol, hoặc suy tim; ô eGFR một mình không tự chỉ định',
        'Chuyển thận học nếu albumin niệu nặng, tiểu máu kèm trụ, giảm eGFR nhanh hoặc nguyên nhân không rõ'
      ],
      moc: 'Tần suất theo dõi tối thiểu nằm ở ô G–A cụ thể (G3a là 1–3 lần/năm tùy albumin niệu), tăng thêm khi đổi thuốc hay bệnh cấp.',
      loaiTru: loaiTruChung.concat([
        'Đang mất thể tích, tụt huyết áp hoặc tổn thương thận cấp: hoãn khởi trị SGLT2i/ức chế renin-angiotensin cho tới khi ổn định, và kiểm tra kali cùng creatinine 1–2 tuần sau khi bắt đầu hoặc tăng liều'
      ]),
      nguon: nguon
    };

    if (e >= 30) return {
      nghia: 'eGFR ' + so(e) + ' là hạng G3b. Biến chứng của bệnh thận mạn — thiếu máu, rối loạn khoáng xương, toan chuyển hóa, tăng kali — bắt đầu xuất hiện thật ở dải này, nên việc chính chuyển từ "theo dõi" sang "tìm biến chứng".',
      khong: khongChung,
      ngay: [
        'Đối chiếu creatinine cũ: G3b mới xuất hiện trong bệnh cấp là tổn thương thận cấp cho tới khi chứng minh ngược lại',
        'Điện giải, bicarbonate và điện tâm đồ nếu kali cao hoặc chưa biết kali; kiểm tra thể tích và huyết áp',
        'Dừng hoặc chỉnh thuốc độc thận và thuốc tích lũy (NSAID, metformin khi đang bệnh cấp, kháng sinh thải qua thận, thuốc chống đông theo nhãn từng thuốc)'
      ],
      tiep: [
        'uACR, cặn niệu, hemoglobin, canxi/phospho/PTH, albumin; siêu âm thận và tìm nguyên nhân nếu chưa có chẩn đoán',
        'Đánh giá ức chế renin-angiotensin, SGLT2i (eGFR vẫn ≥20) và statin theo điều kiện từng người; tiêm phòng và tư vấn muối, đạm, tránh NSAID',
        'Chuyển thận học nếu eGFR đang tụt nhanh, albumin niệu nặng, tăng kali khó kiểm soát hoặc nguyên nhân không rõ — đừng chờ tới dưới 30 mới nghĩ tới'
      ],
      moc: 'G3b theo dõi tối thiểu 2–3 lần/năm tùy ô albumin niệu; giảm eGFR bền vững >20% (hoặc >30% sau khi bắt đầu ức chế renin-angiotensin/SGLT2i) là mốc phải đi tìm nguyên nhân.',
      loaiTru: loaiTruChung.concat([
        'Tăng kali, tụt huyết áp hoặc mất thể tích đang diễn ra: xử trí trước, thuốc bảo vệ thận dài hạn để sau',
        'Cản quang iod không bị cấm tuyệt đối ở dải này, nhưng cần cân nhắc lợi ích, bù dịch theo thể tích và tránh chồng thêm độc thận'
      ]),
      nguon: nguon
    };

    if (e >= 15) return {
      nghia: 'eGFR ' + so(e) + ' là hạng G4, giảm nặng. Đây là mốc KDIGO 2024 khuyên chuyển thận học, và ở khoa cấp cứu câu hỏi quan trọng nhất là số này cũ hay mới.',
      khong: khongChung + ' G4 cũng không tự nó là chỉ định lọc máu.',
      ngay: [
        'Loại trừ tổn thương thận cấp chồng lên mạn: creatinine cũ, nước tiểu, thể tích, thuốc mới, tắc nghẽn (sờ cầu bàng quang, siêu âm tại giường)',
        'Điện giải, khí máu/bicarbonate, điện tâm đồ, hemoglobin; khám phù phổi, tràn dịch màng ngoài tim và dấu hiệu urê huyết',
        'Dừng thuốc độc thận, chỉnh liều toàn bộ thuốc thải qua thận, tránh lấy ven và đặt kim ở tay không thuận để bảo tồn tĩnh mạch'
      ],
      tiep: [
        'Hội chẩn thận học trong đợt này nếu chưa từng được theo dõi, hoặc nếu có biến chứng',
        'uACR, cặn niệu, canxi/phospho/PTH, sắt, siêu âm thận; rà soát nguyên nhân còn đảo ngược được',
        'Bàn sớm về hướng điều trị thay thế thận, ghép thận hoặc điều trị bảo tồn theo lựa chọn của người bệnh — chuẩn bị đường mạch cần nhiều tháng nên không để tới G5'
      ],
      moc: 'G4 theo dõi tối thiểu 3 lần/năm, 4+ khi albumin niệu A3. eGFR <30 là tiêu chí chuyển thận học của KDIGO 2024.',
      loaiTru: loaiTruChung.concat([
        'SGLT2i chỉ khởi trị khi eGFR ≥20; đã đang dùng thì KDIGO 2024 khuyên tiếp tục cả khi xuống dưới 20 nếu dung nạp được và chưa lọc máu',
        'Metformin, thuốc cản quang, aminoglycoside và NSAID cần quyết định riêng từng ca ở dải này, không dùng theo thói quen'
      ]),
      nguon: nguon
    };

    return {
      nghia: 'eGFR ' + so(e) + ' là hạng G5, suy thận. Con số nói mức lọc rất thấp, nhưng việc làm ngay phụ thuộc hoàn toàn vào biến chứng đang có và tốc độ đi tới đây.',
      khong: khongChung + ' G5 không đồng nghĩa phải lọc máu hôm nay: bắt đầu thay thế thận dựa trên triệu chứng, biến chứng kháng trị và lựa chọn của người bệnh, không dựa trên một mốc eGFR.',
      ngay: [
        'ABC và tìm biến chứng đe dọa tính mạng trước: tăng kali (điện tâm đồ ngay), toan chuyển hóa nặng, phù phổi kháng lợi tiểu, viêm màng ngoài tim, bệnh não urê huyết, chảy máu',
        'Xác định đây là cấp, mạn hay cấp chồng mạn bằng creatinine cũ, kích thước thận và nước tiểu — phần cấp có thể còn đảo ngược được',
        'Hội chẩn thận học cấp; giữ người bệnh nhịn ăn và tránh chọc ven tay không thuận trong lúc chờ quyết định đường mạch',
        'Dừng thuốc độc thận và chỉnh liều mọi thuốc; truyền dịch chỉ theo thể tích thật, không "bù cho thận" khi đã thừa dịch'
      ],
      tiep: [
        'Điện giải, khí máu, canxi/phospho, hemoglobin, siêu âm thận và bàng quang; loại trừ tắc nghẽn kể cả khi đã nghĩ là mạn',
        'Bàn với người bệnh và gia đình về lọc máu, lọc màng bụng, ghép hoặc điều trị bảo tồn, kèm tình trạng đường mạch hiện có'
      ],
      moc: 'Không có mốc eGFR nào tự ra lệnh lọc máu. Biến chứng kháng trị nội khoa thì quyết định trong vài giờ; ổn định thì chuẩn bị có kế hoạch tốt hơn bắt đầu cấp cứu bằng catheter tạm.',
      loaiTru: loaiTruChung.concat([
        'Catheter dưới đòn làm hỏng đường mạch tương lai — tránh nếu có lựa chọn khác',
        'Chống đông, thuốc an thần và thuốc thải qua thận tích lũy mạnh ở dải này; kiểm tra nhãn từng thuốc trước khi kê'
      ]),
      nguon: nguon
    };
  };

  /* --------------------------------------------------------------------------
     CrCl Cockcroft–Gault — thang quy đổi cho liều thuốc, không có nhãn nguy cơ.
     -------------------------------------------------------------------------- */
  CHIEN_LUOC['crcl'] = function (s, r) {
    if (!r || !co(r.val)) return null;
    var v = +r.val;
    var khong =
      'CrCl không phân giai đoạn bệnh thận mạn và không thay eGFR trong theo dõi thận. Công thức ' +
      'giả định creatinine ổn định và dùng cân nặng thực, nên nó sai rõ rệt khi creatinine đang động, ' +
      'ở béo phì, phù nhiều, cắt cụt hoặc khối cơ bất thường. Không có luật chống đông chung suy từ con số này.';
    var nguon = 'Cockcroft–Gault 1976; FDA hướng dẫn dược động học ở suy thận 2024; nhãn từng thuốc';
    var loaiTru = [
      'Creatinine chưa ổn định (tổn thương thận cấp, đang hồi phục): CrCl tính ra không phản ánh thanh thải hiện tại, chỉnh liều phải theo diễn biến và nồng độ thuốc nếu đo được',
      'Béo phì, phù, cổ trướng: cân nặng thực thổi phồng CrCl — kiểm tra nhãn thuốc có yêu cầu cân nặng hiệu chỉnh hay không',
      'Nhãn thuốc có thể dùng eGFR chứ không phải CrCl, và FDA 2024 chấp nhận eGFR tuyệt đối (không chuẩn hóa 1,73 m²) trong nhiều bối cảnh; đọc đúng công thức mà nhãn yêu cầu'
    ];

    if (v > 120) return {
      nghia: 'CrCl ' + so(v) + ' mL/phút là rất cao. Ở người trẻ, béo phì hoặc creatinine thấp do ít cơ, phần lớn đây là công thức thổi phồng; ở người bệnh nặng trẻ tuổi nó cũng có thể là tăng thanh thải thật.',
      khong: khong,
      ngay: [
        'Kiểm tra lại cân nặng, tuổi và creatinine đã nhập trước khi tin con số',
        'Nếu đang dùng kháng sinh thải qua thận cho nhiễm khuẩn nặng, nghĩ tới nguy cơ thiếu liều do tăng thanh thải và bàn với dược lâm sàng'
      ],
      tiep: [
        'Đối chiếu eGFR creatinine–cystatin nếu quyết định liều quan trọng hoặc khối cơ bất thường',
        'Đo nồng độ thuốc khi có xét nghiệm (vancomycin, aminoglycoside) thay vì đoán từ công thức'
      ],
      moc: '',
      loaiTru: loaiTru,
      nguon: nguon
    };

    if (v >= 60) return {
      nghia: 'CrCl ' + so(v) + ' mL/phút nằm trên hầu hết các mốc giảm liều thông thường. Việc còn lại là kiểm tra nhãn của đúng thuốc sắp kê, vì một số thuốc vẫn chỉnh liều từ dưới 60 hoặc theo tiêu chí khác.',
      khong: khong,
      ngay: [
        'Tra nhãn từng thuốc: apixaban chẳng hạn giảm liều theo hai trong ba tiêu chí tuổi, cân nặng và creatinine, không theo CrCl đơn độc',
        'Ghi lại creatinine nền để lần sau nhận ra thay đổi cấp'
      ],
      tiep: ['Lặp lại creatinine khi bệnh cấp, mất dịch hoặc bắt đầu thuốc độc thận, thay vì giữ nguyên con số hôm nay cho cả đợt nằm viện'],
      moc: '',
      loaiTru: loaiTru,
      nguon: nguon
    };

    if (v >= 50) return {
      nghia: 'CrCl ' + so(v) + ' mL/phút nằm sát trên mốc 50 mà nhiều nhãn thuốc dùng để bắt đầu giãn khoảng cách liều, và một số thuốc đã chỉnh từ dưới 60. Đây là dải dễ kê nhầm nhất vì người bệnh trông vẫn "thận bình thường" và một đợt mất dịch ngắn cũng đủ đẩy qua mốc.',
      khong: khong,
      ngay: [
        'Rà soát toàn bộ đơn theo nhãn: kháng sinh beta-lactam, thuốc kháng virus, LMWH, thuốc chống đông đường uống, thuốc hạ đường huyết',
        'Tránh chồng thêm độc thận (NSAID, aminoglycoside nếu có lựa chọn khác, cản quang không cần thiết)'
      ],
      tiep: [
        'Tìm nguyên nhân nếu chưa rõ: creatinine cũ, uACR, cặn niệu, huyết áp',
        'Lặp lại creatinine trong 24–48 giờ nếu đang bệnh cấp để biết hướng đi'
      ],
      moc: '',
      loaiTru: loaiTru,
      nguon: nguon
    };

    if (v >= 30) return {
      nghia: 'CrCl ' + so(v) + ' mL/phút là dải 30–49, nơi phần lớn thuốc thải qua thận đã cần giảm liều hoặc giãn khoảng cách, và một số thuốc bắt đầu bị hạn chế.',
      khong: khong,
      ngay: [
        'Chỉnh liều từng thuốc theo nhãn, ưu tiên kháng sinh (đừng giảm liều đầu của kháng sinh trong nhiễm khuẩn nặng chỉ vì CrCl — liều nạp phụ thuộc thể tích phân bố, liều duy trì mới phụ thuộc thanh thải)',
        'Kiểm tra kali và bicarbonate trước khi kê ức chế renin-angiotensin, lợi tiểu giữ kali hay trimethoprim',
        'Dừng NSAID; cân nhắc lại metformin và cản quang theo bệnh cảnh cấp'
      ],
      tiep: [
        'Dược lâm sàng rà soát đơn nếu nhiều thuốc thải qua thận',
        'Đánh giá thận đầy đủ nếu chưa có chẩn đoán, và theo dõi creatinine sát trong bệnh cấp'
      ],
      moc: 'Mốc 30 là ranh giới nhãn thuốc hay dùng nhất; người bệnh sát mốc cần creatinine lặp lại chứ không chốt liều dài hạn từ một lần đo.',
      loaiTru: loaiTru,
      nguon: nguon
    };

    if (v >= 15) return {
      nghia: 'CrCl ' + so(v) + ' mL/phút đã dưới mốc 30. Nhiều thuốc bị chống chỉ định hoặc cần giảm mạnh ở đây, và sai số của công thức cũng lớn nhất đúng ở dải này.',
      khong: khong,
      ngay: [
        'Đối chiếu nhãn từng thuốc trước khi kê bất cứ thứ gì mới: một số thuốc chống đông đường uống, metformin, bisphosphonate và thuốc hạ đường huyết có giới hạn cứng quanh mốc này, nhưng giới hạn khác nhau theo thuốc và theo nước',
        'Điện giải, bicarbonate, hemoglobin; tìm biến chứng và phần cấp còn đảo ngược được',
        'Dược lâm sàng tham gia ngay trong ca nếu đang dùng kháng sinh, chống đông hoặc thuốc an thần'
      ],
      tiep: [
        'Hội chẩn thận học nếu chưa được theo dõi hoặc creatinine đang động',
        'Đo nồng độ thuốc khi đo được, và cystatin C nếu quyết định nằm sát một mốc nhãn thuốc'
      ],
      moc: '',
      loaiTru: loaiTru.concat(['LMWH tích lũy rõ ở dải này: nhiều phác đồ chuyển sang heparin không phân đoạn hoặc giảm liều kèm theo dõi anti-Xa — theo quy trình cơ sở']),
      nguon: nguon
    };

    return {
      nghia: 'CrCl ' + so(v) + ' mL/phút là rất thấp. Câu hỏi đầu tiên không phải liều thuốc mà là người bệnh có đang lọc máu, sắp lọc máu, hay đây là tổn thương cấp còn đảo ngược được.',
      khong: khong + ' Ở người đang lọc máu, CrCl không còn ý nghĩa chỉnh liều thông thường.',
      ngay: [
        'Xác định tình trạng lọc máu và lịch lọc trước khi kê; nhiều thuốc phải cho sau buổi lọc',
        'Điện tâm đồ, kali, khí máu và khám thể tích; hội chẩn thận học cấp nếu chưa rõ kế hoạch',
        'Kê thuốc theo bảng liều cho suy thận nặng/lọc máu của từng thuốc, với dược lâm sàng'
      ],
      tiep: [
        'Rà soát toàn bộ đơn cũ để bỏ thuốc tích lũy (gabapentinoid, digoxin, LMWH, thuốc an thần)',
        'Đo nồng độ thuốc khi có thể thay vì dựa vào công thức'
      ],
      moc: '',
      loaiTru: loaiTru.concat(['Thuốc lọc được qua màng lọc và thuốc không lọc được cần lịch cho thuốc khác nhau hẳn — không suy từ CrCl']),
      nguon: nguon
    };
  };

  /* --------------------------------------------------------------------------
     KDIGO bệnh thận mạn G–A. Tần suất theo từng ô, hành động theo cả hai trục:
     albumin niệu nặng đổi việc phải làm kể cả khi eGFR còn đẹp.
     -------------------------------------------------------------------------- */
  CHIEN_LUOC['kdigo_ckd'] = function (s, r) {
    if (!co(s.egfr) || !co(s.uacr)) return null;
    var e = +s.egfr, a = +s.uacr;
    var gi = e >= 90 ? 0 : e >= 60 ? 1 : e >= 45 ? 2 : e >= 30 ? 3 : e >= 15 ? 4 : 5;
    var gl = ['G1', 'G2', 'G3a', 'G3b', 'G4', 'G5'][gi];
    var ai = a < 3 ? 0 : a <= 30 ? 1 : 2;
    var mat = [[0,1,2],[0,1,2],[1,2,3],[2,3,3],[3,3,3],[3,3,3]];
    var risk = mat[gi][ai];
    var freq = [['1','1','3'],['1','1','3'],['1','2','3'],['2','3','3'],['3','3','4+'],['4+','4+','4+']][gi][ai];
    var o = gl + 'A' + (ai + 1);
    var khong =
      'Ô màu dự báo nguy cơ cho quần thể, không cho biết nguyên nhân, tốc độ mất eGFR gần đây hay ' +
      'người này có phải lọc máu không. Một uACR đơn độc cũng chưa đủ: sốt, nhiễm khuẩn tiết niệu, ' +
      'gắng sức, suy tim mất bù và tăng đường huyết đều đẩy albumin niệu lên tạm thời.';
    var nguon = 'KDIGO bệnh thận mạn 2024; 2388/QĐ-BYT 2024';
    var loaiTru = [
      'Chưa đủ 3 tháng bất thường hoặc đang bệnh cấp: đây là ô của hôm nay, chưa phải giai đoạn mạn',
      'Nhiễm khuẩn tiết niệu, sốt, kinh nguyệt, gắng sức trong 24 giờ: lặp lại uACR khi đã ổn định trước khi chốt hạng A',
      'Tụt huyết áp, mất thể tích hoặc tăng kali đang diễn ra: hoãn khởi trị ức chế renin-angiotensin/SGLT2i, xử trí cấp trước'
    ];
    var sglt2 = e >= 20 && (a >= 20)
      ? 'uACR ' + so(a, 1) + ' mg/mmol với eGFR ≥20 đã đạt điều kiện albumin niệu mà KDIGO 2024 dùng để khuyến cáo SGLT2i (1A) — vẫn phải kiểm tra chống chỉ định, thể tích và nguy cơ nhiễm khuẩn sinh dục trước khi kê'
      : e >= 20
        ? 'SGLT2i ở ô này phụ thuộc điều kiện khác (đái tháo đường týp 2, suy tim, hoặc eGFR 20–45 với albumin niệu thấp hơn là khuyến cáo yếu hơn), không suy từ ô màu'
        : 'eGFR dưới 20: không khởi trị SGLT2i vì mục đích thận, nhưng đã đang dùng thì KDIGO 2024 khuyên tiếp tục nếu dung nạp được và chưa lọc máu';

    if (risk === 0) return {
      nghia: 'Ô ' + o + ' là vùng xanh: nếu không có dấu hiệu tổn thương thận khác thì đây chưa phải bệnh thận mạn, dù người bệnh vẫn có thể thuộc nhóm cần sàng lọc định kỳ.',
      khong: khong,
      ngay: [
        'Kiểm tra cặn niệu và huyết áp: tiểu máu kèm trụ hồng cầu hoặc trụ tế bào đổi hẳn ý nghĩa của ô xanh',
        'Xử trí yếu tố nguy cơ nền (huyết áp, đường huyết, thuốc lá, NSAID mạn)'
      ],
      tiep: ['Lặp lại eGFR và uACR theo nguy cơ nền, thường mỗi năm ở người đái tháo đường hoặc tăng huyết áp'],
      moc: 'Tần suất tối thiểu của ô ' + o + ' là ' + freq + ' lần/năm nếu đã xác định có bệnh thận mạn.',
      loaiTru: loaiTru,
      nguon: nguon
    };

    if (risk === 1) return {
      nghia: 'Ô ' + o + ' là nguy cơ trung bình. ' + (ai === 1
        ? 'Albumin niệu A2 là dấu hiệu tổn thương thận và nguy cơ tim mạch độc lập, kể cả khi eGFR còn đẹp — đây là chỗ hay bị bỏ qua nhất.'
        : 'Mức lọc đã giảm nhưng albumin niệu còn thấp, nên việc chính là xác nhận mạn tính và tìm nguyên nhân.'),
      khong: khong,
      ngay: [
        'Xác nhận lại uACR: KDIGO coi là bền vững khi ít nhất 2 trong 3 mẫu bất thường, ưu tiên mẫu sáng sớm',
        'Đo huyết áp chuẩn hóa, rà soát NSAID và thuốc độc thận, tư vấn muối dưới 2 g natri/ngày nếu không có chống chỉ định'
      ],
      tiep: [
        'Cặn niệu, điện giải, đường huyết/HbA1c, lipid; siêu âm thận nếu nguyên nhân không rõ',
        'Đánh giá ức chế renin-angiotensin khi có tăng huyết áp kèm albumin niệu. ' + sglt2,
        'Statin theo tuổi và nguy cơ tim mạch — ở bệnh thận mạn, tim mạch thường giết người bệnh trước lọc máu'
      ],
      moc: 'Theo dõi tối thiểu ' + freq + ' lần/năm cho ô ' + o + '; kiểm tra kali và creatinine 1–2 tuần sau khi bắt đầu hoặc tăng liều ức chế renin-angiotensin.',
      loaiTru: loaiTru,
      nguon: nguon
    };

    if (risk === 2) return {
      nghia: 'Ô ' + o + ' là nguy cơ cao. ' + (ai === 2
        ? 'Albumin niệu A3 (' + so(a, 1) + ' mg/mmol) tự nó đã là tiêu chí chuyển thận học và là mục tiêu điều trị, không chỉ là dấu hiệu đi kèm.'
        : ai === 0
          ? 'Albumin niệu còn thấp, chính mức lọc kéo ô này lên nguy cơ cao — hình ảnh này hay gặp ở bệnh mạch thận và tắc nghẽn mạn, nên nguyên nhân đáng truy hơn là mặc định đổ cho đái tháo đường.'
          : 'Mức lọc và albumin niệu cộng lại đã đủ để biến chứng bệnh thận mạn trở thành chuyện phải đi tìm chủ động.'),
      khong: khong,
      ngay: [
        'Tách phần cấp: creatinine cũ, thể tích, thuốc mới, tắc nghẽn',
        'Huyết áp, điện giải, bicarbonate, hemoglobin; khám phù và cân nặng',
        'Dừng NSAID, chỉnh liều thuốc thải qua thận'
      ],
      tiep: [
        'Cặn niệu kỹ (trụ hồng cầu, hồng cầu biến dạng), bổ thể/kháng thể và tầm soát nguyên nhân theo bệnh cảnh nếu albumin niệu nặng hoặc tiểu máu',
        'Ức chế renin-angiotensin liều dung nạp tối đa khi có albumin niệu và không chống chỉ định. ' + sglt2,
        'Chuyển thận học' + (ai === 2 ? ' vì albumin niệu A3 bền vững' : ' nếu giảm eGFR nhanh, tăng kali khó kiểm soát hoặc nguyên nhân không rõ') + '; siêu âm thận nếu chưa làm'
      ],
      moc: 'Theo dõi tối thiểu ' + freq + ' lần/năm cho ô ' + o + '. Giảm eGFR bền vững >20%, hoặc uACR tăng gấp đôi, là mốc đánh giá lại chứ không chờ lịch hẹn.',
      loaiTru: loaiTru.concat([
        'Phù nhiều, albumin máu thấp hoặc uACR rất cao: nghĩ hội chứng thận hư và chuyển thận học sớm, đừng xử trí như albumin niệu đái tháo đường thông thường'
      ]),
      nguon: nguon
    };

    /* Nguy cơ rất cao: G3bA2/A3, G3aA3? (ma trận: G3aA3=3), G4, G5 */
    var nang = gi >= 4;
    return {
      nghia: 'Ô ' + o + ' là nguy cơ rất cao cho cả suy thận lẫn biến cố tim mạch. ' + (nang
        ? 'Mức lọc đã ở vùng cần thận học đồng hành và chuẩn bị dài hạn, kể cả khi hôm nay người bệnh ổn định.'
        : 'Mức lọc chưa quá thấp, albumin niệu là phần chính kéo người bệnh vào vùng đỏ — giảm albumin niệu là mục tiêu điều trị thật ở đây.'),
      khong: khong + ' Vùng đỏ không phải chỉ định lọc máu và không cho một ngày tháng phải lọc.',
      ngay: [
        'Loại trừ tổn thương cấp chồng lên mạn và tắc nghẽn trước khi coi đây là tiến triển tự nhiên',
        'Điện giải, bicarbonate, hemoglobin, canxi/phospho; điện tâm đồ nếu kali cao; khám thể tích và huyết áp',
        'Dừng thuốc độc thận, chỉnh toàn bộ liều thuốc, bảo tồn tĩnh mạch tay không thuận' + (nang ? '' : ' nếu quỹ đạo đang xấu nhanh')
      ],
      tiep: [
        'Hội chẩn hoặc chuyển thận học; cặn niệu, siêu âm thận và tầm soát nguyên nhân còn điều trị được (viêm cầu thận, bệnh hệ thống, tắc nghẽn)',
        'Tối ưu thuốc bảo vệ thận theo điều kiện: ức chế renin-angiotensin trước. ' + sglt2 + '. Finerenone chỉ ở đái tháo đường týp 2 có albumin niệu bền vững và kali cho phép',
        nang
          ? 'Bàn sớm về thay thế thận, ghép hoặc điều trị bảo tồn, tiêm phòng viêm gan B và kế hoạch đường mạch'
          : 'Đặt mục tiêu huyết áp và albumin niệu cụ thể, rồi đo lại để biết thuốc có đang làm việc không'
      ],
      moc: 'Theo dõi tối thiểu ' + freq + ' lần/năm cho ô ' + o + ', nhiều hơn khi đổi thuốc hoặc bệnh cấp. eGFR <30 và albumin niệu A3 bền vững đều là tiêu chí chuyển thận học của KDIGO 2024.',
      loaiTru: loaiTru.concat([
        'Tăng kali là giới hạn thật của ức chế renin-angiotensin và finerenone: xử trí kali (ăn uống, lợi tiểu, thuốc gắn kali) trước khi bỏ hẳn thuốc bảo vệ thận',
        'Cản quang, aminoglycoside và NSAID cần quyết định riêng từng ca, kèm kế hoạch theo dõi creatinine sau đó'
      ]),
      nguon: nguon
    };
  };

  /* --------------------------------------------------------------------------
     KDIGO tổn thương thận cấp. Độ không quyết định lọc máu; biến chứng kháng
     trị mới quyết định. Trình bày tiêu chí, không tự chỉ định.
     -------------------------------------------------------------------------- */
  CHIEN_LUOC['kdigo_aki'] = function (s, r) {
    if (!r) return null;
    var nguon = 'KDIGO tổn thương thận cấp 2012 (bản 2026 còn dự thảo, chưa dùng làm chính thức); STARRT-AKI 2020 cho mốc vận hành';
    var tieuChiLoc =
      'Tiêu chí lọc máu cấp để bác sĩ và thận học cân nhắc là biến chứng kháng trị nội khoa, không phải độ AKI hay một số creatinine: ' +
      'tăng kali kháng trị hoặc có độc tính tim, toan chuyển hóa nặng kháng trị, quá tải dịch gây giảm oxy không đáp ứng lợi tiểu, ' +
      'biến chứng urê huyết (viêm màng ngoài tim, bệnh não, chảy máu), và ngộ độc chất lọc được. KDIGO 2012 cố ý không đặt mốc urê/creatinine đơn độc; ' +
      'mốc vận hành trong STARRT-AKI là kali ≥6,0 mmol/L, pH ≤7,20 hoặc bicarbonate ≤12, và quá tải dịch với PaO₂/FiO₂ ≤200 — đó là tiêu chí thử nghiệm, không phải lệnh lọc.';
    var goiChung = [
      'Dừng thuốc độc thận có thể dừng được (NSAID, aminoglycoside nếu có lựa chọn, cản quang không cấp) và rà soát ức chế renin-angiotensin/lợi tiểu theo thể tích và huyết áp thật, không dừng máy móc mọi thứ',
      'Tối ưu tưới máu: khám thể tích, dịch tinh thể cân bằng khi thiếu thể tích rồi đánh giá lại sau mỗi bolus, thuốc vận mạch khi huyết áp không giữ được bằng dịch',
      'Loại trừ tắc nghẽn ngay trong ca: sờ cầu bàng quang, quét bàng quang hoặc đặt sonde khi nghi ngờ, siêu âm thận nếu chưa rõ nguyên nhân hoặc có nguy cơ tắc'
    ];
    var loaiTru = [
      'Lợi tiểu không điều trị tổn thương thận cấp: nó chỉ xử trí quá tải dịch, và nước tiểu ra được sau furosemide không có nghĩa thận đã hồi phục',
      'Truyền dịch khi đã thừa dịch làm nặng phù phổi và phù kẽ thận — thể tích phải khám lại, không truyền theo công thức',
      'Creatinine tăng do chặn bài tiết ống thận (trimethoprim) hoặc do khối cơ/tiêu cơ vân: đối chiếu bệnh cảnh trước khi gắn độ'
    ];

    if (r.val === 'Chưa phân độ được') return {
      nghia: 'Creatinine cao nhưng chưa biết nó đi tới đây trong bao lâu, nên chưa phân độ được. Đây là tình huống thường gặp nhất ở cửa cấp cứu và cũng là chỗ dễ gắn nhầm nhãn độ 3 cho bệnh thận mạn.',
      khong: 'Không có mốc thời gian thì không tách được cấp, mạn hay cấp chồng mạn, và creatinine tuyệt đối một mình không làm thay việc đó.',
      ngay: [
        'Tìm creatinine cũ bằng mọi đường: hồ sơ cũ, viện khác, sổ khám, xét nghiệm người bệnh mang theo — một số cũ đổi toàn bộ hướng xử trí',
        'Đặt sonde hoặc theo dõi nước tiểu theo giờ nếu bệnh cảnh nặng, vì tiêu chí nước tiểu phân độ được ngay cả khi thiếu nền',
        'Điện giải, khí máu/bicarbonate, điện tâm đồ, hemoglobin; khám thể tích và loại trừ tắc nghẽn'
      ],
      tiep: [
        'Siêu âm thận: thận teo, vỏ mỏng, mất phân biệt vỏ tủy gợi ý mạn; thận bình thường hoặc to thì vẫn phải truy nguyên nhân cấp',
        'Cặn niệu, uACR, canxi/phospho/PTH và hemoglobin giúp ước lượng mạn tính, nhưng không thay được creatinine cũ',
        'Lặp lại creatinine trong 6–24 giờ tùy mức nặng để có quỹ đạo'
      ],
      moc: 'Tiêu chí +26,5 µmol/L chỉ áp dụng trong 48 giờ; tăng 1,5 lần phải đã biết hoặc giả định trong 7 ngày.',
      loaiTru: loaiTru,
      nguon: nguon
    };

    if (r.val === 'Không AKI') return {
      nghia: 'Chưa đạt tiêu chuẩn KDIGO theo creatinine đã có mốc thời gian và nước tiểu hiện có. Creatinine tăng muộn hơn tổn thương 24–48 giờ, nên đây là "chưa thấy" chứ không phải "thận an toàn".',
      khong: 'Tiêu chuẩn KDIGO bỏ sót giai đoạn rất sớm và bị pha loãng bởi dịch truyền nhiều; nước tiểu ghi không chính xác cũng làm mất tiêu chí nhạy nhất.',
      ngay: [
        'Nếu bệnh cảnh có nguy cơ (sốc, nhiễm khuẩn huyết, mất máu, cản quang, thuốc độc thận), áp dụng gói phòng ngừa ngay: giữ tưới máu, tránh chồng độc thận, theo dõi nước tiểu',
        'Ghi rõ creatinine nền và thể tích vào hồ sơ để ca sau so được'
      ],
      tiep: ['Lặp lại creatinine và điện giải trong 24–48 giờ, sớm hơn nếu nước tiểu giảm hoặc huyết động xấu đi'],
      moc: 'Creatinine thường chỉ rõ sau 24–48 giờ kể từ tổn thương; một lần đo bình thường ngay sau biến cố chưa loại trừ được gì.',
      loaiTru: loaiTru,
      nguon: nguon
    };

    var m = /Độ\s*(\d)/.exec(String(r.val));
    if (!m) return null;
    var do_ = +m[1];
    var dangLoc = !!s.rrt;
    var thieuThoiGian = s.when === 'unknown'
      ? ['Độ này đến từ nước tiểu hoặc thay thế thận, còn creatinine vẫn chưa có mốc thời gian — vẫn phải tìm creatinine cũ để biết phần mạn nằm ở đâu']
      : [];
    var voNieu = String(s.uo) === '3';

    if (do_ === 1) return {
      nghia: 'Tổn thương thận cấp độ 1. Phần lớn độ 1 đảo ngược được nếu nguyên nhân được gỡ trong vài giờ đầu, và cũng phần lớn ca nặng đều đi qua đây trước.',
      khong: 'Độ 1 không cho biết nguyên nhân là trước thận, tại thận hay sau thận, và không dự báo chắc người này sẽ hồi phục hay tiến triển.',
      ngay: thieuThoiGian.concat(goiChung, [
        'Chỉnh liều thuốc thải qua thận và ghi nước tiểu theo giờ hoặc theo ca, tùy mức nặng'
      ]),
      tiep: [
        'Tổng phân tích nước tiểu và cặn niệu sớm, trước khi dịch và lợi tiểu làm mờ hình ảnh; điện giải, bicarbonate, CK nếu nghi tiêu cơ vân',
        'Lặp lại creatinine trong 24 giờ, sớm hơn nếu nước tiểu không cải thiện',
        'Hội chẩn thận học nếu nguyên nhân không rõ, cặn niệu hoạt động (trụ hồng cầu, trụ tế bào) hoặc creatinine vẫn lên sau khi đã gỡ nguyên nhân'
      ],
      moc: 'Đánh giá lại sau khi tối ưu tưới máu và gỡ tắc nghẽn: creatinine không xuống trong 24–48 giờ là lý do mở rộng tầm soát, không phải chờ thêm.',
      loaiTru: loaiTru,
      nguon: nguon
    };

    if (do_ === 2) return {
      nghia: 'Tổn thương thận cấp độ 2' + (String(s.uo) === '2' ? ', với thiểu niệu kéo dài ít nhất 12 giờ' : '') + '. Nguy cơ biến chứng và nguy cơ phải lọc máu đã tăng thật, nên đây là lúc chuẩn bị đường lui chứ không chỉ điều trị nguyên nhân.',
      khong: 'Độ 2 không tự nó là chỉ định lọc máu hay vào hồi sức; biến chứng, quỹ đạo và bệnh nền mới quyết định cả hai.',
      ngay: thieuThoiGian.concat(goiChung, [
        'Theo dõi nước tiểu theo giờ, cân nặng và bilan dịch chặt; điện giải và khí máu lặp lại trong ngày',
        'Thông báo thận học sớm và cân nhắc mức chăm sóc cao hơn, nhất là khi kèm suy cơ quan khác',
        'Tránh chọc ven và đặt catheter dưới đòn nếu có thể, để giữ đường mạch'
      ]),
      tiep: [
        'Cặn niệu, siêu âm thận nếu chưa làm, tầm soát nguyên nhân tại thận khi không giải thích được bằng tưới máu hay tắc nghẽn (CK, bổ thể, kháng thể, điện di theo bệnh cảnh)',
        'Rà soát toàn bộ thuốc với dược lâm sàng; hoãn thủ thuật có cản quang không cấp',
        tieuChiLoc
      ],
      moc: 'KDIGO 2012 khuyên cân nhắc hồi sức từ độ 2. Creatinine và điện giải ít nhất mỗi ngày, thường là 6–12 giờ một lần khi đang xấu đi.',
      loaiTru: loaiTru,
      nguon: nguon
    };

    return {
      nghia: 'Tổn thương thận cấp độ 3' + (dangLoc ? ' vì đã khởi trị thay thế thận' : voNieu ? ', với thiểu niệu nặng hoặc vô niệu' : '') + '. Đây là độ nặng nhất của thang, nhưng quyết định lọc máu vẫn nằm ở biến chứng chứ không nằm ở con số độ.',
      khong: 'Độ 3 không đồng nghĩa phải lọc máu ngay, và cũng không nói thận sẽ không hồi phục. STARRT-AKI cho thấy bắt đầu lọc sớm tăng tốc ở người chưa có biến chứng cấp không giảm tử vong mà tăng phụ thuộc lọc máu.',
      ngay: thieuThoiGian.concat([
        'ABC, điện tâm đồ và kali ngay; khí máu, điện giải, canxi/phospho, hemoglobin, khám phù phổi và màng ngoài tim',
        'Hội chẩn thận học và hồi sức cấp trong ca này' + (dangLoc ? '; đã lọc máu thì thống nhất phương thức, chống đông, mục tiêu dịch và lịch cho thuốc sau lọc' : ''),
        goiChung[0],
        goiChung[2],
        'Quản lý dịch theo thể tích thật: vô niệu kèm thừa dịch thì hạn chế dịch và muối, không "thử dịch" thêm'
      ]),
      tiep: [
        tieuChiLoc,
        'Truy nguyên nhân tới cùng kể cả khi đã lọc máu: cặn niệu, siêu âm, CK, tầm soát viêm cầu thận/viêm mạch/bệnh hệ thống theo bệnh cảnh, cân nhắc sinh thiết thận khi kết quả đổi được điều trị',
        'Dinh dưỡng, phòng loét và nhiễm khuẩn, chỉnh liều mọi thuốc theo phương thức lọc; bàn với người bệnh và gia đình về quỹ đạo và khả năng hồi phục'
      ],
      moc: 'Biến chứng kháng trị thì quyết định lọc máu trong vài giờ. Không có biến chứng cấp thì theo dõi chặt và chờ đợi có chủ đích là lựa chọn có bằng chứng, không phải chậm trễ.',
      loaiTru: loaiTru.concat([
        'Tăng kali có thay đổi điện tâm đồ: điều trị nội khoa cấp (canxi, insulin-glucose theo phác đồ cơ sở) là cầu nối trong lúc chuẩn bị lọc, không thay được lọc khi kali kháng trị',
        'Catheter tạm ưu tiên tĩnh mạch cảnh trong hoặc đùi; dưới đòn làm hỏng đường mạch tương lai'
      ]),
      nguon: nguon
    };
  };

  /* --------------------------------------------------------------------------
     FENa — mô tả thận đang làm gì với natri, không chẩn đoán mô học.
     -------------------------------------------------------------------------- */
  CHIEN_LUOC['fena'] = function (s, r) {
    if (!co(s.una) || !co(s.sna) || !co(s.ucr) || !co(s.scr) || +s.sna === 0 || +s.ucr === 0) return null;
    var f = ((+s.una) * (+s.scr)) / ((+s.sna) * (+s.ucr)) * 100;
    var nguon = 'Espinel 1976; KDIGO tổn thương thận cấp 2012 (chỉ số niệu là hỗ trợ, không thay bệnh cảnh và cặn niệu)';
    var loaiTru = [
      'Đã dùng lợi tiểu trong 24–48 giờ, đã truyền nhiều dịch muối, hoặc đang bài niệu thẩm thấu (tăng đường huyết, mannitol): FENa mất giá trị phân biệt, cân nhắc phân suất thải urê nhưng bằng chứng của nó cũng không chắc',
      'Bệnh thận mạn nền, người lớn tuổi và nhiễm khuẩn huyết đều đẩy FENa lên mà không cần hoại tử ống thận',
      'Mẫu niệu và mẫu máu không cùng thời điểm, hoặc nước tiểu lấy từ túi sonde cũ: lấy lại mẫu tươi'
    ];

    if (f < 1) return {
      nghia: 'FENa ' + so(f, 2) + '%: thận đang giữ natri rất mạnh, tức ống thận còn làm việc và đang đáp ứng với tín hiệu thiếu tưới máu hiệu dụng.',
      khong: 'Giữ natri mạnh không đồng nghĩa thiếu thể tích. Suy tim mất bù thừa dịch, xơ gan, viêm cầu thận cấp, tắc nghẽn sớm, cản quang và tiêu cơ vân sớm đều cho FENa thấp, và truyền dịch cho các ca đó có thể làm hại.',
      ngay: [
        'Khám thể tích thật trước khi truyền: tĩnh mạch cổ, phù, phổi, siêu âm tĩnh mạch chủ dưới và phổi tại giường nếu có',
        'Nếu đúng là thiếu thể tích hoặc giảm tưới máu, bù dịch tinh thể cân bằng từng bolus rồi đánh giá lại huyết áp, nước tiểu và lactate',
        'Loại trừ tắc nghẽn và rà soát thuốc làm giảm tưới máu thận (NSAID, ức chế renin-angiotensin kèm lợi tiểu)'
      ],
      tiep: [
        'Cặn niệu ngay: cặn trong hoặc trụ trong ủng hộ trước thận, còn trụ hồng cầu/hồng cầu biến dạng kéo hẳn sang viêm cầu thận dù FENa thấp',
        'CK khi có đau cơ, nước tiểu sẫm hoặc nằm bất động lâu; siêu âm thận nếu chưa rõ',
        'Creatinine lặp lại sau 12–24 giờ: đáp ứng với tưới máu là bằng chứng mạnh hơn bất kỳ chỉ số niệu nào'
      ],
      moc: 'Trước thận thật thường cải thiện creatinine trong 24–72 giờ sau khi tưới máu được khôi phục; không cải thiện thì phải đổi giả thuyết.',
      loaiTru: loaiTru,
      nguon: nguon
    };

    if (f <= 2) return {
      nghia: 'FENa ' + so(f, 2) + '% nằm ở vùng trung gian 1–2%, nơi chỉ số này gần như không phân biệt được gì. Đừng ép nó phải trả lời.',
      khong: 'Vùng trung gian không loại trừ trước thận, tổn thương ống thận hay tắc nghẽn, và lặp lại FENa thường không giúp bằng khám lại người bệnh.',
      ngay: [
        'Quay về bệnh cảnh: diễn biến huyết áp và thể tích, thuốc mới, nước tiểu theo giờ, loại trừ tắc nghẽn',
        'Lấy cặn niệu tươi soi sớm — ở vùng này cặn niệu đáng giá hơn hóa học niệu'
      ],
      tiep: [
        'Siêu âm thận và bàng quang, điện giải, CK và tầm soát nguyên nhân theo gợi ý lâm sàng',
        'Thử tối ưu tưới máu có đánh giá lại, rồi đọc quỹ đạo creatinine trong 24 giờ'
      ],
      moc: '',
      loaiTru: loaiTru,
      nguon: nguon
    };

    return {
      nghia: 'FENa ' + so(f, 2) + '%: thận không giữ được natri như kỳ vọng khi thiếu tưới máu. Điều này hợp với tổn thương ống thận, nhưng cũng là hình ảnh của lợi tiểu, bệnh thận mạn và nhiễm khuẩn huyết.',
      khong: 'FENa trên 2% không chẩn đoán hoại tử ống thận và không loại trừ thành phần trước thận đi kèm — hai cơ chế thường cùng tồn tại trong một ca.',
      ngay: [
        'Hỏi kỹ lợi tiểu, dịch đã truyền và thuốc độc thận trong 48 giờ qua trước khi kết luận bất cứ điều gì từ con số',
        'Dừng độc thận có thể dừng, giữ tưới máu đủ nhưng tránh quá tải dịch, loại trừ tắc nghẽn muộn (tắc lâu cũng cho FENa cao)',
        'Theo dõi nước tiểu, điện giải và bilan dịch chặt; chỉnh liều thuốc thải qua thận'
      ],
      tiep: [
        'Cặn niệu: trụ nâu bùn và tế bào biểu mô ống thận ủng hộ tổn thương ống; bạch cầu và trụ bạch cầu gợi ý viêm kẽ; trụ hồng cầu là chuyện của cầu thận',
        'CK, siêu âm thận, và tầm soát viêm cầu thận/viêm mạch/đa u tủy theo bệnh cảnh nếu không giải thích được',
        'Hội chẩn thận học nếu creatinine vẫn lên, thiểu niệu kéo dài hoặc cặn niệu hoạt động'
      ],
      moc: 'Tổn thương ống thận thật thường cần 1–3 tuần để hồi phục và có thể có giai đoạn đa niệu; creatinine xuống nhanh trong 48 giờ thì giả thuyết đó nên được xét lại.',
      loaiTru: loaiTru,
      nguon: nguon
    };
  };

  /* --------------------------------------------------------------------------
     Thiếu hụt nước tự do. Con số lít là ảnh chụp tĩnh; tốc độ hạ natri mới là
     chỗ gây hại, nên nội dung tách hẳn cấp khỏi mạn và tính sàn natri 24 giờ.
     -------------------------------------------------------------------------- */
  CHIEN_LUOC['fwd'] = function (s, r) {
    if (!co(s.na) || !co(s.tg) || !co(s.wt)) return null;
    var na = +s.na, tg = +s.tg;
    if (na <= tg) return {
      nghia: 'Natri hiện tại ' + so(na) + ' mmol/L không cao hơn mục tiêu ' + so(tg) + ', nên không có thiếu hụt nước tự do nào để bù theo công thức này — con số âm hay bằng không của phép tính không phải y lệnh hạn chế nước.',
      khong: 'Công thức chỉ mô tả tăng natri. Natri thấp hay bình thường đi theo cách tiếp cận rối loạn natri và thể tích riêng, và tăng đường huyết nhiều còn làm natri đo được thấp giả nên phải hiệu chỉnh trước.',
      ngay: ['Kiểm tra lại mục tiêu đã nhập, glucose đi kèm và thể tích thật; nghi rối loạn natri thì dùng thẩm thấu máu/niệu và natri niệu thay vì trang này'],
      tiep: [], moc: '', loaiTru: [],
      nguon: 'Adrogué–Madias 2000'
    };
    var thieu = r && co(r.val) ? +r.val : (+s.wt) * (+s.g || 0.6) * (na / tg - 1);
    var cap = s.when === 'acute';
    var nang = na >= 160;
    var san24 = Math.max(tg, na - 10);
    var nguon = 'Adrogué–Madias 2000; tổng quan tăng natri máu (NEJM) và thực hành thận học hiện nay — không có khuyến cáo quốc tế chính thức riêng cho tăng natri';
    var khong =
      'Công thức không gồm mất nước đang tiếp diễn (nước tiểu loãng, sốt, tiêu chảy, dẫn lưu), natri trong dịch và thuốc đang truyền, ' +
      'hay thay đổi glucose. Nó cũng không cho tốc độ truyền: tốc độ do tính cấp/mạn và natri đo lặp lại quyết định, và dự đoán của công thức thường lệch so với thực tế.';
    var loaiTru = [
      'Sốc hoặc giảm thể tích tuần hoàn: hồi sức bằng dịch tinh thể đẳng trương trước, bất kể natri bao nhiêu — nước tự do không cứu được tuần hoàn',
      'Tăng đường huyết nhiều: natri đo được thấp giả, phải hiệu chỉnh theo glucose rồi mới tính thiếu hụt và tốc độ',
      'Rối loạn ý thức hoặc nguy cơ hít sặc: không cho uống nước tự do qua miệng, cân nhắc sonde dạ dày hoặc đường tĩnh mạch',
      'Dextrose 5% truyền nhanh ở người đái tháo đường hoặc thiếu thiamine có thể gây tăng đường huyết và bài niệu thẩm thấu, làm natri đi ngược hướng mong muốn'
    ];
    var nguyenNhan = [
      'Tìm nguyên nhân song song, không chờ natri đẹp: thể tích và lượng nước tiểu, áp lực thẩm thấu niệu và natri niệu, glucose, canxi, thuốc (lithium, lợi tiểu, mannitol), tổn thương sọ não/phẫu thuật tuyến yên',
      'Nước tiểu loãng không phù hợp khi natri máu cao gợi ý đái tháo đường nhạt; nước tiểu cô đặc gợi ý mất nước ngoài thận hoặc không tiếp cận được nước'
    ];

    if (cap) return {
      nghia: 'Tăng natri cấp chắc chắn trong 24–48 giờ, thiếu khoảng ' + so(thieu, 1) + ' L nước tự do để về ' + so(tg) + ' mmol/L' + (nang ? ', và natri ' + so(na) + ' đã ở mức nặng' : '') + '. Não chưa kịp thích nghi nên nguy cơ chính là co tế bào não và xuất huyết, không phải phù não do sửa nhanh.',
      khong: khong,
      ngay: [
        'ABC, đánh giá ý thức và co giật; hồi sức tuần hoàn bằng dịch đẳng trương trước nếu có sốc hoặc giảm thể tích',
        'Hội chẩn hồi sức/thận học ngay trong ca: thể cấp được sửa nhanh hơn thể mạn, nhưng app không tự đưa một tốc độ duy nhất vì các nguồn không thống nhất và triệu chứng thần kinh quyết định phần lớn',
        'Dừng nguồn natri đang nạp (dịch ưu trương, bicarbonate, nuôi ăn đậm đặc) và kiểm tra lại natri để loại trừ lỗi xét nghiệm'
      ],
      tiep: nguyenNhan.concat([
        'Desmopressin chỉ khi đã xác định đái tháo đường nhạt trung ương và có giám sát chuyên khoa; cho mù có thể làm natri tụt không kiểm soát',
        'CT sọ não khi có dấu hiệu thần kinh khu trú, co giật hoặc nghi tổn thương vùng dưới đồi, tuyến yên'
      ]),
      moc: 'Đo natri mỗi 2–4 giờ trong giai đoạn đầu rồi chỉnh tốc độ theo số thật, không theo công thức. Nếu tính cấp không chắc chắn nữa thì quay về trần của thể mạn.',
      loaiTru: loaiTru,
      nguon: nguon
    };

    return {
      nghia: 'Tăng natri mạn hoặc không rõ thời gian, thiếu khoảng ' + so(thieu, 1) + ' L nước tự do để về ' + so(tg) + ' mmol/L' + (nang ? '; natri ' + so(na) + ' là mức nặng và thường đi kèm rối loạn ý thức' : '') + '. Não đã tạo chất thẩm thấu để thích nghi, nên sửa nhanh mới là việc gây phù não.',
      khong: khong,
      ngay: [
        'Hồi sức tuần hoàn trước nếu giảm thể tích, rồi mới bù nước tự do: uống hoặc qua sonde dạ dày khi an toàn là đường sinh lý nhất, tĩnh mạch bằng dịch nhược trương khi không dùng được đường tiêu hóa',
        'Giữ trần hạ không quá khoảng 8–10 mmol/L trong 24 giờ (khoảng 0,5 mmol/L/giờ): với natri ' + so(na) + ', sàn của 24 giờ đầu là khoảng ' + so(san24) + ' mmol/L' + (na - tg > 10 ? ', và toàn bộ thiếu hụt trải ra nhiều ngày chứ không dồn vào ngày đầu' : ' — khoảng cần hạ không lớn, nên nguy cơ chính là sửa quá tay chứ không phải sửa chậm'),
        'Cộng thêm mất đang tiếp diễn vào kế hoạch, nếu không natri sẽ gần như không nhúc nhích dù truyền đúng công thức',
        nang ? 'Mức nặng hoặc có rối loạn ý thức: theo dõi tại hồi sức hoặc khu có monitor, bảo vệ đường thở trước khi nghĩ tới đường uống' : 'Đánh giá ý thức, khả năng tự uống và lý do người bệnh không tiếp cận được nước'
      ],
      tiep: nguyenNhan.concat([
        'Rà soát thuốc và nuôi ăn: lợi tiểu, lactulose, nuôi ăn đậm đặc, lithium; kiểm tra glucose và canxi',
        'Hội chẩn thận học khi natri không đi theo kế hoạch, nghi đái tháo đường nhạt, hoặc kèm tổn thương thận cấp'
      ]),
      moc: 'Đo natri mỗi 4–6 giờ lúc đầu (2–4 giờ khi nặng hoặc đang sửa nhanh hơn dự kiến) và tính lại mỗi lần. Lỡ hạ quá trần thì dừng nước tự do và hội chẩn, không tự nâng natri trở lại theo thói quen.',
      loaiTru: loaiTru.concat([
        'Người lớn tuổi, suy dinh dưỡng, bệnh gan: nhiều nguồn khuyên trần thấp hơn nữa, khoảng 6–8 mmol/L/ngày',
        'Bằng chứng cho trần 10 mmol/L chủ yếu từ nhi khoa và sinh lý, nghiên cứu người lớn gần đây không thấy hại rõ khi sửa nhanh hơn — app vẫn giữ trần thận trọng vì chưa có khuyến cáo chính thức đổi nó'
      ]),
      nguon: nguon
    };
  };

  /* --------------------------------------------------------------------------
     NEWS2 — tần suất theo dõi và mức đáp ứng của RCP, cộng đường nhiễm khuẩn
     huyết của SSC 2026 khi bệnh cảnh gợi ý nhiễm khuẩn. Điểm không chẩn đoán.
     -------------------------------------------------------------------------- */
  CHIEN_LUOC['news2'] = function (s, r) {
    if (!r || !co(r.val)) return null;
    var nguon = 'RCP NEWS2 2017, hướng dẫn đáp ứng 2020; Surviving Sepsis Campaign 2026';
    if (s.preg === '1' || (co(s.age) && +s.age < 16)) return {
      nghia: 'NEWS2 không áp dụng cho ' + (s.preg === '1' ? 'phụ nữ mang thai' : 'trẻ dưới 16 tuổi') + ', nên con số này không nên dùng để quyết tần suất theo dõi hay mức đáp ứng.',
      khong: 'Đáp ứng sinh lý với bệnh cấp khác hẳn ở nhóm này, và thang chưa được xác thực cho họ.',
      ngay: ['Dùng thang cảnh báo sớm ' + (s.preg === '1' ? 'sản khoa' : 'nhi khoa') + ' của cơ sở và đánh giá lâm sàng trực tiếp'],
      tiep: ['Hội chẩn ' + (s.preg === '1' ? 'sản khoa' : 'nhi khoa') + ' sớm nếu sinh hiệu bất thường hoặc lâm sàng lo ngại'],
      moc: '',
      loaiTru: ['Tổn thương tủy sống cũng làm NEWS2 kém tin cậy do rối loạn thần kinh tự chủ'],
      nguon: nguon
    };

    var t = +r.val;
    var do_ = [];
    (r.parts || []).forEach(function (p) { if (/^3/.test(String(p[1]))) do_.push(p[0]); });
    var coDo = do_.length > 0;
    var tenDo = do_.join(', ');
    var khong =
      'NEWS2 đo mức rối loạn sinh lý, không chẩn đoán bệnh nào và không nhìn thấy đau ngực, chảy máu đang diễn ra, ' +
      'đường huyết, kali hay lactate. Điểm thấp không phủ quyết được lo ngại lâm sàng, và một lần đo đáng giá ít hơn quỹ đạo.';
    var loaiTru = [
      'Thang SpO₂ 2 chỉ dùng khi suy hô hấp tăng CO₂ đã xác nhận và bác sĩ đã chỉ định mục tiêu 88–92%; dùng nhầm thang làm điểm sai cả hai chiều',
      'Thuốc chẹn beta, máy tạo nhịp, tổn thương tủy sống và hạ thân nhiệt chủ động đều bóp méo từng thành phần',
      'Lú lẫn chỉ tính 3 điểm khi mới xuất hiện; lú lẫn mạn tính không đổi thì không phải điểm đỏ mới'
    ];
    var nhiemKhuan = [
      'Nếu bệnh cảnh gợi ý nhiễm khuẩn: lactate, cấy máu càng sớm càng tốt và lý tưởng là trước kháng sinh (không để cấy làm chậm kháng sinh), tìm nguồn và đánh giá suy cơ quan',
      'Đồng hồ kháng sinh của SSC 2026 đi theo khả năng nhiễm khuẩn chứ không theo điểm NEWS2: sốc nhiễm khuẩn hoặc nhiễm khuẩn huyết nhiều khả năng/chắc chắn thì ngay, lý tưởng trong 1 giờ; chỉ là có thể và không sốc thì đánh giá nhanh có giới hạn thời gian, còn nghi ngờ thì cho trong 3 giờ',
      'Giảm tưới máu hoặc sốc: SSC 2026 gợi ý ít nhất 30 mL/kg dịch tinh thể trong 3 giờ đầu, ưu tiên dịch cân bằng, đánh giá lại liên tục và cá thể hóa sau bolus đầu — suy tim, quá tải dịch và bệnh thận nặng là lý do chỉnh, không phải lý do bỏ qua tưới máu'
    ];

    if (t >= 7) return {
      nghia: 'NEWS2 ' + so(t) + ' là ngưỡng đáp ứng cấp cứu của RCP' + (coDo ? ', với điểm đỏ ở ' + tenDo : '') + '. Đây là người bệnh cần đội có năng lực hồi sức tới giường, không phải cần thêm một lần đo sinh hiệu.',
      khong: khong,
      ngay: [
        'ABC ngay, oxy theo mục tiêu bão hòa, đường truyền, monitor liên tục; gọi bác sĩ cấp cứu/hồi sức có kỹ năng đường thở nâng cao',
        'Đánh giá trong 30 phút theo RCP 2020, theo dõi sinh hiệu liên tục, và cân nhắc chuyển mức chăm sóc cao hơn ngay trong ca',
        'Đường huyết tại giường, điện tâm đồ, khí máu và lactate sớm; điều trị nguyên nhân đảo ngược được trong lúc chờ đội hồi sức'
      ],
      tiep: nhiemKhuan.concat([
        'Tìm nguyên nhân theo thành phần đang cho điểm chứ không xét nghiệm dàn trải: hình ảnh, cấy, điện giải và chức năng cơ quan theo bệnh cảnh',
        'Bàn sớm về mục tiêu điều trị và trần can thiệp với người bệnh/gia đình nếu bệnh nền nặng — điểm cao là lý do bàn, không phải lý do tự giới hạn điều trị'
      ]),
      moc: 'RCP 2020: điểm ≥7 mới xuất hiện được đánh giá trong 30 phút, sinh hiệu ít nhất mỗi 30 phút và theo dõi liên tục; không cải thiện thì bác sĩ cấp cao hơn xem trong 60 phút.',
      loaiTru: loaiTru,
      nguon: nguon
    };

    if (t >= 5) return {
      nghia: 'NEWS2 ' + so(t) + ' là ngưỡng đáp ứng khẩn' + (coDo ? ', kèm điểm đỏ ở ' + tenDo : '') + '. SSC 2026 dùng NEWS2 thay qSOFA đơn độc để sàng lọc nhiễm khuẩn huyết, nhưng từ 5 điểm không phải chẩn đoán nhiễm khuẩn huyết — nó là lý do đi tìm nguồn nhiễm và suy cơ quan.',
      khong: khong,
      ngay: [
        'Bác sĩ có năng lực xử trí bệnh cấp đánh giá khẩn, trong 60 phút nếu điểm 5–6 mới xuất hiện; sinh hiệu ít nhất mỗi giờ ở khu có phương tiện theo dõi',
        'Xử trí thành phần đang cho điểm trước: oxy theo mục tiêu, tưới máu, đường huyết, ý thức',
        'Quyết định rõ người bệnh có cần hồi sức tham gia không, thay vì để điểm tự trôi'
      ],
      tiep: nhiemKhuan.concat([
        'Nếu không gợi ý nhiễm khuẩn, vẫn phải giải thích được điểm: chảy máu, thuyên tắc phổi, suy tim, rối loạn điện giải, thuốc an thần đều cho hình ảnh này'
      ]),
      moc: 'RCP 2020: 5–6 mới xuất hiện đánh giá trong 60 phút, theo dõi ít nhất mỗi giờ. Điểm tăng từ 2 lên 5 trong vài giờ đáng lo hơn điểm 5 đứng yên cả ngày.',
      loaiTru: loaiTru,
      nguon: nguon
    };

    if (coDo) return {
      nghia: 'Tổng NEWS2 chỉ ' + so(t) + ' nhưng có điểm đỏ đơn thông số ở ' + tenDo + '. RCP xếp đây là thấp–trung bình và đòi đáp ứng khẩn tại khoa, không xử trí như nhóm thấp thông thường.',
      khong: khong + ' Tổng điểm thấp ở đây chủ yếu nói các cơ quan khác chưa kịp xấu theo.',
      ngay: [
        'Kiểm tra lại thông số đỏ bằng tay và bằng máy khác để loại trừ lỗi đo, rồi xử trí chính nó',
        'Bác sĩ tại khoa xem khẩn, sinh hiệu ít nhất mỗi giờ cho tới khi thông số đỏ rút hoặc đã có kế hoạch rõ'
      ],
      tiep: [
        'Tìm nguyên nhân của riêng thông số đó: ý thức mới đổi thì đường huyết, thuốc, khí máu và hình ảnh sọ theo bệnh cảnh; SpO₂ thấp thì phổi và thuyên tắc; huyết áp thấp thì chảy máu, nhiễm khuẩn, tim',
        'Nếu gợi ý nhiễm khuẩn thì đi đường nhiễm khuẩn huyết đầy đủ dù tổng điểm dưới 5'
      ],
      moc: 'RCP: điểm đỏ đơn thông số cần theo dõi ít nhất mỗi giờ và bác sĩ xem khẩn, bất kể tổng điểm.',
      loaiTru: loaiTru,
      nguon: nguon
    };

    if (t >= 1) return {
      nghia: 'NEWS2 ' + so(t) + ' là nguy cơ thấp theo RCP, không có thông số nào ở mức đỏ.',
      khong: khong,
      ngay: [
        'Điều dưỡng phụ trách đánh giá xem có cần tăng tần suất theo dõi hay nâng mức chăm sóc không; sinh hiệu 4–6 giờ một lần là mức tối thiểu',
        'Giải thích được từng điểm đang có, và ghi lại quỹ đạo thay vì một con số rời'
      ],
      tiep: ['Đánh giá lại sớm hơn lịch nếu bệnh cảnh đổi, sau thủ thuật, sau truyền máu hoặc sau khi bắt đầu thuốc an thần/vận mạch'],
      moc: 'RCP: 1–4 điểm theo dõi ít nhất 4–6 giờ một lần.',
      loaiTru: loaiTru,
      nguon: nguon
    };

    return {
      nghia: 'NEWS2 0: cả bảy thành phần đều trong khoảng không cho điểm tại thời điểm đo.',
      khong: khong + ' NEWS2 0 không loại trừ nhiễm khuẩn huyết sớm, chảy máu trong hay biến cố sắp xảy ra.',
      ngay: ['Tiếp tục theo dõi thường quy, tối thiểu 12 giờ một lần theo RCP, nhiều hơn nếu bệnh cảnh đòi hỏi'],
      tiep: ['Đo lại khi người bệnh than phiền mới, sau thủ thuật hoặc khi lâm sàng không khớp với con số'],
      moc: 'RCP: 0 điểm theo dõi tối thiểu 12 giờ một lần.',
      loaiTru: loaiTru,
      nguon: nguon
    };
  };

  /* --------------------------------------------------------------------------
     qSOFA — lời nhắc tiên lượng, không phải sàng lọc. Nói thẳng khuyến cáo
     mạnh của SSC 2026 ở mọi dải, vì đó là chỗ thang này hay bị dùng sai nhất.
     -------------------------------------------------------------------------- */
  CHIEN_LUOC['qsofa'] = function (s, r) {
    if (!r || !co(r.val)) return null;
    var t = +r.val;
    var co_ = [];
    (r.parts || []).forEach(function (p) { if (/^1/.test(String(p[1]))) co_.push(p[0]); });
    var nguon = 'Sepsis-3 (JAMA 2016); Surviving Sepsis Campaign 2026';
    var khong =
      'SSC 2026 khuyến cáo mạnh dùng NEWS, NEWS2, MEWS hoặc SIRS thay cho qSOFA như công cụ sàng lọc đơn độc ở người bệnh cấp trong viện (trong nhóm đó app chỉ có NEWS2), ' +
      'vì độ nhạy của qSOFA quá thấp — nó bỏ sót khoảng một nửa số người ngoài hồi sức sau đó có kết cục xấu. ' +
      'qSOFA cũng không phải định nghĩa nhiễm khuẩn huyết: Sepsis-3 định nghĩa bằng suy cơ quan cấp (SOFA tăng ≥2 so với nền) do nhiễm khuẩn.';
    var loaiTru = [
      'Ý thức đổi vì thuốc an thần, rượu, hạ đường huyết hoặc bệnh não cũ vẫn cho 1 điểm như nhiễm khuẩn',
      'Huyết áp tâm thu ≤100 có thể là nền của người trẻ hoặc do thuốc hạ áp; nhịp thở tăng vì đau, lo âu, toan chuyển hóa hay bệnh phổi mạn',
      'Người suy giảm miễn dịch, lớn tuổi hoặc đang dùng thuốc chẹn beta thường không dựng đủ ba tiêu chí dù đang nhiễm khuẩn huyết thật'
    ];
    var duongNhiem = [
      'Lactate, cấy máu càng sớm càng tốt và lý tưởng trước kháng sinh, cấy và hình ảnh theo nguồn nghi ngờ, điện giải, chức năng thận/gan, đông máu, khí máu',
      'Đánh giá suy cơ quan đầy đủ và tưới máu tại giường (đổ đầy mao mạch, nước tiểu, ý thức), không chỉ ba con số của qSOFA'
    ];

    if (t >= 2) return {
      nghia: 'qSOFA ' + so(t) + '/3 (' + co_.join('; ') + ') ở người nghi nhiễm khuẩn xác định nhóm nhiều khả năng có kết cục xấu. ' +
        (t === 3 ? 'Đủ cả ba tiêu chí thì hãy coi đây là người bệnh nặng cho tới khi chứng minh ngược lại.' : 'Đây là lời nhắc tiên lượng đáng tin khi dương tính, dù nó sàng lọc rất kém.'),
      khong: khong,
      ngay: [
        'ABC, monitor, đường truyền, oxy theo mục tiêu; đường huyết tại giường ngay, vì ý thức giảm nếu đang cho điểm có thể chỉ là hạ đường huyết',
        'Kháng sinh theo khả năng nhiễm khuẩn chứ không theo điểm: SSC 2026 khuyên ngay, lý tưởng trong 1 giờ, khi có sốc nhiễm khuẩn hoặc nhiễm khuẩn huyết nhiều khả năng/chắc chắn; chỉ là có thể và không sốc thì đánh giá nhanh rồi cho trong 3 giờ nếu còn nghi ngờ',
        'Giảm tưới máu hoặc sốc: ít nhất 30 mL/kg dịch tinh thể trong 3 giờ đầu, ưu tiên dịch cân bằng, đánh giá lại liên tục; norepinephrin là thuốc vận mạch đầu tay và có thể bắt đầu qua ven ngoại vi thay vì chờ catheter trung tâm, mục tiêu MAP ban đầu 65 mmHg (60–65 ở người từ 65 tuổi)',
        'Gọi hồi sức sớm và tìm nguồn cần kiểm soát bằng thủ thuật (ổ áp xe, tắc mật, hoại tử, catheter nhiễm khuẩn)'
      ],
      tiep: duongNhiem.concat([
        'Lactate nối tiếp và đổ đầy mao mạch để dẫn hồi sức; SSC 2026 không khuyên truyền dịch cho tới khi lactate về bình thường',
        'Chấm NEWS2 để theo dõi quỹ đạo, vì qSOFA chỉ có bốn mức và không thấy được diễn biến'
      ]),
      moc: 'Kháng sinh trong 1 giờ khi sốc hoặc nhiễm khuẩn huyết nhiều khả năng; dịch 30 mL/kg trong 3 giờ đầu khi giảm tưới máu. Kiểm soát nguồn càng sớm càng tốt khi đã xác định được.',
      loaiTru: loaiTru.concat([
        'Suy tim, quá tải dịch, bệnh thận nặng: 30 mL/kg là gợi ý có đánh giá lại, không phải lệnh truyền mù — chia bolus và khám lại phổi, tĩnh mạch cổ, nước tiểu sau mỗi lần'
      ]),
      nguon: nguon
    };

    if (t === 1) return {
      nghia: 'qSOFA 1/3, từ tiêu chí: ' + co_.join('; ') + '. Một tiêu chí đơn độc gần như không phân biệt được gì, nhưng chính tiêu chí đó vẫn cần được giải thích.',
      khong: khong + ' qSOFA dưới 2 không loại trừ nhiễm khuẩn huyết ở bất kỳ mức nghi ngờ lâm sàng nào.',
      ngay: [
        'Chấm NEWS2 và đánh giá lâm sàng đầy đủ thay vì dừng ở qSOFA; xử trí tiêu chí đang dương tính theo nguyên nhân của nó',
        'Nếu lâm sàng nghi nhiễm khuẩn, đi đường nhiễm khuẩn huyết như thường: lactate, cấy máu, tìm nguồn, đánh giá suy cơ quan'
      ],
      tiep: duongNhiem.concat([
        'Theo dõi sinh hiệu theo NEWS2 và đánh giá lại trong vài giờ, vì qSOFA thường chỉ dương tính khi người bệnh đã nặng rõ'
      ]),
      moc: 'Nhiễm khuẩn huyết chỉ là có thể và không sốc: SSC 2026 cho phép đánh giá nhanh có giới hạn thời gian, còn nghi ngờ thì kháng sinh trong 3 giờ.',
      loaiTru: loaiTru,
      nguon: nguon
    };

    return {
      nghia: 'qSOFA 0/3. Điều duy nhất con số này nói được là ba tiêu chí tại giường chưa xuất hiện tại thời điểm đo.',
      khong: khong + ' Một qSOFA âm tính không được dùng để hoãn lactate, cấy máu hay kháng sinh khi bệnh cảnh gợi ý nhiễm khuẩn.',
      ngay: [
        'Sàng lọc bằng NEWS2 và khám lâm sàng; nếu nghi nhiễm khuẩn thì đánh giá đầy đủ bất kể điểm này',
        'Ghi lại sinh hiệu nền và hẹn đánh giá lại, vì giá trị của qSOFA nằm ở lúc nó chuyển dương'
      ],
      tiep: [
        'Lactate và xét nghiệm cơ quan khi bệnh cảnh gợi ý, kể cả khi sinh hiệu còn đẹp — suy cơ quan thường đi trước tụt huyết áp',
        'Tìm nguồn nhiễm và rà soát yếu tố nguy cơ: suy giảm miễn dịch, catheter, vết thương, thủ thuật gần đây'
      ],
      moc: '',
      loaiTru: loaiTru,
      nguon: nguon
    };
  };
})();
