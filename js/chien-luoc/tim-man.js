/* Chiến lược sau điểm — tim mạch mạn và dự phòng.
   Mốc kiểm lại 12/2026: ESC/EAS lipid 2025 (dải 2/10/20%, ngưỡng thuốc
   LDL-C 1,8/2,6), ESC tăng huyết áp 2024 (tâm thu 120–129 nếu dung nạp),
   ESC rung nhĩ 2024 (CHA2DS2-VA ≥2 I, =1 IIa; HAS-BLED ≥3 chỉ để sửa yếu tố
   thay đổi được và theo dõi sát; triệt đốt cơn I/A), ESC suy tim 2026
   (HFrEF LVEF <50%, SGLT2i + MRA mọi LVEF, chỉnh liều 1–2 tuần), ASH 2018
   dự phòng VTE nội khoa, Reddy 2018 cho dải H2FPEF. Không tự chỉ định. */
var CHIEN_LUOC = (typeof CHIEN_LUOC !== 'undefined') ? CHIEN_LUOC : {};

CHIEN_LUOC['score2'] = function (s, r) {
  var p = parseFloat(r && r.val);
  if (!isFinite(p)) return null;
  var tuoi = +s.age, sbp = +s.sbp, ldl = (s.ldl != null && s.ldl !== '') ? +s.ldl : null;
  var tuXep = 'Tình trạng tự xếp nguy cơ làm phần trăm này mất quyền quyết định: đã có ASCVD, bệnh thận mạn, tăng cholesterol gia đình, cholesterol toàn phần >8 hay LDL-C >4,9 mmol/L, huyết áp ≥180/110 mmHg, đái tháo đường kèm tổn thương cơ quan đích. Có một mục là xếp theo tình trạng đó (ĐTĐ thì sang SCORE2-Diabetes), không suy mục tiêu từ SCORE2 nữa.';
  var ha = sbp >= 140
    ? 'Huyết áp tâm thu ' + sbp + ' mmHg đã ở vùng tăng huyết áp: xác nhận ngoài phòng khám, rồi điều trị bằng thuốc song song lối sống bất kể phần trăm; mục tiêu tâm thu 120–129 mmHg nếu dung nạp được (ESC 2024), không dung nạp thì thấp nhất có thể đạt hợp lý.'
    : sbp >= 130
      ? 'Huyết áp tâm thu ' + sbp + ' mmHg là "huyết áp tăng" theo ESC 2024: thuốc hạ áp bước vào khi nguy cơ tim mạch đủ cao và huyết áp vẫn ≥130/80 sau khoảng 3 tháng lối sống; mục tiêu khi đã dùng thuốc là 120–129 mmHg nếu dung nạp.'
      : 'Huyết áp tâm thu ' + sbp + ' mmHg chưa tự nó đòi thuốc hạ áp; đo lại đúng kỹ thuật và ngoài phòng khám trước khi kết luận.';
  var chung = {
    khong: 'Nó không thấy Lp(a), mảng xơ vữa thầm lặng, tiền sử gia đình sớm, bệnh viêm mạn, chức năng thận hay đái tháo đường, và bốn vùng hiệu chuẩn là của châu Âu — mặc định vùng Cao không phải hiệu chuẩn Việt Nam. Gần mốc quyết định thì một yếu tố tăng nặng đổi được quyết định, phần trăm thì không.',
    loaiTru: [tuXep, 'Ngoài 40–89 tuổi, đang mang thai, hoặc lipid đo trong đợt bệnh cấp: hoãn hoặc diễn giải dè dặt.'],
    nguon: 'SCORE2 2021 · ESC/EAS lipid 2025 · ESC tăng huyết áp 2024 · lipid Việt Nam 2024 (vùng Cao mặc định)'
  };
  var d;
  if (p >= 20) d = {
    nghia: p + '% trong 10 năm là nguy cơ rất cao theo ESC/EAS 2025 (' + r.bVi + '). Lợi ích tuyệt đối của hạ LDL-C và huyết áp ở đây lớn; câu hỏi không còn là có điều trị hay không mà là cường độ nào người bệnh dung nạp và duy trì được.',
    ngay: [
      'Bàn thuốc hạ LDL-C ngay buổi này: khuyến cáo khi LDL-C ≥1,8 mmol/L (I/A), vẫn nên cân nhắc ở 1,4–<1,8; mục tiêu nếu điều trị <1,4 mmol/L kèm giảm ≥50% so với nền.' + (ldl != null ? ' LDL-C đã nhập ' + ldl.toFixed(2) + ' mmol/L ' + (ldl >= 1.8 ? 'đã qua ngưỡng khuyến cáo thuốc.' : ldl >= 1.4 ? 'nằm đúng dải "nên cân nhắc".' : 'đã dưới mục tiêu — kiểm tra đó có phải nhờ thuốc đang uống không, đừng tự ngừng.') : ' Chưa có LDL-C trong ô nhập: lấy trước khi chốt cường độ statin.'),
      ha,
      s.smoke === '1' ? 'Bỏ thuốc lá là can thiệp lớn nhất còn lại ở người này: đặt ngày bỏ, hỗ trợ thuốc cai nếu phù hợp, đừng chỉ khuyên chung chung.' : 'Chốt cân nặng, vận động, rượu và muối thành mục tiêu đo được, không để ở mức khẩu hiệu.',
      'Không thêm aspirin dự phòng tiên phát chỉ vì phần trăm cao; ESC không khuyến cáo thường quy, chảy máu ăn hết lợi ích ở đa số.'
    ],
    tiep: ['Lipid đầy đủ gồm triglycerid, HbA1c, creatinine/eGFR và albumin niệu, TSH khi nghi suy giáp; Lp(a) một lần trong đời nếu chưa có.',
      'Điện tâm đồ và tìm tổn thương cơ quan đích theo bối cảnh; hội chẩn tim mạch khi nghi ASCVD thầm lặng, tăng cholesterol gia đình hoặc LDL-C không về mục tiêu với statin cường độ cao ± ezetimibe.'],
    moc: 'Đo lại LDL-C 4–6 tuần sau khi bắt đầu hay đổi thuốc; huyết áp kiểm lại mỗi 1–3 tháng tới khi đạt mục tiêu, lý tưởng trong 3 tháng.'
  };
  else if (p >= 10) d = {
    nghia: p + '% là nguy cơ cao theo ESC/EAS 2025 (' + r.bVi + '). Thuốc hạ LDL-C đã có ngưỡng rõ ở dải này, nên việc chính là đặt LDL-C thật cạnh ngưỡng thay vì bàn trừu tượng về phần trăm.',
    ngay: [
      'Ngưỡng khuyến cáo thuốc: LDL-C ≥2,6 mmol/L (I/A); 1,8–<2,6 thì nên cân nhắc (IIa). Mục tiêu nếu điều trị <1,8 mmol/L kèm giảm ≥50% — mục tiêu thấp hơn ngưỡng thuốc, hai con số khác việc nhau.' + (ldl != null ? ' LDL-C đã nhập ' + ldl.toFixed(2) + ' mmol/L ' + (ldl >= 2.6 ? 'đã qua ngưỡng khuyến cáo.' : ldl >= 1.8 ? 'nằm ở dải nên cân nhắc, yếu tố tăng nặng sẽ phân xử.' : 'dưới cả hai ngưỡng; thuốc chưa tự động, trừ yếu tố tăng nặng.') : ' Lấy LDL-C trước khi quyết định.'),
      ha,
      s.smoke === '1' ? 'Bỏ thuốc lá hạ nguy cơ nhiều hơn bất kỳ viên thuốc nào thêm vào lúc này; hỗ trợ cai thật sự.' : 'Tối ưu lối sống song song, không dùng lối sống làm lý do trì hoãn thuốc khi đã qua ngưỡng.'
    ],
    tiep: ['HbA1c, eGFR/albumin niệu, Lp(a) một lần; canxi động mạch vành hoặc siêu âm mảng xơ vữa khi quyết định thuốc còn lưng chừng và kết quả sẽ đổi quyết định (IIa).'],
    moc: 'LDL-C lại sau 4–6 tuần nếu bắt đầu thuốc; chưa dùng thuốc thì đánh giá lại nguy cơ khi yếu tố nguy cơ đổi, không để trôi nhiều năm.'
  };
  else if (p >= 2) d = {
    nghia: p + '% là nguy cơ trung bình theo dải phần trăm 2025 (' + r.bVi + ' — lưu ý dải theo tuổi của ESC 2021 có thể gọi tên khác cho cùng con số, nhất là người trẻ). Đây là vùng yếu tố tăng nặng và nguy cơ cả đời quyết định, không phải vùng của thuốc tự động.',
    ngay: [
      'Thuốc hạ LDL-C nên cân nhắc khi LDL-C 2,6–<4,9 mmol/L dù đã tối ưu lối sống (IIa); mục tiêu nếu điều trị <2,6 mmol/L.' + (ldl != null ? ' LDL-C đã nhập ' + ldl.toFixed(2) + ' mmol/L.' : ''),
      tuoi < 50 ? 'Người dưới 50: phần trăm 10 năm luôn trông hiền. Bàn nguy cơ cả đời và số năm phơi nhiễm LDL-C/huyết áp, vì chờ tới khi phần trăm đẹp để điều trị là chờ tới khi mảng xơ vữa đã thành hình.' : 'Cân lợi ích dài hạn với gánh thuốc hằng ngày và ưu tiên của người bệnh; quyết định chung, ghi lại lý do.',
      ha
    ],
    tiep: ['Tìm yếu tố tăng nặng trước khi chốt: Lp(a), tiền sử gia đình sớm, albumin niệu, bệnh viêm mạn; hình ảnh xơ vữa thầm lặng (canxi vành/mảng cảnh) khi còn lưng chừng gần mốc.'],
    moc: 'Thử lối sống có hẹn ngày đo lại lipid và huyết áp, thường khoảng 3 tháng, thay vì "về ăn kiêng rồi tính sau".'
  };
  else d = {
    nghia: p + '% là nguy cơ thấp trong 10 năm (' + r.bVi + '). Thuốc dự phòng hiếm khi đáng ở đây; giá trị của con số là để không kê thuốc thừa và để hẹn mốc đánh giá lại.',
    ngay: [
      'Không statin, không aspirin chỉ từ phần trăm này. Ngoại lệ duy nhất đáng bàn là LDL-C rất cao (≥3,0 mmol/L nên cân nhắc theo IIa, >4,9 thì đã tự xếp nguy cơ cao và ra khỏi SCORE2).' + (ldl != null && ldl >= 3 ? ' LDL-C đã nhập ' + ldl.toFixed(2) + ' mmol/L chạm đúng ngoại lệ đó.' : ''),
      ha,
      s.smoke === '1' ? 'Vẫn đang hút thuốc: nguy cơ thấp hôm nay là nhờ tuổi, không nhờ an toàn. Cai thuốc là toàn bộ kế hoạch.' : 'Giữ lối sống hiện tại thành thói quen đo được; đừng biến người khỏe thành người bệnh.'
    ],
    tiep: ['Không cần hình ảnh xơ vữa hay xét nghiệm mở rộng nếu không có yếu tố tăng nặng; Lp(a) một lần trong đời là đủ hào phóng.'],
    moc: 'Đánh giá lại sau vài năm hoặc sớm hơn khi huyết áp, lipid, cân nặng hay tình trạng hút thuốc đổi.'
  };
  return Object.assign(d, chung);
};

