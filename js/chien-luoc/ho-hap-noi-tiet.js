/* ============================================================================
   MedScore VN — Diễn giải & chiến lược sau điểm: Hô hấp và Nội tiết
   12 thang của bản 42 thang: mmrc, arf, curb65, pf, score2dm, bmi, glucose,
   corr_na, osm_ag, bwps, findrisc, lt4.
   Lược đồ: docs/luoc-do-chien-luoc.md. Mốc đối chiếu docs/moc-khuyen-cao.md,
   kiểm lại bằng web tháng 12/2026 (GOLD 2026, NICE NG250 2025, ATS viêm phổi
   2025 trên nền ATS/IDSA 2019, định nghĩa ARDS toàn cầu 2024 + ESICM 2023,
   ADA 2026, đồng thuận ADA/EASD 2024, ESC đái tháo đường 2023, ATA cường giáp
   2016 hiệu đính 2025, ATA thai kỳ 2026, ETA suy giáp 2025).
   App trình bày tiêu chí và mốc thời gian để bác sĩ quyết; nó không tự chỉ
   định đặt nội khí quản, ECMO hay nơi điều trị. Liều chỉ ghi khi khuyến cáo
   ghi rõ, và phác đồ cơ sở luôn thắng ở chỗ các viện làm khác nhau.
   ============================================================================ */

var CHIEN_LUOC = (typeof CHIEN_LUOC !== 'undefined') ? CHIEN_LUOC : {};

