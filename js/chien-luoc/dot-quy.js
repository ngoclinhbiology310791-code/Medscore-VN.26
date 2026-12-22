/* ============================================================================
   Diễn giải & chiến lược sau điểm — Cấp cứu (GCS, ABCD²) và Tiêu hóa – Gan
   (Child–Pugh, MELD 3.0). Bốn thang của bản Linh đang dùng.
   Tên file còn là dot-quy.js theo phân công ban đầu; Id đổi tên sau.

   Hàm phải chịu được cả hai bản calc(): bản trên mạng (GCS không có NT/T,
   ABCD² nhập thời gian theo điểm, Child–Pugh trả chữ hạng ở r.val) và
   js/logic.js (GCS có NT/T, ABCD² nhập phút thật). Vì vậy dải điểm lấy từ
   r.val là chính, nhập liệu chỉ dùng để cá thể hóa khi đọc chắc được.

   App hỗ trợ quyết định: không tự ra chỉ định đặt nội khí quản, TIPS, ghép
   gan hay phẫu thuật. Trình bày tiêu chí, chống chỉ định và mốc thời gian.
   ============================================================================ */
var CHIEN_LUOC = (typeof CHIEN_LUOC !== 'undefined') ? CHIEN_LUOC : {};

/* ---------------------------------------------------------------- GCS ---- */
CHIEN_LUOC['gcs'] = function (s, r) {
  s = s || {}; r = r || {};
  var e = s.e, v = s.v, m = s.m;
  var khongChamDuoc = [e, v, m].some(function (x) { return x === 'NT' || x === 'T'; });

  if (khongChamDuoc || typeof r.val !== 'number') {
    if (!khongChamDuoc) return null;
    return {
      nghia: 'Có thành phần không chấm được (E' + e + ' V' + v + ' M' + m + ') nên không có tổng để diễn giải. Vận động là thành phần còn mang nhiều thông tin nhất khi lời nói mất vì nội khí quản, và xu hướng của từng thành phần mới là thứ theo dõi được.',
      khong: 'Tổng bịa từ thành phần không chấm được sẽ thấp giả tạo và kéo sai mọi nơi dùng GCS làm đầu vào, kể cả qSOFA trong chính app này — qSOFA hỏi GCS <15, nên một tổng bịa sẽ tự cho điểm ý thức. Ghi NT/T kèm lý do, đừng mặc định lời nói = 1 cho người đặt ống.',
      ngay: [
        'Ghi chuỗi E–V–M kèm lý do không chấm được và thời điểm; nếu có GCS trước an thần/đặt ống thì ghi riêng con số đó kèm giờ.',
        'Kiểm tra cái làm điểm tụt giả: an thần và giãn cơ còn tác dụng, phù mắt, mất ngôn ngữ, điếc, rào cản ngôn ngữ.',
        'Đồng tử hai bên và đáp ứng vận động tốt nhất vẫn khám được — đừng bỏ qua vì thiếu tổng.'
      ],
      tiep: [
        'Chấm lại từng thành phần theo nhịp theo dõi thần kinh; thay đổi ở vận động (mất định vị đau, xuất hiện gập/duỗi bất thường) đáng báo động hơn thay đổi tổng.',
        'Giảm an thần để khám thần kinh khi huyết động và áp lực nội sọ cho phép, theo quyết định của ê-kíp hồi sức.'
      ],
      moc: '',
      loaiTru: ['Giãn cơ còn tác dụng thì vận động và mắt đều không có nghĩa — kiểm tra trước khi kết luận nặng lên.'],
      nguon: 'Teasdale & Jennett 1974, hướng dẫn chấm GCS chính thức (cập nhật 2014)'
    };
  }

  var t = r.val;
  var chuoi = 'E' + e + ' V' + v + ' M' + m;
  var vanDongXau = (+m <= 3);

  if (t === 15) {
    return {
      nghia: 'GCS 15 (' + chuoi + '): ý thức bình thường theo thang này. Việc còn lại không nằm ở điểm mà ở bệnh cảnh đưa người bệnh tới cấp cứu.',
      khong: 'GCS 15 không loại trừ tổn thương nội sọ, nhất là người già, người dùng chống đông, hoặc sau chấn thương đầu có nôn, mất trí nhớ hay cơ chế nguy hiểm. Thang cũng gần như không thấy mất ngôn ngữ nhẹ, bán manh hay khiếm khuyết khu trú.',
      ngay: [
        'Khám thần kinh khu trú và đồng tử chứ không dừng ở tổng điểm; hỏi chống đông/kháng kết tập tiểu cầu nếu có chấn thương đầu.',
        'Chấn thương đầu: CT trong 8 giờ vẫn được chỉ định khi có mất ý thức hoặc mất trí nhớ kèm tuổi ≥ 65, rối loạn đông máu, cơ chế nguy hiểm, hay quên ngược chiều trên 30 phút; đang chống đông thì cân nhắc CT trong 8 giờ kể cả không có yếu tố nào khác.'
      ],
      tiep: [
        'Cho về thì dặn người nhà bằng giấy các dấu hiệu phải quay lại ngay (nôn lặp lại, đau đầu tăng, lơ mơ, co giật, yếu chi), nhất là người dùng chống đông vì chảy máu muộn có thật.',
        'Đường huyết mao mạch nếu bệnh cảnh có lú lẫn thoáng qua, co giật hay ngã không rõ nguyên nhân.'
      ],
      moc: 'NICE NG232 (2023): CT sọ trong 1 giờ khi GCS < 13 lúc đầu hoặc GCS < 15 sau chấn thương 2 giờ, co giật sau chấn thương, khiếm khuyết khu trú, nôn hơn một lần, dấu hiệu vỡ sọ.',
      loaiTru: ['Rượu và an thần che mất dấu hiệu khu trú — điểm 15 lúc còn say không đóng được hồ sơ chấn thương đầu.'],
      nguon: 'Teasdale & Jennett 1974; NICE NG232 chấn thương đầu 2023'
    };
  }

  if (t >= 13) {
    return {
      nghia: 'GCS ' + t + ' (' + chuoi + '): giảm ý thức nhẹ. Đây là dải dễ bị cho là "chưa sao" nhất, trong khi phần lớn máu tụ ngoài màng cứng còn mổ kịp đều đi qua dải này trước.',
      khong: 'Điểm không nói được nguyên nhân và không phân biệt được chấn thương, xuất huyết, nhiễm khuẩn, chuyển hóa hay ngộ độc. Một lần chấm cũng không nói được quỹ đạo — GCS 14 đang tụt nguy hiểm hơn GCS 13 đang hồi phục.',
      ngay: [
        'Đường huyết mao mạch ngay tại giường, sinh hiệu đầy đủ, đồng tử, khám khu trú; hỏi chống đông, rượu, thuốc an thần, co giật.',
        'Chấn thương đầu mà GCS chưa về 15 sau chấn thương 2 giờ là chỉ định CT sọ trong 1 giờ theo NICE NG232, không chờ theo dõi thêm.',
        'Chấm lại theo nhịp cố định và ghi từng thành phần; tụt ≥ 2 điểm, hoặc vận động tụt bất kỳ mức nào, thì báo ngay và chụp lại.'
      ],
      tiep: [
        'Không có chấn thương: tìm nguyên nhân theo hướng nhiễm khuẩn (cấy máu, lactate), điện giải, chức năng thận/gan, khí máu, thuốc; CT sọ khi có khu trú, co giật, đau đầu dữ dội hay không giải thích được.',
        'Cân nhắc chọc dò tủy sống sau khi đã loại chống chỉ định nếu nghi viêm màng não — kháng sinh kinh nghiệm không chờ kết quả chọc dò.'
      ],
      moc: 'NICE NG232 (2023): CT trong 1 giờ khi GCS < 15 sau chấn thương 2 giờ. Nghi viêm màng não nhiễm khuẩn thì kháng sinh trong giờ đầu, không chờ hình ảnh nếu hình ảnh làm chậm thuốc.',
      loaiTru: [
        'Chọc dò tủy sống: kiểm tra chống chỉ định và chỉ định CT trước chọc (khu trú, co giật mới, phù gai, suy giảm ý thức rõ, suy giảm miễn dịch).',
        'An thần để chụp CT sẽ làm mất khả năng theo dõi thần kinh — cân nhắc kỹ ở người đang tụt điểm.'
      ],
      nguon: 'Teasdale & Jennett 1974; NICE NG232 chấn thương đầu 2023'
    };
  }

  if (t >= 9) {
    return {
      nghia: 'GCS ' + t + ' (' + chuoi + '): suy giảm ý thức vừa. Đường thở thường còn tự giữ được nhưng không bảo đảm, và đây là dải tụt nhanh nhất xuống hôn mê nếu nguyên nhân còn đang diễn tiến.',
      khong: 'Điểm không dự báo được ai sẽ tụt tiếp, và không thay được khám đồng tử hay hình ảnh. Phân mức nhẹ/vừa/nặng vốn xây cho chấn thương sọ não; ngoài bối cảnh đó (nhiễm khuẩn, chuyển hóa, ngộ độc) nó chỉ mô tả ý thức, không mang tiên lượng của chấn thương.',
      ngay: [
        'ABC trước, oxy giữ SpO₂ ≥ 94%, nằm nghiêng nếu còn phản xạ và không nghi chấn thương cột sống cổ; hút đờm dãi, chuẩn bị dụng cụ đường thở ở đầu giường.',
        'Đường huyết mao mạch ngay; thiamin trước hoặc cùng glucose nếu nghi nghiện rượu/suy dinh dưỡng; naloxon khi có dấu hiệu ngộ độc opioid (đồng tử co, thở chậm) chứ không dùng như thuốc thử thường quy.',
        'Đồng tử, tư thế bất thường, co giật, dấu hiệu chấn thương; huyết áp tâm thu tụt và thiếu oxy là tổn thương não thứ phát phải sửa ngay, không phải chuyện để sau CT.',
        'Theo dõi thần kinh sát, chấm lại mỗi 15–30 phút cho tới khi rõ quỹ đạo; tụt ≥ 2 điểm thì xử trí như cấp cứu thần kinh mới.'
      ],
      tiep: [
        'CT sọ khẩn (chấn thương đầu với GCS < 13 là CT trong 1 giờ theo NICE NG232); thêm CT cột sống cổ khi cơ chế chấn thương và người bệnh không khám cổ được.',
        'Xét nghiệm song song chứ không nối tiếp: khí máu, điện giải, canxi, chức năng thận/gan, lactate, cấy máu nếu sốt, độc chất theo bệnh cảnh, ECG.',
        'Hội chẩn ngoại thần kinh khi CT có máu tụ, phù, lệch đường giữa hoặc não úng thủy; hồi sức tích cực khi đường thở, oxy hóa hay huyết động không ổn định.'
      ],
      moc: 'NICE NG232 (2023): CT sọ trong 1 giờ khi GCS < 13 lúc đánh giá đầu. Người bệnh không ổn định thì hồi sức ABC thắng việc đi chụp.',
      loaiTru: [
        'Đừng cho an thần hay thuốc giảm đau an thần làm mất dấu hiệu theo dõi trước khi có chẩn đoán, trừ khi cần cho đường thở hoặc kích động nguy hiểm.',
        'Flumazenil không dùng thường quy cho hôn mê không rõ nguyên nhân — nguy cơ co giật ở người lệ thuộc benzodiazepin hoặc đồng ngộ độc thuốc gây co giật.'
      ],
      nguon: 'Teasdale & Jennett 1974; NICE NG232 chấn thương đầu 2023'
    };
  }

  return {
    nghia: 'GCS ' + t + ' (' + chuoi + '): hôn mê. Câu hỏi ngay lúc này là đường thở, oxy hóa, thông khí và tưới máu não, rồi mới tới nguyên nhân.'
      + (vanDongXau ? ' Vận động ≤ 3 (gập bất thường, duỗi, hoặc không đáp ứng) gợi ý tổn thương sâu hoặc tăng áp lực nội sọ và cần ngoại thần kinh biết sớm nếu CT có tổn thương mổ được.' : ''),
    khong: 'GCS ≤ 8 là dấu hiệu cảnh báo đường thở, không phải chỉ định đặt nội khí quản tự động: ngộ độc rượu hay sau cơn co giật có thể hồi phục nhanh với tư thế và theo dõi sát, còn GCS 10 với nôn, xuất huyết tiêu hóa hay suy hô hấp thì lại cần ống. App không quyết việc này — quyết định dựa trên oxy hóa, thông khí, phản xạ bảo vệ, quỹ đạo và việc sắp phải làm (chuyển viện, CT, nội soi).',
    ngay: [
      'Mở đường thở, hút, oxy, bóp bóng nếu thông khí không đủ; đánh giá phản xạ nôn/ho và nguy cơ hít sặc để quyết định đặt ống theo các yếu tố trên.',
      'Đường huyết mao mạch ngay tại giường trước mọi thứ khác ngoài ABC; điều trị hạ đường huyết không chờ xét nghiệm tĩnh mạch.',
      'Sửa tổn thương não thứ phát: tránh thiếu oxy, tránh tụt huyết áp, tránh tăng CO₂; đầu cao 30° nếu huyết động cho phép và không chống chỉ định cột sống.',
      'Đồng tử giãn một bên kèm tụt ý thức là thoát vị cho tới khi chứng minh ngược lại: báo ngoại thần kinh ngay, liệu pháp thẩm thấu và tăng thông khí ngắn hạn là cầu nối trong lúc chờ, theo phác đồ tại cơ sở.',
      'Co giật đang diễn ra thì cắt cơn theo phác đồ trạng thái động kinh; đừng quên co giật không co giật ở người không tỉnh lại sau cơn.'
    ],
    tiep: [
      'CT sọ khẩn ngay khi ABC đủ an toàn để đi; CT cột sống cổ kèm theo khi có chấn thương hoặc không rõ cơ chế.',
      'Khí máu, điện giải, canxi, chức năng thận/gan, lactate, cấy máu, độc chất, ECG; kháng sinh kinh nghiệm sớm nếu nghi viêm màng não, không chờ chọc dò.',
      'Hồi sức tích cực; ngoại thần kinh khi CT có tổn thương mổ được hoặc não úng thủy; điện não đồ khi không tỉnh lại mà không giải thích được.'
    ],
    moc: 'NICE NG232 (2023): CT trong 1 giờ khi GCS < 13, nhưng hồi sức ABC và ổn định đường thở đi trước chuyến đi chụp.',
    loaiTru: [
      'Kiểm tra an thần, giãn cơ, hạ thân nhiệt và hạ đường huyết trước khi kết luận mức độ hôn mê — cả bốn đều giả dạng tổn thương não nặng.',
      'Chọc dò tủy sống chống chỉ định khi nghi tăng áp lực nội sọ có lệch cấu trúc, khu trú, hoặc huyết động/hô hấp không ổn định.',
      'Không dùng GCS đơn độc để giới hạn điều trị hay tiên lượng với gia đình trong giờ đầu, nhất là khi nguyên nhân chưa rõ và thuốc an thần chưa hết.'
    ],
    nguon: 'Teasdale & Jennett 1974; NICE NG232 chấn thương đầu 2023'
  };
};