CHIEN_LUOC['cha2ds2va'] = function (s, r) {
  var sc = +r.val;
  if (!isFinite(sc)) return null;
  var chung = {
    khong: 'Nó không đo gánh rung nhĩ, kích thước nhĩ trái, Lp(a) hay nguy cơ chảy máu, và kiểu rung nhĩ (cơn/dai dẳng/thường trực) không được dùng để quyết định chống đông. Điểm cũng chỉ đúng tại thời điểm chấm — tuổi và bệnh mới làm nó tăng theo năm tháng.',
    loaiTru: ['Van cơ học hoặc hẹp van hai lá do thấp vừa–nặng: warfarin là đường duy nhất, DOAC chống chỉ định, và điểm không còn quyết định có chống đông hay không.',
      'Bệnh cơ tim phì đại hoặc amyloid tim kèm rung nhĩ: chống đông bất kể điểm (I/B).',
      'Trước khi chốt thuốc: chảy máu đang hoạt động, tiểu cầu, chức năng thận/gan, thuốc tương tác, thai kỳ, và thủ thuật sắp tới.'],
    nguon: 'ESC rung nhĩ 2024 (AF-CARE)'
  };
  var d;
  if (sc >= 2) d = {
    nghia: sc + ' điểm là nguy cơ thuyên tắc tăng rõ: ESC 2024 khuyến cáo chống đông đường uống (I/C cho ngưỡng ≥2). Lợi ích phòng đột quỵ ở đây vượt chảy máu ở đại đa số, kể cả khi HAS-BLED cao.',
    ngay: [
      'Ưu tiên DOAC hơn warfarin khi không có van cơ học/hẹp hai lá do thấp; liều theo nhãn từng thuốc với CrCl Cockcroft–Gault, tuổi, cân nặng, creatinine — không giảm liều "cho an toàn" ngoài tiêu chí nhãn, vì thiếu liều mất bảo vệ mà chảy máu không giảm tương xứng.',
      'HAS-BLED cao không phải lý do tự nó để không chống đông: ESC dùng thang chảy máu để sửa yếu tố thay đổi được (huyết áp, NSAID, rượu, INR dao động) và hẹn theo dõi sát hơn, không để từ chối chống đông.',
      'Bỏ kháng kết tập tiểu cầu đi kèm nếu không còn chỉ định mạch vành/stent rõ; aspirin không thay được chống đông cho rung nhĩ.',
      s.s2 ? 'Đã từng đột quỵ/TIA: đây là dự phòng thứ phát, đừng trì hoãn vì chờ "ổn định thêm"; phối hợp thần kinh về thời điểm khởi trị sau nhồi máu gần đây và loại trừ xuất huyết.' : 'Chốt cùng người bệnh về tuân thủ hằng ngày và chi phí — DOAC uống thất thường tệ hơn lựa chọn họ duy trì được.'
    ],
    tiep: ['Công thức máu, creatinine/CrCl, men gan trước khởi trị; siêu âm tim, TSH, huyết áp và sàng lọc ngưng thở khi ngủ theo AF-CARE.',
      'Bít tiểu nhĩ trái chỉ bàn khi chống đông dài hạn thật sự không thể, qua hội đồng tim mạch — không phải lối thoát cho HAS-BLED cao đơn thuần.'],
    moc: 'Chống đông không dừng vì đã về xoang hay triệt đốt thành công; sau triệt đốt tối thiểu 2 tháng cho mọi người, rồi theo điểm. Đánh giá lại điểm và thận định kỳ.'
  };
  else if (sc === 1) d = {
    nghia: 'Đúng 1 điểm là vùng ESC 2024 nói "nên cân nhắc" chống đông (IIa/C), không phải vùng mặc định không. Một điểm không giống nhau: tuổi 65–74 hay suy tim nặng cân khác một yếu tố nhẹ, và điểm này gần như chắc chắn sẽ tăng.',
    ngay: [
      'Đặt lên bàn cân yếu tố ngoài thang: gánh rung nhĩ cao, nhĩ trái lớn, bệnh thận, Lp(a) cao, và nhất là quỹ đạo — sắp 65 hay 75 tuổi thì quyết định hôm nay chỉ là bản nháp.',
      'Nếu chọn chống đông: DOAC đúng liều nhãn như dải ≥2. Nếu chưa: ghi rõ lý do và mốc chấm lại, đừng để quyết định trôi thành quên.',
      'HAS-BLED ở đây giúp sửa yếu tố chảy máu trước, không phải phiếu phủ quyết; aspirin không phải phương án giữa.'
    ],
    tiep: ['Siêu âm tim, TSH, huyết áp 24 giờ khi nghi tăng huyết áp chưa ghi nhận, HbA1c — tìm điểm bị bỏ sót trước khi tin con số 1.'],
    moc: 'Chấm lại ít nhất hằng năm và mỗi khi có chẩn đoán mới; qua mốc 65/75 tuổi là tự động xét lại.'
  };
  else d = {
    nghia: '0 điểm: nguy cơ đột quỵ đủ thấp để chống đông gây hại nhiều hơn lợi ở đa số. Việc chính chuyển sang nguyên nhân rung nhĩ và lịch chấm lại.',
    ngay: [
      'Không chống đông, không aspirin thay thế. Kiểm tra hai ngoại lệ bất kể điểm trước khi yên tâm: bệnh cơ tim phì đại/amyloid tim và bệnh van cơ học/hẹp hai lá do thấp.',
      'Xác minh điểm 0 là thật: huyết áp đo đúng, HbA1c, siêu âm tim tìm suy tim/bệnh mạch máu chưa biết — điểm 0 sai thường là điểm chưa khám đủ.',
      'Điều trị yếu tố nền theo AF-CARE: huyết áp, cân nặng, rượu, ngưng thở khi ngủ, cường giáp.'
    ],
    tiep: ['Siêu âm tim và TSH nếu chưa có; theo dõi nhịp theo triệu chứng. Điểm 0 không miễn chống đông quanh thủ thuật: chuyển nhịp khi rung nhĩ trên 24 giờ hoặc không rõ thời gian vẫn cần chống đông đủ trước (hoặc siêu âm qua thực quản) và tối thiểu 4 tuần sau, kể cả khi dài hạn không dùng.'],
    moc: 'Chấm lại định kỳ và khi qua 65 tuổi hoặc có bệnh mới; điểm 0 không phải giấy miễn trọn đời.'
  };
  return Object.assign(d, chung);
};