(function () {
  'use strict';

  function so(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = +v;
    return Number.isFinite(n) ? n : null;
  }
  /* Số kiểu Việt Nam cho câu văn: 13,9 chứ không 13.9 */
  function vn(n, d) {
    if (n === null || !Number.isFinite(n)) return '';
    var t = n.toFixed(d === undefined ? 1 : d);
    if (t.indexOf('.') >= 0) t = t.replace(/0+$/, '').replace(/\.$/, '');
    return t.replace('.', ',');
  }
  function ket(o) {
    return {
      nghia: o.nghia || '', khong: o.khong || '',
      ngay: o.ngay || [], tiep: o.tiep || [],
      moc: o.moc || '', loaiTru: o.loaiTru || [], nguon: o.nguon || ''
    };
  }

  /* ============================ HÔ HẤP ============================ */

  /* ---- mMRC: trục triệu chứng, không phải nhóm điều trị ---- */
  CHIEN_LUOC['mmrc'] = function (s, r) {
    var g = so(s && s.g);
    if (g === null || g < 0 || g > 4) return null;
    var nguon = 'Bestall 1999; GOLD 2026';
    var khong = 'Một câu khó thở không chẩn đoán được COPD, không tự nó cho nhóm ABE (app này cũng không có thang xếp nhóm GOLD; nhóm chỉ ra được khi ghép thêm tiền sử đợt cấp) và không nói gì về oxy hóa: người mMRC 1 vẫn có thể giảm oxy máu nặng, còn mMRC 3 có thể do suy tim, thiếu máu hay thể lực kém hơn là do phổi.';
    var nen = [
      'Hỏi tiền sử đợt cấp 12 tháng qua trước khi bàn thuốc: GOLD 2026 đặt người bệnh vào nhóm E chỉ với một đợt cấp vừa hoặc nặng, bất kể mMRC bao nhiêu',
      'Kiểm tra kỹ thuật hít, tuân thủ, hút thuốc và tiêm chủng (cúm, phế cầu, COVID-19, RSV theo tuổi và sẵn có) trước khi thêm thuốc'
    ];
    var loai = [
      'Khó thở cấp, đau ngực, tím, lơ mơ hay SpO₂ tụt: đây không còn là lúc chấm mMRC, xử trí ABC và làm khí máu',
      'mMRC chấm ở trạng thái ổn định; chấm giữa đợt cấp sẽ thổi phồng mức triệu chứng nền'
    ];
    if (g === 0) return ket({
      nghia: 'mMRC 0 nghĩa là khó thở chỉ xuất hiện khi gắng sức nặng. Trên trục triệu chứng của GOLD, người này nằm ở phía ít triệu chứng, nên quyết định điều trị gần như hoàn toàn do đợt cấp dẫn dắt.',
      khong: khong,
      ngay: nen.concat([
        'Nếu không đợt cấp nào trong năm qua (nhóm A), GOLD 2026 gợi ý khởi trị bằng một thuốc giãn phế quản; chưa có lý do cho giãn phế quản kép hay ICS chỉ vì chẩn đoán COPD',
        'Đừng yên tâm quá sớm: người ít vận động thường tự thu hẹp đời sống để khỏi khó thở, nên hỏi cụ thể họ đã bỏ những việc gì'
      ]),
      tiep: [
        'Hô hấp ký sau giãn phế quản để xác nhận tắc nghẽn (FEV₁/FVC <0,7 theo GOLD) nếu chưa có; triệu chứng nhẹ không thay được hô hấp ký',
        'Đo SpO₂ lúc nghỉ, và một bộ câu hỏi triệu chứng toàn diện hơn (ngoài app này) nếu lâm sàng không khớp với mMRC 0'
      ],
      moc: 'Đánh giá lại triệu chứng và đợt cấp mỗi lần tái khám; ABE là phân nhóm khởi trị, không chấm lại để đổi thuốc theo nhóm mới.',
      loaiTru: loai, nguon: nguon
    });
    if (g === 1) return ket({
      nghia: 'mMRC 1 — khó thở khi đi nhanh hoặc lên dốc nhẹ — vẫn ở phía ít triệu chứng (mốc của GOLD là ≥2), nhưng đã sát biên. Một bộ câu hỏi toàn diện hơn hay lật những ca này sang phía nhiều triệu chứng.',
      khong: khong,
      ngay: nen.concat([
        'Không có đợt cấp thì đây là nhóm A và một thuốc giãn phế quản là điểm khởi đầu của GOLD 2026; có một đợt cấp vừa là thành E, khi đó khởi trị là LABA + LAMA',
        'Khuyến khích vận động đều đặn ngay từ mức này, vì mất thể lực tự nó làm mMRC leo thang'
      ]),
      tiep: [
        'Bộ câu hỏi triệu chứng toàn diện hơn (ngoài app này) để đối chiếu khi mMRC 1 mà người bệnh kể ho đờm, mất ngủ hay mất tự tin ra khỏi nhà nhiều hơn con số gợi ý',
        'Hô hấp ký sau giãn phế quản và SpO₂ lúc nghỉ nếu chưa có trong hồ sơ'
      ],
      moc: 'Nếu triệu chứng dai dẳng sau một thời gian dùng đúng thuốc hít, GOLD đi theo đường khó thở của lưu đồ theo dõi chứ không chờ tới đợt cấp.',
      loaiTru: loai, nguon: nguon
    });
    if (g === 2) return ket({
      nghia: 'mMRC 2 vượt mốc nhiều triệu chứng: người này đi chậm hơn người cùng tuổi hoặc phải dừng lại thở khi đi đường bằng theo nhịp của mình. Khó thở đã bắt đầu thu hẹp đời sống hằng ngày.',
      khong: khong,
      ngay: nen.concat([
        'Không đợt cấp thì là nhóm B, và GOLD 2026 khởi trị nhóm B bằng giãn phế quản kép LABA + LAMA chứ không leo từng bậc một thuốc',
        'Gửi phục hồi chức năng hô hấp: ở mức khó thở này, chương trình tập luyện cải thiện khả năng gắng sức rõ hơn việc thêm một bình hít nữa',
        'ICS không phải thuốc cho khó thở. Nó chỉ vào cuộc khi có đợt cấp, với bạch cầu ái toan máu dẫn đường (≥300/µL ủng hộ mạnh, <100/µL gần như không lợi)'
      ]),
      tiep: [
        'SpO₂ lúc nghỉ và khi đi bộ; khí máu nếu SpO₂ ≤92% để xét oxy dài hạn theo đúng tiêu chí',
        'Tầm soát bệnh đi kèm làm khó thở nặng thêm: suy tim, thiếu máu, béo phì, lo âu và trào ngược',
        'Bạch cầu ái toan máu nếu đã có đợt cấp, vì nó quyết định ICS chứ mMRC thì không'
      ],
      moc: 'Phục hồi chức năng hô hấp hiệu quả nhất khi bắt đầu sớm sau đợt cấp (trong vòng khoảng 3 tuần từ lúc ra viện) và vẫn đáng làm ở giai đoạn ổn định.',
      loaiTru: loai.concat(['Tiền sử viêm phổi tái diễn hoặc nhiễm mycobacteria: cân nhắc rất kỹ trước bất kỳ ICS nào']),
      nguon: nguon
    });
    if (g === 3) return ket({
      nghia: 'mMRC 3 nghĩa là phải dừng thở sau khoảng 100 mét đường bằng hoặc vài phút đi bộ. Đây là hạn chế cơ năng nặng, và ở mức này giảm oxy máu, tăng CO₂ mạn và bệnh tim đi kèm đều phải được chủ động tìm chứ không chờ chúng tự lộ diện.',
      khong: khong,
      ngay: nen.concat([
        'Giãn phế quản kép LABA + LAMA là nền (nhóm B nếu chưa đợt cấp, E nếu đã có); khó thở còn dai dẳng thì xét đổi thiết bị, đổi phân tử, và tìm nguyên nhân ngoài COPD trước khi chồng thêm ICS',
        'Phục hồi chức năng hô hấp và kế hoạch hành động viết sẵn cho đợt cấp, gồm lúc nào bắt đầu corticoid/kháng sinh dự trữ và lúc nào đi viện',
        'Hỏi thẳng về sinh hoạt: tắm, mặc quần áo, cầu thang, giấc ngủ và tâm trạng, vì trầm cảm và cô lập đi cùng mức này rất thường xuyên'
      ]),
      tiep: [
        'Khí máu lúc nghỉ: oxy dài hạn khi PaO₂ ≤55 mmHg hoặc SaO₂ ≤88%, hoặc PaO₂ 56–59 mmHg kèm tâm phế mạn/đa hồng cầu — đo ở trạng thái ổn định, không đo giữa đợt cấp rồi kết luận luôn',
        'Siêu âm tim và BNP/NT-proBNP nếu phù, ran ẩm hay khó thở không tương xứng với hô hấp ký',
        'CT ngực và đo thể tích phổi/DLCO khi khó thở nặng mà thuốc đã tối ưu, để xét khí phế thũng và can thiệp giảm thể tích phổi ở trung tâm có kinh nghiệm'
      ],
      moc: 'Đo lại khí máu sau 60–90 ngày kể từ khi bắt đầu oxy dài hạn để xác nhận chỉ định còn đứng vững.',
      loaiTru: loai.concat([
        'Oxy dài hạn không chỉ định theo mMRC hay SpO₂ một lần đo giữa đợt cấp',
        'Thuốc giãn phế quản liều cao kèm bệnh mạch vành, loạn nhịp hay phì đại tiền liệt tuyến: rà soát tác dụng phụ trước khi tăng'
      ]),
      nguon: nguon
    });
    return ket({
      nghia: 'mMRC 4 — quá khó thở để ra khỏi nhà, hoặc khó thở ngay khi mặc cởi quần áo. Người bệnh gần như bị giam trong nhà, và mục tiêu thực tế dịch từ con số FEV₁ sang thở dễ hơn, ít đợt cấp hơn và sống được đời sống của mình.',
      khong: khong,
      ngay: nen.concat([
        'Tối ưu LABA + LAMA, thêm ICS chỉ theo đợt cấp và bạch cầu ái toan; xét nghiệm kỹ thuật hít bằng mắt, vì ở mức suy yếu này nhiều người không còn đủ lực hít cho bình bột khô và cần đổi thiết bị hoặc dùng buồng đệm/máy khí dung',
        'Phục hồi chức năng tại nhà hoặc từ xa nếu không đi được, cộng dinh dưỡng và tập cơ, vì teo cơ là một nửa của khó thở ở giai đoạn này',
        'Bàn sớm và thẳng thắn về kế hoạch khi đợt cấp nặng tới: thông khí không xâm lấn, đặt nội khí quản, giới hạn điều trị theo ý người bệnh — bàn lúc tỉnh táo bao giờ cũng tốt hơn bàn giữa cấp cứu'
      ]),
      tiep: [
        'Khí máu lúc nghỉ ở trạng thái ổn định cho oxy dài hạn, và cân nhắc thông khí không xâm lấn tại nhà nếu tăng CO₂ mạn nặng còn tồn tại 2–4 tuần sau đợt cấp đe dọa tính mạng',
        'Hội chẩn hô hấp về can thiệp giảm thể tích phổi qua nội soi hoặc ghép phổi nếu tuổi và bệnh đi kèm còn cho phép; phần lớn không đủ điều kiện, nhưng quyết định đó nên do trung tâm chuyên sâu nói ra',
        'Chăm sóc giảm nhẹ song song: quạt, tư thế, điều trị lo âu và khó thở kháng trị theo phác đồ giảm nhẹ, không phải bỏ cuộc'
      ],
      moc: 'Đánh giá lại nhu cầu thông khí tại nhà 2–4 tuần sau đợt cấp, vì tăng CO₂ đo ngay lúc ra viện hay tự lui.',
      loaiTru: loai.concat([
        'Opioid hay thuốc an thần cho khó thở kháng trị chỉ trong khuôn khổ giảm nhẹ có theo dõi, không tự thêm ở phòng khám thường',
        'Oxy lưu lượng cao không kiểm soát ở người giữ CO₂: đặt mục tiêu SpO₂ 88–92% và kiểm khí máu'
      ]),
      nguon: nguon
    });
  };

  /* ---- Suy hô hấp cấp: danh sách đối chiếu, chiến lược theo kiểu suy ---- */
  CHIEN_LUOC['arf'] = function (s, r) {
    if (!s) return null;
    var pao2 = so(s.pao2), paco2 = so(s.paco2);
    var phong = s.air === 'room';
    var hypox = pao2 !== null && phong && pao2 < 60;
    var hyper = paco2 !== null && paco2 > 50;
    var nguy = !!(s.s1 || s.s5 || s.s3);           // tri giác, huyết động, nhịp thở cực đoan
    var nang = !!(s.s2 || s.s4 || s.s6);           // công thở, tím/không giữ SpO2, xấu nhanh
    var nguon = '1493/QĐ-BYT 2015 (tiêu chí khí máu); BTS oxy 2017; GOLD 2026 và BTS/ICS thông khí không xâm lấn cho mốc NIV; ESICM 2023 cho HFNO';
    var khong = 'Danh sách này không phân độ và không quyết định đặt nội khí quản. PaO₂ và PaCO₂ không có pH thì chưa phân được cấp với mạn, và SpO₂ đẹp trên oxy không loại trừ được tăng CO₂ đang leo.';
    var dichOxy = 'Cho oxy theo mục tiêu chứ không theo thói quen: SpO₂ 94–98% cho phần lớn người bệnh cấp, nhưng 88–92% khi có nguy cơ giữ CO₂ (COPD, béo phì nặng, bệnh thần kinh cơ, biến dạng lồng ngực) cho tới khi có khí máu';
    var tieuChiOng = 'Tiêu chí để bác sĩ cân nhắc đặt nội khí quản, không phải y lệnh của app: không bảo vệ được đường thở hoặc tri giác giảm, giảm oxy máu kháng trị dù FiO₂ cao, toan hô hấp nặng/xấu dần, kiệt sức, huyết động không ổn định, hoặc thông khí không xâm lấn thất bại';
    var loaiNiv = [
      'Chống chỉ định hoặc rất dè dặt với NIV: không bảo vệ được đường thở, nôn/hít sặc, chấn thương mặt, sốc nặng, rối loạn nhịp đe dọa, không hợp tác được',
      'Oxy lưu lượng cao không kiểm soát ở người giữ CO₂ có thể đẩy PaCO₂ lên và làm lơ mơ nặng thêm'
    ];

    if (nguy) return ket({
      nghia: 'Dấu hiệu đã tích (tri giác giảm, nhịp thở cực đoan hoặc huyết động không ổn định) đặt ca này vào vùng phải xử trí trước, phân loại sau, bất kể khí máu đã về hay chưa và bất kể PaO₂ có chạm mốc 60 mmHg hay không.',
      khong: khong,
      ngay: [
        'ABC và gọi hỗ trợ hồi sức/gây mê ngay; oxy nồng độ cao qua mặt nạ có túi dự trữ trong lúc nguy kịch, rồi hạ dần về mục tiêu khi đã ổn định và có khí máu',
        'Mở đường thở, hút đờm, đặt tư thế; chuẩn bị bóng bóp, dụng cụ đặt ống và thuốc trong tầm tay kể cả khi chưa quyết định dùng',
        'Đo đường huyết mao mạch và rà soát nguyên nhân đảo ngược nhanh được: opioid/thuốc an thần, co thắt phế quản, phù phổi, tràn khí màng phổi, tắc đờm',
        tieuChiOng
      ],
      tiep: [
        'Khí máu động mạch đầy đủ (pH, PaCO₂, HCO₃⁻, lactate) ngay khi làm được, không chờ nó mới bắt đầu hỗ trợ',
        'X-quang hoặc siêu âm phổi tại giường, điện tâm đồ, siêu âm tim nhanh để tách phù phổi tim, viêm phổi/ARDS, thuyên tắc phổi và tràn khí',
        'Hội chẩn hồi sức tích cực về mức chăm sóc và giới hạn điều trị đã biết của người bệnh'
      ],
      moc: 'Khí máu lại 30–60 phút sau mỗi thay đổi hỗ trợ hô hấp lớn, sớm hơn nếu tri giác hay SpO₂ xấu đi.',
      loaiTru: loaiNiv.concat(['Không trì hoãn hỗ trợ đường thở để chờ một con số khí máu đẹp hơn']),
      nguon: nguon
    });

    if (hyper) return ket({
      nghia: 'PaCO₂ ' + vn(paco2, 0) + ' mmHg trên mốc 50 của văn bản 2015, nên đây là suy thông khí cho tới khi chứng minh ngược lại. Câu hỏi quyết định không phải PaCO₂ cao bao nhiêu mà là pH bao nhiêu, vì cùng một PaCO₂ có thể là mạn đã bù hoặc toan hô hấp cấp đe dọa.',
      khong: khong,
      ngay: [
        dichOxy + '. Ở ca này mục tiêu 88–92% là điểm khởi đầu an toàn',
        'Điều trị nguyên nhân song song: giãn phế quản khí dung (dẫn bằng khí nén, oxy qua gọng mũi, nếu tăng CO₂), corticoid toàn thân cho đợt cấp COPD, kháng sinh khi đờm mủ hoặc viêm phổi, naloxone nếu nghi opioid',
        'Tiêu chí NIV của GOLD 2026: toan hô hấp với PaCO₂ ≥45 mmHg và pH ≤7,35, hoặc khó thở nặng với công thở tăng, hoặc giảm oxy máu dai dẳng dù đã cho oxy. BTS/ICS dùng mốc pH <7,35 và PaCO₂ >49 mmHg còn tồn tại sau điều trị tối ưu — hai cách viết, cùng một người bệnh',
        'Thỏa thuận trước và ghi vào hồ sơ: NIV là trần điều trị hay là cầu nối, và làm gì nếu nó thất bại'
      ],
      tiep: [
        'pH và HCO₃⁻ ngay: HCO₃⁻ cao với pH gần bình thường gợi ý giữ CO₂ mạn, pH tụt là phần cấp chồng lên mạn',
        'Khí máu lại sau 1 giờ NIV; pH và PaCO₂ không cải thiện, tri giác xấu đi hay không dung nạp mặt nạ là dấu hiệu thất bại cần đổi kế hoạch, không phải cố thêm vài giờ nữa',
        'Tìm yếu tố thúc đẩy: nhiễm khuẩn, suy tim, thuyên tắc phổi, thuốc an thần, rối loạn điện giải, suy giáp và bệnh thần kinh cơ'
      ],
      moc: 'NIV bắt đầu khi toan hô hấp còn tồn tại sau khoảng 30–60 phút điều trị tối ưu và oxy có kiểm soát; khí máu kiểm tra lại sau 1 giờ và sau mỗi lần chỉnh máy.',
      loaiTru: loaiNiv.concat([tieuChiOng]),
      nguon: nguon
    });

    if (hypox || (pao2 !== null && !phong) || nang) return ket({
      nghia: hypox
        ? 'PaO₂ ' + vn(pao2, 0) + ' mmHg thở khí phòng đạt tiêu chí giảm oxy máu của văn bản 2015' + (nang ? ', và dấu hiệu lâm sàng đã tích cho thấy công thở hoặc diễn biến không cho phép theo dõi thong thả' : '') + '. Vấn đề chính lúc này là oxy hóa, còn thông khí thì pH mới trả lời được.'
        : 'Khí máu chưa kết luận được theo mốc khí phòng của văn bản 2015, nhưng ' + (nang ? 'công thở, tím tái hoặc diễn biến xấu nhanh đã đủ để xử trí như suy hô hấp cấp giảm oxy máu' : 'PaO₂ lấy khi đang thở oxy chỉ có nghĩa khi đặt cạnh FiO₂') + '. Tỷ số P/F hoặc S/F mới là con số dùng được ở đây.',
      khong: khong,
      ngay: [
        dichOxy,
        'Giảm oxy máu không do phù phổi tim hay COPD mà oxy thường không giữ được: ESICM 2023 khuyến cáo oxy mũi lưu lượng cao (HFNO) hơn oxy thường để giảm đặt ống; CPAP/NIV là lựa chọn bàn với hồi sức, bằng chứng rõ nhất ở phù phổi tim và đợt cấp COPD',
        'Điều trị nguyên nhân ngay trong giờ đầu: kháng sinh cho viêm phổi/nhiễm khuẩn huyết, lợi tiểu và giãn mạch cho phù phổi, giãn phế quản cho co thắt, chống đông khi thuyên tắc phổi đủ khả năng',
        'Theo dõi nhịp thở và công thở chứ không chỉ SpO₂: HFNO giữ được SpO₂ trong khi người bệnh tự làm tổn thương phổi mình bằng gắng sức quá mức là cái bẫy kinh điển'
      ],
      tiep: [
        'Khí máu đầy đủ và tính P/F theo FiO₂ thật đang dùng; P/F ≤300 kèm mờ hai bên trong một tuần là vùng phải nghĩ ARDS',
        'X-quang/siêu âm phổi, điện tâm đồ, troponin và siêu âm tim khi chưa tách được tim với phổi',
        'Hội chẩn hồi sức sớm nếu FiO₂ cần thiết cứ leo, thay vì chờ tới khi kiệt sức'
      ],
      moc: 'Đánh giá lại sau 30–60 phút hỗ trợ mới và khí máu lại trong 1–2 giờ; không cải thiện thì nâng mức hỗ trợ và mức chăm sóc, không chỉ vặn thêm oxy.',
      loaiTru: loaiNiv.concat([tieuChiOng, 'FiO₂ của gọng mũi và mặt nạ thường chỉ là ước tính, nên P/F tính từ đó cũng chỉ là ước tính']),
      nguon: nguon
    });

    if (pao2 === null && paco2 === null) return ket({
      nghia: 'Chưa có khí máu và chưa dấu hiệu nặng nào được tích, nên danh sách này chưa nói được gì về suy hô hấp. Nó cũng không loại trừ được gì: tăng CO₂ và giảm oxy máu vừa đều có thể trông khá yên tĩnh ở cuối giường.',
      khong: khong,
      ngay: [
        dichOxy,
        'Đếm nhịp thở đủ một phút, nhìn cơ hô hấp phụ và khả năng nói hết câu; ba thứ đó rẻ hơn và sớm hơn phần lớn xét nghiệm'
      ],
      tiep: [
        'Khí máu khi SpO₂ ≤94% thở khí phòng, khi có nguy cơ giữ CO₂, khi tri giác thay đổi, hoặc khi bệnh cảnh không khớp với vẻ ngoài',
        'X-quang ngực và điện tâm đồ theo bệnh cảnh, NEWS2 để theo dõi quỹ đạo thay vì một lần đo'
      ],
      moc: 'Đo lại sinh hiệu và SpO₂ theo tần suất NEWS2 chỉ định; một lần đo yên tâm không phải là một quỹ đạo yên tâm.',
      loaiTru: ['SpO₂ bình thường trên oxy không loại trừ tăng CO₂, toan chuyển hóa hay suy hô hấp sắp tới'],
      nguon: nguon
    });

    return ket({
      nghia: 'Khí máu chưa chạm tiêu chí của văn bản 2015 (PaO₂ <60 mmHg khí phòng hoặc PaCO₂ >50 mmHg) và chưa có dấu hiệu nặng nào được tích. Đó là tin tốt của khoảnh khắc này, không phải giấy bảo đảm cho vài giờ tới.',
      khong: khong,
      ngay: [
        'Giữ oxy ở mức thấp nhất đạt mục tiêu (94–98%, hoặc 88–92% nếu nguy cơ giữ CO₂) và ghi mục tiêu vào y lệnh',
        'Điều trị bệnh nền gây khó thở và theo dõi quỹ đạo bằng nhịp thở, công thở và nhu cầu FiO₂'
      ],
      tiep: [
        'pH và HCO₃⁻ nếu chưa có, vì PaCO₂ 48 với pH 7,28 là một ca khác hẳn PaCO₂ 48 với pH 7,42',
        'Khí máu lại nếu nhu cầu oxy tăng, tri giác đổi hoặc công thở tăng'
      ],
      moc: 'Khí máu lại 30–60 phút sau khi đổi FiO₂ đáng kể ở người có nguy cơ giữ CO₂.',
      loaiTru: ['Mốc 60 và 50 mmHg là tiêu chí của một văn bản 2015, không phải ranh giới sinh học: PaO₂ 62 đang tụt nhanh đáng lo hơn PaO₂ 58 ổn định mạn tính'],
      nguon: nguon
    });
  };

  /* ---- CURB-65 / CRB-65: nơi điều trị, và điều thang không nhìn thấy ---- */
  CHIEN_LUOC['curb65'] = function (s, r) {
    if (!s) return null;
    var curb = s.mode === 'curb';
    var sc = ['c', 'r', 'b', 'a'].reduce(function (a, k) { return a + (s[k] ? 1 : 0); }, 0) + (curb && s.u ? 1 : 0);
    var ten = curb ? 'CURB-65' : 'CRB-65';
    var nguon = 'Lim 2003; NICE NG250 (2025); ATS/IDSA 2019 và cập nhật ATS 2025 cho viêm phổi nặng';
    var khong = 'Thang này mù trước giảm oxy máu, mờ nhiều thùy, bệnh đồng mắc, suy giảm miễn dịch, khả năng uống thuốc và hoàn cảnh ở nhà. Người 40 tuổi viêm phổi hai bên, SpO₂ 88% hoàn toàn có thể chấm 1 điểm, và con số đó không bảo vệ ai cả.';
    var nangATS = 'Tiêu chí viêm phổi nặng ATS — một tiêu chí chính (sốc nhiễm khuẩn cần vận mạch, hoặc suy hô hấp cần thông khí cơ học) hoặc từ ba tiêu chí phụ: nhịp thở ≥30, P/F ≤250, mờ nhiều thùy, lú lẫn, BUN ≥20 mg/dL (urea ≥7,1 mmol/L), bạch cầu <4,0 G/L, tiểu cầu <100 G/L, nhiệt độ trung tâm <36 °C, tụt áp cần bù dịch tích cực';
    var kiem = [
      'SpO₂ và nhu cầu oxy: giảm oxy máu là lý do nhập viện độc lập với điểm số',
      'Bệnh đồng mắc và suy giảm miễn dịch (khuyến cáo ATS viết cho người miễn dịch bình thường), thai kỳ, nghiện rượu, không có lách',
      'Uống được thuốc không, có người ở nhà không, quay lại được nhanh không — ba câu này lật quyết định thường xuyên hơn một điểm urea'
    ];

    if ((!curb && sc === 0) || (curb && sc <= 1)) return ket({
      nghia: ten + ' ' + sc + ' là dải tử vong 30 ngày thấp, dưới khoảng 3% trong các đoàn hệ gốc và trong cách NICE NG250 đọc thang này. Phần lớn người ở dải này điều trị ngoại trú được, miễn là những thứ thang không nhìn thấy đều ổn.',
      khong: khong,
      ngay: [
        'Quyết định ngoại trú chỉ sau khi đã kiểm oxy hóa, bệnh đồng mắc và hoàn cảnh; điểm thấp cộng SpO₂ thấp vẫn là nhập viện',
        'Kháng sinh uống theo phác đồ viêm phổi cộng đồng của cơ sở và tình hình kháng thuốc tại chỗ; app không in phác đồ của nước khác vào đây',
        'Dặn dò an toàn cụ thể, viết ra được: khó thở tăng, lơ mơ, không uống được, sốt không lui sau 48–72 giờ, hoặc SpO₂ tại nhà tụt thì quay lại ngay',
        curb ? 'Không corticoid: ATS 2025 khuyến cáo mạnh chống corticoid toàn thân ở viêm phổi không nặng' : 'Chưa có urea nên đây là CRB-65; nếu bệnh cảnh làm bạn băn khoăn, làm urea và khí máu thay vì tranh luận với thang điểm'
      ],
      tiep: [
        'X-quang ngực nếu chưa có để xác nhận thâm nhiễm và loại trừ tràn dịch, xẹp phổi hay khối',
        'Xét nghiệm cúm/COVID-19 theo mùa và bệnh cảnh, vì kết quả đổi điều trị kháng virus và cách ly',
        'Hẹn đánh giá lại trong 48–72 giờ, và X-quang kiểm tra sau 6 tuần ở người còn triệu chứng hoặc nguy cơ ung thư phổi'
      ],
      moc: 'NICE NG250: chẩn đoán gồm X-quang và liều kháng sinh đầu trong vòng 4 giờ từ lúc đến viện; nhiễm khuẩn huyết thì giờ đầu tiên mới là mốc. Kháng sinh thường dừng sau 5 ngày nếu đã ổn định lâm sàng.',
      loaiTru: kiem,
      nguon: nguon
    });

    if ((!curb && sc <= 2) || (curb && sc === 2)) return ket({
      nghia: ten + ' ' + sc + ' là dải giữa' + (curb ? ', tử vong 30 ngày khoảng 3–15% theo NICE NG250 (khoảng 9% trong đoàn hệ Lim)' : ' — CRB-65 không mang phần trăm tử vong của CURB-65, vì bỏ urea là đã đổi thang; muốn con số thì làm urea') + '. Đây là dải mà thang điểm ít giúp nhất và lâm sàng phải làm phần việc còn lại; ở phần lớn cơ sở, mặc định hợp lý là nhập viện hoặc theo dõi sát tương đương.',
      khong: khong,
      ngay: [
        curb ? 'Nhập viện điều trị, hoặc một hình thức theo dõi sát thật sự nếu cơ sở có và oxy hóa cho phép; NICE để ngỏ lựa chọn ở CURB-65 2, nhưng "về nhà rồi tính" không nằm trong số đó' : 'Làm urea và khí máu để chấm CURB-65 đầy đủ nếu nơi điều trị còn đang phân vân; trong lúc chờ, mặc định là nhập viện hoặc theo dõi sát tương đương khi oxy hóa hay bệnh đồng mắc không yên tâm',
        'Oxy theo mục tiêu 94–98% (88–92% nếu nguy cơ giữ CO₂), kháng sinh sớm theo phác đồ cơ sở, bù dịch theo huyết động chứ không theo thói quen',
        'Chấm luôn tiêu chí viêm phổi nặng ATS, vì một phần người ở CURB-65 2 đã đủ ba tiêu chí phụ: ' + nangATS,
        'Không corticoid thường quy ở viêm phổi không nặng (ATS 2025, khuyến cáo mạnh chống), trừ khi có chỉ định riêng như đợt cấp COPD hay sốc'
      ],
      tiep: [
        'Khí máu và P/F, lactate, công thức máu, chức năng thận, điện giải, CRP; cấy máu và đờm, xét nghiệm virus hô hấp theo mức độ nặng và phác đồ cơ sở',
        'Hỏi kỹ nguy cơ MRSA/Pseudomonas theo cách ATS định nghĩa — từng phân lập được trước đây, hoặc nhập viện và kháng sinh tĩnh mạch trong 90 ngày qua — chứ không theo nhãn "viêm phổi liên quan chăm sóc y tế" đã bỏ',
        'Siêu âm màng phổi nếu tràn dịch; dịch mủ hoặc pH dịch <7,2 là chuyện của dẫn lưu, không phải của thêm kháng sinh'
      ],
      moc: 'Kháng sinh trong vòng 4 giờ từ lúc đến viện (NICE NG250), trong giờ đầu nếu nhiễm khuẩn huyết. Rà soát đường tĩnh mạch trước 48 giờ để chuyển uống, và thường dừng sau 5 ngày nếu ổn định.',
      loaiTru: kiem.concat(['Procalcitonin không phải lý do để giữ kháng sinh lại khi lâm sàng và hình ảnh đã nói viêm phổi']),
      nguon: nguon
    });

    return ket({
      nghia: ten + ' ' + sc + ' là dải cao' + (curb ? ', tử vong 30 ngày trên 15% theo NICE NG250 và cao hơn nữa ở 4–5 điểm' : ' — đừng mượn phần trăm của CURB-65 cho nó, nhưng 3–4 điểm lâm sàng không cần urea cũng đã đủ nặng để hành động') + '. Người này nhập viện, và câu hỏi còn lại không phải có nhập hay không mà là mức chăm sóc nào và có đang trượt vào suy cơ quan hay không.',
      khong: khong + ' App cũng không suy ICU từ mốc CURB: mức chăm sóc đi theo tiêu chí viêm phổi nặng và nhu cầu hỗ trợ cơ quan.',
      ngay: [
        'Hồi sức trong giờ đầu: oxy theo mục tiêu, đường truyền, lactate, cấy máu trước kháng sinh nhưng không để cấy làm chậm kháng sinh, bù dịch theo đáp ứng huyết động',
        nangATS + '. Đủ tiêu chí thì hội chẩn hồi sức tích cực ngay, kể cả khi chưa cần vận mạch',
        'Kháng sinh phổ viêm phổi nặng theo phác đồ cơ sở, mở rộng MRSA/Pseudomonas chỉ khi có yếu tố nguy cơ thật, rồi thu hẹp theo vi sinh',
        'Corticoid là quyết định cần bàn chứ không tự động: ATS 2025 gợi ý corticoid toàn thân cho viêm phổi nặng nhập viện (khuyến cáo có điều kiện, loại trừ cúm), NICE NG250 nói cân nhắc 4–7 ngày bắt đầu bằng hydrocortisone tĩnh mạch ở mức nặng cao. Lợi rõ nhất khi bắt đầu sớm, trong 24 giờ từ lúc đạt tiêu chí nặng; liều theo phác đồ cơ sở vì ATS không chốt một phác đồ duy nhất'
      ],
      tiep: [
        'Khí máu và P/F, xét nghiệm cúm/COVID-19/RSV trước khi quyết corticoid, kháng nguyên niệu Legionella/phế cầu và PCR theo phác đồ viêm phổi nặng của cơ sở',
        'Tìm biến chứng: tràn dịch mủ, áp xe, ARDS, tổn thương thận cấp, biến cố tim mạch — viêm phổi nặng hay giết người bằng tim và thận chứ không chỉ bằng phổi',
        'Hội chẩn hồi sức, và bàn sớm về giới hạn điều trị với người bệnh/gia đình khi bệnh nền nặng'
      ],
      moc: 'Kháng sinh trong giờ đầu nếu sốc hoặc nhiễm khuẩn huyết, chậm nhất 4 giờ theo NICE NG250. Corticoid, nếu dùng, trong 24 giờ từ lúc đạt tiêu chí nặng. Viêm phổi nặng cần kháng sinh từ 5 ngày trở lên kể cả khi đã ổn định sớm (ATS 2025).',
      loaiTru: kiem.concat([
        'Cúm, Aspergillus, suy giảm miễn dịch nặng, xuất huyết tiêu hóa gần đây, đái tháo đường mất kiểm soát: corticoid phụ trợ mất chỗ đứng hoặc phải cân rất kỹ',
        'Fluoroquinolone kèm corticoid làm tăng nguy cơ gân; rà soát QT và tương tác trước macrolide/fluoroquinolone'
      ]),
      nguon: nguon
    });
  };

  /* ---- P/F & S/F: oxy, HFNO/NIV, nằm sấp, ECMO theo mốc ---- */
  CHIEN_LUOC['pf'] = function (s, r) {
    if (!s) return null;
    var f = so(s.fio2);
    if (f === null || f <= 0) return null;
    f = f / 100;
    var pao2 = so(s.pao2), spo2 = so(s.spo2);
    var pf = pao2 !== null ? pao2 / f : null;
    var sf = (spo2 !== null && spo2 <= 97) ? spo2 / f : null;
    var nguon = 'Định nghĩa ARDS toàn cầu 2024; ESICM 2023 (HFNO, nằm sấp, ECMO); ATS 2024';
    var khong = 'Tỷ số oxy hóa một mình không chẩn đoán ARDS: còn cần khởi phát trong một tuần từ một yếu tố thúc đẩy, mờ hai bên không giải thích đủ bởi suy tim hay quá tải dịch, và điều kiện hỗ trợ hô hấp của định nghĩa. FiO₂ ước tính từ gọng mũi cũng làm tỷ số thành ước tính.';
    var ecmo = 'Mốc gọi trung tâm ECMO theo EOLIA mà ESICM 2023 dựa vào: P/F <50 mmHg trên 3 giờ, hoặc P/F <80 mmHg trên 6 giờ, hoặc pH <7,25 với PaCO₂ ≥60 mmHg trên 6 giờ, dù thông khí đã tối ưu và đã nằm sấp. Gọi sớm để bàn, đừng chờ đủ mốc rồi mới gọi';
    var baoVe = 'Thông khí bảo vệ phổi: thể tích lưu thông khoảng 6 mL/kg cân nặng dự đoán theo chiều cao (dải 4–8), áp lực bình nguyên ≤30 cmH₂O, PEEP theo bảng PEEP/FiO₂ và huyết động, tránh thủ thuật huy động phổi kéo dài áp lực cao';
    var loaiSap = [
      'Nằm sấp cần ê-kíp quen tay và rà soát chống chỉ định tương đối: cột sống không vững, bụng hở, huyết động rất không ổn định, ống/dẫn lưu khó giữ',
      'Giãn cơ truyền liên tục không phải thường quy (ESICM khuyến cáo chống dùng thường quy); để dành cho bất đồng bộ máy nặng hoặc giai đoạn sớm chọn lọc theo hồi sức',
      'ECMO là quyết định của trung tâm ECMO cùng hồi sức, cân tuổi, bệnh nền, thời gian thở máy và khả năng hồi phục — app chỉ đưa mốc để gọi điện'
    ];

    if (pf === null && sf === null) return ket({
      nghia: 'Chưa có tỷ số nào dùng được, vì SpO₂ trên 97% nằm trên đoạn phẳng của đường cong phân ly oxy và định nghĩa toàn cầu 2024 không cho dùng S/F ở đó. Đây không phải tin xấu; nó chỉ nghĩa là con số bạn cần chưa được đo.',
      khong: khong,
      ngay: [
        'Hạ FiO₂ dần về mục tiêu SpO₂ (94–98%, hoặc 88–95% trong ARDS đã xác định, 88–92% nếu giữ CO₂) thay vì giữ SpO₂ 100% cho yên tâm',
        'Nếu quyết định sắp tới phụ thuộc vào mức oxy hóa — nằm sấp, chuyển tuyến, ECMO — làm khí máu động mạch'
      ],
      tiep: ['Khí máu đầy đủ để có cả P/F, pH và PaCO₂; SpO₂ không nói gì về thông khí'],
      moc: 'Đo lại sau khi FiO₂ đã ổn định ở mức mới, thường 15–30 phút, sớm hơn nếu lâm sàng đổi.',
      loaiTru: ['Đừng suy P/F từ SpO₂ 98–100% bằng bảng quy đổi; sai số ở vùng đó lớn hơn khoảng cách giữa các dải'],
      nguon: nguon
    });

    /* Dải chung: P/F nếu có, không thì S/F quy về cùng bốn dải của định nghĩa */
    var dai, ten;
    if (pf !== null) { dai = pf > 300 ? 0 : pf > 200 ? 1 : pf > 100 ? 2 : 3; ten = 'P/F ' + vn(pf, 0) + ' mmHg'; }
    else { dai = sf > 315 ? 0 : sf > 235 ? 1 : sf > 148 ? 2 : 3; ten = 'S/F ' + vn(sf, 0); }
    var chiSF = pf === null
      ? ' Các mốc nằm sấp và ECMO trong khuyến cáo viết bằng P/F, nên trước những quyết định đó hãy có khí máu thật.'
      : '';

    if (s.ctx !== 'intub') {
      var chuaOng = s.ctx === 'nonintub';
      if (dai === 0) return ket({
        nghia: ten + ' nằm trên ngưỡng oxy hóa của định nghĩa ARDS. ' + (chuaOng ? 'Người chưa đặt ống với oxy hóa ở mức này chủ yếu cần điều trị nguyên nhân và theo dõi quỹ đạo.' : 'Chưa rõ bối cảnh hỗ trợ nên app chỉ mô tả dải số học.'),
        khong: khong,
        ngay: [
          'Oxy ở mức thấp nhất đạt mục tiêu và ghi FiO₂ thật vào hồ sơ, vì tỷ số lần sau chỉ so được khi biết FiO₂ lần này',
          'Điều trị nguyên nhân gây giảm oxy máu và theo dõi nhịp thở/công thở, hai thứ xấu đi trước SpO₂'
        ],
        tiep: ['Khí máu lại nếu nhu cầu FiO₂ tăng hoặc công thở tăng', 'Hình ảnh phổi và siêu âm tim khi nguyên nhân chưa rõ'],
        moc: 'Đánh giá lại trong vài giờ đầu nếu bệnh đang tiến triển; ARDS thường lộ diện trong 24–72 giờ từ yếu tố thúc đẩy.',
        loaiTru: ['Một tỷ số trên ngưỡng lúc mới đến không loại trừ ARDS ngày mai'],
        nguon: nguon
      });
      return ket({
        nghia: ten + ' đã vào vùng oxy hóa của định nghĩa ARDS' + (dai === 3 ? ' ở đầu nặng nhất của nó' : dai === 2 ? ' ở dải giữa' : ' ở dải nhẹ nhất') + '. ' + (chuaOng
          ? 'Chưa đặt nội khí quản thì định nghĩa toàn cầu 2024 chỉ cho ngưỡng vào (HFNO ≥30 L/phút hoặc NIV/CPAP với PEEP ≥5 cmH₂O), không có phân độ nhẹ/vừa/nặng; dải số học ở đây để mô tả và để quyết mức hỗ trợ.'
          : 'Chưa rõ bối cảnh hỗ trợ nên app không gán độ ARDS, nhưng mức oxy hóa này tự nó đã cần một kế hoạch hỗ trợ hô hấp rõ ràng.') + chiSF,
        khong: khong,
        ngay: dai === 1 ? [
          'ESICM 2023: HFNO hơn oxy thường ở suy hô hấp giảm oxy máu chưa đặt ống (không do phù phổi tim hay COPD) để giảm đặt ống; phù phổi tim và đợt cấp COPD thì CPAP/NIV là lựa chọn có bằng chứng riêng',
          'Điều trị nguyên nhân tích cực trong giờ đầu và giữ cân bằng dịch không dương thừa, vì phổi ARDS ghét dịch thừa',
          'Đặt sẵn ngưỡng thất bại trong đầu và trong hồ sơ: nhịp thở, công thở, tri giác và FiO₂ cần thiết, không chỉ SpO₂'
        ] : [
          chuaOng ? 'HFNO lưu lượng cao hoặc NIV/CPAP tại nơi theo dõi được liên tục, và hội chẩn hồi sức ngay chứ không chờ kiệt sức' : 'Chọn lại bối cảnh hỗ trợ hô hấp ở ô nhập trước khi dùng chiến lược này: đã đặt ống và chưa đặt ống đi hai đường khác hẳn nhau, và hội chẩn hồi sức ngay ở mức oxy hóa này',
          'Nằm sấp khi còn tỉnh có thể cải thiện oxy hóa ở người hợp tác được, nhưng nó không được phép trì hoãn đặt ống khi công thở đã quá sức',
          'Tiêu chí để bác sĩ cân nhắc đặt nội khí quản: giảm oxy máu kháng trị, công thở kiệt sức, tri giác giảm hoặc không bảo vệ được đường thở, toan nặng, huyết động không ổn định, hoặc HFNO/NIV không giữ được sau một thử nghiệm ngắn có theo dõi',
          'Chuẩn bị đặt ống có kiểm soát thay vì đặt ống cấp cứu lúc 3 giờ sáng: ê-kíp, tiền oxy hóa, huyết động, và kế hoạch thông khí bảo vệ phổi ngay từ nhịp thở đầu tiên'
        ],
        tiep: [
          'Khí máu đầy đủ và lặp lại 1–2 giờ sau khi đổi hỗ trợ; pH và PaCO₂ đổi kế hoạch nhiều hơn SpO₂',
          'X-quang hoặc siêu âm phổi, siêu âm tim để loại trừ suy tim/quá tải dịch là lời giải thích chính',
          'Tìm và điều trị nguồn: viêm phổi, nhiễm khuẩn huyết, hít sặc, viêm tụy, truyền máu, chấn thương'
        ],
        moc: 'Thử HFNO/NIV là một thử nghiệm có hạn: đánh giá lại trong 1–2 giờ, và thất bại thì nâng mức chứ không kéo dài thêm nhiều giờ gắng sức.',
        loaiTru: [
          'NIV dè dặt hoặc chống chỉ định khi không bảo vệ được đường thở, nôn, sốc nặng, tri giác giảm',
          'SpO₂ giữ được nhờ FiO₂ 1,0 trong khi nhịp thở 38 và cơ phụ co kéo không phải là ổn định'
        ],
        nguon: nguon
      });
    }

    /* Đã đặt nội khí quản, PEEP ≥5: phân độ được */
    if (dai === 0) return ket({
      nghia: ten + ' trên ngưỡng oxy hóa của ARDS ở người đã đặt ống với PEEP ≥5. Nếu trước đó là ARDS thì đây là hướng đi đúng; nếu chưa từng, phổi không phải vấn đề chính lúc này.',
      khong: khong,
      ngay: [
        'Vẫn giữ thông khí bảo vệ phổi, vì phổi chưa ARDS cũng bị tổn thương do thở máy được: ' + baoVe,
        'Hạ FiO₂ trước khi hạ PEEP, giữ SpO₂ 88–95% và tránh tăng oxy máu kéo dài',
        'Đánh giá sẵn sàng giảm an thần và thử thở tự nhiên mỗi ngày khi nguyên nhân đã lui'
      ],
      tiep: ['Khí máu sau mỗi thay đổi lớn của PEEP/FiO₂', 'Rà soát an thần, giảm đau, sảng và yếu cơ mắc phải tại ICU'],
      moc: 'Sàng lọc cai máy hằng ngày; đừng để một P/F đẹp nằm yên trên máy thêm vài ngày không lý do.',
      loaiTru: loaiSap, nguon: nguon
    });
    if (dai === 1) return ket({
      nghia: ten + ' là dải oxy hóa nhẹ của ARDS nếu đủ các tiêu chí còn lại. Việc quan trọng nhất ở dải này là không làm phổi nặng thêm bằng máy thở và dịch truyền.',
      khong: khong,
      ngay: [
        baoVe,
        'PEEP vừa phải theo bảng; PEEP cao thường quy ở dải nhẹ chưa cho thấy lợi và có thể làm tụt huyết động',
        'Cân bằng dịch bảo tồn một khi sốc đã qua, và điều trị nguồn nhiễm khuẩn cho tới nơi',
        'Chưa có chỉ định nằm sấp hay giãn cơ ở dải này'
      ],
      tiep: [
        'Khí máu lặp lại để bắt hướng đi: P/F trượt xuống dưới 200 rồi 150 là lúc kế hoạch phải đổi',
        'Siêu âm tim nếu chưa loại trừ thành phần tim, và rà soát dịch đã vào từ lúc hồi sức'
      ],
      moc: 'Đánh giá lại P/F sau 12–24 giờ ổn định hóa, vì phân độ sớm quá hay đổi khi PEEP và dịch đã được chỉnh.',
      loaiTru: loaiSap, nguon: nguon
    });
    if (dai === 2) {
      var duoi150 = pf !== null && pf < 150;
      return ket({
        nghia: ten + ' là dải oxy hóa trung bình.' + (pf === null
          ? ' Dải S/F này không tự nói được người bệnh đã qua mốc nằm sấp 150 mmHg hay chưa, vì mốc đó viết bằng P/F; khí máu là việc cần làm trước khi bàn chuyện sấp.'
          : duoi150
          ? ' Quan trọng hơn tên dải, nó đã xuống dưới mốc 150 mmHg mà ESICM dùng cho nằm sấp, nên đây là ca cần bàn chuyện sấp hôm nay chứ không phải theo dõi thêm một ngày.'
          : ' Nó còn trên mốc nằm sấp 150 mmHg, nhưng khoảng cách không xa và hướng đi quan trọng hơn vị trí.') + chiSF,
        khong: khong,
        ngay: [
          baoVe + '; ở dải trung bình/nặng, bảng PEEP cao hơn được cân nhắc nếu huyết động và áp lực bình nguyên cho phép',
          duoi150
            ? 'Nằm sấp khi P/F vẫn <150 mmHg với PEEP ≥5 sau giai đoạn ổn định hóa, phiên dài từ 16 giờ liên tục, lặp lại hằng ngày cho tới khi P/F ≥150 với PEEP ≤10 và FiO₂ ≤0,6 ít nhất 4 giờ sau khi nằm ngửa lại'
            : pf === null ? 'Làm khí máu để có P/F thật, tối ưu PEEP, dịch và an thần, rồi quyết nằm sấp theo mốc P/F <150 sau ổn định hóa' : 'Tối ưu PEEP, dịch và an thần trước, rồi đo lại; P/F còn <150 sau ổn định hóa thì nằm sấp phiên ≥16 giờ',
          'An thần đủ để đồng bộ máy, giảm đau trước, và chỉ xét giãn cơ khi bất đồng bộ nặng không sửa được bằng chỉnh máy và an thần',
          'Dịch bảo tồn, nuôi dưỡng sớm, dự phòng huyết khối và loét do tì đè — những thứ nhàm chán quyết định người bệnh có sống tới lúc phổi hồi phục không'
        ],
        tiep: [
          'Khí máu trước và trong lúc sấp, theo dõi áp lực đẩy (driving pressure) chứ không chỉ áp lực bình nguyên',
          'Hội chẩn hồi sức chuyên sâu và báo trước trung tâm ECMO nếu quỹ đạo đang xấu, kể cả khi chưa chạm mốc',
          'Tìm biến chứng: tràn khí, viêm phổi thở máy, quá tải dịch, thuyên tắc phổi'
        ],
        moc: 'Nằm sấp sớm, lý tưởng trong 36 giờ đầu khi đã đủ tiêu chí, phiên ≥16 giờ. ' + ecmo + '.',
        loaiTru: loaiSap, nguon: nguon
      });
    }
    return ket({
      nghia: ten + ' là dải oxy hóa nặng. Ở mức này, câu hỏi không còn là có sấp hay không mà là sấp và tối ưu máy có đủ không, và trung tâm ECMO đã biết về ca này chưa.' + chiSF,
      khong: khong,
      ngay: [
        baoVe,
        'Nằm sấp ngay khi không có chống chỉ định rõ, phiên ≥16 giờ liên tục và lặp lại hằng ngày; đây là can thiệp giảm tử vong rõ nhất ở dải này',
        ecmo,
        'Chấp nhận giảm oxy máu và tăng CO₂ có kiểm soát trong giới hạn pH, thay vì phá phổi để lấy một khí máu đẹp'
      ],
      tiep: [
        'Gọi trung tâm ECMO và chuẩn bị chuyển tuyến an toàn nếu cần; thời gian thở máy dài, suy đa cơ quan và bệnh nền đều làm cửa sổ ECMO hẹp lại',
        'Siêu âm tim tìm tâm phế cấp, rà soát dịch, nhiễm khuẩn thứ phát và barotrauma',
        'Bàn với gia đình về quỹ đạo, giới hạn điều trị và điều ECMO có thể và không thể làm'
      ],
      moc: 'P/F <50 trên 3 giờ hoặc <80 trên 6 giờ, hoặc pH <7,25 với PaCO₂ ≥60 trên 6 giờ dù đã tối ưu và nằm sấp, là mốc EOLIA. ECMO lợi nhất khi bắt đầu sớm, thường trong tuần đầu thở máy.',
      loaiTru: loaiSap.concat(['Thuốc giãn mạch phổi hít và huy động phổi áp lực cao kéo dài không cải thiện sống còn; đừng để chúng trì hoãn sấp hay cuộc gọi ECMO']),
      nguon: nguon
    });
  };

  /* ============================ NỘI TIẾT ============================ */

  /* ---- SCORE2-Diabetes ---- */
  CHIEN_LUOC['score2dm'] = function (s, r) {
    if (!s) return null;
    var nguon = 'ESC bệnh tim mạch trong đái tháo đường 2023 (SCORE2-Diabetes)';
    var khong = 'Phần trăm hiệu chuẩn trên quần thể châu Âu và không có vùng Việt Nam, nên nó xếp hạng nguy cơ tốt hơn là tiên đoán số phận một người. Nó cũng không nhìn thấy albumin niệu, hút thuốc đã bỏ bao lâu, tiền sử gia đình, Lp(a) hay mảng xơ vữa đã có trên hình ảnh.';
    var nen = [
      'Đo uACR và eGFR, soi đáy mắt và khám bàn chân theo lịch; albumin niệu đổi điều trị nhiều hơn một vài phần trăm SCORE2',
      'Huyết áp: ESC đái tháo đường 2023 nhắm tâm thu quanh 130 mmHg, còn ESC tăng huyết áp 2024 mới hơn nhắm 120–129 mmHg nếu dung nạp được (cùng đích app dùng ở SCORE2) — đi theo bản 2024 khi người bệnh dung nạp, nới ra khi suy yếu hay tụt áp tư thế'
    ];
    var loai = [
      'Thai kỳ, bệnh gan hoạt động, tiền sử tiêu cơ vân: rà soát trước statin; đau cơ thì đổi phân tử/liều thay vì bỏ hẳn',
      'SGLT2i: nhiễm khuẩn sinh dục tái diễn, loét bàn chân, nguy cơ mất dịch, và phải tạm dừng khi bệnh cấp nặng hoặc nhịn ăn kéo dài để tránh DKA đường huyết không cao',
      'GLP-1 RA: tiền sử ung thư tuyến giáp thể tủy hoặc MEN 2, viêm tụy, liệt dạ dày nặng, thai kỳ'
    ];
    if (s.ascvd) return ket({
      nghia: 'Đã có bệnh tim mạch xơ vữa hoặc tổn thương cơ quan đích nặng thì ESC 2023 xếp thẳng nguy cơ rất cao và không tính phần trăm nữa. Câu hỏi lâm sàng chuyển từ "nguy cơ bao nhiêu" sang "đã đủ thuốc bảo vệ tim thận chưa".',
      khong: khong,
      ngay: [
        'LDL-C <1,4 mmol/L (<55 mg/dL) và giảm ≥50% so với nền: statin liều cao nhất dung nạp được, thêm ezetimibe sớm, và PCSK9 khi còn chưa tới đích theo điều kiện chi trả',
        'Có bệnh tim mạch xơ vữa: SGLT2i và/hoặc GLP-1 RA có lợi tim mạch đã chứng minh được khuyến cáo bất kể HbA1c, không phải chờ đường huyết xấu mới dùng',
        'Suy tim bất kể phân suất tống máu thì SGLT2i là thuốc ưu tiên; bệnh thận mạn kèm albumin niệu thì ức chế hệ renin-angiotensin, SGLT2i và xét finerenone theo eGFR/uACR/kali',
        'Chống kết tập tiểu cầu cho phòng ngừa thứ phát theo bệnh cảnh mạch vành/mạch não, và cai thuốc lá bằng hỗ trợ thật chứ không bằng lời khuyên suông'
      ],
      tiep: nen.concat([
        'Điện tâm đồ, và siêu âm tim nếu khó thở, phù hoặc nghi suy tim; suy tim ở người đái tháo đường hay bị bỏ sót nhất',
        'LDL-C lại sau 4–12 tuần đổi thuốc mỡ máu, kali và creatinine sau khi bắt đầu ức chế renin-angiotensin hay finerenone'
      ]),
      moc: 'Rà soát mỡ máu 4–12 tuần sau mỗi lần chỉnh, HbA1c mỗi 3–6 tháng, eGFR/uACR ít nhất hằng năm và dày hơn khi thận đã tổn thương.',
      loaiTru: loai, nguon: nguon
    });

    var p = r ? parseFloat(String(r.val).replace(',', '.')) : NaN;
    if (!Number.isFinite(p)) return null;
    var tuoi = so(s.age);
    if (p < 5) return ket({
      nghia: 'Nguy cơ tim mạch 10 năm ' + vn(p) + '% là dải thấp của ESC 2023. Ở người đái tháo đường típ 2, dải thấp thường nghĩa là còn trẻ, mới mắc và chưa tích lũy tổn thương — một cửa sổ đáng dùng, không phải một lý do để buông.',
      khong: khong,
      ngay: [
        'ESC 2023 không đặt mục tiêu LDL-C riêng cho dải thấp, nên quyết định statin đi theo LDL-C thật, tuổi và yếu tố đi kèm thay vì một con số app bịa ra',
        'Dồn sức vào thứ đổi quỹ đạo dài hạn: cai thuốc lá, cân nặng, vận động, huyết áp và HbA1c gần bình thường khi làm được mà không hạ đường huyết',
        'Không aspirin phòng ngừa tiên phát ở dải này; chảy máu thắng lợi ích'
      ],
      tiep: nen.concat(['Lp(a) một lần trong đời và tiền sử gia đình bệnh tim mạch sớm, hai thứ thang không chứa']),
      moc: 'Tính lại nguy cơ khi tuổi, thận hay HbA1c đổi đáng kể, thường mỗi vài năm; đái tháo đường không đứng yên nên dải thấp cũng không.',
      loaiTru: loai, nguon: nguon
    });
    if (p < 10) return ket({
      nghia: 'Nguy cơ 10 năm ' + vn(p) + '% là dải trung bình, với mục tiêu LDL-C <2,6 mmol/L (<100 mg/dL) theo ESC 2023. Đây là vùng mà một statin vừa phải và huyết áp được kiểm soát tốt thường làm được phần lớn công việc.',
      khong: khong,
      ngay: [
        'Statin để đưa LDL-C xuống dưới 2,6 mmol/L, chọn cường độ theo LDL-C nền chứ không theo thói quen',
        'Kiểm soát huyết áp và HbA1c, cai thuốc lá, giảm cân nếu thừa cân; giảm trên 5% cân nặng đã cải thiện đường huyết, mỡ máu và huyết áp',
        'SGLT2i/GLP-1 RA ở dải này đi theo thận, tim và cân nặng chứ không tự động theo phần trăm nguy cơ'
      ],
      tiep: nen.concat(['LDL-C lại sau 4–12 tuần, và tìm albumin niệu trước khi yên tâm với dải trung bình']),
      moc: 'Mỡ máu 4–12 tuần sau khi bắt đầu hoặc chỉnh statin, sau đó hằng năm khi đã ổn định.',
      loaiTru: loai, nguon: nguon
    });
    if (p < 20) return ket({
      nghia: 'Nguy cơ 10 năm ' + vn(p) + '% là dải cao: mục tiêu LDL-C <1,8 mmol/L (<70 mg/dL) và giảm ít nhất 50% so với nền. Một trong năm tới một trong mười người như thế này sẽ có biến cố tim mạch trong thập kỷ tới nếu không đổi gì.',
      khong: khong,
      ngay: [
        'Statin cường độ cao, và thêm ezetimibe sớm thay vì chờ nhiều tháng xem statin đơn độc có tới đích không',
        'Huyết áp tâm thu quanh 130 mmHg nếu dung nạp được, thường cần ức chế renin-angiotensin cộng chẹn kênh canxi hoặc lợi tiểu thiazide',
        'Aspirin liều thấp phòng ngừa tiên phát có thể cân nhắc ở nguy cơ cao/rất cao khi không có chống chỉ định rõ (ESC, mức có thể cân nhắc) — đây là quyết định chia sẻ sau khi cân chảy máu, không phải mặc định',
        'Xét SGLT2i hoặc GLP-1 RA khi có bệnh thận, suy tim, béo phì hoặc nguy cơ tích lũy thêm ngoài con số này'
      ],
      tiep: nen.concat([
        'Điện tâm đồ, uACR, và cân nhắc hình ảnh xơ vữa (siêu âm động mạch cảnh/đùi hoặc điểm vôi hóa mạch vành) khi quyết định còn lơ lửng',
        'Hỏi đau thắt ngực, đau cách hồi và cơn thiếu máu não thoáng qua; triệu chứng lật người bệnh sang nhóm rất cao ngay lập tức'
      ]),
      moc: 'LDL-C sau 4–12 tuần mỗi lần chỉnh cho tới khi tới đích, rồi hằng năm.',
      loaiTru: loai.concat(['Nguy cơ chảy máu cao, loét dạ dày chưa điều trị, thuốc chống đông đang dùng: aspirin phòng ngừa tiên phát mất chỗ đứng']),
      nguon: nguon
    });
    return ket({
      nghia: 'Nguy cơ 10 năm ' + vn(p) + '% đã vào dải rất cao dù chưa có biến cố hay tổn thương cơ quan đích nặng nào được tích. ESC 2023 đối xử với dải này gần như phòng ngừa thứ phát về mỡ máu: LDL-C <1,4 mmol/L (<55 mg/dL) và giảm ≥50%.',
      khong: khong,
      ngay: [
        'Statin cường độ cao nhất dung nạp được cộng ezetimibe ngay từ đầu ở phần lớn ca, và đường tới PCSK9 nếu còn xa đích',
        'Huyết áp, cai thuốc lá và cân nặng cùng một lúc chứ không lần lượt; nguy cơ này tích lũy từ nhiều yếu tố nên cũng phải gỡ từ nhiều phía',
        'Aspirin liều thấp có thể cân nhắc khi không chống chỉ định, sau khi cân chảy máu và bàn với người bệnh',
        'Ưu tiên thuốc hạ đường huyết có lợi tim thận khi phải chọn thêm thuốc, nhất là nếu thận hay tim đã có dấu hiệu'
      ],
      tiep: nen.concat([
        'Tìm bệnh tim mạch chưa có triệu chứng và tổn thương cơ quan đích cho kỹ: điện tâm đồ, uACR, đáy mắt, mạch ngoại biên' + (tuoi !== null && tuoi >= 65 ? '; ở tuổi này cũng cân nhắc suy yếu và kỳ vọng sống trước khi chồng thêm thuốc' : ''),
        'Hội chẩn tim mạch hoặc nội tiết khi LDL-C không tới đích, huyết áp kháng trị hoặc nghi tăng cholesterol gia đình'
      ]),
      moc: 'LDL-C 4–12 tuần sau mỗi bước chỉnh; đừng để một năm trôi qua trên một liều statin rõ ràng không đủ.',
      loaiTru: loai.concat(['Suy yếu nặng hoặc kỳ vọng sống hạn chế: mục tiêu LDL-C và HbA1c phải nới theo người, không theo bảng']),
      nguon: nguon
    });
  };

  /* ---- BMI & BSA ---- */
  CHIEN_LUOC['bmi'] = function (s, r) {
    var w = so(s && s.wt), h = so(s && s.ht);
    if (w === null || h === null || h <= 0) return null;
    var bmi = w / Math.pow(h / 100, 2);
    var nu = s.sex === 'female';
    var nguon = 'Asia-Pacific (IDI/WPRO) 2000 cho ngưỡng 23/25/30; ADA 2026 mục béo phì; Mosteller 1987 cho BSA';
    var khong = 'BMI không phân biệt mỡ với cơ hay dịch, và nó mù trước mỡ nội tạng — đúng phần mỡ gây bệnh chuyển hóa. Vòng eo (ngưỡng châu Á khoảng ≥90 cm nam, ≥80 cm nữ) và tỷ số eo/chiều cao ≥0,5 nói thêm điều BMI không nói, nhất là quanh mốc 23.';
    var capCuu = 'Trong cấp cứu và hồi sức, cân nặng thật hiếm khi là cân nặng để tính: thông khí theo cân nặng dự đoán từ chiều cao, nhiều thuốc theo cân nặng lý tưởng hoặc hiệu chỉnh, hóa trị và một số thuốc theo BSA — nhãn từng thuốc quyết định';
    var loaiGLP = [
      'Thuốc béo phì nhóm GLP-1/GIP: tiền sử ung thư tuyến giáp thể tủy hoặc MEN 2, viêm tụy, liệt dạ dày nặng, thai kỳ và kế hoạch có thai',
      'Phẫu thuật chuyển hóa cần đánh giá đa chuyên khoa và theo dõi dinh dưỡng suốt đời; BMI đủ mốc không tự nó là chỉ định'
    ];
    if (bmi < 18.5) return ket({
      nghia: 'BMI ' + vn(bmi) + ' kg/m² là thiếu cân' + (bmi < 16 ? ', và dưới 16 thì suy dinh dưỡng nặng cùng nguy cơ hội chứng nuôi ăn lại phải vào đầu danh sách' : '') + '. Ở người trưởng thành Việt Nam, gầy không giải thích được thường là một triệu chứng chứ không phải một thể trạng.',
      khong: khong,
      ngay: [
        'Hỏi sụt cân bao nhiêu trong bao lâu, ăn uống, tiêu hóa, sốt, ho, mồ hôi đêm, run tay hồi hộp, rượu, thuốc và tâm trạng',
        bmi < 16
          ? 'Nuôi ăn lại từ từ có kiểm soát, bổ sung thiamine trước glucose, và theo dõi phosphat/kali/magnesi trong những ngày đầu; cho ăn no ngay là cách gây hại kinh điển'
          : 'Đánh giá dinh dưỡng và khối cơ, vì BMI thấp kèm yếu cơ là suy mòn chứ không chỉ là nhẹ cân',
        capCuu
      ],
      tiep: [
        'Công thức máu, CRP, chức năng gan thận, TSH, đường huyết, HIV và lao theo bệnh cảnh, xét nghiệm phân và nội soi khi có dấu hiệu tiêu hóa',
        'Hội chẩn dinh dưỡng, và tầm soát ung thư theo tuổi/triệu chứng khi sụt cân không chủ ý trên 5% trong 6–12 tháng'
      ],
      moc: 'Cân lại trong 2–4 tuần; sụt cân tiếp tục dù đã ăn đủ là lý do leo thang thăm dò, không phải hẹn lại ba tháng.',
      loaiTru: ['Phù, cổ trướng hay thai kỳ làm BMI nói dối theo hướng ngược lại', 'Rối loạn ăn uống: cân nặng chỉ là một mảnh, điện giải và điện tâm đồ mới nói mức nguy hiểm'],
      nguon: nguon
    });
    if (bmi < 23) return ket({
      nghia: 'BMI ' + vn(bmi) + ' kg/m² nằm trong khoảng bình thường của cả hệ châu Á – Thái Bình Dương lẫn quốc tế. Rủi ro chuyển hóa ở đây quyết định bởi vòng eo, vận động và gen nhiều hơn bởi con số này.',
      khong: khong,
      ngay: [
        'Đo vòng eo một lần cho biết, nhất là khi BMI sát 23 hoặc có tiền sử gia đình đái tháo đường',
        'Giữ vận động và khối cơ; tăng đều hơn 1–1,5 kg mỗi năm trong nhiều năm là tín hiệu đáng bàn kể cả khi BMI còn bình thường',
        capCuu
      ],
      tiep: ['Sàng lọc đường huyết và mỡ máu theo tuổi và yếu tố nguy cơ, không theo BMI đơn độc'],
      moc: 'Cân và vòng eo ít nhất hằng năm theo ADA 2026.',
      loaiTru: ['Người châu Á mắc đái tháo đường ở BMI thấp hơn người châu Âu, nên BMI bình thường không khép lại câu hỏi sàng lọc'],
      nguon: nguon
    });
    if (bmi < 25) return ket({
      nghia: 'BMI ' + vn(bmi) + ' kg/m² là thừa cân theo ngưỡng châu Á (23–24,9), dù hệ quốc tế vẫn gọi nó là bình thường. Với người Việt Nam, cách đọc châu Á gần sự thật chuyển hóa hơn, và đây là lúc can thiệp rẻ nhất.',
      khong: khong,
      ngay: [
        'Đo vòng eo và huyết áp ngay trong lần khám này; vòng eo ' + (nu ? '≥80 cm ở nữ' : '≥90 cm ở nam') + ' kèm BMI này đã là béo trung tâm đáng điều trị',
        'BMI từ 23 kèm một yếu tố nguy cơ đã đủ lý do xét nghiệm đường huyết theo ADA, không cần chờ triệu chứng',
        'Mục tiêu thực tế là chặn tăng cân rồi giảm 5–7% nếu có rối loạn chuyển hóa; giảm chừng đó đã cải thiện đường huyết và huyết áp đo được'
      ],
      tiep: ['HbA1c hoặc glucose đói, mỡ máu, men gan và siêu âm gan khi nghi gan nhiễm mỡ, uACR nếu tăng huyết áp hay đái tháo đường'],
      moc: 'Đánh giá lại cân nặng và vòng eo sau 3 tháng can thiệp lối sống, xét nghiệm lại đường huyết theo kết quả đầu.',
      loaiTru: ['Cơ bắp nhiều có thể đẩy BMI qua 23 mà không thừa mỡ; vòng eo phân xử được chuyện đó trong mười giây'],
      nguon: nguon
    });
    if (bmi < 30) return ket({
      nghia: 'BMI ' + vn(bmi) + ' kg/m² là béo phì độ I theo hệ châu Á (25–29,9) và thừa cân theo hệ quốc tế. Ghi rõ hệ bạn dùng trong hồ sơ, vì cùng một người sẽ mang hai nhãn khác nhau ở hai nơi.',
      khong: khong,
      ngay: [
        'Điều trị béo phì như một bệnh mạn chứ không như một lời khuyên: dinh dưỡng, vận động và hành vi có cấu trúc, với mục tiêu giảm ít nhất 5–7% và trên 10% khi có biến chứng',
        'ADA 2026 để thuốc béo phì vào ngay từ đầu ở người đã có hoặc nguy cơ cao bệnh liên quan béo phì, chọn thuốc theo bệnh đi kèm (đái tháo đường, gan nhiễm mỡ, ngưng thở khi ngủ, tim mạch) chứ không theo quảng cáo',
        'Rà soát thuốc gây tăng cân đang dùng — chống loạn thần, corticoid, một số chống trầm cảm, insulin và sulfonylurea — và đổi khi đổi được',
        capCuu
      ],
      tiep: [
        'HbA1c, mỡ máu, men gan và đánh giá xơ hóa gan, huyết áp, tầm soát ngưng thở khi ngủ khi ngáy to hoặc buồn ngủ ban ngày',
        'TSH khi lâm sàng gợi ý, và hỏi đau khớp, trào ngược, kinh nguyệt/vô sinh, tâm trạng'
      ],
      moc: 'Cân mỗi tháng trong giai đoạn điều trị tích cực; thuốc béo phì giảm dưới 5% sau 3 tháng ở liều duy trì là lý do đổi chiến lược. Ngừng thuốc thường làm cân quay lại trong một năm, nên bàn chuyện dài hạn ngay từ đầu.',
      loaiTru: loaiGLP, nguon: nguon
    });
    return ket({
      nghia: 'BMI ' + vn(bmi) + ' kg/m² là béo phì độ II theo hệ châu Á và béo phì ở cả hai hệ. Ở mức này, biến chứng — đái tháo đường, ngưng thở khi ngủ, gan nhiễm mỡ có xơ hóa, suy tim, thoái hóa khớp — nên được chủ động tìm thay vì chờ chúng tự trình diện.',
      khong: khong,
      ngay: [
        'Kết hợp lối sống có cấu trúc với thuốc béo phì ngay từ đầu nếu không chống chỉ định; mục tiêu trên 10% cân nặng khi có biến chứng, và giảm càng nhiều càng có lợi cho phần lớn biến chứng',
        'Có đái tháo đường típ 2 thì ADA 2026 nói cân nhắc phẫu thuật chuyển hóa từ BMI ≥30 ở người đủ điều kiện phẫu thuật (ADA dùng ≥27,5 cho người Mỹ gốc Á; đó là ngưỡng của ADA, không phải quy định Việt Nam, nên quyết định thuộc hội chẩn đa chuyên khoa tại cơ sở)',
        'Tầm soát và điều trị ngưng thở khi ngủ, vì CPAP đổi huyết áp, đường huyết và an toàn gây mê',
        capCuu + '. Thêm vào đó: đường thở khó, tư thế dốc đầu khi đặt ống, và liều kháng sinh/chống đông hay bị thiếu ở người béo phì nặng'
      ],
      tiep: [
        'HbA1c, mỡ máu, gan và xơ hóa gan, thận và uACR, điện tâm đồ, đo đa ký giấc ngủ khi nghi ngưng thở',
        'Hội chẩn nội tiết, dinh dưỡng, và ngoại khoa chuyển hóa khi người bệnh quan tâm hoặc biến chứng đã nặng'
      ],
      moc: 'Theo dõi cân nặng ít nhất mỗi 3 tháng trong điều trị tích cực (ADA 2026), và sàng lọc thiếu vi chất khi giảm cân nhanh hoặc trên 20%.',
      loaiTru: loaiGLP.concat(['Giảm cân nhanh làm tăng sỏi mật và mất cơ; protein đủ và tập kháng lực là một phần của đơn thuốc, không phải phần phụ']),
      nguon: nguon
    });
  };

  /* ---- Đường huyết & HbA1c: quy đổi, chiến lược theo bối cảnh ---- */
  CHIEN_LUOC['glucose'] = function (s, r) {
    if (!s) return null;
    var g = so(s.glu), a = so(s.a1c);
    if (g === null && a === null) return null;
    var nguon = 'ADA Standards of Care 2026; ADAG 2008 cho eAG; đồng thuận ADA/EASD 2024 khi nghi DKA/HHS';
    var khong = 'Đây là thang quy đổi nên nó không có mức nguy cơ của riêng mình. Ô nhập cũng không hỏi đói hay sau ăn, máu mao mạch hay tĩnh mạch, nên một con số glucose ở đây không tự chẩn đoán được đái tháo đường; còn eAG là hồi quy trên quần thể và lệch đáng kể ở từng người.';

    if (g !== null && g < 3.9) return ket({
      nghia: 'Đường huyết ' + vn(g) + ' mmol/L (' + Math.round(g * 18.018) + ' mg/dL) là hạ đường huyết ' + (g < 3.0 ? 'mức 2, mức có ý nghĩa lâm sàng mà triệu chứng thần kinh bắt đầu' : 'mức 1, mức cảnh báo để xử trí trước khi nó sâu hơn') + '. Mức 3 không có ngưỡng số: đó là biến cố nặng cần người khác giúp, bất kể máy đo ra bao nhiêu.',
      khong: khong + ' Con số cũng không nói vì sao nó tụt, mà nguyên nhân mới quyết định người bệnh có tụt lại lúc 2 giờ sáng không.',
      ngay: [
        'Tỉnh và nuốt an toàn: 15 g carbohydrate tác dụng nhanh (viên/gel glucose tốt nhất), đo lại sau 15 phút, lặp lại nếu còn dưới 3,9 mmol/L, rồi ăn bữa phụ có tinh bột và đạm khi đã lên',
        'Không nuốt an toàn, co giật hay hôn mê: không đổ gì vào miệng. Glucose tĩnh mạch theo phác đồ cơ sở, hoặc glucagon 1 mg tiêm bắp/dưới da (3 mg xịt mũi nếu có) khi chưa có đường truyền',
        'Dừng hoặc giảm insulin đang truyền, và trong bệnh cảnh nghi đột quỵ thì chấm lại thần kinh sau khi đường huyết đã lên — hạ đường huyết giả đột quỵ rất thuyết phục',
        'Tìm thuốc thủ phạm ngay: insulin loại gì liều nào lúc nào, sulfonylurea, rượu, bỏ bữa, suy thận mới, nhiễm khuẩn'
      ],
      tiep: [
        'Sulfonylurea và insulin tác dụng dài gây hạ tái diễn nhiều giờ tới nhiều ngày: truyền glucose, theo dõi tại viện, và hội chẩn nội tiết/độc chất về octreotide khi sulfonylurea cứ kéo đường huyết xuống',
        'Chức năng thận, gan, cortisol khi hạ đường huyết không giải thích được; ở người không đái tháo đường, lấy máu trong cơn (glucose, insulin, C-peptide, β-hydroxybutyrate, sàng lọc sulfonylurea) trước khi truyền glucose nếu làm được mà không chậm xử trí',
        a !== null ? 'HbA1c ' + vn(a) + '% đi kèm giúp biết đây là kiểm soát quá chặt mạn tính hay một tai nạn đơn lẻ; HbA1c thấp kèm hạ đường huyết là lý do nới mục tiêu' : 'HbA1c và rà soát mục tiêu cá thể hóa trước khi ra viện'
      ],
      moc: 'Đo lại mỗi 15 phút cho tới khi trên 3,9 mmol/L ổn định. Sulfonylurea cần theo dõi ít nhất 24 giờ sau lần hạ cuối, dài hơn với thuốc bán thải dài hay suy thận.',
      loaiTru: [
        'Glucagon kém hiệu quả khi dự trữ glycogen cạn (rượu mạn, suy dinh dưỡng, hạ kéo dài) và hay gây nôn khi tỉnh lại',
        'Máy đo mao mạch sai ở sốc, phù nặng, thiếu máu nặng hay đầu chi lạnh; lâm sàng không khớp thì lấy máu tĩnh mạch nhưng đừng chờ nó mới điều trị',
        'Đừng lái xe và đừng cho ra viện chỉ vì một con số đã đẹp lại'
      ],
      nguon: nguon
    });

    if (s.ctx === 'acute') {
      var cao = g !== null && g >= 13.9, ratCao = g !== null && g >= 33.3;
      return ket({
        nghia: g === null
          ? 'Trong bệnh cấp, HbA1c ' + vn(a) + '% chỉ trả lời một câu: tăng đường huyết này đã có từ trước hay mới xuất hiện cùng bệnh cấp. Nó không quyết định insulin hôm nay.'
          : 'Đường huyết ' + vn(g) + ' mmol/L (' + Math.round(g * 18.018) + ' mg/dL) trong bệnh cấp' + (ratCao ? ' đã vào vùng glucose của HHS (≥33,3 mmol/L), nên thẩm thấu và tri giác là chuyện của giờ này' : cao ? ' đủ cao để phải loại trừ DKA/HHS trước khi gọi nó là tăng đường huyết do stress' : ' chưa tự nó là cấp cứu chuyển hóa, nhưng bệnh cấp đi kèm mới là thứ quyết định') + '.' + (a !== null ? ' HbA1c ' + vn(a) + '% cho biết phần mạn tính của câu chuyện.' : ''),
        khong: khong + ' Glucose cũng không phân được DKA với HHS hay với stress: ceton máu, khí máu và thẩm thấu mới làm việc đó, và DKA do SGLT2i có thể có glucose gần bình thường.',
        ngay: (cao || ratCao) ? [
          'Đo ceton máu (β-hydroxybutyrate), khí máu, điện giải gồm kali, chức năng thận và thẩm thấu ngay; dùng thang thẩm thấu & anion gap của app để đi tiếp trình tự dịch – kali – insulin',
          'Bù dịch đẳng trương hoặc cân bằng trước insulin khi mất dịch rõ, và biết kali trước khi insulin chạy',
          'Tìm yếu tố thúc đẩy: nhiễm khuẩn, nhồi máu cơ tim, đột quỵ, bỏ insulin, corticoid, SGLT2i, viêm tụy',
          'Tạm dừng SGLT2i và metformin trong bệnh cấp nặng, mất dịch hoặc suy thận cấp'
        ] : [
          'Điều trị bệnh cấp là chính; đường huyết theo dõi theo phác đồ nội viện thay vì đuổi theo từng con số',
          'ADA 2026: bắt đầu hoặc tăng insulin khi đường huyết dai dẳng ≥10,0 mmol/L (180 mg/dL) ở hai lần đo trong 24 giờ; đích 7,8–10,0 mmol/L cho phần lớn người bệnh nặng và 5,6–10,0 cho người không nặng nếu đạt được mà không hạ đường huyết',
          'Bệnh cấp kèm buồn nôn, đau bụng, thở nhanh sâu hay đang dùng SGLT2i: đo ceton kể cả khi glucose không cao'
        ],
        tiep: [
          'HbA1c nếu chưa có trong 3 tháng qua, nhưng đọc nó dè dặt khi thiếu máu, mới truyền máu, suy thận hay thai kỳ',
          'Điện giải, thận, khí máu và ceton theo diễn biến; điện tâm đồ khi kali bất thường',
          'Kế hoạch insulin khi ăn lại được và khi ra viện, vì phác đồ trượt thang đơn độc là cách kiểm soát kém nhất'
        ],
        moc: 'Đường huyết mao mạch mỗi 1 giờ khi truyền insulin tĩnh mạch, mỗi 4–6 giờ khi ổn định và không ăn. Đích chặt kiểu 4,4–6,1 mmol/L ở ICU đã cho thấy tăng tử vong, đừng quay lại đó.',
        loaiTru: [
          'Insulin truyền mà không biết kali và không có lịch đo đường huyết là một tai nạn đang chờ',
          'Corticoid, nuôi dưỡng tĩnh mạch và thuốc vận mạch đều đẩy glucose; chỉnh insulin theo chúng thay vì ngạc nhiên mỗi sáng'
        ],
        nguon: nguon
      });
    }

    /* Glucose cao ngoai boi canh cap cuu van phai loai tru DKA/HHS truoc.
       Truoc day nhanh nay khong ton tai, nen nguoi da co dai thao duong voi
       glucose 18 mmol/L ma khong nhap HbA1c chi nhan duoc loi khuyen theo
       doi nhe nhang, va HbA1c co mat thi no che luon con so glucose. */
    if (g !== null && g >= 13.9) return ket({
      nghia: 'Đường huyết ' + vn(g) + ' mmol/L (' + Math.round(g * 18.018) + ' mg/dL)' + (g >= 33.3 ? ' đã vào vùng glucose của HHS (≥33,3 mmol/L)' : ' đủ cao để khủng hoảng tăng đường huyết phải được loại trừ trước khi bàn kiểm soát dài hạn') + (s.ctx === 'dm' ? ' ở người đã có đái tháo đường' : ' ở người chưa được chẩn đoán') + '.' + (a !== null ? ' HbA1c ' + vn(a) + '% kể phần mạn tính, nhưng nó không trả lời được hôm nay có ceton hay toan hay không.' : ' Chưa có HbA1c cũng không làm con số này bớt cần xử trí.'),
      khong: khong + ' Glucose một mình không phân được DKA với HHS hay với tăng đường huyết đơn thuần: ceton máu, khí máu, kali và thẩm thấu mới làm việc đó.',
      ngay: [
        'Đo ceton máu (β-hydroxybutyrate) ngay trong lần khám này, nhất là khi có buồn nôn, nôn, đau bụng, thở nhanh sâu, khát tiểu nhiều, sụt cân, bệnh cấp đi kèm hoặc đang dùng SGLT2i',
        'Ceton ≥3,0 mmol/L, tri giác thay đổi, mất dịch rõ hay glucose từ 33,3 mmol/L: lấy điện giải gồm kali, chức năng thận, khí máu và thẩm thấu, rồi đi theo thang thẩm thấu & anion gap của app cho trình tự dịch – kali – insulin',
        'Bù dịch uống nếu uống được và không nôn, tĩnh mạch khi mất dịch rõ; biết kali trước khi cho insulin liều điều trị',
        'Tìm yếu tố thúc đẩy: nhiễm khuẩn, bỏ hoặc thiếu insulin, bơm hỏng, corticoid, nhồi máu cơ tim, viêm tụy, rượu. Tạm dừng SGLT2i và metformin khi bệnh cấp nặng hay mất dịch',
        a === null && s.ctx === 'dm'
          ? 'Ceton thấp và người bệnh khỏe thì đây là lúc chỉnh phác đồ và lấy HbA1c, chứ không phải lúc hẹn lại vài tháng với một con số như thế này'
          : 'Ceton thấp và không toan thì quay về việc dài hạn: ' + (s.ctx === 'dm' ? 'chỉnh phác đồ theo HbA1c, tim, thận và cân nặng' : 'xác nhận chẩn đoán bằng hai kết quả bất thường, trừ khi triệu chứng tăng đường huyết rõ kèm glucose bất kỳ ≥11,1 mmol/L')
      ],
      tiep: [
        'Điện giải, thận và khí máu khi ceton tăng hoặc lâm sàng không yên tâm; điện tâm đồ khi kali bất thường',
        a !== null ? 'eGFR, uACR, mắt và bàn chân theo lịch một khi giai đoạn cấp đã qua' : 'HbA1c, eGFR và uACR để biết đây là tai nạn đơn lẻ hay nhiều tháng kiểm soát kém',
        'Dặn quy tắc ngày ốm và cách đo ceton tại nhà nếu người bệnh dùng insulin hoặc SGLT2i'
      ],
      moc: 'Đo lại glucose và ceton trong vài giờ nếu ceton tăng hoặc còn triệu chứng; khủng hoảng tăng đường huyết thường lộ diện dần trong ngày chứ không đứng yên ở lần đo đầu.',
      loaiTru: [
        'Insulin liều đuổi theo con số mà không biết kali, ceton và thể tích là cách gây hạ kali và hạ đường huyết muộn',
        'Ceton niệu âm tính sớm không loại trừ DKA bằng ceton máu; khi nghi ngờ thì đo β-hydroxybutyrate'
      ],
      nguon: nguon
    });

    if (s.ctx === 'undx') {
      if (a === null) return ket({
        nghia: 'Một glucose ' + vn(g) + ' mmol/L không rõ đói hay bất kỳ thì chỉ là một gợi ý. ADA chẩn đoán bằng glucose đói ≥7,0 mmol/L, glucose 2 giờ sau 75 g ≥11,1, HbA1c ≥6,5%, hoặc glucose bất kỳ ≥11,1 kèm triệu chứng tăng đường huyết kinh điển.',
        khong: khong,
        ngay: [
          g >= 11.1
            ? 'Con số này đủ cao để làm xét nghiệm chẩn đoán đúng cách ngay, và hỏi khát, tiểu nhiều, sụt cân, nhìn mờ, nhiễm khuẩn tái diễn'
            : 'Hẹn xét nghiệm chẩn đoán đúng cách nếu người này có chỉ định sàng lọc: từ 35 tuổi, hoặc BMI từ 23 ở người châu Á kèm một yếu tố nguy cơ',
          'Đừng dán nhãn đái tháo đường lên hồ sơ từ một lần đo mao mạch'
        ],
        tiep: ['HbA1c cộng glucose đói trên cùng một mẫu là cách xác nhận gọn nhất; OGTT nhạy nhất khi nghi rối loạn dung nạp mà hai xét nghiệm kia còn bình thường'],
        moc: 'Sàng lọc lại sau 3 năm nếu bình thường, hằng năm nếu tiền đái tháo đường.',
        loaiTru: ['Bệnh cấp, corticoid và stress làm glucose tăng tạm thời; chẩn đoán để dành cho lúc ổn định trừ khi triệu chứng rõ'],
        nguon: nguon
      });
      if (a < 5.7) return ket({
        nghia: 'HbA1c ' + vn(a) + '% dưới vùng tiền đái tháo đường của ADA 2026. Tin tốt thật, nhưng HbA1c bỏ sót một phần rối loạn glucose đói và sau ăn, nhất là ở người châu Á gầy.',
        khong: khong,
        ngay: ['Không cần thuốc; giữ cân nặng, vận động và giấc ngủ, và bàn nguy cơ thật của người này thay vì chỉ chúc mừng con số'],
        tiep: ['OGTT nếu nguy cơ cao mà HbA1c bình thường — tiền sử đái tháo đường thai kỳ, PCOS, gia đình mạnh — vì đó là xét nghiệm nhạy nhất'],
        moc: 'Sàng lọc lại sau 3 năm, sớm hơn nếu cân nặng hay yếu tố nguy cơ đổi.',
        loaiTru: ['Thiếu máu thiếu sắt đẩy HbA1c lên, tan máu và truyền máu gần đây kéo nó xuống; con số không khớp lâm sàng thì đừng tin nó'],
        nguon: nguon
      });
      if (a < 6.5) return ket({
        nghia: 'HbA1c ' + vn(a) + '% là tiền đái tháo đường (5,7–6,4%). Đây là giai đoạn can thiệp còn đổi được kết cục thật: chương trình lối sống có cấu trúc giảm tiến triển thành đái tháo đường rõ rệt, và giảm 5–7% cân nặng là mục tiêu đã được thử nghiệm.',
        khong: khong,
        ngay: [
          'Giới thiệu chương trình thay đổi lối sống có cấu trúc nếu cơ sở có, với mục tiêu giảm 5–7% cân nặng và vận động ít nhất 150 phút mỗi tuần',
          'Điều trị huyết áp và mỡ máu theo nguy cơ tim mạch, vì người tiền đái tháo đường hay chết vì tim mạch trước khi kịp thành đái tháo đường',
          'Metformin không phải cho mọi người: ADA cân nhắc ở nguy cơ tiến triển cao, như BMI cao, tuổi dưới 60, HbA1c đang leo dù đã thay đổi lối sống, hoặc tiền sử đái tháo đường thai kỳ'
        ],
        tiep: ['Huyết áp, mỡ máu, men gan/gan nhiễm mỡ, uACR khi tăng huyết áp, và tầm soát ngưng thở khi ngủ khi béo phì'],
        moc: 'Xét nghiệm lại đường huyết ít nhất hằng năm, sớm hơn nếu triệu chứng hay tăng cân.',
        loaiTru: ['Metformin: eGFR thấp, nguy cơ nhiễm toan lactic, thiếu B12 khi dùng dài; và nó không thay được chương trình lối sống'],
        nguon: nguon
      });
      return ket({
        nghia: 'HbA1c ' + vn(a) + '% đã qua ngưỡng chẩn đoán 6,5%. Việc còn lại là xác nhận cho đúng rồi mới dựng kế hoạch, vì nhãn đái tháo đường đi theo người bệnh suốt đời.',
        khong: khong,
        ngay: [
          'Chẩn đoán cần hai kết quả bất thường — hai xét nghiệm khác nhau trên cùng mẫu, hoặc hai mẫu — trừ khi có triệu chứng tăng đường huyết rõ kèm glucose bất kỳ ≥11,1 mmol/L',
          a >= 10
            ? 'HbA1c từ 10% hoặc glucose ≥16,7 mmol/L, hoặc triệu chứng dị hóa như sụt cân và khát tiểu nhiều: ADA khuyên xét insulin ngay từ đầu, và đo ceton để loại trừ DKA'
            : 'Bắt đầu lối sống có cấu trúc và bàn thuốc đầu tay theo tim, thận và cân nặng chứ không chỉ theo HbA1c',
          'Hỏi triệu chứng dị hóa, tiền sử ceton và tốc độ khởi phát; người gầy, khởi phát nhanh hoặc từng DKA cần nghĩ tới típ 1'
        ],
        tiep: [
          'eGFR và uACR, mỡ máu, huyết áp, soi đáy mắt, khám bàn chân và thần kinh ngoại biên ngay lúc chẩn đoán típ 2',
          'Kháng thể tự miễn và C-peptide khi kiểu hình không giống típ 2',
          'SCORE2-Diabetes của app để đặt mục tiêu LDL-C và huyết áp'
        ],
        moc: 'HbA1c lại sau 3 tháng điều trị; mắt, thận và bàn chân theo lịch hằng năm kể từ chẩn đoán.',
        loaiTru: ['Thiếu máu, bệnh hemoglobin, suy thận, thai kỳ và truyền máu gần đây đều làm HbA1c lệch; khi đó chẩn đoán bằng glucose'],
        nguon: nguon
      });
    }

    /* Đã có đái tháo đường */
    if (a === null) return ket({
      nghia: 'Glucose ' + vn(g) + ' mmol/L là một khung hình, không phải bộ phim. ADA nhắm glucose đói/trước ăn 4,4–7,2 mmol/L và đỉnh sau ăn dưới 10,0 cho nhiều người lớn, nhưng đích thật của người này phụ thuộc tuổi, bệnh đi kèm và nguy cơ hạ đường huyết.',
      khong: khong,
      ngay: [
        g >= 13.9
          ? 'Mức này kèm bệnh cấp, buồn nôn hay đau bụng thì đo ceton máu và khí máu trước khi chỉnh thuốc uống'
          : 'Đọc con số cùng thời điểm đo, bữa ăn, thuốc và vận động; chỉnh thuốc theo mẫu hình nhiều ngày chứ không theo một lần đo',
        'Hỏi hạ đường huyết trong tháng qua, vì một HbA1c đẹp mua bằng những cơn hạ là một món hời giả'
      ],
      tiep: ['HbA1c nếu quá 3 tháng, và cân nhắc cảm biến đường huyết liên tục khi dùng insulin hoặc hạ đường huyết không nhận biết được'],
      moc: 'HbA1c mỗi 3 tháng khi chưa tới đích hoặc mới đổi thuốc, mỗi 6 tháng khi ổn định.',
      loaiTru: ['Máy đo mao mạch và que thử hết hạn hay bảo quản nóng ẩm cho số sai lặng lẽ'],
      nguon: nguon
    });
    var muc = 'Mục tiêu ADA 2026 là cá thể hóa: dưới 7% cho nhiều người lớn, dưới 6,5% nếu đạt được mà không hạ đường huyết đáng kể, và dưới 8% khi suy yếu, nhiều bệnh đồng mắc hay kỳ vọng sống hạn chế';
    if (a < 6.5) return ket({
      nghia: 'HbA1c ' + vn(a) + '% dưới cả mục tiêu chặt nhất mà ADA thường bàn. Câu hỏi ở đây không phải hạ thêm được không, mà là cái giá đã trả bằng hạ đường huyết và gánh nặng thuốc có đáng không.',
      khong: khong,
      ngay: [
        muc,
        'Đang dùng insulin hoặc sulfonylurea mà HbA1c ở mức này: chủ động hỏi hạ đường huyết, kể cả hạ đêm và hạ không triệu chứng, rồi giảm liều nếu có',
        'Dồn sức sang huyết áp, LDL-C, thận và cân nặng, nơi lợi ích còn lại lớn hơn nhiều so với 0,3% HbA1c nữa'
      ],
      tiep: ['Cảm biến đường huyết liên tục khi nghi hạ không nhận biết', 'eGFR, uACR, mắt và bàn chân đúng lịch kể cả khi đường huyết đẹp'],
      moc: 'HbA1c mỗi 6 tháng khi ổn định.',
      loaiTru: ['Người già suy yếu, sa sút trí tuệ hay nhiều bệnh đồng mắc: HbA1c dưới 6,5% trên insulin thường là quá chặt, không phải thành tích'],
      nguon: nguon
    });
    if (a < 7) return ket({
      nghia: 'HbA1c ' + vn(a) + '% đạt mục tiêu dưới 7% của phần lớn người lớn. Việc đáng làm bây giờ là giữ nó ở đó bằng cách ít hạ đường huyết nhất và bảo vệ tim thận.',
      khong: khong,
      ngay: [
        muc,
        'Rà soát thuốc theo tim, thận và cân nặng: SGLT2i và GLP-1 RA có chỉ định riêng bất kể HbA1c đã đẹp',
        'Kiểm tra huyết áp và LDL-C so với mục tiêu theo SCORE2-Diabetes'
      ],
      tiep: ['eGFR/uACR, mắt, bàn chân và mỡ máu đúng lịch'],
      moc: 'HbA1c mỗi 6 tháng khi ổn định, 3 tháng sau mỗi lần đổi thuốc.',
      loaiTru: ['Đừng thêm thuốc hạ đường huyết chỉ để làm đẹp thêm một con số đã tới đích'],
      nguon: nguon
    });
    if (a < 8) return ket({
      nghia: 'HbA1c ' + vn(a) + '% trên mục tiêu 7% của phần lớn người lớn, nhưng có thể đúng đích cho người suy yếu hoặc nhiều bệnh đồng mắc. Quyết định nằm ở người bệnh trước mặt, không nằm ở bảng.',
      khong: khong,
      ngay: [
        muc,
        'Nếu đích của người này là dưới 7%: kiểm tra tuân thủ, kỹ thuật tiêm, chỗ tiêm chai cứng, corticoid và bệnh đi kèm trước khi thêm thuốc',
        'Chọn thuốc thêm theo tim, thận, cân nặng và nguy cơ hạ đường huyết; tránh chồng sulfonylurea lên một người đã hay hạ'
      ],
      tiep: ['eGFR trước khi chọn thuốc, uACR, mắt và bàn chân', 'Hỏi chi phí và khả năng tiếp cận thuốc thật, vì đơn thuốc không mua được thì HbA1c nào cũng vậy'],
      moc: 'HbA1c lại sau 3 tháng; chưa tới đích thì chỉnh tiếp thay vì chờ một năm.',
      loaiTru: ['Suy yếu, sa sút trí tuệ, kỳ vọng sống ngắn: nới đích và đơn giản hóa phác đồ là điều trị đúng, không phải buông xuôi'],
      nguon: nguon
    });
    return ket({
      nghia: 'HbA1c ' + vn(a) + '% là kiểm soát kém' + (a >= 10 ? ', và từ 10% trở lên ADA khuyên xét insulin ngay, nhất là khi có sụt cân, khát tiểu nhiều hay ceton' : '') + '. Ở mức này, trì hoãn chỉnh thuốc thêm vài tháng là thứ gây hại nhiều nhất, thường hơn cả lựa chọn phân tử nào.',
      khong: khong,
      ngay: [
        'Đo ceton và hỏi triệu chứng dị hóa khi HbA1c rất cao, sụt cân hay bệnh cấp đi kèm',
        a >= 10
          ? 'Xét insulin nền ngay, có thể tạm thời, trong lúc dựng lại phác đồ dài hạn; đừng để nỗi sợ kim tiêm quyết định thay lâm sàng mà không bàn kỹ'
          : 'Thêm hoặc đổi thuốc ngay trong lần khám này, ưu tiên nhóm có lợi tim thận và ít hạ đường huyết khi phù hợp',
        'Tìm lý do thật: không mua được thuốc, sợ hạ đường huyết, trầm cảm, đau, nhiễm khuẩn mạn, corticoid, hay một chẩn đoán típ 1 bị gọi nhầm là típ 2'
      ],
      tiep: [
        'eGFR, uACR, mắt, bàn chân, mỡ máu và huyết áp; kiểm soát kém kéo dài hiếm khi đi một mình',
        'Giáo dục đái tháo đường, dinh dưỡng và hỗ trợ tâm lý; hội chẩn nội tiết khi phác đồ đã phức tạp hoặc nghi típ 1'
      ],
      moc: 'Liên lạc lại trong 2–4 tuần để chỉnh liều, HbA1c sau 3 tháng. Hạ HbA1c quá nhanh ở người bệnh võng mạc nặng có thể làm mắt xấu tạm thời, nên soi mắt song song.',
      loaiTru: ['Suy thận nặng đổi gần như mọi lựa chọn thuốc; kiểm eGFR trước khi kê', 'Thai kỳ: mục tiêu và thuốc khác hẳn, chuyển chuyên khoa'],
      nguon: nguon
    });
  };

  /* ---- Natri hiệu chỉnh: trương lực thật sau con số natri thấp giả ---- */
  CHIEN_LUOC['corr_na'] = function (s, r) {
    var na = so(s && s.na), g = so(s && s.glu);
    if (na === null || g === null) return null;
    var d = Math.max(0, (g - 5.55) / 5.55);
    var kz = na + 1.6 * d, hl = na + 2.4 * d;
    var chinh = g > 22.2 ? hl : kz;
    var nguon = 'Katz 1973; Hillier 1999; đồng thuận ADA/EASD 2024 về dịch trong DKA/HHS';
    var khong = 'Hai công thức bất đồng với nhau ngày càng nhiều khi glucose càng cao, nên đây là một ước lượng trương lực chứ không phải natri thật sẽ hiện ra sau điều trị. Nó cũng không chọn dịch truyền: huyết động, thẩm thấu, kali và diễn biến mới làm việc đó.';
    var theo = [
      'Theo dõi natri hiệu chỉnh theo thời gian chứ không chỉ natri đo được: natri đo được tăng lên khi glucose tụt là điều mong đợi, còn natri hiệu chỉnh tụt xuống nghĩa là đang thừa nước tự do',
      'Thẩm thấu hiệu quả, kali, khí máu và ceton máu để biết đây là DKA, HHS, thể hỗn hợp hay chỉ là tăng đường huyết'
    ];
    if (g <= 11.1) return ket({
      nghia: 'Glucose ' + vn(g) + ' mmol/L chưa cao đủ để hiệu chỉnh đổi được gì đáng kể: natri đo ' + vn(na) + ', hiệu chỉnh khoảng ' + vn(chinh) + ' mmol/L. Nếu natri bất thường ở đây, nó bất thường thật và cần cách tiếp cận rối loạn natri thông thường.',
      khong: khong,
      ngay: [
        'Đọc natri này như natri thật: đánh giá thể tích, thuốc (lợi tiểu thiazide, SSRI, carbamazepine), tuyến giáp và thượng thận khi hạ natri',
        'Tri giác giảm hoặc co giật kèm hạ natri nặng là cấp cứu riêng, xử trí theo phác đồ hạ natri chứ không theo trang này'
      ],
      tiep: ['Thẩm thấu máu và niệu, natri niệu, TSH và cortisol khi hạ natri chưa rõ nguyên nhân'],
      moc: 'Tốc độ sửa natri mạn tính có trần an toàn riêng (thường không quá 8–10 mmol/L trong 24 giờ ở người nguy cơ cao); đó là chuyện của phác đồ điện giải, không suy từ công thức hiệu chỉnh.',
      loaiTru: ['Tăng lipid hoặc paraprotein nặng gây hạ natri giả trên một số máy xét nghiệm; thẩm thấu đo được phân xử được'],
      nguon: nguon
    });
    if (chinh < 135) return ket({
      nghia: 'Natri đo ' + vn(na) + ' mmol/L, hiệu chỉnh theo glucose ' + vn(g) + ' mmol/L vẫn chỉ khoảng ' + vn(chinh) + ' mmol/L (Katz ' + vn(kz) + ', Hillier ' + vn(hl) + '). Nghĩa là ngoài phần loãng do glucose kéo nước ra, người này còn thiếu natri tương đối thật, thường vì nôn, lợi tiểu hoặc uống nước tự do quá nhiều trong lúc mất dịch.',
      khong: khong,
      ngay: [
        'Dịch đẳng trương hoặc dịch cân bằng là lựa chọn khởi đầu khi mất dịch; đây không phải lúc cho dịch nhược trương',
        'Điều trị khủng hoảng tăng đường huyết theo trình tự dịch – kali – insulin, và để natri tự leo lại khi glucose tụt',
        'Theo dõi tri giác sát: natri hiệu chỉnh thấp cộng sửa quá nhanh là bối cảnh của phù não, nhất là ở người trẻ'
      ],
      tiep: theo.concat(['Rà soát lợi tiểu, nôn tiêu chảy, suy thượng thận và suy giáp khi natri không leo lại như mong đợi']),
      moc: 'Điện giải mỗi 2–4 giờ trong giai đoạn đầu DKA/HHS; trong HHS, natri tụt không quá 10 mmol/L trong 24 giờ và thẩm thấu giảm 3–8 mOsm/kg mỗi giờ.',
      loaiTru: ['Đừng sửa natri bằng nước muối ưu trương chỉ vì con số hiệu chỉnh thấp, khi vấn đề chính là glucose và thể tích'],
      nguon: nguon
    });
    if (chinh <= 145) return ket({
      nghia: 'Natri đo ' + vn(na) + ' mmol/L' + (na < 135 ? ' trông thấp, nhưng' : ',') + ' hiệu chỉnh theo glucose ' + vn(g) + ' mmol/L thì khoảng ' + vn(chinh) + ' mmol/L (Katz ' + vn(kz) + ', Hillier ' + vn(hl) + '), tức trương lực nền gần bình thường.' + (na < 135 ? ' Phần lớn "hạ natri" ở đây là nước bị glucose kéo ra khỏi tế bào, và nó sẽ tự biến mất khi glucose tụt.' : ' Natri đo được sẽ còn leo lên khi glucose tụt, nên đừng ngạc nhiên và đừng đuổi theo nó.'),
      khong: khong,
      ngay: [
        'Đừng điều trị con số natri đo được; điều trị mất dịch, kali và glucose theo trình tự của DKA/HHS',
        'Dịch đẳng trương hoặc cân bằng trước; natri đo được tăng dần trong lúc điều trị là dấu hiệu đi đúng hướng, không phải lý do đổi sang dịch nhược trương',
        'ADA/EASD 2024: NaCl 0,45% chỉ khi thẩm thấu không giảm dù cân bằng dịch đã dương đủ và insulin đã hợp lý'
      ],
      tiep: theo,
      moc: 'Điện giải mỗi 2–4 giờ lúc đầu; tính lại natri hiệu chỉnh mỗi lần để thấy hướng đi.',
      loaiTru: ['Hạn chế nước hay lợi tiểu cho "hạ natri" này là điều trị một ảo ảnh trong khi người bệnh đang mất dịch thật'],
      nguon: nguon
    });
    return ket({
      nghia: 'Natri hiệu chỉnh khoảng ' + vn(chinh) + ' mmol/L (đo ' + vn(na) + ', glucose ' + vn(g) + ' mmol/L; Katz ' + vn(kz) + ', Hillier ' + vn(hl) + ') cho thấy thiếu nước tự do thật và nhiều, bị glucose cao che mất một phần. Đây là sinh lý của HHS hơn là của DKA đơn thuần, và tổng thiếu hụt dịch thường lớn hơn vẻ ngoài.',
      khong: khong,
      ngay: [
        'Vẫn bắt đầu bằng dịch đẳng trương hoặc cân bằng khi huyết động cần, vì tưới máu đi trước trương lực; dịch nhược trương là bước sau, khi thẩm thấu không giảm dù đã đủ dịch và insulin',
        'Sửa từ từ có chủ đích: thẩm thấu giảm 3–8 mOsm/kg mỗi giờ, glucose tụt không quá khoảng 5–6,7 mmol/L mỗi giờ trong HHS, natri tụt không quá 10 mmol/L trong 24 giờ',
        'Đánh giá tri giác, thận và nguy cơ huyết khối; HHS là trạng thái tăng đông và dự phòng huyết khối thuộc phác đồ thường quy nếu không chống chỉ định'
      ],
      tiep: theo.concat(['Chức năng thận, creatine kinase khi nghi tiêu cơ vân, và tìm nhiễm khuẩn thúc đẩy']),
      moc: 'Bù thiếu hụt dịch trong 24–48 giờ chứ không trong một ca trực; điện giải mỗi 2–4 giờ lúc đầu.',
      loaiTru: [
        'Hạ thẩm thấu quá nhanh gây phù não; đau đầu, nôn lại hay tri giác xấu đi trong lúc đang cải thiện là dấu hiệu phải dừng lại và gọi hồi sức',
        'Suy tim, suy thận và tuổi cao: bolus nhỏ hơn, đánh giá lại thường xuyên hơn, nhưng vẫn phải bù dịch'
      ],
      nguon: nguon
    });
  };

  /* ---- Thẩm thấu & anion gap: tách DKA, HHS, thể hỗn hợp ---- */
  CHIEN_LUOC['osm_ag'] = function (s, r) {
    var na = so(s && s.na), cl = so(s && s.cl), hco3 = so(s && s.hco3),
        g = so(s && s.glu), urea = so(s && s.urea), alb = so(s && s.alb);
    if ([na, cl, hco3, g, urea, alb].indexOf(null) >= 0) return null;
    var eff = 2 * na + g, osm = eff + urea;
    var ag = na - cl - hco3, cag = ag + 0.25 * (40 - alb);
    var hyper = eff > 300 || osm > 320;
    var toan = hco3 < 18, gapCao = cag > 16;
    var nguon = 'Đồng thuận ADA/EASD 2024 về khủng hoảng tăng đường huyết (Umpierrez); ADA 2026';
    var khong = 'Trang này không có pH, kali hay ceton máu, mà ba thứ đó mới chẩn đoán và mới cho phép bắt đầu insulin. Anion gap cũng không còn là tiêu chí hàng đầu của DKA từ đồng thuận 2024, và khoảng tham chiếu của nó phụ thuộc máy xét nghiệm.';
    var tieuChi = 'DKA cần đủ ba: glucose ≥11,1 mmol/L hoặc tiền sử đái tháo đường, β-hydroxybutyrate ≥3,0 mmol/L (hoặc ceton niệu ≥2+), và pH <7,3 và/hoặc HCO₃⁻ <18. HHS cần đủ bốn: glucose ≥33,3, thẩm thấu hiệu quả >300 hoặc toàn phần >320, β-hydroxybutyrate <3,0, pH ≥7,3 và HCO₃⁻ ≥15';
    function trinhTu(kieu) {
      return [
        '1) Dịch trước: NaCl 0,9% hoặc dịch cân bằng 500–1.000 mL/giờ trong 2–4 giờ đầu khi tim thận cho phép; bolus nhỏ khoảng 250 mL rồi đánh giá lại ở người già, suy tim hay suy thận. Bù thiếu hụt trong 24–48 giờ',
        '2) Kali trước insulin: K⁺ <3,5 mmol/L thì giữ insulin lại và bù kali khoảng 10–20 mmol/giờ có theo dõi điện tâm đồ cho tới khi trên 3,5; K⁺ 3,5–5,0 thì bắt đầu insulin và thêm 20–30 mmol kali mỗi lít dịch khi đã có nước tiểu; K⁺ >5,0 thì chưa bù, đo lại sau 2 giờ. Đích kali 4–5',
        kieu === 'hhs'
          ? '3) Insulin: HHS không ceton đáng kể dùng 0,05 đơn vị/kg/giờ tĩnh mạch, và một số phác đồ chờ tới khi glucose ngừng tụt bằng dịch đơn độc. Glucose tụt không quá khoảng 5–6,7 mmol/L mỗi giờ, thẩm thấu giảm 3–8 mOsm/kg mỗi giờ'
          : '3) Insulin: ' + (kieu === 'honhop' ? 'thể hỗn hợp điều trị như DKA, ' : '') + '0,1 đơn vị/kg/giờ tĩnh mạch tốc độ cố định, không cần bolus khi truyền được ngay. DKA nhẹ không biến chứng có thể dùng insulin nhanh dưới da ở nơi theo dõi được',
        '4) Glucose xuống dưới 13,9 mmol/L (250 mg/dL) thì thêm glucose 5–10% và giảm insulin còn 0,05 đơn vị/kg/giờ, chứ không tắt insulin: insulin là thuốc dọn ceton, glucose chỉ là thứ cho phép nó tiếp tục chạy'
      ];
    }
    var tiepChung = [
      'Ceton máu (β-hydroxybutyrate), khí máu tĩnh mạch hoặc động mạch, kali và điện tâm đồ, chức năng thận, phosphat và magnesi',
      'Tìm yếu tố thúc đẩy cho tới nơi: nhiễm khuẩn, nhồi máu cơ tim, đột quỵ, bỏ insulin, bơm insulin hỏng, corticoid, SGLT2i, viêm tụy, rượu',
      'Đường huyết mỗi giờ, điện giải và khí máu mỗi 2–4 giờ, cân bằng dịch và nước tiểu theo giờ'
    ];
    var loaiChung = [
      'Bicarbonate không thường quy; chỉ cân nhắc khi pH rất thấp (dưới khoảng 7,0) hoặc tăng kali đe dọa, theo hồi sức/nội tiết',
      'Tạm dừng SGLT2i và metformin; SGLT2i còn là thủ phạm kinh điển của DKA glucose không cao',
      'Chuyển insulin dưới da phải chồng lấp: insulin nền dưới da 1–2 giờ trước khi tắt truyền, và chỉ khi đã ăn được và khủng hoảng đã lui'
    ];

    /* ADA/EASD 2024 cho HHS HCO3 >=15, con DKA can pH <7,3 va/hoac HCO3 <18
       kem ceton >=3,0. Vay HCO3 15-17,9 voi anion gap binh thuong nam trong
       tieu chi HHS chu khong tu bien ca thanh the hon hop; chi HCO3 <15 hoac
       anion gap cao moi keo sang nhanh hon hop o day. */
    if (hyper && (hco3 < 15 || gapCao) && g >= 11.1) return ket({
      nghia: 'Thẩm thấu hiệu quả ' + vn(eff, 0) + ' mOsm/kg đã đạt tiêu chí HHS, nhưng HCO₃⁻ ' + vn(hco3) + ' mmol/L và anion gap hiệu chỉnh ' + vn(cag) + ' lại nói có toan chuyển hóa đi kèm. Thể hỗn hợp DKA–HHS không hiếm — hơn một phần ba số ca khủng hoảng tăng đường huyết mang nét của cả hai — và nó nguy hiểm hơn từng thể riêng lẻ.',
      khong: khong + ' ' + tieuChi + '.',
      ngay: trinhTu('honhop').concat([
        'Điều trị như DKA về insulin nhưng tôn trọng tốc độ của HHS về thẩm thấu và natri; hai yêu cầu đó gặp nhau ở việc theo dõi xét nghiệm dày chứ không ở một công thức',
        'Hội chẩn hồi sức và nội tiết sớm, dự phòng huyết khối nếu không chống chỉ định'
      ]),
      tiep: tiepChung,
      moc: 'DKA lui khi ceton <0,6 mmol/L kèm pH tĩnh mạch ≥7,3 hoặc HCO₃⁻ ≥18; HHS lui khi thẩm thấu <300, glucose <13,9 mmol/L, nước tiểu trên 0,5 mL/kg/giờ và tri giác cải thiện. Thể hỗn hợp phải đạt cả hai phía.',
      loaiTru: loaiChung.concat(['Tri giác xấu đi trong lúc xét nghiệm đang đẹp lên: nghĩ phù não và gọi hồi sức ngay']),
      nguon: nguon
    });

    if (hyper && g >= 33.3) return ket({
      nghia: 'Glucose ' + vn(g) + ' mmol/L với thẩm thấu hiệu quả ' + vn(eff, 0) + ' mOsm/kg (toàn phần ' + vn(osm, 0) + ') và HCO₃⁻ ' + vn(hco3) + ' mmol/L là bức tranh của HHS, chờ ceton và pH xác nhận phần còn lại.' + (hco3 < 18 ? ' HCO₃⁻ ở vùng 15–17,9 với anion gap hiệu chỉnh ' + vn(cag) + ' không cao vẫn nằm trong tiêu chí HHS của ADA/EASD 2024 (HCO₃⁻ ≥15, pH ≥7,3, β-hydroxybutyrate <3,0), nên app không tự gọi nó là thể hỗn hợp; ceton từ 3,0 hoặc pH dưới 7,3 mới lật ca này sang thể hỗn hợp.' : '') + ' Thiếu dịch ở HHS thường rất lớn và đã tích lũy nhiều ngày, nên sửa nó cũng tính bằng ngày.',
      khong: khong + ' ' + tieuChi + '.',
      ngay: trinhTu('hhs').concat([
        'Dự phòng huyết khối, chăm sóc điểm tì đè và bàn chân; HHS là trạng thái tăng đông ở một người thường đã già và nằm lâu',
        'Đừng đuổi glucose về bình thường trong một ca trực: đích giai đoạn đầu quanh 11,1–13,9 mmol/L'
      ]),
      tiep: tiepChung.concat(['Creatine kinase và chức năng thận sát, vì tiêu cơ vân và tổn thương thận cấp đi cùng HHS thường xuyên']),
      moc: 'Thẩm thấu giảm 3–8 mOsm/kg mỗi giờ, natri tụt không quá 10 mmol/L trong 24 giờ, thiếu hụt dịch bù trong 24–48 giờ. HHS lui khi thẩm thấu <300, glucose <13,9, nước tiểu tốt và tri giác cải thiện.',
      loaiTru: loaiChung.concat(['Dịch nhược trương ngay từ đầu, khi huyết động chưa vững, là cách sửa trương lực bằng cái giá của tưới máu']),
      nguon: nguon
    });

    if (hyper) return ket({
      nghia: 'Thẩm thấu đạt tiêu chí (' + vn(eff, 0) + ' hiệu quả, ' + vn(osm, 0) + ' toàn phần) nhưng glucose ' + vn(g) + ' mmol/L chưa tới vùng HHS. ' + (g >= 11.1 ? 'Glucose đã đóng góp thật vào thẩm thấu, nhưng chưa đủ để gọi là HHS, và phần còn lại đến từ natri hoặc urea.' : 'Vậy thẩm thấu cao này đến từ natri, urea hoặc một chất thẩm thấu khác, và gọi nó là HHS sẽ dẫn tới điều trị sai.'),
      khong: khong + ' ' + tieuChi + '.',
      ngay: [
        na > 145
          ? 'Tăng natri máu là thủ phạm chính ở đây: đánh giá thiếu nước tự do, khả năng uống và nguyên nhân mất nước, rồi sửa theo tốc độ của tăng natri chứ không theo phác đồ HHS'
          : 'Urea ' + vn(urea) + ' mmol/L đóng góp phần lớn; urea qua màng tế bào nên nó nâng thẩm thấu toàn phần mà không nâng trương lực tương xứng, và thận mới là câu chuyện chính',
        'Hồi sức thể tích khi huyết động cần, rồi mới bàn trương lực',
        'Nghi ngộ độc rượu độc (methanol, ethylene glycol) khi có khoảng trống thẩm thấu và toan: thẩm thấu đo được so với tính được, và gọi độc chất sớm'
      ],
      tiep: ['Thẩm thấu đo được, khí máu, chức năng thận, ceton khi có đái tháo đường, và xét nghiệm độc chất theo bệnh cảnh'],
      moc: 'Tăng natri mạn sửa không quá khoảng 10 mmol/L trong 24 giờ; tăng natri cấp dưới 48 giờ là chuyện của chuyên khoa.',
      loaiTru: ['Insulin truyền cho một thẩm thấu cao không do glucose là điều trị con số, không phải điều trị người bệnh'],
      nguon: nguon
    });

    if (toan && (g >= 11.1 || gapCao)) return ket({
      nghia: 'HCO₃⁻ ' + vn(hco3) + ' mmol/L dưới 18 với anion gap hiệu chỉnh ' + vn(cag) + ' và glucose ' + vn(g) + ' mmol/L đặt DKA lên đầu danh sách, nhưng ceton máu và pH mới chốt được nó. Toan lactic, suy thận, ngộ độc và toan ceton do rượu đều vẽ được bức tranh gần giống.',
      khong: khong + ' ' + tieuChi + '.',
      ngay: [
        'Đo ceton máu (β-hydroxybutyrate), pH, kali và lactate ngay, và bù dịch khi mất dịch rõ trong lúc chờ — nhưng trình tự insulin dưới đây chỉ chạy khi ceton ≥3,0 mmol/L (hoặc ceton niệu ≥2+) xác nhận DKA. Ceton thấp thì đây là toan do nguyên nhân khác (sốc nhiễm khuẩn, thiếu máu ruột, suy thận, ngộ độc) và phác đồ DKA sẽ che mất nó'
      ].concat(trinhTu('dka')),
      tiep: tiepChung,
      moc: 'Glucose xuống dưới 13,9 mmol/L thường đến trước khi ceton sạch nhiều giờ: thêm glucose và giữ insulin chạy. DKA lui khi ceton <0,6 mmol/L kèm pH ≥7,3 hoặc HCO₃⁻ ≥18.',
      loaiTru: loaiChung.concat(['Kali lúc đến bình thường hay cao vẫn che một thiếu hụt kali toàn cơ thể lớn; insulin và dịch sẽ kéo nó xuống nhanh']),
      nguon: nguon
    });

    if (toan) return ket({
      nghia: 'HCO₃⁻ ' + vn(hco3) + ' mmol/L thấp nhưng anion gap hiệu chỉnh ' + vn(cag) + ' không cao và glucose ' + vn(g) + ' mmol/L không gợi ý khủng hoảng tăng đường huyết. Đây là toan chuyển hóa anion gap bình thường cho tới khi chứng minh ngược lại — tiêu chảy, toan ống thận, hay quá nhiều NaCl 0,9% đã truyền.',
      khong: khong,
      ngay: [
        'Khí máu để có pH và bù trừ hô hấp; HCO₃⁻ một mình không nói mức toan máu',
        'Rà soát dịch đã truyền, tiêu chảy, dẫn lưu, thuốc (acetazolamide, topiramate) và chức năng thận',
        'Không insulin truyền cho bức tranh này'
      ],
      tiep: ['Điện giải niệu và pH niệu khi nghi toan ống thận', 'Ceton máu một lần nếu có đái tháo đường và bệnh cấp, vì SGLT2i làm DKA trông không giống DKA'],
      moc: 'Điện giải và khí máu lại sau khi đổi dịch hoặc điều trị nguyên nhân, trong vài giờ nếu pH thấp.',
      loaiTru: ['Bicarbonate theo con số HCO₃⁻ mà không có pH và không rõ nguyên nhân thường chỉ thêm natri và CO₂'],
      nguon: nguon
    });

    if (gapCao) return ket({
      nghia: 'Anion gap hiệu chỉnh ' + vn(cag) + ' mmol/L cao trong khi HCO₃⁻ ' + vn(hco3) + ' còn giữ được và thẩm thấu chưa đạt tiêu chí HHS. Có một anion không đo được đang ở đây, và HCO₃⁻ bình thường có thể chỉ nghĩa là một kiềm chuyển hóa đang che nó.',
      khong: khong,
      ngay: [
        'Khí máu, lactate và ceton máu ngay; ba xét nghiệm đó giải quyết phần lớn anion gap cao trong cấp cứu',
        'Hỏi rượu, thuốc và chất uống nhầm, salicylate, metformin, và kiểm chức năng thận',
        'Điều trị nguyên nhân; anion gap là một manh mối, không phải một chẩn đoán để truyền bicarbonate vào'
      ],
      tiep: ['Thẩm thấu đo được để tính khoảng trống thẩm thấu khi nghi rượu độc', 'Điện giải lặp lại để thấy gap đang mở ra hay khép lại'],
      moc: 'Lặp lại khí máu và điện giải trong 2–4 giờ, sớm hơn nếu tri giác hay huyết động xấu.',
      loaiTru: ['Albumin rất thấp làm anion gap thô trông bình thường giả; đó là lý do app hiệu chỉnh, nhưng khoảng tham chiếu vẫn thuộc về máy xét nghiệm của bạn'],
      nguon: nguon
    });

    return ket({
      nghia: 'Thẩm thấu hiệu quả ' + vn(eff, 0) + ' mOsm/kg, HCO₃⁻ ' + vn(hco3) + ' và anion gap hiệu chỉnh ' + vn(cag) + ' đều chưa vào vùng khủng hoảng tăng đường huyết. Nếu glucose đang cao, đây là tăng đường huyết chưa thành khủng hoảng — đúng lúc để giữ nó như vậy.',
      khong: khong + ' DKA do SGLT2i và DKA giai đoạn sớm vẫn có thể nấp sau một HCO₃⁻ còn đẹp, nên ceton mới là xét nghiệm loại trừ.',
      ngay: [
        g >= 13.9
          ? 'Đo ceton máu và kali, bù dịch uống hoặc tĩnh mạch theo thể tích, và điều trị yếu tố thúc đẩy; insulin theo phác đồ nội viện thay vì phác đồ DKA'
          : 'Điều trị bệnh nền và theo dõi đường huyết theo bối cảnh; không có việc gì của phác đồ DKA/HHS phải làm ở đây',
        'Tạm dừng SGLT2i khi bệnh cấp nặng, nhịn ăn kéo dài hoặc mất dịch, và dặn người bệnh quy tắc ngày ốm trước khi ra viện'
      ],
      tiep: ['Ceton máu khi có buồn nôn, đau bụng, thở nhanh sâu hoặc đang dùng SGLT2i', 'Điện giải và thận lại nếu dịch vào ra thay đổi nhiều'],
      moc: 'Đo lại điện giải và glucose trong vài giờ nếu bệnh cấp đang tiến triển; khủng hoảng tăng đường huyết thường lộ diện dần chứ không nhảy ra.',
      loaiTru: ['Một bộ xét nghiệm yên tâm lúc mới đến không khép lại câu hỏi cho cả ngày hôm đó'],
      nguon: nguon
    });
  };

  /* ---- Burch-Wartofsky: trình tự điều trị bão giáp ---- */
  CHIEN_LUOC['bwps'] = function (s, r) {
    if (!s) return null;
    var sc = (+s.temp || 0) + (+s.cns || 0) + (+s.gi || 0) + (+s.hr || 0) + (+s.hf || 0) + (s.af ? 10 : 0) + (s.pr ? 10 : 0);
    var tim = (+s.hf || 0) >= 10 || !!s.af;
    var nguon = 'Burch-Wartofsky 1993; ATA cường giáp 2016 (hiệu đính bảng BWPS 2025); JTA bão giáp 2016';
    var khong = 'Bão giáp là chẩn đoán lâm sàng của sự mất bù, không phải của một nồng độ FT4, và thang này chấm điểm cho sốt, nhịp nhanh và lú lẫn bất kể chúng đến từ đâu. Nhiễm khuẩn huyết ở người cường giáp nhẹ chấm được rất cao, còn chẹn beta và hạ sốt tốt có thể làm một cơn bão thật chấm thấp giả.';
    var trinhTu = [
      'Hồi sức và ICU trước, xét nghiệm sau: lấy máu cho TSH, FT4, FT3 rồi điều trị ngay nếu bệnh cảnh đủ thuyết phục, đừng chờ kết quả giáp mới bắt đầu',
      '1) Chẹn tác dụng ngoại biên: propranolol 60–80 mg uống/qua sonde mỗi 4–6 giờ theo ATA 2016' + (tim ? ', nhưng ca này đã có suy tim hoặc rung nhĩ nên esmolol truyền tác dụng ngắn tại ICU thường an toàn hơn vì tắt được nhanh nếu huyết động đổ' : '; esmolol truyền khi lo suy tim cung lượng thấp hay co thắt phế quản'),
      '2) Chẹn tổng hợp mới: PTU 500–1.000 mg nạp rồi 250 mg mỗi 4 giờ (ATA ưu tiên giai đoạn cấp vì PTU còn chặn chuyển T4 thành T3), hoặc methimazole 60–80 mg/ngày chia liều khi không có PTU — đừng trì hoãn vì chờ đúng phân tử yêu thích',
      '3) Chẹn phóng thích, ít nhất 1 giờ sau liều thionamide đầu tiên: iod vô cơ như SSKI 5 giọt mỗi 6 giờ hoặc dung dịch Lugol theo phác đồ cơ sở. Iod trước thionamide là đưa nguyên liệu cho tuyến giáp làm thêm hormon',
      '4) Hydrocortisone 300 mg tĩnh mạch nạp rồi 100 mg mỗi 8 giờ, để chặn chuyển T4 thành T3 và che suy thượng thận tương đối',
      '5) Hạ sốt bằng paracetamol và làm mát, bù dịch và glucose, và điều trị yếu tố thúc đẩy — nhiễm khuẩn là thủ phạm thường nhất, nên kháng sinh theo bệnh cảnh chứ không chờ cấy'
    ];
    var loai = [
      'Aspirin và salicylate: tránh, vì chúng đẩy hormon giáp khỏi protein gắn và làm FT4 tự do tăng thêm',
      'Chẹn beta ở suy tim mất bù cung lượng thấp, co thắt phế quản nặng hay sốc: esmolol ngắn hạn tại ICU hoặc bàn thuốc chẹn kênh canxi với nội tiết/hồi sức, đừng cho propranolol liều đầy đủ rồi hy vọng',
      'Tiền sử mất bạch cầu hạt do thionamide, suy gan nặng với PTU, thai kỳ: hội chẩn nội tiết ngay, vì lựa chọn thuốc đổi hẳn',
      'Viêm giáp phá hủy hoặc bão giáp do amiodarone típ 2: thionamide ít tác dụng vì hormon rò ra chứ không được tổng hợp thêm'
    ];

    if (sc >= 45) return ket({
      nghia: 'BWPS ' + sc + ' điểm rất gợi ý cơn bão giáp nếu bệnh cảnh cường giáp đứng vững. Đây là cấp cứu nội tiết có tử vong thật, và thứ quyết định kết cục là tốc độ bắt đầu đủ các tầng điều trị cùng với việc tìm ra yếu tố thúc đẩy, không phải một thuốc đơn lẻ nào.',
      khong: khong,
      ngay: trinhTu,
      tiep: [
        'Hội chẩn nội tiết và hồi sức ngay; điện tâm đồ và theo dõi liên tục, siêu âm tim khi có suy tim hay rung nhĩ',
        'Cấy máu, X-quang, xét nghiệm nhiễm khuẩn, chức năng gan, công thức máu trước thionamide nếu làm được mà không chậm thuốc',
        'Cholestyramine là thuốc phụ trợ một số phác đồ dùng để cắt tuần hoàn ruột gan của hormon giáp; thay huyết tương hay phẫu thuật chỉ ở trung tâm chuyên sâu khi thuốc thất bại'
      ],
      moc: 'Iod ít nhất 1 giờ sau thionamide — đó là mốc thời gian duy nhất trong trình tự này không được đảo. Đánh giá lại nhiệt độ, nhịp tim và tri giác theo giờ; cải thiện lâm sàng đi trước cải thiện xét nghiệm.',
      loaiTru: loai,
      nguon: nguon
    });

    if (sc >= 25) return ket({
      nghia: 'BWPS ' + sc + ' điểm là vùng dọa bão giáp, vùng khó nhất của thang: nhiễm khuẩn, đau, mất dịch hay suy tim ở người cường giáp đều chấm tới đây được, mà bão giáp thật giai đoạn sớm cũng nằm đúng chỗ này. Bệnh cảnh và chức năng giáp mới phân xử, và cái giá của việc chờ thường cao hơn cái giá của việc điều trị sớm.',
      khong: khong,
      ngay: [
        'Lấy TSH, FT4, FT3, điện tâm đồ và xét nghiệm nhiễm khuẩn ngay, theo dõi tại nơi có monitor, và hội chẩn nội tiết trong ca này chứ không phải sáng mai',
        'Điều trị yếu tố thúc đẩy và hỗ trợ: dịch, hạ sốt bằng paracetamol, oxy, kháng sinh khi nghi nhiễm khuẩn',
        'Chẹn beta khi nhịp nhanh và không chống chỉ định, và bắt đầu thionamide khi cường giáp đã rõ hoặc rất khả năng; nếu mất bù cơ quan tiến triển thì đi đủ trình tự bão giáp mà không chờ điểm vượt 45',
        'Chấm lại sau vài giờ: quỹ đạo của nhiệt độ, nhịp tim và tri giác nói nhiều hơn một lần chấm'
      ],
      tiep: [
        'Siêu âm tim khi khó thở, phù hay rung nhĩ; chức năng gan và công thức máu trước thionamide kéo dài',
        'Tìm lý do cường giáp mất kiểm soát: bỏ thuốc, iod từ thuốc cản quang hay amiodarone, thai kỳ, phẫu thuật, chấn thương'
      ],
      moc: 'Đánh giá lại lâm sàng mỗi 2–4 giờ trong ngày đầu. Nếu quyết định điều trị như bão giáp, iod vẫn phải sau thionamide ít nhất 1 giờ.',
      loaiTru: loai,
      nguon: nguon
    });

    return ket({
      nghia: 'BWPS ' + sc + ' điểm làm bão giáp ít khả năng hơn, nhưng thang này không loại trừ được nó, nhất là khi người bệnh đã uống chẹn beta và thuốc hạ sốt trước khi bạn chấm. Cường giáp nặng chưa mất bù vẫn cần điều trị tử tế ngay hôm nay.',
      khong: khong,
      ngay: [
        'Điều trị cường giáp và yếu tố thúc đẩy: chẹn beta cho triệu chứng khi không chống chỉ định, thionamide theo nội tiết, và đừng quên nhiễm khuẩn đi kèm',
        'Dặn rõ dấu hiệu quay lại ngay: sốt cao, hồi hộp không lui, lú lẫn, nôn tiêu chảy nhiều, khó thở hay phù',
        'Nếu lâm sàng làm bạn lo hơn con số, tin lâm sàng và hội chẩn nội tiết; thang điểm không phải giấy phép để cho về'
      ],
      tiep: [
        'TSH, FT4, FT3, kháng thể thụ thể TSH khi chưa rõ nguyên nhân, điện tâm đồ, công thức máu và men gan nền trước thionamide',
        'Hỏi đau họng và sốt trong lúc dùng thionamide ở mỗi lần khám: mất bạch cầu hạt hiếm nhưng là cấp cứu'
      ],
      moc: 'Tái khám và xét nghiệm giáp lại trong 2–6 tuần tùy mức nặng, sớm hơn nhiều nếu triệu chứng leo thang.',
      loaiTru: loai.concat(['Thuốc cản quang iod và amiodarone có thể châm ngòi; cân nhắc kỹ và bàn với nội tiết trước khi dùng ở người cường giáp chưa kiểm soát']),
      nguon: nguon
    });
  };

  /* ---- FINDRISC sửa đổi châu Á ---- */
  CHIEN_LUOC['findrisc'] = function (s, r) {
    if (!s) return null;
    var sc = (+s.age || 0) + (+s.bmi || 0) + (+s.wst || 0) + (+s.act || 0) + (+s.veg || 0) + (s.htn ? 2 : 0) + (s.glu ? 5 : 0) + (+s.fam || 0);
    var bmiCao = s.bmi !== '0' && s.bmi !== 0;
    var nguon = 'Lindström 2003, ngưỡng sửa đổi châu Á (ModAsian); ADA 2026 cho sàng lọc và tiền đái tháo đường';
    var khong = 'Đây là thang sàng lọc, không phải xét nghiệm: nó không chẩn đoán đái tháo đường, không loại trừ được nó, và app cố ý không in phần trăm mười năm của quần thể Phần Lan vì ngưỡng BMI và vòng eo đã đổi sang châu Á. Nó cũng không hỏi đái tháo đường thai kỳ, PCOS, corticoid hay thuốc chống loạn thần.';
    var xetNghiem = 'HbA1c cộng glucose đói trên cùng một mẫu là cách gọn nhất; OGTT 75 g nhạy nhất khi nghi rối loạn dung nạp mà hai xét nghiệm kia còn bình thường';
    var loai = [
      'Triệu chứng tăng đường huyết, sụt cân hay nhiễm khuẩn tái diễn: xét nghiệm ngay bất kể điểm',
      'Tiền sử đái tháo đường thai kỳ cần sàng lọc suốt đời ít nhất mỗi 3 năm, thang này không chứa câu đó'
    ];
    if (s.glu) return ket({
      nghia: 'FINDRISC ' + sc + '/26, nhưng chi tiết quan trọng nhất không nằm ở tổng điểm: người này đã từng được phát hiện đường huyết cao. Đó là lý do xét nghiệm lại bây giờ, không phải lý do tính thêm một thang điểm nữa.',
      khong: khong,
      ngay: [
        'Xét nghiệm chẩn đoán trong lần khám này: ' + xetNghiem,
        'Đo huyết áp, vòng eo và bàn cân nặng, vận động, giấc ngủ và thuốc lá trong lúc chờ kết quả',
        'Tìm lại kết quả cũ nếu có: một glucose đói 6,4 mmol/L ba năm trước kể một câu chuyện khác một glucose bất kỳ lúc đang sốt'
      ],
      tiep: ['Mỡ máu, men gan và uACR khi tăng huyết áp, vì nguy cơ tim mạch đi cùng nguy cơ đái tháo đường'],
      moc: 'Tiền đái tháo đường thì xét nghiệm lại ít nhất hằng năm; bình thường thì sau 3 năm hoặc sớm hơn khi cân nặng tăng.',
      loaiTru: loai, nguon: nguon
    });
    if (sc >= 15) return ket({
      nghia: 'FINDRISC ' + sc + '/26 là dải ' + (sc > 20 ? 'rất cao' : 'cao') + '. Ở mức này, câu hỏi không còn là có nên xét nghiệm hay không mà là xét nghiệm hôm nay và bắt đầu can thiệp lối sống song song, vì một phần đáng kể số người ở dải này đã có tiền đái tháo đường hoặc đái tháo đường chưa biết.',
      khong: khong,
      ngay: [
        'Xét nghiệm ngay: ' + xetNghiem,
        'Giới thiệu chương trình thay đổi lối sống có cấu trúc khi có, mục tiêu giảm 5–7% cân nặng và vận động ít nhất 150 phút mỗi tuần; đây là can thiệp có bằng chứng thử nghiệm rõ nhất để ngăn đái tháo đường',
        'Điều trị huyết áp và mỡ máu theo nguy cơ tim mạch trong cùng lần khám, đừng để dành cho lần sau'
      ],
      tiep: [
        'Men gan và đánh giá gan nhiễm mỡ, uACR khi tăng huyết áp, tầm soát ngưng thở khi ngủ khi béo phì',
        'Nếu ra tiền đái tháo đường và nguy cơ tiến triển cao, bàn metformin theo tiêu chí ADA thay vì kê theo điểm FINDRISC'
      ],
      moc: 'Xét nghiệm lại ít nhất hằng năm nếu tiền đái tháo đường; nếu bình thường mà điểm vẫn cao, lặp lại sớm hơn mốc 3 năm thông thường.',
      loaiTru: loai.concat(['Metformin không kê theo điểm sàng lọc; nó cần chẩn đoán tiền đái tháo đường và đánh giá thận']),
      nguon: nguon
    });
    if (sc >= 12 || (bmiCao && sc > (+s.bmi || 0))) return ket({
      nghia: 'FINDRISC ' + sc + '/26 ở dải ' + (sc >= 12 ? 'trung bình' : 'thấp hơn, nhưng BMI từ 23 kèm thêm yếu tố nguy cơ trong chính các ô đã nhập đã đủ lý do sàng lọc theo ADA') + '. Ngưỡng châu Á tồn tại chính vì người Việt Nam mắc đái tháo đường ở cân nặng mà bảng châu Âu còn gọi là bình thường.',
      khong: khong,
      ngay: [
        'Xét nghiệm đường huyết trong lần khám này hoặc hẹn gần: ' + xetNghiem,
        'Bàn cân nặng, vòng eo, vận động và giấc ngủ bằng mục tiêu cụ thể thay vì lời khuyên chung chung',
        'Đo huyết áp và rà soát thuốc lá, rượu, corticoid hay thuốc chống loạn thần đang dùng'
      ],
      tiep: ['Mỡ máu và men gan cùng đợt lấy máu để khỏi gọi người bệnh quay lại nhiều lần'],
      moc: 'Bình thường thì sàng lọc lại sau 3 năm, tiền đái tháo đường thì hằng năm.',
      loaiTru: loai, nguon: nguon
    });
    return ket({
      nghia: 'FINDRISC ' + sc + '/26 là dải thấp. Nguy cơ gần không cao, nhưng thang này chỉ nhìn thấy những gì nó hỏi, và tuổi tác sẽ tự cộng điểm cho người này theo thời gian.',
      khong: khong,
      ngay: [
        'Không cần xét nghiệm chỉ vì thang điểm này, trừ khi có chỉ định sàng lọc riêng như từ 35 tuổi, tiền sử thai kỳ đáng chú ý hay triệu chứng',
        'Giữ vận động, cân nặng và giấc ngủ; chặn tăng cân dễ hơn giảm cân rất nhiều'
      ],
      tiep: ['Sàng lọc huyết áp và mỡ máu theo tuổi, vì nguy cơ tim mạch không chờ đái tháo đường'],
      moc: 'Chấm lại hoặc sàng lọc lại sau khoảng 3 năm, sớm hơn nếu cân nặng, vòng eo hay thuốc đang dùng thay đổi.',
      loaiTru: loai, nguon: nguon
    });
  };

  /* ---- Levothyroxine theo tình huống ---- */
  CHIEN_LUOC['lt4'] = function (s, r) {
    if (!s || !s.rk) return null;
    var nguon = 'ATA suy giáp 2014; ETA 2025; ATA bệnh tuyến giáp trong thai kỳ 2026';
    var khong = 'Cân nặng cho một liều khởi đầu ước tính, không cho liều đúng của người này: khối cơ, tuổi, hấp thu, thuốc đi kèm và lượng tuyến giáp còn hoạt động đều xê dịch nó. TSH sau 6 tuần mới là người phân xử, và TSH cũng vô dụng làm đích khi suy giáp trung ương.';
    var uong = [
      'Uống một lần lúc đói, tách sắt, canxi, thuốc kháng acid và cà phê ít nhất 4 giờ; ức chế bơm proton cũng làm giảm hấp thu',
      'Đổi biệt dược hay đổi giờ uống đều có thể xê dịch TSH, nên giữ ổn định và xét nghiệm lại khi buộc phải đổi'
    ];
    var loai = [
      'Nghi suy thượng thận đi kèm (suy tuyến yên, bệnh tự miễn đa tuyến): corticoid trước levothyroxine, vì levothyroxine trước có thể châm ngòi cơn suy thượng thận',
      'Hôn mê do suy giáp là cấp cứu ICU với levothyroxine tĩnh mạch và hydrocortisone, không phải bài toán liều uống này',
      'Suy giáp trung ương: chỉnh theo FT4, không theo TSH'
    ];

    if (s.rk === 'prg') {
      if (s.prg === 'on') return ket({
        nghia: 'Đã dùng levothyroxine từ trước thì thai kỳ là một bài toán tăng liều có lịch trình, không phải bài toán cân nặng. Phần lớn người suy giáp rõ cần thêm khoảng 25% vào tuần 12 và khoảng 50% vào tuần 20 để giữ hormon trong khoảng bình thường.',
        khong: khong + ' App không tự tính liều thai kỳ, vì ba tình huống thai kỳ cần ba cách xử trí khác nhau.',
        ngay: [
          'Tăng liều khoảng 20–30% ngay khi thử thai dương tính, tính từ liều trước thai (cách dễ nhớ là thêm hai liều ngày mỗi tuần), rồi chỉnh tiếp theo TSH',
          'Xét nghiệm TSH ngay và báo nội tiết/sản khoa trong tuần này, đừng chờ lịch khám thai thường quy',
          'Đích điều trị hợp lý theo ATA 2026 là TSH 0,5–2,5 mU/L; đó là đích điều trị, không còn là ngưỡng chẩn đoán như hướng dẫn cũ'
        ],
        tiep: [
          'TSH mỗi 4 tuần trong nửa đầu thai kỳ, rồi ít nhất một lần quanh tuần 30',
          'Rà soát sắt và vitamin thai kỳ: chúng chặn hấp thu levothyroxine nếu uống cùng lúc'
        ],
        moc: 'Sau sinh quay về liều trước thai và xét nghiệm chức năng giáp sau 6 tuần. Suy giáp dưới lâm sàng biết từ trước thai thì không tăng liều chuẩn 25% một cách tự động.',
        loaiTru: loai.concat(['TSH trước thai dưới 1,5 mU/L hoặc liều đã trên 100 mcg/ngày: nguy cơ quá liều cao hơn, tăng liều cần cá thể hóa']),
        nguon: nguon
      });
      if (s.prg === 'new') return ket({
        nghia: 'Suy giáp rõ mới phát hiện trong thai kỳ cần điều trị đầy đủ và nhanh, vì thai nhi phụ thuộc hormon giáp của mẹ trong tam cá nguyệt đầu. ATA 2026 coi TSH từ 6 mU/L trong thai kỳ là suy giáp rõ cần điều trị.',
        khong: khong + ' App không tự ra liều khởi đầu cho tình huống này.',
        ngay: [
          'Hội chẩn nội tiết và sản khoa ngay trong tuần này; hướng dẫn mô tả liều thay thế đầy đủ theo cân nặng cộng thêm phần nhu cầu thai kỳ, nhưng liều cụ thể thuộc về bác sĩ điều trị',
          'Không chờ xét nghiệm lặp lại khi TSH đã rõ cao và FT4 thấp',
          'Bắt đầu iod và vitamin thai kỳ theo sản khoa, tách giờ khỏi levothyroxine'
        ],
        tiep: ['TSH và FT4 mỗi 4 tuần cho tới khi ổn định, kháng thể TPO, và siêu âm thai theo sản khoa'],
        moc: 'Đích TSH 0,5–2,5 mU/L trong lúc điều trị. Sau sinh, nếu levothyroxine mới bắt đầu trong thai kỳ thì cân nhắc thử ngừng có theo dõi tùy nguyên nhân.',
        loaiTru: loai, nguon: nguon
      });
      return ket({
        nghia: 'Suy giáp dưới lâm sàng trong thai kỳ là vùng ATA 2026 cố ý làm chậm lại: xác nhận nó còn tồn tại, rồi mới quyết định theo TSH, kháng thể TPO và tiền sử sản khoa, thay vì điều trị một con số đơn lẻ.',
        khong: khong + ' Một TSH tăng nhẹ trong thai kỳ hay tự về bình thường khi đo lại, và điều trị quá tay cũng có cái giá của nó.',
        ngay: [
          'Lặp lại TSH và FT4, đo kháng thể TPO, và dùng khoảng tham chiếu theo tam cá nguyệt của phòng xét nghiệm nếu có (không có thì ATA 2026 đưa khoảng tam cá nguyệt đầu khoảng 0,1–4,0 mU/L)',
          'TSH trên 10 mU/L thì điều trị; vùng giữa thì quyết định cùng nội tiết/sản khoa và người bệnh',
          'Nếu điều trị, ATA 2026 khuyên liều thấp (khoảng 25–75 mcg/ngày tùy TSH và cân nặng) để tránh quá liều, chứ không liều thay thế đầy đủ theo cân nặng'
        ],
        tiep: ['TSH mỗi 4 tuần trong nửa đầu thai kỳ nếu điều trị hoặc nếu TSH đang leo', 'Hỏi tiền sử sảy thai, vô sinh và điều trị hỗ trợ sinh sản, vì chúng đổi ngưỡng quyết định'],
        moc: 'Sau sinh, levothyroxine bắt đầu vì suy giáp dưới lâm sàng trong thai kỳ thường được thử ngừng và xét nghiệm lại sau 6 tuần.',
        loaiTru: loai.concat(['Kháng thể TPO dương tính mà chức năng giáp bình thường: ATA 2026 không khuyến cáo levothyroxine thường quy']),
        nguon: nguon
      });
    }

    var w = so(s.wt);
    if (w === null) return null;
    var day = Math.round((w * 1.6) / 12.5) * 12.5;
    if (s.rk === 'cad') return ket({
      nghia: 'Có bệnh mạch vành thì liều đầy đủ ước tính khoảng ' + vn(day, 1) + ' mcg/ngày là một cái trần xa, không phải điểm khởi đầu. Levothyroxine làm tăng nhu cầu oxy cơ tim, nên ở người này tốc độ mới là biến số an toàn.',
      khong: khong,
      ngay: [
        'Khởi 12,5–25 mcg/ngày, tăng từng nấc nhỏ mỗi 4–6 tuần theo TSH và triệu chứng tim mạch',
        'Hỏi đau thắt ngực và hồi hộp ở mỗi lần tăng liều; đau ngực mới xuất hiện là lý do lùi liều và đánh giá mạch vành, không phải cố tiếp',
        'Nhiều người không bao giờ cần tới liều đầy đủ theo cân nặng, và đó là bình thường'
      ].concat(uong),
      tiep: ['TSH sau 6 tuần mỗi lần đổi liều', 'Điện tâm đồ và rà soát điều trị mạch vành; statin và chống kết tập tiểu cầu quan trọng không kém tuyến giáp ở người này'],
      moc: 'Sáu tuần là khoảng chờ tối thiểu để TSH ổn định; xét nghiệm sớm hơn rồi chỉnh theo nó là cách dao động liều mãi không dừng.',
      loaiTru: loai.concat(['Hội chứng vành cấp hoặc loạn nhịp chưa kiểm soát: ổn định tim trước, tuyến giáp đi chậm lại']),
      nguon: nguon
    });
    if (s.rk === 'eld') return ket({
      nghia: 'Từ 65 tuổi, nhu cầu levothyroxine theo kilôgam giảm dần, nên liều đầy đủ ước tính khoảng ' + vn(day, 1) + ' mcg/ngày hay là trần hơn là đích. Tuổi cao một mình cũng không tự động đặt người bệnh vào liều khởi đầu của bệnh mạch vành.',
      khong: khong,
      ngay: [
        'Khởi thấp hơn liều đầy đủ rồi tăng theo TSH, cân nhắc suy yếu, cân nặng thật, bệnh đồng mắc và thuốc đi kèm',
        'Tránh TSH bị ức chế: ở người già, quá liều gây rung nhĩ và mất xương lặng lẽ trong nhiều năm',
        'Đích TSH có thể nới lên phần cao của khoảng bình thường ở người rất già hoặc suy yếu, theo nội tiết'
      ].concat(uong),
      tiep: ['TSH sau 6 tuần mỗi lần đổi liều, rồi hằng năm khi ổn định', 'Mật độ xương và điện tâm đồ khi TSH từng bị ức chế kéo dài'],
      moc: 'Sáu tuần sau mỗi lần đổi liều; cân nặng sụt đáng kể cũng là lý do xét nghiệm lại.',
      loaiTru: loai, nguon: nguon
    });
    return ket({
      nghia: 'Người lớn dưới 65 tuổi không bệnh mạch vành thường bắt đầu thẳng ở liều thay thế đầy đủ khoảng 1,6 mcg/kg, ở đây là khoảng ' + vn(day, 1) + ' mcg/ngày. Leo thang chậm ở người khỏe chỉ kéo dài thời gian suy giáp mà không mua thêm an toàn.',
      khong: khong,
      ngay: [
        'Bắt đầu liều ước tính và dặn rằng triệu chứng cải thiện trong vài tuần, còn TSH cần 6 tuần mới nói thật',
        'Béo phì thì cân nặng lý tưởng gần sự thật hơn cân nặng thật; sụt hay tăng cân nhiều sau này đều là lý do xét nghiệm lại',
        'Suy giáp dưới lâm sàng thì liều cần thường thấp hơn nhiều so với 1,6 mcg/kg, vì tuyến giáp còn làm được phần lớn công việc'
      ].concat(uong),
      tiep: ['TSH sau 6 tuần, chỉnh từng nấc 12,5–25 mcg', 'Kháng thể TPO và mỡ máu nếu chưa có; hỏi kế hoạch có thai, vì nó đổi đích TSH và lịch theo dõi'],
      moc: 'TSH 6 tuần sau mỗi lần đổi liều, hằng năm khi đã ổn định, và ngay khi có thai hoặc đổi thuốc ảnh hưởng hấp thu.',
      loaiTru: loai, nguon: nguon
    });
  };
})();