/* -------------------------------------------------------------- ABCD² ---- */
CHIEN_LUOC['abcd2'] = function (s, r) {
  s = s || {}; r = r || {};
  if (typeof r.val !== 'number' || r.val < 0 || r.val > 7) return null;
  var t = r.val;

  var duongDiChung = [
    'Hình ảnh não (MRI khuếch tán được ưu tiên khi có sẵn; CT nếu không) để loại xuất huyết và tìm nhồi máu mới — kháng kết tập tiểu cầu bắt đầu sau khi đã loại xuất huyết.',
    'Khảo sát mạch cổ và nội sọ ngay trong đợt đánh giá này: siêu âm Doppler cảnh, xác nhận bằng CTA hoặc MRA khi hẹp ≥ 50% để quyết định tái tưới máu.',
    'ECG ngay; theo dõi nhịp kéo dài khi chưa rõ nguyên nhân, siêu âm tim theo bệnh cảnh. Rung nhĩ đổi hẳn đường đi sang chống đông.',
    'Lipid, HbA1c, huyết áp; statin cường độ cao và kiểm soát huyết áp, cai thuốc lá — phần dự phòng thứ phát bắt đầu từ hôm nay chứ không hẹn tái khám.'
  ];
  var loaiTruChung = [
    'Còn khiếm khuyết khi khám thì đây là đột quỵ chứ không phải TIA — đi đường đột quỵ cấp, thang này không áp dụng.',
    'Chống chỉ định kháng kết tập tiểu cầu kép phải kiểm trước: xuất huyết nội sọ trên hình ảnh, chảy máu đang hoạt động hoặc nguy cơ chảy máu cao, sắp phẫu thuật, đang chống đông, dị ứng thuốc.',
    'Rung nhĩ hoặc nguồn thuyên tắc tim rõ: chống đông là điều trị chính, không thay bằng kháng kết tập tiểu cầu kép.',
    'Hạ đường huyết, đau nửa đầu, co giật và liệt Todd giả dạng TIA — chẩn đoán sai thì điểm vô nghĩa.'
  ];
  var mocChung = 'ESO TIA 2021: khám chuyên khoa trong 24 giờ từ khởi phát cho mọi TIA nghi ngờ. Hẹp cảnh có triệu chứng 70–99% thì bóc nội mạc cảnh lý tưởng trong 14 ngày, càng sớm lợi càng lớn; 50–69% chọn lọc theo nguy cơ thủ thuật của trung tâm, vẫn trong cửa sổ hai tuần khi đã quyết làm (ESVS 2023).';

  if (t <= 3) {
    return {
      nghia: 'ABCD² ' + t + '/7: dải thấp của thang (1,0% đột quỵ trong 2 ngày ở đoàn hệ Johnston 2007, và điều trị hiện nay làm nguy cơ tuyệt đối thấp hơn nữa). Điểm thấp đổi cường độ thuốc, không đổi tốc độ đánh giá.',
      khong: 'Thang không chứa hẹp cảnh, rung nhĩ, tổn thương trên MRI, TIA lặp lại hay triệu chứng tuần hoàn sau, nên dải 0–3 vẫn gồm những người sắp đột quỵ vì một mảng xơ vữa cảnh không ổn định. ESO khuyến cáo không dùng ABCD² đơn độc để phân loại hay quyết định điều trị, và NICE bỏ hẳn thang này khỏi việc xếp mức khẩn — điểm thấp không phải lý do cho về hẹn khám tuần sau.',
      ngay: [
        'Đưa vào đường TIA khẩn như mọi người khác: chuyên khoa đột quỵ trong 24 giờ, cùng ngày nếu còn trong cửa sổ đó.',
        'Kháng kết tập tiểu cầu đơn sau khi hình ảnh loại xuất huyết, trừ khi đã có chỉ định chống đông. Điểm này không đủ để thêm thuốc thứ hai theo tiêu chí thử nghiệm, nhưng hẹp động mạch lớn hay TIA lặp lại có thể đổi quyết định đó bất kể điểm.',
        'Hỏi kỹ TIA lặp lại trong tuần qua và triệu chứng tuần hoàn sau (chóng mặt kèm song thị, thất điều, mất thị trường) — cả hai đều bị thang chấm thấp mà nguy cơ thật không thấp.'
      ],
      tiep: duongDiChung.concat([
        'Dặn rõ bằng giấy: triệu chứng quay lại thì gọi cấp cứu ngay, không tự lái xe; ghi giờ khởi phát để còn cửa sổ tái tưới máu nếu thành đột quỵ.'
      ]),
      moc: mocChung,
      loaiTru: loaiTruChung,
      nguon: 'Johnston 2007; ESO TIA 2021; AHA/ASA đột quỵ 2026; ESVS cảnh 2023'
    };
  }

  if (t <= 5) {
    return {
      nghia: 'ABCD² ' + t + '/7: đã qua ngưỡng 4 của các thử nghiệm kháng kết tập tiểu cầu kép (4,1% đột quỵ trong 2 ngày ở đoàn hệ gốc). Đây là chỗ duy nhất thang còn đổi được quyết định thuốc.',
      khong: 'Điểm không nói được nguyên nhân, mà nguyên nhân mới quyết định điều trị dài hạn: hẹp cảnh cần mổ, rung nhĩ cần chống đông, bệnh mạch nhỏ thì không. TIA nguy cơ cao của ESO cũng rộng hơn con số này — yếu hoặc rối loạn lời nói trên 5 phút, cơn lặp lại, hẹp động mạch lớn cùng bên đều tính, kể cả khi điểm dưới 4.',
      ngay: [
        'Chuyên khoa đột quỵ trong 24 giờ, ưu tiên cùng ngày; hình ảnh não trước khi cho thuốc chống huyết khối.',
        'Kháng kết tập tiểu cầu kép ngắn hạn khi TIA không do thuyên tắc tim và không tiêu sợi huyết: AHA/ASA 2026 khuyến cáo mạnh (COR 1) bắt đầu trong 24 giờ ở ABCD² ≥ 4, ESO 2021 cùng hướng với aspirin + clopidogrel. Liệu trình thử nghiệm là 21 ngày rồi về một thuốc; liều nạp khác nhau giữa CHANCE và POINT nên theo phác đồ tại cơ sở.',
        'Đặt lịch dừng thuốc thứ hai ngay hôm nay trong hồ sơ và đơn thuốc — kháng kết tập kép kéo dài vô hạn là lỗi thường gặp nhất của đường này.'
      ],
      tiep: duongDiChung.concat([
        'Hẹp cảnh 50–99% cùng bên: hội chẩn phẫu thuật mạch máu ngay trong đợt này để kịp mốc 14 ngày, không xếp hàng ngoại trú thường quy.'
      ]),
      moc: mocChung + ' Kháng kết tập kép bắt đầu trong 24 giờ, dừng thuốc thứ hai sau 21 ngày.',
      loaiTru: loaiTruChung.concat([
        'Sắp bóc nội mạc cảnh thì kháng kết tập kép vẫn thường được dùng trước mổ theo ESVS 2023, nhưng phải thống nhất với phẫu thuật viên chứ không tự dừng hay tự kéo dài.'
      ]),
      nguon: 'Johnston 2007; ESO TIA 2021; AHA/ASA đột quỵ 2026; ESVS cảnh 2023'
    };
  }

  return {
    nghia: 'ABCD² ' + t + '/7: dải cao nhất (8,1% đột quỵ trong 2 ngày, 11,7% trong 7 ngày ở đoàn hệ gốc). Nguy cơ dồn vào 48 giờ đầu, nên việc đáng làm là rút ngắn mọi khoảng chờ chứ không thêm xét nghiệm.',
    khong: 'Điểm cao không chẩn đoán được hẹp cảnh hay rung nhĩ, và không tự nó chỉ định nhập viện — không khuyến cáo hiện hành nào đặt ngưỡng nhập viện theo ABCD². Quyết định nhập viện dựa trên cơn lặp lại, hẹp động mạch lớn, hình ảnh dương tính, rung nhĩ mới, và việc cơ sở có làm xong khảo sát trong ngày được không.',
    ngay: [
      'Đánh giá chuyên khoa và khảo sát mạch trong ngày hôm nay; nếu không làm kịp ngoại trú thì nhập viện để làm, thay vì hẹn lại.',
      'Hình ảnh não loại xuất huyết rồi kháng kết tập tiểu cầu kép ngắn hạn trong 24 giờ nếu không do thuyên tắc tim (AHA/ASA 2026 COR 1 ở ABCD² ≥ 4; 21 ngày rồi về một thuốc, liều nạp theo phác đồ tại cơ sở).',
      'Cơn lặp lại dồn dập (crescendo TIA) hoặc yếu thoáng qua tái diễn khi đứng dậy: coi như đột quỵ đang diễn tiến, hội chẩn đột quỵ và mạch máu ngay — hẹp cảnh chặt trong bệnh cảnh này có thể cần can thiệp rất sớm.',
      'Tránh hạ huyết áp tích cực trong giờ đầu khi nghi hẹp động mạch lớn chưa khảo sát; tưới máu vùng hẹp phụ thuộc vào huyết áp hệ thống.'
    ],
    tiep: duongDiChung.concat([
      'Hẹp cảnh 70–99% cùng bên: bóc nội mạc cảnh càng sớm càng tốt trong 14 ngày khi người bệnh ổn định thần kinh; 50–69% cân nhắc theo nguy cơ thủ thuật của trung tâm (ESVS 2023).',
      'Theo dõi nhịp kéo dài nếu khảo sát mạch và hình ảnh không giải thích được cơn.'
    ]),
    moc: mocChung + ' Kháng kết tập kép trong 24 giờ, 21 ngày. Lợi ích bóc nội mạc cảnh lớn nhất trong hai tuần đầu và mất dần sau đó.',
    loaiTru: loaiTruChung.concat([
      'Tái tưới máu cảnh hoãn lại khi nhồi máu lớn, ý thức giảm hoặc khiếm khuyết tàn phế — nhưng đó không còn là bệnh cảnh TIA của thang này.'
    ]),
    nguon: 'Johnston 2007; ESO TIA 2021; AHA/ASA đột quỵ 2026; ESVS cảnh 2023'
  };
};