CHIEN_LUOC['hasbled'] = function (s, r) {
  var sc = +r.val;
  if (!isFinite(sc)) return null;
  var sua = [];
  if (s.h) sua.push('Huyết áp tâm thu >160: kiểm soát huyết áp là việc hạ chảy máu nội sọ hiệu quả nhất còn làm được ngay; mục tiêu 120–129 mmHg nếu dung nạp (ESC 2024).');
  if (s.dd) sua.push('Rà kháng kết tập tiểu cầu/NSAID đi kèm: bỏ NSAID, và kháng tiểu cầu chỉ giữ khi còn chỉ định stent/mạch vành ghi được thành chữ.');
  if (s.da) sua.push('Rượu ≥8 đơn vị/tuần: giảm/ngừng có hỗ trợ thật, đồng thời rượu cũng nuôi rung nhĩ.');
  if (s.l) sua.push('INR dao động, TTR <60%: nếu không có van cơ học/hẹp hai lá do thấp, đây là lập luận chuyển DOAC chứ không phải bỏ chống đông.');
  if (s.b) sua.push('Tiền sử chảy máu nặng: tìm và xử lý nguồn (nội soi khi chỉ định, bảo vệ dạ dày bằng PPI khi nguy cơ tiêu hóa), đừng chỉ ghi nhận rồi để đó.');
  if (s.ar || s.al) sua.push('Thận/gan bất thường: chọn DOAC và liều theo CrCl/nhãn, hẹn xét nghiệm dày hơn; suy thận nặng cần hội chẩn thay vì tự bỏ thuốc.');
  if (!sua.length) sua.push('Không yếu tố thay đổi được nào đang bật trong ô nhập; vẫn rà thuốc tương tác, NSAID không kê đơn và rượu bằng hỏi trực tiếp.');
  var hi = sc >= 3;
  return {
    nghia: hi
      ? sc + ' điểm (≥3) là nguy cơ chảy máu cao. ESC 2024 dùng mốc này để sửa yếu tố thay đổi được và theo dõi sớm, dày hơn — thang chảy máu không được dùng một mình để từ chối chống đông khi CHA₂DS₂-VA đã chỉ định.'
      : sc + ' điểm (<3): nguy cơ chảy máu chưa cao theo thang. Đây không phải giấy an toàn; nó chỉ nói không có lý do từ thang để trì hoãn chống đông đã có chỉ định.',
    khong: 'Nó không thấy tiểu cầu thấp, tổn thương đang chảy máu, ung thư, té ngã, thuốc tương tác mới hay thủ thuật sắp tới, và vài mục của nó (tuổi, tiền sử đột quỵ) cũng chính là mục làm nguy cơ đột quỵ cao — hai thang cao cùng lúc là chuyện thường, không phải bế tắc.',
    ngay: sua.concat(hi
      ? ['Chốt kế hoạch theo dõi sát và dấu hiệu chảy máu cần đến viện ngay; cân nhắc PPI khi nguy cơ tiêu hóa, tránh tiêm bắp và NSAID.',
         'Chỉ hoãn chống đông khi có chống chỉ định thật đang hiện diện (chảy máu nặng đang hoạt động, tổn thương nguy cơ rất cao chưa xử lý) — và ghi ngày xét lại, không hoãn vô hạn.']
      : ['Đi tiếp quyết định chống đông theo CHA₂DS₂-VA; liều DOAC đúng nhãn, không giảm liều phòng xa.']),
    tiep: hi
      ? ['Công thức máu, thận, gan và huyết áp theo lịch dày hơn thường lệ; nội soi/hội chẩn tiêu hóa hay thận học theo yếu tố đang bật.',
         'Chấm lại sau khi đã sửa yếu tố thay đổi được — điểm phải đi xuống được, đó là mục đích của thang.']
      : ['Xét nghiệm nền trước chống đông và chấm lại khi thuốc, huyết áp hay chức năng thận đổi.'],
    moc: hi ? 'Tái khám sớm sau khởi trị rồi định kỳ dày hơn nhóm thấp; mọi lần đổi thuốc tương tác là một lần rà lại.' : 'Rà lại định kỳ cùng CHA₂DS₂-VA, ít nhất hằng năm.',
    loaiTru: ['Chảy máu nặng đang hoạt động, xuất huyết nội sọ gần đây chưa rõ nguyên nhân, tiểu cầu rất thấp: xử lý và hội chẩn trước, thang điểm không phân xử các ca này.'],
    nguon: 'Pisters 2010 · ESC rung nhĩ 2024'
  };
};

CHIEN_LUOC['nyha'] = function (s, r) {
  var c = s.c;
  var chung = {
    khong: 'NYHA không nói LVEF, nguyên nhân hay tiên lượng đầy đủ, và nó dao động theo thiếu máu, phổi, tuyến giáp, thể lực và cả cách hỏi. Cùng một NYHA III có thể là sung huyết sửa được hoặc suy tim tiến triển — thang không phân biệt được.',
    loaiTru: ['Khó thở do phổi, thiếu máu, béo phì hay mất thể lực dễ bị gán nhầm cho tim; đối chiếu peptide lợi niệu, siêu âm và bối cảnh trước khi leo thang thuốc suy tim.',
      'Trước khi tăng thuốc nền: huyết áp, nhịp, kali, creatinine/eGFR và tình trạng thể tích.'],
    nguon: 'NYHA · ESC suy tim 2026 (HFrEF LVEF <50%, không còn HFmrEF)'
  };
  var bang = {
    I: {
      nghia: 'Không hạn chế thể lực thường. Nếu đã có chẩn đoán suy tim, đây là trạng thái cần giữ bằng thuốc nền đủ liều, không phải lý do giảm thuốc; LVEF cải thiện cũng không tự nó cho phép ngừng.',
      ngay: ['Rà thuốc nền đã đủ chưa theo kiểu hình, nhớ rằng khuyến cáo SGLT2i + MRA mọi LVEF viết cho suy tim có triệu chứng: người NYHA I từng có triệu chứng thì giữ và tối ưu thuốc nền (HFrEF LVEF <50% thêm chẹn beta và ACEi/ARNI/ARB), còn bất thường cấu trúc chưa từng có triệu chứng là tiền suy tim với đường điều trị riêng, không tự chồng bốn thuốc. NYHA I thường là lúc dung nạp chỉnh liều tốt nhất.',
        'Kiểm soát huyết áp, rung nhĩ, sắt thiếu và bệnh đi kèm; khuyến khích vận động/phục hồi chức năng tim.'],
      tiep: ['Siêu âm tim và peptide lợi niệu theo lịch hoặc khi lâm sàng đổi; xét nghiệm sắt (ferritin, TSAT) nếu chưa có.'],
      moc: 'Chỉnh liều thuốc nền mỗi 1–2 tuần tới liều đích hoặc tối đa dung nạp (ESC 2026), kèm kali/creatinine.'
    },
    II: {
      nghia: 'Hạn chế nhẹ: gắng sức thường đã gây triệu chứng. Đây là dải đa số thử nghiệm thuốc nền tuyển vào, nên lợi ích của đủ bốn trụ (khi HFrEF) rõ nhất ở đây.',
      ngay: ['Đủ thuốc nền trước khi nghĩ thuốc thêm: SGLT2i + MRA mọi LVEF; HFrEF thêm chẹn beta, ACEi/ARNI/ARB, khởi trị song song không chờ trình tự cứng.',
        'Lợi tiểu chỉ theo sung huyết, liều thấp nhất giữ khô; cân nặng hằng ngày và kế hoạch tự chỉnh có hướng dẫn.',
        'Sửa yếu tố làm triệu chứng nặng giả: thiếu sắt, thiếu máu, cường giáp, rung nhĩ nhanh, huyết áp chưa kiểm soát.'],
      tiep: ['Siêu âm tim xác định kiểu hình nếu chưa rõ, điện tâm đồ tìm QRS rộng/LBBB và rung nhĩ, sắt và chức năng thận/kali.',
        'Sau khi thuốc nền tối ưu đủ lâu mà LVEF vẫn ≤35%: bàn thiết bị (ICD/CRT theo QRS và nhịp) với tim mạch.'],
      moc: 'Tăng liều mỗi 1–2 tuần nếu huyết áp, nhịp, kali, thận cho phép; đánh giá lại NYHA và LVEF sau giai đoạn tối ưu, thường khoảng 3 tháng, trước quyết định thiết bị.'
    },
    III: {
      nghia: 'Hạn chế rõ: hoạt động nhẹ dưới mức thường đã gây triệu chứng. Trước khi kết luận suy tim nặng lên, phải loại trừ đợt mất bù có yếu tố thúc đẩy sửa được.',
      ngay: ['Khám sung huyết và tưới máu ngay buổi này: cân nặng so nền, tĩnh mạch cổ, phù, phổi, huyết áp, nhịp. Sung huyết thì lợi tiểu và hẹn kiểm lại gần, không hẹn theo lịch mạn thường lệ.',
        'Tìm yếu tố thúc đẩy: bỏ thuốc, muối/dịch, NSAID, nhiễm khuẩn, thiếu máu, rung nhĩ nhanh, thiếu máu cơ tim, huyết áp vọt, cường giáp.',
        'Thuốc nền vẫn giữ và tối ưu khi đã khô và ổn định; cân nhắc thuốc thêm theo kiểu hình (ví dụ vericiguat, digoxin, ivabradine ở ca chọn lọc) qua tim mạch, không tự chồng thuốc.'],
      tiep: ['Peptide lợi niệu, troponin/điện tâm đồ khi nghi thiếu máu, sắt, TSH, siêu âm tim khi chưa rõ thay đổi cấu trúc, van hay áp lực phổi.',
        'Hội chẩn suy tim: thiết bị, van hai lá cơ năng, và sàng lọc sớm suy tim tiến triển nếu nhập viện lặp lại.'],
      moc: 'Kiểm lại trong vài ngày tới 1–2 tuần sau chỉnh lợi tiểu/thuốc nền, kèm kali và creatinine; nhập viện gần đây thì tái khám sớm sau xuất viện.'
    },
    IV: {
      nghia: 'Triệu chứng cả khi nghỉ. Đây là suy tim mất bù hoặc tiến triển cho tới khi chứng minh ngược lại; việc tính thang dừng ở đây, đánh giá cấp cứu bắt đầu.',
      ngay: ['ABC và phân loại tưới máu/sung huyết ngay: khó thở khi nghỉ, SpO₂, huyết áp, tri giác, da lạnh, nước tiểu. Không ổn định thì cấp cứu/hồi sức, oxy và lợi tiểu tĩnh mạch theo sung huyết, không chờ đủ xét nghiệm.',
        'Loại trừ yếu tố thúc đẩy nguy hiểm: hội chứng vành cấp, loạn nhịp nhanh/chậm, thuyên tắc phổi, nhiễm khuẩn, chèn ép tim, van cấp.',
        'Không khởi trị hay tăng chẹn beta giữa mất bù nặng; thuốc nền xét lại khi đã khô và tưới máu ổn.'],
      tiep: ['Điện tâm đồ, troponin, peptide lợi niệu, khí máu khi cần, siêu âm tim tại giường, X-quang phổi; hội chẩn tim mạch/hồi sức sớm.',
        'Khi đã qua đợt cấp mà vẫn NYHA IV thật: bàn suy tim tiến triển, ghép/hỗ trợ cơ học hay chăm sóc giảm nhẹ theo mong muốn người bệnh — qua đội chuyên khoa.'],
      moc: 'Đánh giá lại liên tục trong đợt cấp; sau ổn định, tối ưu thuốc nền trước xuất viện và tái khám sớm trong 1–2 tuần.'
    }
  };
  if (!bang[c]) return null;
  return Object.assign(bang[c], chung);
};