/* ------------------------------------------- Mảnh dùng chung cho gan ---- */
/* Gói xử trí xuất huyết giãn tĩnh mạch và nhiễm khuẩn dịch cổ trướng chỉ hiện
   khi dải điểm/bệnh cảnh làm nó thật sự liên quan, để màn hình không ngập. */
var GAN_XUAT_HUYET = 'Nếu đang xuất huyết tiêu hóa trên: thuốc co mạch tạng ngay khi nghi (terlipressin hoặc octreotid, 2–5 ngày), ceftriaxon 1 g/ngày dự phòng nhiễm khuẩn, truyền máu hạn chế với đích Hb 70–80 g/L, nội soi trong 12 giờ sau hồi sức. Truyền quá tay và huyết tương để "sửa INR" đều làm tăng áp lực cửa và chảy máu lại.';
var GAN_NHIEM_KHUAN = 'Có cổ trướng thì chọc dịch chẩn đoán ngay khi nhập viện và mỗi khi xấu đi, kể cả không đau bụng hay sốt; bạch cầu đa nhân ≥ 250/mm³ là nhiễm khuẩn dịch cổ trướng, điều trị kháng sinh kinh nghiệm cộng albumin 1,5 g/kg ngày 1 và 1 g/kg ngày 3, lợi nhất khi creatinine > 88 µmol/L hoặc bilirubin > 68 µmol/L.';
var GAN_TRANH = [
  'Tránh NSAID, aminoglycosid và thuốc độc thận; rà soát liều mọi thuốc chuyển hóa qua gan và thuốc an thần.',
  'INR và tiểu cầu không dự báo đáng tin nguy cơ chảy máu ở xơ gan — đừng truyền huyết tương hay tiểu cầu chỉ để sửa con số trước thủ thuật nguy cơ thấp.'
];