CHIEN_LUOC['framingham'] = function (s, r) {
  var ok = r.lv === 'high';
  var cap = !!(s.m5 || s.m1 || s.m3);
  return {
    nghia: ok
      ? r.val + ' — đạt tiêu chuẩn Framingham, tức hội chứng sung huyết nhiều khả năng có thật. Đó vẫn là mô tả hội chứng của năm 1971, chưa phải chẩn đoán suy tim, chưa có kiểu hình và chưa có nguyên nhân.'
      : r.val + ' — chưa đạt tiêu chuẩn (cần ≥2 chính hoặc 1 chính + ≥2 phụ không giải thích tốt hơn bởi bệnh khác). Suy tim chưa bị loại trừ, nhất là sau lợi tiểu, béo phì, hay HFpEF còn sớm.',
    khong: 'Tiêu chuẩn không thấy LVEF, áp lực đổ đầy, peptide lợi niệu hay nguyên nhân, và từng mục đều có bệnh khác bắt chước được: ran ẩm do viêm phổi, phù do thận/thuốc, bóng tim to do kỹ thuật chụp. Nó cũng không phân biệt mất bù cấp với sung huyết mạn ổn định.',
    ngay: ok
      ? [(cap ? 'Có dấu hiệu phổi cấp trong ô nhập: đánh giá ABC, SpO₂, huyết áp và tưới máu trước mọi thăm dò; phù phổi/khó thở khi nghỉ là ca cấp cứu, không phải ca hẹn siêu âm.' : 'Xác định mức sung huyết và tưới máu tại giường, cân nặng nền, huyết áp và nhịp; lợi tiểu theo sung huyết thật, không theo số tiêu chuẩn.'),
         'Tìm yếu tố thúc đẩy và nguyên nhân song song: thiếu máu cơ tim, tăng huyết áp, loạn nhịp, van tim, cường giáp, thiếu máu, bỏ thuốc/NSAID.',
         'Đừng chốt thuốc nền dài hạn chỉ từ Framingham; kiểu hình theo siêu âm mới quyết định (ESC 2026: LVEF <50% là HFrEF, ≥50% cần bằng chứng khách quan cho HFpEF).']
      : ['Nếu khó thở vẫn chưa giải thích được, đi tiếp bằng peptide lợi niệu và siêu âm thay vì dừng ở tiêu chuẩn âm tính.',
         'Khám lại các mục dễ bỏ sót sau lợi tiểu: tĩnh mạch cổ, phản hồi gan–cổ, T3, cân nặng thay đổi; đồng thời tìm nguyên nhân phổi, thiếu máu, tuyến giáp.',
         'HFpEF còn trong danh sách thì H₂FPEF giúp chọn ai cần siêu âm gắng sức, thay vì đoán.'],
    tiep: ok
      ? ['Peptide lợi niệu, điện tâm đồ, troponin khi nghi thiếu máu, công thức máu, thận/kali, sắt, TSH; siêu âm tim là thăm dò quyết định kiểu hình và van.',
         'X-quang phổi khi chưa có hoặc nghi bệnh phổi kèm; hội chẩn tim mạch khi mất bù, sốc, van nặng hay nguyên nhân chưa rõ.']
      : ['Peptide lợi niệu (âm tính giúp loại trừ tốt hơn Framingham nhiều), điện tâm đồ, X-quang và siêu âm tim khi peptide tăng hoặc nghi ngờ còn cao.'],
    moc: ok && cap ? 'Đợt cấp: đánh giá và xử trí ngay, siêu âm trong đợt nằm viện.' : 'Không có mốc giờ của khuyến cáo cho thang này; tốc độ do sung huyết và độ ổn định quyết định.',
    loaiTru: ['Tiêu chuẩn phụ chỉ tính khi không giải thích tốt hơn bởi bệnh khác — phù do chẹn kênh canxi, gan to do viêm gan, nhịp nhanh do sốt đều phải gạt ra trước khi đếm.',
      'Giảm >4,5 kg trong 5 ngày là mục hồi cứu sau điều trị, không dùng để quyết định ban đầu.'],
    nguon: 'McKee 1971 · ESC suy tim 2026'
  };
};

CHIEN_LUOC['ehra'] = function (s, r) {
  var c = s.c;
  var chung = {
    khong: 'EHRA đo triệu chứng, không đo nguy cơ đột quỵ, gánh rung nhĩ hay tổn thương thất trái. Không triệu chứng không có nghĩa rung nhĩ vô hại, và triệu chứng nặng cũng có thể do suy tim, thiếu máu hay tuyến giáp chứ không phải nhịp.',
    loaiTru: ['Trước khi quy triệu chứng cho rung nhĩ: nhịp thất thật lúc có triệu chứng, huyết áp, thiếu máu, TSH, suy tim và bệnh phổi.',
      'Thuốc chống loạn nhịp nhóm IC chống chỉ định khi bệnh tim cấu trúc/thiếu máu cơ tim/HFrEF; chuyển nhịp cần rà chống đông và huyết khối theo thời gian rung nhĩ.'],
    nguon: 'Wynn 2014 (mEHRA) · ESC rung nhĩ 2024'
  };
  var bang = {
    '1': {
      nghia: 'Không triệu chứng. Kiểm soát nhịp vì triệu chứng không có đất ở đây; việc chính là chống đông theo CHA₂DS₂-VA, kiểm soát tần số và bệnh nền.',
      ngay: ['Chống đông quyết định bằng CHA₂DS₂-VA, tuyệt đối không bằng EHRA 1.',
        'Kiểm soát tần số thư thả: nhịp nghỉ <110 lần/phút là mục tiêu ban đầu nếu thất trái ổn; tránh hạ nhịp quá tay gây mệt và ngất.',
        'AF-CARE: huyết áp, cân nặng, rượu, ngưng thở khi ngủ, đái tháo đường, vận động.'],
      tiep: ['Siêu âm tim tìm bệnh cấu trúc và LVEF, TSH; Holter khi nghi tần số cao thầm lặng hay khoảng ngừng dài.'],
      moc: 'Đánh giá lại triệu chứng, tần số và điểm đột quỵ định kỳ; rung nhĩ không triệu chứng vẫn tiến triển được.'
    },
    '2a': {
      nghia: 'Triệu chứng nhẹ, không khó chịu, sinh hoạt nguyên vẹn. Thường chưa cần leo thang kiểm soát nhịp; tối ưu tần số và bệnh nền trước.',
      ngay: ['Kiểm soát tần số <110 lúc nghỉ, kiểm tra cả lúc gắng sức nếu triệu chứng khi vận động.',
        'Chống đông theo CHA₂DS₂-VA và sửa yếu tố nền; hẹn người bệnh báo khi triệu chứng đổi chất.'],
      tiep: ['Siêu âm tim, TSH nếu chưa có; ghi nhịp tương quan triệu chứng khi chưa chắc cơn hồi hộp là rung nhĩ.'],
      moc: 'Xét lại sau khi bệnh nền và tần số đã tối ưu vài tuần tới vài tháng, trước khi bàn thuốc chống loạn nhịp.'
    },
    '2b': {
      nghia: 'Sinh hoạt còn nguyên nhưng triệu chứng gây khó chịu thật — đây là mốc ESC coi kiểm soát nhịp là lựa chọn đáng bàn, không phải chuyện xa xỉ.',
      ngay: ['Tối ưu tần số trước, kể cả mục tiêu chặt hơn <110 nếu triệu chứng còn; chẹn beta hoặc diltiazem/verapamil khi LVEF >40%, LVEF ≤40% thì chẹn beta/digoxin.',
        'Bàn kiểm soát nhịp cùng người bệnh: thuốc chống loạn nhịp hay triệt đốt. Rung nhĩ cơn có triệu chứng, triệt đốt qua catheter nay là lựa chọn đầu tay I/A trong quyết định chung, không bắt buộc thất bại thuốc trước.',
        'Chống đông theo CHA₂DS₂-VA bất kể chọn đường nhịp nào.'],
      tiep: ['Siêu âm tim (nhĩ trái, LVEF, van), điện tâm đồ, TSH, thận/kali trước thuốc chống loạn nhịp; hội chẩn rối loạn nhịp khi nghiêng về triệt đốt.'],
      moc: 'Kiểm soát nhịp sớm hiệu quả hơn chờ nhĩ tái cấu trúc nhiều năm; sau triệt đốt chống đông tối thiểu 2 tháng rồi theo điểm.'
    },
    '3': {
      nghia: 'Triệu chứng nặng, ảnh hưởng rõ sinh hoạt. Kiểm soát tần số đơn thuần thường không đủ; cần kế hoạch kiểm soát nhịp chủ động hoặc lý do ghi được vì sao không.',
      ngay: ['Xác minh triệu chứng đi cùng rung nhĩ/tần số nhanh, đồng thời loại trừ suy tim mất bù, thiếu máu, cường giáp làm nặng giả.',
        'Hội chẩn rối loạn nhịp: triệt đốt đầu tay cho cơn có triệu chứng (I/A), dai dẳng thì sau khi thuốc chống loạn nhịp không đủ (I/B) hoặc chọn lọc sớm hơn; suy tim do nhịp nhanh là lập luận mạnh cho triệt đốt.',
        'Trong lúc chờ: kiểm soát tần số chặt hơn khi còn triệu chứng, chống đông theo điểm, tối ưu suy tim và huyết áp.'],
      tiep: ['Siêu âm tim, Holter/ghi nhịp dài, TSH, sắt/công thức máu; đánh giá ngưng thở khi ngủ và rượu vì chúng quyết định tái phát sau triệt đốt.'],
      moc: 'Đừng để hàng chờ thủ thuật thành điều trị: hẹn mốc xét lại triệu chứng và tần số trong vài tuần, chống đông đủ trước thủ thuật theo quy trình trung tâm.'
    },
    '4': {
      nghia: 'Phải ngừng hoạt động thường ngày vì triệu chứng. Trước khi bàn thủ thuật, loại trừ mất ổn định: EHRA 4 kèm khó thở khi nghỉ, đau ngực, ngất hay tụt huyết áp là ca cấp cứu.',
      ngay: ['ABC, điện tâm đồ, huyết áp, SpO₂ ngay. Tiêu chí chuyển nhịp điện đồng bộ cấp cứu của ESC là mất ổn định huyết động do rung nhĩ nhanh (tụt áp, sốc, suy tim cấp, thiếu máu cơ tim đang diễn) — khi tiêu chí đó có mặt, khuyến cáo không bắt chờ chống đông đủ tuần; quyết định và quy trình thuộc ê-kíp tại giường, app không tự ra chỉ định sốc điện.',
        'Ổn định rồi thì kiểm soát tần số, xử lý sung huyết/yếu tố thúc đẩy (nhiễm khuẩn, cường giáp, thuyên tắc phổi, rượu), chống đông theo CHA₂DS₂-VA và thời điểm chuyển nhịp.',
        'Kế hoạch nhịp dứt khoát với rối loạn nhịp: triệt đốt, thuốc, hay khi mọi đường khác cạn mới bàn đốt nút nhĩ thất kèm máy tạo nhịp.'],
      tiep: ['Siêu âm tim cấp theo bối cảnh, troponin/peptide lợi niệu khi chỉ định, TSH, điện giải; hội chẩn tim mạch/rối loạn nhịp trong đợt này.'],
      moc: 'Rung nhĩ trên 24 giờ hay không rõ thời gian: chuyển nhịp chương trình cần chống đông đủ trước (thường ≥3 tuần) hoặc siêu âm qua thực quản loại trừ huyết khối, rồi chống đông tối thiểu 4 tuần sau kể cả khi điểm dài hạn thấp — trừ ca mất ổn định huyết động.'
    }
  };
  if (!bang[c]) return null;
  return Object.assign(bang[c], chung);
};