/* ----------------------------------------------------------- Child–Pugh -- */
CHIEN_LUOC['childpugh'] = function (s, r) {
  s = s || {}; r = r || {};
  /* Bản trên mạng để hạng ở r.val và điểm trong r.unit ("8 / 15 điểm"). */
  var diem = null;
  if (typeof r.val === 'number') diem = r.val;
  else {
    var khop = String(r.unit || r.bVi || '').match(/(\d+)\s*\/\s*15/) || String(r.bVi || '').match(/\((\d+)\s*điểm\)/);
    if (khop) diem = +khop[1];
  }
  if (diem == null || diem < 5 || diem > 15) return null;

  var coTruong = +s.asc >= 2, coTruongNang = +s.asc === 3;
  var naoGan = +s.enc >= 2, naoGanNang = +s.enc === 3;
  var bienCo = [];
  if (coTruong) bienCo.push(GAN_NHIEM_KHUAN);
  if (coTruongNang) bienCo.push('Cổ trướng vừa–nặng hoặc kháng trị: chọc tháo lượng lớn kèm albumin 8 g cho mỗi lít dịch tháo trên 5 lít, và bàn TIPS/ghép gan thay vì tăng lợi tiểu mãi khi natri và thận đã xấu.');
  if (naoGanNang) bienCo.push('Bệnh não gan độ III–IV: đường thở là vấn đề trước mắt, lactulose qua sonde hoặc thụt tháo, tìm và sửa yếu tố thúc đẩy (nhiễm khuẩn, xuất huyết tiêu hóa, táo bón, lợi tiểu quá tay, an thần, hạ kali). Đừng hạn chế đạm.');
  else if (naoGan) bienCo.push('Bệnh não gan: lactulose chỉnh tới 2–3 lần phân mềm mỗi ngày, thêm rifaximin khi tái phát; luôn tìm yếu tố thúc đẩy trước khi quy cho gan xấu đi, và không hạn chế đạm.');

  if (diem <= 6) {
    return {
      nghia: 'Child–Pugh A (' + diem + '/15): chức năng gan còn giữ được. Tiên lượng ở dải này do tăng áp lực cửa và ung thư gan quyết định nhiều hơn do suy gan, nên việc đáng làm là dự phòng biến cố mất bù đầu tiên.',
      khong: 'Hạng A không đồng nghĩa còn bù: mất bù được định nghĩa bằng biến cố (cổ trướng, xuất huyết giãn tĩnh mạch, bệnh não gan rõ), và người từng có biến cố rồi ổn định vẫn là mất bù dù điểm hôm nay là 6. Thang cũng không chứa creatinine hay natri, nên nó mù trước suy thận — lý do MELD tồn tại.',
      ngay: [
        'Điều trị nguyên nhân là can thiệp mạnh nhất ở dải này: kháng virus viêm gan B/C, cai rượu có hỗ trợ, kiểm soát chuyển hóa. Hỏi rượu cụ thể chứ không ghi "uống ít".',
        'Phân tầng tăng áp lực cửa không xâm lấn: độ cứng gan ≥ 25 kPa là tăng áp cửa có ý nghĩa lâm sàng, ≤ 15 kPa kèm tiểu cầu ≥ 150 G/L thì loại trừ được và hoãn nội soi an toàn (Baveno VII).',
        'Có tăng áp cửa có ý nghĩa mà chưa mất bù: chẹn beta không chọn lọc, ưu tiên carvedilol, để dự phòng mất bù chứ không chỉ dự phòng chảy máu.'
      ].concat(bienCo),
      tiep: [
        'Tầm soát ung thư gan mỗi 6 tháng bằng siêu âm, kèm AFP tùy phác đồ; nốt mới ≥ 1 cm đi đường chẩn đoán hình ảnh có thuốc cản quang.',
        'Nội soi giãn tĩnh mạch khi tiêu chí không xâm lấn không cho phép hoãn, hoặc khi đã có dấu hiệu mất bù.',
        'Tiêm chủng viêm gan A/B nếu chưa có miễn dịch, dinh dưỡng và vận động chống teo cơ; chấm MELD 3.0 song song để không bỏ sót thận.'
      ],
      moc: 'Tầm soát ung thư gan mỗi 6 tháng. Giới thiệu đánh giá ghép gan khi có biến cố mất bù đầu tiên hoặc MELD ≥ 15 — hạng A chưa tới mốc đó, nhưng biến cố thì tính bất kể điểm.',
      loaiTru: GAN_TRANH.concat([
        'Chẹn beta không chọn lọc: kiểm tra hen/COPD co thắt, block nhĩ thất, huyết áp tâm thu < 90 mmHg.'
      ]),
      nguon: 'Pugh 1973; Baveno VII 2022; AASLD tăng áp cửa 2024; EASL xơ gan mất bù 2018'
    };
  }

  if (diem <= 9) {
    var tren7 = diem > 7;
    return {
      nghia: 'Child–Pugh B (' + diem + '/15): chức năng gan suy giảm rõ và thường đã có mất bù. Đây là dải mà nhiễm khuẩn, suy thận và xuất huyết quyết định kết cục ngắn hạn nhiều hơn bản thân điểm gan.',
      khong: 'Thang không chứa creatinine, natri hay nhiễm khuẩn, nên hai người cùng 8 điểm có tiên lượng rất khác nhau nếu một người đang suy thận cấp. Cổ trướng và bệnh não gan lại chấm chủ quan và đổi nhanh theo điều trị, nên điểm hôm nay không phải nhãn cố định. Chấm MELD 3.0 kèm theo trước khi bàn tiên lượng hay ghép.',
      ngay: [
        'Tìm yếu tố thúc đẩy của đợt xấu đi này trước khi kết luận gan tiến triển: nhiễm khuẩn, xuất huyết tiêu hóa, táo bón, lợi tiểu quá tay, rượu, thuốc độc gan/thận, huyết khối tĩnh mạch cửa.',
        GAN_XUAT_HUYET + (tren7 ? ' Điểm trên 7 kèm chảy máu đang hoạt động lúc nội soi là nhóm nguy cơ cao được xét TIPS sớm dự phòng trong 72 giờ, lý tưởng dưới 24 giờ (Baveno VII) — hội chẩn can thiệp ngay hôm nay, đừng chờ thất bại điều trị.' : ' Ở đúng 7 điểm, tiêu chí TIPS sớm dự phòng chưa đạt chỉ bằng điểm; chảy máu không kiểm soát được vẫn là đường TIPS cứu hộ.'),
        'Thận: dừng lợi tiểu và thuốc độc thận khi creatinine tăng, bù albumin và đánh giá theo tiêu chí suy thận cấp ở xơ gan; hội chứng gan thận không chờ thử thách dịch 48 giờ nữa (ADQI–ICA 2024).'
      ].concat(bienCo),
      tiep: [
        'Hội chẩn gan mật trong đợt này; giới thiệu đánh giá ghép gan nếu đã có biến cố mất bù hoặc MELD ≥ 15, không chờ điểm xấu thêm.',
        'Siêu âm Doppler tĩnh mạch cửa và tầm soát ung thư gan; nội soi giãn tĩnh mạch nếu chưa có kế hoạch dự phòng chảy máu.',
        'Dinh dưỡng đủ đạm, bữa ăn nhẹ đêm, vận động chống teo cơ; rà soát thuốc và liều theo gan.',
        'Phẫu thuật chương trình: hạng B là nguy cơ đáng kể, dùng mô hình nguy cơ phẫu thuật ở xơ gan (VOCAL-Penn hoặc Mayo) và hội chẩn gan mật–gây mê thay vì quyết bằng hạng Child đơn độc.'
      ],
      moc: 'Nội soi trong 12 giờ khi xuất huyết giãn tĩnh mạch; TIPS sớm dự phòng trong 72 giờ ở nhóm nguy cơ cao. Ghép gan: giới thiệu khi mất bù lần đầu hoặc MELD ≥ 15.',
      loaiTru: GAN_TRANH.concat([
        'Chẹn beta không chọn lọc: giảm hoặc dừng khi huyết áp tâm thu < 90 mmHg, áp lực động mạch trung bình < 65, natri < 130 hoặc suy thận cấp.',
        'TIPS: kiểm tra suy tim, tăng áp phổi, bệnh não gan nặng tái diễn, ung thư gan và huyết khối cửa hoàn toàn trước khi bàn.'
      ]),
      nguon: 'Pugh 1973; Baveno VII 2022; AASLD tăng áp cửa 2024; EASL xơ gan mất bù 2018; ADQI–ICA 2024'
    };
  }

  var ratNang = diem >= 14;
  return {
    nghia: 'Child–Pugh C (' + diem + '/15): ' + (ratNang
      ? 'mất bù rất nặng, ở vùng mà nhiều can thiệp cứu hộ mất lợi ích và câu hỏi ghép gan hay chăm sóc giảm nhẹ phải được đặt ra thẳng thắn.'
      : 'mất bù nặng. Ghép gan là điều trị duy nhất đổi được quỹ đạo, còn việc trong ca này là đừng để nhiễm khuẩn, xuất huyết hay suy thận lấy mất cơ hội đó.'),
    khong: 'Điểm không phân biệt được suy gan mạn tiến triển chậm với suy gan cấp trên nền mạn (ACLF) do một yếu tố thúc đẩy sửa được, mà hai bệnh cảnh đó khác nhau hẳn về tốc độ và khả năng hồi phục. Nó cũng không chứa thận, natri hay suy cơ quan ngoài gan, nên không dùng một mình để quyết định ghép, TIPS hay giới hạn điều trị.',
    ngay: [
      'Hội chẩn gan mật khẩn và liên hệ trung tâm ghép sớm nếu chưa từng được đánh giá; chuyển tuyến khi còn chuyển được an toàn hơn là khi đã suy đa cơ quan.',
      'Sàng lọc nhiễm khuẩn chủ động kể cả không sốt rõ: cấy máu, cấy nước tiểu, X-quang phổi, và chọc dịch cổ trướng nếu có dịch.',
      GAN_XUAT_HUYET + (ratNang
        ? ' Từ 14 điểm, TIPS sớm dự phòng thường bị coi là ít lợi ích trừ khi làm cầu nối tới ghép; quyết định này thuộc ê-kíp đa chuyên khoa, không thuộc điểm số.'
        : ' Hạng C 10–13 chính là nhóm nguy cơ cao của TIPS sớm dự phòng trong 72 giờ, lý tưởng dưới 24 giờ (Baveno VII) — gọi can thiệp ngay khi nghi xuất huyết giãn tĩnh mạch, song song với hồi sức.'),
      'Thận và tuần hoàn: dừng lợi tiểu, chẹn beta và thuốc độc thận khi huyết áp thấp hoặc creatinine tăng; albumin, và terlipressin cộng albumin khi đủ tiêu chí hội chứng gan thận–suy thận cấp, theo phác đồ tại cơ sở.'
    ].concat(bienCo),
    tiep: [
      'Đánh giá ghép gan đầy đủ hoặc, nếu không phải ứng viên, kế hoạch chăm sóc giảm nhẹ và mục tiêu điều trị bàn sớm với người bệnh và gia đình.',
      'Tầm soát ung thư gan và huyết khối cửa vẫn cần, vì cả hai đổi điều kiện ghép.',
      'Dự phòng nhiễm khuẩn dịch cổ trướng thứ phát sau một đợt, lactulose/rifaximin duy trì, dinh dưỡng và teo cơ.',
      'Phẫu thuật chương trình ngoài ghép gan thường nên tránh ở hạng C; phẫu thuật cấp cứu thì bàn nguy cơ thật với gây mê và gia đình trước khi mổ.'
    ],
    moc: 'Nội soi trong 12 giờ, TIPS sớm trong 72 giờ ở C 10–13. Đánh giá ghép gan không chờ thêm mốc điểm nào ở dải này.',
    loaiTru: GAN_TRANH.concat([
      'Terlipressin: kiểm tra thiếu máu cơ tim, bệnh mạch ngoại biên, suy hô hấp và quá tải dịch trước khi dùng.',
      'An thần và thuốc ngủ dễ khởi phát bệnh não gan; kích động ở người bệnh này thường là bệnh não gan hoặc cai rượu chứ không phải chỉ định an thần mặc định.'
    ]),
    nguon: 'Pugh 1973; Baveno VII 2022; AASLD tăng áp cửa 2024; EASL xơ gan mất bù 2018; ADQI–ICA 2024'
  };
};