CHIEN_LUOC['padua'] = function (s, r) {
  var sc = +r.val;
  if (!isFinite(sc)) return null;
  var hi = sc >= 4;
  return {
    nghia: hi
      ? sc + ' điểm (≥4): nguy cơ VTE cao ở người bệnh nội khoa nhập viện trong nghiên cứu gốc. Con số này mở cuộc bàn dự phòng, nó không tự chọn thuốc — nửa còn lại của quyết định là IMPROVE chảy máu.'
      : sc + ' điểm (<4): nguy cơ VTE thấp hơn trong nghiên cứu gốc. Dự phòng bằng thuốc thường gây hại nhiều hơn lợi ở dải này, chừng nào bệnh cảnh và vận động còn như lúc chấm.',
    khong: 'Padua không thấy nguy cơ chảy máu, tiểu cầu, chức năng thận, thủ thuật sắp tới hay mức vận động thật ngày mai, và nó được dựng cho nội khoa nhập viện — không mang sang ngoại khoa, thai kỳ hay ngoại trú. Điểm cũng cũ đi rất nhanh khi người bệnh nằm lâu hơn dự kiến.',
    ngay: hi
      ? ['Chấm IMPROVE chảy máu ngay cạnh nó trước khi quyết định: Padua ≥4 với IMPROVE <7 thường nghiêng về dự phòng thuốc; cả hai cùng cao thì cơ học và xét lại hằng ngày.',
         'Kiểm tra chống chỉ định thuốc tại giường: chảy máu đang hoạt động, tiểu cầu, thận, chọc dò/gây tê tủy sống hay phẫu thuật sắp tới, thuốc chống đông điều trị đã có sẵn chưa.',
         'Khi thuốc phù hợp, ASH 2018 ưu tiên heparin trọng lượng phân tử thấp hơn heparin thường và hơn DOAC cho dự phòng nội trú; liều theo nhãn, thận và cân nặng của cơ sở. Vận động sớm vẫn đi kèm, không thay thuốc ở nguy cơ cao.',
         'Không kéo dài dự phòng sau xuất viện một cách thường quy; ca chọn lọc rất cao thì quyết định riêng, ghi lý do.']
      : ['Vận động sớm và đủ dịch là kế hoạch; không thuốc, không cơ học thường quy chỉ vì nằm viện.',
         'Ghi mốc chấm lại: nằm lâu hơn dự kiến, nhiễm khuẩn mới, vào ICU, bất động tăng hay ung thư mới phát hiện đều làm điểm nhảy.'],
    tiep: hi
      ? ['Công thức máu/tiểu cầu và creatinine trước thuốc; hội chẩn huyết học khi ung thư kèm chảy máu, giảm tiểu cầu hay tiền sử HIT.']
      : ['Không cần D-dimer hay siêu âm sàng lọc VTE không triệu chứng; có triệu chứng thì ra khỏi thang dự phòng, sang chẩn đoán Wells.'],
    moc: hi ? 'Quyết định trong ngày nhập viện, xét lại hằng ngày khi vận động, chảy máu hay thủ thuật đổi; dừng khi vận động đủ hoặc xuất viện, trừ chỉ định riêng.' : 'Chấm lại mỗi khi bệnh cảnh đổi, ít nhất khi thời gian nằm kéo dài ngoài dự kiến.',
    loaiTru: ['Đã đang chống đông điều trị thì không chồng dự phòng. Chảy máu nặng đang hoạt động, tiểu cầu <50 G/L, thủ thuật trục thần kinh sắp tới: thuốc phải chờ, cơ học và hội chẩn quyết định.',
      'Cơ học cũng có chống chỉ định riêng: thiếu máu chi nặng, DVT cấp ở chi đó, vết thương/nhiễm khuẩn da nặng.'],
    nguon: 'Barbar 2010 · ASH dự phòng VTE nội khoa 2018'
  };
};

CHIEN_LUOC['improve'] = function (s, r) {
  var sc = parseFloat(r.val);
  if (!isFinite(sc)) return null;
  var hi = sc >= 7;
  var yeu = [];
  if (s.ulc) yeu.push('Loét dạ dày tá tràng tiến triển (+4,5) là mục nặng nhất: PPI, nội soi/hội chẩn tiêu hóa theo bối cảnh, và thuốc dự phòng chỉ sau khi tổn thương đã được đánh giá.');
  if (s.bld) yeu.push('Chảy máu trong 3 tháng trước: rõ nguồn và đã xử lý chưa mới là câu hỏi quyết định, không phải điểm số.');
  if (s.plt) yeu.push('Tiểu cầu <50 G/L: thường tự nó đã hoãn dự phòng thuốc; tìm nguyên nhân, hội chẩn huyết học, cơ học trong lúc chờ.');
  if (s.liv) yeu.push('Suy gan INR >1,5: INR ở xơ gan không phản ánh trung thực cầm máu; quyết định cần bối cảnh gan và thường là hội chẩn.');
  if (s.g30) yeu.push('eGFR <30: nếu vẫn dùng thuốc, chọn loại và liều theo thận, heparin thường đôi khi dễ kiểm soát hơn — theo phác đồ cơ sở.');
  if (s.icu) yeu.push('Đang ICU/CCU: nguy cơ VTE cũng cao ở chính người này, nên đây là ca xét lại hằng ngày chứ không phải quyết định một lần.');
  return {
    nghia: hi
      ? sc + ' điểm (≥7): nguy cơ chảy máu cao khi dự phòng ở nội khoa. Đọc cùng Padua: IMPROVE cao không xóa nguy cơ huyết khối, nó đổi cách dự phòng sang cơ học và chờ cửa sổ an toàn hơn.'
      : sc + ' điểm (<7): thang chưa gọi là nguy cơ chảy máu cao. Dưới 7 không có nghĩa an toàn — một tổn thương đang chảy máu vẫn thắng mọi điểm số.',
    khong: 'Thang không thấy huyết áp vọt, thuốc chống kết tập tiểu cầu/NSAID đi kèm, rối loạn đông máu mắc phải, thủ thuật ngày mai hay té ngã. Nó cũng không nói gì về nguy cơ VTE; quyết định dự phòng cần Padua đặt cạnh, một thang đơn độc luôn thiếu một nửa.',
    ngay: ((!hi && (s.plt || s.ulc || s.bld))
      ? ['Tổng điểm dưới 7 nhưng một mục nặng đang bật (tiểu cầu <50, loét tiến triển hoặc chảy máu gần đây): mục đó thắng tổng điểm. Chưa cho dự phòng thuốc cho tới khi tổn thương/tiểu cầu được đánh giá; Padua ≥4 thì cơ học và xét lại hằng ngày trong lúc chờ.']
      : hi
      ? ['Đặt cạnh Padua: Padua ≥4 và IMPROVE ≥7 thì dự phòng cơ học (ép hơi ngắt quãng ưu tiên hơn vớ đơn thuần) và xét lại mỗi ngày để thêm thuốc khi chảy máu lắng; Padua <4 thì thường không dự phòng gì ngoài vận động.',
         'Sửa cái sửa được: bỏ NSAID, rà kháng tiểu cầu, bảo vệ dạ dày khi chỉ định, kiểm soát huyết áp.']
      : ['Nếu Padua ≥4 và không mục nặng nào ở trên đang bật, thang này không cản dự phòng thuốc; vẫn kiểm tra chảy máu đang hoạt động, tiểu cầu, thận và thủ thuật sắp tới bằng mắt trước khi kê.',
         'Nếu Padua <4, không dùng IMPROVE thấp làm lý do cho thuốc "cho chắc".']).concat(yeu),
    tiep: hi
      ? ['Công thức máu/tiểu cầu, đông máu, thận, gan theo yếu tố đang bật; hội chẩn tiêu hóa, huyết học hay hồi sức khi nguồn chảy máu chưa rõ.']
      : ['Xét nghiệm nền trước thuốc dự phòng là đủ; chấm lại khi tiểu cầu, thận hay tình trạng ICU đổi.'],
    moc: hi ? 'Xét lại hằng ngày: cơ học là cầu nối, mục tiêu là thêm thuốc ngay khi nguy cơ chảy máu xuống đủ, không phải cơ học trọn đợt nằm.' : 'Chấm lại khi bệnh cảnh đổi; điểm hôm nhập viện không bảo lãnh cả đợt nằm.',
    loaiTru: ['Chảy máu nặng đang hoạt động, xuất huyết nội sọ gần đây, chọc dò/gây tê tủy sống trong cửa sổ cấm của thuốc: hoãn thuốc bất kể điểm.',
      'Ép hơi chống chỉ định khi thiếu máu chi nặng, DVT cấp ở chi đó hay da tổn thương nặng.'],
    nguon: 'Decousus 2011 (IMPROVE) · ASH dự phòng VTE nội khoa 2018'
  };
};