/* -------------------------------------------------------------- MELD 3.0 - */
CHIEN_LUOC['meld3'] = function (s, r) {
  s = s || {}; r = r || {};
  if (typeof r.val !== 'number' || r.val < 6 || r.val > 40) return null;
  var t = r.val;
  var crMg = (+s.cr || 0) / 88.4, na = +s.na || 0;
  var than = s.dial || crMg >= 1.5;
  var haNatri = na > 0 && na < 130;

  var them = [];
  if (than) them.push('Thận đang kéo điểm lên: dừng lợi tiểu, chẹn beta và thuốc độc thận, loại nhiễm khuẩn và xuất huyết, bù albumin; hội chứng gan thận–suy thận cấp nay chẩn đoán sớm hơn và không đòi thử thách dịch 48 giờ (ADQI–ICA 2024), điều trị terlipressin cộng albumin theo phác đồ tại cơ sở. Creatinine trong công thức bị chặn ở 3,0 mg/dL nên thận xấu hơn nữa cũng không hiện thêm trên điểm.');
  if (haNatri) them.push('Natri dưới 130 mmol/L là dấu hiệu tuần hoàn mất bù nặng chứ không phải con số để sửa nhanh: hạn chế nước tự do, rà soát lợi tiểu, và sửa chậm có kiểm soát vì tăng natri quá nhanh gây tổn thương thần kinh, nhất là quanh ghép gan.');

  var khongChung = 'MELD không chứa cổ trướng kháng trị, bệnh não gan, xuất huyết giãn tĩnh mạch, ung thư gan hay teo cơ, nên nó đánh giá thấp mức khẩn của không ít người — đó là lý do hệ thống phân bổ phải có điểm ngoại lệ. Chống đông làm INR và do đó làm điểm sai, albumin truyền vào cũng đổi điểm mà gan không đổi, và thang xây cho bệnh gan mạn ở người lớn: suy gan cấp đi đường tiêu chí riêng, không phải MELD.';

  if (t < 10) {
    return {
      nghia: 'MELD 3.0 ' + t + ': nguy cơ tử vong ngắn hạn thấp theo xét nghiệm. Việc đáng làm ở dải này là nguyên nhân, tăng áp lực cửa và tầm soát ung thư, không phải ghép gan.',
      khong: khongChung + ' Điểm thấp cũng không loại trừ tăng áp cửa nặng: người bệnh vẫn có thể xuất huyết giãn tĩnh mạch với MELD 8.',
      ngay: [
        'Điều trị nguyên nhân và cai rượu có hỗ trợ; rà soát thuốc độc gan, cân nặng và chuyển hóa.',
        'Phân tầng tăng áp lực cửa không xâm lấn (độ cứng gan, tiểu cầu) để quyết định chẹn beta không chọn lọc và nhu cầu nội soi theo Baveno VII.'
      ].concat(them),
      tiep: [
        'Tầm soát ung thư gan mỗi 6 tháng; tiêm chủng viêm gan A/B nếu chưa miễn dịch.',
        'Chấm lại khi xét nghiệm đổi hoặc khi có biến cố mất bù — biến cố đổi đường đi kể cả khi điểm chưa kịp đổi.'
      ],
      moc: 'Giới thiệu đánh giá ghép gan khi MELD ≥ 15 hoặc ngay ở biến cố mất bù đầu tiên, cái nào tới trước.',
      loaiTru: GAN_TRANH,
      nguon: 'Kim 2021, OPTN MELD 3.0 từ 13/7/2023; Baveno VII 2022; AASLD/AST đánh giá ứng viên ghép gan'
    };
  }

  if (t < 15) {
    return {
      nghia: 'MELD 3.0 ' + t + ': vùng chuyển tiếp. Chưa tới mốc ghép gan theo điểm, nhưng đủ cao để một đợt nhiễm khuẩn hay xuất huyết đẩy người bệnh qua mốc đó trong vài ngày.',
      khong: khongChung,
      ngay: [
        'Hỏi và khám tìm biến cố mất bù, vì biến cố chứ không phải điểm mới là thứ mở cửa đánh giá ghép ở dải này.',
        'Tối ưu cổ trướng, dự phòng xuất huyết giãn tĩnh mạch, dinh dưỡng và teo cơ; dừng thuốc làm thận xấu đi.'
      ].concat(them),
      tiep: [
        'Hội chẩn gan mật; tầm soát ung thư gan mỗi 6 tháng và Doppler tĩnh mạch cửa.',
        'Chuẩn bị trước cho ghép gan nếu quỹ đạo đang xấu: cai rượu và thuốc lá, tiêm chủng, răng miệng, tim mạch — những việc này mất hàng tháng và không làm kịp khi điểm đã 25.',
        'Chấm lại đều đặn và sau mỗi đợt mất bù; quỹ đạo của điểm có ích hơn một lần đo.'
      ],
      moc: 'MELD ≥ 15 hoặc biến cố mất bù đầu tiên là mốc giới thiệu đánh giá ghép gan; lợi ích sống còn của ghép rõ dần từ khoảng 15 trở lên.',
      loaiTru: GAN_TRANH,
      nguon: 'Kim 2021, OPTN MELD 3.0 từ 13/7/2023; Baveno VII 2022; AASLD/AST đánh giá ứng viên ghép gan'
    };
  }

  if (t < 20) {
    return {
      nghia: 'MELD 3.0 ' + t + ': đã qua mốc mà ghép gan bắt đầu cho lợi ích sống còn. Nếu chưa từng được giới thiệu đánh giá ghép thì đó là việc chính của đợt này, song song với điều trị biến chứng.',
      khong: khongChung + ' Điểm cũng không nói được người bệnh có phải ứng viên ghép hay không — tim phổi, ung thư, nhiễm khuẩn, teo cơ, rượu và hỗ trợ xã hội mới quyết định, và không yếu tố nào trong số đó nên bị tự kết luận ở cấp cứu.',
      ngay: [
        'Giới thiệu hoặc hội chẩn trung tâm ghép gan trong đợt này; đừng chờ điểm cao hơn để "đủ nặng", vì đánh giá mất thời gian và người bệnh có thể mất điều kiện trong lúc chờ.',
        GAN_NHIEM_KHUAN,
        GAN_XUAT_HUYET
      ].concat(them),
      tiep: [
        'Khảo sát điều kiện ghép theo trung tâm: ung thư gan và huyết khối cửa, tim phổi, nhiễm khuẩn tiềm ẩn, dinh dưỡng và teo cơ.',
        'Dự phòng biến chứng trong lúc chờ: giãn tĩnh mạch, bệnh não gan, nhiễm khuẩn dịch cổ trướng thứ phát, tiêm chủng.',
        'Hỏi trung tâm ghép về cả hai đường hiến chết não và hiến sống, kèm chi phí/hậu cần, để gia đình chuẩn bị song song thay vì chờ một đường duy nhất. Mốc MELD ≥15 ở đây là mốc giới thiệu đánh giá của AASLD/AST; thứ tự ưu tiên và quy định phân bổ tại Việt Nam theo cơ sở và điều phối ghép tạng, app không mượn hệ phân bổ của Mỹ làm chỉ định trong nước.'
      ],
      moc: 'MELD ≥ 15 là mốc giới thiệu đánh giá ghép gan của AASLD/AST; điểm một mình không bao giờ là rào cản khi đã có biến cố mất bù.',
      loaiTru: GAN_TRANH.concat([
        'Nhiễm khuẩn chưa kiểm soát và xuất huyết đang diễn ra là việc phải xử trí trước, nhưng chúng hoãn ghép chứ không hủy việc giới thiệu.'
      ]),
      nguon: 'Kim 2021, OPTN MELD 3.0 từ 13/7/2023; AASLD/AST đánh giá ứng viên ghép gan; Baveno VII 2022; EASL xơ gan mất bù 2018'
    };
  }

  if (t < 30) {
    return {
      nghia: 'MELD 3.0 ' + t + ': bệnh gan nặng với nguy cơ tử vong ngắn hạn cao. Ưu tiên là giữ người bệnh còn ghép được — nhiễm khuẩn, thận và xuất huyết là ba thứ lấy mất điều kiện ghép nhanh nhất.',
      khong: khongChung + ' Ở dải này điểm cũng nhảy mạnh theo creatinine và natri của một đợt cấp, nên một phần có thể hồi phục được nếu yếu tố thúc đẩy được sửa; đừng đọc nó như phán quyết cố định trong ngày đầu.',
      ngay: [
        'Liên hệ trung tâm ghép và gan mật ngay trong ca; cân nhắc chuyển tuyến khi còn chuyển an toàn được.',
        'Sàng lọc nhiễm khuẩn chủ động kể cả không sốt: cấy máu, nước tiểu, chọc dịch cổ trướng, X-quang phổi. ' + GAN_NHIEM_KHUAN,
        GAN_XUAT_HUYET,
        'Bệnh não gan: lactulose tới 2–3 lần phân mềm mỗi ngày, thêm rifaximin khi tái phát, sửa yếu tố thúc đẩy và không hạn chế đạm.'
      ].concat(them),
      tiep: [
        'Hồi sức tích cực khi có suy cơ quan ngoài gan; phân biệt suy gan cấp trên nền mạn vì nó đổi cả tốc độ lẫn bàn luận ghép.',
        'Chấm lại hằng ngày trong đợt cấp; báo trung tâm ghép mỗi lần điểm đổi đáng kể hoặc có suy cơ quan mới.',
        'Bàn mục tiêu điều trị với gia đình song song với đường ghép, không để tới khi ghép không còn khả thi mới bàn.'
      ],
      moc: 'Không có mốc điểm nào để chờ thêm ở dải này: đánh giá ghép và chuyển tuyến là việc của đợt nhập viện này.',
      loaiTru: GAN_TRANH.concat([
        'Chẹn beta không chọn lọc: giảm hoặc dừng khi huyết áp tâm thu < 90 mmHg, áp lực động mạch trung bình < 65, natri < 130 hoặc suy thận cấp.',
        'Terlipressin: kiểm tra thiếu máu cơ tim, bệnh mạch ngoại biên, suy hô hấp và quá tải dịch trước khi dùng.'
      ]),
      nguon: 'Kim 2021, OPTN MELD 3.0 từ 13/7/2023; AASLD/AST đánh giá ứng viên ghép gan; Baveno VII 2022; EASL xơ gan mất bù 2018; ADQI–ICA 2024'
    };
  }

  return {
    nghia: 'MELD 3.0 ' + t + (t === 40 ? ' (trần của thang, điểm thô có thể cao hơn)' : '') + ': nguy cơ tử vong ngắn hạn rất cao. Đây là bệnh cảnh hồi sức và ghép gan khẩn, hoặc chăm sóc giảm nhẹ nếu ghép không khả thi — hai đường đó cần được gọi tên sớm chứ không để mặc định.',
    khong: khongChung + ' Trần 40 và chặn creatinine ở 3,0 mg/dL làm thang mất khả năng phân biệt ở đầu nặng nhất, đúng chỗ cần phân biệt nhất; suy cơ quan ngoài gan, lactate và nhiễm khuẩn nói nhiều hơn điểm ở đây.',
    ngay: [
      'Hồi sức tích cực, hội chẩn gan mật và trung tâm ghép ngay; nếu là ứng viên ghép thì mọi can thiệp đều xét theo câu hỏi nó có giữ được điều kiện ghép không.',
      'Tìm và điều trị yếu tố thúc đẩy ngay trong giờ đầu: nhiễm khuẩn, xuất huyết, rượu, thuốc, huyết khối cửa. ' + GAN_NHIEM_KHUAN,
      GAN_XUAT_HUYET + ' Ở MELD trên 30, TIPS cứu hộ thường ít lợi ích nếu không phải cầu nối tới ghép — quyết định đa chuyên khoa.',
      'Đường thở khi bệnh não gan nặng, tuần hoàn và thận theo hướng hội chứng gan thận; lọc máu khi có chỉ định và khi nó là cầu nối có mục tiêu rõ.'
    ].concat(them),
    tiep: [
      'Đánh giá ghép khẩn hoặc xác nhận không phải ứng viên bằng ê-kíp ghép, không tự kết luận tại cấp cứu.',
      'Bàn mục tiêu điều trị và giới hạn can thiệp với gia đình trong ngày đầu, kèm tiên lượng thẳng thắn.',
      'Nếu không ghép được: chuyển trọng tâm sang kiểm soát triệu chứng, cổ trướng, bệnh não gan và tránh can thiệp không đổi kết cục.'
    ],
    moc: 'Ghép gan ở dải này tính bằng ngày tới tuần, không phải tháng; chuyển tuyến muộn thường đồng nghĩa mất điều kiện ghép.',
    loaiTru: GAN_TRANH.concat([
      'Không dùng điểm một mình để rút lui điều trị trong giờ đầu, nhất là khi yếu tố thúc đẩy chưa được tìm và sửa.',
      'Terlipressin và thuốc co mạch: kiểm tra thiếu máu cơ tim, bệnh mạch ngoại biên và suy hô hấp.'
    ]),
    nguon: 'Kim 2021, OPTN MELD 3.0 từ 13/7/2023; AASLD/AST đánh giá ứng viên ghép gan; Baveno VII 2022; EASL xơ gan mất bù 2018; ADQI–ICA 2024'
  };
};

if (typeof module !== 'undefined' && module.exports) module.exports = CHIEN_LUOC;