CHIEN_LUOC['h2fpef'] = function (s, r) {
  var sc = +r.val;
  if (!isFinite(sc)) return null;
  var chung = {
    khong: 'Thang dựng trên đoàn hệ chuyển tuyến khó thở chưa rõ nguyên nhân, LVEF ≥50%, nên xác suất của nó không mang nguyên sang phòng khám thường được. Nó không thấy peptide lợi niệu, thiếu máu cơ tim, bệnh van, amyloid, bệnh màng ngoài tim hay bệnh phổi — và rung nhĩ một mình đã cho 3 điểm.',
    loaiTru: ['LVEF <50% thì ra khỏi thang này hẳn: ESC 2026 gọi đó là HFrEF. HFpEF cũng cần LVEF chưa từng <50% trước đây và bằng chứng khách quan cấu trúc/chức năng.',
      'Bệnh van nặng, cơ tim phì đại/hạn chế, chèn ép/co thắt màng ngoài tim, tăng áp phổi nguyên nhân khác: chẩn đoán riêng, không gộp vào HFpEF.'],
    nguon: 'Reddy 2018 · ESC suy tim 2026'
  };
  var d;
  if (sc >= 6) d = {
    nghia: sc + '/9 là dải xác suất HFpEF cao. Ở người khó thở gắng sức chưa rõ nguyên nhân, dải này thường đủ để làm việc như HFpEF mà không cần thông tim chỉ để đặt tên — phần còn thiếu là nguyên nhân và bệnh đi kèm.',
    ngay: [
      'Xác nhận tiêu chuẩn ESC 2026 trên siêu âm và peptide lợi niệu, rồi điều trị sung huyết bằng lợi tiểu khi có, huyết áp và rung nhĩ cho chặt.',
      'Thuốc nền HFpEF có triệu chứng nay là SGLT2i + MRA (I/A mọi LVEF, ESC 2026), khởi trị theo thận, kali và huyết áp; béo phì thì cân nặng là điều trị thật, bàn thuốc giảm cân theo chỉ định.',
      'Săn nguyên nhân đặc hiệu trước khi yên tâm với nhãn HFpEF: amyloid (nhất là dày thất + điện thế thấp), cơ tim phì đại, van, thiếu máu cơ tim, bệnh thận.'
    ],
    tiep: ['Peptide lợi niệu, siêu âm đầy đủ, điện tâm đồ, sắt, thận/kali, HbA1c, TSH; cộng hưởng tim hay xét nghiệm amyloid khi có cờ đỏ.',
      'Thông tim chỉ khi kết quả đổi quyết định lớn (tăng áp phổi chưa rõ, nghi co thắt, trước can thiệp van), không phải nghi lễ xác nhận.'],
    moc: 'Tái khám 1–2 tuần sau khởi trị/chỉnh thuốc nền kèm kali và creatinine, rồi theo sung huyết và thể lực.'
  };
  else if (sc >= 2) d = {
    nghia: sc + '/9 là vùng xám thật: thang không xác nhận cũng không loại trừ HFpEF. Đây chính là dải mà thăm dò thêm đổi được quyết định, và cũng là dải dễ bị gán nhãn HFpEF oan nhất.',
    ngay: [
      'Đừng chốt chẩn đoán và đừng khởi trị trọn gói suy tim chỉ từ điểm này; điều trị cái chắc chắn có: huyết áp, rung nhĩ, cân nặng, thiếu máu, bệnh phổi.',
      'Peptide lợi niệu và siêu âm chi tiết trước: peptide tăng rõ kèm bất thường cấu trúc/chức năng có thể đủ theo ESC 2026 mà không cần xâm lấn; béo phì và rung nhĩ đều làm peptide khó đọc, ghi nhớ điều đó.',
      'Còn lưng chừng và câu trả lời đổi điều trị thì siêu âm gắng sức tâm trương (E/e′, vận tốc hở ba lá khi gắng sức) là bước kế; vẫn không rõ mới tới huyết động xâm lấn gắng sức, chuẩn tham chiếu của chính thang này.'
    ],
    tiep: ['Hội chẩn tim mạch/suy tim để chọn giữa siêu âm gắng sức và thông tim gắng sức theo khả năng cơ sở và nguy cơ thủ thuật.',
      'Song song loại trừ bắt chước: hô hấp ký, công thức máu/sắt, TSH, thiếu máu cơ tim theo bối cảnh, ngưng thở khi ngủ.'],
    moc: 'Không có mốc giờ; mốc thật là đừng để vùng xám trôi thành nhãn vĩnh viễn trong hồ sơ mà chưa có thăm dò phân xử.'
  };
  else d = {
    nghia: sc + '/9 là dải xác suất thấp: HFpEF ít khả năng giải thích khó thở này. Giá trị của nó là chuyển hướng tìm nguyên nhân sớm, không phải đóng hồ sơ tim mạch.',
    ngay: [
      'Tìm nguyên nhân khác trước: phổi (hen, COPD, mô kẽ), thiếu máu, tuyến giáp, mất thể lực/béo phì, thuyên tắc phổi mạn, thiếu máu cơ tim.',
      'Peptide lợi niệu âm tính củng cố việc rẽ hướng; peptide tăng rõ thì điểm thấp phải nhường — xem lại siêu âm và cân nhắc thăm dò gắng sức dù thang hiền.'
    ],
    tiep: ['Hô hấp ký, công thức máu/sắt, TSH, X-quang; siêu âm gắng sức hay huyết động xâm lấn chỉ khi nghi ngờ lâm sàng vẫn cao bất chấp điểm.'],
    moc: 'Đánh giá lại nếu khó thở tiến triển hoặc xuất hiện rung nhĩ, sung huyết hay peptide tăng — điểm thấp hôm nay không phải miễn trừ trọn đời.'
  };
  return Object.assign(d, chung);
};
