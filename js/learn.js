/* ============================================================================
   MedScore VN — NỘI DUNG HỌC TẬP (js/learn.js)

   File này được tải lười: js/app.js chỉ nạp nó khi người dùng lần đầu mở
   thư viện học, một bài học hay một chuỗi quyết định, nên nó không làm
   chậm việc mở app để tính nhanh. Service worker vẫn đưa nó vào cache
   CORE lúc cài, vì vậy phần học dùng được offline như phần tính.

   Hai cấu trúc dữ liệu:

   1. LEARN — bài học của đủ 58 thang, khóa là id của thang trong
      CALCULATORS (js/logic.js), xếp cùng thứ tự với mảng đó. Mỗi bài đi
      theo một khung cố định để người đọc không phải học lại cách đọc ở
      mỗi thang:
        essence   thang này thật ra đo gì, trong một đoạn ngắn
        origin    ra đời từ đâu, đoàn hệ nào, và điều đó giới hạn nó ra sao
        role      quyết định nó gánh được, và quyết định nó không gánh được
        reading   cách đọc con số, ngưỡng và khoảng nhiễu quanh ngưỡng
        compare   so với thang gần nhất trong app
        together  nó đứng ở đâu trong chuỗi quyết định, dùng chung biến
                  với thang nào, khi bất đồng thì nghĩ thế nào
        pitfalls  danh sách chỗ hay sai
        example   một ví dụ có số thật, đã kiểm tra tay hoặc bằng chính
                  logic của app
        refs      nguồn gốc, viết đầy đủ để tra được

   2. CHAINS — mười một chuỗi quyết định lâm sàng. Mỗi chuỗi sắp xếp các
      thang theo đúng thứ tự câu hỏi nảy ra, kể cả những bước app không có:
        id, title, question   câu hỏi lâm sàng mà chuỗi phục vụ
        intro                 vì sao thứ tự này, và chỗ hay trộn lẫn
        steps[]               { calc, label, asks, note }. calc là id thang
                              trong app, hoặc null khi bước đó nằm ngoài
                              app (điện tâm đồ, CT, lactate...). Bước null
                              là cố ý: người đọc cần thấy app thiếu mảnh
                              nào, chứ không phải tưởng chuỗi đã đủ.
        shared                biến các thang dùng chung, nên chúng không
                              phải bằng chứng độc lập
        conflicts[]           { case, think }: bất đồng điển hình giữa hai
                              thang và câu hỏi nên hỏi tiếp
        missing[]             mảnh còn thiếu ngoài app
        refs[]                nguồn

   Văn bản là chữ thuần, không chứa HTML. Liên kết chéo tới bài học của một
   thang khác viết dạng [[id|nhãn]] với id là thang có thật; js/app.js
   escape HTML trước rồi mới thay các liên kết này. Muốn sửa nội dung thì
   sửa thẳng tại đây: file này là bản ghép duy nhất mà app dùng, và thứ tự
   bài trong LEARN chỉ để dễ tìm chứ không mang ý nghĩa nào khác.

   Nội dung ở đây hỗ trợ học tập và phiên giải. Nó không tự ra chỉ định
   điều trị, và vài bài nói thẳng chỗ app đang lệch so với hướng dẫn mới
   hơn thay vì giấu đi.
   ============================================================================ */

const LEARN = {
 "score2": {
  "essence": "SCORE2 trả lời một câu hỏi phòng ngừa: ở người chưa có bệnh tim mạch xơ vữa, khả năng gặp biến cố tim mạch tử vong hoặc không tử vong trong mười năm tới là khoảng bao nhiêu? Tuổi chi phối con số rất mạnh, nên nó không đồng nghĩa mức xơ vữa hiện tại hay nguy cơ cả đời; người trẻ lipid rất xấu vẫn có thể ra phần trăm thấp.",
  "origin": "Nhóm SCORE2 công bố mô hình năm 2021, xây từ dữ liệu cá nhân của 677.684 người trong 45 đoàn hệ ở 13 nước, rồi hiệu chuẩn lại cho bốn vùng nguy cơ châu Âu. SCORE2-OP cho tuổi từ 70 dựa chủ yếu trên 28.503 người trên 65 tuổi của Cohort of Norway. Điểm yếu khi mang về Việt Nam nằm ở hiệu chuẩn: thứ tự nguy cơ thường còn hợp lý, nhưng phần trăm tuyệt đối chưa được neo vào dân số Việt Nam.",
  "role": "Nó giúp cân nhắc cường độ phòng ngừa nguyên phát khi quyết định statin hay huyết áp chưa rõ. Nó không gánh quyết định khi đã có ASCVD, đái tháo đường, bệnh thận mạn hay lipid/huyết áp cực cao; các tình trạng ấy tự thân đã đổi phân tầng.",
  "reading": "App hiển thị cả ngưỡng theo tuổi của ESC 2021 và dải phần trăm ESC/EAS 2025, nên một người có thể mang hai nhãn khác nhau mà không hề mâu thuẫn. Ở tuổi 50–69, ESC 2021 gọi từ 5% là cao và từ 10% là rất cao; dải 2025 lại cắt tại 2, 10 và 20%. Chênh 1–2% quanh ngưỡng không phải bước nhảy sinh học; huyết áp đo một lần cũng đủ đẩy kết quả qua vạch. Vùng Cao nay là mặc định theo khuyến cáo rối loạn lipid máu Việt Nam 2024 và đổi được ngay trên ô vùng, nhưng mặc định không phải hiệu chuẩn cho Việt Nam. ESC/EAS 2025 cũng tách mục tiêu LDL-C khỏi ngưỡng bắt đầu thuốc: thuốc được khuyến cáo khi LDL-C ≥1,8 mmol/L ở nguy cơ rất cao và ≥2,6 ở nguy cơ cao, dưới các mốc đó vẫn có thể cân nhắc. Nhập LDL-C tùy chọn để thấy cả hai con số cạnh nhau, và kiểm tra tình trạng tự xếp nguy cơ trước khi tin phần trăm.",
  "compare": "Người đái tháo đường típ 2 40–69 tuổi chưa có ASCVD nên chuyển sang [[score2dm|SCORE2-Diabetes]], vì HbA1c, eGFR và tuổi khởi phát mang thông tin mà SCORE2 bỏ qua. Khi đã có hội chứng vành cấp, tiên lượng thuộc về [[grace|GRACE]] hay [[timi|TIMI]].",
  "together": "Quyết định phòng ngừa thường bắt đầu bằng việc loại trừ các tình trạng tự thân đã xếp nguy cơ cao, chứ không bắt đầu bằng phần trăm. [[egfr|eGFR]] cùng albumin niệu trong [[kdigo_ckd|phân loại KDIGO]] tìm bệnh thận mạn mà SCORE2 không nhìn thấy; [[findrisc|FINDRISC]] hoặc xét nghiệm glucose giúp không bỏ sót đái tháo đường, khi có thì chuyển hẳn sang [[score2dm|SCORE2-Diabetes]] thay vì tính cả hai rồi lấy số lớn hơn. [[bmi|BMI]] bổ sung bối cảnh chuyển hóa nhưng không cộng thêm vào mô hình. SCORE2 sau đó mới ước lượng lợi ích tuyệt đối kỳ vọng; theo dõi dựa trên huyết áp, LDL-C và hút thuốc, không phải tính lại phần trăm mỗi vài tuần. Bất đồng hay gặp là SCORE2 thấp trong khi LDL-C rất cao hoặc có tiền sử gia đình sớm: câu hỏi tiếp theo là có tăng cholesterol gia đình, Lp(a) cao hay mảng xơ vữa dưới lâm sàng không, chứ không phải thang nào thắng. Ngoài app, quyết định còn cần LDL-C, tiền sử gia đình, Lp(a) khi thích hợp, hình ảnh xơ vữa trong ca chọn lọc, nguy cơ chảy máu nếu bàn aspirin, chi phí và ưu tiên của người bệnh.",
  "pitfalls": [
   "Chọn vùng nguy cơ châu Âu rồi trình bày phần trăm như con số đã hiệu chuẩn cho Việt Nam.",
   "Dùng huyết áp đo vội một lần, hoặc huyết áp đã điều trị, mà không ghi nhận bối cảnh.",
   "Trấn an người trẻ có nhiều yếu tố nặng chỉ vì nguy cơ mười năm thấp.",
   "Nhầm cholesterol toàn phần với LDL-C khi nhập số, làm non-HDL-C sai theo."
  ],
  "example": "Nam 55 tuổi, hút thuốc, huyết áp tâm thu 150 mmHg, cholesterol toàn phần 6,0 và HDL-C 1,0 mmol/L cho 13,0% ở vùng trung bình, nhưng cùng người ấy thành 9,9% ở vùng thấp và 23,9% ở vùng rất cao. Vùng hiệu chuẩn là một phần của kết quả.",
  "refs": [
   "SCORE2 Working Group and ESC Cardiovascular Risk Collaboration. SCORE2 risk prediction algorithms. Eur Heart J 2021. doi:10.1093/eurheartj/ehab309",
   "SCORE2-OP Working Group and ESC Cardiovascular Risk Collaboration. SCORE2-OP risk prediction algorithms. Eur Heart J 2021. doi:10.1093/eurheartj/ehab312",
   "Visseren FLJ và cs. 2021 ESC Guidelines on cardiovascular disease prevention. Eur Heart J 2021."
  ]
 },
 "cha2ds2va": {
  "essence": "Thang này đếm gánh nặng yếu tố làm tăng đột quỵ và thuyên tắc hệ thống ở người rung nhĩ, để tìm ra người thật sự nguy cơ thấp. Sức mạnh nằm ở đầu thấp hơn là dự báo từng cá nhân: phân biệt chỉ khiêm tốn, và cùng 3 điểm có thể đến từ đột quỵ cũ hay ba yếu tố nhẹ hơn.",
  "origin": "CHA₂DS₂-VASc ra đời năm 2010 từ 1.084 người rung nhĩ trong Euro Heart Survey, mở rộng CHADS₂ vì thang cũ dồn quá nhiều người vào nhóm trung gian mơ hồ. ESC 2024 bỏ điểm giới tính nữ thành CHA₂DS₂-VA, vì giới tính nữ hành xử giống yếu tố điều biến theo tuổi và yếu tố đi kèm hơn là yếu tố độc lập cố định. Quần thể châu Âu hai thập niên trước khác nay về điều trị và phát hiện rung nhĩ; thứ tự nguy cơ còn dùng được, tỷ lệ tuyệt đối theo điểm thì kém bền.",
  "role": "Nó là yếu tố trung tâm khi cân nhắc chống đông đường uống: ESC 2024 khuyến cáo từ 2 điểm, nên cân nhắc ở 1 điểm, sau khi đã kiểm tra van cơ học, hẹp van hai lá vừa–nặng, bệnh cơ tim phì đại và amyloidosis. Điểm số không tự chọn thuốc, liều hay thời điểm quanh thủ thuật. Nhãn của thang là ESC 2024; không có bản ESC rung nhĩ 2026 nào để app nhận vơ.",
  "reading": "0 điểm không phải miễn nhiễm trọn đời; tuổi và bệnh mới sẽ làm điểm tăng. 1 điểm là vùng quyết định chung. Từ 2 điểm lợi ích kỳ vọng rõ hơn, nhưng chênh 4 và 5 điểm hiếm khi đổi quyết định bắt đầu thuốc. Tuổi tính theo bậc, nên sinh nhật có thể làm điểm nhảy dù nguy cơ tăng liên tục.",
  "compare": "[[hasbled|HAS-BLED]] nhìn phía chảy máu của cùng quyết định, còn [[ehra|mEHRA]] đo triệu chứng rung nhĩ gây ra; người không triệu chứng vẫn có thể cần chống đông, và người rất khó chịu vẫn có thể nguy cơ đột quỵ thấp.",
  "together": "Một quyết định chống đông hoàn chỉnh đi theo thứ tự: xác nhận rung nhĩ và loại trừ bệnh van cần warfarin bằng siêu âm tim, tính CHA₂DS₂-VA để hỏi có lợi ích kỳ vọng không, rồi dùng [[hasbled|HAS-BLED]] để tìm yếu tố chảy máu sửa được trước và trong khi điều trị. [[crcl|CrCl theo Cockcroft–Gault]] vào cuộc khi xét thuốc và liều, vì nhãn nhiều DOAC dựa trên CrCl chứ không phải [[egfr|eGFR]]; [[qtc|QTc]] chỉ liên quan nếu đang tính thuốc chống loạn nhịp, còn [[ehra|mEHRA]] dẫn nhánh kiểm soát triệu chứng riêng. Hai thang nguy cơ dùng chung tuổi, tăng huyết áp và đột quỵ, nên chúng thường cao cùng nhau và không phải hai bằng chứng độc lập để trừ điểm cho nhau. Bất đồng kinh điển CHA₂DS₂-VA cao kèm HAS-BLED cao vì thế không hỏi thang nào thắng, mà hỏi phần nào của chảy máu sửa được, có tổn thương đang chảy máu không, và theo dõi sát ra sao. Ngoài app còn cần công thức máu, gan thận, tương tác thuốc, tuân thủ, chi phí và lựa chọn của người bệnh.",
  "pitfalls": [
   "Cộng cả tuổi 65–74 lẫn tuổi từ 75, hoặc vẫn cộng điểm nữ rồi gọi là CHA₂DS₂-VA.",
   "Tính tăng huyết áp chỉ khi đo cao hôm nay, bỏ qua người đang điều trị.",
   "Ghi bệnh mạch máu cho mọi mảng xơ vữa nhỏ thay vì nhồi máu cũ, PAD hay mảng động mạch chủ.",
   "Tính một lần rồi không bao giờ đánh giá lại khi tuổi và bệnh đồng mắc thay đổi."
  ],
  "example": "Nữ 60 tuổi không yếu tố nào khác được 0 điểm CHA₂DS₂-VA, dù thang cũ cho 1 điểm vì giới tính. Nữ 72 tuổi có tăng huyết áp và đái tháo đường được 3 điểm; việc bỏ giới tính không làm người thứ hai thành nguy cơ thấp, nó chỉ ngừng phạt người thứ nhất.",
  "refs": [
   "Lip GYH và cs. Refining clinical risk stratification for predicting stroke and thromboembolism in atrial fibrillation. Chest 2010.",
   "Van Gelder IC và cs. 2024 ESC Guidelines for the management of atrial fibrillation. Eur Heart J 2024. doi:10.1093/eurheartj/ehae176",
   "Joglar JA và cs. 2023 ACC/AHA/ACCP/HRS Guideline for atrial fibrillation. Circulation 2024."
  ]
 },
 "hasbled": {
  "essence": "HAS-BLED hữu ích nhất khi đọc như danh sách kiểm tra yếu tố chảy máu, không phải máy dự báo. Nó gom thứ sửa được, như huyết áp trên 160 mmHg, NSAID, rượu, với thứ không sửa được như tuổi. Tổng điểm che mất khác biệt ấy; giá trị nằm ở việc mở điểm ra. Nó không phải giấy phép từ chối chống đông.",
  "origin": "Pisters và cộng sự công bố thang năm 2010 từ 3.978 người rung nhĩ trong Euro Heart Survey, với 53 biến cố chảy máu nặng trong một năm và C-statistic 0,72 ở đoàn hệ xây dựng. Thời ấy warfarin chiếm ưu thế, vì vậy INR dao động là một mục riêng. Ở người dùng DOAC hôm nay, mục ấy thường trống, trong khi suy thận, cân nặng thấp và tương tác thuốc lại quan trọng hơn thang gợi ý. ESC 2024 cũng không còn chỉ định một thang chảy máu cụ thể. Nguồn của thang là Pisters 2010, đặt trong bối cảnh ESC 2024 không chỉ định một thang chảy máu cụ thể.",
  "role": "Vai trò đúng của nó là nhắc sửa yếu tố có thể sửa, hẹn theo dõi sát hơn và kiểm tra lại thuốc đi kèm. Từ 3 điểm là tín hiệu thận trọng, không phải chống chỉ định. Quyết định bắt đầu hay ngừng chống đông còn phụ thuộc nguy cơ thuyên tắc, tổn thương chảy máu thật, thủ thuật sắp tới và ý muốn người bệnh.",
  "reading": "Dưới 3 điểm không bảo đảm an toàn khi thiếu máu hay tiểu cầu thấp, những thứ thang không hỏi. Từ 3 điểm, hãy phân biệt điểm do tuổi với điểm do NSAID, rượu, huyết áp không kiểm soát. Xu hướng sau can thiệp đáng tin hơn một lần chấm.",
  "compare": "[[cha2ds2va|CHA₂DS₂-VA]] là phía lợi ích của chống đông rung nhĩ. [[improve|IMPROVE]] đánh giá chảy máu trong lúc nằm viện ở người bệnh nội khoa cấp và đi cùng [[padua|Padua]] cho dự phòng VTE; mang HAS-BLED sang bài toán dự phòng nằm viện là dùng sai quần thể. [[crcl|CrCl]] không phải thang chảy máu nhưng thường quyết định liều an toàn hơn là tổng điểm.",
  "together": "Trong rung nhĩ, [[cha2ds2va|CHA₂DS₂-VA]] trả lời trước câu hỏi chống đông có lợi ích kỳ vọng không; HAS-BLED tiếp nối bằng cách hỏi điều trị ấy có thể làm an toàn hơn thế nào. [[crcl|CrCl]] và cân nặng giúp xét thuốc, liều, còn [[qtc|QTc]] chỉ thêm vào khi bàn thuốc chống loạn nhịp. Sau khi bắt đầu, hãy mở lại thang mỗi khi huyết áp, thận hay thuốc thay đổi. Nó dùng chung tuổi, tăng huyết áp và đột quỵ với CHA₂DS₂-VA, nên hai điểm cùng cao là điều dự kiến, không phải bằng chứng độc lập triệt tiêu nhau. Khi HAS-BLED thấp nhưng người bệnh thiếu máu rõ hoặc vừa xuất huyết tiêu hóa, bất đồng ấy chỉ ra biến thang không hỏi; câu hỏi tiếp theo là nguồn chảy máu và xét nghiệm, không phải tin con số thấp. Ngoài app còn cần hemoglobin, tiểu cầu, gan thận, nội soi hay hình ảnh khi có chỉ định, tương tác thuốc, nguy cơ ngã trong bối cảnh thật và kế hoạch quanh thủ thuật.",
  "pitfalls": [
   "Chấm tăng huyết áp cho mọi người có chẩn đoán tăng huyết áp, dù mục này đòi huyết áp tâm thu trên 160 mmHg.",
   "Dùng từ 3 điểm để ngừng chống đông mà không xét nguy cơ đột quỵ.",
   "Chấm INR dao động cho người chưa từng dùng warfarin hoặc đang dùng DOAC.",
   "Bỏ qua thuốc mua tự do, nhất là NSAID và thuốc giảm đau phối hợp."
  ],
  "example": "Người 70 tuổi, huyết áp tâm thu 170 mmHg, dùng NSAID hằng ngày và uống rượu nhiều được 4 điểm. Ba trong bốn điểm ấy có thể thay đổi; sau kiểm soát huyết áp, đổi giảm đau và giảm rượu, bài toán an toàn khác hẳn dù tuổi vẫn còn đó.",
  "refs": [
   "Pisters R và cs. A novel user-friendly score (HAS-BLED) to assess 1-year risk of major bleeding in patients with atrial fibrillation. Chest 2010.",
   "Van Gelder IC và cs. 2024 ESC Guidelines for the management of atrial fibrillation. Eur Heart J 2024. doi:10.1093/eurheartj/ehae176"
  ]
 },
 "heart": {
  "essence": "HEART ước lượng nguy cơ biến cố tim mạch lớn trong sáu tuần ở người đau ngực chưa rõ nguyên nhân tại cấp cứu. Nó không chẩn đoán nhồi máu cơ tim. Điểm mạnh là buộc ta cộng bệnh sử, ECG, tuổi, yếu tố nguy cơ và troponin đầu thành phán đoán có cấu trúc; điểm yếu cũng ở đó, vì bệnh sử chủ quan, troponin đầu chỉ là một khung hình.",
  "origin": "Six và cộng sự ở Hà Lan đề xuất thang năm 2008 trên 122 người đau ngực, mô phỏng tinh thần đơn giản của thang Apgar. Nghiên cứu thẩm định tiến cứu của Backus năm 2013 gồm 2.440 người tại mười bệnh viện Hà Lan, ghi nhận MACE sáu tuần 1,7% ở 0–3 điểm, 16,6% ở 4–6 và 50,1% ở 7–10. Troponin thời ấy chưa phải độ nhạy cao, và MACE gồm cả tái tưới máu, đầu ra chịu ảnh hưởng thực hành địa phương. Bối cảnh vành cấp hiện hành của app là ESC ACS 2023 cùng ACC/AHA ACS 2025; không có bản ESC ACS 2026.",
  "role": "Nó hỗ trợ phân luồng sau troponin nối tiếp và đánh giá đầy đủ. Nó không cho xuất viện một mình khi đau đang diễn tiến, huyết động không ổn định, ECG thiếu máu rõ hay troponin lấy quá sớm. Điểm thấp chỉ mở cửa xuất viện khi đủ mọi điều kiện đi kèm: troponin độ nhạy cao nối tiếp không tăng theo phác đồ cơ sở, ECG không thiếu máu tiến triển, hết đau, huyết động ổn, không rối loạn nhịp hay suy tim, nguyên nhân nguy hiểm khác đã được xét, và có hẹn tái khám cùng hướng dẫn quay lại. Thiếu một điều kiện thì điểm thấp không đủ.",
  "reading": "0–3 là thấp chứ không phải bằng không; 1,7% trong thẩm định gốc vẫn là con số cần tôn trọng. 4–6 là vùng rộng nhất và ít quyết đoán nhất, nơi động học troponin độ nhạy cao thường làm thay đổi hướng đi. Từ 7, nguy cơ cao rõ. Chênh một điểm quanh 3 và 4 thường là khác biệt chấm bệnh sử, không phải ranh giới sinh học.",
  "compare": "Khi chẩn đoán hội chứng vành cấp đã vững, [[grace|GRACE]] và [[timi|TIMI]] tiên lượng trong quần thể đã bệnh; HEART sinh ra sớm hơn, lúc đau ngực còn chưa phân loại. [[wells|Wells]] mở nhánh thuyên tắc phổi hay huyết khối tĩnh mạch khi bệnh cảnh gợi ý, còn HEART thấp không loại trừ bóc tách động mạch chủ, thuyên tắc phổi hay viêm cơ tim.",
  "together": "Chuỗi cấp cứu bắt đầu bằng ECG ngay, dấu hiệu sinh tồn và loại trừ nguyên nhân nguy hiểm khác; HEART chỉ vào cuộc khi đau ngực vẫn chưa rõ và đã có troponin đầu. Troponin độ nhạy cao nối tiếp theo phác đồ địa phương thường quyết định bước tiếp hơn là tính HEART lại, và khi hội chứng vành cấp được xác nhận, [[grace|GRACE]] hoặc [[timi|TIMI]] mới tiên lượng, trong khi [[killip|Killip]] mô tả suy tim đi kèm. [[wells|Wells]] chạy song song nếu thuyên tắc phổi là khả năng thật. HEART dùng chung tuổi và troponin với GRACE, dùng chung nhiều yếu tố với TIMI, nên ba thang cùng cao không phải ba bằng chứng độc lập. Bất đồng kinh điển là HEART thấp mà troponin đang tăng rõ, hoặc HEART cao chủ yếu vì tuổi và yếu tố nguy cơ trong khi troponin nối tiếp phẳng; câu hỏi tiếp theo là động học, thời điểm lấy mẫu và nguyên nhân tăng troponin khác. Ngoài app còn cần phác đồ troponin cụ thể, ECG cũ, siêu âm tim, hình ảnh mạch vành khi thích hợp và điều kiện tái khám.",
  "pitfalls": [
   "Chấm bệnh sử 2 điểm cho mọi đau ngực, làm thang mất khả năng phân biệt.",
   "Dùng troponin đầu âm tính lấy rất sớm để kết luận an toàn.",
   "Áp thang cho STEMI rõ, sốc, hoặc đau ngực đã có chẩn đoán khác.",
   "Nhầm giới hạn trên bình thường của xét nghiệm địa phương với ngưỡng trong bài gốc."
  ],
  "example": "Người 58 tuổi, bệnh sử nghi ngờ vừa, ECG bình thường, một yếu tố nguy cơ và troponin đầu không tăng được 3 điểm. Nếu troponin nối tiếp tăng rõ, động học ấy quan trọng hơn nhãn thấp ban đầu; thang đã làm xong việc sàng lọc và phải nhường chỗ cho chẩn đoán.",
  "refs": [
   "Six AJ, Backus BE, Kelder JC. Chest pain in the emergency room: value of the HEART score. Neth Heart J 2008.",
   "Backus BE và cs. A prospective validation of the HEART score for chest pain patients at the emergency department. Int J Cardiol 2013.",
   "Byrne RA và cs. 2023 ESC Guidelines for the management of acute coronary syndromes. Eur Heart J 2023."
  ]
 },
 "timi": {
  "essence": "TIMI không phải một thang mà là hai thang chung tên. Bản UA/NSTEMI đếm bảy mục bằng nhau để ước lượng tử vong, nhồi máu mới hoặc tái phát, hay thiếu máu nặng cần tái tưới máu khẩn trong 14 ngày. Bản STEMI có trọng số 0–14 và dự báo tử vong 30 ngày. Cả hai đều tiên lượng sau khi đã nghĩ tới hội chứng vành cấp; chúng không chẩn đoán đau ngực.",
  "origin": "Antman công bố bản UA/NSTEMI năm 2000, xây trên 1.957 người trong TIMI 11B và kiểm tra thêm ở ESSENCE. Morrow công bố bản STEMI cùng năm 2000 từ 14.114 người đủ điều kiện tiêu sợi huyết trong InTIME II. Quần thể thử nghiệm chọn lọc hơn đời thực, thuộc thời trước troponin độ nhạy cao và can thiệp tiên phát phổ biến. Gradient còn có ích, phần trăm tuyệt đối là số của thời ấy. Bối cảnh vành cấp hiện hành của app là ESC ACS 2023 cùng ACC/AHA ACS 2025; không có bản ESC ACS 2026.",
  "role": "TIMI giúp trao đổi nhanh về tiên lượng sớm và nhận diện người cần theo dõi sát. Trong NSTE-ACS, nó chỉ là một yếu tố khi cân nhắc thời điểm xâm lấn; đau kháng trị, huyết động, rối loạn nhịp, ECG, động học troponin và GRACE đều có tiếng nói riêng. Ở STEMI, điểm cao không trì hoãn tái tưới máu.",
  "reading": "Ở UA/NSTEMI, app gắn 0–1 điểm với khoảng 4,7% và 4 điểm với 19,9% biến cố gộp 14 ngày; phần lớn đầu ra không phải tử vong. Ở STEMI, tử vong 30 ngày gốc đi từ dưới 1% ở 0 điểm tới 35,9% khi trên 8. Bảy mục UA/NSTEMI bằng điểm nhau chỉ vì đơn giản hóa, nên chênh một điểm do aspirin tuần qua không mang cùng ý nghĩa như lệch ST kèm troponin tăng.",
  "compare": "[[grace|GRACE]] dùng biến liên tục theo dải, creatinine và [[killip|Killip]], vì vậy thường phân biệt tử vong tốt hơn trong NSTE-ACS đã xác nhận. [[heart|HEART]] đứng sớm hơn ở đau ngực chưa rõ. Chọn TIMI khi cần ngôn ngữ nhanh tại giường hoặc khi muốn đầu ra gộp 14 ngày, nhưng đừng so trực tiếp phần trăm của nó với tử vong GRACE.",
  "together": "Chuỗi hợp lý bắt đầu ở [[heart|HEART]] và troponin nối tiếp khi đau ngực chưa rõ; sau khi chẩn đoán hội chứng vành cấp, TIMI và [[grace|GRACE]] tiên lượng, [[killip|Killip]] ghi suy tim lâm sàng, và [[scai|SCAI]] chỉ tiếp quản khi có tụt áp hay giảm tưới máu. [[egfr|eGFR]] cùng creatinine giúp chuẩn bị thuốc và chụp mạch, còn [[qtc|QTc]] liên quan khi xét thuốc chống loạn nhịp. TIMI dùng chung tuổi, lệch ST và troponin với GRACE; bản STEMI còn chứa thẳng Killip II–IV, nhịp và huyết áp, nên điểm cùng cao phần nào là cùng một thông tin đếm lại. Bất đồng thường gặp là TIMI thấp mà GRACE cao ở người rất cao tuổi hoặc suy thận, vì TIMI UA/NSTEMI không hỏi creatinine và chỉ cắt tuổi tại 65. Câu hỏi tiếp theo khi ấy là thận, huyết động và siêu âm tim, không phải lấy trung bình hai thang. Ngoài app còn cần ECG nối tiếp, động học troponin, siêu âm tim, nguy cơ chảy máu, giải phẫu mạch vành, thời gian thiếu máu và khả năng can thiệp của hệ thống.",
  "pitfalls": [
   "Trộn hai bản TIMI, hoặc báo phần trăm UA/NSTEMI như tỷ lệ tử vong.",
   "Chấm hẹp mạch vành đã biết khi chưa từng có hình ảnh mạch vành.",
   "Dùng TIMI để loại trừ hội chứng vành cấp ở đau ngực chưa rõ.",
   "Trình bày phần trăm năm 2000 như tiên lượng chính xác với điều trị hôm nay."
  ],
  "example": "Người 68 tuổi NSTEMI, hai cơn đau trong 24 giờ, ST chênh xuống và troponin tăng được TIMI 4/7, tương ứng khoảng 19,9% biến cố gộp 14 ngày trong dữ liệu gốc. Con số ấy nói nguy cơ sớm đáng kể, không nói người này có 19,9% khả năng tử vong.",
  "refs": [
   "Antman EM và cs. The TIMI risk score for unstable angina/non-ST elevation MI. JAMA 2000.",
   "Morrow DA và cs. TIMI risk score for ST-elevation myocardial infarction. Circulation 2000.",
   "Byrne RA và cs. 2023 ESC Guidelines for the management of acute coronary syndromes. Eur Heart J 2023."
  ]
 },
 "grace": {
  "essence": "GRACE ước lượng nguy cơ tử vong trong hội chứng vành cấp từ tám biến lúc nhập viện: tuổi, nhịp tim, huyết áp tâm thu, creatinine, Killip, ngừng tuần hoàn, lệch ST và men tim tăng. App dùng bảng điểm gốc 2003 cho tử vong nội viện, không phải GRACE 2.0 liên tục trên mạng. Sức mạnh của nó là để sinh lý lúc vào viện nói, thay vì chỉ đếm tiền sử.",
  "origin": "Granger và cộng sự xây mô hình năm 2003 trên 11.389 người hội chứng vành cấp trong sổ bộ GRACE giai đoạn 1999–2001, gồm 509 ca tử vong nội viện, với C-statistic 0,83 ở đoàn hệ xây dựng. Sổ bộ gần đời thực hơn thử nghiệm nhưng thuộc thời trước thực hành hiện nay; xếp thứ tự nguy cơ đáng tin hơn từng phần trăm cá nhân. Bối cảnh vành cấp hiện hành của app là ESC ACS 2023 cùng ACC/AHA ACS 2025; không có bản ESC ACS 2026.",
  "role": "Trong NSTE-ACS, điểm trên 140 là một tiêu chí nguy cơ cao của ESC 2023 khi cân nhắc chiến lược xâm lấn sớm. Nó không tự ra chỉ định chụp mạch: đau kháng trị, huyết động không ổn định, rối loạn nhịp đe dọa, biến chứng cơ học và thay đổi ECG động có thể buộc đi sớm hơn bất kể điểm. Ở STEMI, tái tưới máu không chờ GRACE.",
  "reading": "App chia dưới 109, 109–140 và trên 140. Đây là vạch hành chính trên một nguy cơ liên tục; 138 và 142 gần nhau hơn nhiều so với 95 và 180. Vì biến liên tục bị cắt thành dải, creatinine hay huyết áp vừa qua biên có thể nhảy điểm. [[killip|Killip]] mang tới 59 điểm, nên khám phổi và tưới máu cẩn thận quan trọng hơn tranh luận vài điểm creatinine. Trên 140 là một tiêu chí nguy cơ cao mà ở đó xâm lấn sớm trong 24 giờ nên được cân nhắc ở NSTE-ACS, không phải y lệnh chụp mạch. App bỏ phần trăm sáu tháng khỏi nomogram nội viện này, vì đó là đầu ra của mô hình khác.",
  "compare": "[[timi|TIMI]] nhanh hơn và bản UA/NSTEMI dự báo biến cố gộp, còn GRACE giàu sinh lý hơn và tập trung tử vong. [[heart|HEART]] thuộc khâu đau ngực chưa rõ. [[scai|SCAI]] không cạnh tranh với GRACE; nó xếp giai đoạn sốc và đáp ứng điều trị theo thời gian, điều một điểm nhập viện không làm được.",
  "together": "GRACE có nghĩa sau khi hội chứng vành cấp đã được xác nhận bằng ECG và troponin, không phải ở cửa cấp cứu cho mọi đau ngực, nơi [[heart|HEART]] đứng trước. Lúc tính GRACE, [[killip|Killip]] phải đến từ khám thật vì nó nằm trong thang; [[timi|TIMI]] có thể bổ sung ngôn ngữ biến cố sớm nhưng dùng chung tuổi, ST và troponin nên không độc lập. [[egfr|eGFR]] giúp diễn giải creatinine và chuẩn bị thuốc, thuốc cản quang, còn [[scai|SCAI]] tiếp quản việc theo dõi khi huyết động xấu đi, vì GRACE là ảnh chụp nhập viện. Bất đồng Killip I mà GRACE cao rất thường gặp ở người cao tuổi, suy thận, nhịp nhanh hoặc huyết áp thấp: phổi khô không xóa được nguy cơ từ thận và huyết động, và câu hỏi tiếp theo là siêu âm tim, lactate, nước tiểu cùng nguyên nhân nhịp nhanh. Ngược lại, phù phổi rõ thì không chờ điểm thấp hay cao mới xử trí. Ngoài app còn cần siêu âm tim, động học troponin, lactate, nguy cơ chảy máu, bệnh đồng mắc, nguyện vọng người bệnh và nguồn lực can thiệp.",
  "pitfalls": [
   "Gọi bảng điểm gốc trong app là GRACE 2.0, hoặc trộn ngưỡng nội viện với sáu tháng.",
   "Đoán Killip từ huyết áp thay vì khám ran, tĩnh mạch cổ và tưới máu.",
   "Dùng creatinine sau nhiều ngày suy thận cấp rồi coi là điểm nhập viện.",
   "Để điểm dưới 140 lấn át đau kháng trị hay rối loạn nhịp đe dọa."
  ],
  "example": "Người 72 tuổi, nhịp 95, huyết áp tâm thu 130 mmHg, creatinine 110 µmol/L, Killip II, lệch ST và troponin tăng được 196 điểm. Nếu khám lại thật sự là Killip I, điểm còn 176; vẫn cao, cho thấy tuổi và sinh lý đã gánh phần lớn nguy cơ.",
  "refs": [
   "Granger CB và cs. Predictors of hospital mortality in the Global Registry of Acute Coronary Events. Arch Intern Med 2003.",
   "Fox KAA và cs. Decline in rates of death and heart failure in acute coronary syndromes, 1999–2006. JAMA 2007.",
   "Byrne RA và cs. 2023 ESC Guidelines for the management of acute coronary syndromes. Eur Heart J 2023."
  ]
 },
 "killip": {
  "essence": "Killip là mô tả lâm sàng bốn mức của suy tim đi kèm nhồi máu cơ tim cấp, từ không sung huyết tới sốc tim. Nó không phải mô hình hồi quy và không đo phân suất tống máu. Giá trị của nó nằm ở tốc độ: nghe phổi, nhìn tĩnh mạch cổ, sờ da và đo huyết áp đã cho cả nhóm một ngôn ngữ chung về mức sung huyết lúc ấy.",
  "origin": "Killip và Kimball mô tả phân độ năm 1967 từ hai năm kinh nghiệm với 250 người nhồi máu cơ tim trong một đơn vị mạch vành, thời chưa có tái tưới máu hiện đại. Tử vong gốc tăng dốc, khoảng 6% ở độ I tới khoảng 81% ở độ IV. Điều trị đã thay đổi tận gốc từ đó, nên gradient vẫn thật nhưng phần trăm tuyệt đối, kể cả dải app hiển thị, không nên nói với người bệnh như tiên lượng cố định của riêng họ. Bối cảnh vành cấp hiện hành của app là ESC ACS 2023 cùng ACC/AHA ACS 2025; không có bản ESC ACS 2026.",
  "role": "Nó giúp phân luồng theo dõi, nhận diện phù phổi và sốc, đồng thời nuôi biến quan trọng cho GRACE và TIMI STEMI. Nó không xác định nguyên nhân sung huyết: quá tải dịch, hở van hai lá cấp, thủng vách liên thất, suy thất phải và bệnh phổi có thể trông giống nhau ở đầu giường và cần siêu âm tim.",
  "reading": "Độ I không có nghĩa tim bình thường, chỉ là chưa thấy sung huyết. Độ II là ran khu trú, T3 hoặc tĩnh mạch cổ nổi; độ III là phù phổi; độ IV đòi sốc với giảm tưới máu, không chỉ huyết áp hơi thấp. Ranh giới I–II dễ khác nhau giữa người khám, nhất là ở phổi mạn tính. Diễn tiến sau lợi tiểu và tái tưới máu thường nói nhiều hơn một nhãn nhập viện. App không in phần trăm tử vong ở nhãn chính nữa: gradient giữa các độ vẫn thật, nhưng con số tuyệt đối thuộc về thời đại tái tưới máu của đoàn hệ đó.",
  "compare": "[[nyha|NYHA]] đo hạn chế gắng sức mạn tính do người bệnh kể, còn Killip đo sung huyết cấp do thầy thuốc khám. [[scai|SCAI]] chia nhỏ vùng sốc và tiền sốc kèm đáp ứng điều trị. [[framingham|Tiêu chuẩn Framingham]] hỗ trợ nhận diện hội chứng suy tim nói chung, không xếp mức nặng trong nhồi máu cấp.",
  "together": "Killip được khám ngay khi nghi nhồi máu, trước cả khi đủ xét nghiệm, rồi đi vào [[grace|GRACE]] và [[timi|TIMI STEMI]] như một biến thành phần. Vì vậy Killip cao và GRACE cao không phải hai bằng chứng độc lập; một phần GRACE cao chính là Killip. [[pf|Tỷ số P/F]] và [[abg|khí máu]] giúp lượng hóa hô hấp khi phù phổi, [[map|MAP]] hỗ trợ đọc tưới máu, và khi có tụt áp hay giảm tưới máu thì [[scai|SCAI]] trở thành thang theo dõi chính. Sau giai đoạn cấp, [[nyha|NYHA]] mới mô tả cơ năng còn lại. Bất đồng Killip I mà GRACE cao thường do tuổi, thận và huyết động; ngược lại ran nhiều mà huyết áp, lactate và tưới máu vẫn tốt gợi ý sung huyết chưa phải sốc. Câu hỏi tiếp theo ở cả hai phía là siêu âm tim tại giường và nguyên nhân cơ học. Ngoài app còn cần siêu âm tim, X-quang hoặc siêu âm phổi, lactate, nước tiểu, ECG nối tiếp và đáp ứng với oxy, lợi tiểu, tái tưới máu.",
  "pitfalls": [
   "Chấm độ II cho ran do viêm phổi hay COPD mà không xét bối cảnh sung huyết.",
   "Gọi mọi huyết áp thấp là độ IV dù tưới máu mô vẫn tốt.",
   "Sao chép Killip nhập viện nhiều ngày sau khi tình trạng đã đổi.",
   "Dùng phần trăm tử vong kèm theo để tiên lượng chắc chắn cho một người."
  ],
  "example": "Người nhồi máu thành trước có ran ẩm hai đáy phổi, T3, huyết áp 118/76 mmHg, da ấm và tỉnh táo là Killip II, không phải sốc. Nếu sau đó lạnh chi, thiểu niệu và huyết áp tâm thu dưới 90 mmHg, nhãn phải đổi và câu hỏi chuyển sang giai đoạn sốc.",
  "refs": [
   "Killip T, Kimball JT. Treatment of myocardial infarction in a coronary care unit: a two year experience with 250 patients. Am J Cardiol 1967.",
   "Byrne RA và cs. 2023 ESC Guidelines for the management of acute coronary syndromes. Eur Heart J 2023."
  ]
 },
 "scai": {
  "essence": "SCAI xếp sốc tim thành một quỹ đạo A tới E, thay vì hỏi nhị phân có sốc hay không. Ranh giới quan trọng nhất là B sang C: tụt áp hay nhịp nhanh mà tưới máu còn giữ được khác hẳn giảm tưới máu mô thật. Giai đoạn cũng chứa đáp ứng điều trị, nên nó là công cụ trao đổi và theo dõi, không phải điểm tiên lượng tĩnh lúc nhập viện.",
  "origin": "Hội Can thiệp Tim mạch Hoa Kỳ công bố phân loại đồng thuận năm 2019 vì các nhóm điều trị thiếu ngôn ngữ chung, rồi cập nhật năm 2022 sau các nghiên cứu thẩm định. App theo bản 2022, gồm ký hiệu A cho ngừng tuần hoàn. Giai đoạn phụ thuộc dữ liệu đưa vào: lactate, nước tiểu, tri giác, da, vận mạch và diễn tiến. Chỉ chọn mô tả tổng quát trong app thì dễ xếp sai.",
  "role": "Nó giúp kích hoạt nhóm sốc, thống nhất mức nặng khi chuyển tuyến và nhận ra người đang xấu đi dù đã điều trị ban đầu. Nó không tự chỉ định bóng đối xung, Impella hay ECMO. Nguyên nhân sốc, khả năng hồi phục, bệnh đồng mắc, thời gian, tổn thương thần kinh và nguyện vọng người bệnh đều nằm ngoài chữ cái.",
  "reading": "A là có nguy cơ, B là huyết động bắt đầu bất ổn nhưng chưa giảm tưới máu, C là đã có giảm tưới máu mô, D là quỹ đạo xấu đi dù điều trị, E là nguy kịch. SCAI 2026 nhấn mạnh giảm tưới máu và quỹ đạo: giai đoạn C không được định nghĩa bằng thuốc đang dùng, nên một người trên vận mạch liều thấp mà mô vẫn được nuôi tốt không tự thành C, và người chưa kịp dùng thuốc mà lactate tăng, thiểu niệu, da lạnh thì đã ở C. Ký hiệu (A) chỉ thêm khi có ngừng tuần hoàn và khả năng hồi phục thần kinh chưa chắc chắn. App chưa tiếp cận bảng chi tiết 2026 nên không thêm ngưỡng lactate cứng.",
  "compare": "[[killip|Killip]] IV gói toàn bộ sốc trong nhồi máu vào một ô, còn SCAI dùng được cho sốc tim nhiều nguyên nhân và chia nhỏ tiền sốc tới nguy kịch. [[grace|GRACE]] tiên lượng tử vong hội chứng vành cấp lúc nhập viện. [[sofa|SOFA]] đo suy đa tạng nói chung trong hồi sức, hữu ích khi sốc đã lan ra ngoài tim.",
  "together": "Chuỗi thường bắt đầu bằng [[killip|Killip]] ở người nhồi máu hoặc nhận diện suy tim cấp, rồi SCAI tiếp quản ngay khi huyết áp, nhịp hay tưới máu bất ổn. [[map|MAP]] cho một con số tưới máu, [[abg|khí máu]] và lactate kiểm tra mô có thật sự thiếu tưới máu không, [[kdigo_aki|KDIGO AKI]] theo dõi thận, [[pf|P/F]] theo dõi phổi, còn [[sofa|SOFA]] gom suy tạng khi bệnh đã đa hệ. Các thang này dùng chung huyết áp, thận và hô hấp, nên chúng mô tả cùng một cơn bệnh ở độ phân giải khác nhau chứ không cộng thành bằng chứng độc lập. Bất đồng hay gặp là huyết áp còn giữ nhờ co mạch mạnh trong khi lactate tăng và nước tiểu mất: đó không phải giai đoạn B yên tâm, và câu hỏi tiếp theo là cung lượng, áp lực đổ đầy và nguyên nhân bằng siêu âm tim. Ngoài app còn cần siêu âm tim, lactate nối tiếp, huyết động xâm lấn khi thích hợp, liều vận mạch, giải phẫu mạch vành, biến chứng cơ học và mục tiêu điều trị của người bệnh.",
  "pitfalls": [
   "Xếp C chỉ vì huyết áp thấp, dù chưa có bằng chứng giảm tưới máu.",
   "Giữ nguyên giai đoạn nhập viện trong khi lactate và thuốc vận mạch đã đổi.",
   "Quên ký hiệu ngừng tuần hoàn, làm mất thông tin tiên lượng quan trọng.",
   "Đồng nhất giai đoạn E với chỉ định ECMO hoặc với quyết định ngừng điều trị."
  ],
  "example": "Người nhồi máu có huyết áp 86/58 mmHg, nhịp 112, da ấm, tỉnh táo, lactate bình thường và nước tiểu còn tốt gần với B hơn C. Vài giờ sau lạnh chi, lơ mơ, thiểu niệu và lactate tăng dù đã dùng vận mạch thì quỹ đạo đã sang C, thậm chí D nếu vẫn xấu đi.",
  "refs": [
   "SCAI SHOCK Stage Classification, cập nhật 2026 (bảng chi tiết chưa tiếp cận văn bản gốc).",
   "Naidu SS và cs. SCAI SHOCK Stage Classification Expert Consensus Update. 2022."
  ]
 },
 "nyha": {
  "essence": "NYHA đo điều người suy tim cảm nhận khi sống hằng ngày: hoạt động thường có gây mệt, khó thở hay hồi hộp không. Nó là thang cơ năng chủ quan, không phải mức tổn thương tim. Phân suất tống máu 25% vẫn có thể NYHA II, và phân suất bảo tồn vẫn có thể NYHA III. Sự lệch ấy không phải lỗi; nó nhắc rằng triệu chứng và cấu trúc là hai câu hỏi khác nhau.",
  "origin": "Phân độ được chuẩn hóa trong cuốn danh pháp và tiêu chuẩn chẩn đoán bệnh tim của New York Heart Association năm 1964, trước siêu âm tim hiện đại và peptide lợi niệu. Nó sống lâu vì đơn giản. Cái giá là độ tin cậy giữa người chấm chỉ vừa phải: hoạt động thường của mỗi người không giống nhau. ESC suy tim 2026 mở rộng HFrEF cho LVEF <50% và bỏ nhóm HFmrEF; NT-proBNP theo tuổi của bản đó chưa được đối chiếu văn bản gốc nên app không in ngưỡng tuổi.",
  "role": "NYHA giúp ghi nhận gánh nặng triệu chứng, theo dõi đáp ứng điều trị và là một tiêu chí trong nhiều quyết định thuốc hay thiết bị. Nó không chẩn đoán suy tim, không phân kiểu hình và không tự quyết định thuốc. Phân suất tống máu, huyết áp, nhịp, thận, kali, sắt và bệnh đồng mắc đều phải đứng cạnh nó.",
  "reading": "Độ I không hạn chế hoạt động thường, II hạn chế nhẹ, III hạn chế rõ với hoạt động dưới mức thường, IV có triệu chứng khi nghỉ. Ranh giới II–III là nơi mơ hồ nhất, nên hãy neo vào việc cụ thể: đi bao xa, leo mấy tầng, tắm hay mặc áo có khó thở không. Thay đổi một độ kèm cân nặng, phù và khả năng đi lại đáng tin hơn thay đổi chỉ trên giấy.",
  "compare": "[[killip|Killip]] là sung huyết cấp trong nhồi máu do khám, còn NYHA là cơ năng theo thời gian. [[h2fpef|H2FPEF]] ước lượng xác suất HFpEF khi khó thở chưa rõ, [[framingham|Framingham]] gom dấu hiệu suy tim, và [[mmrc|mMRC]] đo khó thở trong bệnh phổi. Một người có thể mMRC cao vì COPD mà NYHA bị chấm cao theo nếu ta không hỏi nguyên nhân.",
  "together": "Khi khó thở chưa rõ nguyên nhân, NYHA chưa nên đi trước chẩn đoán: [[h2fpef|H2FPEF]], [[framingham|Framingham]], peptide lợi niệu và siêu âm tim trả lời có suy tim và kiểu hình nào, trong khi [[mmrc|mMRC]] hay [[cat|CAAT]] giữ nhánh bệnh phổi trong tầm nhìn. Sau khi đã có chẩn đoán, NYHA trở thành thước theo dõi triệu chứng; [[egfr|eGFR]] và điện giải dẫn việc chỉnh thuốc, [[kdigo_ckd|KDIGO]] đặt bệnh thận đi kèm vào bối cảnh, [[cha2ds2va|CHA₂DS₂-VA]] chỉ vào cuộc nếu có rung nhĩ, còn [[killip|Killip]] và [[scai|SCAI]] thay chỗ khi mất bù cấp hay sốc. NYHA dùng chung khó thở với mMRC và H2FPEF nên các thang cùng cao không chứng minh độc lập rằng tim là nguyên nhân. Bất đồng kinh điển là NYHA III mà siêu âm và peptide lợi niệu yên: hãy hỏi thiếu máu, tuyến giáp, phổi, béo phì, mất thể lực và trầm cảm. Ngoài app còn cần siêu âm tim, NT-proBNP, công thức máu, sắt, chức năng thận và điện giải, ECG, hô hấp ký khi thích hợp, cùng mục tiêu sống của người bệnh.",
  "pitfalls": [
   "Chấm theo phân suất tống máu thay vì hỏi người bệnh làm được gì.",
   "Ghi NYHA IV cho khó thở cấp do viêm phổi rồi giữ nhãn ấy sau khi khỏi.",
   "Không neo hoạt động thường vào việc cụ thể, làm mỗi lần khám một độ.",
   "Quy mọi hạn chế gắng sức cho tim khi thiếu máu hay bệnh phổi chưa được xét."
  ],
  "example": "Người suy tim phân suất tống máu giảm đi bộ phẳng được 300 mét nhưng khó thở khi tắm và leo một tầng lầu, nghỉ thì hết: đó là NYHA III, dù lúc ngồi khám trông hoàn toàn thoải mái. Câu hỏi về việc cụ thể làm lộ điều khám lúc nghỉ không thấy.",
  "refs": [
   "New York Heart Association. Nomenclature and Criteria for Diagnosis of Diseases of the Heart and Great Vessels. 1964.",
   "McDonagh TA và cs. 2021 ESC Guidelines for the diagnosis and treatment of acute and chronic heart failure. Eur Heart J 2021.",
   "Heidenreich PA và cs. 2022 AHA/ACC/HFSA Guideline for the Management of Heart Failure. Circulation 2022."
  ]
 },
 "framingham": {
  "essence": "Framingham là một định nghĩa lâm sàng của hội chứng suy tim sung huyết, không phải thang điểm tiên lượng và cũng không cho biết phân suất tống máu hay nguyên nhân. Nó hỏi một câu hẹp: các dấu hiệu ứ dịch và tăng áp lực đổ đầy đã tụ lại đủ nhiều để gọi tên hội chứng chưa? “Đạt” chỉ là ngưỡng đặt tên, không phải ranh giới sinh học.",
  "origin": "McKee và cộng sự công bố bộ tiêu chuẩn năm 1971 từ Framingham Heart Study, đoàn hệ cộng đồng ở Massachusetts bắt đầu theo dõi từ năm 1948, gần như toàn người da trắng và thuộc thời chưa có peptide lợi niệu hay siêu âm tim thường quy. Nguồn gốc dịch tễ đó giải thích cả sức mạnh lẫn chỗ yếu khi dùng cho bệnh nhân Việt Nam hôm nay: khám lâm sàng vẫn rẻ và sẵn, nhưng COPD, lao phổi cũ, bệnh thận, thiếu máu hay phù do thuốc đều có thể giả dạng từng tiêu chuẩn phụ. ESC suy tim 2026 mở rộng HFrEF cho LVEF <50% và bỏ nhóm HFmrEF; NT-proBNP theo tuổi của bản đó chưa được đối chiếu văn bản gốc nên app không in ngưỡng tuổi.",
  "role": "Nó hữu ích nhất ở khâu nhận diện và buộc người khám rà soát có hệ thống, nhất là khi chưa có ngay xét nghiệm. Nó không được phép gánh một mình chẩn đoán hiện đại, phân loại kiểu hình hay quyết định điều trị dài hạn; những việc đó cần peptide lợi niệu, điện tâm đồ, siêu âm tim và tìm nguyên nhân theo khuyến cáo ESC 2021. Kết quả đúng là đạt hay chưa đạt tiêu chuẩn, không phải đã chẩn đoán suy tim: chẩn đoán cần peptide lợi niệu và siêu âm tim cho kiểu hình cùng nguyên nhân.",
  "reading": "App đếm 9 tiêu chuẩn chính và 7 tiêu chuẩn phụ, đạt khi có ít nhất 2 chính hoặc 1 chính kèm ít nhất 2 phụ. Ba chính không “suy tim hơn” hai chính theo nghĩa định lượng, vì bộ tiêu chuẩn chưa từng được hiệu chỉnh thành xác suất. Điều đáng đọc kỹ là chất lượng từng mục: tiếng T3 hay phản hồi gan – tĩnh mạch cổ thuyết phục hơn ho đêm, còn tiêu chuẩn phụ chỉ nên tính khi bệnh khác không giải thích tốt hơn.",
  "compare": "Ba thang quanh suy tim trong app trả lời ba câu hỏi khác nhau. Framingham hỏi hội chứng sung huyết đã rõ chưa; [[nyha|NYHA]] hỏi triệu chứng hạn chế sinh hoạt đến đâu; [[h2fpef|H₂FPEF]] chỉ vào cuộc khi khó thở chưa rõ và phân suất tống máu còn bảo tồn.",
  "together": "Quyết định thật thường là người khó thở này có suy tim không, nặng đến đâu và có thể điều trị an toàn thế nào, nên Framingham chỉ mở đầu chuỗi. Khám và Framingham đi trước để định hướng; [[nyha|NYHA]] ghi lại mức hạn chế thể lực làm mốc so sánh, còn [[h2fpef|H₂FPEF]] chỉ có nghĩa sau khi siêu âm cho thấy phân suất tống máu bảo tồn mà nguyên nhân vẫn chưa rõ. [[egfr|eGFR]] ảnh hưởng thuốc; ở ca cấp, [[pf|tỷ số P/F]], [[abg|khí máu]] và [[news2|NEWS2]] nói về hô hấp, không xác nhận suy tim. Cần nhớ NYHA và Framingham cùng dựa nhiều vào khó thở, phù và khả năng gắng sức, nên hai kết quả cùng xấu không phải hai bằng chứng độc lập cộng dồn được. Bất đồng hay gặp là NYHA III mà Framingham chưa đạt, thường vì đã hết ứ dịch, béo phì, bệnh phổi, thiếu máu hoặc thể lực kém; câu hỏi tiếp theo là khó thở đến từ tim, phổi hay cả hai. App không có những mảnh quyết định nhất: NT-proBNP, điện tâm đồ, X-quang, siêu âm tim, công thức máu, sắt, chức năng tuyến giáp và nguyên nhân nền như thiếu máu cục bộ hay bệnh van.",
  "pitfalls": [
   "Tính tiêu chuẩn phụ dù COPD, suy thận hay amlodipine đã giải thích phù và khó thở tốt hơn.",
   "Loại trừ suy tim chỉ vì chưa đủ tiêu chuẩn ở người vừa đáp ứng lợi tiểu.",
   "Coi bóng tim to trên phim chụp nằm, hít vào kém là tiêu chuẩn chính chắc chắn.",
   "Dùng kết quả để suy ra phân suất tống máu giảm."
  ],
  "example": "Người bệnh khó thở kịch phát về đêm, tĩnh mạch cổ nổi, phù hai mắt cá và khó thở khi gắng sức thường có 2 chính + 2 phụ nên đạt Framingham. Điều này đủ để làm NT-proBNP và siêu âm tim, chưa cho biết kiểu hình.",
  "refs": [
   "McKee PA và cs. The natural history of congestive heart failure: the Framingham study. N Engl J Med 1971;285:1441-1446.",
   "McDonagh TA và cs. 2021 ESC Guidelines for the diagnosis and treatment of acute and chronic heart failure. Eur Heart J 2021;42:3599-3726.",
   "Heidenreich PA và cs. 2022 AHA/ACC/HFSA Guideline for the Management of Heart Failure. Circulation 2022;145:e895-e1032."
  ]
 },
 "ehra": {
  "essence": "EHRA sửa đổi đo gánh nặng triệu chứng mà người bệnh quy cho rung nhĩ, nhìn qua ảnh hưởng lên sinh hoạt và cảm giác khó chịu. Nó không đo gánh nặng rung nhĩ trên Holter, không ước tính nguy cơ đột quỵ và cũng không nói nhịp nhanh đến đâu.",
  "origin": "Phân loại EHRA ra đời năm 2007 trong khuyến cáo của AFNET và European Heart Rhythm Association về thử nghiệm lâm sàng rung nhĩ, khi người ta cần ngôn ngữ chung cho triệu chứng. Năm 2014, Wynn và cộng sự kiểm định nó trên 362 bệnh nhân rung nhĩ và tách bậc 2 thành 2a, 2b, vì nhóm cũ gộp cả người không hề khó chịu với người bị triệu chứng làm phiền rõ. ESC 2024 vẫn dùng bản sửa đổi này. Với người Việt Nam, hãy hỏi “sinh hoạt” theo việc thật: leo cầu thang, làm ruộng, chăm cháu.",
  "role": "EHRA trả lời câu hỏi điều trị kiểm soát tần số hay kiểm soát nhịp đang cần giải quyết bao nhiêu khó chịu, và nó cho mốc để so trước với sau can thiệp. Từ 2b trở lên thường là lúc cuộc trò chuyện về kiểm soát nhịp trở nên đáng giá hơn, nhưng thang không tự chỉ định thuốc chống loạn nhịp hay triệt đốt, và tuyệt đối không quyết định chống đông. Bối cảnh hiện hành vẫn là ESC rung nhĩ 2024.",
  "reading": "Ranh giới quan trọng nhất nằm giữa 2a và 2b: sinh hoạt đều chưa bị hạn chế, khác nhau ở chỗ người bệnh có bị triệu chứng làm khó chịu, lo lắng hay mất tự tin không. Bậc 3 nghĩa là hoạt động thường ngày đã bị ảnh hưởng, bậc 4 là phải ngừng. Chênh một bậc có thể chỉ là nhiễu do ngủ kém hay lo âu; thay đổi bền qua vài lần khám đáng tin hơn.",
  "compare": "[[cha2ds2va|CHA₂DS₂-VA]] lo chuyện đột quỵ, [[hasbled|HAS-BLED]] chỉ ra yếu tố chảy máu sửa được, còn EHRA lo chuyện triệu chứng; ba thang không thay nhau được. Khi khó thở là triệu chứng chính, [[nyha|NYHA]] và [[h2fpef|H₂FPEF]] giúp kiểm tra xem suy tim có đang mượn tên rung nhĩ hay không.",
  "together": "Quyết định đầy đủ trong rung nhĩ gồm ít nhất ba việc song song: ngừa đột quỵ, giảm triệu chứng và xử lý bệnh nền, mà EHRA chỉ phụ trách việc thứ hai. Trước hết điện tâm đồ phải xác nhận rung nhĩ; sau đó [[cha2ds2va|CHA₂DS₂-VA]] được tính bất kể người bệnh có triệu chứng hay không, [[hasbled|HAS-BLED]] dùng để sửa yếu tố chảy máu chứ không phải để tự động từ chối chống đông, và EHRA ghi mốc triệu chứng trước điều trị. Nếu khó thở nổi bật, [[nyha|NYHA]] cùng [[h2fpef|H₂FPEF]] khi phân suất tống máu bảo tồn giúp tách phần do suy tim; trước thuốc chống loạn nhịp cần [[qtc|QTc]], còn [[crcl|CrCl]] và [[egfr|eGFR]] liên quan thải trừ thuốc. Tuổi, suy tim và khó thở chồng lấp giữa các thang, nên đừng cộng chúng như bằng chứng độc lập. Bất đồng kinh điển là EHRA 1 nhưng nguy cơ đột quỵ cao, hoặc EHRA 3 dù tần số đã kiểm soát tốt; trường hợp sau nên hỏi tiếp về thiếu máu, tuyến giáp, ngưng thở khi ngủ, bệnh phổi và suy tim. Ngoài app cần điện tâm đồ, siêu âm tim, công thức máu, TSH, thuốc đang dùng và mong muốn của người bệnh về triệt đốt hay thuốc lâu dài.",
  "pitfalls": [
   "Ngừng hoặc không bắt đầu chống đông vì EHRA 1.",
   "Quy mọi khó thở, mệt và đau ngực cho rung nhĩ mà không kiểm tra bệnh đồng mắc.",
   "Bác sĩ tự chấm theo tần số thất thay vì hỏi người bệnh có bị làm khó chịu không.",
   "So sánh trước và sau triệt đốt mà không ghi bậc nền và thuốc đang dùng."
  ],
  "example": "Một người vẫn đi chợ, leo một tầng lầu như cũ nhưng mất ngủ vì hồi hộp và sợ cơn đến bất chợt là EHRA 2b, không phải 2a. Sinh hoạt chưa bị cắt giảm, nhưng triệu chứng đã đủ làm khó chịu để bàn nghiêm túc về kiểm soát nhịp, song song với đánh giá đột quỵ riêng.",
  "refs": [
   "Wynn GJ và cs. The European Heart Rhythm Association symptom classification for atrial fibrillation: validation and improvement through a simple modification. Europace 2014;16:965-972.",
   "Van Gelder IC và cs. 2024 ESC Guidelines for the diagnosis and treatment of atrial fibrillation. Eur Heart J 2024;45:3314-3414."
  ]
 },
 "padua": {
  "essence": "Padua ước tính khả năng thuyên tắc huyết khối tĩnh mạch có triệu chứng ở bệnh nhân nội khoa nhập viện, nhằm tách người có thể hưởng lợi từ dự phòng bằng thuốc khỏi người mà nguy cơ nền quá thấp. Nó không chẩn đoán cục máu đông đang có và không biết gì về chảy máu.",
  "origin": "Barbar và cộng sự ở Padua, Ý, công bố năm 2010. Mô hình được dựng theo kinh nghiệm và y văn rồi kiểm tra tiến cứu trên 1.180 bệnh nhân nội khoa nhập viện trong hai năm, theo dõi tới 90 ngày. Trong đoàn hệ đó, VTE xảy ra ở 11,0% nhóm nguy cơ cao không dự phòng đầy đủ, 2,2% nhóm nguy cơ cao có dự phòng và 0,3% nhóm nguy cơ thấp. Khoa nội ở Ý khác ta về bất động, ung thư và nhiễm trùng, nên số tuyệt đối chỉ là mốc định hướng.",
  "role": "Padua trả lời câu hỏi có nên đưa dự phòng VTE lên bàn cân hay không. Từ 4 điểm là một yếu tố ủng hộ dự phòng bằng thuốc nếu nguy cơ chảy máu cho phép, còn dưới 4 thường nghiêng về vận động sớm và đánh giá lại. Nó không chọn thuốc, liều hay thời gian, và không thay phán đoán về thủ thuật sắp tới. Từ 4 điểm là nguy cơ cao trong nghiên cứu gốc, không phải y lệnh dự phòng; quyết định cần nguy cơ chảy máu, tiểu cầu, thủ thuật sắp tới và vận động dự kiến.",
  "reading": "Ngưỡng 4 là điểm cắt thực dụng, không phải vách đá sinh học: người 3 điểm sắp nằm bất động thêm nhiều ngày có thể đáng lo hơn người 4 điểm sắp đi lại được và ra viện. Vì tình trạng vận động thay đổi nhanh, xu hướng và lần chấm lại khi bệnh chuyển biến quan trọng hơn điểm lúc nhập viện.",
  "compare": "[[improve|IMPROVE]] là phía còn lại của cùng quyết định, ước tính chảy máu ở bệnh nhân nội khoa. [[wells|Wells]] thuộc tình huống khác hẳn: đã có triệu chứng nghi DVT hoặc PE và cần chọn xét nghiệm. [[hasbled|HAS-BLED]] cũng nói về chảy máu nhưng trong bối cảnh chống đông dài hạn cho rung nhĩ, không phải dự phòng nội viện.",
  "together": "Quyết định thật là dự phòng bằng thuốc, bằng cơ học, hay chưa cần gì ngoài vận động, và Padua mới trả lời một nửa. Ngay khi nhập viện, Padua đi cùng [[improve|IMPROVE]] để đặt nguy cơ huyết khối cạnh nguy cơ chảy máu; [[egfr|eGFR]] hoặc [[crcl|CrCl]] và [[bmi|BMI]] sau đó ảnh hưởng tính khả thi và liều nếu chọn thuốc, nhưng không tự tạo chỉ định. [[wells|Wells]] chỉ vào cuộc khi có triệu chứng nghi huyết khối; [[news2|NEWS2]] theo dõi bệnh nền. Padua và IMPROVE dùng chung tuổi và ung thư tiến triển, nên cùng một đặc điểm có thể đẩy cả hai điểm lên; chúng không phải bằng chứng độc lập, và suy thận thì chỉ nằm trong IMPROVE chứ không có trong Padua. Bất đồng khó nhất là cả hai đều cao, chẳng hạn ung thư bất động kèm loét đang chảy máu; lúc đó câu hỏi tiếp theo là nguồn chảy máu có kiểm soát được không, tiểu cầu và thủ thuật sắp tới ra sao, biện pháp cơ học có dùng được không. Ngoài app còn cần tiểu cầu thật, hemoglobin, thuốc chống kết tập hay NSAID, kế hoạch thủ thuật và gây tê tủy sống, tiền sử giảm tiểu cầu do heparin, cùng dự kiến vận động trong vài ngày tới.",
  "pitfalls": [
   "Chấm một lần lúc nhập viện rồi quên chấm lại khi bệnh nhân chuyển ICU hoặc bất động kéo dài.",
   "Tính giảm vận động cho người vẫn tự đi vệ sinh và đi lại trong phòng.",
   "Dùng Padua để xử trí chân đã sưng đau thay vì đi đường chẩn đoán.",
   "Coi điểm cao là chỉ định thuốc mà chưa nhìn chảy máu và tiểu cầu."
  ],
  "example": "Người 74 tuổi viêm phổi, suy tim, nằm giường bốn ngày được 3 điểm bất động cộng 1 tuổi, 1 suy tim hoặc suy hô hấp và 1 nhiễm khuẩn cấp, tổng 6 điểm. App xếp nguy cơ cao; việc tiếp theo là chấm IMPROVE và kiểm tra tiểu cầu, thủ thuật sắp tới, chứ chưa phải kê thuốc ngay từ con số 6.",
  "refs": [
   "Barbar S và cs. A risk assessment model for the identification of hospitalized medical patients at risk for venous thromboembolism: the Padua Prediction Score. J Thromb Haemost 2010;8:2450-2457.",
   "Kahn SR và cs. Prevention of VTE in nonsurgical patients: Antithrombotic Therapy and Prevention of Thrombosis, 9th ed: ACCP Evidence-Based Clinical Practice Guidelines. Chest 2012;141:e195S-e226S.",
   "Schünemann HJ và cs. American Society of Hematology 2018 guidelines for management of venous thromboembolism: prophylaxis for hospitalized and nonhospitalized medical patients. Blood Adv 2018;2:3198-3225."
  ]
 },
 "improve": {
  "essence": "IMPROVE biến nỗi lo mơ hồ “người này dễ chảy máu” thành một ước tính có cấu trúc về chảy máu nặng hoặc có ý nghĩa lâm sàng trong lúc nằm viện. Nó không phải chống chỉ định, không nhìn thấy ổ loét đang rỉ máu trước mắt bạn, và cũng không nói nguy cơ huyết khối lớn đến đâu. Giá trị của nó nằm ở chỗ buộc ta gọi tên yếu tố nào đang làm nguy cơ tăng.",
  "origin": "Decousus và cộng sự công bố năm 2011 từ sổ bộ IMPROVE đa quốc gia, gồm 15.156 bệnh nhân nội khoa cấp tính. Trong 14 ngày đầu, chảy máu tích lũy là 3,2%, và ba yếu tố mạnh nhất lúc nhập viện là loét dạ dày tá tràng tiến triển, chảy máu trong ba tháng trước và tiểu cầu dưới 50 G/L. Dữ liệu là quan sát, bác sĩ đã tự chọn ai được dự phòng, nên đây không phải nguy cơ thuần do thuốc. Bệnh nhân Việt Nam với loét do H. pylori, dùng NSAID hay thuốc đông y không khai, xơ gan do virus, vẫn cần hỏi kỹ ngoài các ô tích.",
  "role": "IMPROVE tham gia quyết định chọn dự phòng bằng thuốc hay cơ học, và mức độ thận trọng khi theo dõi. Từ 7 điểm, nguy cơ chảy máu trong nghiên cứu gốc tăng dốc hơn, nên đó là lời nhắc dừng lại cân nhắc từng ca. Thang không được phép tự mình cấm chống đông khi nguy cơ huyết khối rất cao, cũng không bảo đảm an toàn khi điểm thấp nhưng đang chảy máu thật.",
  "reading": "Điểm có phần thập phân vì trọng số lấy từ tỷ số chênh, nhưng đừng đọc 6,5 và 7,0 như hai thế giới khác nhau. Hãy nhìn thành phần: 7 điểm do loét tiến triển cộng tiểu cầu thấp đáng lo theo cách khác hẳn 7 điểm tích từ tuổi, nam giới, catheter và suy thận vừa. Hãy chấm lại sau nội soi, truyền tiểu cầu hay rút catheter. Từ 7 là nguy cơ chảy máu cao, còn dưới 7 không có nghĩa an toàn: thang không nhìn thấy mọi tổn thương chảy máu, thuốc đi kèm hay thủ thuật sắp tới.",
  "compare": "[[padua|Padua]] hỏi nguy cơ huyết khối, IMPROVE hỏi cái giá chảy máu của việc phòng nó; thiếu một trong hai là quyết định què. [[hasbled|HAS-BLED]] dành cho chống đông dài hạn trong rung nhĩ, đừng mượn nó cho dự phòng nội viện.",
  "together": "Chuỗi quyết định bắt đầu bằng [[padua|Padua]] và IMPROVE chấm cùng lúc lúc nhập viện, vì hỏi chảy máu chỉ có ý nghĩa khi đã biết có gì đáng phòng không. [[egfr|eGFR]] vừa là biến trong IMPROVE vừa ảnh hưởng thải trừ thuốc dự phòng, còn [[kdigo_aki|KDIGO AKI]] giúp nhận ra thận đang xấu đi nên điểm hôm qua đã cũ; [[bmi|BMI]] và cân nặng thật liên quan liều nếu vẫn chọn thuốc. Nếu sau đó xuất hiện triệu chứng nghi huyết khối, câu hỏi đổi hẳn và [[wells|Wells]] mới là thang phù hợp. Tuổi và ung thư xuất hiện ở cả Padua lẫn IMPROVE, còn tuổi, suy thận và chảy máu trước đó lại chồng với [[hasbled|HAS-BLED]], nên nhiều thang cùng báo động không đồng nghĩa nhiều bằng chứng độc lập. Bất đồng điển hình là Padua cao kèm IMPROVE cao, hoặc IMPROVE thấp nhưng bệnh nhân vừa nôn ra máu; trường hợp sau, dấu hiệu trước mắt thắng mọi mô hình và câu hỏi là nguồn chảy máu ở đâu, đã cầm chưa. App không có nội soi, diễn biến hemoglobin, thuốc chống kết tập, NSAID, thủ thuật sắp tới hay khả năng dùng biện pháp cơ học.",
  "pitfalls": [
   "Cộng trùng hai dải tuổi hoặc hai mức suy thận, dù app đã chặn phần nào.",
   "Coi dưới 7 điểm là giấy phép an toàn khi đang có chảy máu hoạt động.",
   "Giữ nguyên nhãn nguy cơ cao sau khi loét đã điều trị và tiểu cầu hồi phục.",
   "Quên hỏi NSAID, thuốc giảm đau mua ngoài và thủ thuật sắp tới."
  ],
  "example": "Người nam 74 tuổi, eGFR 45 mL/phút/1,73 m², được 1,5 điểm tuổi, 1 điểm nam và 1 điểm suy thận vừa, tổng 3,5. Nếu người này có thêm loét dạ dày tá tràng tiến triển, cộng 4,5 thành 8,0 điểm và cán cân đổi hẳn, dù nguy cơ huyết khối không hề thay đổi.",
  "refs": [
   "Decousus H và cs. Factors at admission associated with bleeding risk in medical patients: findings from the IMPROVE investigators. Chest 2011;139:69-79.",
   "Kahn SR và cs. Prevention of VTE in nonsurgical patients: ACCP Evidence-Based Clinical Practice Guidelines, 9th ed. Chest 2012;141:e195S-e226S.",
   "Schünemann HJ và cs. American Society of Hematology 2018 guidelines for management of venous thromboembolism: prophylaxis for hospitalized and nonhospitalized medical patients. Blood Adv 2018;2:3198-3225."
  ]
 },
 "wells": {
  "essence": "Wells ước tính xác suất lâm sàng trước xét nghiệm khi đã nghi huyết khối tĩnh mạch sâu chi dưới hoặc thuyên tắc phổi. Nó không chẩn đoán và cũng không loại trừ. Cùng một D-dimer có ý nghĩa khác nhau tùy xác suất ban đầu; thang giúp chọn xét nghiệm tiếp theo.",
  "origin": "Philip Wells và cộng sự xây dựng quy tắc DVT năm 1997, quy tắc PE năm 2000, rồi sửa DVT năm 2003 bằng cách thêm tiền sử DVT và dùng mô hình hai mức nhiều khả năng hay ít khả năng. Các đoàn hệ chủ yếu là bệnh nhân ngoại trú và cấp cứu ở Canada và châu Âu, nơi D-dimer và hình ảnh sẵn có. Ở Việt Nam, lao, ung thư và nhiễm trùng làm D-dimer dương tính thường hơn, CTPA lại không sẵn đều, nên bước này càng đáng làm cẩn thận.",
  "role": "Wells trả lời câu hỏi nên làm D-dimer để loại trừ hay đi thẳng tới siêu âm, CTPA theo phác đồ đã chọn. Nó không quyết định chống đông dài hạn, không phân tầng độ nặng PE, và không được dùng để trì hoãn hồi sức hay hình ảnh khi huyết động không ổn định.",
  "reading": "App dùng mô hình hai mức: PE trên 4 điểm là nhiều khả năng, từ 4 trở xuống là ít khả năng; DVT có chín mục dương mỗi mục 1 điểm, trừ 2 nếu chẩn đoán khác ít nhất cũng khả dĩ, và từ 2 là nhiều khả năng. Gần ngưỡng, một mục chủ quan có thể lật nhãn, nên hãy đọc điểm cùng lý do từng mục thay vì tin nhãn tuyệt đối. “Ít khả năng” không phải bằng không; chỉ D-dimer âm tính đúng chuẩn mới đủ loại trừ. App hiện cả hai mô hình vì các phác đồ dùng khác nhau: PE hai mức cắt tại 4, ba mức là <2, 2–6, >6; DVT hai mức cắt tại 2, ba mức là ≤0, 1–2, ≥3. Điểm DVT bằng 2 vì thế vừa là nhiều khả năng vừa là trung bình, tùy mô hình. Đừng trộn Wells với D-dimer hiệu chỉnh tuổi hay YEARS một cách vô điều kiện — mỗi phác đồ được thẩm định như một gói trọn vẹn.",
  "compare": "[[spesi|sPESI]] chỉ bắt đầu sau khi PE đã được xác nhận và hỏi nguy cơ tử vong 30 ngày, nên hai thang không cạnh tranh nhau. [[padua|Padua]] dành cho người chưa có triệu chứng huyết khối để cân nhắc dự phòng. [[curb65|CURB-65]] hay [[pf|tỷ số P/F]] có thể mô tả viêm phổi và giảm oxy, nhưng không ước tính xác suất PE.",
  "together": "Quyết định thật là có cần hình ảnh ngay không, có thể loại trừ an toàn bằng D-dimer không, và nếu xác nhận PE thì theo dõi ở mức nào. Wells đi đầu tiên, trước xét nghiệm; D-dimer hoặc CTPA, siêu âm nằm ngoài app là bước giữa không thể bỏ, rồi [[spesi|sPESI]] mới có nghĩa khi PE đã xác nhận và huyết động đã được đánh giá. [[map|MAP]], [[news2|NEWS2]] và [[pf|tỷ số P/F]] mô tả sinh lý trong lúc chờ; [[egfr|eGFR]] liên quan cản quang. Nhịp tim nhanh, ung thư và bất động xuất hiện ở cả Wells, sPESI lẫn [[padua|Padua]], nên điểm cao ở nhiều thang phần lớn là cùng một câu chuyện kể lại, không phải bằng chứng độc lập. Bất đồng kinh điển là Wells thấp mà lâm sàng vẫn nghi mạnh, thường vì mục chẩn đoán khả dĩ bị chấm dè dặt, triệu chứng không điển hình, hoặc giảm oxy không giải thích được; lúc đó cần hỏi lại chẩn đoán thay thế có thật sự giải thích toàn cảnh không, thay vì để nhãn “ít khả năng” kết thúc suy nghĩ. Ngoài app còn cần D-dimer đúng chuẩn, CTPA hoặc siêu âm, điện tâm đồ, troponin, hình ảnh thất phải, thai kỳ, dị ứng cản quang và nguy cơ chảy máu nếu phải chống đông trong lúc chờ.",
  "pitfalls": [
   "Chấm Wells sau khi đã biết D-dimer hoặc CTPA rồi vô thức sửa mục chủ quan cho khớp.",
   "Quên trừ 2 điểm DVT khi viêm mô tế bào hay vỡ nang Baker khả dĩ ngang bằng.",
   "Dùng thang DVT cho chi trên hoặc dùng Wells để trì hoãn xử trí sốc.",
   "Coi D-dimer dương tính là xác nhận huyết khối."
  ],
  "example": "Người khó thở cấp có dấu hiệu DVT trên lâm sàng 3 điểm, nhịp tim trên 100 là 1,5 và bất động ba ngày là 1,5, tổng Wells PE 6 điểm, thuộc nhóm nhiều khả năng. Bước hợp lý là hình ảnh thay vì D-dimer; chống đông trong lúc chờ còn tùy chảy máu và thời gian chờ.",
  "refs": [
   "Wells PS và cs. Value of assessment of pretest probability of deep-vein thrombosis in clinical management. Lancet 1997;350:1795-1798.",
   "Wells PS và cs. Derivation of a simple clinical model to categorize patients probability of pulmonary embolism. Thromb Haemost 2000;83:416-420.",
   "Wells PS và cs. Evaluation of D-dimer in the diagnosis of suspected deep-vein thrombosis. N Engl J Med 2003;349:1227-1235.",
   "Konstantinides SV và cs. 2019 ESC Guidelines for the diagnosis and management of acute pulmonary embolism. Eur Heart J 2020;41:543-603."
  ]
 },
 "spesi": {
  "essence": "sPESI là bộ lọc tìm nhóm thuyên tắc phổi cấp có nguy cơ tử vong 30 ngày thấp, hơn là một thước đo độ nặng mịn. Sức mạnh của nó nằm ở điểm 0: không có mục nào trong sáu mục thì tiên lượng thường tốt. Từ 1 điểm trở lên, thang chỉ nói “không còn thấp nữa”, chứ không phân biệt được ai ổn định để theo dõi thường và ai đang tiến tới suy thất phải.",
  "origin": "Jiménez và cộng sự công bố năm 2010, rút gọn PESI gốc 11 biến của Aujesky thành sáu mục nhị phân. Đoàn hệ dựng thang gồm 995 bệnh nhân PE có triệu chứng ở Tây Ban Nha; tử vong 30 ngày là 1,0% ở nhóm 0 điểm và 10,9% ở nhóm từ 1 điểm. Kiểm định ngoài trên 7.106 bệnh nhân của sổ bộ RIETE cho 1,1% và 8,9% tương ứng. Ở Việt Nam, khả năng tái khám, mua thuốc và quay lại kịp khi xấu đi vẫn là phần của quyết định xuất viện.",
  "role": "sPESI tham gia phân tầng nguy cơ và chọn nơi theo dõi sau khi PE đã xác nhận và mất ổn định huyết động đã được loại trừ. Điểm 0 là một yếu tố ủng hộ cân nhắc xuất viện sớm nếu các điều kiện khác cũng thuận. Thang không tự chỉ định tiêu sợi huyết, lấy huyết khối hay ICU; những quyết định đó cần huyết động, hình ảnh thất phải, troponin và nguy cơ chảy máu. Từ 1 điểm là điểm độ nặng tăng, không phải thuyên tắc phổi nguy cơ cao: nguy cơ cao cần mất ổn định huyết động. Khi huyết động ổn định, hình ảnh thất phải và troponin mới tách trung bình-cao khỏi trung bình-thấp. AHA/ACC PE 2026 xếp bối cảnh theo hạng A–E; chi tiết từng hạng chưa tiếp cận văn bản gốc nên app không tự gán hạng.",
  "reading": "Đừng đọc 1, 2 hay 4 điểm như bậc thang đã hiệu chỉnh, vì app và nghiên cứu gốc chủ yếu tách 0 khỏi phần còn lại. Một điểm do tuổi 81 không giống một điểm do huyết áp tâm thu 95 mmHg hay SpO₂ 88%, dù nhãn giống nhau. App ghi khoảng 10,9% cho nhóm từ 1 điểm theo đoàn hệ gốc; đó là trung bình của một nhóm rất không đồng nhất, không phải xác suất cá nhân của người trước mặt bạn.",
  "compare": "[[wells|Wells]] đứng trước chẩn đoán, sPESI đứng sau chẩn đoán; nhầm thứ tự này là nhầm câu hỏi. [[news2|NEWS2]] và [[sofa|SOFA]] theo dõi sinh lý chung, không thay phân tầng PE. [[padua|Padua]] thì thuộc chuyện dự phòng khi chưa có huyết khối.",
  "together": "Chuỗi đầy đủ bắt đầu bằng [[wells|Wells]] để chọn D-dimer hay CTPA, và chỉ khi PE đã xác nhận thì sPESI mới vào việc. Trước sPESI vẫn phải hỏi huyết động bằng [[map|MAP]] và khám tưới máu, vì sốc đặt bệnh nhân vào nhóm nguy cơ cao bất kể điểm. Sau đó [[pf|tỷ số P/F]] hoặc [[abg|khí máu]] làm rõ giảm oxy, [[news2|NEWS2]] hỗ trợ theo dõi diễn biến, còn [[egfr|eGFR]] và [[crcl|CrCl]] liên quan lựa chọn chống đông. Nhịp tim, ung thư và bệnh tim phổi chồng lấp giữa Wells và sPESI, huyết áp lại nằm trong cả sPESI, NEWS2 và SOFA, nên các thang cùng xấu không phải bằng chứng độc lập. Bất đồng quan trọng là sPESI 0 nhưng CT gợi ý quá tải thất phải, hoặc sPESI 1 chỉ vì ung thư trong khi sinh hiệu hoàn toàn ổn; câu hỏi tiếp theo là thất phải và troponin nói gì, nhu cầu oxy và đau ra sao. Ngoài app, quyết định còn cần hình ảnh thất phải trên CT hoặc siêu âm tim, troponin, lactate khi nghi sốc, nguy cơ chảy máu, thuốc chống đông sẵn có và điều kiện theo dõi tại nhà. Thiếu những mảnh đó, điểm 0 chưa phải giấy xuất viện.",
  "pitfalls": [
   "Chấm sPESI khi PE mới chỉ là nghi ngờ.",
   "Coi mọi bệnh nhân từ 1 điểm là “nguy cơ cao” như nhau.",
   "Xuất viện sớm chỉ vì điểm 0 mà chưa xét oxy, đau, thất phải và điều kiện theo dõi.",
   "Để thang làm chậm hồi sức ở người tụt huyết áp."
  ],
  "example": "Người 58 tuổi PE đã xác nhận, không ung thư hay bệnh tim phổi mạn, nhịp tim 92, huyết áp tâm thu 128 mmHg, SpO₂ 95% có sPESI 0. Nếu nhịp tim lên 112, điểm thành 1; hãy đánh giá thất phải và troponin, đừng gán nguy cơ cá nhân 10,9%.",
  "refs": [
   "Jiménez D và cs. Simplification of the pulmonary embolism severity index for prognostication in patients with acute symptomatic pulmonary embolism. Arch Intern Med 2010;170:1383-1389.",
   "Aujesky D và cs. Derivation and validation of a prognostic model for pulmonary embolism. Am J Respir Crit Care Med 2005;172:1041-1046.",
   "Konstantinides SV và cs. 2019 ESC Guidelines for the diagnosis and management of acute pulmonary embolism. Eur Heart J 2020;41:543-603."
  ]
 },
 "h2fpef": {
  "essence": "H₂FPEF ước tính xác suất suy tim phân suất tống máu bảo tồn là lời giải thích cho khó thở khi gắng sức chưa rõ nguyên nhân. Nó không đo trực tiếp áp lực đổ đầy và không phải thang độ nặng.",
  "origin": "Reddy và cộng sự ở Mayo Clinic công bố năm 2018. Đoàn hệ dựng thang gồm 414 người khó thở chưa rõ được chuyển tới làm huyết động xâm lấn khi gắng sức, trong đó 64% thật sự có HFpEF, rồi kiểm tra trên 100 người nữa. Tỷ lệ bệnh cao ở tuyến cuối là lời cảnh báo: xác suất app hiển thị gắn với đoàn hệ đó. Ở phòng khám Việt Nam, nơi lao phổi cũ, COPD, thiếu máu và thể lực kém thường gặp, cùng một điểm số có thể ứng với xác suất thật thấp hơn. BMI trên 30 cũng là ngưỡng phương Tây, nên người Việt thừa cân rõ ở BMI 27 sẽ không được điểm nào. ESC suy tim 2026 mở rộng HFrEF cho LVEF <50% và bỏ nhóm HFmrEF; NT-proBNP theo tuổi của bản đó chưa được đối chiếu văn bản gốc nên app không in ngưỡng tuổi.",
  "role": "Thang trả lời câu hỏi có cần xét nghiệm thêm để chốt HFpEF không. Điểm thấp hướng ta tìm nguyên nhân ngoài tim, điểm cao làm HFpEF đủ khả dĩ trong bối cảnh điển hình, còn vùng giữa là nơi siêu âm gắng sức hoặc huyết động xâm lấn thật sự có giá trị. Nó không tự quyết định thuốc, và không cần thiết khi ứ dịch đã rành rành.",
  "reading": "App xếp 0–1 là thấp, 2–5 là trung bình và từ 6 là cao, kèm xác suất công bố từ khoảng 14% ở 0 điểm tới khoảng 99% ở 9 điểm. Rung nhĩ 3 điểm, béo phì 2 điểm có thể đẩy bệnh nhân qua cả vùng. Điểm 5 vẫn được app gọi là trung bình dù xác suất công bố khoảng 84%; nhãn phục vụ quyết định làm thêm, phần trăm thuộc đoàn hệ gốc. App giữ dải xác suất và bỏ phần trăm từng điểm, vì đoàn hệ chuyển tuyến không phải phòng khám của bạn và bảng phần trăm từng điểm chưa được đối chiếu lại trong văn bản gốc. Thang chỉ thuộc nhánh LVEF ≥50%.",
  "compare": "[[framingham|Framingham]] hỏi hội chứng sung huyết đã rõ chưa, [[nyha|NYHA]] hỏi triệu chứng hạn chế sinh hoạt đến đâu, H₂FPEF hỏi xác suất HFpEF khi phân suất tống máu bảo tồn và chẩn đoán còn mờ. [[gold|GOLD]] cùng [[mmrc|mMRC]] giúp đặt bệnh phổi lên bàn cân thay vì mặc định mọi khó thở là do tim.",
  "together": "Quyết định thật là khó thở này do tim, phổi hay nguyên nhân khác, và có đáng làm xét nghiệm gắng sức hay xâm lấn không. [[framingham|Framingham]] và khám ứ dịch đi trước, [[nyha|NYHA]] ghi mức hạn chế, rồi H₂FPEF chỉ có nghĩa sau siêu âm xác nhận phân suất tống máu bảo tồn và cung cấp E/e′ cùng áp lực động mạch phổi. [[bmi|BMI]], [[egfr|eGFR]] và [[ehra|EHRA]] giúp xét thể trạng, bệnh thận và triệu chứng rung nhĩ. Rung nhĩ, tuổi và khó thở chồng lấp giữa các thang này, nên điểm cùng cao không phải bằng chứng độc lập. Bất đồng kinh điển là NYHA III mà H₂FPEF thấp: người gầy, trẻ hơn, không rung nhĩ vẫn có thể khó thở nặng vì bệnh phổi, thiếu máu, bệnh van, amyloid hay HFpEF không điển hình, và câu hỏi tiếp theo là cơ chế nào chưa được kiểm tra. Ngược lại điểm cao nhờ rung nhĩ và béo phì chưa chứng minh cơn khó thở này do tim. Ngoài app còn cần NT-proBNP, siêu âm tim đầy đủ, điện tâm đồ, công thức máu, sắt, TSH, hô hấp ký, hình ảnh phổi và đôi khi siêu âm gắng sức hay thông tim phải.",
  "pitfalls": [
   "Dùng thang khi phân suất tống máu đã giảm hoặc ứ dịch đã rõ ràng.",
   "Đọc phần trăm của đoàn hệ Mayo như xác suất cá nhân ở phòng khám thường.",
   "Quên rằng BMI 27 ở người Việt có thể đã thừa cân rõ nhưng vẫn 0 điểm cho mục này.",
   "Để rung nhĩ 3 điểm kết thúc việc tìm bệnh phổi và thiếu máu."
  ],
  "example": "Người 68 tuổi, BMI trên 30, dùng hai thuốc hạ áp, E/e′ trên 9, không rung nhĩ và áp lực động mạch phổi chưa tăng được 2 + 1 + 1 + 1 = 5 điểm. App xếp vùng trung bình, xác suất công bố khoảng 84%: đủ nghi để làm thêm, chưa đủ đóng hồ sơ.",
  "refs": [
   "Reddy YNV và cs. A simple, evidence-based approach to help guide diagnosis of heart failure with preserved ejection fraction. Circulation 2018;138:861-870. DOI: 10.1161/CIRCULATIONAHA.118.034646.",
   "McDonagh TA và cs. 2021 ESC Guidelines for the diagnosis and treatment of acute and chronic heart failure. Eur Heart J 2021;42:3599-3726.",
   "Heidenreich PA và cs. 2022 AHA/ACC/HFSA Guideline for the Management of Heart Failure. Circulation 2022;145:e895-e1032."
  ]
 },
 "qtc": {
  "essence": "QTc là khoảng QT đã chuẩn hóa theo nhịp tim, ước tính QT sẽ dài bao nhiêu nếu nhịp ở 60 lần/phút, để so sánh được giữa các lần đo và với ngưỡng quen dùng. Nó là dấu hiệu của thời gian tái cực thất kéo dài, không phải xác suất xoắn đỉnh của riêng một người. Nguy cơ thật còn tùy kali, magiê, thuốc và bệnh nền.",
  "origin": "Cả Bazett và Fridericia đều công bố năm 1920, từ những loạt điện tâm đồ nhỏ thời kỳ đầu, rất lâu trước thuốc chống loạn nhịp hiện đại. Bazett chia QT cho căn bậc hai của RR nên hiệu chỉnh mạnh tay: nhịp nhanh thì thổi phồng QTc, nhịp chậm thì che bớt. Fridericia dùng căn bậc ba, dịu hơn và thường ít lệch hơn ở nhịp cực trị. Vì máy điện tâm đồ và nhiều ngưỡng quen dùng vẫn gắn với Bazett, app hiện cả hai và lấy Fridericia làm số lớn khi nhịp dưới 60 hoặc trên 100 lần/phút.",
  "role": "QTc tham gia quyết định bắt đầu, tiếp tục hay đổi thuốc có nguy cơ kéo dài QT, và mức theo dõi điện tâm đồ cần thiết. Ngưỡng app dùng là trên 450 ms ở nam, trên 460 ms ở nữ cho kéo dài, từ 500 ms là mốc nguy cơ cao; tuyên bố của AHA/ACCF năm 2010 cũng nhấn vào mức trên 500 ms và tăng hơn 60 ms so với nền sau khi dùng thuốc. Đó là mốc rà soát, không phải lệnh cấm mọi thuốc.",
  "reading": "Sai số đo vài chục mili giây là chuyện thường khi sóng T thấp, sóng U dính vào, QRS rộng hay rung nhĩ làm RR thay đổi từng nhịp. Vì vậy 448 và 456 ms không khác nhau thật, còn xu hướng trên cùng công thức, cùng cách đo thì có nghĩa hơn. Luôn nói rõ công thức đã dùng. Kéo dài là QTc ≥450 ms ở nam và ≥460 ms ở nữ — dấu bằng thuộc về phía kéo dài, điều bản trước làm sai. Khoảng 470/480 ms là bách phân vị 99 và từ 500 ms là cảnh báo mạnh. App hiện cả Bazett lẫn Fridericia và ghi rõ công thức nào đang gắn nhãn, vì hai công thức có thể nằm hai phía của một mốc.",
  "compare": "Trong app, QTc đứng khá một mình vì không thang nào khác đo tái cực. [[corr_ca|Canxi hiệu chỉnh]] giúp kiểm tra một nguyên nhân điện giải, [[egfr|eGFR]] gợi ý thuốc có tích lũy không, còn [[ehra|EHRA]] chỉ nói triệu chứng rung nhĩ nặng đến đâu chứ không nói thuốc chống loạn nhịp có an toàn không.",
  "together": "Quyết định thật thường là có dùng được thuốc này không, và nếu dùng thì theo dõi, sửa yếu tố nào trước. Điện tâm đồ nền với QTc đi trước thuốc; [[corr_ca|canxi hiệu chỉnh]] đặt cạnh kali, magiê ngoài app, [[egfr|eGFR]] hoặc [[crcl|CrCl]] cho biết thuốc và chất chuyển hóa có dễ tích lũy không, còn [[kdigo_aki|KDIGO AKI]] cảnh báo thận đang xấu đi giữa đợt điều trị. [[ehra|EHRA]] cho biết lợi ích giảm triệu chứng; [[cha2ds2va|CHA₂DS₂-VA]] vẫn là chuyện chống đông riêng. QTc lặp lại sau khi thuốc đạt nồng độ ổn định hoặc khi điện giải, nhịp tim thay đổi; so sánh phải giữ nguyên công thức, vì Bazett và Fridericia dùng chung QT và RR nên không phải hai bằng chứng độc lập. Bất đồng hay gặp là Bazett dài mà Fridericia bình thường lúc nhịp nhanh, hoặc QTc dài ở người đang rất cần kháng sinh, thuốc chống nôn hay chống loạn nhịp. Lúc đó câu hỏi là phép đo có đúng không, yếu tố nào sửa được, có thuốc thay thế không và theo dõi liên tục có sẵn không. Ngoài app còn cần danh sách thuốc đầy đủ kể cả thuốc mua ngoài, kali, magiê, chức năng gan, điện tâm đồ đo tay, tiền sử ngất và đột tử gia đình.",
  "pitfalls": [
   "Tin số máy in mà không nhìn sóng U, QRS rộng hay nhịp không đều.",
   "So QTc Bazett lần này với Fridericia lần trước rồi kết luận đã cải thiện.",
   "Quên kali, magiê và tương tác thuốc khi QTc dài.",
   "Ngừng thuốc thiết yếu chỉ vì vượt ngưỡng vài mili giây mà chưa đo lại."
  ],
  "example": "Nữ bệnh nhân nhịp tim 110 lần/phút, QT đo được 380 ms: app cho Bazett 515 ms nhưng Fridericia 465 ms và chọn Fridericia làm số chính vì nhịp nhanh. QTc vẫn dài nhẹ, nhưng không còn “trên 500”; hãy đo lại và kiểm tra điện giải, thuốc.",
  "refs": [
   "Bazett HC. An analysis of the time-relations of electrocardiograms. Heart 1920;7:353-370.",
   "Fridericia LS. Die Systolendauer im Elektrokardiogramm bei normalen Menschen und bei Herzkranken. Acta Med Scand 1920;53:469-486.",
   "Drew BJ và cs. Prevention of torsade de pointes in hospital settings: a scientific statement from the American Heart Association and the American College of Cardiology Foundation. Circulation 2010;121:1047-1060."
  ]
 },
 "map": {
  "essence": "MAP ước tính áp lực động mạch trung bình trong một chu chuyển tim, tức áp lực đẩy máu tới cơ quan tốt hơn là riêng huyết áp tâm thu. Nó vẫn chỉ là áp lực, không phải lưu lượng hay tưới máu mô.",
  "origin": "Công thức tâm thu cộng hai lần tâm trương rồi chia ba đến từ sinh lý học: lúc nghỉ, tim ở thì tâm trương lâu hơn tâm thu nên tâm trương được tính nặng gấp đôi. Nhịp rất nhanh, loạn nhịp, bệnh van động mạch chủ nặng hay bóng đối xung đều phá giả định đó; khi cần chính xác, hãy dùng MAP từ đường động mạch.",
  "role": "Trong sốc nhiễm khuẩn, SSC 2026 đặt mục tiêu MAP ban đầu 65 mmHg, riêng tuổi từ 65 là khoảng 60–65 mmHg. Ngoài bệnh cảnh đó app chỉ báo con số, không tô đỏ 65 và không gợi dịch hay vận mạch, vì mục tiêu của một bệnh không phải ngưỡng tưới máu của mọi người. Cũng cần tách định nghĩa khỏi mục tiêu: sốc nhiễm khuẩn Sepsis-3 là cần vận mạch giữ MAP ≥65 kèm lactate >2 mmol/L dù đã bù dịch — đó là tiêu chí gọi tên, không phải đích điều trị cho mọi tuổi.",
  "reading": "64 với 66 mmHg nằm trong sai số đo. Xu hướng, tri giác, nước tiểu và lactate mới cho biết áp lực có đủ không.",
  "compare": "[[news2|NEWS2]] dùng huyết áp tâm thu trong bức tranh cảnh báo sớm, [[sofa|SOFA]] dùng MAP và thuốc vận mạch cho suy tuần hoàn, còn [[qsofa|qSOFA]] chỉ hỏi tâm thu từ 100 mmHg trở xuống.",
  "together": "Quyết định thật là tưới máu đã đủ chưa; MAP chỉ là một tín hiệu. [[news2|NEWS2]] hoặc [[qsofa|qSOFA]] thường đi trước ở khâu nhận diện người xấu đi; MAP sau đó giúp đặt mục tiêu ban đầu và chỉnh vận mạch, còn [[sofa|SOFA]] theo dõi suy cơ quan qua nhiều giờ. [[abg|Khí máu]] kèm lactate, [[pf|tỷ số P/F]], [[kdigo_aki|KDIGO AKI]] và nước tiểu cho biết cơ quan có được nuôi không. Cần nhớ huyết áp nằm trong tất cả các thang này, nên MAP thấp, NEWS2 cao và SOFA tuần hoàn xấu phần lớn là cùng một dữ kiện kể ba lần, không phải bằng chứng độc lập. Bất đồng đáng chú ý là MAP đã 68 mmHg mà lactate vẫn cao, da lạnh, thiểu niệu: áp lực đạt mốc nhưng lưu lượng hoặc phân bố máu có thể vẫn sai, và câu hỏi chuyển sang cung lượng tim, thể tích, nhiễm trùng chưa kiểm soát hay tắc nghẽn. Ngoài app còn cần khám tưới máu, lactate diễn biến, siêu âm tim và tĩnh mạch chủ, nguồn nhiễm, thuốc đang dùng và đáp ứng với dịch.",
  "pitfalls": [
   "Áp mục tiêu 65 mmHg cho mọi bệnh cảnh, kể cả chấn thương sọ não hay người khỏe.",
   "Đuổi theo chênh lệch 2 mmHg thay vì đo lại đúng kỹ thuật và xem xu hướng.",
   "Yên tâm vì MAP đạt mốc dù lactate cao và thiểu niệu.",
   "Tin công thức một phần ba khi nhịp rất nhanh hoặc rung nhĩ đáp ứng thất nhanh."
  ],
  "example": "Huyết áp 88/52 mmHg cho MAP khoảng 64 mmHg. Ở người 70 tuổi đang sốc nhiễm khuẩn, 64 nằm trong khoảng ban đầu 60–65 của SSC 2026; ở người 40 tuổi cùng bệnh cảnh, nó hơi dưới mốc 65; còn ở người trẻ tỉnh, da ấm và không sốc, app chỉ báo con số và việc cần làm là đo lại đúng kỹ thuật.",
  "refs": [
   "Surviving Sepsis Campaign 2026 (mục tiêu MAP ban đầu và sàng lọc bằng NEWS2).",
   "Asfar P và cs. High versus low blood-pressure target in patients with septic shock. N Engl J Med 2014;370:1583-1593."
  ]
 },
 "gold": {
  "essence": "GOLD trong app là hai câu hỏi tách rời đặt cạnh nhau. GOLD 1–4 chỉ nói phổi tắc nghẽn đến mức nào trên hô hấp ký, còn nhóm A, B, E nói người bệnh đang khổ vì triệu chứng ra sao và có hay lên đợt cấp không. Hai trục này thường không đi cùng nhau, nên đừng gộp chúng thành một nhãn độ nặng.",
  "origin": "Khung này ra đời vì FEV₁ dự báo triệu chứng và đợt cấp khá kém. GOLD 2023 gộp C và D thành E, và GOLD 2026 chính thức hạ ngưỡng E xuống chỉ một đợt cấp vừa hoặc nặng trong năm trước; A và B từ nay chỉ dành cho người không có đợt cấp nào. App theo ngưỡng 2026 này. Cần biết hai bất đồng đi kèm: hướng dẫn COPD của Bộ Y tế 2023 vẫn dùng ABCD của GOLD 2022, còn ERS/ATS chẩn đoán tắc nghẽn bằng giới hạn dưới bình thường (LLN) thay vì tỷ số cố định 0,7 — cùng một người có thể mang ba nhãn hợp lệ tùy văn bản bạn đang theo.",
  "role": "Thang này dành cho lúc khởi trị, sau khi chẩn đoán COPD đã được xác nhận bằng FEV₁/FVC sau giãn phế quản dưới 0,7 trong bối cảnh phù hợp. Nó gợi ý điểm bắt đầu của thuốc hít duy trì, chứ không chẩn đoán COPD hay xử trí đợt cấp. Khi đã điều trị một thời gian, câu hỏi chuyển sang đáp ứng, thay vì chấm lại ABE như lúc đầu.",
  "reading": "FEV₁ 49% và 51% dự đoán khác nhãn GOLD nhưng gần như cùng một người bệnh. ABE mong manh hơn nữa vì nó phụ thuộc trí nhớ về đợt cấp: đợt vừa là đợt phải dùng corticoid toàn thân và/hoặc kháng sinh, đợt nặng là đợt đến cấp cứu hoặc nhập viện, nên hãy hỏi theo đúng hai định nghĩa đó thay vì hỏi chung chung năm qua có nặng lên không. Khi mMRC và CAAT bất đồng về triệu chứng, app để CAAT quyết định và hiện cảnh báo; đó là lựa chọn thiết kế của app, dựa trên việc GOLD khuyến khích bộ câu hỏi toàn diện hơn một câu khó thở. ABE là phân nhóm khởi trị — đừng chấm lại ABE mỗi lần tái khám rồi đổi thuốc theo nhóm mới.",
  "compare": "[[mmrc|mMRC]] chỉ hỏi khó thở khi gắng sức, trong khi [[cat|CAAT]] bắt thêm ho, đờm, giấc ngủ và năng lượng, nên hai thang hay cho kết quả khác nhau ở cùng một người. [[bode|BODE]] trả lời câu hỏi khác hẳn là tiên lượng sống còn dài hạn.",
  "together": "Một quyết định khởi trị hoàn chỉnh bắt đầu ngoài app, với hô hấp ký đạt chuẩn và tiền sử phơi nhiễm, vì chưa xác nhận tắc nghẽn thì ABE chưa có nghĩa gì. Sau đó mới tới triệu chứng bằng [[cat|CAAT]] hoặc [[mmrc|mMRC]], cộng tiền sử đợt cấp 12 tháng mà không thang nào trong app tự kiểm chứng được. Bạch cầu ái toan máu, bệnh đồng mắc và khả năng dùng dụng cụ hít là những mảnh tiếp theo, nhất là khi cân nhắc corticoid hít. [[bode|BODE]] chỉ nên thêm khi cần bàn tiên lượng hoặc chuyển tuyến, và phải nhớ BODE đã chứa sẵn FEV₁ với mMRC, nên BODE cao không phải bằng chứng độc lập xác nhận GOLD xấu. Bất đồng hay gặp nhất là FEV₁ rất thấp mà người bệnh nói mình ổn, thường vì họ đã âm thầm bỏ bớt hoạt động, hoặc ngược lại tắc nghẽn nhẹ mà CAAT cao do suy tim, thiếu máu hay lo âu. Câu hỏi cần hỏi tiếp là người này thực sự làm được gì trong ngày và còn bệnh nào khác đang gây triệu chứng. App cũng không có hình ảnh phổi, oxy máu, tình trạng hút thuốc hay tiêm chủng, mà những thứ đó đổi kế hoạch không kém gì nhóm ABE.",
  "pitfalls": [
   "Dùng FEV₁ phần trăm dự đoán để chẩn đoán COPD khi chưa nhìn FEV₁/FVC sau giãn phế quản.",
   "Đếm mọi đợt ho tăng lên là đợt cấp vừa, dù không cần điều trị bổ sung.",
   "Chấm ABE ngay trong đợt cấp, lúc CAAT và mMRC đều đang phình lên.",
   "Dùng ngưỡng E cũ (hai đợt vừa) trong khi GOLD 2026 chỉ cần một đợt vừa hoặc nặng; hoặc ngược lại, chép nhóm E vào hồ sơ theo Bộ Y tế 2023 vốn vẫn là ABCD."
  ],
  "example": "FEV₁ 62% dự đoán, mMRC 1, CAAT 8 và đúng một đợt cấp vừa (một đợt corticoid toàn thân) trong năm qua: GOLD 2026 cho GOLD 2, nhóm E, dù triệu chứng đang ít. Theo ngưỡng 2025 người này từng là nhóm A — đây là nhóm bệnh nhân đổi nhãn nhiều nhất trong đợt cập nhật này. Nếu bỏ đợt cấp đi, mMRC 1 và CAAT 8 cùng ít triệu chứng nên là A; còn mMRC 1 mà CAAT 14 thì hai thang bất đồng và app lấy CAAT, tức nhóm B kèm cảnh báo.",
  "refs": [
   "Global Initiative for Chronic Obstructive Lung Disease. GOLD Report 2026.",
   "Bộ Y tế. Hướng dẫn chẩn đoán và điều trị bệnh phổi tắc nghẽn mạn tính, 2023 (ABCD theo GOLD 2022).",
   "Agustí A và cs. Global Initiative for Chronic Obstructive Lung Disease 2023 Report. Eur Respir J 2023."
  ]
 },
 "mmrc": {
  "essence": "mMRC đo đúng một thứ là khó thở đang chặn hoạt động hằng ngày đến đâu. Nó không đo tắc nghẽn đường thở, không đo ho hay đờm, và càng không nói phổi là thủ phạm. Người đau khớp có thể chấm cao, còn người đã quen sống chậm có thể chấm thấp dù bệnh phổi không nhẹ.",
  "origin": "Thang bắt nguồn từ cách phân độ khó thở của Fletcher đầu thập niên 1950 ở Anh, rồi được đổi số từ 1–5 thành 0–4. Bestall và cộng sự thẩm định nó năm 1999 trên 100 người COPD đi phục hồi chức năng, nhưng chỉ gồm những người khó thở từ mức trung bình trở lên. Trong nghiên cứu đó, độ khó thở đi cùng quãng đi bộ và chất lượng sống, còn FEV₁ thì không đi cùng độ khó thở.",
  "role": "Nó hợp khi cần một câu hỏi nhanh để xếp mức triệu chứng trong [[gold|GOLD]] và để ghi lại giới hạn hoạt động qua các lần khám. Ngưỡng từ 2 thường được xem là nhiều triệu chứng. Nhưng một mình nó không nên quyết định nâng bậc thuốc hít, vì nó bỏ sót phần lớn gánh nặng bệnh.",
  "reading": "Khoảng cách giữa các độ không đều nhau. Đi từ 1 lên 2 nghĩa là người bệnh đã chậm hơn người cùng tuổi trên đường bằng, còn từ 3 lên 4 là mất khả năng ra khỏi nhà, một bước nhảy về đời sống lớn hơn nhiều. Thang chỉ có năm nấc nên khá trơ với thay đổi nhỏ; đổi một độ đáng để hỏi kỹ hơn là vội kết luận điều trị thất bại. mMRC từ 2 chỉ nói khó thở thuộc phía nhiều triệu chứng; nó không tương ứng nhóm B hay E, vì đợt cấp quyết định E trước và CAAT quyết định triệu chứng khi hai thang bất đồng.",
  "compare": "[[cat|CAAT]] nhạy hơn vì hỏi tám mặt của đời sống, và nhiều người mMRC 0–1 vẫn có CAAT từ 10 trở lên. [[nyha|NYHA]] trông giống mMRC nhưng gắn với triệu chứng suy tim và có ngưỡng quyết định riêng, nên không thay thế cho nhau được. Trong [[bode|BODE]], mMRC là một trong bốn mảnh tiên lượng chứ không còn đứng một mình.",
  "together": "mMRC thường mở đầu buổi khám COPD ổn định, vì nó nhanh và cho biết khó thở có đang giới hạn đời sống không. Nếu câu trả lời gợi ý triệu chứng nhiều, hoặc nếu nó thấp đến mức đáng ngờ, [[cat|CAAT]] sẽ cho bức tranh đầy hơn trước khi đưa cả hai vào [[gold|GOLD]] cùng hô hấp ký và tiền sử đợt cấp. [[bode|BODE]] đến sau, khi cần tiên lượng dài hạn và đã có nghiệm pháp đi bộ sáu phút. Cần nhớ mMRC nằm sẵn trong GOLD lẫn BODE, nên ba kết quả cùng xấu phần nhiều chỉ là cùng một câu trả lời được đếm ba lần. Bất đồng kinh điển là mMRC thấp mà CAAT cao, hay gặp khi ho đờm, mất ngủ và kiệt sức là vấn đề chính chứ không phải khó thở gắng sức, hoặc khi người bệnh đã tự thu hẹp đời sống để khỏi phải khó thở. Lúc đó đừng chọn thang nào thắng; hãy hỏi họ bỏ những việc gì trong hai năm qua và kiểm tra tim, huyết sắc tố, cân nặng, tâm trạng. Ngoài app vẫn còn thiếu hô hấp ký, SpO₂ lúc nghỉ và khi đi bộ, cùng bệnh đồng mắc, mà thiếu chúng thì chưa biết khó thở này thuộc về cơ quan nào.",
  "pitfalls": [
   "Tự suy độ mMRC từ FEV₁ thay vì hỏi người bệnh làm được gì.",
   "Chấm trong đợt cấp rồi dùng con số đó cho điều trị duy trì.",
   "Xem mMRC 1 là ít triệu chứng mà không kiểm tra CAAT.",
   "Quên hỏi người bệnh có đang tránh gắng sức để khỏi khó thở không."
  ],
  "example": "Người bệnh đi chậm hơn bạn cùng tuổi trên đường bằng và thỉnh thoảng phải dừng lại thở được mMRC 2 trong app, tức vừa chạm ngưỡng nhiều triệu chứng. Con số này đủ để đổi nhóm GOLD, nên cách hỏi về tốc độ đi và việc dừng lại cần cụ thể, không nên ước lượng qua loa.",
  "refs": [
   "Bestall JC và cs. Usefulness of the Medical Research Council dyspnoea scale as a measure of disability in COPD. Thorax 1999.",
   "Fletcher CM. The clinical diagnosis of pulmonary emphysema; an experimental study. Proc R Soc Med 1952.",
   "Jones PW và cs. Comparisons of health status scores with MRC grades in COPD. Eur Respir J 2013."
  ]
 },
 "cat": {
  "essence": "CAAT — tên hiện nay của bộ câu hỏi trước đây gọi là CAT, vẫn tìm được bằng cả hai tên trong app — hỏi COPD đang lấy đi những gì, từ ho đờm đến giấc ngủ và sức lực. Nó đo gánh nặng cảm nhận được, không đo tắc nghẽn hay viêm, nên điểm cao là tín hiệu cần tìm nguyên nhân chứ không chứng minh phổi vừa nặng thêm.",
  "origin": "Jones và cộng sự xây CAAT năm 2009 vì các bộ câu hỏi chất lượng sống cũ quá dài cho phòng khám thường. Từ 21 câu ứng viên, nhóm nghiên cứu rút còn tám câu qua ba nghiên cứu ở châu Âu và Hoa Kỳ với 1.503 người COPD. Trong nghiên cứu gốc, người đang đợt cấp chấm cao hơn người ổn định khoảng năm điểm. Quần thể ấy khác người bệnh Việt Nam về phơi nhiễm và cách diễn đạt triệu chứng, nên điểm từng câu đáng đọc kỹ.",
  "role": "CAAT giúp xếp mức triệu chứng trong [[gold|GOLD]], mở cuộc trò chuyện về điều đang làm phiền người bệnh nhất, và theo dõi đáp ứng sau khi đổi điều trị hay phục hồi chức năng. Nó không chẩn đoán COPD và không nên một mình kích hoạt corticoid hít. Điểm từng mục thường hữu ích hơn tổng, vì mất ngủ và đờm nhiều dẫn tới hai cuộc trò chuyện khác nhau.",
  "reading": "Dưới 10 là ảnh hưởng thấp, 10–20 trung bình, 21–30 cao và trên 30 rất cao theo cách app gắn nhãn. Nghiên cứu tiền cứu của Kon năm 2014 ước tính thay đổi hai điểm là mức nhỏ nhất có ý nghĩa lâm sàng, dù các cách tính khác cho con số cao hơn một chút. Chênh một điểm phần nhiều là nhiễu, còn xu hướng qua ba lần khám đáng tin hơn con số đơn lẻ.",
  "compare": "[[mmrc|mMRC]] chỉ bắt khó thở gắng sức nên hay đánh giá thấp người nhiều ho đờm hoặc mất ngủ. Hai ngưỡng CAAT từ 10 và mMRC từ 2 không tương đương thật sự. [[bode|BODE]] không chứa CAAT, nên BODE nói về sống còn còn CAAT nói về đời sống hiện tại.",
  "together": "Trong COPD ổn định, CAAT đi cùng hô hấp ký và tiền sử đợt cấp để tạo thành [[gold|GOLD]], còn [[mmrc|mMRC]] bổ sung riêng mặt khó thở gắng sức mà CAAT chỉ hỏi qua một câu lên dốc. Thứ tự hợp lý là xác nhận chẩn đoán trước, chấm triệu chứng khi bệnh ổn định, rồi mới quyết định khởi trị và hẹn chấm lại CAAT để xem thay đổi có vượt hai điểm không. [[bode|BODE]] thuộc một cuộc trò chuyện khác về tiên lượng, và tuy BODE không chứa CAAT, nó chứa mMRC với FEV₁ nên vẫn không độc lập với phần còn lại của hồ sơ. Bất đồng hay gặp là CAAT cao mà FEV₁ còn khá, và danh sách nghi phạm thường nằm ngoài đường thở như suy tim, trào ngược, ngưng thở khi ngủ, trầm cảm hay thể lực sa sút. Ngược lại, CAAT thấp ở người tắc nghẽn nặng thường nghĩa là họ đã thu hẹp đời sống hoặc đã quen chịu đựng. Cả hai trường hợp đều cần hỏi tiếp về hoạt động thật và bệnh đồng mắc, thay vì tin một con số rồi bỏ con số kia. App không có bạch cầu ái toan, hình ảnh, SpO₂ hay kỹ thuật hít, mà kỹ thuật hít sai một mình cũng đủ giữ CAAT cao dù phác đồ trên giấy rất đẹp.",
  "pitfalls": [
   "Đọc thay đổi một điểm như thể điều trị vừa có tác dụng.",
   "Chấm ngay sau đợt cấp rồi coi đó là mức nền của người bệnh.",
   "Chỉ nhìn tổng điểm mà bỏ qua mục nào đang kéo điểm lên.",
   "Để người nhà hoặc nhân viên y tế trả lời thay người bệnh."
  ],
  "example": "Tám mục lần lượt 3, 3, 2, 2, 2, 2, 2 và 3 cho CAAT 19 trong app, thuộc dải trung bình nhưng đã vượt xa ngưỡng nhiều triệu chứng. Ho, đờm và cạn năng lượng là ba mục cao nhất, nên cuộc trò chuyện nên bắt đầu từ đó thay vì từ con số 19.",
  "refs": [
   "Jones PW và cs. Development and first validation of the COPD Assessment Test. Eur Respir J 2009.",
   "Kon SSC và cs. Minimum clinically important difference for the COPD Assessment Test: a prospective analysis. Lancet Respir Med 2014.",
   "Global Initiative for Chronic Obstructive Lung Disease. GOLD Report 2026."
  ]
 },
 "arf": {
  "essence": "Màn hình này không còn là thang điểm. Bảng ba mức trung bình, nặng, nguy kịch của bản trước không có trong 1493/QĐ-BYT 2015, nên app đã bỏ nó và thay bằng đúng những gì văn bản đó có: tiêu chí khí máu, cộng một danh sách dấu hiệu lâm sàng để đối chiếu. Hai mức nặng và nguy kịch trong văn bản 2015 được mô tả bằng chữ và chưa được thẩm định, vì vậy app không tự xếp mức.",
  "origin": "Bộ Y tế ban hành hướng dẫn suy hô hấp cấp trong 1493/QĐ-BYT năm 2015, với PaO₂ dưới 60 mmHg khi thở khí phòng và/hoặc PaCO₂ trên 50 mmHg, đặt cạnh mô tả định tính về tri giác, công thở và diễn biến. Không có đoàn hệ nào đứng sau các mô tả đó, và cũng không có luật gộp dấu hiệu thành điểm. Dựng một luật như vậy sẽ là bịa độ chính xác, nên app chọn cách trung thực hơn là liệt kê.",
  "role": "Đánh giá suy hô hấp cấp bắt đầu bằng đường thở, công thở, khả năng bảo vệ đường thở và nguyên nhân, rồi mới tới con số. Khí máu tách suy oxy hóa khỏi suy thông khí, và pH cho biết tăng CO₂ là cấp hay nền mạn. Danh sách trong app giúp không bỏ sót dấu hiệu và ghi hồ sơ nhất quán; quyết định hỗ trợ hô hấp hay đặt nội khí quản vẫn thuộc về khám, khí máu và đáp ứng điều trị.",
  "reading": "PaO₂ 58 mmHg thở khí phòng và PaO₂ 58 trên oxy lưu lượng cao là hai tình huống khác hẳn, nên app hỏi điều kiện lấy máu và từ chối đối chiếu số thứ hai với mốc khí phòng — ở đó [[pf|tỷ số P/F]] mới đúng việc. PaCO₂ trên 50 ở người COPD mạn có thể là nền thường ngày; pH và tri giác mới nói hôm nay có gì mới. Thở chậm dần ở người đang mệt là dấu hiệu xấu, không phải cải thiện.",
  "compare": "[[news2|NEWS2]] là thang cảnh báo sớm đã thẩm định cho người bệnh cấp nói chung, [[abg|khí máu]] cho biết kiểu suy hô hấp và mức toan, còn [[pf|P/F]] chuẩn hóa oxy hóa theo FiO₂ đang nhận. [[sofa|SOFA]] đặt phổi vào bức tranh suy đa cơ quan. ",
  "together": "Chuỗi đánh giá thật thường bắt đầu bằng sinh hiệu và [[news2|NEWS2]] để nhận diện người đang xấu đi, đồng thời cho oxy và tìm nguyên nhân. [[abg|Khí máu]] đến ngay sau đó vì nó phân biệt suy oxy hóa với suy thông khí, còn [[pf|P/F hoặc S/F]] chỉ có nghĩa khi đã biết FiO₂ và mức hỗ trợ đang dùng. [[sofa|SOFA]] và [[gcs|GCS]] giúp nhìn xem phổi có đang kéo theo cơ quan khác không, trong khi bảng ghép này, nếu dùng, chỉ nên nhắc đừng bỏ sót tri giác hay nhịp thở. Năm mục của nó trùng gần hết với NEWS2 và SOFA, nên vài nhãn nặng cùng lúc không phải vài bằng chứng riêng mà là cùng một nhịp thở nhanh được đếm đi đếm lại. Bất đồng đáng sợ nhất là SpO₂ trông ổn nhờ oxy lưu lượng cao trong khi pH đang tụt và người bệnh lơ mơ, vì oxy che được giảm oxy máu chứ không thổi CO₂ ra hộ ai. Câu hỏi tiếp theo luôn là công thở có bền được không, đường thở có an toàn không và nguyên nhân có đảo ngược nhanh được không. App không có khám phổi, hình ảnh, đáp ứng với hỗ trợ ban đầu hay nguyện vọng của người bệnh, mà quyết định hỗ trợ hô hấp thật sự nằm phần lớn ở những mảnh đó.",
  "pitfalls": [
   "Trích một mức trung bình, nặng hay nguy kịch như thể đó là thang đã chuẩn hóa của Bộ Y tế.",
   "Đối chiếu PaO₂ lấy trên oxy với mốc 60 mmHg của khí phòng.",
   "Yên tâm vì SpO₂ đẹp trên oxy mà không kiểm tra PaCO₂ và pH.",
   "Bỏ qua thở chậm dần ở người đang mệt."
  ],
  "example": "PaO₂ 55 mmHg thở khí phòng, PaCO₂ 48, kèm co kéo cơ hô hấp phụ và lơ mơ: app nói đạt tiêu chí khí máu và liệt kê hai dấu hiệu, rồi dừng ở đó. Xếp nặng hay nguy kịch, và có đặt nội khí quản hay không, là phán đoán của bác sĩ trước mặt người bệnh.",
  "refs": [
   "Bộ Y tế. 1493/QĐ-BYT 2015, hướng dẫn chẩn đoán và điều trị suy hô hấp cấp (định tính, chưa thẩm định như thang điểm)."
  ]
 },
 "curb65": {
  "essence": "CURB-65 ước tính nguy cơ tử vong 30 ngày trong viêm phổi mắc phải cộng đồng. Nó không phải chỉ định nhập viện, không chọn kháng sinh, và không biết gì về oxy máu của người bệnh trước mặt bạn. Năm câu hỏi nhị phân mua được tốc độ, nhưng mù trước đúng những thứ thường giữ người ta lại bệnh viện.",
  "origin": "Lim và cộng sự xây thang năm 2003 từ 1.068 người lớn nhập viện vì viêm phổi ở Anh, New Zealand và Hà Lan, tuổi trung bình 64, với tử vong 30 ngày chung là 9%. Trong đoàn hệ xây dựng, tử vong là 1,5% ở điểm 0–1, 9,2% ở điểm 2 và 22% ở điểm 3 trở lên. Đó là người bệnh đã vào viện hơn hai mươi năm trước, nên phần trăm tuyệt đối chỉ nên dùng để cảm nhận độ dốc của nguy cơ, không phải lời tiên tri cho một người Việt Nam hôm nay.",
  "role": "Thang này là cái neo chống ấn tượng quá lạc quan hay quá bi quan khi bàn nơi điều trị, không phải công cụ chọn ICU. ATS/IDSA 2019 ưu tiên PSI hơn CURB-65 cho quyết định nhập viện khi tính được PSI, trong khi NICE NG250 (2025) vẫn giữ CURB-65 — hai hệ thống cùng tồn tại và app ghi rõ cả hai. Mức chăm sóc tích cực xét theo tiêu chí viêm phổi nặng ATS: một tiêu chí chính (sốc nhiễm khuẩn cần vận mạch, hoặc suy hô hấp cần thông khí) hoặc từ ba tiêu chí phụ gồm nhịp thở ≥30, P/F ≤250, thâm nhiễm nhiều thùy, lú lẫn, BUN ≥20 mg/dL, bạch cầu <4, tiểu cầu <100, hạ thân nhiệt <36°C và tụt áp cần bù dịch tích cực. Câu cũ cân nhắc ICU từ 4 điểm CURB đã bị bỏ.",
  "reading": "Mỗi điểm không nặng bằng nhau trong đời thật, dù thang cộng chúng như nhau. Tuổi 65 một mình rất khác lú lẫn mới xuất hiện, và urea tăng vì mất nước khác urea tăng vì suy thận tiến triển. Bước nhảy lớn nằm quanh điểm 2 và 3, còn chênh một điểm do huyết áp tâm trương 60 hay 62 mmHg gần như vô nghĩa.",
  "compare": "[[news2|NEWS2]] theo dõi sinh hiệu lặp lại và bắt được giảm oxy máu mà CURB-65 bỏ qua. [[qsofa|qSOFA]] sàng lọc nguy cơ trong nhiễm khuẩn nói chung, còn [[sofa|SOFA]] mô tả suy cơ quan khi người bệnh đã nặng. CURB-65 là thang duy nhất trong nhóm này được xây riêng cho viêm phổi, nhưng nó là ảnh chụp lúc đến viện chứ không phải công cụ theo dõi.",
  "together": "Ở cửa cấp cứu, [[news2|NEWS2]] và SpO₂ thường đến trước vì chúng không chờ xét nghiệm, còn CRB-65 dùng được ngay khi chưa có urea. Khi urea về, CURB-65 thay chỗ nó để bàn nơi điều trị, và [[abg|khí máu]] cùng [[pf|P/F]] trả lời câu hỏi oxy hóa mà cả hai thang viêm phổi đều không hỏi. Nếu có dấu hiệu nhiễm khuẩn huyết hoặc suy cơ quan, [[qsofa|qSOFA]] và [[sofa|SOFA]] mới vào cuộc. Phải nhớ bốn thang này cùng ăn nhịp thở, tri giác và huyết áp, nên bốn điểm cao cùng lúc phần nhiều là cùng một sinh lý được đếm bốn lần, không phải bốn bằng chứng độc lập. Bất đồng kinh điển là CURB-65 thấp ở người trẻ giảm oxy nặng, vì tuổi và urea không cứu được họ khỏi shunt trong phổi; chiều ngược lại, người già mất nước có thể điểm cao rồi cải thiện nhanh sau bù dịch. Câu hỏi tiếp theo là nhu cầu oxy đang đi hướng nào và nguyên nhân của từng điểm có sửa được không. Ngoài app còn thiếu hình ảnh phổi, vi sinh, lactate, bệnh đồng mắc và hoàn cảnh xã hội, mà thiếu chúng thì chưa đủ để quyết định nơi điều trị.",
  "pitfalls": [
   "Cho về nhà chỉ vì điểm thấp trong khi SpO₂ đang cần oxy.",
   "Đọc CRB-65 bằng ngưỡng của CURB-65.",
   "Chấm lú lẫn cho sa sút trí tuệ cũ thay vì thay đổi mới.",
   "Dùng thang cho viêm phổi bệnh viện hoặc người suy giảm miễn dịch nặng như thể vẫn nguyên giá trị.",
   "Suy ICU từ mốc CURB thay vì tiêu chí viêm phổi nặng ATS.",
   "Đọc urea 7 mmol/L thành BUN 19 mg/dL; mốc đúng là trên 19,6 mg/dL."
  ],
  "example": "Một người trẻ chỉ có nhịp thở từ 30 lần mỗi phút, còn lại bình thường, được CURB-65 bằng 1 và nhãn nguy cơ thấp trong app. Nếu người ấy cần oxy lưu lượng cao để giữ SpO₂, nhãn thấp đó là giới hạn của thang chứ không phải sự yên tâm, vì oxy hóa chưa từng được hỏi tới.",
  "refs": [
   "Lim WS và cs. Defining community acquired pneumonia severity on presentation to hospital. Thorax 2003.",
   "Metlay JP và cs. Diagnosis and Treatment of Adults with Community-acquired Pneumonia. Am J Respir Crit Care Med 2019.",
   "Bauer TT và cs. CRB-65 predicts death from community-acquired pneumonia. J Intern Med 2006."
  ]
 },
 "pf": {
  "essence": "P/F chỉ làm một việc khiêm tốn là đặt PaO₂ cạnh lượng oxy đang phải cho để đạt được nó. PaO₂ 75 mmHg thở khí trời và PaO₂ 75 mmHg trên FiO₂ 60% là hai câu chuyện hoàn toàn khác nhau, và tỷ số này ngăn chúng ta nhầm hai chuyện đó. Nó không chẩn đoán ARDS, không nói nguyên nhân, và không biết phổi cứng đến đâu.",
  "origin": "Tỷ số này có từ Horovitz năm 1974 trong bối cảnh chấn thương và sốc, rồi được đưa vào định nghĩa ARDS năm 1994 và giữ lại ở định nghĩa Berlin 2012. Trong dữ liệu Berlin, tử vong tăng theo ba dải oxy hóa, khoảng 27%, 32% và 45%. Định nghĩa toàn cầu 2024 mở thêm đường vào bằng S/F không quá 315 khi SpO₂ không quá 97%, oxy mũi lưu lượng cao từ 30 lít mỗi phút và siêu âm phổi, phần nhiều để nơi thiếu khí máu vẫn nhận diện được ARDS.",
  "role": "Khi các tiêu chí còn lại đã đủ, tỷ số xếp mức oxy hóa — nhưng chỉ ở người đặt nội khí quản với PEEP ≥5 cmH₂O. Ở nhóm đó định nghĩa toàn cầu 2024 phân độ được cả bằng P/F (200–300, 100–200, ≤100) lẫn S/F (235< S/F ≤315, 148< S/F ≤235, ≤148), nên câu cũ rằng phân độ chính thức chỉ dựa P/F không còn đúng. Chưa đặt nội khí quản thì chỉ có ngưỡng vào định nghĩa, không có nhẹ/vừa/nặng. Một mình tỷ số không quyết định đặt nội khí quản.",
  "reading": "Mốc nặng của S/F là 148, không phải 150, và app phân dải trước khi làm tròn: S/F 148,4 hiển thị thành 148 nhưng thuộc dải trung bình. S/F chỉ có nghĩa khi SpO₂ ≤97%; nếu chỉ có SpO₂ cao hơn, app không đưa tỷ số có thẩm quyền. Tỷ số cũng nhảy theo FiO₂ và PEEP, nên hai giá trị đo ở hai mức hỗ trợ khác nhau là hai thí nghiệm khác nhau, và FiO₂ ước lượng từ kính mũi đi thẳng vào sai số.",
  "compare": "[[abg|Khí máu]] cho thêm PaCO₂, pH và lactate, tức phần thông khí và tưới máu mà P/F bỏ qua. S/F tiện khi chưa có khí máu nhưng mất ý nghĩa khi SpO₂ trên 97%, vì đường cong phân ly oxy đã phẳng ở đó. [[sofa|SOFA gốc]] và [[sofa2|SOFA-2]] đều mượn chính P/F (SOFA-2 nhận cả S/F) cho mục hô hấp, nên SOFA cao vì phổi không xác nhận thêm điều gì mới.",
  "together": "Chuỗi hợp lý bắt đầu bằng [[news2|NEWS2]] và khám công thở để nhận diện người đang xấu đi, rồi [[abg|khí máu]] cho P/F cùng câu trả lời về CO₂ và toan. Hình ảnh phổi và đánh giá tim đến tiếp theo, vì chưa có chúng thì P/F thấp mới chỉ là giảm oxy máu nặng, chưa phải ARDS. [[sofa|SOFA]] đặt phổi cạnh các cơ quan khác khi bàn mức chăm sóc, còn [[curb65|CURB-65]] chỉ tham gia nếu viêm phổi cộng đồng là nguyên nhân và câu hỏi là tiên lượng lúc đến viện. Cần tỉnh táo về biến trùng nhau: P/F nằm trong SOFA, SpO₂ nằm trong NEWS2 lẫn S/F, nên các thang cùng xấu không cộng thành bằng chứng độc lập. Bất đồng hay gặp là P/F rất thấp mà người bệnh vẫn tỉnh và thở không quá gắng sức, hoặc P/F còn khá mà công thở đã kiệt và CO₂ đang tăng. Trường hợp đầu hỏi về độ tin cậy của FiO₂ và shunt, trường hợp sau hỏi về sức bền của cơ hô hấp, và cả hai đều cần khám lại thay vì chọn con số thắng. App không có hình ảnh, cơ học phổi, huyết động hay nguyên nhân, mà điều trị ARDS thật sự xoay quanh những mảnh đó.",
  "pitfalls": [
   "Gọi mọi P/F dưới 300 là ARDS khi chưa có hình ảnh và chưa loại trừ phù phổi do tim.",
   "Tính FiO₂ từ kính mũi như thể đó là con số đo được.",
   "Dùng S/F khi SpO₂ 99% hoặc tín hiệu mạch kém.",
   "So P/F trước và sau khi đổi PEEP mà không ghi lại mức hỗ trợ."
  ],
  "example": "SpO₂ 74% trên FiO₂ 50% cho S/F đúng 148, tức dải oxy hóa nặng nếu đang đặt nội khí quản với PEEP ≥5; SpO₂ 74,5% cho 149 và đã sang dải trung bình. Cùng các số ấy ở người chưa đặt ống thì chỉ nói được là đã qua ngưỡng vào định nghĩa.",
  "refs": [
   "Matthay MA và cs. A New Global Definition of Acute Respiratory Distress Syndrome. Am J Respir Crit Care Med 2024, doi:10.1164/rccm.202303-0558WS.",
   "ARDS Definition Task Force. Acute Respiratory Distress Syndrome: The Berlin Definition. JAMA 2012.",
   "Horovitz JH, Carrico CJ, Shires GT. Pulmonary response to major injury. Arch Surg 1974."
  ]
 },
 "act": {
  "essence": "ACT đo kiểm soát triệu chứng hen trong bốn tuần qua, theo lời người bệnh kể lại. Nó không đo nguy cơ đợt cấp sắp tới, không đo viêm đường thở và không đo chức năng phổi. Sự phân biệt này là toàn bộ giá trị của bài học, vì người ít triệu chứng vẫn có thể vào một đợt cấp nặng.",
  "origin": "Nathan và cộng sự rút ACT năm 2004 từ 22 câu hỏi xuống còn năm câu, trên 471 người hen khám tại phòng khám chuyên khoa, lấy đánh giá của bác sĩ chuyên khoa làm mốc so. Khả năng phân biệt của nó ở mức khá chứ không xuất sắc, với diện tích dưới đường cong 0,77 trong nghiên cứu gốc. Quần thể ấy khác người bệnh Việt Nam về tiếp cận thuốc hít, nên câu về thuốc cắt cơn cần hỏi rất cụ thể.",
  "role": "ACT hợp để chuẩn hóa cuộc trò chuyện mỗi lần tái khám và để thấy đáp ứng sau khi sửa kỹ thuật hít hay đổi bậc điều trị theo GINA. Điểm không quá 19 là lời nhắc đi tìm lý do, bắt đầu từ tuân thủ và kỹ thuật hít. Nó không dùng trong đợt cấp, và điểm tốt không phải giấy phép bỏ qua nguy cơ.",
  "reading": "Dải hiện hành là 20–25 kiểm soát tốt (25 là hoàn toàn), 16–19 chưa kiểm soát tốt, 5–15 kiểm soát rất kém. Vạch 15/16 đáng nhớ vì nó tách nhóm cần xem lại toàn bộ kế hoạch khỏi nhóm chỉ chưa đạt; còn 19 và 20 vẫn là hai người gần như giống nhau. Thay đổi khoảng ba điểm mới là mức nhỏ nhất có ý nghĩa, nên dao động một hai điểm giữa hai lần khám chưa nói được gì.",
  "compare": "Bốn câu hỏi của GINA nhanh hơn, còn ACT cho con số liên tục để theo dõi. [[cat|CAAT]] và [[mmrc|mMRC]] thuộc về COPD, nên đừng mượn chúng cho hen dù triệu chứng nghe có vẻ giống. Trong đợt cấp, [[news2|NEWS2]] và [[abg|khí máu]] mới là công cụ đúng chỗ.",
  "together": "Một lần tái khám hen đầy đủ đặt ACT cạnh tiền sử đợt cấp, số bình thuốc cắt cơn đã dùng trong năm, chức năng phổi và, khi có điều kiện, bạch cầu ái toan hay FeNO. Thứ tự có ý nghĩa: ACT sàng lọc triệu chứng trước, rồi kỹ thuật hít và tuân thủ được kiểm tra trước khi bất kỳ ai nâng bậc thuốc, còn hô hấp ký cho biết có giới hạn luồng khí dai dẳng không. ACT không dùng chung biến sinh hiệu với [[news2|NEWS2]] hay [[pf|P/F]], nhưng nó trùng nội dung với bốn câu hỏi của GINA, nên hai kết quả cùng xấu không phải hai bằng chứng riêng. Bất đồng kinh điển là ACT tốt mà người bệnh vẫn có đợt cấp, và GINA nhắc rõ nguy cơ vẫn cao khi dùng nhiều thuốc cắt cơn, thiếu corticoid hít, FEV₁ thấp, hút thuốc hoặc đã từng nhập viện vì hen. Chiều ngược lại, ACT thấp mà chức năng phổi bình thường thường chỉ sang viêm mũi xoang, trào ngược, béo phì, lo âu hoặc kỹ thuật hít sai. Cả hai đều cần hỏi tiếp thay vì để ACT thắng hay thua. App không có hô hấp ký, số bình thuốc đã dùng, dị ứng hay kế hoạch hành động, mà thiếu chúng thì điểm ACT chưa thành một quyết định an toàn.",
  "pitfalls": [
   "Yên tâm với ACT 22 mà không hỏi đã dùng bao nhiêu bình thuốc cắt cơn trong năm.",
   "Nâng bậc thuốc trước khi xem người bệnh hít thật một lần.",
   "Dùng ACT để phân độ một đợt cấp đang diễn ra.",
   "Coi thay đổi một điểm là cải thiện có thật."
  ],
  "example": "Năm câu cộng thành 15 là kiểm soát rất kém, 16 đã sang chưa kiểm soát tốt. Khác biệt một điểm ở biên này không phải bước nhảy sinh học, nhưng cả hai đều đòi cùng một việc trước tiên: xem người bệnh hít thật một lần và đếm số bình thuốc cắt cơn đã dùng.",
  "refs": [
   "Nathan RA và cs. Development of the Asthma Control Test. J Allergy Clin Immunol 2004.",
   "Schatz M và cs. The minimally important difference of the Asthma Control Test. J Allergy Clin Immunol 2009.",
   "Global Initiative for Asthma. GINA Strategy Report 2026."
  ]
 },
 "bode": {
  "essence": "BODE thừa nhận COPD giết người ta bằng nhiều đường chứ không chỉ bằng đường thở hẹp. Nó cộng dinh dưỡng, tắc nghẽn, khó thở và khả năng gắng sức thành một chỉ số tiên lượng sống còn. Nó không chọn thuốc hít, không xử trí đợt cấp, và phần trăm nó đưa ra là của một đoàn hệ chứ không phải của người đang ngồi trước bạn.",
  "origin": "Celli và cộng sự công bố BODE năm 2004, chọn bốn biến từ 207 người bệnh rồi thẩm định tiền cứu trên 625 người khác. Mỗi điểm tăng thêm đi kèm tỉ số nguy cơ tử vong chung 1,34, và chỉ số này phân biệt tử vong tốt hơn FEV₁ đơn độc, với thống kê C 0,74 so với 0,65. Đoàn hệ ấy được điều trị theo chuẩn hai thập niên trước, nên mốc sống còn bốn năm trong app, từ khoảng 80% xuống 18%, hẳn bi quan hơn hiện nay.",
  "role": "BODE hữu ích khi cuộc trò chuyện chuyển sang quỹ đạo bệnh: phục hồi chức năng, dinh dưỡng, oxy dài hạn, chuyển chuyên khoa hay lập kế hoạch trước. Nó cũng cho thấy mảnh nào còn sửa được, vì cân nặng và quãng đi bộ đáp ứng với can thiệp tốt hơn FEV₁. Nó không nên dùng trong đợt cấp, khi cả khó thở lẫn quãng đi bộ đều đang ở đáy tạm thời.",
  "reading": "Bốn dải 0–2, 3–4, 5–6 và 7–10 là cách chia tư của nghiên cứu gốc, không phải ranh giới sinh học. Đi bộ sáu phút dao động theo hướng dẫn, hành lang và mức quen việc, nên một lần đi kém có thể đẩy điểm lên mà bệnh chẳng đổi. Xu hướng qua các lần đo chuẩn hóa, và mảnh nào đang xấu đi, quan trọng hơn nhãn phần trăm. Phần trăm sống còn trong bài là của đoàn hệ 2004; app không đưa nó vào hồ sơ và không trình bày như tiên lượng cá nhân.",
  "compare": "[[gold|GOLD]] chọn điểm khởi trị từ triệu chứng và đợt cấp, còn BODE ước tính sống còn và gần như không quan tâm tiền sử đợt cấp. [[cat|CAAT]] nói đời sống hiện tại ra sao, một câu hỏi BODE không hỏi. Người bệnh có thể nhóm B mà BODE xấu, hoặc nhóm E mà BODE còn khá.",
  "together": "Chuỗi thường bắt đầu bằng hô hấp ký, [[cat|CAAT]] hoặc [[mmrc|mMRC]] và tiền sử đợt cấp để có [[gold|GOLD]] cùng kế hoạch điều trị, rồi BODE mới đến khi cần nói về tiên lượng hoặc khi cân nhắc phục hồi chức năng và chuyển tuyến. [[bmi|BMI]] trong app giúp nhìn kỹ hơn mảnh dinh dưỡng mà BODE chỉ cắt ở ngưỡng 21. Điểm cần nhớ là BODE đã chứa FEV₁ và mMRC, nên BODE cao không xác nhận độc lập cho GOLD xấu; thông tin mới thật sự chỉ nằm ở cân nặng và quãng đi bộ. Bất đồng hay gặp là FEV₁ còn khá mà BODE cao vì gầy và đi được rất ít, một bức tranh thường chỉ sang suy mòn, bệnh tim, thiếu máu hay mất điều hòa thể lực hơn là sang đường thở. Chiều ngược lại, tắc nghẽn nặng mà BODE thấp thường là người còn giữ được cơ và vận động, và đó là thứ đáng bảo vệ. Cả hai đều hỏi tiếp về nguyên nhân của từng mảnh thay vì để một thang thắng. App không có tiền sử đợt cấp trong BODE, không có bệnh đồng mắc, oxy máu hay tình trạng hút thuốc, mà tiên lượng thật của một người phụ thuộc nặng vào chính những thứ đó.",
  "pitfalls": [
   "Đọc phần trăm sống còn cho người bệnh như một dự báo cá nhân.",
   "Chấm BODE ngay sau đợt cấp hoặc khi chưa đo đi bộ chuẩn hóa.",
   "Ước lượng quãng đi bộ từ lời kể thay vì đo thật.",
   "Xem BODE cao là bằng chứng độc lập, dù nó chứa sẵn FEV₁ và mMRC."
  ],
  "example": "BMI không quá 21, FEV₁ 50–64% dự đoán, mMRC 2 và đi bộ sáu phút 150–249 mét cho BODE 5 trong app, kèm mốc sống còn bốn năm khoảng 57% của đoàn hệ gốc. Điều đáng làm với con số này là nhìn vào hai mảnh sửa được là dinh dưỡng và quãng đi bộ, chứ không phải thông báo một phần trăm.",
  "refs": [
   "Celli BR và cs. The body-mass index, airflow obstruction, dyspnea, and exercise capacity index in COPD. N Engl J Med 2004.",
   "Global Initiative for Chronic Obstructive Lung Disease. GOLD Report 2026.",
   "Holland AE và cs. An official ERS/ATS technical standard: field walking tests in chronic respiratory disease. Eur Respir J 2014."
  ]
 },
 "score2dm": {
  "essence": "SCORE2-Diabetes ước tính xác suất một người đái tháo đường típ 2 chưa có bệnh tim mạch gặp biến cố đầu tiên — nhồi máu cơ tim, đột quỵ hoặc tử vong tim mạch — trong 10 năm tới. Nó không đo mức xơ vữa hiện có, cũng không tiên lượng suy tim hay bệnh động mạch ngoại biên vì các đầu ra ấy không nằm trong mô hình.",
  "origin": "Thang ra đời năm 2023 vì [[score2|SCORE2]] coi đái tháo đường như một nhãn duy nhất, trong khi nguy cơ giữa hai người cùng chẩn đoán chênh nhau nhiều lần. Nhóm tác giả mở rộng SCORE2 trên 229.460 người đái tháo đường típ 2 chưa có bệnh tim mạch (43.706 biến cố), kiểm chứng ngoài ở 217.036 người khác. Bốn vùng hiệu chuẩn đều là châu Âu; không có vùng Việt Nam, nên con số tuyệt đối nên đọc như thứ hạng nguy cơ hơn là xác suất chính xác.",
  "role": "Thang trả lời câu hỏi: người bệnh này cần phòng ngừa tích cực đến mức nào? Mức nguy cơ định hướng cường độ hạ lipid, kiểm soát huyết áp và việc cân nhắc thuốc hạ glucose có lợi tim mạch. Nó không tự mình chỉ định một thuốc cụ thể, và không thay việc tầm soát tổn thương cơ quan đích. Tổn thương cơ quan đích nặng của ESC 2023 gồm đủ bốn đường: eGFR <45; eGFR 45–59 kèm uACR 3–30 mg/mmol; uACR >30 mg/mmol (>300 mg/g); hoặc bệnh vi mạch ở ít nhất ba vị trí. Mục tiêu LDL-C là <2,6 mmol/L ở nguy cơ trung bình, <1,8 kèm giảm ≥50% ở cao, <1,4 kèm giảm ≥50% ở rất cao; dải thấp không có mục tiêu riêng và app không bịa một con số.",
  "reading": "Bốn mức của ESC 2023 là dưới 5%, 5 đến dưới 10%, 10 đến dưới 20% và từ 20% trở lên. Ranh giới này là quy ước để hành động, không phải vách đá sinh học: 9,8% và 10,2% gần như là một. Sai số lớn nhất ở người Việt đến từ vùng hiệu chuẩn — đổi vùng là đổi con số — nên hãy ghi lại vùng đã chọn và giữ nhất quán.",
  "compare": "So với [[score2|SCORE2]], thang này thêm tuổi lúc chẩn đoán, HbA1c và [[egfr|eGFR]], đúng ba thứ làm nguy cơ của người đái tháo đường tách nhau ra. Nhưng uACR không có trong mô hình, dù albumin niệu là dấu hiệu nguy cơ mạnh; vì vậy [[kdigo_ckd|phân loại KDIGO]] không thừa. [[framingham|Framingham]] cũ hơn, quần thể khác và không chuyên cho đái tháo đường.",
  "together": "Quyết định thật là gói phòng ngừa cho một người đái tháo đường chưa có bệnh tim mạch, và SCORE2-Diabetes chỉ cho trục nguy cơ 10 năm. Trước khi tính, cần xác nhận chưa có bệnh tim mạch xơ vữa hay tổn thương cơ quan đích nặng, vì nếu có thì người bệnh đã ở nhóm rất cao. Sau đó [[egfr|eGFR]] cùng uACR qua [[kdigo_ckd|KDIGO]] trả lời câu hỏi thận đang ở đâu, [[bmi|BMI]] và vòng eo gợi ý phần nguy cơ còn sửa được bằng cân nặng, còn [[glucose|HbA1c]] cho biết kiểm soát glucose dài hạn. Lưu ý eGFR và HbA1c đã nằm sẵn trong SCORE2-Diabetes: thận xấu vừa kéo điểm lên vừa xuất hiện lại trong KDIGO, nên đó là cùng một bằng chứng nhìn từ hai góc, đừng cộng dồn theo cảm tính thành hai lần xấu. Bất đồng hay gặp nhất là điểm trung bình mà uACR cao rõ — mô hình đơn giản là không nhìn thấy albumin niệu, và câu hỏi tiếp theo là tổn thương thận, võng mạc đến đâu. Ngoài app vẫn còn thiếu khám bàn chân, soi đáy mắt, điện tâm đồ, tình trạng hút thuốc chi tiết và khả năng tuân thủ điều trị.",
  "pitfalls": [
   "Tính thang cho người đã có bệnh tim mạch xơ vữa hoặc tổn thương cơ quan đích nặng, thay vì xếp thẳng vào nhóm nguy cơ rất cao.",
   "Coi hai ví dụ tổn thương đích nặng trong app là toàn bộ định nghĩa ESC, vốn rộng hơn.",
   "Đổi vùng hiệu chuẩn giữa các lần khám rồi kết luận nguy cơ đã tăng hay giảm.",
   "Nhập eGFR lúc đang tổn thương thận cấp, khi creatinine chưa ổn định.",
   "Dùng ngoài khoảng 40–69 tuổi hoặc cho đái tháo đường típ 1."
  ],
  "example": "Hai người đàn ông cùng 60 tuổi, huyết áp và lipid như nhau, vùng trung bình. Chẩn đoán lúc 58 tuổi, HbA1c 7%, eGFR 90 cho 11,7%; chẩn đoán lúc 45 tuổi, HbA1c 9%, eGFR 55 cho 20,2%. Phần chênh nằm trọn ở đái tháo đường.",
  "refs": [
   "SCORE2-Diabetes Working Group và ESC Cardiovascular Risk Collaboration. SCORE2-Diabetes: 10-year cardiovascular risk estimation in type 2 diabetes in Europe. Eur Heart J. 2023;44(28):2544–2556. DOI: 10.1093/eurheartj/ehad260",
   "Marx N và cộng sự. 2023 ESC Guidelines for the management of cardiovascular disease in patients with diabetes. Eur Heart J. 2023;44(39):4043–4140.",
   "SCORE2 Working Group. SCORE2 risk prediction algorithms. Eur Heart J. 2021;42(25):2439–2454."
  ]
 },
 "bmi": {
  "essence": "BMI là cân nặng chuẩn hóa theo chiều cao, một đại lượng thay thế cho lượng mỡ chứ không đo mỡ. Nó không biết mỡ nằm ở bụng hay ở đùi, không phân biệt cơ với mỡ. BSA và cân nặng lý tưởng đi kèm chỉ là công cụ quy đổi, không phải mục tiêu cân nặng.",
  "origin": "Ngưỡng toàn cầu 25 và 30 được xây chủ yếu trên quần thể châu Âu. Người châu Á thường mang nhiều mỡ nội tạng hơn ở cùng một BMI, nên nguy cơ tăng từ mức thấp hơn. Tài liệu IDI và WPRO năm 2000 vì thế đặt thừa cân từ 23, béo phì độ I từ 25; vòng eo tương ứng thường lấy 90 cm ở nam, 80 cm ở nữ.",
  "role": "BMI dùng để sàng lọc nhanh và theo dõi xu hướng cân nặng. Nó không đủ để chẩn đoán béo phì ở người nhiều cơ, người cao tuổi mất cơ, phù, cổ trướng hay thai kỳ, và không tự mình quyết định thuốc giảm cân hay phẫu thuật.",
  "reading": "Ngưỡng là điểm hành động cho quần thể: BMI 22,9 với vòng eo lớn đáng lo hơn 23,1 với vòng eo gọn. Cân nặng đổi theo hướng nào, nhanh đến đâu, có chủ đích hay không thường quan trọng hơn một con số. App hiện song song phân loại châu Á – Thái Bình Dương 2000 (23/25/30) và quốc tế (25/30), vì hồ sơ và nghiên cứu vẫn dùng cả hai; vòng eo cần đo riêng, nhất là khi BMI quanh 23.",
  "compare": "[[findrisc|FINDRISC]] trong app nay cũng dùng ngưỡng châu Á (BMI 23 và 25), nên hai màn hình không còn mâu thuẫn nhau như trước. [[lt4|Levothyroxine]] và [[crcl|độ thanh thải creatinine]] cần cân nặng phù hợp với từng công thức; cân nặng lý tưởng Devine không tự động đúng cho mọi liều thuốc.",
  "together": "Quyết định BMI tham gia thường là có cần tầm soát nguy cơ chuyển hóa hay chưa. BMI đến trước vì rẻ và tức thì, vòng eo đi ngay sau, rồi [[findrisc|FINDRISC]] gom thêm tuổi, tiền sử gia đình và lối sống; chỉ xét nghiệm [[glucose|glucose hoặc HbA1c]] mới khẳng định được rối loạn glucose. Khi đã có đái tháo đường, [[score2dm|SCORE2-Diabetes]] và [[kdigo_ckd|KDIGO]] tiếp quản, còn BMI quay về theo dõi đáp ứng. BMI đã nằm trong FINDRISC nên hai kết quả cùng cao không phải hai bằng chứng độc lập. Bất đồng điển hình là BMI bình thường mà HbA1c cao, hay gặp ở người Việt gầy nhưng nhiều mỡ nội tạng; câu hỏi tiếp theo là vòng eo, khối cơ và tiền sử gia đình. Ngoài app vẫn thiếu vòng eo đo đúng kỹ thuật, huyết áp, lipid, men gan, giấc ngủ và các thuốc làm tăng cân mà người bệnh đang dùng.",
  "pitfalls": [
   "Áp ngưỡng người lớn cho trẻ em, thai kỳ, phù hoặc cổ trướng nhiều.",
   "Yên tâm vì BMI dưới 23 mà không đo vòng eo.",
   "Coi cân nặng lý tưởng Devine là cân nặng mục tiêu phải đạt.",
   "Dùng chiều cao tự khai, thường cao hơn thực tế."
  ],
  "example": "Nam 70 kg, cao 165 cm: BMI 25,7 kg/m², đã là béo phì độ I theo chuẩn châu Á dù theo ngưỡng toàn cầu mới chỉ thừa cân; BSA 1,79 m², cân nặng lý tưởng 61,4 kg.",
  "refs": [
   "WHO Western Pacific Region, IASO, IOTF. The Asia-Pacific Perspective: Redefining Obesity and Its Treatment. 2000.",
   "WHO Expert Consultation. Appropriate body-mass index for Asian populations and its implications for policy and intervention strategies. Lancet. 2004;363(9403):157–163.",
   "Mosteller RD. Simplified calculation of body-surface area. N Engl J Med. 1987;317(17):1098."
  ]
 },
 "glucose": {
  "essence": "Màn hình này gộp hai việc rất khác nhau. Đổi mmol/L sang mg/dL là phép quy đổi đơn vị, chính xác. Còn eAG — glucose trung bình ước tính từ HbA1c — là đường hồi quy của một quần thể, tức giá trị trung bình của những người có cùng HbA1c, không phải glucose trung bình đã đo của chính người bệnh trước mặt bạn.",
  "origin": "Nghiên cứu ADAG năm 2008 theo dõi 507 người ở 10 trung tâm, gồm đái tháo đường típ 1, típ 2 và người không đái tháo đường, với khoảng 2.700 giá trị glucose mỗi người trong ba tháng. Đường thẳng thu được giải thích 84% biến thiên. Đáng nhớ hơn là những người bị loại ra: thiếu máu, bệnh huyết sắc tố, truyền máu, bệnh thận hay gan mạn — đúng những tình huống HbA1c hay đánh lừa nhất ở Việt Nam, nơi thalassemia và thiếu máu thiếu sắt không hiếm.",
  "role": "App hỏi bối cảnh trước vì cùng một HbA1c mang hai nghĩa. Chưa chẩn đoán: 5,7–6,4% là tiền đái tháo đường, từ 6,5% là vùng chẩn đoán nhưng cần hai kết quả bất thường xác nhận trừ khi triệu chứng tăng glucose rõ. Đã đái tháo đường: mục tiêu cá thể hóa theo ADA 2026 — dưới 7% cho nhiều người, dưới 6,5% nếu đạt an toàn, dưới 8% khi suy yếu. Dải màu 6,5/7,5 tự đặt của bản trước đã bị bỏ vì nó giả vờ có một mốc chung. Hạ đường huyết cũng có mức: mức 1 là 3,0–<3,9, mức 2 là <3,0 mmol/L, mức 3 là biến cố cần người khác hỗ trợ bất kể con số.",
  "reading": "Sai số cá nhân lớn hơn vẻ ngoài của một con số thập phân. Trong ADAG, HbA1c 7% ứng với eAG khoảng 8,5 mmol/L, nhưng khoảng dự báo 95% trải chừng 6,8–10,3 mmol/L; HbA1c càng cao, khoảng càng rộng. Một phần chênh lệch là khác biệt bẩm sinh về tốc độ glycat hóa và tuổi thọ hồng cầu, nên xu hướng của cùng một người đáng tin hơn so sánh giữa hai người.",
  "compare": "Glucose tại một thời điểm trả lời chuyện đang xảy ra; HbA1c trả lời ba tháng qua, nặng về những tuần gần nhất. [[findrisc|FINDRISC]] đứng trước xét nghiệm, còn [[score2dm|SCORE2-Diabetes]] dùng HbA1c làm một biến tiên lượng. Trong cấp cứu, glucose phải đi cùng [[osm_ag|áp lực thẩm thấu và anion gap]] chứ không đứng một mình.",
  "together": "Chuỗi thường gặp nhất là quyết định người này có đái tháo đường chưa và kiểm soát ra sao. [[findrisc|FINDRISC]] sàng lọc trước khi lấy máu, xét nghiệm glucose và HbA1c mới là bước khẳng định, rồi [[bmi|BMI]], huyết áp, [[egfr|eGFR]] với uACR qua [[kdigo_ckd|KDIGO]] và cuối cùng [[score2dm|SCORE2-Diabetes]] biến chẩn đoán thành kế hoạch phòng ngừa. HbA1c đã nằm trong SCORE2-Diabetes, nên HbA1c cao và điểm cao không phải hai bằng chứng rời nhau. Bất đồng kinh điển là HbA1c không khớp sổ glucose tự đo: có thể do đo chọn lọc lúc đói, máy đo sai, nhưng cũng có thể do thiếu máu, bệnh huyết sắc tố hay hồng cầu sống ngắn làm HbA1c thấp giả, hoặc thiếu sắt làm nó cao giả. Câu hỏi tiếp theo khi ấy là công thức máu và glucose đo có hệ thống, không phải ép một trong hai con số phải đúng. Ngoài app vẫn thiếu glucose liên tục hoặc tự đo đủ thời điểm, nhật ký hạ glucose, thuốc đang dùng và khám biến chứng.",
  "pitfalls": [
   "Trích eAG đến một chữ số thập phân như thể đó là kết quả đo.",
   "Tin HbA1c ở người thiếu máu, vừa truyền máu, thai kỳ, suy thận nặng hay nghi thalassemia.",
   "Kết luận kiểm soát tốt từ HbA1c đạt mục tiêu trong khi người bệnh hạ glucose thường xuyên.",
   "Bỏ qua hạ glucose dưới 3,9 mmol/L ở người nghi đột quỵ; đây là giả đột quỵ cần xử trí và chấm lại thần kinh.",
   "Đổi ngược glucose đói một lần thành HbA1c."
  ],
  "example": "HbA1c 8% cho eAG 10,1 mmol/L (183 mg/dL) trong app. Nếu sổ tự đo toàn 6–7 mmol/L lúc đói, điều đó chưa mâu thuẫn: phần còn thiếu thường nằm ở glucose sau ăn và ban đêm mà người bệnh không đo.",
  "refs": [
   "Nathan DM và cộng sự. Translating the A1C assay into estimated average glucose values. Diabetes Care. 2008;31(8):1473–1478.",
   "American Diabetes Association Professional Practice Committee. Standards of Care in Diabetes — 2026, mục chẩn đoán và mục tiêu glucose. Diabetes Care. 2026.",
   "Sacks DB và cộng sự. Guidelines and recommendations for laboratory analysis in the diagnosis and management of diabetes mellitus. Diabetes Care. 2023;46(10):e151–e199."
  ]
 },
 "corr_na": {
  "essence": "Khi glucose tăng cao, nước bị kéo từ trong tế bào ra ngoài tế bào và pha loãng natri. Natri đo được vì thế thấp thật về nồng độ, nhưng trương lực huyết thanh lại cao — người bệnh mất nước chứ không thừa nước. Natri hiệu chỉnh ước tính natri sẽ hiện ra ở đâu nếu glucose trở về gần bình thường; nó là con số giả định về trương lực, không phải natri đo được và không đo lượng natri toàn cơ thể.",
  "origin": "Hệ số 1,6 của Katz năm 1973 là một phép tính lý thuyết về dịch chuyển nước, chưa hề được kiểm chứng thực nghiệm khi ra đời. Mãi đến 1999, Hillier mới đo thật trên sáu người khỏe mạnh được nâng glucose lên trên 33,3 mmol/L trong khoảng một giờ: natri giảm trung bình 2,4 mmol/L cho mỗi 5,55 mmol/L glucose tăng, và quan hệ không tuyến tính — 1,6 còn khớp tới khoảng 22,2 mmol/L, cao hơn nữa thì dốc hơn. Nhiều khuyến cáo vẫn trích 1,6.",
  "role": "Con số này giúp hiểu mức mất nước và dự đoán natri sẽ đi về đâu khi glucose hạ, qua đó hỗ trợ chọn dịch cùng huyết động và tốc độ thay đổi thẩm thấu. Nó không tự mình quyết định loại dịch hay tốc độ truyền; việc đó cần khám, kali, thận và khuyến cáo hiện hành. App không chọn dịch truyền từ natri hiệu chỉnh: loại dịch và tốc độ cần huyết động, thẩm thấu, kali, toan kiềm và diễn biến.",
  "reading": "App hiện cả hai hệ số và ưu tiên Hillier khi glucose trên 22,2 mmol/L. Khoảng cách giữa hai kết quả là thước đo trung thực nhất của sự không chắc chắn, và không hệ số nào được xây trên người bệnh đã tiểu thẩm thấu nhiều ngày, nôn và suy thận. Trong điều trị, xu hướng đáng giá hơn một lần tính — natri đo được không tăng lên khi glucose giảm là dấu hiệu đang cho thừa nước tự do.",
  "compare": "[[osm_ag|Áp lực thẩm thấu hiệu quả]] dùng natri đo được, tuyệt đối không dùng natri hiệu chỉnh, vì glucose đã có mặt trong công thức rồi. Hạ natri giả do mỡ máu hay paraprotein là lỗi xét nghiệm; ở đây natri thấp là thật và trương lực cao. [[abg|Khí máu]] và [[glucose|glucose]] hoàn thiện bức tranh.",
  "together": "Quyết định thật là phân loại và hồi sức một cơn cấp cứu tăng glucose. [[glucose|Glucose]] và [[news2|NEWS2]] đến đầu tiên, rồi [[abg|khí máu]] cùng [[osm_ag|anion gap và áp lực thẩm thấu hiệu quả]] tách nhiễm toan ceton khỏi tăng áp lực thẩm thấu, và natri hiệu chỉnh chỉ có nghĩa sau khi đã có điện giải để ước lượng mức mất nước và hướng đi của natri. Trong những giờ sau, cả cụm này lặp lại để theo dõi tốc độ thay đổi, kèm [[kdigo_aki|tổn thương thận cấp]] nếu creatinine tăng. Natri và glucose dùng chung cho cả natri hiệu chỉnh lẫn áp lực thẩm thấu, nên hai con số cùng xấu không xác nhận lẫn nhau. Bất đồng hay gặp là natri hiệu chỉnh bình thường trong khi người bệnh lơ mơ và áp lực thẩm thấu cao: hiệu chỉnh chỉ nói về một trạng thái giả định sau điều trị, còn não đang chịu trương lực của hiện tại, nên câu hỏi tiếp theo là ý thức, ceton và nguyên nhân thúc đẩy. Ngoài app vẫn thiếu kali, ceton máu, lactate, điện tâm đồ, tình trạng nhiễm trùng và lượng dịch đã mất.",
  "pitfalls": [
   "Đưa natri hiệu chỉnh vào công thức áp lực thẩm thấu, tính glucose hai lần.",
   "Gọi đây là hạ natri rồi hạn chế dịch ở người đang mất nước nặng.",
   "Chọn dịch chỉ từ một con số hiệu chỉnh, bỏ qua huyết động, kali và tốc độ thay đổi.",
   "Dùng hệ số 1,6 cho glucose rất cao rồi đánh giá thấp mức mất nước.",
   "Hiệu chỉnh khi glucose chỉ tăng nhẹ, nơi phép tính thêm nhiễu hơn là thêm thông tin."
  ],
  "example": "Natri đo 128 mmol/L, glucose 33,3 mmol/L: Katz cho 136,0, Hillier cho 140,0 mmol/L. Bốn mmol/L chênh lệch ấy không phải lỗi làm tròn — đó là giới hạn của chính bằng chứng, và app ưu tiên 140,0 vì glucose đã qua 22,2.",
  "refs": [
   "Katz MA. Hyperglycemia-induced hyponatremia: calculation of expected serum sodium depression. N Engl J Med. 1973;289(16):843–844.",
   "Hillier TA, Abbott RD, Barrett EJ. Hyponatremia: evaluating the correction factor for hyperglycemia. Am J Med. 1999;106(4):399–403.",
   "Umpierrez GE và cộng sự. Hyperglycemic crises in adults with diabetes: a consensus report. Diabetes Care. 2024;47(8):1257–1275."
  ]
 },
 "osm_ag": {
  "essence": "Hai phép tính này trả lời hai câu hỏi khác nhau. Áp lực thẩm thấu hiệu quả — hai lần natri đo được cộng glucose — đo trương lực, tức lực kéo nước qua màng tế bào và làm não mất nước. Anion gap đo phần anion không được xét nghiệm thường quy gọi tên, nên nó gợi ý có acid lạ hay không chứ không gọi được tên acid ấy.",
  "origin": "Urea qua màng gần như tự do nên nó nâng áp lực thẩm thấu toàn phần mà hầu như không kéo nước; đó là lý do phải tách hai con số. Với anion gap, albumin là anion không đo lớn nhất trong huyết thanh. Figge và cộng sự năm 1998 cho thấy mỗi g/L albumin giảm làm anion gap thấp đi khoảng 0,25 mmol/L, đủ để giấu một toan chuyển hóa thật ở người bệnh nặng, nơi albumin thấp là chuyện thường.",
  "role": "Cặp số này giúp phân loại cấp cứu tăng glucose và tìm nguyên nhân toan chuyển hóa, nhưng không tự chẩn đoán được hội chứng nào. Tiêu chí ADA/EASD 2024: DKA cần glucose ≥11,1 mmol/L hoặc tiền sử đái tháo đường, kèm β-hydroxybutyrate ≥3,0 mmol/L hoặc ceton niệu ≥2+, và pH <7,3 và/hoặc bicarbonate <18 mmol/L — anion gap không còn là tiêu chí hàng đầu. HHS cần glucose ≥33,3 mmol/L, thẩm thấu hiệu quả >300 hoặc toàn phần >320 mOsm/kg, β-hydroxybutyrate <3,0, pH ≥7,3 và bicarbonate ≥15. Thể chồng lấp DKA–HHS không hiếm, và ceton máu cùng khí máu mới phân được.",
  "reading": "Tăng thẩm thấu theo đồng thuận 2024 là hiệu quả trên 300 hoặc toàn phần trên 320 mOsm/kg, và app gắn cờ theo đúng hai mốc đó — bản trước gắn cờ ở hiệu quả trên 320 nên bỏ sót cả dải 300–320. App chỉ nói đạt hay chưa đạt tiêu chí thẩm thấu của HHS. Urea qua màng tự do, nên suy thận có thể đẩy số toàn phần qua 320 trong khi trương lực thấp hơn nhiều; hãy đọc cả hai số cùng ý thức. Khoảng tham chiếu anion gap phụ thuộc máy xét nghiệm.",
  "compare": "[[abg|Khí máu]] cho pH và bù trừ hô hấp mà anion gap không biết; [[corr_na|natri hiệu chỉnh]] ước lượng mất nước nhưng không được thay vào công thức thẩm thấu. [[glucose|Glucose]] cao đơn độc không phân loại được cơn, vì nhiễm toan ceton và tăng áp lực thẩm thấu chồng lấp nhau ở không ít người bệnh.",
  "together": "Chuỗi cấp cứu tăng glucose bắt đầu bằng [[glucose|glucose]], ý thức qua [[gcs|GCS]] và [[news2|NEWS2]], rồi [[abg|khí máu]] cùng màn hình này mới tách được toan ceton, tăng áp lực thẩm thấu hay thể chồng lấp. [[corr_na|Natri hiệu chỉnh]] đến sau để lượng hóa mất nước, [[kdigo_aki|KDIGO tổn thương thận cấp]] theo dõi thận trong hồi sức, và toàn bộ cụm điện giải được lặp lại vì tốc độ giảm thẩm thấu quan trọng không kém giá trị ban đầu. Bicarbonate và natri dùng chung giữa khí máu, anion gap và thẩm thấu, nên chúng không phải ba bằng chứng độc lập. Bất đồng kinh điển là anion gap cao mà pH gần bình thường: thường có kiềm chuyển hóa do nôn hoặc kiềm hô hấp che lấp, và câu hỏi tiếp theo là ceton, lactate, clo và bệnh cảnh, chứ không phải kết luận gap sai. Ngược lại pH thấp với gap bình thường hướng tới mất bicarbonate hoặc clo cao sau truyền dịch. Ngoài app vẫn thiếu ceton máu, kali, lactate, áp lực thẩm thấu đo thật khi nghi rượu độc, và nguyên nhân thúc đẩy như nhiễm trùng hay bỏ insulin.",
  "pitfalls": [
   "So áp lực thẩm thấu toàn phần, đã cộng urea, với mốc dành cho trương lực.",
   "Dùng mốc cũ hiệu quả trên 320 và yên tâm ở 308.",
   "Đọc anion gap chưa hiệu chỉnh ở người albumin 20 g/L.",
   "Dùng anion gap để quyết định nhiễm toan ceton đã lui, trong khi clo cao do dịch truyền làm nó méo.",
   "Thay natri hiệu chỉnh vào công thức thẩm thấu."
  ],
  "example": "Natri 135, glucose 38, urea 18 mmol/L, albumin 25 g/L: hiệu quả 308, toàn phần 326 mOsm/kg. Cả hai mốc 2024 đều đạt, nên app nói đạt tiêu chí thẩm thấu của HHS — nhưng glucose 38 kèm ceton cao và pH thấp vẫn có thể là thể hỗn hợp, và chính ceton cùng khí máu mới quyết định.",
  "refs": [
   "Figge J, Jabor A, Kazda A, Fencl V. Anion gap and hypoalbuminemia. Crit Care Med. 1998;26(11):1807–1810.",
   "Umpierrez GE và cộng sự. Hyperglycemic crises in adults with diabetes: a consensus report. Diabetes Care. 2024;47(8):1257–1275.",
   "Kraut JA, Madias NE. Serum anion gap: its uses and limitations in clinical medicine. Clin J Am Soc Nephrol. 2007;2(1):162–174."
  ]
 },
 "corr_ca": {
  "essence": "Khoảng 40% canxi huyết thanh gắn với albumin và không hoạt động; phần ion hóa mới là phần tuyến cận giáp cảm nhận và gây triệu chứng. Albumin giảm kéo canxi toàn phần xuống trong khi canxi ion hóa có thể hoàn toàn bình thường. Canxi hiệu chỉnh ước tính canxi toàn phần sẽ là bao nhiêu nếu albumin bằng 40 g/L — nó không phải canxi ion hóa, và khoảng cách giữa hai khái niệm ấy là toàn bộ câu chuyện.",
  "origin": "Payne và cộng sự năm 1973 suy ra hệ số từ tương quan giữa canxi và protein huyết thanh ở người bệnh một bệnh viện, bằng phương pháp đo albumin của thời đó, và không đối chiếu với canxi ion hóa. Công thức giả định albumin là biến duy nhất thay đổi và ái lực gắn luôn cố định. Cả hai giả định đều vỡ đúng ở những người ta hay hiệu chỉnh nhất: bệnh nặng, bệnh thận mạn, rối loạn pH, paraprotein.",
  "role": "IOF/IFCC/EFLM 2026 khuyên không báo canxi hiệu chỉnh thường quy, nên màn hình này giờ là công cụ học và đối chiếu số cũ, không còn chẩn đoán hạ hay tăng canxi. Khi quyết định phụ thuộc vào canxi — triệu chứng, tăng canxi nặng, bệnh thận mạn, hồi sức — hãy đo canxi ion hóa. App cũng bỏ nhãn Endocrine Society, vì hội đó không phải nguồn của công thức Payne.",
  "reading": "App cộng 0,02 mmol/L cho mỗi g/L albumin dưới 40 và không gắn cờ bình thường hay bất thường nữa. Albumin 25 g/L nghĩa là 0,30 mmol/L suy ra từ hệ số chứ không được đo. pH làm phép tính sai có hệ thống: kiềm máu tăng gắn canxi vào albumin và hạ phần ion hóa trong khi canxi toàn phần không nhúc nhích.",
  "compare": "[[abg|Khí máu]] thường trả luôn canxi ion hóa cùng pH, và khi đã có nó thì hiệu chỉnh hết việc. [[egfr|eGFR]] với [[kdigo_ckd|KDIGO]] đặt canxi vào bối cảnh thận, nơi phosphate và toan máu làm công thức kém tin nhất. [[qtc|QTc]] cho biết canxi bất thường đã chạm tới tim chưa.",
  "together": "Quyết định thật là rối loạn canxi này có thật không, nặng đến đâu và do đâu. Canxi hiệu chỉnh đến trước như một sàng lọc rẻ tiền từ bộ xét nghiệm sẵn có, nhưng [[abg|khí máu]] với pH và canxi ion hóa mới là bước khẳng định khi kết quả sẽ đổi xử trí. [[egfr|eGFR]] cùng [[kdigo_ckd|phân loại thận mạn]] cho bối cảnh, [[qtc|QTc]] đánh giá hậu quả trên tim, và [[osm_ag|anion gap]] đôi khi đi kèm khi nghi đa u tủy hay ngộ độc. Lưu ý albumin dùng chung cho cả hiệu chỉnh canxi lẫn anion gap, nên một albumin đo sai sẽ làm lệch cả hai cùng lúc. Bất đồng điển hình là canxi hiệu chỉnh bình thường mà người bệnh co quắp, hoặc canxi toàn phần cao mà ion hóa bình thường trong đa u tủy; khi ấy câu hỏi tiếp theo là pH, magiê và protein toàn phần, và canxi ion hóa là trọng tài. Ngoài app vẫn thiếu PTH, vitamin D, phosphate, magiê, thuốc đang dùng như lợi tiểu thiazid hay lithium, và bệnh ác tính nền.",
  "pitfalls": [
   "Điều trị hạ canxi chỉ từ canxi toàn phần thấp ở người albumin thấp, không triệu chứng.",
   "Bỏ sót tăng canxi ở người ung thư suy kiệt vì canxi toàn phần trông bình thường.",
   "Hiệu chỉnh trong bệnh thận mạn giai đoạn muộn, truyền máu nhiều có citrat, hoặc rối loạn pH nặng rồi tin kết quả.",
   "Quên magiê thấp, nguyên nhân làm hạ canxi không chịu sửa.",
   "Coi 2,15–2,60 mmol/L là khoảng tham chiếu của mọi phòng xét nghiệm."
  ],
  "example": "Canxi toàn phần 1,90 mmol/L, albumin 25 g/L cho số Payne 2,20 mmol/L. Kết luận đúng chỉ là canxi toàn phần thấp có thể do albumin; nếu người bệnh tê quanh miệng hay co quắp, canxi ion hóa mới là xét nghiệm cần làm.",
  "refs": [
   "Payne RB, Little AJ, Williams RB, Milner JR. Interpretation of serum calcium in patients with abnormal serum proteins. Br Med J. 1973;4(5893):643–646.",
   "Slomp J và cộng sự. Albumin-adjusted calcium is not suitable for diagnosis of hyper- and hypocalcemia in the critically ill. Crit Care Med. 2003;31(5):1389–1393.",
   "Gauci C và cộng sự. Pitfalls of measuring total blood calcium in patients with CKD. J Am Soc Nephrol. 2008;19(8):1592–1598."
  ]
 },
 "bwps": {
  "essence": "Burch-Wartofsky lượng hóa mức mất bù của các cơ quan ở người nhiễm độc giáp: sốt, thần kinh, tiêu hóa – gan, nhịp tim, suy tim, rung nhĩ và yếu tố thúc đẩy. Nó không đo nồng độ hormon giáp, và điều đó có chủ đích — FT4 của cơn bão giáp và của cường giáp nặng chưa mất bù chồng lấp nhau nhiều, nên bão giáp về bản chất là chẩn đoán lâm sàng.",
  "origin": "Thang xuất hiện năm 1993 trong một bài tổng quan, dựng từ phán đoán chuyên gia chứ không từ đoàn hệ có mô hình thống kê. Không có tiêu chuẩn vàng để đối chiếu, nên các bậc điểm và mốc 25, 45 là quy ước được chấp nhận hơn là ngưỡng đã chứng minh. Tiêu chuẩn Nhật Bản ra đời sau từ sổ đăng ký toàn quốc và bắt buộc có nhiễm độc giáp sinh hóa, điều thang này không đòi. ATA cường giáp 2016 vẫn là bản hiện hành của hội đó. ETA 2026 có biến thể khác ở bảng nhiệt độ; app giữ bảng Burch-Wartofsky gốc và ghi rõ, thay vì trộn hai bảng thành một thang không ai thẩm định.",
  "role": "Giá trị thật của thang là buộc bạn khám đủ bảy nhóm cơ quan và cho ngôn ngữ chung khi hội chẩn. Nó không được phép trì hoãn điều trị: khi lâm sàng rất gợi ý, xử trí theo khuyến cáo bão giáp hiện hành và tìm yếu tố thúc đẩy quan trọng hơn chờ đủ điểm hay chờ xét nghiệm tuyến giáp. App không tự ra y lệnh.",
  "reading": "Dưới 25 là ít khả năng, 25–44 dọa bão giáp, từ 45 rất gợi ý — nhưng hãy đọc chúng như ba vùng xám chồng nhau. Thang cố ý rộng tay vì bỏ sót bão giáp nguy hiểm hơn báo động thừa, nên nhiễm khuẩn huyết ở người cường giáp dễ dàng đạt điểm cao. Ngược lại, chẹn beta và hạ sốt xóa mất điểm, và thể thờ ơ ở người cao tuổi có thể gần như không sốt.",
  "compare": "[[news2|NEWS2]] và [[sofa|SOFA]] đo mức nặng toàn thân mà không hỏi nguyên nhân; Burch-Wartofsky hỏi đúng một nguyên nhân nhưng không tiên lượng tử vong. [[qtc|QTc]] và [[gcs|GCS]] bổ sung tim và ý thức. [[lt4|Levothyroxine]] nằm ở đầu kia của phổ tuyến giáp, chỉ liên quan khi nghi dùng thừa hormon.",
  "together": "Quyết định thật là người này có cần hồi sức và điều trị bão giáp ngay không, đồng thời cái gì đã châm ngòi. [[news2|NEWS2]] thường đến trước vì nó bắt được người bệnh đang xấu đi trước khi ai nghĩ tới tuyến giáp; Burch-Wartofsky đến ngay sau để cấu trúc lại nghi ngờ ấy, còn xét nghiệm tuyến giáp khẳng định nhiễm độc giáp nhưng không nên chặn đường điều trị. [[sofa|SOFA]] và [[gcs|GCS]] theo dõi suy cơ quan trong hồi sức, [[qtc|QTc]] cùng điện tâm đồ canh tim, và [[qsofa|qSOFA]] nhắc rằng nhiễm trùng vừa là yếu tố thúc đẩy vừa là kẻ bắt chước. Nhịp tim, nhiệt độ và ý thức dùng chung giữa các thang này, nên chúng cùng cao không phải bằng chứng độc lập mà là cùng một sinh lý được chấm nhiều lần. Bất đồng hay gặp là NEWS2 rất cao mà Burch-Wartofsky chỉ ở vùng dọa, thường vì đã chẹn beta, hạ sốt, hoặc vì nhiễm khuẩn huyết mới là nhân vật chính; câu hỏi tiếp theo là cấy máu, nguồn nhiễm và FT4, chứ không phải chọn thang thắng. Ngoài app vẫn thiếu TSH, FT4, điện tâm đồ, siêu âm tim, thuốc đã dùng và tiền sử bệnh giáp.",
  "pitfalls": [
   "Chờ đủ 45 điểm hoặc chờ FT4 mới điều trị khi lâm sàng đã rõ.",
   "Chấm thang ở người không có chút bằng chứng nhiễm độc giáp nào rồi gọi nhiễm khuẩn huyết là bão giáp.",
   "Yên tâm với điểm thấp sau khi đã cho chẹn beta và hạ sốt.",
   "Bỏ qua thể thờ ơ ở người cao tuổi: lơ mơ, yếu, ít sốt.",
   "Quên tìm và điều trị yếu tố thúc đẩy như nhiễm trùng, phẫu thuật, bỏ thuốc kháng giáp hay iod."
  ],
  "example": "Sốt 38,5°C, kích thích, tiêu chảy, nhịp 125, rung nhĩ, viêm phổi thúc đẩy: 70 điểm. Con số ấy không chứng minh bão giáp, nhưng đủ để hành động như bão giáp trong lúc chờ xét nghiệm.",
  "refs": [
   "Burch HB, Wartofsky L. Life-threatening thyrotoxicosis: thyroid storm. Endocrinol Metab Clin North Am. 1993;22(2):263–277.",
   "Ross DS và cộng sự. 2016 American Thyroid Association guidelines for diagnosis and treatment of hyperthyroidism and other causes of thyrotoxicosis. Thyroid. 2016;26(10):1341–1421.",
   "Akamizu T và cộng sự. Diagnostic criteria, clinical features, and incidence of thyroid storm based on nationwide surveys. Thyroid. 2012;22(7):661–679."
  ]
 },
 "findrisc": {
  "essence": "FINDRISC là tám câu hỏi không cần lấy máu, ước tính khả năng một người chưa có đái tháo đường sẽ cần điều trị đái tháo đường típ 2 trong mười năm tới. Nó là công cụ chọn ai nên xét nghiệm, không phải xét nghiệm: điểm cao không chẩn đoán được gì, và điểm thấp không loại trừ đái tháo đường đang có sẵn mà chưa ai phát hiện.",
  "origin": "Lindström và Tuomilehto xây thang từ người Phần Lan, nên ngưỡng cơ thể gốc quá rộng tay với người Việt: BMI dưới 25 và eo nam dưới 94 cm từng được 0 điểm. App nay dùng ngưỡng sửa đổi châu Á (ModAsian) làm mặc định — BMI <23 = 0, 23–<25 = 1, ≥25 = 3; eo nam <82/82–90/>90 cm, nữ <72/72–80/>80 cm. Đổi ngưỡng thì phần trăm mười năm của Phần Lan không còn thuộc về thang này nữa, nên app bỏ phần trăm cá nhân và bỏ cả nhãn Bộ Y tế mà nó chưa từng có.",
  "role": "Thang hữu ích ở phòng khám đông và tầm soát cộng đồng, nơi câu hỏi là ai cần xét nghiệm trước. Ở người đã có triệu chứng, tiền sử đái tháo đường thai kỳ hay glucose bất thường, đi thẳng tới xét nghiệm hợp lý hơn chấm điểm.",
  "reading": "Hãy đọc điểm để xếp thứ tự ưu tiên xét nghiệm, không phải như xác suất. Quan trọng hơn các dải: BMI từ 23 kèm yếu tố nguy cơ đã đủ lý do xét nghiệm theo ADA, nên không ai phải chờ tới 15 điểm. Điểm thấp ở người có tiền sử đái tháo đường thai kỳ hay buồng trứng đa nang cũng không chặn được xét nghiệm, vì thang không hỏi những điều đó.",
  "compare": "[[bmi|BMI chuẩn châu Á]] nhạy với thể trạng người Việt hơn ngưỡng BMI nằm trong chính FINDRISC. [[glucose|Glucose đói, HbA1c hoặc nghiệm pháp dung nạp]] mới trả lời có bệnh hay chưa; khi đã có bệnh, câu hỏi chuyển sang [[score2dm|SCORE2-Diabetes]] và thận. Tiền sử glucose cao được 5 điểm, nặng nhất thang, vì nó gần như là xét nghiệm đi lạc vào bảng hỏi.",
  "together": "Chuỗi quyết định là từ một người chưa biết gì tới một kế hoạch phòng ngừa. FINDRISC đứng đầu vì không tốn xét nghiệm, [[bmi|BMI]] và vòng eo đo đúng kỹ thuật nuôi trực tiếp cho nó, rồi [[glucose|glucose hoặc HbA1c]] khẳng định hay bác bỏ nghi ngờ. Nếu kết quả là tiền đái tháo đường, việc tiếp theo là can thiệp lối sống và hẹn xét nghiệm lại; nếu đã là đái tháo đường, [[egfr|eGFR]] với uACR qua [[kdigo_ckd|KDIGO]] và [[score2dm|SCORE2-Diabetes]] tiếp quản. BMI và vòng eo đã nằm trong FINDRISC nên đừng tính chúng lần nữa như bằng chứng riêng. Bất đồng kinh điển ở Việt Nam là FINDRISC thấp mà HbA1c đã cao: người gầy, BMI 22, vòng eo 88 cm nhận rất ít điểm cơ thể dù mỡ nội tạng và tiền sử gia đình kể câu chuyện khác. Khi ấy xét nghiệm thắng thế về mặt chẩn đoán, còn câu hỏi tiếp theo là đái tháo đường thai kỳ trước đây, thuốc như corticoid hay thuốc chống loạn thần, và bệnh tụy. Ngoài app vẫn thiếu những tiền sử ấy, cùng huyết áp, lipid và gan nhiễm mỡ.",
  "pitfalls": [
   "Yên tâm với điểm thấp ở người Việt gầy, trong khi ngưỡng BMI và vòng eo của thang quá rộng tay với họ.",
   "Chấm điểm thay cho xét nghiệm ở người đã có triệu chứng hoặc glucose cao trước đây.",
   "Đo vòng eo qua lớp áo hoặc ngang rốn một cách tùy tiện.",
   "Quên đái tháo đường thai kỳ, hội chứng buồng trứng đa nang và thuốc gây tăng glucose, vì thang không hỏi.",
   "Chờ đủ 15 điểm mới xét nghiệm người BMI 24 có tiền sử gia đình.",
   "Trích phần trăm mười năm của Phần Lan cho một thang đã đổi ngưỡng."
  ],
  "example": "Người 50 tuổi, BMI 24, eo nam 92 cm, ít vận động, ít rau, dùng thuốc huyết áp, mẹ có đái tháo đường: theo ngưỡng Phần Lan cũ BMI và eo cho 0 điểm, còn ModAsian cho BMI 1 và eo 4 điểm. Cùng một người, thang nay nhìn thấy đúng phần nguy cơ mà thang cũ bỏ qua.",
  "refs": [
   "Lindström J, Tuomilehto J. The diabetes risk score: a practical tool to predict type 2 diabetes risk. Diabetes Care. 2003;26(3):725–731.",
   "American Diabetes Association Professional Practice Committee. Standards of Care in Diabetes — 2026, mục tầm soát và chẩn đoán. Diabetes Care. 2026."
  ]
 },
 "lt4": {
  "essence": "Con số 1,6 mcg/kg/ngày ước tính liều levothyroxine thay thế đầy đủ cho người trưởng thành gần như không còn chức năng tuyến giáp. Nó là điểm khởi đầu, không phải liều đúng của cá nhân này: liều đúng được tìm bằng TSH sau vài tuần, vì chức năng còn sót, hấp thu và khối nạc khác nhau nhiều.",
  "origin": "Ước tính này đến từ các nghiên cứu trên người sau cắt toàn bộ tuyến giáp và người suy giáp nguyên phát rõ, rồi được Hội Tuyến giáp Hoa Kỳ hệ thống hóa năm 2014. Hệ quả trực tiếp là người suy giáp dưới lâm sàng hoặc còn nhiều mô giáp hoạt động thường cần ít hơn, còn người cao tuổi cần ít hơn theo cân nặng vì khối nạc và chuyển hóa đều giảm.",
  "role": "Phép tính trả lời hai câu hỏi khác nhau tùy nhóm: người trẻ khỏe có thể khởi đầu gần liều đầy đủ, còn người cao tuổi hoặc có bệnh mạch vành thì khởi đầu thấp rồi tăng dần, vì tăng nhu cầu oxy cơ tim quá nhanh có thể gây đau thắt ngực hay loạn nhịp. App không tự ra y lệnh; liều cuối cần đối chiếu khuyến cáo hiện hành và bệnh cảnh cụ thể.",
  "reading": "TSH kiểm tra lại sau 6 tuần mỗi lần đổi liều theo ETA 2025; sớm hơn thì TSH chưa ổn định và dễ chỉnh quá tay. Tuổi từ 65 và bệnh mạch vành là hai nhánh riêng trong app, vì người cao tuổi không bệnh tim không tự động cần liều khởi 12,5–25 mcg. Thai kỳ không có hệ số nhân chung: người đã dùng levothyroxine thường tăng khoảng 20–30% ngay khi thử thai dương tính (ATA thai kỳ 2026), còn mới chẩn đoán và suy giáp dưới lâm sàng là hai tình huống khác, nên nhánh thai chỉ hướng dẫn bằng chữ.",
  "compare": "[[bmi|BMI và cân nặng lý tưởng]] giúp chọn cân nặng để nhân khi béo phì rõ, vì mỡ không cần hormon giáp như khối nạc. [[bwps|Burch-Wartofsky]] nằm ở cực đối diện và hiếm khi liên quan, trừ khi nghi dùng thừa hormon kéo dài. Đối thủ thật của phép tính này không phải thang nào trong app mà là TSH lặp lại đúng thời điểm.",
  "together": "Quyết định thật là đưa người bệnh về bình giáp an toàn và giữ họ ở đó. [[bmi|BMI]] đến trước để chọn cân nặng hợp lý, tiền sử tim mạch quyết định khởi đầu đầy đủ hay khởi đầu thấp — [[nyha|NYHA]] và [[cha2ds2va|CHA2DS2-VA]] chỉ giúp lượng hóa bối cảnh suy tim, rung nhĩ chứ không định liều — rồi TSH sau bốn đến sáu tuần mới là bước chỉnh thật sự, lặp lại cho tới khi ổn định. Cân nặng dùng chung giữa BMI và phép tính liều, nên một cân nặng sai sẽ lệch cả hai. Bất đồng hay gặp là liều tính ra rất cao mà TSH vẫn tăng: thường là uống không đều, uống cùng sắt, canxi, cà phê hay thuốc ức chế bơm proton, hoặc bệnh hấp thu, chứ hiếm khi là nhu cầu thật. Ngược lại TSH bị ức chế ở liều khiêm tốn gợi ý còn chức năng giáp hoặc cân nặng đã giảm. Ngoài app vẫn thiếu TSH, FT4, nguyên nhân suy giáp, suy thượng thận đi kèm cần xử trí trước, thuốc tương tác, thai kỳ và mục tiêu TSH sau ung thư tuyến giáp.",
  "pitfalls": [
   "Nhân 1,6 với cân nặng thực ở người béo phì nặng rồi khởi đầu quá cao.",
   "Kiểm tra TSH sau hai tuần và chỉnh liều theo một con số chưa ổn định.",
   "Dùng TSH để chỉnh liều trong suy giáp trung ương, nơi TSH không còn đáng tin.",
   "Tăng liều mãi thay vì hỏi cách uống, sắt, canxi và tuân thủ.",
   "Bắt đầu levothyroxine trước khi xử trí suy thượng thận đi kèm, hoặc áp máy móc cho thai kỳ và sau ung thư tuyến giáp."
  ],
  "example": "Người 60 kg trẻ khỏe: liều đầy đủ ước tính 100 mcg/ngày. Cùng cân nặng nhưng có bệnh mạch vành, app khởi 12,5–25 mcg/ngày; nếu chỉ là 72 tuổi không bệnh tim, app hiện liều đầy đủ như trần ước tính và khuyên khởi thấp hơn. Ba câu trả lời cho một cân nặng là đúng bản chất của việc này.",
  "refs": [
   "Jonklaas J và cộng sự. Guidelines for the treatment of hypothyroidism: American Thyroid Association Task Force on Thyroid Hormone Replacement. Thyroid. 2014;24(12):1670–1751.",
   "Garber JR và cộng sự. Clinical practice guidelines for hypothyroidism in adults: cosponsored by AACE and ATA. Thyroid. 2012;22(12):1200–1235.",
   "Alexander EK và cộng sự. 2017 American Thyroid Association guidelines for the diagnosis and management of thyroid disease during pregnancy and the postpartum. Thyroid. 2017;27(3):315–389.",
   "ETA suy giáp 2025 (TSH sau 6 tuần).",
   "ATA thai kỳ 2026 (tăng 20–30% khi thử thai dương tính ở người đã dùng levothyroxine)."
  ]
 },
 "egfr": {
  "essence": "eGFR là một ước lượng thống kê rút ra từ creatinine, tuổi và giới, không phải phép đo mức lọc thật. Nó giả định khối cơ trung bình và creatinine đã ổn định; một trong hai sai thì con số vẫn gọn gàng, nhưng không còn nói về mức lọc nữa.",
  "origin": "CKD-EPI 2021 (Inker và cộng sự, NEJM 2021) được xây dựng từ 8 254 người trong 10 nghiên cứu và kiểm định ở 4 050 người có đo mức lọc bằng chất ngoại sinh; hơn 85% ước lượng nằm trong 30% của giá trị đo. Điểm mới là bỏ hệ số chủng tộc của bản 2009, vì chủng tộc là cấu trúc xã hội chứ không phải sinh học. Quần thể gốc vẫn chủ yếu là người Mỹ, không có hiệu chuẩn riêng cho người Việt.",
  "role": "Nó trả lời câu hỏi “mức lọc khoảng bao nhiêu khi creatinine ổn định”, đủ để phân giai đoạn, sàng lọc, theo dõi xu hướng và kích hoạt các ngưỡng theo dõi. Nó không đủ một mình cho quyết định mà sai số 20–30% làm thay đổi kết cục, như hiến thận hay liều hóa chất hẹp; những lúc đó cần cystatin C hoặc đo mức lọc thật. Nhập thêm cystatin C thì app tính CKD-EPI 2021 creatinine–cystatin và lấy nó làm số chính, đúng hướng KDIGO 2024 khi độ chính xác đổi được quyết định. Kết quả là hạng GFR của lần đo này; bệnh thận mạn cần bất thường kéo dài ít nhất ba tháng.",
  "reading": "Đọc eGFR như một khoảng, không như một điểm. Chênh vài mL/min/1,73m² thường là nhiễu, nhất là gần ranh giới 45 hay 60. Thứ đáng tin hơn là độ dốc qua nhiều tháng, cùng công thức, cùng phòng xét nghiệm.",
  "compare": "[[crcl|CrCl Cockcroft–Gault]] ước tính độ thanh thải creatinine tuyệt đối và còn sống chủ yếu vì nhãn thuốc; eGFR chuẩn hóa theo 1,73m² và tốt hơn cho phân giai đoạn. Khi creatinine đang động, cả hai đều phải nhường chỗ cho [[kdigo_aki|KDIGO AKI]], vốn đọc chính sự thay đổi đó.",
  "together": "Quyết định bảo vệ thận hiếm khi cần riêng eGFR. Trước hết, eGFR ghép với albumin niệu trong [[kdigo_ckd|ma trận KDIGO G–A]] mới cho mức nguy cơ và tần suất theo dõi, vì cùng một mức lọc, albumin niệu nặng đổi hẳn tiên lượng. Khi người bệnh đã ở G3–G5 và câu hỏi chuyển sang “còn bao lâu nữa thì cần thay thế thận”, [[kfre|KFRE]] dùng chính eGFR và uACR đó để ước tính nguy cơ 2 và 5 năm. [[crcl|CrCl]] chỉ bước vào khi nhãn thuốc hoặc thử nghiệm gốc đòi nó, còn [[kdigo_aki|KDIGO AKI]] và [[fena|FENa]] thuộc về đợt cấp, khi eGFR tạm thời mất giá trị. Cần nhớ các thang này không độc lập: eGFR, G–A, KFRE và CrCl đều ăn cùng một creatinine, nên chúng đồng thuận không phải là bốn bằng chứng, mà là một bằng chứng đọc bốn cách. Bất đồng điển hình là eGFR và CrCl lệch xa ở người gầy, béo phì hay phù; lúc đó đừng chọn con số đẹp hơn, hãy hỏi cân nặng và khối cơ có đáng tin không, và quyết định đang cần mức lọc chuẩn hóa hay thanh thải tuyệt đối. Mảnh ngoài app vẫn quyết định nhiều nhất: nguyên nhân bệnh thận, cặn nước tiểu, huyết áp, đái tháo đường, thuốc đang dùng và xu hướng cũ.",
  "pitfalls": [
   "Tính eGFR trong AKI rồi phân giai đoạn mạn: creatinine chưa kịp phản ánh mức lọc, nên con số lạc quan giả khi đang tăng và bi quan giả khi đang hồi phục.",
   "Tin con số ở người cắt cụt, liệt, suy kiệt, vận động viên nhiều cơ, ăn creatine hay nhiều thịt, thai kỳ.",
   "Bỏ qua thuốc chặn bài tiết creatinine ở ống thận như trimethoprim: creatinine tăng mà mức lọc không đổi.",
   "Đổi công thức giữa các lần khám rồi gọi chênh lệch là tiến triển; bản 2009 trong app chỉ để đối chiếu."
  ],
  "example": "Nữ 68 tuổi, creatinine 110 µmol/L cho eGFR 47 (G3a); creatinine 120 µmol/L vài tuần sau cho 43 (G3b). Ranh giới đã bị vượt, nhưng mức thay đổi này vẫn có thể nằm trong nhiễu và biến thiên ngày. Việc đúng là đo lại khi ổn định, thêm uACR và xem độ dốc, không phải thông báo bệnh vừa nặng thêm một giai đoạn.",
  "refs": [
   "Inker LA và cộng sự. New creatinine- and cystatin C-based equations to estimate GFR without race. N Engl J Med. 2021;385:1737–1749. DOI: 10.1056/NEJMoa2102953",
   "KDIGO. Clinical practice guideline for the evaluation and management of CKD. Kidney Int. 2024.",
   "Levey AS và cộng sự. A new equation to estimate glomerular filtration rate. Ann Intern Med. 2009;150:604–612."
  ]
 },
 "crcl": {
  "essence": "Cockcroft–Gault ước tính độ thanh thải creatinine tuyệt đối, tính bằng mL/phút, từ tuổi, cân nặng, giới và creatinine. Vì creatinine còn được ống thận bài tiết thêm, độ thanh thải của nó vốn cao hơn mức lọc cầu thận thật. Đây là công cụ chỉnh liều còn tồn tại nhờ lịch sử điều tiết thuốc, không phải thước đo chức năng thận tốt nhất hiện nay.",
  "origin": "Công thức ra đời năm 1976 từ 249 bệnh nhân chủ yếu là nam, 18–92 tuổi, với creatinine đo bằng phương pháp cũ chưa chuẩn hóa IDMS; hệ số 0,85 cho nữ là điều chỉnh được đề xuất chứ không được đo trực tiếp trong đoàn hệ đó. Người Việt cao tuổi, nhẹ cân, ít cơ nằm khá xa hình dung của đoàn hệ gốc, và cân nặng đi thẳng vào tử số nên mọi sai lệch về thành phần cơ thể đều bị khuếch đại.",
  "role": "Dùng khi nhãn thuốc, dược thư hoặc thử nghiệm gốc định ngưỡng liều bằng chính công thức này — nhiều thuốc chống đông đường uống và kháng sinh thải qua thận vẫn như vậy. Không dùng để chẩn đoán hay phân giai đoạn bệnh thận mạn, và không tự suy ra liều cho thuốc mà ngưỡng của nó được định bằng eGFR. Không có luật chống đông chung suy từ CrCl: nhãn từng thuốc quyết định công thức và ngưỡng, và FDA 2024 chấp nhận eGFR tuyệt đối trong nhiều bối cảnh chỉnh liều.",
  "reading": "Ngưỡng liều là quy ước hành chính đặt trên một ước lượng nhiễu. CrCl 49 và 51 mL/phút về sinh học gần như nhau, nhưng có thể rơi vào hai mức liều; khi sát ranh giới, hãy đo lại creatinine, rà soát cân nặng và đọc kỹ nhãn thuốc thay vì tin chữ số cuối.",
  "compare": "[[egfr|eGFR CKD-EPI 2021]] chuẩn hóa theo diện tích cơ thể và không dùng cân nặng, nên ổn định hơn cho phân giai đoạn. CrCl tuyệt đối lại gần với khả năng thải thuốc của cả cơ thể hơn, đó là lý do dược lâm sàng chưa bỏ được nó. Trong đợt cấp, [[kdigo_aki|KDIGO AKI]] mới là khung đúng.",
  "together": "Quyết định chỉnh liều an toàn bắt đầu bằng [[egfr|eGFR]] và [[kdigo_ckd|phân loại G–A]] để biết thận đang ở đâu, rồi mới tính CrCl nếu thuốc cụ thể đòi công thức này; đảo thứ tự dễ khiến một con số chỉnh liều bị dùng nhầm thành chẩn đoán. Với thuốc chống đông, CrCl còn phải đứng cạnh nguy cơ huyết khối và chảy máu, chẳng hạn [[cha2ds2va|CHA₂DS₂-VASc]] và [[hasbled|HAS-BLED]], vì thận chỉ trả lời “liều bao nhiêu”, không trả lời “có nên chống đông không”. Khi creatinine đang tăng, [[kdigo_aki|KDIGO AKI]] cho biết tình trạng chưa ổn định và mọi ước lượng thanh thải đều lạc quan giả. Bốn công cụ thận trong app dùng chung một creatinine, còn CrCl thêm cân nặng — chính biến thêm này là nguồn bất đồng thường gặp nhất. Người béo phì hay phù có CrCl cao vọt so với eGFR, người gầy suy kiệt thì ngược lại; bất đồng đó không cần phân xử thắng thua, nó báo rằng thành phần cơ thể đang làm ít nhất một ước lượng sai và cần cân nhắc cystatin C hoặc ý kiến dược lâm sàng. Ngoài app còn có tương tác thuốc, chức năng gan, chỉ định cụ thể và nồng độ thuốc nếu đo được.",
  "pitfalls": [
   "Nhập cân nặng thực ở béo phì nặng, phù nhiều hay cổ trướng: mỡ và dịch không tạo creatinine, nhưng công thức vẫn cộng chúng vào.",
   "Làm tròn creatinine của người cao tuổi lên một mốc “quen thuộc”: thói quen cũ này làm sai lệch có hệ thống, đừng dùng.",
   "Giảm liều apixaban chỉ theo CrCl; tiêu chí của thuốc này dựa trên tổ hợp tuổi, cân nặng và creatinine.",
   "Chỉnh liều theo CrCl tính lúc creatinine đang tăng nhanh, khi thanh thải thật đã thấp hơn nhiều."
  ],
  "example": "Nữ 82 tuổi, 45 kg, creatinine 110 µmol/L: eGFR 43 mL/min/1,73m² nhưng CrCl chỉ 25 mL/phút. Không con số nào sai phép tính; chúng trả lời hai câu hỏi khác nhau, và với thuốc thải qua thận, con số 25 mới là con số nhãn thuốc đang hỏi.",
  "refs": [
   "Cockcroft DW, Gault MH. Prediction of creatinine clearance from serum creatinine. Nephron. 1976;16:31–41. DOI: 10.1159/000180580",
   "KDIGO. Clinical practice guideline for the evaluation and management of CKD. Kidney Int. 2024."
  ]
 },
 "kdigo_ckd": {
  "essence": "Phân loại G–A là một bản đồ nguy cơ hai chiều, không phải chẩn đoán đầy đủ. Trục G nói còn bao nhiêu mức lọc, trục A nói thận đang rò bao nhiêu albumin — hai thông tin gần như độc lập, và đó chính là sức mạnh của ma trận. Phần C, nguyên nhân, nằm ngoài app nhưng vẫn là một phần ba của phân loại CGA gốc.",
  "origin": "Ma trận xuất hiện trong hướng dẫn KDIGO 2012, dựa trên các phân tích gộp lớn của CKD Prognosis Consortium cho thấy eGFR và albumin niệu dự báo tử vong, biến cố tim mạch và suy thận độc lập với nhau; KDIGO 2024 giữ nguyên khung và cập nhật cách đánh giá. Dữ liệu gốc có nhiều đoàn hệ châu Á nhưng không hiệu chuẩn riêng cho Việt Nam, nơi uACR còn chưa được đo thường quy như creatinine.",
  "role": "Nó quyết định tần suất theo dõi, mức khẩn của chuyển chuyên khoa và cường độ điều trị bảo vệ thận, đồng thời cho một ngôn ngữ chung giữa các tuyến. Nó không cho biết bệnh do đâu, sẽ tiến nhanh đến mức nào ở cá thể này, hay khi nào cần thay thế thận.",
  "reading": "Màu của ô là nguy cơ tổng hợp so với người không bệnh thận, không phải xác suất cá thể. Điểm hay bị đọc sai nhất: G1–G2 kèm A1 không phải bệnh thận mạn nếu không có dấu ấn tổn thương khác, còn G2A3 đã là nguy cơ cao dù mức lọc nghe còn “khá”. Albumin niệu dao động nhiều giữa các lần đo, nên một uACR đơn độc chưa nên chốt trục A. Tần suất theo dõi thuộc về từng ô, không phải theo màu: G1 và G2 là 1,1,3 lần mỗi năm theo A1–A3, G3a là 1,2,3, G3b là 2,3,3, G4 là 3,3,4+ và G5 là 4+ ở mọi cột. Thuốc ức chế hệ renin-angiotensin và SGLT2i được đánh giá theo điều kiện từng người; ô màu không tự chỉ định chúng. Nhãn app ghi KDIGO 2024 cùng 2388/QĐ-BYT 2024.",
  "compare": "[[egfr|eGFR]] một mình bỏ sót nửa bức tranh mà ma trận bắt được. [[kfre|KFRE]] đi xa hơn một bước ở G3–G5: biến cùng hai đầu vào thành xác suất suy thận theo thời gian. Ma trận tốt cho “theo dõi sát đến đâu”, KFRE tốt cho “chuẩn bị thay thế thận sớm đến đâu”.",
  "together": "Chuỗi thực hành bắt đầu từ [[egfr|eGFR]] ổn định cộng uACR để vào ma trận này, và chỉ sau khi bất thường đã kéo dài ít nhất ba tháng. Từ ô G–A, câu hỏi tiếp theo rẽ nhánh: nguy cơ tim mạch đi qua các thang như [[score2|SCORE2]] vì bệnh thận mạn giết người qua tim mạch nhiều hơn qua lọc máu; tiên lượng thận ở G3–G5 đi qua [[kfre|KFRE]]; liều thuốc cụ thể có thể cần [[crcl|CrCl]]; còn một đợt creatinine tăng cấp phải tạm rời ma trận sang [[kdigo_aki|KDIGO AKI]] rồi quay lại khi ổn định. eGFR, ma trận và KFRE dùng chung cả hai đầu vào, nên đừng coi KFRE cao là bằng chứng độc lập củng cố ô đỏ — nó là cùng dữ liệu, diễn đạt thành xác suất. Bất đồng đáng chú ý là mức lọc còn tốt mà albumin niệu rất nặng, hoặc mức lọc thấp mà nước tiểu gần như sạch; hai hình thái này gợi ý nhóm nguyên nhân khác nhau và đòi tìm nguyên nhân chứ không đòi chọn trục nào quan trọng hơn. Ngoài app: cặn nước tiểu, siêu âm, huyết thanh học khi cần, huyết áp, đường huyết và tiền sử gia đình.",
  "pitfalls": [
   "Xếp giai đoạn từ một lần đo trong bệnh cấp, sốt, nhiễm khuẩn tiết niệu hay sau vận động nặng — cả eGFR lẫn uACR đều lệch tạm thời.",
   "Quên điều kiện ba tháng, rồi gắn nhãn bệnh thận mạn cho một AKI đang hồi phục.",
   "Chỉ nhìn trục G và trấn an người G2A3, trong khi albumin niệu nặng mới là tín hiệu chính.",
   "Nhầm đơn vị uACR mg/mmol với mg/g; hai con số lệch nhau gần chín lần."
  ],
  "example": "Hai người cùng eGFR 52: uACR 1 mg/mmol cho G3aA1, nguy cơ trung bình; uACR 45 mg/mmol cho G3aA3, nguy cơ rất cao. Creatinine giống hệt nhau, kế hoạch theo dõi và điều trị thì không nên giống nhau.",
  "refs": [
   "KDIGO. Clinical practice guideline for the evaluation and management of CKD. Kidney Int. 2024.",
   "KDIGO. Clinical practice guideline for the evaluation and management of CKD. Kidney Int Suppl. 2013;3:1–150.",
   "Chronic Kidney Disease Prognosis Consortium. Association of estimated glomerular filtration rate and albuminuria with all-cause and cardiovascular mortality. Lancet. 2010;375:2073–2081."
  ]
 },
 "kdigo_aki": {
  "essence": "KDIGO AKI là định nghĩa đồng thuận dựa trên thay đổi creatinine và nước tiểu theo thời gian, không phải phép đo tổn thương ống thận. Creatinine là dấu ấn muộn và gián tiếp của mức lọc, còn thiểu niệu có thể chỉ là thận đang giữ nước đúng cách. Thang này chuẩn hóa cách gọi tên và phân độ một đợt suy giảm cấp; nguyên nhân vẫn phải tự tìm.",
  "origin": "Hướng dẫn KDIGO 2012 hợp nhất hai hệ trước đó, RIFLE (2004) và AKIN (2007), giữ tiêu chí tăng 26,5 µmol/L trong 48 giờ của AKIN và tiêu chí gấp 1,5 lần trong 7 ngày. Đây là đồng thuận chuyên gia dựa trên dữ liệu quan sát cho thấy ngay cả tăng creatinine nhỏ cũng đi kèm kết cục xấu hơn, chứ không phải ngưỡng sinh học tự nhiên. Ở Việt Nam, khó khăn lớn nhất thường là không có creatinine nền. KDIGO AKI 2012 vẫn là bản chính thức; bản 2026 còn là dự thảo nên app ghi rõ và chưa dùng nó.",
  "role": "Độ AKI kích hoạt mức độ theo dõi, rà soát thuốc độc thận, hội chẩn và tiên lượng theo nhóm. Nó không tự chỉ định lọc máu: thay thế thận dựa trên biến chứng như quá tải dịch kháng trị, tăng kali, toan nặng, hội chứng urê, chứ không dựa trên việc chạm độ 3.",
  "reading": "Lấy độ nặng hơn giữa creatinine và nước tiểu, và nhớ hai tiêu chí thường không đồng bộ: nước tiểu đổi trong vài giờ, creatinine chậm hơn một hai ngày. Một creatinine đang giảm sau đỉnh vẫn thuộc cùng đợt AKI; xu hướng và nước tiểu hiện tại nói nhiều về hướng đi hơn độ cao nhất từng đạt.",
  "compare": "[[egfr|eGFR]] và [[crcl|CrCl]] đều giả định ổn định nên tạm mất giá trị ở đây. [[fena|FENa]] gợi ý sinh lý phía sau con số, còn [[sofa|SOFA]] chấm thận như một trong sáu cơ quan bằng ngưỡng creatinine tuyệt đối, thô hơn hẳn tiêu chí thay đổi tương đối này.",
  "together": "Trong một đợt bệnh cấp, [[news2|NEWS2]] thường báo động trước, creatinine và nước tiểu sau đó mới cho phép phân độ AKI, và [[fena|FENa]] chỉ có nghĩa nếu mẫu nước tiểu lấy trước lợi tiểu và câu hỏi trước thận hay tại thận thật sự còn mở. [[abg|Khí máu]] và điện giải trả lời phần biến chứng mà độ AKI không chứa, còn [[sofa|SOFA]] đặt thận vào bức tranh suy đa cơ quan khi có nhiễm khuẩn. Biến dùng chung cần để ý: creatinine vừa định độ AKI, vừa là điểm thận của SOFA, vừa nuôi eGFR, nên cộng dồn các điểm này như bằng chứng độc lập là đếm cùng một xét nghiệm ba lần. Bất đồng kinh điển là thiểu niệu rõ mà creatinine chưa nhúc nhích, hoặc creatinine tăng gấp đôi ở người vẫn tiểu nhiều; cả hai đều là AKI thật theo định nghĩa, và câu hỏi tiếp theo là cơ chế và thể tích, không phải tiêu chí nào đáng tin hơn. Mảnh ngoài app thường quyết định: creatinine cũ, siêu âm loại trừ tắc nghẽn, cặn nước tiểu, thuốc và cản quang gần đây, huyết động và đáp ứng với hồi sức.",
  "pitfalls": [
   "Bỏ qua điều kiện thời gian: tăng 26,5 µmol/L chỉ tính trong 48 giờ, gấp 1,5 lần phải trong 7 ngày; app từ chối phân độ khi chưa rõ, và đó là hành vi đúng.",
   "Bịa creatinine nền từ một eGFR giả định rồi tin độ thu được như số đo thật.",
   "Gọi creatinine 360 µmol/L mạn tính, ổn định là AKI độ 3 chỉ vì vượt mốc 353,6.",
   "Chờ creatinine tăng mới nhận ra AKI ở người đã thiểu niệu nửa ngày, hoặc ngược lại bỏ qua thiểu niệu vì “creatinine còn đẹp”."
  ],
  "example": "Creatinine 80 lên 170 µmol/L trong 48 giờ là AKI độ 2 (gấp 2,13 lần). Cùng hai con số đó nhưng không rõ thời gian và nước tiểu bình thường, app trả về “chưa phân độ được”. Khoảng trống ấy không phải lỗi phần mềm; nó chỉ đúng việc cần làm tiếp, là tìm xét nghiệm cũ.",
  "refs": [
   "KDIGO. Clinical practice guideline for acute kidney injury. Kidney Int Suppl. 2012;2:1–138.",
   "Bellomo R và cộng sự. Acute renal failure — definition, outcome measures, animal models, fluid therapy and information technology needs (RIFLE). Crit Care. 2004;8:R204–R212.",
   "Mehta RL và cộng sự. Acute Kidney Injury Network (AKIN). Crit Care. 2007;11:R31."
  ]
 },
 "fena": {
  "essence": "FENa là phần trăm natri đã lọc bị thải ra nước tiểu, tức một gợi ý về cách ống thận đang hành xử, không phải xét nghiệm chẩn đoán nguyên nhân. Thận thiếu tưới máu mà ống còn nguyên sẽ giữ natri gần như tuyệt đối; ống bị tổn thương thì không giữ nổi. Logic sinh lý ấy đúng, nhưng nhiều bệnh cảnh bắt chước được cả hai phía.",
  "origin": "Bài gốc của Espinel (JAMA 1976) chỉ gồm 17 bệnh nhân thiểu niệu được chọn rất kỹ, loại trừ tắc nghẽn, viêm cầu thận, bệnh thận mạn và người dùng lợi tiểu; nhóm trước thận dưới 1%, nhóm hoại tử ống thận trên 3%. Ngưỡng 2% mà app và phần lớn thực hành nay dùng là quy ước về sau. Bệnh nhân hồi sức hôm nay, với nhiễm khuẩn huyết, lợi tiểu và bệnh thận nền, khác xa đoàn hệ 17 người đó.",
  "role": "Nó chỉ đáng làm khi AKI thiểu niệu mà khám lâm sàng chưa phân được thiếu tưới máu hay tổn thương tại thận, và kết quả sẽ đổi cách xử trí thể tích. Nó không được gánh quyết định truyền dịch một mình, càng không kết luận được nguyên nhân khi bệnh cảnh đã rõ ràng ngược lại. Đọc FENa như mô tả hành vi của ống thận — giữ natri mạnh, trung gian, hay không giữ được — chứ không như chẩn đoán hoại tử ống thận. Suy tim mất bù thừa dịch giữ natri rất mạnh, còn lợi tiểu làm thận khỏe trông như không giữ được.",
  "reading": "Dưới 1% nghiêng về giữ natri, trên 2% nghiêng về ống thận không giữ nổi, ở giữa là vùng xám thật sự chứ không phải thất bại của xét nghiệm. Đọc nó như một khả năng dịch chuyển, không như ranh giới: 0,9% và 1,1% gần như cùng một thông tin.",
  "compare": "[[kdigo_aki|KDIGO AKI]] nói đợt cấp nặng đến đâu, FENa thử nói vì sao, và hai câu hỏi đó không thay nhau được. Sau lợi tiểu, phân suất thải urê thường được nhắc tới thay thế, nhưng bằng chứng của nó cũng không mạnh đến mức biến thành trọng tài. Cặn nước tiểu và bệnh cảnh thường thắng cả hai.",
  "together": "Chuỗi hợp lý là nhận diện và phân độ bằng [[kdigo_aki|KDIGO AKI]] trước, loại trừ tắc nghẽn và rà soát thuốc, rồi mới lấy mẫu nước tiểu cho FENa nếu câu hỏi thể tích còn thật sự mở — và phải lấy trước lợi tiểu, vì sau đó con số gần như mất nghĩa. [[abg|Khí máu]] cùng điện giải lo phần biến chứng, [[sofa|SOFA]] cho biết thận có đang suy một mình hay cùng các cơ quan khác trong nhiễm khuẩn, còn [[egfr|eGFR]] chỉ quay lại khi creatinine ổn định để xác lập nền mới. Creatinine máu nằm trong cả FENa lẫn độ AKI lẫn điểm thận của SOFA, nên ba kết quả “cùng hướng” không phải ba xác nhận độc lập. Bất đồng hay gặp nhất là FENa thấp ở người rõ ràng thừa dịch hoặc đang nhiễm khuẩn huyết, và FENa cao sau furosemide ở người thiếu thể tích; lúc đó con số đang mô tả thuốc và huyết động trong thận chứ không mô tả nguyên nhân, và câu hỏi tiếp theo thuộc về khám thể tích, siêu âm và cặn nước tiểu. Ngoài app, đáp ứng với một thử thách thể tích thận trọng thường trả lời dứt khoát hơn mọi chỉ số nước tiểu.",
  "pitfalls": [
   "Lấy mẫu sau lợi tiểu quai rồi gọi FENa cao là hoại tử ống thận; thuốc buộc thận thải natri bất kể nguyên nhân.",
   "Tin FENa thấp trong nhiễm khuẩn huyết, viêm cầu thận, tắc nghẽn sớm, tiêu cơ vân hay suy tim — tất cả đều giữ natri mạnh dù tổn thương tại thận.",
   "Dùng ở AKI không thiểu niệu hoặc trên nền bệnh thận mạn, nơi ngưỡng 1% và 2% vốn đã vỡ.",
   "Nhầm đơn vị creatinine niệu; mỗi cặp máu–niệu phải cùng đơn vị, và creatinine niệu tính bằng µmol/L sẽ là con số hàng nghìn."
  ],
  "example": "Natri niệu 10, natri máu 140 mmol/L, creatinine niệu 8 000 và creatinine máu 180 µmol/L cho FENa 0,16%: thận đang giữ natri gần như tối đa. Con số ấy hợp với thiếu tưới máu, nhưng cũng hợp với suy tim mất bù thừa dịch — khám lâm sàng mới phân được hai người này.",
  "refs": [
   "Espinel CH. The FENa test: use in the differential diagnosis of acute renal failure. JAMA. 1976;236:579–581. DOI: 10.1001/jama.236.6.579",
   "KDIGO. Clinical practice guideline for acute kidney injury. Kidney Int Suppl. 2012;2:1–138."
  ]
 },
 "fwd": {
  "essence": "Thiếu hụt nước tự do là một phép ước lượng cân bằng khối: cần thêm bao nhiêu nước thuần để đưa natri về mục tiêu, nếu mọi thứ khác đứng yên. Nó không đo thể tích tuần hoàn và không phải đơn truyền dịch. Người tăng natri có thể thiếu dịch, đủ dịch hoặc thừa dịch, và công thức này không phân biệt được ba tình trạng đó.",
  "origin": "Khung tính toán hiện đại gắn với Adrogué và Madias (NEJM 2000), dựa trên sinh lý thẩm thấu chứ không phải một đoàn hệ kiểm định. Hệ số nước toàn phần 0,45–0,6 là trung bình sách giáo khoa; người Việt cao tuổi, ít cơ, nhiều mỡ có nước toàn phần thấp hơn hệ số danh nghĩa, nên thể tích tính ra thường hơi hào phóng.",
  "role": "Nó cho bậc độ lớn để lập kế hoạch và đặt lịch đo natri lại, trong khi tốc độ hạ mới là ràng buộc an toàn thật: app giữ mốc không quá 8–10 mmol/L trong 24 giờ cho tăng natri mạn hoặc không rõ thời gian, vì não đã thích nghi thẩm thấu và hạ nhanh gây phù não. Tăng natri cấp rõ ràng là tình huống khác, cần quyết định chuyên khoa chứ không suy từ công thức.",
  "reading": "Đọc kết quả như “khoảng vài lít, trong vài ngày”, không như 4,29 lít chính xác. Hai chữ số thập phân là sản phẩm của phép chia, không phải độ chính xác sinh học. Natri đo lại sau vài giờ đầu mới cho biết kế hoạch có đúng tốc độ không. App hỏi cấp hay mạn trước khi nói về tốc độ. Mạn hoặc không rõ thì giữ trần hạ thận trọng khoảng 8–10 mmol/L mỗi 24 giờ; cấp chắc chắn trong 24–48 giờ thì não chưa kịp thích nghi, app không tự đưa một tốc độ duy nhất mà hướng tới giám sát chuyên khoa và đo natri lặp lại.",
  "compare": "[[corr_na|Natri hiệu chỉnh theo glucose]] phải đi trước khi đường huyết cao, vì natri đo được thấp giả. [[osm_ag|Áp lực thẩm thấu và anion gap]] giúp phân loại rối loạn nước–muối, còn [[abg|khí máu]] lo phần toan kiềm đi kèm, nhất là trong tăng đường huyết cấp.",
  "together": "Quyết định bù nước bắt đầu từ việc xác nhận con số natri có thật không: [[corr_na|hiệu chỉnh theo glucose]] khi đường huyết cao, và [[osm_ag|áp lực thẩm thấu]] khi bệnh cảnh gợi ý chất thẩm thấu khác. Chỉ sau đó thiếu hụt nước tự do mới cho bậc độ lớn, trong khi [[kdigo_aki|KDIGO AKI]] theo dõi thận đang chịu trận ra sao và [[news2|NEWS2]] theo dõi tri giác cùng sinh hiệu trong lúc điều chỉnh. [[abg|Khí máu]] bước vào khi có toan đi kèm, vì lúc đó dịch chọn cho natri và dịch chọn cho toan có thể kéo ngược nhau. Các công cụ này dùng chung natri và cân nặng, nên một cân nặng ước chừng sai sẽ làm sai đồng loạt chứ không tự triệt tiêu. Bất đồng điển hình là thiếu hụt tính ra rất lớn mà người bệnh phù và tĩnh mạch cổ nổi: công thức đang nói về nước tương đối so với natri, còn khám đang nói về thể tích tuyệt đối, và cả hai có thể cùng đúng. Câu hỏi tiếp theo là natri vào từ đâu, nước đang mất tiếp qua đâu — sốt, tiêu chảy, đái tháo nhạt, lợi tiểu thẩm thấu — cùng khả năng uống và tri giác, những thứ không nằm trong app.",
  "pitfalls": [
   "Đặt natri mục tiêu 140 rồi bù toàn bộ thể tích trong 24 giờ; mục tiêu của công thức không phải mục tiêu của ngày đầu.",
   "Quên mất nước đang tiếp diễn và natri trong dịch, dinh dưỡng, kháng sinh đang truyền — kế hoạch tĩnh trong khi người bệnh thì không.",
   "Dùng hệ số 0,6 cho phụ nữ cao tuổi ít cơ, rồi ngạc nhiên khi natri hạ nhanh hơn dự tính.",
   "Không đo natri lại sớm; đây là công thức mở vòng, chỉ an toàn khi có vòng phản hồi xét nghiệm."
  ],
  "example": "Người 60 kg, hệ số 0,5, natri 160 mmol/L: thiếu hụt tới 140 là khoảng 4,3 lít, nhưng tới 150 chỉ khoảng 2,0 lít. Con số thứ hai mới gần với kế hoạch ngày đầu, và vẫn phải cộng mất nước đang diễn ra rồi kiểm chứng bằng natri đo lại.",
  "refs": [
   "Adrogué HJ, Madias NE. Hypernatremia. N Engl J Med. 2000;342:1493–1499.",
   "Sterns RH. Disorders of plasma sodium — causes, consequences, and correction. N Engl J Med. 2015;372:55–65."
  ]
 },
 "kfre": {
  "essence": "KFRE ước tính xác suất một người bệnh thận mạn G3–G5 sẽ cần lọc máu hoặc ghép trong 2 và 5 năm, từ bốn biến: tuổi, giới, eGFR và uACR. Nó là mô hình tiên lượng trên nhóm, không phải đồng hồ đếm ngược cho cá thể, và biến cố của nó là “được điều trị thay thế thận”, một quyết định của hệ thống y tế chứ không thuần sinh học.",
  "origin": "Tangri và cộng sự xây dựng phương trình ở hai đoàn hệ Canada (JAMA 2011), rồi kiểm định năm 2016 trên 31 đoàn hệ, 721 357 người ở hơn 30 quốc gia: khả năng phân biệt rất tốt, thống kê C khoảng 0,90 ở 2 năm, nhưng hiệu chuẩn ngoài Bắc Mỹ cần hạ nguy cơ nền xuống. App dùng bản hiệu chuẩn ngoài Bắc Mỹ đó; điều này gần với Việt Nam hơn bản gốc, nhưng vẫn không phải hiệu chuẩn Việt Nam, nơi tiếp cận lọc máu và ghép khác hẳn.",
  "role": "Nó giúp sắp xếp ưu tiên chuyển chuyên khoa, giáo dục người bệnh, bảo tồn tĩnh mạch tay và chuẩn bị thay thế thận đúng lúc, thay vì dựa vào một ngưỡng eGFR cứng cho mọi người. Nó không quyết định ai được lọc máu, không thay cuộc trò chuyện về nguyện vọng, và các dải 3/10/20% trong app chỉ là dải hiển thị.",
  "reading": "Tuổi cao làm nguy cơ KFRE giảm ở cùng mức lọc, vì người cao tuổi tiến triển chậm hơn và hay chết vì nguyên nhân khác trước. Đọc điều đó như thông tin thật về tiên lượng thận, nhưng đừng nhầm thành “thận khỏe hơn”. Một uACR dao động cũng kéo xác suất đi khá xa, nên đầu vào nên là giá trị ổn định. Mốc hành động nay là của KDIGO 2024 thay vì dải 3/10/20% tự đặt: nguy cơ năm năm 3–5% có thể dùng để chuyển thận học, hai năm trên 10% cân nhắc chăm sóc đa ngành, hai năm trên 40% giáo dục và chuẩn bị thay thế thận, đường mạch hay ghép. Không mốc nào là lệnh lọc máu.",
  "compare": "[[kdigo_ckd|Ma trận G–A]] phân loại nguy cơ tương đối cho mọi giai đoạn; KFRE cho xác suất tuyệt đối có mốc thời gian, nhưng chỉ ở G3–G5. [[egfr|eGFR]] một mình là thước đo kém nhất cho câu hỏi “còn bao lâu”, vì nó bỏ qua albumin niệu và tuổi.",
  "together": "Chuỗi chuẩn bị thay thế thận đi từ [[egfr|eGFR]] và uACR ổn định, qua [[kdigo_ckd|ma trận G–A]] để đặt mức theo dõi, rồi mới tới KFRE khi câu hỏi thành “chuẩn bị sớm đến đâu”. [[crcl|CrCl]] vẫn cần song song cho liều thuốc, còn [[kdigo_aki|KDIGO AKI]] là lời nhắc rằng một đợt cấp có thể đẩy người bệnh vượt mọi dự báo mạn tính, và KFRE không nên tính trên creatinine của đợt cấp đó. Nguy cơ tim mạch qua [[score2|SCORE2]] cũng thuộc cùng cuộc trò chuyện, vì nhiều người trong nhóm này chết vì tim mạch trước khi cần lọc máu. eGFR và uACR nuôi cả ma trận lẫn KFRE, nên hai kết quả đồng thuận chỉ là một bộ dữ liệu nói hai lần. Bất đồng đáng nghĩ là eGFR rất thấp mà KFRE thấp ở người rất cao tuổi, ít albumin niệu: mô hình đang nói về tử vong cạnh tranh và tiến triển chậm, còn mức lọc đang nói về dự trữ hiện tại; câu hỏi tiếp theo là độ dốc thật của người này và họ muốn gì. Ngoài app: nguyên nhân bệnh, độ dốc eGFR nhiều năm, bệnh kèm, suy yếu, điều kiện gia đình và nguyện vọng về lọc máu hay điều trị bảo tồn.",
  "pitfalls": [
   "Tính KFRE ở G1–G2, trong AKI, sau ghép thận, hoặc bằng uACR lấy trong nhiễm khuẩn tiết niệu.",
   "Thay uACR bằng protein niệu chưa quy đổi, hoặc nhầm mg/mmol với mg/g.",
   "Đọc xác suất 10% như lời hứa cá thể, thay vì mười trong trăm người giống vậy.",
   "Dùng KFRE để trì hoãn chuyển chuyên khoa ở người có biến chứng rõ — tăng kali, toan, quá tải dịch không chờ mô hình."
  ],
  "example": "Nam 60 tuổi, eGFR 30: uACR 5 mg/mmol cho nguy cơ 2 năm 2,5% và 5 năm 9,4%; uACR 100 mg/mmol đẩy lên 9,4% và 31,7%. Cùng một mức lọc, albumin niệu quyết định phần lớn cuộc trò chuyện chuẩn bị.",
  "refs": [
   "Tangri N và cộng sự. A predictive model for progression of chronic kidney disease to kidney failure. JAMA. 2011;305:1553–1559.",
   "Tangri N và cộng sự. Multinational assessment of accuracy of equations for predicting risk of kidney failure. JAMA. 2016;315:164–174. DOI: 10.1001/jama.2015.18202",
   "KDIGO. Clinical practice guideline for the evaluation and management of CKD. Kidney Int. 2024."
  ]
 },
 "news2": {
  "essence": "NEWS2 là hệ cảnh báo sớm: nó biến sáu thông số sinh lý cộng việc thở oxy thành một ngôn ngữ báo động chung, để người đang xấu đi được nhận ra và leo thang chăm sóc đúng lúc. Nó không chẩn đoán bệnh gì, cũng không đo suy cơ quan; giá trị nằm ở quy trình đáp ứng gắn kèm.",
  "origin": "Royal College of Physicians (Anh) ra NEWS năm 2012 để chuẩn hóa hàng loạt thang cảnh báo địa phương trong NHS, rồi sửa thành NEWS2 năm 2017. Hai thay đổi đáng kể nhất là thêm chữ C, lú lẫn mới, vào ACVPU, và thang SpO₂ 2 cho tăng CO₂ đã xác nhận. Ngưỡng đáp ứng giả định một hệ thống có đội cấp cứu nội viện.",
  "role": "Nó quyết định tần suất theo dõi và ai phải đến xem người bệnh, kể cả điểm đỏ đơn thông số: một thông số 3 điểm tự nó nâng mức đáp ứng dù tổng dưới 5. Nó không quyết định nhập hồi sức một mình, không áp dụng cho trẻ dưới 16 tuổi hay thai kỳ, và điểm thấp không bao giờ hủy được lo ngại lâm sàng. RCP 2020 gắn thời gian vào điểm: 5–6 mới xuất hiện cần đánh giá trong 60 phút, từ 7 trong 30 phút kèm theo dõi liên tục và cân nhắc chăm sóc tích cực. SSC 2026 dùng NEWS2 thay qSOFA đơn độc để sàng lọc nhiễm khuẩn huyết, nhưng từ 5 điểm không phải chẩn đoán. Nhiệt độ được làm tròn một thập phân trước khi chấm.",
  "reading": "5–6 là ngưỡng đáp ứng khẩn, từ 7 là cấp cứu theo RCP, nhưng xu hướng thường quan trọng hơn mốc: 2 lên 5 trong bốn giờ đáng lo hơn 6 đứng yên hai ngày. Cùng tổng 6 do oxy khác hẳn 6 do lú lẫn mới.",
  "compare": "[[qsofa|qSOFA]] là lời nhắc tiên lượng ba tiêu chí ở người nghi nhiễm khuẩn, [[sofa|SOFA]] mô tả suy sáu cơ quan bằng xét nghiệm. NEWS2 nhạy hơn cho việc nhận diện xấu đi nói chung vì nó theo dõi liên tục nhiều thông số; ba thang làm ba việc khác nhau chứ không cạnh tranh cùng một việc.",
  "together": "Trong nhiễm khuẩn, chuỗi thường mở đầu bằng NEWS2 để nhận diện sớm, vì nó có mặt ở mọi lần đo sinh hiệu; khi điểm tăng hoặc lâm sàng nghi ngờ, [[sofa|SOFA]] sau xét nghiệm mới nói cơ quan nào đã suy, còn [[qsofa|qSOFA]] chỉ là lời nhắc nhanh lúc chưa có máu. Nguồn là phổi thì [[curb65|CURB-65]] thêm khung viêm phổi, hô hấp xấu thì [[abg|khí máu]] và [[pf|tỷ số P/F]] thay SpO₂ bằng thông tin thật, thận đi qua [[kdigo_aki|KDIGO AKI]]. Biến dùng chung ở đây rất nhiều: nhịp thở và tri giác nằm trong cả NEWS2, qSOFA và CURB-65; huyết áp, oxy hóa và GCS lại xuất hiện trong SOFA. Cộng các điểm này lại, hoặc coi chúng đồng thuận là nhiều bằng chứng độc lập, là đếm cùng một nhịp thở ba lần. Bất đồng kinh điển là NEWS2 cao mà qSOFA chỉ 1 — thường vì qSOFA không có oxy, mạch hay nhiệt độ và ngưỡng của nó thô; bất đồng ấy không cần phân xử, nó chỉ nói người bệnh đang xấu đi theo cách qSOFA không nhìn thấy. Ngoài app mới là phần quyết định: lactate, cấy máu trước kháng sinh khi không làm chậm điều trị, nguồn nhiễm, đáp ứng với hồi sức và nguyện vọng người bệnh.",
  "pitfalls": [
   "Dùng thang SpO₂ 2 chỉ vì có chẩn đoán COPD; thang này chỉ khi suy hô hấp tăng CO₂ đã xác nhận và bác sĩ đã chỉ định mục tiêu 88–92%.",
   "Tăng oxy để hạ điểm: trên thang 2, SpO₂ cao khi thở oxy bị phạt điểm có chủ ý, vì oxy quá mức làm nặng tăng CO₂.",
   "Đếm nhịp thở qua loa hoặc chép số cũ — thông số nhạy nhất của thang lại là thông số đo cẩu thả nhất.",
   "Bỏ qua điểm đỏ đơn thông số vì tổng còn thấp, hoặc chấm lú lẫn mạn tính thành C mới."
  ],
  "example": "Nhịp thở 26 lần/phút, mọi thông số khác bình thường, khí trời: tổng chỉ 3, nhưng đó là điểm đỏ đơn thông số và RCP yêu cầu bác sĩ xem khẩn, theo dõi ít nhất mỗi giờ. Ngược lại, người có mục tiêu 88–92% mà SpO₂ 98% trên oxy nhận 3 điểm SpO₂ theo thang 2 — thang đang báo động về oxy quá mức, không phải tính sai.",
  "refs": [
   "Royal College of Physicians. National Early Warning Score (NEWS) 2: standardising the assessment of acute-illness severity in the NHS. London: RCP; 2017.",
   "Smith GB và cộng sự. The ability of the National Early Warning Score (NEWS) to discriminate patients at risk of early cardiac arrest, unanticipated intensive care unit admission, and death. Resuscitation. 2013;84:465–470."
  ]
 },
 "qsofa": {
  "essence": "qSOFA là lời nhắc tiên lượng ba tiêu chí tại giường — nhịp thở, tri giác, huyết áp tâm thu — để nhận ra người nghi nhiễm khuẩn ngoài hồi sức có nhiều khả năng kết cục xấu. Nó không phải định nghĩa nhiễm khuẩn huyết và không phải xét nghiệm sàng lọc. Hiểu đúng vai trò này quan trọng hơn thuộc ba ngưỡng.",
  "origin": "Sepsis-3 (JAMA 2016) rút qSOFA từ các cơ sở dữ liệu lớn ở Mỹ và châu Âu, chọn biến dự báo tử vong hoặc nằm hồi sức kéo dài mà không cần xét nghiệm; nhóm đồng thuận đơn giản hóa tri giác thành bất kỳ [[gcs|GCS]] dưới 15. Các phân tích gộp sau đó cho thấy cái giá của sự đơn giản: ngoài hồi sức, độ nhạy cho tử vong chỉ khoảng 51% (Fernando và cộng sự, 2018), tức bỏ sót chừng một nửa. Surviving Sepsis Campaign 2026 vì vậy khuyến cáo mạnh chống dùng qSOFA đơn độc để sàng lọc.",
  "role": "Dương tính thì nó đáng làm bạn dừng lại, đánh giá suy cơ quan đầy đủ và leo thang theo dõi. Âm tính thì nó gần như không cho phép kết luận gì. Không quyết định nào — kháng sinh, dịch, nhập hồi sức — nên chờ qSOFA đủ 2 điểm khi lâm sàng đã nghi ngờ. Vai trò còn lại của qSOFA là lời nhắc tiên lượng khi chưa có xét nghiệm. Sàng lọc thuộc về [[news2|NEWS2]], định nghĩa thuộc về [[sofa|SOFA gốc]], còn [[sofa2|SOFA-2]] mô tả suy cơ quan theo thực hành hiện nay.",
  "reading": "Ba tiêu chí nhị phân làm thang rất thô: nhịp thở 21 và 22, huyết áp 101 và 100 nằm hai phía của một vạch, trong khi sinh lý không nhảy bậc như vậy. qSOFA 1 ở người đang xấu đi không yên tâm hơn qSOFA 2 bao nhiêu; diễn biến và bệnh cảnh mới là thông tin.",
  "compare": "[[news2|NEWS2]] theo dõi nhiều thông số hơn, liên tục hơn, và nhạy hơn cho nhận diện sớm. [[sofa|SOFA]] mới là thang trong định nghĩa Sepsis-3, với tăng từ 2 điểm so với nền. qSOFA nằm giữa hai thang đó về công sức, nhưng không thay được thang nào.",
  "together": "Chuỗi nhiễm khuẩn nên bắt đầu bằng [[news2|NEWS2]] và nghi ngờ lâm sàng, không bắt đầu bằng qSOFA. qSOFA có ích nhất ở khoảnh khắc chưa có xét nghiệm, như một lời nhắc rằng người này thuộc nhóm nguy cơ cao; ngay khi có máu và khí máu, [[sofa|SOFA]] mô tả suy cơ quan thật, [[curb65|CURB-65]] khung hóa nguồn phổi, [[pf|P/F]] và [[abg|khí máu]] lo hô hấp, [[kdigo_aki|KDIGO AKI]] lo thận. Về tinh thần, qSOFA nằm gọn trong SOFA: tri giác và huyết áp của nó là bản rút gọn của điểm thần kinh và tim mạch, còn nhịp thở thì dùng chung với NEWS2 và CURB-65. Vì vậy qSOFA dương tính cộng SOFA cao không phải hai bằng chứng cộng dồn, mà là một tình trạng được nhìn ở hai độ phân giải. Bất đồng điển hình là qSOFA 1 mà NEWS2 8, thường do thiếu oxy, mạch nhanh và sốt — những thứ qSOFA không chứa; chiều ngược lại, qSOFA 2 do lú lẫn nền và huyết áp vốn thấp cũng gặp. Cả hai trường hợp, câu hỏi tiếp theo đều là nguồn nhiễm, lactate, tưới máu mô và đáp ứng với hồi sức, những thứ không thang nào trong app chứa.",
  "pitfalls": [
   "Dùng qSOFA âm tính để loại trừ nhiễm khuẩn huyết hoặc trì hoãn điều trị — đây là sai lầm mà SSC 2026 viết khuyến cáo để ngăn.",
   "Chấm tri giác theo GCS 13 của mô hình gốc thay vì dưới 15 của đồng thuận, rồi so với người khác chấm khác cách.",
   "Áp cho người không nghi nhiễm khuẩn, hoặc dùng như thang theo dõi lặp lại thay NEWS2.",
   "Quên rằng lú lẫn nền, thuốc an thần và huyết áp vốn thấp đều cho điểm mà không cần nhiễm khuẩn."
  ],
  "example": "Người viêm phổi thở 24 lần/phút, tỉnh táo, huyết áp tâm thu 115 mmHg: qSOFA chỉ 1. Nếu SpO₂ 90% khí trời và mạch 118, NEWS2 đã là 7, ngưỡng đáp ứng cấp cứu. Hai con số không mâu thuẫn; qSOFA đơn giản là không nhìn thấy oxy và mạch.",
  "refs": [
   "Singer M và cộng sự. The Third International Consensus Definitions for Sepsis and Septic Shock (Sepsis-3). JAMA. 2016;315:801–810. DOI: 10.1001/jama.2016.0287",
   "Seymour CW và cộng sự. Assessment of clinical criteria for sepsis. JAMA. 2016;315:762–774.",
   "Fernando SM và cộng sự. Prognostic accuracy of the quick Sequential Organ Failure Assessment for mortality in patients with suspected infection. Ann Intern Med. 2018;168:266–275.",
   "Surviving Sepsis Campaign 2026: NEWS2 thay qSOFA đơn độc để sàng lọc, mục tiêu MAP ban đầu 65 mmHg (60–65 khi tuổi ≥65), không đuổi lactate về bình thường bằng dịch, đổ đầy mao mạch là dấu hiệu tưới máu tại giường."
  ]
 },
 "sofa": {
  "essence": "SOFA mô tả mức rối loạn của sáu hệ cơ quan, mỗi hệ 0–4, bằng giá trị xấu nhất trong khoảng đánh giá. Nó được thiết kế để mô tả, không phải để tiên đoán tử vong cho cá thể, và app cố ý không quy điểm ra phần trăm tử vong. Đây là bản gốc 1996; SOFA-2 công bố năm 2025 chưa thay nó trong định nghĩa nhiễm khuẩn huyết, nên điểm của hai thang không hoán đổi được.",
  "origin": "Nhóm làm việc của Hội Hồi sức châu Âu đồng thuận bảng điểm năm 1994, Vincent và cộng sự công bố năm 1996, ban đầu cho nhiễm khuẩn huyết rồi mở rộng cho bệnh nặng nói chung. Sepsis-3 (2016) mượn nó làm tiêu chí suy cơ quan: tăng từ 2 điểm so với nền. Bảng mang dấu vết thời của nó: dopamin chiếm nhiều bậc, vasopressin không có mặt.",
  "role": "Nó chuẩn hóa cách nói “suy cơ quan đến đâu”, phục vụ định nghĩa nhiễm khuẩn huyết, theo dõi diễn tiến và nghiên cứu. Nó không quyết định nhập hồi sức, lọc máu hay ngừng chăm sóc; những quyết định đó cần nguyên nhân, khả năng hồi phục, đáp ứng điều trị và nguyện vọng người bệnh.",
  "reading": "ΔSOFA so với nền thường có nghĩa hơn tổng tuyệt đối, và nền chỉ được giả định 0 khi không biết có rối loạn từ trước. SOFA tăng trong 48 giờ đầu xấu hơn cùng con số đó đang giảm, nên hãy đọc quỹ đạo cùng với cơ quan nào đang lái điểm. App nay có [[sofa2|SOFA-2]] riêng, và hai thang không thay nhau: SOFA gốc gánh định nghĩa Sepsis-3, SOFA-2 mô tả hồi sức hiện nay với vận mạch mới, ECMO và điều trị sảng. App cũng bỏ dải màu tổng 2/7/12 tự tạo, vì bảng gốc không có dải nào như vậy.",
  "compare": "[[news2|NEWS2]] cảnh báo sớm bằng sinh hiệu, [[qsofa|qSOFA]] nhắc tiên lượng tại giường, SOFA mô tả suy cơ quan sau xét nghiệm. Trong lòng SOFA đã có [[pf|P/F]], [[map|MAP]], [[gcs|GCS]] và creatinine, nên nó là bản tóm tắt, không phải bằng chứng thêm bên cạnh chính các thành phần ấy.",
  "together": "Trong nhiễm khuẩn nặng, [[news2|NEWS2]] nhận diện và theo dõi sát, [[qsofa|qSOFA]] nhắc nhanh khi chưa có máu, rồi SOFA khi đủ xét nghiệm mới đặt tên suy cơ quan và làm mốc so với nền. Từ đó các thang thành phần lại cần thiết theo hướng ngược lại: [[abg|khí máu]] và [[pf|P/F]] giải thích điểm hô hấp, [[kdigo_aki|KDIGO AKI]] phân độ thận tinh hơn ngưỡng creatinine tuyệt đối của SOFA, [[curb65|CURB-65]] khung hóa nguồn phổi. Điểm cần dạy rõ là biến dùng chung: SOFA chứa P/F, MAP và vận mạch, GCS, creatinine và nước tiểu, còn qSOFA về tinh thần nằm trong nó. Cộng SOFA với qSOFA với NEWS2 thành một “tổng mức nặng” là đếm tri giác và huyết áp ba lần. Bất đồng hay gặp là SOFA đứng yên mà lâm sàng xấu đi, vì lactate, nguồn nhiễm chưa kiểm soát và tưới máu mô không nằm trong bảng; hoặc SOFA tăng chỉ vì an thần làm tụt GCS. Cả hai đều đòi mở bảng ra xem cơ quan nào đổi điểm và vì sao, chứ không đòi tin tổng số hay tin ấn tượng. Ngoài app: lactate và độ thanh thải của nó, cấy máu, kiểm soát nguồn, đáp ứng với hồi sức, bệnh nền và nguyện vọng.",
  "pitfalls": [
   "Chấm GCS khi an thần sâu hoặc đặt nội khí quản như thể đó là não thật; dùng GCS ước tính trước an thần nếu biết, và ghi rõ.",
   "Quên rằng điểm hô hấp 3–4 chỉ khi có hỗ trợ hô hấp, và thuốc adrenergic tính khi đã dùng ít nhất một giờ.",
   "Tự quy đổi vasopressin, phenylephrin hay milrinone vào bảng 1996; chúng không có trong bảng và app không chấm.",
   "Giả định nền 0 ở người bệnh thận mạn hay xơ gan, rồi gọi điểm mạn tính là suy cơ quan cấp của nhiễm khuẩn.",
   "Lấy giá trị mới nhất thay vì giá trị xấu nhất trong khoảng đánh giá."
  ],
  "example": "P/F 150 có hỗ trợ hô hấp (3), tiểu cầu 90 (2), bilirubin 25 µmol/L (1), norepinephrin 0,08 µg/kg/phút (3), GCS 13 (1), creatinine 180 µmol/L (2): SOFA 12. Con số hữu ích nhất không phải 12 mà là bản đồ sáu cơ quan phía sau nó, và ngày mai nó đi về đâu.",
  "refs": [
   "Vincent JL và cộng sự. The SOFA score to describe organ dysfunction/failure. Intensive Care Med. 1996;22:707–710. DOI: 10.1007/BF01709751",
   "Ferreira FL và cộng sự. Serial evaluation of the SOFA score to predict outcome in critically ill patients. JAMA. 2001;286:1754–1758.",
   "Singer M và cộng sự. The Third International Consensus Definitions for Sepsis and Septic Shock (Sepsis-3). JAMA. 2016;315:801–810."
  ]
 },
 "sofa2": {
  "essence": "SOFA-2 cập nhật cách mô tả suy sáu cơ quan cho phòng hồi sức hiện nay: vận mạch ngoài bảng 1996, ECMO, thay thế thận, điều trị sảng và tỷ số S/F đều có chỗ đứng. Nó là thước mô tả và theo dõi, không phải định nghĩa nhiễm khuẩn huyết và không phải máy dự báo tử vong cho một người.",
  "origin": "SOFA gốc năm 1996 vẫn làm việc đáng ngạc nhiên, nhưng nó mô tả thực hành của thời đó: dopamin chiếm chỗ trung tâm, vasopressin không tồn tại trong bảng, và tiểu cầu cắt ở những mốc khó khớp thực hành nay. SOFA-2 (Moreno và cộng sự, 2025) được xây và thẩm định trên dữ liệu hồi sức hiện đại, giữ cấu trúc sáu cơ quan 0–4 để người đọc không phải học lại toàn bộ.",
  "role": "Dùng SOFA-2 để mô tả mức suy cơ quan và quỹ đạo theo ngày, chấm mức cao nhất trong 24 giờ. Định nghĩa nhiễm khuẩn huyết của Sepsis-3 vẫn dựa trên [[sofa|SOFA gốc]] tăng ít nhất 2 so với nền, nên app giữ cả hai và không hoán đổi điểm. App cũng không quy tổng điểm ra phần trăm tử vong hay dải màu điều trị.",
  "reading": "Mức tim mạch là chỗ dễ sai nhất. Norepinephrin phải quy theo base — 1 mg base bằng 2 mg bitartrate monohydrate — nên nhãn lọ thuốc quyết định bạn đang ở 0,15 hay 0,3 µg/kg/phút. Thuốc vận mạch đi kèm nâng một mức, dopamin đơn độc cắt tại 20 và 40, hỗ trợ cơ học là 4. Khi điều trị bị giới hạn có chủ ý, tim mạch chấm theo MAP đạt được (≥70, 60–69, 50–59, 40–49, <40) để quyết định giới hạn không làm điểm trông nhẹ đi. An thần thì dùng GCS trước an thần, và S/F chỉ khi SpO₂ dưới 98%.",
  "compare": "[[sofa|SOFA gốc]] gánh định nghĩa, SOFA-2 gánh mô tả hiện nay; cùng một người thường ra hai tổng khác nhau và điều đó không phải lỗi. [[news2|NEWS2]] nhanh hơn và không cần xét nghiệm, hợp cho sàng lọc và theo dõi sát, còn [[qsofa|qSOFA]] chỉ là lời nhắc tại giường.",
  "together": "Chuỗi nhiễm khuẩn bắt đầu bằng [[news2|NEWS2]] và nghi ngờ lâm sàng, không bắt đầu bằng bất kỳ SOFA nào. Khi đã có máu và khí máu, [[sofa|SOFA gốc]] trả lời câu hỏi định nghĩa Sepsis-3, rồi SOFA-2 theo dõi suy cơ quan qua các ngày hồi sức vì nó nhìn thấy vận mạch, ECMO và thay thế thận của thực hành nay. [[pf|P/F]] và [[abg|khí máu]] giải thích điểm hô hấp, [[kdigo_aki|KDIGO AKI]] phân độ thận tinh hơn, [[map|MAP]] đặt mục tiêu ban đầu trong sốc nhiễm khuẩn. Biến dùng chung rất nhiều: P/F, MAP, GCS và creatinine nằm trong cả hai SOFA, nên hai tổng cùng cao không phải hai bằng chứng độc lập. Bất đồng đáng đọc là SOFA-2 cao hơn hẳn SOFA gốc vì vasopressin, sảng hay thay thế thận — đó là thông tin về điều trị hiện nay, không phải bệnh nặng thêm trong một giờ. Ngoài app còn cần lactate, đổ đầy mao mạch, nguồn nhiễm và kiểm soát nguồn, đáp ứng hồi sức và nguyện vọng người bệnh.",
  "pitfalls": [
   "Dùng SOFA-2 thay SOFA gốc trong định nghĩa Sepsis-3.",
   "Chấm norepinephrin theo muối bitartrate mà không quy về base, làm liều trông gấp đôi.",
   "Chấm GCS lúc đang an thần sâu thay vì GCS trước an thần.",
   "Quên thuốc vận mạch đi kèm, vốn nâng mức tim mạch lên một bậc.",
   "Quy tổng điểm ra phần trăm tử vong cho gia đình."
  ],
  "example": "Norepinephrin base 0,15 µg/kg/phút một mình là tim mạch mức 2; thêm vasopressin thì thành mức 3, dù liều norepinephrin không đổi. Nếu lọ thuốc ghi bitartrate và bạn quên quy đổi, cùng một bơm tiêm có thể bị chấm thành mức 3 hay 4 một cách âm thầm.",
  "refs": [
   "Moreno R và cộng sự. SOFA-2. JAMA Network Open. 2025;8(10):e2545040.",
   "Vincent JL và cộng sự. The SOFA score to describe organ dysfunction/failure. Intensive Care Med. 1996;22:707–710.",
   "Singer M và cộng sự. Sepsis-3. JAMA. 2016;315:801–810."
  ]
 },
 "abg": {
  "essence": "Khí máu không phải một thang điểm mà là một bài toán sinh lý có trình tự. pH chỉ nói máu toan hay kiềm; bù trừ kỳ vọng nói quá trình còn lại có đáp ứng đúng mức không, anion gap và delta lật ra quá trình ẩn, A–a lo phần oxy hóa. Bỏ bước nào cũng để lại một loại rối loạn vô hình.",
  "origin": "Các quy tắc bù trừ đến từ nghiên cứu sinh lý về rối loạn đơn thuần; Berend và cộng sự (NEJM 2014) hệ thống hóa cách tiếp cận mà app đi theo. Vì vậy công thức kém tin cậy ở rối loạn mạn nặng. Dung sai ±2 và 10% cho nhất quán là lựa chọn của app, không phải ngưỡng của Berend.",
  "role": "Trình tự đúng gồm năm bước. Một, nhất quán nội tại — chủ yếu bắt lỗi nhập tay và nhầm mmHg với kPa, vì máy tự tính HCO₃⁻. Hai, rối loạn nguyên phát, kể cả khi pH bình thường. Ba, bù trừ kỳ vọng so với thực đo. Bốn, anion gap hiệu chỉnh albumin, rồi delta khi gap cao. Năm, A–a khi thở khí trời, P/F khi đã thở oxy. Khí máu phân loại quá trình; nó không chẩn đoán nguyên nhân, không tự chỉ định đặt nội khí quản hay lọc máu.",
  "reading": "Bù trừ luôn cùng chiều với rối loạn nguyên phát và không sửa hết pH, trừ kiềm hô hấp mạn. Đây là chỗ bỏ sót hỗn hợp phổ biến nhất: PaCO₂ “bình thường” 40 mmHg trong toan chuyển hóa nặng khiến người đọc yên tâm, trong khi Winter đòi khoảng 23 — tức có thêm toan hô hấp, thường là mệt cơ hô hấp. Thời gian cũng thuộc diễn giải: bù hô hấp cần 12–24 giờ, bù thận 2–5 ngày, nên lệch sớm chưa chắc là hỗn hợp. Delta cũng vậy: gap cao mà HCO₃⁻ giảm ít nghĩa là kiềm chuyển hóa đang che một phần toan. Khoảng pH 7,35–7,45 là quy ước tại giường của app; Berend dùng khoảng chặt hơn, nên ca sát biên có thể được gọi khác nhau giữa hai quy ước mà sinh lý không đổi.",
  "compare": "[[pf|Tỷ số P/F]] và A–a cùng nói về oxy hóa nhưng ở hai điều kiện: A–a chỉ có mốc theo tuổi khi thở khí trời, trên oxy bổ sung nó tự rộng ra nên app chuyển sang P/F. [[osm_ag|Anion gap và áp lực thẩm thấu]] trong app là cùng phép tính gap đặt cạnh câu hỏi ngộ độc thẩm thấu, còn [[sofa|SOFA]] chỉ lấy từ khí máu mỗi P/F và bỏ toàn bộ phần toan kiềm.",
  "together": "Khí máu thường bước vào sau khi [[news2|NEWS2]] hoặc lâm sàng báo động về hô hấp hay tưới máu, và nó trả lời đồng thời hai câu hỏi mà các thang khác tách ra: thông khí–toan kiềm, và oxy hóa qua [[pf|P/F]]. Từ đó, toan chuyển hóa dẫn sang [[osm_ag|anion gap và áp lực thẩm thấu]] cùng [[kdigo_aki|KDIGO AKI]] nếu thận là nghi phạm, tăng CO₂ dẫn sang bệnh cảnh COPD và [[gold|GOLD]] cùng mục tiêu oxy, còn suy hô hấp trong nhiễm khuẩn thì nhập vào [[sofa|SOFA]] và [[curb65|CURB-65]]. Biến dùng chung cần nhìn rõ: P/F của khí máu chính là điểm hô hấp của SOFA, SpO₂ của NEWS2 là bản mờ của cùng tình trạng oxy hóa, và creatinine đứng sau cả AKI lẫn điểm thận. Vì vậy khí máu xấu cộng SOFA cao cộng NEWS2 cao không phải ba bằng chứng độc lập về phổi. Bất đồng điển hình là SpO₂ đẹp trên oxy mà PaCO₂ và pH đang xấu đi, vì máy đo bão hòa không nhìn thấy thông khí; hoặc pH bình thường trong khi delta cho thấy hai quá trình lớn đang triệt tiêu nhau. Cả hai đều là lý do khí máu tồn tại. Mảnh ngoài app quyết định phần còn lại: lactate, ceton, glucose, thuốc và chất ngộ độc, chức năng thận, khí máu cũ để biết nền mạn, và khám công thở của người bệnh.",
  "pitfalls": [
   "Dừng ở pH bình thường: hai quá trình lớn ngược chiều cho pH đẹp, và chỉ bù trừ kỳ vọng cùng delta mới lật ra được.",
   "Gọi mọi PaCO₂ thấp là bù trừ mà không tính Winter; thấp hơn khoảng Winter là thêm kiềm hô hấp, cao hơn là thêm toan hô hấp.",
   "Quên hiệu chỉnh anion gap theo albumin — albumin thấp che mất gap cao — và quên rằng khoảng gap phụ thuộc máy xét nghiệm.",
   "Đọc A–a trên oxy bổ sung theo mốc tuổi của khí trời, hoặc quên FiO₂ thật của kính mũi chỉ là ước lượng.",
   "Chốt cấp trên nền mạn hay hỗn hợp từ một khí máu đơn độc, không có khí máu cũ; hoặc tin mẫu tĩnh mạch, mẫu để lâu như mẫu động mạch chuẩn."
  ],
  "example": "pH 7,34, PaCO₂ 34 mmHg, HCO₃⁻ 18, natri 140, clo 94 mmol/L. Winter đòi 35 ± 2 nên thông khí có vẻ bù thích hợp, và nhiều người dừng ở đó. Nhưng anion gap 28, delta gap +10: một kiềm chuyển hóa đang che phần lớn toan tăng anion gap, đúng hình ảnh nôn nhiều kèm nhiễm toan ceton. Ví dụ ngược lại cũng đáng nhớ: HCO₃⁻ 10 mà PaCO₂ 40 cho pH 7,02, vì Winter chỉ cho phép 21–25.",
  "refs": [
   "Berend K, de Vries APJ, Gans ROB. Physiological approach to assessment of acid-base disturbances. N Engl J Med. 2014;371:1434–1445. DOI: 10.1056/NEJMra1003327",
   "Rastegar A. Use of the deltaAG/deltaHCO3 ratio in the diagnosis of mixed acid-base disorders. J Am Soc Nephrol. 2007;18:2429–2431.",
   "Figge J và cộng sự. The role of serum proteins in acid-base equilibria. J Lab Clin Med. 1991;117:453–467."
  ]
 },
 "nihss": {
  "essence": "NIHSS biến khám thần kinh thành một con số mô tả khiếm khuyết đang có, không phải thể tích nhồi máu, vị trí tắc hay số phận của người bệnh. Trọng số của nó nghiêng về tuần hoàn trước và bán cầu ưu thế: vận động, ngôn ngữ, vận nhãn được nhiều điểm, còn chóng mặt, nuốt khó, thất điều thân mình gần như không có chỗ.",
  "origin": "Brott và cộng sự công bố thang năm 1989 để các thử nghiệm điều trị đột quỵ cấp có cùng một ngôn ngữ khám. Họ kiểm tra đồng thuận trên 24 người, đối chiếu tổn thương và kết cục ở 65 người. Thực hành nay khác xa bối cảnh ấy, vì tiêu sợi huyết và lấy huyết khối đã làm thay đổi diễn biến tự nhiên mà điểm ban đầu từng dự báo.",
  "role": "Thang trả lời câu hỏi “khiếm khuyết hiện nặng đến đâu và đang đổi theo hướng nào”. Nó là một tiêu chí số khi xét lấy huyết khối, nhưng không chẩn đoán hay quyết định điều trị. Với tiêu sợi huyết, AHA/ASA 2026 xét khiếm khuyết có gây tàn phế hay không, nên app cố ý không đặt luật ngưỡng NIHSS. Khiếm khuyết nhẹ nhưng không gây tàn phế thì tiêu sợi huyết tĩnh mạch là COR 3, tức không nên dùng thường quy. Bảng ví dụ để bàn tại giường, không phải bảng nguyên văn: thường gây tàn phế dù điểm thấp gồm mất ngôn ngữ, bán manh, yếu chi làm mất khả năng đi lại hay tự chăm sóc, mất chú ý nửa bên nặng và thất điều làm không đi được; thường không gây tàn phế gồm cảm giác đơn thuần, nói khó nhẹ đơn độc và yếu mặt nhẹ. Câu hỏi quyết định vẫn là khiếm khuyết này có lấy mất chức năng người bệnh coi trọng hay không — một nghệ sĩ dương cầm và một người khác không mất cùng một thứ. Cửa sổ tiêu sợi huyết mở rộng có ba đường hình ảnh riêng: 4,5–9 giờ có bất tương hợp tưới máu (COR 2a), không rõ giờ hay thức giấc với bất tương hợp DWI–FLAIR, và thức giấc hay không rõ giờ xét bằng tưới máu. Tiêu chí hình ảnh chi tiết và bản hiệu đính Stroke 2026 chưa được đối chiếu toàn văn.",
  "reading": "Các dải 1–4, 5–15, 16–20, 21–42 chỉ là quy ước giảng dạy. Chênh 1–2 điểm giữa hai người chấm, nhất là ở cảm giác, liệt mặt hay mất chú ý, thường nằm trong nhiễu; thay đổi lớn hơn, lặp lại cùng hướng và kèm dấu hiệu mới mới đáng tin là diễn biến thật. Luôn ghi thời điểm và bối cảnh an thần.",
  "compare": "[[race|RACE]] và [[lams|LAMS]] rút vài mục của NIHSS để sàng lọc trước viện, đổi độ chi tiết lấy tốc độ. [[gcs|GCS]] chỉ theo ý thức, nên người liệt và mất ngôn ngữ vẫn có thể gần bình thường.",
  "together": "Một quyết định tái tưới máu hoàn chỉnh không bao giờ chỉ gồm NIHSS. Trước viện, [[race|RACE]] hoặc [[lams|LAMS]] giúp nghi tắc mạch lớn và chọn nơi đến, còn đường huyết mao mạch, đối chiếu qua [[glucose|đường huyết]] trong app, loại trừ giả đột quỵ do hạ đường huyết. Tại cấp cứu, NIHSS định lượng khiếm khuyết, [[mrs|mRS nền]] cho biết người bệnh sống ra sao trước cơn này, và chỉ sau CT mới có [[aspects|ASPECTS]] ở tuần hoàn trước hoặc [[pc_aspects|pc-ASPECTS]] ở thân nền. [[gcs|GCS]] đi song song khi tri giác giảm vì còn câu hỏi đường thở. Các mốc 2026 trong app luôn là bộ điều kiện: ví dụ thân nền cần đồng thời NIHSS ≥ 10, mRS nền 0–1 và pc-ASPECTS ≥ 6 trong 24 giờ. Cần nhớ RACE và LAMS lấy chính các mục NIHSS, nên chúng đồng thuận với NIHSS không phải bằng chứng độc lập. Khi NIHSS cao mà ASPECTS còn tốt, hãy nghĩ lõi còn nhỏ so với khiếm khuyết, hoặc chấm CT quá sớm; ngược lại NIHSS thấp mà ASPECTS thấp gợi tổn thương đã hình thành ở vùng thang khám ít chạm tới, hay thời gian khởi phát thật dài hơn lời kể. Cả hai đều đòi hỏi kiểm tra thời gian và hình ảnh mạch, không phải chọn thang “thắng”. Ngoài app còn thiếu lần cuối còn bình thường, CTA/tưới máu, chống chỉ định, huyết áp, thuốc chống đông và mong muốn của người bệnh, gia đình.",
  "pitfalls": [
   "Coi UN là 0; điểm thật có thể cao hơn, phải ghi lý do.",
   "Chấm khi đang an thần hoặc ngay sau co giật rồi coi đó là độ nặng của nhồi máu.",
   "Yên tâm với điểm thấp ở tuần hoàn sau, dù người bệnh nuốt sặc, thất điều nặng hoặc nhìn đôi.",
   "Gợi ý hoặc quay lại sửa; phiếu yêu cầu chấm lần thử đầu.",
   "Mặc định người nội khí quản mất ngôn ngữ toàn bộ, thay vì áp dụng quy tắc riêng."
  ],
  "example": "Người tỉnh, lệch mắt một phần, liệt mặt một phần, tay phải 3, chân phải 2, cảm giác 1, mất ngôn ngữ nặng 2, nói khó 1, câu hỏi 2 và mệnh lệnh 1: app cho NIHSS 15/42. Mất ngôn ngữ và liệt mới là thứ gây tàn phế ở đây.",
  "refs": [
   "Brott T và cộng sự. Measurements of acute cerebral infarction. Stroke. 1989;20:864–870.",
   "Phiếu chấm NIH Stroke Scale, NINDS, bản sửa 2003.",
   "Prabhakaran S và cộng sự. 2026 Guideline for the Early Management of Acute Ischemic Stroke. Stroke. 2026;57(8):e316–e436."
  ]
 },
 "gcs": {
  "essence": "Glasgow mô tả mức ý thức qua ba đáp ứng quan sát được: mở mắt, lời nói và vận động tốt nhất. Nó không đo tổn thương khu trú, áp lực nội sọ hay khả năng hồi phục. Nhiều tổ hợp cho cùng một tổng, nên ba thành phần mới là thông tin lâm sàng.",
  "origin": "Teasdale và Jennett ở Glasgow công bố thang năm 1974, chủ yếu từ nhu cầu theo dõi chấn thương sọ não bằng ngôn ngữ chung thay cho những từ như “lơ mơ” hay “sững sờ”. Bản gốc chưa tách hai kiểu gập như bản 15 điểm nay dùng. Việc thang lan sang đột quỵ và hồi sức là mở rộng về sau, nên các dải nhẹ, vừa, nặng không nên mang nguyên xi ra mọi bối cảnh.",
  "role": "GCS trả lời “ý thức đang ở đâu và có đang tụt không”, đồng thời là biến đầu vào của [[ich|ICH Score]], [[wfns|WFNS]], [[sofa|SOFA]] và [[qsofa|qSOFA]]. GCS ≤ 8 cảnh báo nguy cơ đường thở, không phải lệnh đặt nội khí quản; oxy hóa, thông khí, phản xạ bảo vệ, nôn, co giật và quỹ đạo diễn biến mới quyết định.",
  "reading": "Một điểm dao động có thể do cách kích thích đau hoặc người bệnh vừa được đánh thức. Tụt từ 2 điểm trở lên, nhất là tụt vận động, hoặc mất một thành phần theo thời gian thường có ý nghĩa thật và cần tìm nguyên nhân ngay. Ghi E, V, M riêng; E2 V2 M5 khác hẳn E4 V1 M4 dù cùng 9. Nội khí quản thì ghi VT, không bịa tổng.",
  "compare": "[[nihss|NIHSS]] khảo sát khiếm khuyết khu trú chi tiết nhưng vụng ở hôn mê, còn GCS gọn và lặp lại được mỗi ít phút ở người giảm tri giác. Trong đột quỵ tỉnh táo, GCS thường chạm trần 15 và không phân biệt được gì. Hai thang bổ sung nhau chứ không quy đổi được cho nhau.",
  "together": "GCS thường là thang đầu tiên trong chuỗi, vì nó quyết định nhịp hồi sức trước khi ai kịp chấm đủ NIHSS. Người giảm tri giác cần đường huyết ngay để loại trừ nguyên nhân sửa được, rồi [[nihss|NIHSS]] mô tả khiếm khuyết khu trú, [[mrs|mRS nền]] đặt tình trạng hiện tại cạnh chức năng trước đó, và CT mới cho biết đây là nhồi máu, xuất huyết hay chuyện khác. Xuất huyết trong não thì GCS vào [[ich|ICH Score]]; dưới nhện thì GCS cộng khiếm khuyết tạo [[wfns|WFNS]]. Đó là biến dùng chung cần nói rõ: ICH Score hay WFNS “đồng ý” với GCS không phải hai nguồn bằng chứng, mà là một quan sát được đóng gói lại. Bất đồng cũng giàu thông tin. GCS tốt mà ICH Score xấu thường nghĩa là điểm đến từ thể tích lớn, máu não thất, vị trí dưới lều hoặc tuổi, và câu hỏi tiếp theo là nguy cơ tụt tri giác, não úng thủy, chứ không phải thang nào đúng. Ngược lại GCS thấp với CT gần bình thường buộc tìm an thần, co giật, hạ đường huyết, rối loạn chuyển hóa hoặc tổn thương thân não khó thấy. Ngoài app vẫn cần đồng tử, dấu hiệu thân não, khí máu, thuốc an thần và rượu, hình ảnh, huyết áp, chống đông, cùng nguyện vọng của người bệnh và gia đình trước mọi quyết định lớn.",
  "pitfalls": [
   "Gán V = 1 cho người đặt nội khí quản rồi cộng tổng; app ghi VT và cố ý không cho tổng.",
   "Chấm vận động ở chi liệt hoặc đáp ứng phản xạ tủy, thay vì đáp ứng tốt nhất còn lại.",
   "Để mất ngôn ngữ, điếc hay sa sút trí tuệ kéo điểm lời nói xuống.",
   "Báo mỗi tổng điểm khi bàn giao, làm mất thành phần nào đang thay đổi.",
   "Nhập tổng giả vào ICH Score hay WFNS thay vì GCS thật trước an thần kèm thời điểm."
  ],
  "example": "Người mở mắt khi ấn đau, đang nội khí quản, gập bình thường để rút lui: app trả E2 VT M4 và “không có tổng”. Nếu cần GCS cho thang khác, tìm giá trị thật trước đặt ống.",
  "refs": [
   "Teasdale G, Jennett B. Assessment of coma and impaired consciousness: a practical scale. Lancet. 1974;2(7872):81–84.",
   "Teasdale G và cộng sự. The Glasgow Coma Scale at 40 years. Lancet Neurology. 2014;13:844–854."
  ]
 },
 "race": {
  "essence": "RACE là bộ lọc trước viện để nghi tắc mạch lớn tuần hoàn trước trong ít phút, không phải chẩn đoán tắc mạch và cũng không phải NIHSS rút gọn cho mọi mục đích. Năm mục của nó chọn những dấu hiệu dự báo tốt nhất, nên điểm cao làm tăng xác suất, còn điểm thấp không xóa được đột quỵ.",
  "origin": "Pérez de la Ossa và cộng sự ở Catalonia xây thang từ 654 người nhồi máu não cấp, rồi nhân viên cấp cứu đã huấn luyện kiểm chứng tiến cứu ngoài hiện trường ở 357 người; bài đăng trên Stroke năm 2014. Tắc mạch lớn có ở 21% đoàn hệ kiểm chứng. Tỷ lệ nền và huấn luyện khác theo địa phương, nên hiệu năng tại chỗ không tự động giống bài gốc.",
  "role": "Câu hỏi của RACE rất thực dụng: nên kích hoạt quy trình và chuyển thẳng nơi có can thiệp, hay dừng ở cơ sở gần hơn? Quyết định còn phụ thuộc thời gian khởi phát, quãng đường, khả năng tiêu sợi huyết tại chỗ và quy trình vùng. Điểm không phân biệt xuất huyết với nhồi máu, và không thay CTA khi đã tới viện. Guideline không chọn một thang trước viện cụ thể nào; ngưỡng chuyển tuyến thuộc quy trình của vùng, nơi quãng đường và năng lực cơ sở nhận quyết định nhiều không kém độ chính xác của thang.",
  "reading": "Ở ngưỡng ≥ 5, nghiên cứu gốc cho độ nhạy 0,85, đặc hiệu 0,68, giá trị dự báo dương chỉ 0,42 và âm 0,94. Nói thẳng ra, khoảng sáu trong mười người đạt ngưỡng không có tắc mạch lớn. Đoàn hệ bên ngoài thường khiêm tốn hơn; đừng hứa hiệu năng địa phương.",
  "compare": "So với [[lams|LAMS]] thuần vận động, RACE thêm lệch đầu/mắt và mất ngôn ngữ hoặc mất nhận thức, nên bắt được hội chứng vỏ não tốt hơn nhưng cần huấn luyện nhiều hơn. So với [[nihss|NIHSS]], nó nhanh hơn và thô hơn. Chọn thang nào trước viện là bài toán hệ thống, không phải lòng trung thành với một con số.",
  "together": "RACE mở đầu chuỗi chứ không kết thúc nó. Tại hiện trường, điểm đi cùng đường huyết để loại trừ giả đột quỵ, thời gian lần cuối còn bình thường và [[gcs|GCS]] nếu tri giác giảm; mục tiêu lúc ấy chỉ là chọn đích đến và báo trước. Tới viện, [[nihss|NIHSS]] thay vai trò định lượng khiếm khuyết, [[mrs|mRS nền]] cho biết chức năng trước cơn, rồi CT/CTA mới xác nhận tắc mạch và cho [[aspects|ASPECTS]] hoặc [[pc_aspects|pc-ASPECTS]]. Cần nhớ RACE rút từ chính các mục NIHSS, nên hai điểm cùng cao không phải bằng chứng độc lập, chỉ là cùng một khám được chấm hai lần. Bất đồng mới đáng suy nghĩ: RACE dương mà NIHSS thấp có thể do khiếm khuyết cải thiện trên đường đi, co giật rồi liệt Todd, xuất huyết, hoặc chấm mất ngôn ngữ quá tay; RACE thấp mà NIHSS cao thường lộ điểm mù tuần hoàn sau hay khiếm khuyết ngoài năm mục. Câu hỏi tiếp theo luôn là thời gian có đáng tin không và mạch có tắc thật không. Ngoài app còn thiếu quãng đường và năng lực cơ sở nhận, hình ảnh mạch/tưới máu, chống chỉ định tiêu sợi huyết, huyết áp, thuốc chống đông, đường huyết thật và nguyện vọng người bệnh.",
  "pitfalls": [
   "Cộng cả mất ngôn ngữ lẫn mất nhận thức, biến tối đa 9 thành 11; bên liệt quyết định chỉ chấm một mục.",
   "Coi ≥ 5 là đã có tắc mạch lớn, quên giá trị dự báo dương thấp của nghiên cứu gốc.",
   "Dùng điểm thấp để loại trừ tắc thân nền, vùng thang vốn dễ bỏ sót.",
   "Chấm mất ngôn ngữ ở người điếc, không cùng ngôn ngữ hoặc đang lơ mơ mà không ghi bối cảnh.",
   "Trì hoãn khởi hành để chấm thật đẹp; thang này sinh ra để tiết kiệm thời gian."
  ],
  "example": "Liệt phải với mặt 2, tay 2, chân 1, lệch đầu/mắt 1 và mất ngôn ngữ 2: app cho RACE 8/9. Đó là lý do tốt để báo trước và cân nhắc chuyển thẳng theo quy trình vùng, nhưng CTA mới nói được mạch nào tắc, hay đây có phải nhồi máu không.",
  "refs": [
   "Pérez de la Ossa N và cộng sự. Design and validation of a prehospital stroke scale to predict large arterial occlusion: the RACE scale. Stroke. 2014;45(1):87–91.",
   "Kobayashi A và cộng sự. European Academy of Neurology and European Stroke Organization consensus on pre-hospital management of stroke. European Journal of Neurology. 2018;25:425–433."
  ]
 },
 "lams": {
  "essence": "LAMS nén khám vận động thành ba mục: xệ mặt, trôi tay và sức nắm. Nó đo độ nặng vận động bên yếu hơn để nghi tắc mạch lớn, không đo ngôn ngữ, chú ý, thị trường hay ý thức. Sự đơn giản là ưu điểm thật tại hiện trường, và cũng là toàn bộ giới hạn của nó.",
  "origin": "Thang tách ra từ Los Angeles Prehospital Stroke Screen; Llanes và cộng sự mô tả việc dùng trước viện năm 2004. Nazliel và cộng sự năm 2008 kiểm tra ngưỡng ở 119 người nhồi máu tuần hoàn trước trong 12 giờ, khám tại cấp cứu, với tắc mạch lớn còn tồn tại ở 62%. Tỷ lệ nền cao và bối cảnh trong viện ấy giải thích vì sao con số gốc đẹp hơn thực địa.",
  "role": "LAMS giúp quyết định kích hoạt quy trình và chọn nơi chuyển khi thời gian, nhân lực huấn luyện hoặc điều kiện hiện trường không cho phép thang dài hơn. Nó không chẩn đoán đột quỵ, không phân biệt xuất huyết, và không đủ để loại ai khỏi hình ảnh mạch. Quy trình vùng, quãng đường và thời gian khởi phát vẫn gánh phần lớn quyết định. Guideline không chọn một thang trước viện cụ thể nào; ngưỡng chuyển tuyến thuộc quy trình của vùng, nơi quãng đường và năng lực cơ sở nhận quyết định nhiều không kém độ chính xác của thang.",
  "reading": "Ngưỡng là ≥ 4, không phải > 4. Trong nghiên cứu Nazliel, ngưỡng này cho độ nhạy 0,81 và đặc hiệu 0,89, nhưng xác thực trước viện khiêm tốn hơn, độ nhạy khoảng 0,68–0,76 theo ghi chú đã đối chiếu trong app. Vì thang chỉ có sáu mức, một mục chấm khác đi đã có thể đẩy người bệnh qua ngưỡng; đừng coi 3 và 4 là hai loài bệnh.",
  "compare": "[[race|RACE]] thêm chân, lệch đầu/mắt và một mục vỏ não, nên giàu thông tin hơn nhưng cần huấn luyện hơn. [[nihss|NIHSS]] là khám đầy đủ tại viện. LAMS thắng ở tốc độ và dễ dạy; nó thua ở mọi hội chứng mà vận động tay không kể hết câu chuyện.",
  "together": "Chuỗi bắt đầu bằng LAMS và đường huyết tại hiện trường, kèm [[gcs|GCS]] nếu người bệnh không tỉnh hẳn, vì đường thở đi trước phân loại mạch. Điểm ≥ 4 hỗ trợ báo trước và chuyển theo quy trình tắc mạch lớn của vùng, nhưng khi tới viện [[nihss|NIHSS]] mới định lượng khiếm khuyết, [[mrs|mRS nền]] đặt cơn này trên nền chức năng cũ, và CT/CTA xác nhận chẩn đoán trước khi [[aspects|ASPECTS]] hay [[pc_aspects|pc-ASPECTS]] có ý nghĩa. LAMS và NIHSS dùng chung khám mặt và tay, nên chúng khớp nhau không xác nhận thêm điều gì độc lập. Bất đồng thường chỉ đúng điểm mù: LAMS thấp mà NIHSS cao hãy nghĩ tuần hoàn sau, mất ngôn ngữ hay mất chú ý chiếm ưu thế, hoặc chân yếu hơn tay nhiều; LAMS cao mà NIHSS thấp gợi cải thiện trên đường đi, liệt Todd sau co giật, xuất huyết, hoặc đau và chấn thương làm sức nắm trông tệ hơn. Việc cần làm là kiểm tra lại thời gian, đường huyết và hình ảnh, không phải tuyên bố thang nào thắng. Ngoài app vẫn thiếu lần cuối còn bình thường, CTA/tưới máu, chống chỉ định tiêu sợi huyết, huyết áp, thuốc chống đông, năng lực nơi nhận và nguyện vọng của người bệnh, gia đình.",
  "pitfalls": [
   "Dùng ngưỡng > 4 như một số tờ hướng dẫn in sai, bỏ sót đúng nhóm điểm 4.",
   "Chấm bên khỏe hoặc trung bình hai bên, thay vì bên yếu hơn.",
   "Để đau vai, gãy xương, viêm khớp hay không hiểu mệnh lệnh giả dạng yếu cơ.",
   "Yên tâm khi điểm thấp ở người chóng mặt, thất điều, nhìn đôi hoặc mất ngôn ngữ đơn độc.",
   "Coi điểm cao là chỉ định can thiệp, trong khi chưa có CT loại trừ xuất huyết."
  ],
  "example": "Xệ mặt 1, tay rơi nhanh 2, sức nắm yếu 1: app cho LAMS 4/5, đúng ngưỡng gợi ý tắc mạch lớn. Ví dụ này cũng cho thấy vì sao in sai thành > 4 là lỗi có hậu quả, vì người bệnh này sẽ bị xếp xuống nhóm dưới ngưỡng.",
  "refs": [
   "Llanes JN và cộng sự. The Los Angeles Motor Scale. Prehospital Emergency Care. 2004;8:46–50.",
   "Nazliel B và cộng sự. A brief prehospital stroke severity scale identifies persisting large arterial occlusions. Stroke. 2008;39:2264–2267."
  ]
 },
 "aspects": {
  "essence": "ASPECTS là bản đồ mười vùng của thay đổi thiếu máu sớm trong lãnh thổ động mạch não giữa, không phải thể tích lõi tính bằng mL. Mỗi vùng mất tối đa một điểm dù tổn thương chiếm một góc nhỏ hay cả vùng, và các vùng vốn không bằng nhau về thể tích lẫn chức năng.",
  "origin": "Barber và cộng sự ở Alberta công bố thang trên Lancet năm 2000, thay cho luật “một phần ba MCA” mơ hồ trước tiêu sợi huyết. Họ chấm tiến cứu CT của 203 người được alteplase trong 3 giờ, phân tích 156 người thiếu máu tuần hoàn trước. Đồng thuận gốc khá tốt khi người đọc biết bán cầu tổn thương, nhưng đó là nhóm phát triển thang; thực hành thường ngày, nhất là rất sớm, kém chắc chắn hơn.",
  "role": "Thang trả lời “tổn thương sớm đã lan tới đâu trên CT này” để mô tả lõi và đối chiếu tiêu chí can thiệp. Nó không cho biết mạch có tắc không, mô còn cứu được bao nhiêu, hay người bệnh có nên can thiệp không. Vị trí tắc, thời gian, khiếm khuyết, chức năng nền, tuổi, hiệu ứng khối và nguyện vọng vẫn là các mảnh riêng.",
  "reading": "Mười là chưa thấy thay đổi sớm, không phải không có nhồi máu. Chênh một điểm giữa hai người đọc rất thường gặp, đặc biệt ở đảo và hạch nền trong giờ đầu; chênh nhiều điểm hoặc bất đồng ở vùng vỏ rộng mới đáng dừng lại xem kỹ cửa sổ ảnh. CT càng sớm càng dễ cao giả yên tâm.",
  "compare": "[[pc_aspects|pc-ASPECTS]] làm việc tương tự ở tuần hoàn sau nhưng trọng số khác hẳn, thân não trừ hai mỗi cấu trúc. [[nihss|NIHSS]] đo khiếm khuyết, ASPECTS đo dấu vết trên ảnh; hai thứ tương quan nhưng không hoán đổi. ASPECTS trên DWI hay tưới máu cũng không tự động bằng điểm CT không thuốc.",
  "together": "ASPECTS chỉ xuất hiện giữa chuỗi, sau khi [[race|RACE]] hoặc [[lams|LAMS]] đã đưa người bệnh tới đúng nơi, đường huyết đã loại trừ giả đột quỵ và [[nihss|NIHSS]] đã nói khiếm khuyết nặng đến đâu. CT không thuốc cho ASPECTS, CTA cho vị trí tắc, [[mrs|mRS nền]] cho chức năng trước cơn, còn [[gcs|GCS]] theo dõi tri giác và đường thở. Mốc 2026 trong app là bộ điều kiện chứ không phải cửa sập một điểm: ICA/M1 trong 6 giờ với NIHSS ≥ 6, mRS 0–1, ASPECTS 3–10 là COR 1; lõi lớn 3–5 ở 6–24 giờ cần người chọn lọc dưới 80 tuổi, không hiệu ứng khối đáng kể; 0–2 trong 6 giờ chỉ là hợp lý ở người chọn lọc, COR 2a. Bất đồng lâm sàng, hình ảnh rất đáng nghe. NIHSS cao mà ASPECTS còn tốt có thể là lõi nhỏ, tắc gần và nhiều mô đang nguy, hoặc đơn giản CT quá sớm. NIHSS thấp mà ASPECTS thấp gợi tổn thương đã rõ ở vùng ít điểm khám, khiếm khuyết đã cải thiện, hay thời gian thật dài hơn lời kể. Câu hỏi tiếp là CTA/tưới máu và mốc thời gian đáng tin. Ngoài app còn thiếu lần cuối còn bình thường, chống chỉ định, huyết áp, thuốc chống đông, giải phẫu mạch và mong muốn của người bệnh, gia đình. Các mốc hay bị bỏ sót: ICA/M1 ở 6–24 giờ với ASPECTS ≥6, NIHSS ≥6 và mRS nền 0–1 là COR 1 mà không bắt buộc tưới máu; mRS nền 2 trong 6 giờ là COR 2a và 3–4 là COR 2b; M2 chi phối là COR 2a còn mạch xa là COR 3. Hướng dẫn Bộ Y tế là 5331/QĐ-BYT 2020, nên đừng ghi các mốc 2026 này là theo Bộ Y tế.",
  "pitfalls": [
   "Trừ điểm cho tổn thương cũ, leukoaraiosis hay nhiễu ảnh, nhất là khi không so với bán cầu bên kia.",
   "Chấm quá sớm rồi coi 10 điểm là bằng chứng không có nhồi máu.",
   "Giữ luật cũ “dưới 6 thì loại lấy huyết khối”, trong khi mốc lõi lớn đã thay đổi.",
   "Trộn điểm DWI, ảnh nguồn CTA và CT không thuốc như thể cùng một phép đo.",
   "Để một điểm bất đồng giữa hai người đọc quyết định thay cho toàn bộ bối cảnh."
  ],
  "example": "Bán cầu trái mất L, I, M1, M2, M4 và M5: app cho ASPECTS 4/10, thuộc lõi lớn 3–5. Theo mốc 2026 đã ghi trong app, điểm này không tự loại lấy huyết khối; nó buộc ê-kíp kiểm tra đủ tuổi, NIHSS, mRS nền, thời gian, vị trí tắc và hiệu ứng khối.",
  "refs": [
   "Barber PA và cộng sự. Validity and reliability of a quantitative computed tomography score. Lancet. 2000;355:1670–1674.",
   "Sarraj A và cộng sự. SELECT2. New England Journal of Medicine. 2023;388:1259–1271.",
   "Prabhakaran S và cộng sự. 2026 Guideline for the Early Management of Acute Ischemic Stroke. Stroke. 2026;57(8):e316–e436."
  ]
 },
 "pc_aspects": {
  "essence": "pc-ASPECTS đếm tổn thương thiếu máu sớm ở tuần hoàn sau theo trọng số chức năng, không theo thể tích. Trung não và cầu não mỗi cấu trúc trừ hai điểm dù chỉ một phần nhỏ bị chạm, vì vài milimét ở thân não có thể nặng hơn một vùng tiểu não rộng. Hành não không nằm trong thang, một khoảng trống cần nhớ.",
  "origin": "Puetz và cộng sự công bố thang năm 2008 trên ảnh nguồn CTA, không phải chủ yếu CT không thuốc. Đoàn hệ tắc thân nền chỉ có 46 người; pc-ASPECTS ≥ 8 trên ảnh nguồn đi kèm kết cục tốt hơn, nhưng khoảng tin cậy rộng và đó chưa bao giờ là ngưỡng điều trị. Hố sau trên CT lại nhiều nhiễu xương, nên phép đo này mong manh hơn vẻ gọn gàng của mười điểm.",
  "role": "Thang giúp mô tả mức tổn thương đã thấy khi cân nhắc tắc thân nền, một bệnh mà khám và CT đều dễ đánh giá thấp. Nó không xác nhận tắc mạch, không đo tuần hoàn bàng hệ và không tự quyết định lấy huyết khối. Khiếm khuyết, chức năng nền, thời gian, CTA, tình trạng tri giác và nguyện vọng phải đi cùng.",
  "reading": "Điểm cao không biến tắc thân nền thành bệnh nhẹ; CT sớm có thể gần như sạch trong khi người bệnh đang hôn mê. Ngược lại một vệt nhiễu ở cầu não làm mất ngay hai điểm, nên bất đồng hai điểm ở thang này có thể chỉ là một quyết định đọc ảnh. Hãy nói cấu trúc nào bị trừ, không chỉ báo tổng. Đúng điểm 6 là chỗ hai hội tách nhau: AHA/ASA 2026 nhận pc-ASPECTS ≥6 trong bộ tiêu chí COR 1 (kèm NIHSS ≥10, mRS nền 0–1, trong 24 giờ; NIHSS 6–9 là COR 2b), trong khi ESO thân nền 2024 đặt vùng rõ ràng ở 7–10 và coi 0–6 là chưa đủ bằng chứng. App hiện cả hai cách đọc.",
  "compare": "[[aspects|ASPECTS]] chia đều mười vùng MCA, còn pc-ASPECTS cố ý phạt nặng thân não và bỏ qua hành não. [[nihss|NIHSS]] cũng thiên về tuần hoàn trước, nên ở thân nền cả khám lẫn ảnh đều có điểm mù; [[gcs|GCS]] đôi khi kể đúng hơn mức đe dọa khi tri giác tụt.",
  "together": "Chuỗi thân nền thường bắt đầu không đẹp: [[race|RACE]] hay [[lams|LAMS]] có thể thấp dù bệnh chí mạng, đường huyết loại trừ một giả đột quỵ quan trọng, còn [[gcs|GCS]] và khám đồng tử, vận nhãn, phản xạ thân não quyết định nhịp hồi sức. [[nihss|NIHSS]] vẫn cần để định lượng, [[mrs|mRS nền]] cho chức năng trước cơn, rồi CTA xác nhận tắc và pc-ASPECTS mô tả tổn thương đã thấy. Mốc AHA/ASA 2026 trong app đòi đủ ba điều kiện cho lấy huyết khối thân nền trong 24 giờ: mRS nền 0–1, NIHSS ≥ 10 và pc-ASPECTS ≥ 6, COR 1. Thiếu một mảnh không có nghĩa app ra quyết định ngược lại; nó nghĩa là trường hợp nằm ngoài bộ tiêu chí ấy và cần ê-kíp cân nhắc riêng. Bất đồng hay gặp nhất là NIHSS hay GCS rất xấu mà pc-ASPECTS còn cao, thường vì CT quá sớm hoặc nhiễu hố sau che tổn thương, và câu hỏi tiếp là CTA, ảnh nguồn hay MRI thấy gì. Ngược lại điểm ảnh thấp ở người còn tỉnh buộc kiểm tra nhiễu, tổn thương cũ và cấu trúc bị trừ. Ngoài app còn thiếu lần cuối còn bình thường, chống chỉ định, huyết áp, thuốc chống đông, bàng hệ, tưới máu và nguyện vọng của người bệnh, gia đình.",
  "pitfalls": [
   "Trừ thân não theo bên; bất kỳ phần nào của trung não hay cầu não cũng trừ đủ hai.",
   "Coi nhiễu xương hố sau là giảm đậm độ cầu não, làm mất hai điểm oan.",
   "Dùng mốc ≥ 8 của nghiên cứu gốc nhỏ như ngưỡng điều trị, thay cho bộ tiêu chí 2026.",
   "Yên tâm với điểm cao khi người bệnh hôn mê hoặc mất phản xạ thân não.",
   "Quên hành não không có trong thang, nên hội chứng hành não nặng vẫn có thể điểm đẹp."
  ],
  "example": "Tổn thương sớm ở cầu não trừ 2 và bán cầu tiểu não trái trừ 1: app cho pc-ASPECTS 7/10. Điểm qua mốc 6 của guideline, nhưng một mình nó chẳng quyết định gì; vẫn cần NIHSS, mRS nền, CTA xác nhận tắc thân nền và thời gian trong 24 giờ.",
  "refs": [
   "Puetz V và cộng sự. Extent of hypoattenuation on CT angiography source images in basilar artery occlusion. Stroke. 2008;39:2485–2490.",
   "Prabhakaran S và cộng sự. 2026 Guideline for the Early Management of Acute Ischemic Stroke. Stroke. 2026;57(8):e316–e436."
  ]
 },
 "abcd2": {
  "essence": "ABCD² ước tính nguy cơ đột quỵ rất sớm sau một cơn thiếu máu thoáng qua đã được chẩn đoán đúng, từ năm yếu tố lâm sàng rẻ và nhanh. Nó không chẩn đoán TIA, không tìm nguyên nhân và không chứa hai thứ thường quyết định số phận người bệnh: hẹp cảnh và rung nhĩ. Điểm thấp không phải giấy cho về.",
  "origin": "Johnston, Rothwell và cộng sự hợp nhất thang California với thang ABCD của Oxford, công bố trên Lancet năm 2007. Họ xây thang từ 1.916 người và kiểm chứng ở bốn đoàn hệ độc lập gồm 2.893 người, tổng cộng 4.799 người có dữ liệu. Điều trị nay nhanh hơn nhiều, nên nguy cơ tuyệt đối thường thấp hơn bảng gốc.",
  "role": "Thang giúp nhận diện nhóm nguy cơ cao và là định nghĩa tuyển chọn trong một số thử nghiệm kháng kết tập tiểu cầu kép, chứ không gánh quyết định nhập viện. App cố ý không có luật nhập viện theo điểm, vì ESO 2021 khuyến cáo đánh giá chuyên khoa khẩn cho mọi TIA và không dùng ABCD² đơn độc để phân loại. Chẩn đoán sai thì điểm vô nghĩa. AHA/ASA 2026 khuyến cáo kháng kết tập tiểu cầu kép ngắn hạn ở cấp COR 1 khi ABCD² ≥4, bắt đầu trong 24 giờ và không tiêu sợi huyết; app không in liều. Đồng thời, TIA nguy cơ cao của ESO rộng hơn điểm số — hẹp động mạch lớn, hình ảnh dương tính, rung nhĩ, TIA lặp lại đều nâng nguy cơ bất kể ABCD².",
  "reading": "Trong quần thể 2007, điểm 0–3, 4–5 và 6–7 đi kèm nguy cơ đột quỵ 2 ngày lần lượt 1,0%, 4,1% và 8,1%. Hãy đọc chúng như mốc lịch sử của một đoàn hệ, không phải xác suất cá nhân hôm nay. Chênh một điểm vì huyết áp 139 hay 141 mmHg là nhiễu đo, không phải bước nhảy sinh học.",
  "compare": "Đánh giá TIA hiện đại hỏi thêm hình ảnh não và mạch, nhịp tim, cơn lặp lại và triệu chứng tuần hoàn sau, những thứ ABCD² không có. [[nihss|NIHSS]] thuộc về người còn khiếm khuyết, tức đột quỵ cho đến khi chứng minh ngược lại. [[cha2ds2va|CHA2DS2-VA]] chỉ vào cuộc khi đã tìm thấy rung nhĩ, và trả lời câu hỏi khác hẳn.",
  "together": "ABCD² đứng giữa chuỗi tìm nguyên nhân, không đứng ở cửa ra viện. Trước nó là câu hỏi cơn này có phải TIA không: đường huyết, co giật, migraine và rối loạn tiền đình đều giả dạng được, còn [[nihss|NIHSS]] khác 0 nghĩa là khiếm khuyết chưa hết và phải đi đường đột quỵ. Sau nó, hình ảnh não và mạch cảnh, điện tim và theo dõi nhịp tìm hẹp cảnh hay rung nhĩ; nếu có rung nhĩ, [[cha2ds2va|CHA2DS2-VA]] và [[hasbled|HAS-BLED]] mới giúp cân nhắc chống đông,. Điểm ≥ 4 là định nghĩa nguy cơ cao trong CHANCE/POINT và khuyến cáo ESO 2021 về kháng kết tập tiểu cầu kép ngắn hạn khi không thuyên tắc từ tim, trong khi THALES dùng ngưỡng khác, nên không có một luật DAPT duy nhất để app in ra. Bất đồng quan trọng nhất là ABCD² thấp mà CTA thấy hẹp cảnh nặng, hoặc cơn ngắn lặp lại nhiều lần: thang thua vì nó không chứa các biến ấy, và hình ảnh cùng bệnh sử phải dẫn đường. Ngược lại điểm cao ở một cơn hóa ra là migraine không làm cơn thành TIA. Ngoài app còn thiếu MRI, siêu âm hay CTA mạch cảnh, theo dõi nhịp dài, huyết áp thật theo thời gian, thuốc đang dùng và khả năng tái khám nhanh của người bệnh.",
  "pitfalls": [
   "Chấm cho người còn yếu cơ; đó là đột quỵ cần quy trình cấp, không phải TIA nguy cơ cao.",
   "Cho về vì điểm ≤ 3, trong khi chưa loại trừ hẹp cảnh và rung nhĩ.",
   "Lấy huyết áp thấp nhất trong ngày thay vì lúc đánh giá đầu, hoặc đoán thời gian cơn cho tròn ngưỡng.",
   "Coi mọi chóng mặt, ngất hay tê hai bên là TIA rồi tin vào điểm tính ra.",
   "Gộp CHANCE, POINT và THALES thành một ngưỡng kháng tiểu cầu kép duy nhất."
  ],
  "example": "Người 68 tuổi, huyết áp 160/95 mmHg, yếu một bên 30 phút, không đái tháo đường: app cho ABCD² 5/7, với nguy cơ đoàn hệ 2007 là 4,1% trong 2 ngày và 9,8% trong 90 ngày. Tiếp theo là mạch cảnh và nhịp tim.",
  "refs": [
   "Johnston SC và cộng sự. Validation and refinement of scores to predict very early stroke risk after TIA. Lancet. 2007;369:283–292.",
   "Fonseca AC và cộng sự. European Stroke Organisation guideline on transient ischaemic attack. European Stroke Journal. 2021;6."
  ]
 },
 "mrs": {
  "essence": "mRS đo tàn tật và sự phụ thuộc trong đời sống, không đo độ nặng của cơn đột quỵ hay kích thước tổn thương. Nó hỏi người bệnh làm được gì và cần ai giúp, với trọng tâm thô vào đi lại và tự chăm sóc. Nhận thức, ngôn ngữ, mệt mỏi, trầm cảm thường bị nén mất.",
  "origin": "John Rankin mô tả năm độ năm 1957 ở người trên 60 tuổi sau tai biến mạch não. Bản sửa đổi thêm độ 0 và chỉnh cách diễn đạt; van Swieten và cộng sự kiểm tra đồng thuận năm 1988. Độ 6 cho tử vong được thêm về sau để phân tích thử nghiệm, nên app để nó ở trường kết cục và không bao giờ ở mRS nền.",
  "role": "Thang có hai công việc khác nhau mà app cố ý tách ra: mRS nền mô tả chức năng trước cơn khi xét can thiệp, mRS hiện tại hay 90 ngày mô tả kết cục. Hỏi lẫn hai thời điểm là lỗi nguy hiểm nhất, vì người đang liệt nặng sẽ trông như vốn đã tàn phế. Nó không tự cho hay từ chối điều trị. mRS nền không còn là cửa sập trong AHA/ASA 2026: nền 2 trong 6 giờ với ASPECTS ≥6 là COR 2a, nền 3–4 là COR 2b.",
  "reading": "Ranh giới hữu ích nhất là cần trợ giúp thì ít nhất 3, không đi được nếu thiếu trợ giúp thì ít nhất 4. Chênh một độ giữa hai người chấm là chuyện thường khi chỉ dựa ấn tượng, nhất là quanh 2 và 3; phỏng vấn có cấu trúc tốt hơn. Quy ước 0–1, 0–2, 0–3 là ngôn ngữ thử nghiệm, không phải giá trị một cuộc sống.",
  "compare": "[[nihss|NIHSS]] là ảnh chụp khiếm khuyết lúc khám, mRS là hệ quả chức năng theo thời gian; không suy cái này từ cái kia. [[gcs|GCS]] chỉ theo ý thức. Một người NIHSS thấp vì mất ngôn ngữ đơn độc vẫn có thể mất nghề và độc lập, điều chỉ mRS, dù thô, mới chạm tới.",
  "together": "mRS nền là mảnh thường bị hỏi muộn nhất trong chuỗi tái tưới máu, dù nó nằm trong gần mọi bộ tiêu chí. [[race|RACE]] hay [[lams|LAMS]] đưa người bệnh tới viện, đường huyết loại trừ giả đột quỵ, [[nihss|NIHSS]] định lượng cơn này, CT/CTA cho [[aspects|ASPECTS]] hoặc [[pc_aspects|pc-ASPECTS]], và mRS nền trả lời câu hỏi còn lại: trước sáng nay, người này sống ra sao? Các mốc 2026 trong app thường kèm mRS nền 0–1, kể cả thân nền và lõi lớn, nhưng đó là tiêu chí của bằng chứng đã nghiên cứu, không phải phán quyết rằng người mRS 2 hay 3 không đáng cân nhắc. Khi mRS nền xấu ở người còn cửa sổ, bất đồng thật ra nằm giữa tiêu chí thử nghiệm và mục tiêu của chính người bệnh: giữ được khả năng chuyển giường, nuốt hay giao tiếp có thể là điều họ coi trọng, và câu hỏi tiếp theo thuộc về họ, gia đình và ê-kíp, không thuộc về thang. Ngược lại mRS nền 0 mà NIHSS thấp vẫn có thể là khiếm khuyết gây tàn phế nếu mất ngôn ngữ. Sau điều trị, mRS 90 ngày mới khép chuỗi, và nên đọc cạnh NIHSS diễn biến chứ không thay nó. Ngoài app còn thiếu nghề nghiệp, tay thuận, hỗ trợ tại nhà, nhận thức nền, nguyện vọng và điều người bệnh coi là kết cục chấp nhận được.",
  "pitfalls": [
   "Chấm nền bằng tình trạng hiện tại, làm người vốn độc lập trông như không đủ tiêu chí.",
   "Hỏi người nhà “bác có khỏe không” thay vì hỏi việc cụ thể: tự tắm, đi chợ, quản lý tiền, đi lại.",
   "Cho độ 2 vì đi lại được, dù cần người giúp sinh hoạt; cần trợ giúp là ít nhất 3.",
   "Bỏ qua mất ngôn ngữ, suy giảm nhận thức và trầm cảm vì chân tay trông ổn.",
   "Coi ranh giới 0–2 của thử nghiệm là ranh giới giữa kết cục đáng sống và không."
  ],
  "example": "Trước cơn người bệnh còn triệu chứng cũ nhưng làm mọi việc thường ngày, nền 1; ở 90 ngày cần ít trợ giúp nhưng đi lại không cần đỡ, hiện tại 3. App ghi “mRS nền 1 → hiện tại 3”.",
  "refs": [
   "Rankin J. Cerebral vascular accidents in patients over the age of 60. Scottish Medical Journal. 1957;2:200–215.",
   "van Swieten JC và cộng sự. Interobserver agreement for the assessment of handicap in stroke patients. Stroke. 1988;19:604–607.",
   "Wilson JTL và cộng sự. Structured interview for the modified Rankin Scale. Stroke. 2002;33:2243–2246."
  ]
 },
 "ich": {
  "essence": "ICH Score gói năm yếu tố ban đầu của xuất huyết trong não tự phát thành mức độ nặng của một đoàn hệ. Nó không phải xác suất tử vong của người đang nằm trước mặt bạn, càng không phải chỉ định ngừng chăm sóc. Phần trăm là lịch sử một trung tâm, nơi rút lui điều trị góp phần tạo kết cục.",
  "origin": "Hemphill và cộng sự xây thang năm 2001 từ 152 người tại UCSF giai đoạn 1997–1998, trước nhiều thực hành hiện nay về kiểm soát huyết áp sớm, đảo ngược chống đông và chăm sóc thần kinh tích cực. Tử vong 30 ngày đi từ 0% ở điểm 0 tới 100% ở điểm 5, nhưng điểm 5 chỉ có sáu người và không ai đạt 6. App vì vậy không bịa phần trăm cho điểm 6.",
  "role": "Thang hữu ích để chuẩn hóa trao đổi giữa cấp cứu, hồi sức và ngoại thần kinh, và để nhận diện người cần theo dõi sát. Nó không quyết định mổ, dẫn lưu não thất hay giới hạn điều trị. Chúng cần diễn biến, bệnh nền, chống đông và nguyện vọng người bệnh, gia đình. AHA/ASA xuất huyết não 2026 (17/12/2026) và ESO/EANS 2025 cùng hướng: không dùng một điểm số đơn độc để giới hạn điều trị, và chăm sóc tích cực ít nhất 48 giờ là hợp lý trước khi bàn giới hạn trừ khi nguyện vọng đã rõ. App không gắn cấp khuyến cáo cho các câu này vì chưa xác minh được trong văn bản gốc.",
  "reading": "Điểm 3 đi kèm 72% tử vong 30 ngày trong đoàn hệ gốc, nhưng cùng một điểm 3 có thể là người tỉnh với máu lớn, hoặc người hôn mê với máu vừa. Đây là tiên lượng tự ứng nghiệm: điểm xấu dẫn tới rút điều trị, tử vong lại khẳng định điểm. Hãy đọc từng thành phần và quỹ đạo, không chỉ tổng.",
  "compare": "[[gcs|GCS]] là thành phần nặng ký nhất bên trong thang, không phải bằng chứng bên ngoài nó. [[hunt_hess|Hunt & Hess]] và [[wfns|WFNS]] thuộc về xuất huyết dưới nhện do phình mạch, bệnh khác hẳn. [[mrs|mRS]] mới nói về chức năng nền và kết cục sống sót ra sao, câu hỏi ICH Score hoàn toàn không trả lời.",
  "together": "Chuỗi xuất huyết bắt đầu bằng [[gcs|GCS]] và đường thở, đường huyết, huyết áp, rồi CT xác nhận máu và cho thể tích ABC/2 để ICH Score thành hình. [[nihss|NIHSS]] có thể mô tả khiếm khuyết khu trú nhưng không nằm trong thang và không thay GCS ở người hôn mê; [[mrs|mRS nền]] cùng bệnh nền cho biết điểm xuất phát, còn [[news2|NEWS2]] hay [[sofa|SOFA]] theo dõi phần toàn thân mà ICH Score bỏ qua. Vì GCS nằm sẵn bên trong, ICH Score xấu không xác nhận độc lập một GCS thấp; nó chỉ cộng thêm thể tích, máu não thất, vị trí và tuổi. Bất đồng đáng chú ý nhất là GCS còn tốt mà điểm xấu, thường do khối máu lớn hoặc máu não thất: câu hỏi tiếp theo là nguy cơ lan máu, não úng thủy và tụt tri giác trong những giờ tới, nên đây là lý do theo dõi sát hơn chứ không phải lý do bi quan sẵn. Ngược lại GCS thấp với máu nhỏ buộc tìm co giật, an thần, hạ đường huyết hay nguyên nhân chuyển hóa. Ngoài app còn thiếu thuốc chống đông và thời gian liều cuối, huyết áp theo thời gian, CT mạch tìm nguồn chảy, đồng tử, diễn biến sau hồi sức, và nguyện vọng của người bệnh, gia đình.",
  "pitfalls": [
   "Dùng điểm để gợi ý ngừng chăm sóc, đúng vòng lặp tự ứng nghiệm mà thang bị cảnh báo.",
   "ABC/2 cho khối máu không đều, nhiều thùy hoặc tách rời; công thức giả định hình elip và thường ước lượng quá cao.",
   "Đếm mọi lát như nhau cho C, thay vì quy tắc Kothari.",
   "Nhập GCS giả của người nội khí quản hoặc đang an thần, thay vì GCS thật kèm thời điểm.",
   "Áp thang cho xuất huyết chấn thương, u, dị dạng mạch hay chuyển dạng xuất huyết của nhồi máu."
  ],
  "example": "Người 72 tuổi, GCS 10, khối máu 5 × 4 × 3 cm nên ABC/2 đúng 30 mL, có máu não thất, trên lều: app cho ICH Score 3/6. Đoàn hệ 2001 ghi 72% tử vong 30 ngày ở điểm này, nhưng thể tích nằm đúng ngưỡng và ABC/2 có sai số, nên con số không được biến thành lời tiên tri cá nhân.",
  "refs": [
   "Hemphill JC 3rd và cộng sự. The ICH score: a simple, reliable grading scale for intracerebral hemorrhage. Stroke. 2001;32:891–897.",
   "Kothari RU và cộng sự. The ABCs of measuring intracerebral hemorrhage volumes. Stroke. 1996;27:1304–1305.",
   "Greenberg SM và cộng sự. Guideline for Spontaneous Intracerebral Hemorrhage. Stroke. 2022;53:e282–e361."
  ]
 },
 "hunt_hess": {
  "essence": "Hunt & Hess xếp tình trạng lâm sàng của xuất huyết dưới nhện do vỡ phình mạch vào năm độ, từ đau đầu nhẹ tới hôn mê sâu. Nó là ấn tượng lâm sàng có cấu trúc, không phải lượng máu trên CT, nguy cơ co thắt mạch hay xác suất sống của một người.",
  "origin": "Hunt và Hess công bố năm 1968, khi câu hỏi chính là nguy cơ phẫu thuật theo thời điểm can thiệp phình mạch, dựa trên loạt bệnh phẫu thuật của thời kỳ chưa có can thiệp nội mạch hiện đại. App không in phần trăm tử vong vì số lưu hành chênh nhau dữ dội theo thời đại và cách chọn bệnh.",
  "role": "Độ lâm sàng lúc nhập viện là yếu tố dự báo sớm mạnh và là ngôn ngữ chung với ngoại thần kinh, can thiệp mạch và hồi sức. Nó không quyết định một mình việc xử lý phình mạch, thời điểm hay mức chăm sóc. Hình ảnh, não úng thủy, bệnh nền và nguyện vọng là mảnh riêng. Bối cảnh điều trị hiện hành là AHA xuất huyết dưới nhện 2023 cùng ESO 2026.",
  "reading": "Độ I–II thường thuận lợi hơn, III trung gian, IV–V nặng, nhưng ranh giới II/III và III/IV mơ hồ nên chênh một độ giữa hai người chấm không lạ. Quan trọng hơn là độ sau hồi sức: người độ IV vì não úng thủy có thể khác hẳn sau dẫn lưu. Cảnh báo tự ứng nghiệm áp dụng rõ ở đây, khi độ V dẫn tới không điều trị rồi tử vong lại “chứng minh” độ V vô vọng.",
  "compare": "[[wfns|WFNS]] thay mô tả chủ quan bằng [[gcs|GCS]] cộng khiếm khuyết khu trú, nên tái lập tốt hơn nhưng mất đau đầu và cứng gáy. Hunt & Hess giữ bức tranh lâm sàng quen thuộc với ngoại khoa. Hai thang tương quan chặt; chấm cả hai không tạo thêm bằng chứng độc lập, chỉ dịch cùng một khám sang hai ngôn ngữ.",
  "together": "Chuỗi xuất huyết dưới nhện bắt đầu bằng [[gcs|GCS]], đường thở và đường huyết, rồi CT xác nhận máu, CTA tìm phình mạch, và Hunt & Hess cùng [[wfns|WFNS]] mô tả độ lâm sàng để cả ê-kíp nói cùng một thứ. [[mrs|mRS nền]] cho chức năng trước biến cố, [[news2|NEWS2]] theo dõi toàn thân, còn [[ich|ICH Score]] không thuộc chuỗi này vì đó là xuất huyết trong não tự phát, dù phình mạch vỡ đôi khi kèm máu nhu mô. Thời điểm chấm quan trọng ngang con số: độ lúc vừa co giật, đang an thần hoặc chưa dẫn lưu não úng thủy là ảnh chụp của một trạng thái sửa được, nên phải chấm lại sau hồi sức trước khi ai dùng nó để bàn tiên lượng. Bất đồng giữa độ lâm sàng và hình ảnh cũng thường gặp. Độ tốt mà CT nhiều máu cảnh báo co thắt mạch và thiếu máu muộn phía trước; độ xấu mà máu ít buộc tìm não úng thủy, co giật, hạ natri, an thần hay tái chảy máu. Ngoài app còn thiếu lượng máu và máu não thất trên CT, kích thước và vị trí phình mạch, huyết áp, thuốc chống đông, thời gian khởi phát, và nguyện vọng của người bệnh, gia đình về mức can thiệp.",
  "pitfalls": [
   "Giữ nguyên độ lúc nhập viện dù đang an thần, sau co giật hay chưa xử lý não úng thủy.",
   "Đẩy người liệt dây sọ đơn độc lên độ III; theo thang, họ vẫn có thể là độ II.",
   "Tự cộng độ vì bệnh toàn thân như bản gốc, trong khi thực hành không thống nhất và app cố ý không làm.",
   "Trích phần trăm tử vong của thời kỳ khác để nói chuyện với gia đình hôm nay.",
   "Dùng thang cho xuất huyết dưới nhện chấn thương hoặc để chẩn đoán khi chưa có hình ảnh."
  ],
  "example": "Người đau đầu dữ dội, ngủ gà, lú lẫn và yếu nhẹ một bên: app ghi Hunt & Hess độ III, mức trung gian. Nếu CT thấy não úng thủy và tri giác sáng lên sau dẫn lưu, độ chấm lại mới là con số nên mang vào cuộc bàn về phình mạch.",
  "refs": [
   "Hunt WE, Hess RM. Surgical risk as related to time of intervention in the repair of intracranial aneurysms. Journal of Neurosurgery. 1968;28:14–20.",
   "Drake CG. Report of World Federation of Neurological Surgeons Committee on a Universal Subarachnoid Hemorrhage Grading Scale. Journal of Neurosurgery. 1988;68:985–986."
  ]
 },
 "wfns": {
  "essence": "WFNS phân độ xuất huyết dưới nhện chỉ bằng GCS và khiếm khuyết khu trú lớn. Sự gọn gàng ấy là mục đích: một thang ai cũng chấm lại được, thay cho mô tả chủ quan. Cái giá là thang không biết gì về lượng máu, não úng thủy, tuổi hay phình mạch, và độ IV của nó chứa những người rất khác nhau.",
  "origin": "Ủy ban của World Federation of Neurological Surgeons, do Drake chủ trì, đề xuất thang năm 1988 để các trung tâm có một phân độ chung, dựa trên GCS đã quen thuộc. Bảng gốc ngắn đến mức để sót một ô thật: GCS 15 kèm khiếm khuyết vận động không có chỗ. App nói thẳng điều đó thay vì im lặng xếp vào độ I.",
  "role": "WFNS chuẩn hóa độ lâm sàng lúc nhập viện và trong nghiên cứu, hỗ trợ trao đổi về mức nặng và theo dõi. Nó không quyết định xử lý phình mạch, dẫn lưu hay giới hạn chăm sóc. Độ cao sau khi đã sửa não úng thủy, co giật và an thần có ý nghĩa khác hẳn độ cao lúc vừa tới cửa.",
  "reading": "Khiếm khuyết chỉ đổi độ ở dải GCS 13–14, từ II thành III; độ IV bao phủ GCS 7–12 nên gần như một cái túi lớn. Vì thang phụ thuộc hoàn toàn vào chất lượng GCS, chênh một độ thường chỉ là chênh một điểm lời nói. App không in phần trăm tử vong cố định, và độ V cũng không được dùng như vòng lặp tự ứng nghiệm để từ chối mọi cân nhắc. WFNS sửa đổi chỉ được bàn ở đây: nó sắp xếp lại dải GCS để các độ tách tiên lượng tốt hơn, nhưng app không chấm song song vì hai độ cùng tên WFNS trong một hồ sơ là công thức gây nhầm. Nếu cơ sở của bạn dùng bản sửa đổi, hãy ghi rõ tên bản bên cạnh độ. Bối cảnh điều trị theo AHA SAH 2023 và ESO 2026.",
  "compare": "So với [[hunt_hess|Hunt & Hess]], WFNS tái lập tốt hơn nhưng bỏ đau đầu, cứng gáy và sắc thái lâm sàng. Nó chứa sẵn [[gcs|GCS]], nên không phải kiểm chứng độc lập của GCS. [[ich|ICH Score]] là bệnh khác, dù cả hai đều nói về máu trong sọ.",
  "together": "WFNS nằm sau [[gcs|GCS]] trong chuỗi, vì GCS chính là nguyên liệu của nó, và thường được chấm khi CT đã xác nhận xuất huyết dưới nhện còn CTA đang tìm phình mạch. [[hunt_hess|Hunt & Hess]] cho ngôn ngữ lâm sàng quen với ngoại khoa, [[mrs|mRS nền]] cho chức năng trước biến cố, [[news2|NEWS2]] hay [[sofa|SOFA]] theo dõi phần toàn thân trong hồi sức, còn đường huyết và điện giải loại trừ những nguyên nhân làm GCS xấu giả. Biến dùng chung cần nói rõ với ê-kíp: WFNS độ IV không xác nhận thêm một GCS 9, nó chỉ đóng gói lại con số ấy. Bất đồng hữu ích nhất là WFNS tốt mà hình ảnh xấu, khi máu nhiều hoặc có máu não thất báo trước co thắt mạch và thiếu máu muộn; hoặc WFNS xấu mà CT nhẹ, khi câu hỏi tiếp theo là não úng thủy, tái chảy máu, co giật, an thần hay hạ natri. Người GCS 15 kèm yếu cơ rơi ngoài bảng gốc cũng là lời nhắc tốt rằng thang không bao phủ hết thực tế, và hồ sơ nên ghi riêng hai dữ kiện. Ngoài app còn thiếu thời gian khởi phát, lượng máu trên CT, kích thước và vị trí phình mạch, huyết áp, thuốc chống đông, diễn biến sau dẫn lưu, cùng nguyện vọng của người bệnh và gia đình.",
  "pitfalls": [
   "Báo độ I cho người GCS 15 kèm khiếm khuyết; bảng gốc không có ô này và app cảnh báo riêng.",
   "Nhập GCS giả khi nội khí quản hoặc an thần, làm độ xấu hơn trạng thái thật.",
   "Tính liệt dây sọ là khiếm khuyết khu trú lớn mà không theo quy ước của cơ sở.",
   "Coi mọi người độ IV như nhau, trong khi GCS 7 và 12 là hai tình huống khác hẳn.",
   "Giữ độ lúc nhập viện sau khi dẫn lưu não úng thủy đã làm tri giác thay đổi."
  ],
  "example": "GCS 14 kèm yếu nửa người: app cho WFNS độ III, vì khiếm khuyết đổi độ đúng ở dải 13–14. Nếu người ấy tỉnh hẳn GCS 15 mà vẫn yếu, app trả “ngoài bảng gốc” thay vì độ I, và hồ sơ nên ghi riêng GCS cùng khiếm khuyết.",
  "refs": [
   "Drake CG. Report of World Federation of Neurological Surgeons Committee on a Universal Subarachnoid Hemorrhage Grading Scale. Journal of Neurosurgery. 1988;68:985–986.",
   "Teasdale GM và cộng sự. A universal subarachnoid hemorrhage scale. Journal of Neurology, Neurosurgery and Psychiatry. 1988;51:1457.",
   "Hunt WE, Hess RM. Surgical risk as related to time of intervention in the repair of intracranial aneurysms. Journal of Neurosurgery. 1968;28:14–20."
  ]
 }
};

const CHAINS = [
 {
  "id": "rung-nhi",
  "title": "Rung nhĩ: chống đông trước, rồi mới đến nhịp và tần số",
  "question": "Người bệnh rung nhĩ này có cần chống đông lâu dài không, nếu có thì làm sao để dùng an toàn, và song song đó nên kiểm soát tần số hay theo đuổi nhịp xoang?",
  "intro": "Ba câu hỏi trong rung nhĩ gần như độc lập với nhau, và mỗi thang trong app chỉ chạm được một câu. Nguy cơ thuyên tắc quyết định có chống đông hay không; nguy cơ chảy máu hầu như không đảo ngược được quyết định đó mà chỉ ra việc phải sửa trước và trong khi dùng thuốc; còn triệu chứng thì dẫn đường cho lựa chọn nhịp hay tần số mà chẳng nói gì về đột quỵ. Trộn ba câu hỏi làm một là cách sai lầm thường gặp nhất, điển hình là lấy điểm chảy máu cao làm lý do không chống đông, hoặc thấy người bệnh đã về xoang thì ngừng thuốc. Thứ tự dưới đây tách chúng ra, rồi đặt chức năng thận và QTc vào đúng chỗ chúng thực sự đổi được thuốc và liều.",
  "steps": [
   {
    "calc": null,
    "label": "Xác nhận rung nhĩ và huyết động",
    "asks": "Đây có đúng là rung nhĩ không, và có đang gây mất ổn định huyết động không?",
    "note": "Điện tâm đồ 12 chuyển đạo đi trước mọi thang, vì không thang nào chẩn đoán được rung nhĩ và rung nhĩ kèm đường dẫn truyền phụ hay QRS rộng đổi hẳn cách xử trí. Tụt huyết áp, thiếu máu cơ tim hay phù phổi do đáp ứng thất nhanh là tình huống chuyển nhịp điện khẩn, lúc đó chưa thang nào đáng tính."
   },
   {
    "calc": "cha2ds2va",
    "label": "CHA₂DS₂-VA — nguy cơ thuyên tắc",
    "asks": "Nguy cơ đột quỵ và thuyên tắc có đủ cao để chống đông lâu dài không?",
    "note": "Đây là thang duy nhất được phép trả lời câu hỏi có hay không. ESC 2024 khuyến cáo chống đông từ 2 điểm và nên cân nhắc ở 1 điểm, vùng quyết định chung chứ không phải vùng mặc định bỏ qua. Thang không áp cho van cơ học, hẹp van hai lá vừa–nặng, bệnh cơ tim phì đại hay amyloidosis."
   },
   {
    "calc": "hasbled",
    "label": "HAS-BLED — việc phải sửa",
    "asks": "Yếu tố chảy máu nào sửa được, và ai cần theo dõi sát hơn?",
    "note": "Đặt ngay sau [[cha2ds2va|CHA₂DS₂-VA]] nhưng không để nó phủ quyết thang đó: ESC 2024 nói rõ không dùng thang chảy máu để quyết định bắt đầu hay ngừng chống đông. Từ 3 điểm nên đọc là danh sách việc phải làm — huyết áp chưa kiểm soát, rượu, thuốc kháng viêm thừa, INR dao động — kèm lịch tái khám dày hơn."
   },
   {
    "calc": "crcl",
    "label": "CrCl Cockcroft–Gault — chọn thuốc và liều",
    "asks": "Thận cho phép thuốc nào, liều nào, và bao lâu phải kiểm tra lại?",
    "note": "Nhãn thuốc chống đông đường uống trực tiếp dùng Cockcroft–Gault, nên đây là con số phải có dù [[egfr|eGFR CKD-EPI]] mới phân giai đoạn thận. Công thức hỏng khi creatinine chưa ổn định và phóng đại ở béo phì hay phù. Giảm liều apixaban không dựa trên CrCl đơn độc, nên đừng suy liều thẳng từ một con số."
   },
   {
    "calc": "ehra",
    "label": "mEHRA — gánh nặng triệu chứng",
    "asks": "Triệu chứng có đáng để theo đuổi nhịp xoang không, và điều trị có đỡ thật không?",
    "note": "Kiểm soát tần số là điều trị khởi đầu cho phần lớn, đích ban đầu dưới 110 lần/phút lúc nghỉ theo ESC 2024, siết chặt hơn khi còn triệu chứng. mEHRA cho mốc nền: còn 2b trở lên dù tần số đã đạt thì câu hỏi chuyển sang nhịp. Nhưng khó thở rất dễ do bệnh đồng mắc, nên điểm cao không chứng minh rung nhĩ là thủ phạm."
   },
   {
    "calc": "qtc",
    "label": "QTc — an toàn thuốc chống loạn nhịp",
    "asks": "Thuốc chống loạn nhịp dự định dùng có an toàn trên nền QT này không?",
    "note": "Chỉ đến lượt khi đã tính chuyện kiểm soát nhịp bằng thuốc, và phải kèm điện giải, thuốc đang dùng và bệnh tim cấu trúc chứ không đứng một mình. Trong rung nhĩ, RR thay đổi từng nhịp nên cả Bazett lẫn Fridericia đều kém tin cậy; đo trên nhiều nhịp và nói rõ công thức, vì ngưỡng 450/460 ms vốn gắn với Bazett."
   },
   {
    "calc": null,
    "label": "Siêu âm tim, nguyên nhân và bệnh đồng mắc",
    "asks": "Tim có tổn thương cấu trúc gì, và cái gì đang nuôi rung nhĩ?",
    "note": "Phân suất tống máu quyết định thuốc kiểm soát tần số nào dùng được, còn kích thước nhĩ trái và thời gian rung nhĩ ước lượng khả năng giữ xoang. Huyết áp, cân nặng, ngưng thở khi ngủ, rượu và tuyến giáp là phần ESC 2024 đặt lên đầu khung AF-CARE, và không thang nào trong app đo được chúng."
   }
  ],
  "shared": "[[cha2ds2va|CHA₂DS₂-VA]] và [[hasbled|HAS-BLED]] ăn chung tuổi cao, tăng huyết áp và tiền sử đột quỵ, nên chúng gần như luôn tăng cùng nhau — người 82 tuổi đã đột quỵ và tăng huyết áp thì cao ở cả hai thang vì cùng một lý do, chứ không phải hai bằng chứng độc lập đang đối đầu nhau. Đọc cặp điểm cao–cao như một thế hòa cần phân xử là hiểu sai cấu trúc của chúng; chính nhóm này hưởng lợi tuyệt đối lớn nhất từ chống đông. Tuổi và creatinine lại đi tiếp vào [[crcl|CrCl]], nên một creatinine tăng vừa cộng điểm chảy máu vừa hạ độ thanh thải. [[ehra|mEHRA]] là thang duy nhất trong chuỗi không dùng chung biến nào, và đó là lý do nó nói được điều các thang kia không nói.",
  "conflicts": [
   {
    "case": "CHA₂DS₂-VA 5 nhưng HAS-BLED 4, ê-kíp ngần ngại không dám chống đông.",
    "think": "Đây là bất đồng giả, sinh ra từ biến dùng chung chứ không phải từ hai nguy cơ triệt tiêu nhau. Câu hỏi tiếp theo không phải thang nào thắng mà là điểm chảy máu đến từ đâu: huyết áp 180, rượu và thuốc kháng viêm thì sửa được trong vài tuần, còn tuổi và đột quỵ cũ thì không. Chảy máu trước đó cần biết vị trí và đã xử lý nguyên nhân chưa, vì thang gom một ổ loét đã kẹp với một xuất huyết não thành cùng 1 điểm."
   },
   {
    "case": "CHA₂DS₂-VA 0–1 nhưng siêu âm thấy bệnh cơ tim phì đại hoặc hẹp van hai lá vừa.",
    "think": "Thang thấp vì nó chưa từng được xây cho người này, không phải vì nguy cơ thấp. Các bệnh van và cơ tim nói trên có chỉ định riêng trong khuyến cáo, và một số thuốc chống đông trực tiếp không dùng được. Câu hỏi cần trả lời tiếp là chẩn đoán cấu trúc chính xác đến đâu, vì toàn bộ quyết định treo trên siêu âm chứ không treo trên điểm."
   },
   {
    "case": "Tần số thất đã 85 lúc nghỉ mà mEHRA vẫn 3, người bệnh khó thở khi đi bộ.",
    "think": "Ba khả năng cần tách: tần số lúc gắng sức vẫn vọt cao dù lúc nghỉ đẹp, triệu chứng do bệnh khác như suy tim hay thiếu máu, hoặc chính sự mất đồng bộ nhĩ thất gây khó chịu bất kể tần số. Holter hoặc đo tần số khi gắng sức và siêu âm tim phân biệt được hai khả năng đầu. Chỉ khi đã loại trừ chúng thì kiểm soát nhịp mới là phép thử hợp lý cho khả năng thứ ba."
   },
   {
    "case": "Đã chuyển nhịp thành công, xoang ổn định nhiều tháng, người bệnh xin ngừng chống đông.",
    "think": "Bất đồng ở đây là giữa cảm nhận khỏi bệnh và nguy cơ vốn được ước lượng từ tuổi, huyết áp và tiền sử đột quỵ chứ không từ nhịp hiện tại. Rung nhĩ tái phát thường không triệu chứng, nên xoang trên vài điện tâm đồ không chứng minh được gánh nặng rung nhĩ thấp. Câu hỏi tiếp theo là mức theo dõi nhịp thực sự có được, và hiện chưa có bằng chứng đủ để ngừng thuốc dựa trên theo dõi đó."
   }
  ],
  "missing": [
   "Thời điểm khởi phát và kiểu rung nhĩ (cơn, dai dẳng, vĩnh viễn), thứ quyết định chuẩn bị trước chuyển nhịp và khả năng giữ xoang.",
   "Siêu âm tim qua thành ngực, và khi cần chuyển nhịp sớm thì siêu âm qua thực quản để loại trừ huyết khối tiểu nhĩ.",
   "Công thức máu, chức năng gan, điện giải, TSH và danh sách thuốc đầy đủ để bắt tương tác với thuốc chống đông.",
   "Kế hoạch quanh thủ thuật và phẫu thuật, gồm lúc ngừng và dùng lại chống đông theo nguy cơ chảy máu của thủ thuật.",
   "Sở thích và điều kiện của người bệnh: chi phí thuốc, khả năng tuân thủ, và mong muốn về triệt đốt so với thuốc.",
   "Lịch đánh giá lại định kỳ, vì tuổi và bệnh đồng mắc làm cả hai thang trượt lên theo thời gian."
  ],
  "refs": [
   "Van Gelder IC và cộng sự. 2024 ESC Guidelines for the diagnosis and management of atrial fibrillation. Eur Heart J. 2024.",
   "Pisters R và cộng sự. A novel user-friendly score (HAS-BLED) to assess 1-year risk of major bleeding. Chest. 2010.",
   "Kirchhof P và cộng sự. Early rhythm-control therapy in patients with atrial fibrillation (EAST-AFNET 4). N Engl J Med. 2020.",
   "Van Gelder IC và cộng sự. Lenient versus strict rate control in patients with atrial fibrillation (RACE II). N Engl J Med. 2010."
  ]
 },
 {
  "id": "vanh-cap",
  "title": "Hội chứng vành cấp: từ cửa cấp cứu đến huyết động",
  "question": "Người đau ngực này có thể về nhà, cần nhập viện theo dõi, hay cần chụp mạch vành sớm — và nếu đã là nhồi máu thì huyết động đang ở mức nào?",
  "intro": "Chuỗi vành cấp đổi câu hỏi giữa chừng, và đó là chỗ các thang hay bị dùng sai vị trí. Ở cửa cấp cứu câu hỏi là chẩn đoán và nguy cơ ngắn hạn của một người đau ngực chưa rõ nguyên nhân; khi troponin và điện tâm đồ đã xác lập nhồi máu, câu hỏi thành thời điểm chụp mạch và mức suy tuần hoàn. HEART thuộc về nửa đầu, GRACE và TIMI thuộc về nửa sau, còn Killip và SCAI mô tả huyết động chứ không dự báo chẩn đoán. Tính cả bốn thang cho cùng một người rồi lấy trung bình cảm tính thì vừa thừa vừa sai, vì chúng dự báo các đầu ra khác nhau trong các quần thể khác nhau.",
  "steps": [
   {
    "calc": null,
    "label": "Điện tâm đồ trong 10 phút và dấu hiệu rất nguy cơ cao",
    "asks": "Có ST chênh lên hoặc tiêu chí rất nguy cơ cao buộc can thiệp ngay không?",
    "note": "Bước này phủ quyết mọi thang phía sau. ST chênh lên đi thẳng theo đường tái tưới máu; ở nhóm không ST chênh lên, sốc, đau kháng trị, loạn nhịp đe dọa tính mạng, biến chứng cơ học hay suy tim cấp do thiếu máu là tiêu chí rất nguy cơ cao của ESC 2023 cho xâm lấn ngay. Không điểm số nào được làm chậm các đường này."
   },
   {
    "calc": "heart",
    "label": "HEART — đau ngực chưa rõ tại cấp cứu",
    "asks": "Nguy cơ biến cố tim mạch lớn trong khoảng sáu tuần có thấp đủ để nghĩ đến xuất viện không?",
    "note": "HEART 0–3 chỉ có nghĩa khi đi cùng troponin nối tiếp đủ thời gian; app ghi rõ không dùng đơn độc để cho về, nhất là khi đau đang diễn tiến. Mục bệnh sử chủ quan nhất và hay bị chấm ngược từ kết luận đã định sẵn. Khi nhồi máu đã rõ thì HEART hết việc, đừng mang nó sang quyết định thời điểm chụp mạch."
   },
   {
    "calc": null,
    "label": "Troponin độ nhạy cao nối tiếp",
    "asks": "Có tổn thương cơ tim cấp không, và nó do thiếu máu hay do nguyên nhân khác?",
    "note": "Động học tăng giảm theo phác đồ của xét nghiệm đang dùng mới xác lập nhồi máu, không phải một giá trị đơn lẻ hay điểm troponin thô trong [[heart|HEART]]. Troponin tăng trong nhiễm khuẩn huyết, thuyên tắc phổi hay suy thận là tổn thương cơ tim chứ chưa chắc nhồi máu type 1, và phân biệt đó quyết định có đi tiếp chuỗi này hay không."
   },
   {
    "calc": "killip",
    "label": "Killip — suy tim đi kèm nhồi máu",
    "asks": "Phổi và tuần hoàn đang chịu hậu quả đến đâu ngay lúc khám?",
    "note": "Killip rẻ và nhanh, đồng thời là biến đầu vào của [[grace|GRACE]] nên chấm nó trước rồi dùng lại. Nó không nói nguyên nhân: phù phổi có thể do suy thất trái, hở van hai lá cấp hay quá tải dịch, và ba thứ đó xử trí khác nhau. Phần trăm tử vong kèm theo thay đổi theo thời đại tái tưới máu, đừng trích như tiên lượng cố định."
   },
   {
    "calc": "grace",
    "label": "GRACE — thời điểm xâm lấn ở NSTE-ACS",
    "asks": "Nguy cơ tử vong có đặt người này vào nhóm chụp mạch sớm không?",
    "note": "GRACE trên 140 là một tiêu chí nguy cơ cao của ESC 2023, bên cạnh troponin động học kiểu nhồi máu và thay đổi ST/T động, nên điểm dưới 140 không tự hạ cấp người đã có hai tiêu chí kia. App dùng bảng điểm gốc 2003 chứ không phải GRACE 2.0, vì vậy nên xếp nhóm thay vì đọc phần trăm tuyệt đối như tiên lượng cá nhân. Trên 140 thì xâm lấn sớm trong 24 giờ nên được cân nhắc ở NSTE-ACS."
   },
   {
    "calc": "timi",
    "label": "TIMI — đối chiếu nhanh, không phải thang thứ hai để bỏ phiếu",
    "asks": "Một cách cộng điểm đơn giản hơn có kể cùng câu chuyện không?",
    "note": "TIMI hữu ích khi cần nói nhanh hoặc thiếu biến liên tục cho [[grace|GRACE]], nhưng nó nhị phân hóa gần như mọi thứ nên phân biệt kém ở hai đầu. Hai thang TIMI cho UA/NSTEMI và STEMI có đầu ra khác nhau, tuyệt đối không trộn. Cả hai ra đời trước troponin độ nhạy cao, nên phần trăm gốc thường cao hơn thực tế ngày nay."
   },
   {
    "calc": "scai",
    "label": "SCAI — giai đoạn sốc tim",
    "asks": "Nếu đã sốc thì sốc ở giai đoạn nào và đang đi theo hướng nào?",
    "note": "Chỉ có việc khi [[killip|Killip IV]] hoặc giảm tưới máu đã xuất hiện; giá trị chính là ngôn ngữ chung để theo dõi diễn tiến chứ không phải một con số tại một thời điểm. Ranh giới B, C, D cần lactate, huyết áp, liều vận mạch và đáp ứng điều trị; chỉ chọn mô tả tổng quát thì dễ xếp sai. Hãy chấm lại theo thời gian. SCAI 2026: giai đoạn C không định nghĩa bằng thuốc, ký hiệu (A) chỉ khi hồi phục thần kinh chưa chắc, và app không thêm ngưỡng lactate cứng khi chưa đọc bảng gốc."
   },
   {
    "calc": "sofa",
    "label": "SOFA — cơ quan ngoài tim",
    "asks": "Sốc đã kéo theo thận, gan, phổi và ý thức đến đâu?",
    "note": "Khi sốc kéo dài, tiên lượng và quyết định hỗ trợ cơ học phụ thuộc nhiều vào cơ quan ngoài tim hơn chính động mạch vành. [[sofa|SOFA]] cho bức tranh đó và theo dõi được theo ngày, nhưng nó xây cho hồi sức nói chung, và thành phần tim mạch dùng bảng vận mạch 1996 nên không quy đổi được mọi thuốc hiện nay."
   }
  ],
  "shared": "Ba thang dự báo trong chuỗi này chồng lên nhau nhiều hơn vẻ ngoài của chúng. Tuổi có mặt ở [[heart|HEART]], [[timi|TIMI]] và [[grace|GRACE]]; troponin tăng có mặt ở cả ba; lệch ST nằm trong GRACE, TIMI và mục điện tâm đồ của HEART; còn [[killip|Killip]] thì là biến đầu vào trực tiếp của GRACE với trọng số lớn. Vì vậy ba thang cùng cao không phải ba lần xác nhận, mà thường chỉ là một người cao tuổi, troponin tăng và có ran ẩm được đếm lại ba lần. Thứ thật sự mới ở mỗi bước nằm ở phần không chồng: bệnh sử của HEART, creatinine và huyết áp tâm thu của GRACE, hẹp vành đã biết của TIMI, và lactate cùng đáp ứng vận mạch ở [[scai|SCAI]].",
  "conflicts": [
   {
    "case": "HEART 3 nhưng troponin lần hai tăng rõ theo động học.",
    "think": "Bất đồng này thường do thời điểm: HEART được chấm khi troponin đầu còn thấp, và mục troponin của nó chỉ có ba mức nên không bắt được xu hướng. Câu hỏi tiếp theo không phải chấm lại HEART cho đẹp mà là tổn thương cơ tim cấp này có bằng chứng thiếu máu đi kèm không, vì nếu có thì người bệnh đã rời khỏi câu hỏi của HEART và bước sang câu hỏi của [[grace|GRACE]]."
   },
   {
    "case": "GRACE 155 nhưng TIMI chỉ 2, người bệnh 86 tuổi, creatinine cao, huyết áp tâm thu 105.",
    "think": "Chênh lệch đến từ cách hai thang xử lý biến liên tục: GRACE cộng điểm theo dải tuổi, creatinine và huyết áp nên tuổi rất cao và thận kém đẩy điểm lên mạnh, còn TIMI chỉ hỏi tuổi từ 65 hay chưa và không hỏi creatinine. Câu hỏi cần trả lời tiếp là nguy cơ này đến từ mảng xơ vữa hay từ tuổi và bệnh đồng mắc, vì chụp mạch sớm chỉ sửa được phần đầu, còn phần sau quyết định nguy cơ thủ thuật và thuốc cản quang."
   },
   {
    "case": "GRACE thấp nhưng đau ngực tái diễn kèm ST chênh xuống động trên monitor.",
    "think": "Điểm được tính tại một thời điểm yên tĩnh, còn thiếu máu đang diễn tiến là thông tin đến sau và thuộc tiêu chí lâm sàng của khuyến cáo chứ không nằm gọn trong thang. Câu hỏi tiếp theo là cơn đau có kháng trị và điện tâm đồ có thay đổi thật không, vì đó mới là thứ đổi thời điểm xâm lấn. Chấm lại GRACE lúc này hiếm khi giúp gì."
   },
   {
    "case": "Killip II nhẹ nhàng nhưng SCAI lại ở C vì lactate tăng và tiểu ít.",
    "think": "Phổi có thể còn khô trong khi tưới máu mô đã kém, nhất là ở nhồi máu thất phải, thiếu dịch, hoặc khi thuốc lợi tiểu đã làm sạch phổi mà cung lượng tim vẫn thấp. Hai thang đo hai thứ khác nhau nên bất đồng là thông tin chứ không phải lỗi. Câu hỏi tiếp theo là nguyên nhân giảm tưới máu — siêu âm tim tại giường, điện tâm đồ chuyển đạo phải và đánh giá thể tích trả lời nhanh hơn bất kỳ điểm số nào."
   }
  ],
  "missing": [
   "Điện tâm đồ nối tiếp và so sánh với điện tâm đồ cũ, gồm chuyển đạo phải và sau khi nghi ngờ.",
   "Siêu âm tim tại giường để tìm biến chứng cơ học, chức năng thất và nguyên nhân sốc.",
   "Nguy cơ chảy máu và tiền sử dùng thuốc kháng kết tập tiểu cầu, chống đông, vì nó đổi phác đồ quanh can thiệp.",
   "Thời gian khởi phát đau và thời gian vận chuyển đến trung tâm can thiệp, thứ quyết định lựa chọn tái tưới máu ở STEMI.",
   "Giải phẫu mạch vành, chỉ biết sau chụp mạch, nên mọi bàn luận trước đó về đặt stent hay mổ bắc cầu đều là giả định.",
   "Chức năng nền, suy yếu và mong muốn của người bệnh, nhất là khi sốc tim và hỗ trợ tuần hoàn cơ học được đặt lên bàn."
  ],
  "refs": [
   "Byrne RA và cộng sự. 2023 ESC Guidelines for the management of acute coronary syndromes. Eur Heart J. 2023.",
   "Granger CB và cộng sự. Predictors of hospital mortality in the global registry of acute coronary events (GRACE). Arch Intern Med. 2003.",
   "Six AJ và cộng sự. Chest pain in the emergency room: value of the HEART score. Neth Heart J. 2008.",
   "Naidu SS và cộng sự. SCAI SHOCK Stage Classification Expert Consensus Update. J Soc Cardiovasc Angiogr Interv. 2022."
  ]
 },
 {
  "id": "thuyen-tac",
  "title": "Thuyên tắc huyết khối: nghi ngờ, xác nhận, rồi dự phòng nội viện",
  "question": "Người nghi thuyên tắc phổi hay huyết khối tĩnh mạch sâu này cần D-dimer, hình ảnh, hay điều trị ngay — và ở người nội khoa nằm viện thì có nên dự phòng bằng thuốc không?",
  "intro": "Chuỗi này có hai nhánh dùng chung một họ thang nhưng ngược hướng nhau. Nhánh chẩn đoán đi từ xác suất trước xét nghiệm đến hình ảnh rồi đến phân tầng độ nặng, và sai lầm kinh điển là dùng thang tiên lượng để quyết định có chụp hay không, hoặc dùng thang chẩn đoán để nói bệnh nặng nhẹ. Nhánh dự phòng thì không có bệnh nào để xác nhận cả: nó cân nguy cơ huyết khối dự kiến với nguy cơ chảy máu dự kiến ở người đang nằm viện vì lý do khác. Giữ hai nhánh tách bạch quan trọng hơn việc thuộc ngưỡng, vì một thang đặt sai nhánh vẫn cho ra con số trông rất chắc chắn.",
  "steps": [
   {
    "calc": null,
    "label": "Huyết động trước tiên",
    "asks": "Có sốc, tụt huyết áp kéo dài hay ngừng tuần hoàn nghi do thuyên tắc phổi không?",
    "note": "Nếu có thì đây là thuyên tắc phổi nguy cơ cao theo ESC 2019: hồi sức, siêu âm tim tại giường và hình ảnh khi đủ ổn định, không phải chấm [[wells|Wells]] rồi chờ D-dimer. App cũng ghi rõ không dùng Wells để trì hoãn hồi sức hay CTPA. Chỉ khi huyết động ổn thì các bước dưới mới bắt đầu."
   },
   {
    "calc": "wells",
    "label": "Wells — xác suất trước xét nghiệm",
    "asks": "Xác suất lâm sàng có thấp đủ để D-dimer loại trừ được không, hay phải đi thẳng đến hình ảnh?",
    "note": "Giá trị thật của Wells là chọn xét nghiệm tiếp theo, không phải chẩn đoán. Trong mô hình hai mức, thuyên tắc phổi trên 4 và huyết khối tĩnh mạch sâu từ 2 là nhiều khả năng; ở nhóm đó D-dimer âm tính cũng không đủ yên tâm. Mục chẩn đoán khả dĩ nhất mang trọng số lớn, nên chấm lệch nhau thường lệch đúng ở mục này. App hiện cả mô hình hai mức lẫn ba mức và không trộn Wells với D-dimer hiệu chỉnh tuổi hay YEARS vô điều kiện."
   },
   {
    "calc": null,
    "label": "D-dimer và hình ảnh",
    "asks": "Có huyết khối thật không, và nó ở đâu, lan đến đâu?",
    "note": "D-dimer chỉ có nghĩa theo ngưỡng của xét nghiệm và phác đồ đã chọn; nó loại trừ tốt và xác nhận rất kém. CTPA hay siêu âm tĩnh mạch mới xác lập bệnh, đồng thời cho luôn dấu hiệu quá tải thất phải mà bước sau cần. Hình ảnh âm tính ở người xác suất cao vẫn cần giải thích, không tự khép lại ca bệnh."
   },
   {
    "calc": "spesi",
    "label": "sPESI — ai chắc chắn không nhẹ",
    "asks": "Sau khi đã xác nhận thuyên tắc phổi và huyết động ổn, người này có thuộc nhóm nguy cơ thấp không?",
    "note": "sPESI 0 nhận diện nhóm nguy cơ tử vong 30 ngày thấp; từ 1 điểm chỉ nói không thấp chứ không phân biệt trung bình-thấp với trung bình-cao. ESC 2019 cần thêm cả hình ảnh thất phải lẫn troponin, nên bước này mở ra hai xét nghiệm chứ không khép lại quyết định. Xuất viện sớm còn phụ thuộc oxy và điều kiện theo dõi. Từ 1 điểm là độ nặng tăng, không phải nguy cơ cao; nguy cơ cao cần mất ổn định huyết động, còn thất phải và troponin tách nhóm trung bình."
   },
   {
    "calc": null,
    "label": "Thất phải và troponin",
    "asks": "Thất phải có đang chịu quá tải và tổn thương không?",
    "note": "Cả hai cùng dương tính ở người [[spesi|sPESI]] từ 1 mới thành trung bình-cao cần theo dõi sát; một trong hai hoặc không có gì thì là trung bình-thấp. Đây là chỗ quyết định nơi theo dõi và mức sẵn sàng cho tái tưới máu cứu vãn. Troponin tăng một mình không đặc hiệu, vì nó cũng tăng trong nhiễm khuẩn và suy thận."
   },
   {
    "calc": "padua",
    "label": "Padua — nhánh dự phòng nội viện",
    "asks": "Người nội khoa nằm viện này có nguy cơ huyết khối đủ cao để dự phòng bằng thuốc không?",
    "note": "Chuyển nhánh hoàn toàn: người ở đây chưa có huyết khối và nằm viện vì bệnh khác. Từ 4 điểm là nguy cơ cao, với ung thư hoạt động, huyết khối cũ và giảm vận động từ ba ngày mang trọng số lớn nhất. Thang không áp máy móc cho phẫu thuật hay thai kỳ, và vận động dự kiến đổi thì phải chấm lại. Điểm số không tự ra y lệnh dự phòng, và IMPROVE dưới 7 không có nghĩa an toàn."
   },
   {
    "calc": "improve",
    "label": "IMPROVE — mặt chảy máu của dự phòng",
    "asks": "Nguy cơ chảy máu có đủ cao để hoãn thuốc và dùng biện pháp cơ học trước không?",
    "note": "Luôn chấm cặp với [[padua|Padua]], vì một mình Padua sẽ đẩy dự phòng cho cả người đang chảy máu. Từ 7 điểm là nguy cơ cao, nhưng app ghi rõ đó không phải chống chỉ định tuyệt đối: tổn thương đang chảy, thủ thuật sắp tới và tiểu cầu mới quyết định hôm nay. Dự phòng là quyết định lặp lại, nên hãy chấm lại khi tình trạng đổi. Điểm số không tự ra y lệnh dự phòng, và IMPROVE dưới 7 không có nghĩa an toàn."
   }
  ],
  "shared": "Ở nhánh chẩn đoán, [[wells|Wells]] và [[spesi|sPESI]] chồng nhau ít hơn tưởng: Wells hỏi dấu hiệu huyết khối, ung thư, bất động và tiền sử, còn sPESI hỏi tuổi trên 80, ung thư, bệnh tim phổi mạn và sinh hiệu. Ung thư là biến chung rõ nhất, nên người ung thư dễ cao ở cả hai mà điều đó không xác nhận thêm điều gì. Nhánh dự phòng thì chồng nhau nhiều hơn: ung thư, tuổi cao và suy thận nâng cả [[padua|Padua]] lẫn [[improve|IMPROVE]], đúng kiểu [[cha2ds2va|CHA₂DS₂-VA]] và [[hasbled|HAS-BLED]] ở chuỗi rung nhĩ. Vì vậy điểm cao hai bên là tình huống thường gặp của người bệnh nặng, không phải bằng chứng hai nguy cơ triệt tiêu nhau.",
  "conflicts": [
   {
    "case": "Wells thấp nhưng D-dimer tăng cao, người bệnh đang nhiễm khuẩn và vừa mổ.",
    "think": "D-dimer tăng trong gần như mọi tình trạng viêm, hậu phẫu và ung thư, nên ở người này nó gần như không thêm thông tin chẩn đoán. Câu hỏi tiếp theo là xác suất lâm sàng có thật sự thấp không hay mục chẩn đoán khả dĩ nhất đã bị chấm vội, và nếu vẫn thấp thì hình ảnh có đổi xử trí không. Đây cũng là lý do D-dimer nên được chỉ định sau khi đã biết mình sẽ làm gì với cả hai kết quả."
   },
   {
    "case": "sPESI 0 nhưng CTPA cho thấy thất phải giãn, troponin tăng nhẹ.",
    "think": "sPESI dựa trên tuổi, ung thư và sinh hiệu, nên một người trẻ khỏe có thể bù rất tốt cho một cục huyết khối lớn và vẫn 0 điểm. ESC 2019 cũng thừa nhận dấu hiệu thất phải có thể có mặt dù điểm lâm sàng thấp. Câu hỏi tiếp theo là thất phải giãn cấp hay mạn và xu hướng sinh hiệu ra sao, vì quyết định nơi theo dõi nên đi theo sinh lý chứ không theo sự yên tâm của con số 0."
   },
   {
    "case": "sPESI 3 chủ yếu vì tuổi 84, ung thư và bệnh phổi mạn, trong khi huyết khối nhỏ ở phân thùy và thất phải bình thường.",
    "think": "Điểm cao ở đây dự báo tử vong 30 ngày của một người nhiều bệnh đồng mắc, chứ không nói cục huyết khối đang đe dọa huyết động. Trộn hai ý này dễ dẫn đến theo dõi hồi sức không cần thiết hoặc nghĩ đến tiêu sợi huyết không có chỉ định. Câu hỏi tiếp theo là điều gì thật sự có thể làm người này xấu đi trong vài ngày tới, thường là bệnh nền và chảy máu do chống đông."
   },
   {
    "case": "Padua 6 và IMPROVE 8,5 ở người ung thư di căn, tiểu cầu thấp, nằm bất động.",
    "think": "Cả hai thang đều đúng và không thang nào được thiết kế để phân xử ca này, vì chúng được xây trên các đoàn hệ mà quyết định dự phòng đã bị ảnh hưởng bởi chính phán đoán lâm sàng. Câu hỏi tiếp theo là chảy máu có đang hoạt động không, tiểu cầu đang đi hướng nào, và biện pháp cơ học có dùng được trong lúc chờ không. Đây là quyết định cần chấm lại hằng ngày và bàn với người bệnh, nhất là khi tiên lượng ung thư ngắn."
   }
  ],
  "missing": [
   "Hình ảnh: CTPA, siêu âm tĩnh mạch, và khi chống chỉ định thuốc cản quang thì xạ hình thông khí tưới máu.",
   "Chức năng thận, cân nặng và tiểu cầu để chọn thuốc chống đông, nhất là ở ung thư và suy thận nặng.",
   "Yếu tố kích gợi có hồi phục hay không, vì nó quyết định thời gian chống đông hơn là bất kỳ thang nào trong chuỗi.",
   "Tiền sử chảy máu chi tiết và tổn thương còn đang chảy, thứ các thang chỉ gom thành vài điểm.",
   "Khả năng theo dõi và quay lại của người bệnh, điều kiện thật cho điều trị ngoại trú hay xuất viện sớm.",
   "Kế hoạch tầm soát ung thư hợp lý ở huyết khối không rõ nguyên nhân, và điều gì không nên tầm soát tràn lan."
  ],
  "refs": [
   "Konstantinides SV và cộng sự. 2019 ESC Guidelines for the diagnosis and management of acute pulmonary embolism. Eur Heart J. 2020.",
   "Wells PS và cộng sự. Evaluation of D-dimer in the diagnosis of suspected deep-vein thrombosis. N Engl J Med. 2003.",
   "Jiménez D và cộng sự. Simplification of the pulmonary embolism severity index for prognostication. Arch Intern Med. 2010.",
   "Barbar S và cộng sự. A risk assessment model for the identification of hospitalized medical patients at risk for venous thromboembolism (Padua). J Thromb Haemost. 2010."
  ]
 },
 {
  "id": "suy-tim",
  "title": "Khó thở nghi suy tim: ổn định, xác nhận, rồi phân kiểu hình",
  "question": "Khó thở này có phải suy tim không, nếu phải thì kiểu hình nào và nguyên nhân gì, và mức hạn chế cơ năng ra sao để theo dõi về sau?",
  "intro": "Suy tim là chỗ các thang trong app dễ bị kỳ vọng quá mức nhất, vì không thang nào ở đây chẩn đoán được suy tim theo cách hiện đại. Framingham là tiêu chuẩn dịch tễ từ 1971 gom triệu chứng và dấu hiệu không đặc hiệu, H₂FPEF chỉ ước lượng xác suất ở một nhóm đã chọn lọc sẵn, còn NYHA mô tả cơ năng sau khi chẩn đoán đã xong. Việc xác nhận thật sự nằm ở peptide lợi niệu và siêu âm tim, hai thứ app không có. Chuỗi này vì vậy đặt các thang quanh hai xét nghiệm đó, thay vì giả vờ chúng thay thế được. ESC suy tim 2026 mở rộng HFrEF cho LVEF <50% và bỏ HFmrEF, nên các thang trong chuỗi này cần được đọc theo kiểu hình mới.",
  "steps": [
   {
    "calc": "news2",
    "label": "NEWS2 — mức cấp của khó thở",
    "asks": "Người này cần hỗ trợ hô hấp và theo dõi ở mức nào ngay bây giờ?",
    "note": "Đi trước chẩn đoán vì suy hô hấp giảm oxy và tăng CO₂ không chờ phân kiểu hình. [[news2|NEWS2]] chuẩn hóa ngôn ngữ báo động và bắt được một thông số xấu đơn độc, nhưng nó không nói khó thở do tim hay do phổi. Khí máu và đáp ứng với oxy hay thông khí không xâm lấn mới là thông tin đổi xử trí trong giờ đầu."
   },
   {
    "calc": "framingham",
    "label": "Framingham — gom dấu hiệu sung huyết",
    "asks": "Bức tranh lâm sàng có đủ giống hội chứng sung huyết để đi tiếp không?",
    "note": "Dùng nó như danh mục khám bệnh hơn là phán quyết: tĩnh mạch cổ nổi, ran ẩm, phù, gan to. App ghi rõ đây không phải con đường chẩn đoán hiện đại đơn độc, và tiêu chuẩn phụ chỉ tính khi không giải thích tốt hơn bởi bệnh khác — điều kiện hay bị bỏ qua nhất. Béo phì và bệnh phổi mạn làm thang lệch cả hai hướng."
   },
   {
    "calc": null,
    "label": "Peptide lợi niệu, điện tâm đồ, X-quang",
    "asks": "Suy tim có bị loại trừ được không, hay cần siêu âm tim?",
    "note": "Bước bản lề mà app thiếu. ESC 2021 dùng peptide lợi niệu chủ yếu để loại trừ, ngưỡng khác nhau cho cấp và không cấp, nên con số phải kèm bối cảnh. Giá trị tăng không xác nhận suy tim vì rung nhĩ và suy thận đều đẩy nó lên, béo phì kéo nó xuống. Điện tâm đồ bình thường làm suy tim kém khả dĩ hơn ta nghĩ."
   },
   {
    "calc": null,
    "label": "Siêu âm tim — phân suất tống máu và nguyên nhân",
    "asks": "Kiểu hình nào, và cái gì gây ra nó?",
    "note": "Phân suất tống máu chia nhóm điều trị, nhưng nguyên nhân mới quyết định việc sửa được: bệnh mạch vành, van tim, tăng huyết áp, nhịp nhanh kéo dài, amyloidosis. Siêu âm cũng cho áp lực phổi và E/e′ mà bước sau cần, nên [[h2fpef|H₂FPEF]] đứng sau siêu âm chứ không thay nó. Siêu âm lúc quá tải dịch có thể khác hẳn lúc đã khô."
   },
   {
    "calc": "h2fpef",
    "label": "H₂FPEF — khi phân suất tống máu bảo tồn",
    "asks": "Khó thở gắng sức chưa rõ nguyên nhân này có khả năng là HFpEF đến đâu?",
    "note": "Chỉ có việc ở người khó thở gắng sức, phân suất tống máu bảo tồn, chưa rõ nguyên nhân; ngoài nhóm đó điểm vô nghĩa. Vùng 2–5 chưa kết luận và thường cần siêu âm gắng sức hoặc huyết động xâm lấn, nên đừng ép thành có hay không. Rung nhĩ chiếm 3 trong 9 điểm, vì vậy thang dễ cao dù khó thở do nguyên nhân khác."
   },
   {
    "calc": "nyha",
    "label": "NYHA — cơ năng để theo dõi",
    "asks": "Triệu chứng hạn chế sinh hoạt đến đâu, và điều trị có đổi được mức đó không?",
    "note": "Đặt cuối chuỗi vì nó mô tả hậu quả chứ không chẩn đoán; giá trị nằm ở việc chấm lại bằng cùng một cách hỏi. [[nyha|NYHA]] bị ảnh hưởng bởi bệnh phổi, thiếu máu và béo phì, nên NYHA III không tự nói tim nặng hơn. Hỏi về một hoạt động cụ thể của chính người bệnh cho kết quả ổn định hơn hỏi chung chung."
   },
   {
    "calc": "egfr",
    "label": "eGFR — thận đi kèm và giới hạn điều trị",
    "asks": "Thận cho phép leo thang điều trị đến đâu, và cần theo dõi sát thế nào?",
    "note": "Suy tim và bệnh thận mạn nuôi nhau, và thận cùng kali hay chặn việc tăng liều nhất. [[egfr|eGFR]] chỉ đúng khi creatinine ổn định, nên trong đợt cấp đang lợi tiểu mạnh, xu hướng creatinine có ích hơn một con số đơn lẻ. Khi chỉnh liều thuốc cụ thể, [[crcl|CrCl Cockcroft–Gault]] có thể là con số nhãn thuốc yêu cầu."
   }
  ],
  "shared": "Khó thở và hạn chế gắng sức chạy xuyên suốt chuỗi nên rất dễ tưởng các thang đang xác nhận lẫn nhau. [[framingham|Framingham]] đếm khó thở kịch phát về đêm, khó thở khi gắng sức và phù; [[nyha|NYHA]] lại xếp độ chính bằng mức gắng sức gây khó thở đó, vì vậy NYHA III không phải bằng chứng độc lập ủng hộ Framingham. [[h2fpef|H₂FPEF]] chồng theo hướng khác: tuổi trên 60, béo phì, tăng huyết áp và rung nhĩ vừa là yếu tố nguy cơ HFpEF vừa là nguyên nhân khó thở tự thân, nên điểm cao phần nào chỉ nói người này thuộc nhóm hay khó thở. Sinh hiệu của [[news2|NEWS2]] là phần ít chồng nhất, và đó là lý do nó hữu ích ở đầu chuỗi.",
  "conflicts": [
   {
    "case": "Framingham đạt tiêu chuẩn nhưng peptide lợi niệu thấp và siêu âm tim bình thường.",
    "think": "Thường là phù và khó thở do nguyên nhân khác cộng lại: suy tĩnh mạch, thuốc chẹn kênh canxi, béo phì, bệnh phổi, thiếu máu. Điều kiện tiêu chuẩn phụ không giải thích tốt hơn bởi bệnh khác hay bị bỏ qua đúng ở những ca này. Câu hỏi tiếp theo là từng dấu hiệu đến từ đâu, thay vì bảo vệ chẩn đoán suy tim bằng điểm số. Béo phì nặng là ngoại lệ cần nhớ vì nó kéo peptide lợi niệu xuống thật."
   },
   {
    "case": "H₂FPEF 7 nhưng người bệnh rung nhĩ đáp ứng nhanh và chưa kiểm soát tần số.",
    "think": "Rung nhĩ cho 3 điểm và đồng thời tự nó gây khó thở, làm E/e′ khó đo và áp lực phổi tăng tạm thời. Điểm số vì vậy phần nào đo tình trạng nhịp hôm nay chứ không đo cơ tim. Câu hỏi tiếp theo là khó thở còn bao nhiêu sau khi tần số đã kiểm soát và thể tích đã ổn, rồi mới chấm lại. Đây cũng là chỗ chuỗi này nối sang chuỗi rung nhĩ."
   },
   {
    "case": "Phân suất tống máu 25% nhưng NYHA I, người bệnh đi bộ tốt.",
    "think": "Chức năng bơm và cơ năng liên hệ lỏng lẻo với nhau, vì cơ năng còn phụ thuộc cơ xương, phổi, thiếu máu và mức bù trừ. Bất đồng này không làm nhẹ chỉ định điều trị nền cho suy tim phân suất tống máu giảm, vốn đi theo phân suất tống máu và triệu chứng trong thử nghiệm chứ không theo cảm giác khỏe. Câu hỏi tiếp theo là NYHA có bị chấm thấp vì người bệnh đã lặng lẽ bỏ bớt hoạt động không."
   },
   {
    "case": "NEWS2 thấp, phổi khô, nhưng cân nặng tăng 4 kg và peptide lợi niệu tăng gấp ba so với nền.",
    "think": "Sung huyết thường đến trước khó thở rõ nhiều ngày, nhất là ở người hạn chế vận động nên không tự thử gắng sức. Sinh hiệu lúc nghỉ là công cụ kém nhạy cho giai đoạn này. Câu hỏi tiếp theo là thể tích thật ra sao — cân nặng xu hướng, tĩnh mạch cổ, siêu âm tĩnh mạch chủ dưới — và cái gì kích gợi, từ muối, thuốc kháng viêm, thiếu máu đến rung nhĩ mới."
   }
  ],
  "missing": [
   "Peptide lợi niệu kèm bối cảnh cấp hay không cấp, và giá trị nền của chính người bệnh nếu có.",
   "Siêu âm tim đầy đủ, gồm van tim, chức năng tâm trương, áp lực phổi và dấu hiệu bệnh cơ tim đặc hiệu.",
   "Tìm nguyên nhân: mạch vành khi có chỉ định, huyết áp, tuyến giáp, rượu, thuốc độc cơ tim, sắt và amyloidosis khi gợi ý.",
   "Điện giải, kali, sắt và công thức máu, vì chúng quyết định việc leo thang điều trị nền.",
   "Bệnh đồng mắc gây khó thở chồng lấp, đặc biệt COPD, thiếu máu, béo phì và ngưng thở khi ngủ.",
   "Kế hoạch tự theo dõi cân nặng, muối, dịch và ngưỡng liên hệ lại, thứ giữ người bệnh ngoài viện hơn bất kỳ điểm số nào."
  ],
  "refs": [
   "McDonagh TA và cộng sự. 2021 ESC Guidelines for the diagnosis and treatment of acute and chronic heart failure. Eur Heart J. 2021.",
   "Reddy YNV và cộng sự. A simple, evidence-based approach to help guide diagnosis of heart failure with preserved ejection fraction (H₂FPEF). Circulation. 2018.",
   "McKee PA và cộng sự. The natural history of congestive heart failure: the Framingham study. N Engl J Med. 1971.",
   "Heidenreich PA và cộng sự. 2022 AHA/ACC/HFSA Guideline for the management of heart failure. Circulation. 2022."
  ]
 },
 {
  "id": "dot-quy-thieu-mau",
  "title": "Đột quỵ thiếu máu não cấp: từ hiện trường đến quyết định tái tưới máu",
  "question": "Người này nên được đưa đi đâu, khiếm khuyết thần kinh nặng đến đâu, mô não còn cứu được bao nhiêu, và ê-kíp đột quỵ cần đủ những gì để quyết định tiêu sợi huyết hay lấy huyết khối?",
  "intro": "Không chuỗi nào trong app phụ thuộc vào thứ tự chặt như chuỗi này, vì mỗi thang trả lời một câu hỏi chỉ còn ý nghĩa trong một khoảng thời gian và một địa điểm nhất định. Thang trước viện chọn nơi chuyển đến chứ không chẩn đoán, NIHSS mô tả khiếm khuyết chứ không phân biệt nhồi máu với xuất huyết, còn ASPECTS mô tả mô đã tổn thương chứ không nói mạch nào đang tắc. Quyết định tái tưới máu cần cả thời gian, hình ảnh mạch máu, chống chỉ định và chức năng nền ghép lại, nên app cố ý không có luật điểm số nào tự ra chỉ định. Chuỗi dưới đây chỉ sắp xếp phần đóng góp của từng thang vào quyết định của ê-kíp đột quỵ.",
  "steps": [
   {
    "calc": "race",
    "label": "RACE hoặc LAMS — chọn nơi chuyển đến",
    "asks": "Có đủ gợi ý tắc mạch lớn để chuyển thẳng trung tâm can thiệp không?",
    "note": "RACE từ 5 gợi ý tắc mạch lớn tuần hoàn trước, nhưng giá trị dự báo dương gốc chỉ 0,42 nên khoảng sáu trong mười người đạt ngưỡng không có tắc mạch lớn. [[lams|LAMS]] từ 4 nhanh hơn vì thuần vận động, và vì thế bỏ sót nhiều hơn. Chọn một thang theo quy trình địa phương rồi đi; chấm cả hai chỉ thêm phút."
   },
   {
    "calc": "glucose",
    "label": "Đường huyết và thời gian còn bình thường cuối cùng",
    "asks": "Đây có phải giả đột quỵ do hạ đường huyết không, và đồng hồ bắt đầu từ lúc nào?",
    "note": "Đường huyết mao mạch là xét nghiệm duy nhất được đi trước hình ảnh, vì hạ đường huyết bắt chước đột quỵ và sửa được ngay. Thời điểm còn bình thường cuối cùng quan trọng hơn lúc phát hiện triệu chứng, nhất là đột quỵ khi thức dậy. Nó quyết định cửa sổ nào còn mở, nên hỏi người nhà song song với vận chuyển."
   },
   {
    "calc": "nihss",
    "label": "NIHSS — độ nặng khiếm khuyết",
    "asks": "Khiếm khuyết thần kinh nặng đến đâu, và nó có gây tàn phế không?",
    "note": "Chấm đúng thứ tự, không quay lại sửa, ghi UN thay vì cho 0. Với tiêu sợi huyết, AHA/ASA 2026 xét khiếm khuyết có gây tàn phế hay không bất kể điểm, nên mất ngôn ngữ ở điểm thấp vẫn có thể đủ nặng. Thang nặng về tuần hoàn trước, vì vậy đột quỵ tuần hoàn sau điểm thấp không có nghĩa là nhẹ."
   },
   {
    "calc": "mrs",
    "label": "mRS trước đột quỵ — chức năng nền",
    "asks": "Trước biến cố này người bệnh độc lập đến đâu?",
    "note": "Hỏi nền riêng với hiện tại, vì lẫn hai trường này là lỗi nguy hiểm nhất của thang. Các mốc 2026 app đã đối chiếu đều kèm mRS nền 0–1, nên thiếu con số này thì [[nihss|NIHSS]] và hình ảnh cũng chưa ghép thành tiêu chí được. Ranh giới thực tế nhất là cần trợ giúp thì ít nhất 3; đừng suy mRS từ NIHSS."
   },
   {
    "calc": null,
    "label": "CT không thuốc và chụp mạch",
    "asks": "Có xuất huyết không, và có tắc mạch lớn ở đâu?",
    "note": "Đây là bước chia đường thật sự và app không có nó. CT không thuốc loại trừ xuất huyết, chụp mạch xác nhận vị trí tắc mà [[race|RACE]] chỉ gợi ý. CT sớm bình thường không loại trừ nhồi máu, và hình ảnh tưới máu có vai trò riêng ở cửa sổ mở rộng. Mọi thang trước đó đều nói về chẩn đoán chưa xác nhận."
   },
   {
    "calc": "aspects",
    "label": "ASPECTS hoặc pc-ASPECTS — mô đã tổn thương",
    "asks": "Lõi nhồi máu sớm lan rộng đến đâu trong lãnh thổ liên quan?",
    "note": "ASPECTS chỉ cho lãnh thổ não giữa; tuần hoàn sau dùng [[pc_aspects|pc-ASPECTS]], nơi tổn thương thân não nhỏ vẫn có thể chí mạng dù điểm còn cao. Mốc cũ ASPECTS từ 6 đã bị thay: app ghi ICA/M1 trong 6 giờ, ASPECTS 3–10 là COR 1 khi NIHSS từ 6 và mRS nền 0–1, còn lõi lớn 3–5 ở 6–24 giờ cũng COR 1 trong điều kiện chọn lọc."
   },
   {
    "calc": "gcs",
    "label": "GCS — ý thức và đường thở",
    "asks": "Ý thức có đang đe dọa đường thở hay gợi ý thân nền, phù não, co giật không?",
    "note": "[[gcs|GCS]] không nằm trong tiêu chí tái tưới máu tuần hoàn trước, nhưng nó quyết định đường thở và an thần khi can thiệp. Ý thức giảm không tương xứng nên gợi nghĩ tắc thân nền, xuất huyết, co giật hay nguyên nhân chuyển hóa. Đặt nội khí quản thì ghi lời nói là không đánh giá được chứ không mặc định 1."
   },
   {
    "calc": null,
    "label": "Chống chỉ định và quyết định của ê-kíp",
    "asks": "Ghép thời gian, hình ảnh, điểm số và chống chỉ định lại thì điều trị nào còn mở?",
    "note": "App ghi tiêu sợi huyết trong 4,5 giờ cho người đủ điều kiện có khiếm khuyết gây tàn phế, cửa sổ 4,5–9 giờ cần hình ảnh tưới máu (COR 2a), và thân nền cần đủ NIHSS từ 10, mRS nền 0–1, pc-ASPECTS từ 6 trong 24 giờ (COR 1). Huyết áp, thuốc chống đông và quy trình cơ sở mới khép được quyết định của ê-kíp đột quỵ. Các mốc hay bị bỏ sót của 2026: ICA/M1 6–24 giờ với ASPECTS ≥6 là COR 1 không bắt buộc tưới máu, mRS nền 2 là COR 2a và 3–4 là COR 2b trong 6 giờ, thân nền NIHSS 6–9 là COR 2b, M2 chi phối COR 2a còn mạch xa COR 3, và khiếm khuyết nhẹ không gây tàn phế thì tiêu sợi huyết là COR 3. Hướng dẫn Bộ Y tế là 5331/QĐ-BYT 2020."
   }
  ],
  "shared": "[[race|RACE]] và [[lams|LAMS]] không phải thang độc lập với [[nihss|NIHSS]] mà là bản rút gọn của chính nó: xệ mặt, trôi tay, yếu chân, lệch đầu mắt và mất ngôn ngữ đều là mục NIHSS được lấy ra và đổi trọng số. Vì vậy RACE cao rồi NIHSS cao chỉ là cùng một khám thần kinh được đếm hai lần, và điều mới thật sự chỉ đến khi có hình ảnh. Ý thức cũng chạy qua nhiều thang, từ mục 1a–1c của NIHSS đến [[gcs|GCS]] và phần nào cả [[mrs|mRS]]. [[aspects|ASPECTS]] là mảnh độc lập nhất trong chuỗi vì nó đo mô não thay vì đo khiếm khuyết, và chính vì thế bất đồng giữa nó với NIHSS mới mang thông tin thật.",
  "conflicts": [
   {
    "case": "NIHSS 4 nhưng ASPECTS 5, chụp mạch thấy tắc M1.",
    "think": "Khiếm khuyết nhẹ hơn mô tổn thương thường gặp ở bán cầu không ưu thế, khi tuần hoàn bàng hệ còn giữ chức năng, hoặc khi NIHSS chấm thiếu mục bỏ quên và thị trường. Cũng có thể ASPECTS bị chấm thấp vì thay đổi chất trắng cũ hay nhiễu. Câu hỏi tiếp theo là khiếm khuyết có gây tàn phế cho chính người này không và hình ảnh có được đọc lại bởi người thứ hai không, chứ không phải lấy thang nào thắng."
   },
   {
    "case": "RACE 7 tại hiện trường nhưng CT cho thấy xuất huyết trong não, không tắc mạch.",
    "think": "Thang trước viện đo độ nặng khiếm khuyết, và xuất huyết lớn cho khiếm khuyết nặng y hệt tắc mạch lớn. Đây không phải thang sai mà là giới hạn đã biết của nó, thể hiện ở giá trị dự báo dương thấp. Câu hỏi tiếp theo chuyển hẳn sang chuỗi xuất huyết não: thể tích, ý thức, thuốc chống đông và huyết áp. Việc chuyển thẳng trung tâm lớn thường vẫn đúng, chỉ là vì lý do khác."
   },
   {
    "case": "NIHSS 3 nhưng người bệnh mất ngôn ngữ toàn bộ, nghề giáo viên.",
    "think": "Điểm thấp vì vận động và cảm giác gần như nguyên vẹn, trong khi khiếm khuyết duy nhất lại lấy đi nghề nghiệp và giao tiếp. AHA/ASA 2026 xét khiếm khuyết gây tàn phế chứ không xét ngưỡng điểm chính vì những ca như thế này. Câu hỏi tiếp theo là mạch nào tắc, thời gian còn bao nhiêu và chống chỉ định ra sao; điểm 3 không được phép tự khép lại bàn luận."
   },
   {
    "case": "pc-ASPECTS 9 nhưng người bệnh hôn mê, liệt tứ chi, nghi tắc thân nền.",
    "think": "Hố sau nhiều nhiễu xương trên CT và tổn thương thân não sớm thường chưa hiện rõ, nên điểm cao ở đây nói về giới hạn của CT nhiều hơn về mức độ nhẹ. Hành não cũng không nằm trong thang. Câu hỏi tiếp theo là chụp mạch có xác nhận tắc thân nền không và ba điều kiện của mốc 2026 có đủ không, vì điểm hình ảnh một mình không đủ theo cả hai hướng."
   }
  ],
  "missing": [
   "Thời điểm còn bình thường cuối cùng và cách triệu chứng được phát hiện, thứ mở hay đóng mọi cửa sổ.",
   "CT không thuốc, chụp mạch, và khi cần thì hình ảnh tưới máu hoặc MRI theo quy trình cơ sở.",
   "Danh sách chống chỉ định tiêu sợi huyết: huyết áp, thuốc chống đông và liều cuối, tiểu cầu, đông máu, phẫu thuật hay chấn thương gần đây.",
   "Huyết áp hiện tại và đích huyết áp quanh tái tưới máu, vốn khác nhau trước và sau điều trị.",
   "Nguyên nhân đột quỵ để phòng ngừa thứ phát: nhịp tim, mạch cảnh, siêu âm tim, lipid và đường huyết.",
   "Khả năng can thiệp và thời gian vận chuyển thật của địa phương, vì tiêu chí trên giấy không rút ngắn được đường đi."
  ],
  "refs": [
   "Prabhakaran S và cộng sự. 2026 Guideline for the Early Management of Patients With Acute Ischemic Stroke. Stroke. 2026.",
   "Brott T và cộng sự. Measurements of acute cerebral infarction: a clinical examination scale. Stroke. 1989.",
   "Pérez de la Ossa N và cộng sự. Design and validation of a prehospital stroke scale to predict large arterial occlusion: the RACE scale. Stroke. 2014.",
   "Barber PA và cộng sự. Validity and reliability of a quantitative computed tomography score in predicting outcome. Lancet. 2000."
  ]
 },
 {
  "id": "xuat-huyet-nao",
  "title": "Xuất huyết nhu mô não và dưới nhện: phân độ mà không tự ứng nghiệm tiên lượng",
  "question": "Chảy máu ở đâu và do đâu, ý thức và khối máu nặng đến đâu, cái gì còn sửa được trong giờ đầu, và nói tiên lượng với gia đình ra sao cho trung thực?",
  "intro": "Hai bệnh trong chuỗi này dùng chung ngôn ngữ ý thức nhưng khác nhau gần như mọi thứ còn lại. Xuất huyết nhu mô xoay quanh thể tích khối máu, lan rộng sớm và huyết áp; xuất huyết dưới nhện do phình mạch xoay quanh việc bịt phình mạch trước khi nó chảy lại, rồi nhiều ngày sau mới đến thiếu máu não muộn. ICH Score, Hunt & Hess và WFNS đều là thang phân độ và tiên lượng nhóm, không thang nào là chỉ định điều trị. Nguy hiểm riêng của chúng là tiên đoán tự ứng nghiệm: điểm xấu dẫn đến rút lui điều trị sớm, rồi kết cục xấu lại được ghi nhận như bằng chứng điểm số đã đúng.",
  "steps": [
   {
    "calc": "gcs",
    "label": "GCS và đường thở — trước mọi phân độ",
    "asks": "Ý thức ở mức nào, và đường thở có an toàn không?",
    "note": "[[gcs|GCS]] là biến đầu vào của cả [[ich|ICH Score]] lẫn [[wfns|WFNS]], nên chất lượng của nó quyết định mọi thứ phía sau. Chấm sau khi đã sửa hạ oxy, hạ đường huyết và co giật, kẻo ghi một tình trạng tạm thời thành độ nặng cố định. Nội khí quản làm lời nói không đánh giá được, và app không bịa tổng."
   },
   {
    "calc": null,
    "label": "CT không thuốc và chụp mạch khi có chỉ định",
    "asks": "Máu ở nhu mô hay khoang dưới nhện, và có phình mạch hay dị dạng mạch không?",
    "note": "Bước này chia hai nhánh và không thang nào thay được. Vị trí khối máu gợi nguyên nhân — sâu thường do tăng huyết áp, thùy ở người cao tuổi gợi bệnh mạch dạng bột — còn phân bố máu dưới nhện gợi phình mạch hay không. Não úng thủy và lệch đường giữa thường đổi xử trí nhanh hơn bất kỳ điểm số nào."
   },
   {
    "calc": "ich",
    "label": "ICH Score và thể tích ABC/2 — nhánh nhu mô",
    "asks": "Khối máu lớn đến đâu, và độ nặng ban đầu xếp vào đâu để ê-kíp nói cùng một ngôn ngữ?",
    "note": "Thể tích từ 30 mL, máu não thất, dưới lều và tuổi từ 80 mỗi thứ 1 điểm, cộng GCS 0–2. ABC/2 ước lượng quá cao với khối máu không đều, nên thể tích sát ngưỡng 30 không phải ranh giới thật. Số tiên lượng gốc từ 2001, bị ảnh hưởng bởi rút lui điều trị sớm; điểm để chuẩn hóa trao đổi, không để gợi ý ngừng chăm sóc."
   },
   {
    "calc": null,
    "label": "Việc sửa được trong giờ đầu",
    "asks": "Huyết áp, thuốc chống đông và lan rộng khối máu còn can thiệp được gì?",
    "note": "Đây là bước có bằng chứng hành động rõ nhất, và nó không nằm trong thang nào. AHA/ASA 2022 coi hạ huyết áp tâm thu về quanh 140, giữ 130–150 mmHg là hợp lý ở xuất huyết nhẹ–vừa đến sớm với huyết áp 150–220, tránh xuống dưới 130. Đảo ngược chống đông và hội chẩn ngoại thần kinh đi cùng lúc, không chờ chấm điểm."
   },
   {
    "calc": "wfns",
    "label": "WFNS — nhánh dưới nhện",
    "asks": "Độ lâm sàng lúc nhập viện là bao nhiêu theo GCS và khiếm khuyết khu trú?",
    "note": "[[wfns|WFNS]] tái lập được hơn Hunt & Hess vì dựa trên GCS, nhưng cũng vì thế nó phụ thuộc hoàn toàn vào thời điểm chấm. GCS 15 kèm yếu cơ không có ô trong bảng gốc, và app nói thẳng thay vì ép vào một độ. Chấm lại sau hồi sức hoặc dẫn lưu, vì não úng thủy làm độ xấu đi tạm thời."
   },
   {
    "calc": "hunt_hess",
    "label": "Hunt & Hess — ngôn ngữ kinh điển, không phải phiếu bầu thứ hai",
    "asks": "Ê-kíp ngoại thần kinh đang dùng độ nào để trao đổi?",
    "note": "Giá trị chính của [[hunt_hess|Hunt & Hess]] là ngôn ngữ chung với tài liệu cũ, chứ không phải thông tin mới ngoài [[wfns|WFNS]]. Ranh giới các độ mơ hồ, đồng thuận chỉ vừa phải, nên app không in phần trăm tử vong vì số lưu hành chênh nhau dữ dội. Liệt dây sọ đơn độc vẫn là độ II, chi tiết hay bị chấm quá tay."
   },
   {
    "calc": null,
    "label": "Bịt phình mạch và những ngày sau",
    "asks": "Phình mạch đã được xử lý chưa, và nguy cơ thiếu máu não muộn ra sao?",
    "note": "AHA/ASA 2023 khuyến cáo xử lý phình mạch vỡ sớm nhất có thể, tốt nhất trong 24 giờ, vì chảy lại thường chí mạng; kẹp hay nút mạch phụ thuộc giải phẫu. Lượng máu trên CT, thường mô tả bằng Fisher sửa đổi mà app chưa có, dự báo co thắt mạch tốt hơn độ lâm sàng. Nimodipine và theo dõi thiếu máu muộn kéo dài nhiều ngày sau đó."
   },
   {
    "calc": "mrs",
    "label": "mRS nền và mục tiêu chăm sóc",
    "asks": "Người này sống ra sao trước biến cố, và kết cục nào là chấp nhận được với họ?",
    "note": "[[mrs|mRS]] nền cùng mong muốn đã biết của người bệnh là bối cảnh duy nhất làm điểm tiên lượng có ý nghĩa. Khuyến cáo nhấn mạnh không rút lui điều trị tích cực quá sớm chỉ dựa trên điểm số, vì đó chính là cơ chế tự ứng nghiệm. Nói bằng khoảng không chắc chắn và mốc đánh giá lại trung thực hơn đọc phần trăm của đoàn hệ 2001."
   }
  ],
  "shared": "Ý thức là trục chung của cả chuỗi: [[gcs|GCS]] cho tới 2 trong 6 điểm của [[ich|ICH Score]], quyết định gần như toàn bộ [[wfns|WFNS]], và nằm ẩn trong mô tả từng độ của [[hunt_hess|Hunt & Hess]]. Vì vậy một GCS chấm lúc đang co giật, an thần hay não úng thủy chưa dẫn lưu sẽ làm hỏng cả ba thang cùng lúc, và ba thang cùng xấu khi đó chỉ là một lần chấm xấu được lặp lại. Máu não thất cũng xuất hiện ở cả hai nhánh với ý nghĩa khác nhau — điểm tiên lượng ở nhu mô, dấu hiệu nguy cơ co thắt và não úng thủy ở dưới nhện. Phần độc lập thật sự nằm ở thể tích khối máu, vị trí và giải phẫu phình mạch, tức là ở hình ảnh chứ không ở thang lâm sàng.",
  "conflicts": [
   {
    "case": "ICH Score 4 nhưng người bệnh 58 tuổi, GCS cải thiện sau khi kiểm soát huyết áp và hết an thần.",
    "think": "Điểm được xây từ ảnh chụp một thời điểm, còn diễn tiến sau hồi sức là thông tin đến sau và thường có giá trị hơn. Phần lớn số tiên lượng gốc đến từ đoàn hệ có rút lui điều trị sớm, nên dùng nó để rút lui tiếp là vòng tròn tự ứng nghiệm. Câu hỏi tiếp theo là khối máu có lan rộng trên CT lặp lại không, ý thức đi hướng nào trong 24–48 giờ đầu, và người bệnh từng bày tỏ mong muốn gì."
   },
   {
    "case": "WFNS I, tỉnh táo hoàn toàn, nhưng CT đầy máu khoang dưới nhện kèm máu não thất.",
    "think": "Độ lâm sàng nói về não hôm nay, còn lượng máu nói về nguy cơ co thắt mạch và thiếu máu não muộn trong tuần tới. Hai thứ không mâu thuẫn, chúng thuộc hai mốc thời gian khác nhau. Câu hỏi tiếp theo là phình mạch đã bịt chưa và kế hoạch theo dõi thần kinh, siêu âm Doppler xuyên sọ hay hình ảnh lặp lại ra sao, vì người tỉnh táo nhất vẫn có thể xấu đi vào ngày thứ bảy."
   },
   {
    "case": "Hunt & Hess IV lúc nhập viện, nhưng sau dẫn lưu não thất người bệnh tỉnh lại, làm theo lệnh.",
    "think": "Não úng thủy cấp làm ý thức sụp nhanh và cũng hồi phục nhanh khi được dẫn lưu, nên độ ban đầu mô tả một biến chứng sửa được chứ không mô tả tổn thương não cố định. Câu hỏi tiếp theo là độ sau hồi sức là bao nhiêu, vì đó mới là con số nên dùng khi bàn về xử lý phình mạch. Ghi rõ cả hai thời điểm trong hồ sơ thay vì lặng lẽ sửa số cũ."
   },
   {
    "case": "Khối máu tiểu não 18 mL, ICH Score không cao, nhưng người bệnh nôn nhiều và bắt đầu lơ mơ.",
    "think": "Thang cộng 1 điểm cho dưới lều rồi thôi, trong khi hố sau chật hẹp nên một khối máu vừa cũng chèn thân não và gây não úng thủy tắc nghẽn. Thể tích tuyệt đối có ý nghĩa rất khác nhau theo khoang chứa nó. Câu hỏi tiếp theo là hình ảnh có chèn ép thân não hay giãn não thất không và ngoại thần kinh đã xem chưa; đây là tình huống vị trí thắng điểm số một cách chính đáng."
   }
  ],
  "missing": [
   "Thuốc chống đông và kháng kết tập tiểu cầu đang dùng, liều cuối, chức năng thận và xét nghiệm đông máu để đảo ngược kịp.",
   "Fisher sửa đổi cho lượng máu dưới nhện, thứ dự báo co thắt mạch mà app chưa có thang nào đảm nhiệm.",
   "Giải phẫu phình mạch trên chụp mạch, yếu tố quyết định kẹp hay nút mạch hơn là độ lâm sàng.",
   "CT lặp lại để bắt lan rộng khối máu, não úng thủy và nhồi máu muộn.",
   "Áp lực nội sọ, natri, đường huyết và nhiệt độ trong những ngày sau, phần chăm sóc quyết định tổn thương thứ phát.",
   "Mong muốn đã biết của người bệnh và gia đình, cùng mốc thời gian đánh giá lại thay cho một quyết định vội trong đêm đầu."
  ],
  "refs": [
   "Greenberg SM và cộng sự. 2022 Guideline for the management of patients with spontaneous intracerebral hemorrhage. Stroke. 2022.",
   "Hoh BL và cộng sự. 2023 Guideline for the management of patients with aneurysmal subarachnoid hemorrhage. Stroke. 2023.",
   "Hemphill JC 3rd và cộng sự. The ICH score: a simple, reliable grading scale for intracerebral hemorrhage. Stroke. 2001.",
   "Drake CG. Report of World Federation of Neurological Surgeons Committee on a universal subarachnoid hemorrhage grading scale. J Neurosurg. 1988."
  ]
 },
 {
  "id": "nhiem-khuan",
  "title": "Nhiễm khuẩn nặng: nhận diện sớm, đếm suy cơ quan, rồi mới bàn mức theo dõi",
  "question": "Người bệnh nghi nhiễm khuẩn này đang xấu đi nhanh tới đâu, đã có rối loạn chức năng cơ quan chưa, và cần mức theo dõi, hồi sức nào ngay bây giờ?",
  "intro": "Ba câu hỏi đó không cùng một thang điểm. NEWS2 giỏi bắt tín hiệu sinh tồn xấu đi nhưng không nói nguyên nhân là nhiễm khuẩn; qSOFA chỉ là lời nhắc tiên lượng nhanh, độ nhạy thấp; còn SOFA mô tả suy cơ quan khi đã có xét nghiệm, nên thường đến sau quyết định xử trí đầu tiên. Chuỗi này giữ đúng thứ tự thời gian ấy, và đặt lactate, cấy máu cùng việc tìm ổ nhiễm khuẩn vào giữa, vì đó mới là những mảnh làm thay đổi xử trí. Không điểm số nào trong chuỗi tự nó quyết định nhập hồi sức tích cực hay ngừng chăm sóc.",
  "steps": [
   {
    "calc": null,
    "label": "Nghi nhiễm khuẩn và tìm ổ",
    "asks": "Có ổ nhiễm khuẩn khả dĩ nào, và có dấu hiệu cần kiểm soát ổ khẩn không?",
    "note": "Khám ổ phổi, bụng, tiết niệu, da mô mềm, đường mật và hệ thần kinh trung ương đi trước mọi thang điểm, vì NEWS2 hay SOFA đều mù về nguyên nhân. Câu hỏi về kiểm soát ổ, như áp xe hay tắc nghẽn, cũng không thang nào trả lời được."
   },
   {
    "calc": "news2",
    "label": "NEWS2 — tín hiệu xấu đi",
    "asks": "Sinh tồn đã lệch tới mức cần tăng tần suất theo dõi và gọi hỗ trợ chưa?",
    "note": "Sáu thông số sinh lý cộng điểm khi thở oxy cho một ngôn ngữ báo động chung, nhạy hơn qSOFA trong vai trò sàng lọc. Nhớ một thông số 3 điểm tự nó nâng mức đáp ứng dù tổng thấp, và thang SpO₂ 2 chỉ dành cho suy hô hấp tăng CO₂ đã xác nhận. SSC 2026 dùng NEWS2 thay qSOFA đơn độc để sàng lọc; 5–6 mới cần đánh giá trong 60 phút, từ 7 trong 30 phút. Từ 5 điểm không phải chẩn đoán nhiễm khuẩn huyết."
   },
   {
    "calc": "qsofa",
    "label": "qSOFA — lời nhắc, không phải sàng lọc",
    "asks": "Khi chưa có xét nghiệm, có dấu hiệu giường bệnh nào gợi tiên lượng xấu không?",
    "note": "Nhịp thở từ 22, ý thức thay đổi và huyết áp tâm thu không quá 100 mmHg. SSC 2026 khuyến cáo không dùng qSOFA đơn độc để sàng lọc vì nó bỏ sót khoảng một nửa số người ngoài hồi sức sau đó tử vong; qSOFA thấp không bao giờ là lý do để yên tâm."
   },
   {
    "calc": null,
    "label": "Lactate, cấy máu, xét nghiệm cơ quan",
    "asks": "Có giảm tưới máu mô không, tác nhân là gì, và cơ quan nào đã tổn thương?",
    "note": "Lactate, cấy máu trước kháng sinh khi không làm chậm điều trị, công thức máu, creatinine, bilirubin, đông máu và khí máu khi cần. Đây là bước ngoài app nhưng quyết định nhiều nhất: lactate nói về tưới máu mà huyết áp chưa lộ, còn cấy định hướng điều trị về sau. SSC 2026 không khuyên đuổi lactate về bình thường bằng dịch; đổ đầy mao mạch là một dấu hiệu tưới máu tại giường đi cùng lactate, tri giác và nước tiểu."
   },
   {
    "calc": "sofa",
    "label": "SOFA gốc 1996 — đếm suy cơ quan",
    "asks": "Đã có rối loạn chức năng cơ quan theo Sepsis-3 chưa, và ở hệ nào?",
    "note": "Tăng từ 2 điểm so với nền ở người nghi nhiễm khuẩn là mốc của Sepsis-3, nên giá trị nền quan trọng không kém con số hiện tại. SOFA-2 đã công bố năm 2025 nhưng chưa thay SOFA gốc trong định nghĩa, vì vậy đừng hoán đổi điểm giữa hai thang. SOFA gốc giữ vai trò định nghĩa Sepsis-3; app không còn tô màu tổng điểm vì bảng gốc không có dải màu."
   },
   {
    "calc": "sofa2",
    "label": "SOFA-2 — mô tả suy cơ quan hiện nay",
    "asks": "Suy cơ quan đang đi theo hướng nào qua các ngày hồi sức?",
    "note": "SOFA-2 nhìn thấy vận mạch ngoài bảng 1996, ECMO, thay thế thận và điều trị sảng, nên nó theo dõi quỹ đạo tốt hơn trong phòng hồi sức nay. Nó không thay [[sofa|SOFA gốc]] trong định nghĩa và không quy ra phần trăm tử vong. Kiểm tra norepinephrin theo base trước khi chọn mức tim mạch."
   },
   {
    "calc": "pf",
    "label": "P/F khi phổi là cơ quan nổi bật",
    "asks": "Oxy hóa xấu tới đâu so với lượng oxy đang phải cho?",
    "note": "Hữu ích khi viêm phổi hay ARDS chi phối bệnh cảnh, nhưng tỷ số một mình không chẩn đoán ARDS; còn cần khởi phát, hình ảnh và loại trừ suy tim. Nếu ổ là viêm phổi cộng đồng, [[curb65|CURB-65]] trả lời thêm câu hỏi nơi điều trị, còn [[abg|khí máu]] cho thêm pH và PaCO₂."
   },
   {
    "calc": null,
    "label": "Đáp ứng và chấm lại",
    "asks": "Sau xử trí ban đầu, quỹ đạo đang đi lên hay đi xuống?",
    "note": "Chấm lại NEWS2, đo lại lactate và nước tiểu, khám lại tri giác và tưới máu ngoại vi. Quyết định mức theo dõi dựa trên quỹ đạo, đáp ứng điều trị, bệnh nền và nguyện vọng người bệnh; điểm số không quyết định nhập hồi sức hay ngừng chăm sóc một mình. SSC 2026 không khuyên đuổi lactate về bình thường bằng dịch; đổ đầy mao mạch là một dấu hiệu tưới máu tại giường đi cùng lactate, tri giác và nước tiểu."
   }
  ],
  "shared": "Các thang này dùng chung rất nhiều biến, nên đừng đọc chúng như ba bằng chứng độc lập. SOFA đã chứa P/F ở phần hô hấp, MAP hoặc vận mạch ở phần tim mạch, [[gcs|GCS]] ở phần thần kinh và creatinine cùng nước tiểu ở phần thận; [[pf|P/F]] hay [[map|MAP]] tính riêng chỉ là phóng to một ô của SOFA. qSOFA về bản chất cũng nằm trong SOFA, vì ý thức và huyết áp đã có mặt ở đó, chỉ thêm nhịp thở. NEWS2 chia sẻ nhịp thở, huyết áp tâm thu và ý thức với qSOFA, và chia sẻ nhịp thở cùng tri giác với [[curb65|CURB-65]]. Khi cả ba cùng cao, phần lớn đó là một sinh lý xấu được đếm ba lần, không phải ba lần xác nhận.",
  "conflicts": [
   {
    "case": "qSOFA 1 nhưng NEWS2 cao nhờ sốt, mạch nhanh và cần oxy.",
    "think": "Bất đồng này dự đoán được: qSOFA không có nhiệt độ, mạch hay SpO₂, nên nó mù trước đúng những dấu hiệu sớm nhất. Câu hỏi tiếp theo không phải thang nào đúng, mà là lactate bao nhiêu, ổ ở đâu, và quỹ đạo sau xử trí ban đầu ra sao."
   },
   {
    "case": "SOFA cao chủ yếu vì creatinine, trong khi sinh tồn khá ổn.",
    "think": "Hãy hỏi creatinine nền trước khi kết luận suy cơ quan mới. Người bệnh thận mạn có thể mang sẵn điểm SOFA thận; Sepsis-3 tính mức tăng so với nền. [[kdigo_aki|KDIGO AKI]] giúp tách tổn thương thận cấp chồng lên mạn, nếu biết được nền và thời gian."
   },
   {
    "case": "NEWS2 thấp ở người cao tuổi dùng chẹn beta, không sốt, chỉ lú lẫn nhẹ.",
    "think": "Thuốc và tuổi làm cùn đáp ứng mạch và nhiệt độ, nên thang sinh tồn đánh giá thấp. Thay đổi tri giác mới ở người già tự nó đáng nặng hơn con số; lactate, xét nghiệm cơ quan và khám tìm ổ sẽ trả lời câu hỏi mà NEWS2 không thấy."
   },
   {
    "case": "SOFA thần kinh cao vì đang an thần hoặc vừa dùng thuốc giảm đau.",
    "think": "GCS khi an thần không phản ánh não, và app cũng cảnh báo điều này. Ghi rõ bối cảnh, cân nhắc GCS trước an thần nếu có, và đừng để một ô điểm nhân tạo kéo cả quyết định về mức chăm sóc đi theo."
   }
  ],
  "missing": [
   "Lactate và lactate lặp lại, cùng dấu hiệu tưới máu ngoại vi tại giường",
   "Cấy máu, cấy tại ổ và hình ảnh học để tìm, kiểm soát ổ nhiễm khuẩn",
   "Nước tiểu theo giờ, cân bằng dịch và đáp ứng với xử trí ban đầu",
   "Bệnh nền, suy giảm miễn dịch, thuốc đang dùng và creatinine nền để đọc SOFA đúng",
   "Nguyện vọng của người bệnh và gia đình về mức chăm sóc, cùng nguồn lực hồi sức thực có"
  ],
  "refs": [
   "Singer M và cộng sự. The Third International Consensus Definitions for Sepsis and Septic Shock (Sepsis-3). JAMA. 2016",
   "Surviving Sepsis Campaign 2026.",
   "Royal College of Physicians. National Early Warning Score (NEWS) 2. London: RCP; 2017",
   "Vincent JL và cộng sự. The SOFA score to describe organ dysfunction/failure. Intensive Care Med. 1996"
  ]
 },
 {
  "id": "than-man",
  "title": "Thận: mạn hay cấp, nguy cơ tới đâu, và con số nào dùng để chỉnh liều",
  "question": "Creatinine này phản ánh bệnh thận mạn, tổn thương cấp, hay cả hai, và từ đó cần theo dõi, chuyển chuyên khoa hay chỉnh liều thuốc thế nào?",
  "intro": "Một creatinine có thể sinh ra bốn con số khác nhau trong app, và chúng không thay nhau được. eGFR phân giai đoạn khi creatinine ổn định, ma trận KDIGO cần thêm albumin niệu mới nói được nguy cơ, KFRE ước tính nguy cơ suy thận ở nhóm đã khá nặng, còn CrCl tồn tại chủ yếu vì nhãn thuốc dùng nó. Khi creatinine đang động, cả eGFR lẫn CrCl đều mất nền tảng, và câu hỏi phải đổi sang KDIGO AKI. Thứ tự trong chuỗi vì vậy bắt đầu bằng tính ổn định, không bắt đầu bằng công thức.",
  "steps": [
   {
    "calc": null,
    "label": "Creatinine ổn định hay đang động",
    "asks": "Có creatinine nền không, thay đổi trong bao lâu, và có yếu tố cấp nào không?",
    "note": "Tìm kết quả cũ, hỏi mất nước, nhiễm khuẩn, thuốc mới, tắc nghẽn và lượng nước tiểu. Bước này quyết định nhánh đi tiếp: ổn định thì đi đường mạn, đang động thì [[kdigo_aki|KDIGO AKI]] là câu hỏi đúng, còn eGFR chỉ là số tạm."
   },
   {
    "calc": "egfr",
    "label": "eGFR CKD-EPI 2021",
    "asks": "Mức lọc ước tính ở trạng thái ổn định là bao nhiêu?",
    "note": "Công thức không hệ số chủng tộc, dùng creatinine, tuổi và giới. Nó lệch ở khối cơ cực trị, cắt cụt, thai kỳ hay thuốc chặn bài tiết creatinine; khi quyết định phụ thuộc độ chính xác, cystatin C đáng cân nhắc, nhưng app không tính được. Có cystatin C thì số chính là bản creatinine–cystatin, và một lần đo chỉ cho hạng GFR chứ chưa chẩn đoán bệnh thận mạn."
   },
   {
    "calc": null,
    "label": "uACR và mốc ba tháng",
    "asks": "Có albumin niệu không, bất thường đã kéo dài đủ lâu chưa, nguyên nhân là gì?",
    "note": "Bệnh thận mạn cần bất thường ít nhất ba tháng, nên một eGFR thấp trong đợt bệnh cấp chưa đủ gọi tên. uACR là nửa còn lại của phân loại và thường bị bỏ quên; siêu âm, cặn nước tiểu và bệnh sử trả lời phần nguyên nhân trong CGA."
   },
   {
    "calc": "kdigo_ckd",
    "label": "KDIGO G–A — nguy cơ tổng hợp",
    "asks": "Ô giao giữa mức lọc và albumin niệu đặt người bệnh ở mức nguy cơ nào?",
    "note": "Ma trận màu mới là thứ lên kế hoạch theo dõi được, vì cùng một eGFR, albumin niệu nặng đổi hẳn tiên lượng. A2 là uACR 3–30 và A3 trên 30 mg/mmol theo app; đừng đọc G một mình rồi yên tâm khi A chưa đo."
   },
   {
    "calc": "crcl",
    "label": "CrCl Cockcroft–Gault cho liều thuốc",
    "asks": "Nhãn của thuốc sắp kê yêu cầu con số nào, và con số ấy là bao nhiêu?",
    "note": "CrCl dùng cân nặng thực, nên cao giả ở béo phì hay phù, và không thay eGFR để chẩn đoán bệnh thận mạn. Giá trị của nó nằm ở chỗ nghiên cứu gốc và nhãn thuốc, nhất là chống đông, đã dùng đúng công thức này."
   },
   {
    "calc": "kfre",
    "label": "KFRE khi đã G3–G5",
    "asks": "Nguy cơ cần lọc máu hay ghép trong hai và năm năm có đủ cao để chuẩn bị chưa?",
    "note": "Mô hình bốn biến của Tangri hỗ trợ chuyển chuyên khoa và chuẩn bị thay thế thận, nhưng không thẩm định tốt cho G1–G2 hay tổn thương cấp. Hiệu chuẩn ngoài Bắc Mỹ không đồng nghĩa đã hiệu chuẩn cho Việt Nam, và tử vong cạnh tranh rất quan trọng ở người rất cao tuổi. Mốc KDIGO 2024: năm năm 3–5% có thể chuyển thận học, hai năm trên 10% đa ngành, hai năm trên 40% chuẩn bị thay thế thận; không mốc nào là lệnh lọc máu."
   },
   {
    "calc": "kdigo_aki",
    "label": "Khi creatinine động: KDIGO AKI",
    "asks": "Mức tăng và nước tiểu có đạt tiêu chí tổn thương thận cấp, giai đoạn nào không?",
    "note": "Thời gian là một phần tiêu chí: tăng ít nhất 26,5 µmol/L trong 48 giờ, hoặc từ 1,5 lần nền trong bảy ngày. Nền không chắc chắn là nguồn sai lớn nhất; [[fena|FENa]] chỉ hỗ trợ phân biệt trước thận khi bối cảnh chưa rõ và dễ bị lợi tiểu phá vỡ."
   }
  ],
  "shared": "Hầu như mọi con số ở đây đều sinh từ cùng một creatinine, nên sự đồng thuận giữa chúng không phải xác nhận độc lập. eGFR nằm sẵn trong ma trận KDIGO và trong KFRE, đồng thời cũng là biến của [[score2dm|SCORE2-Diabetes]] ở chuỗi tim mạch; creatinine đo sai hay đang động sẽ kéo tất cả lệch cùng chiều. CrCl chia sẻ creatinine, tuổi và giới với eGFR, chỉ khác ở cân nặng và dạng công thức, vì vậy hai con số gần nhau là điều bình thường chứ không phải bằng chứng nhân đôi. uACR mới là thông tin thật sự mới trong chuỗi, và đó là lý do nó đổi được ô nguy cơ.",
  "conflicts": [
   {
    "case": "eGFR thấp hơn CrCl rõ ở người béo, hoặc ngược lại ở người gầy ít cơ.",
    "think": "CrCl nhân thẳng với cân nặng thực nên phồng lên theo mỡ và phù, còn eGFR chuẩn hóa theo diện tích da và mù về khối cơ. Hãy hỏi quyết định cần con số nào: phân giai đoạn thì eGFR, nhãn thuốc yêu cầu Cockcroft–Gault thì CrCl, và khi liều rất nhạy, cân nhắc đo trực tiếp hay cystatin C."
   },
   {
    "case": "eGFR còn khá nhưng uACR ở mức A3.",
    "think": "Đây không phải mâu thuẫn mà là kiểu hình albumin niệu trội, hay gặp ở đái tháo đường và bệnh cầu thận. Ma trận KDIGO sẽ đặt nguy cơ cao hơn cảm giác từ eGFR một mình; câu hỏi tiếp theo là nguyên nhân, huyết áp và kiểm soát albumin niệu, không phải chờ eGFR giảm."
   },
   {
    "case": "KFRE năm năm cao ở người rất cao tuổi, nhiều bệnh nền.",
    "think": "KFRE ước tính suy thận, không trừ đủ khả năng tử vong trước khi tới lọc máu ở từng cá thể. Con số nên mở cuộc trò chuyện về mục tiêu chăm sóc và chuẩn bị, thay vì tự nó ấn định tạo đường vào mạch máu."
   },
   {
    "case": "Creatinine tăng gấp đôi nhưng eGFR in ra vẫn trông không quá thấp.",
    "think": "Khi creatinine đang tăng, eGFR luôn đánh giá cao mức lọc thật vì creatinine chưa kịp cân bằng. Đọc theo [[kdigo_aki|KDIGO AKI]] và nước tiểu, chỉnh liều thuốc thận trọng theo quỹ đạo, rồi chấm lại eGFR khi đã ổn định."
   }
  ],
  "missing": [
   "Creatinine nền và chuỗi kết quả cũ, thứ quyết định cả AKI lẫn tính mạn",
   "uACR đo đúng cách, cặn nước tiểu, siêu âm thận và nguyên nhân bệnh thận",
   "Kali, bicarbonate, canxi phosphat, hemoglobin và huyết áp để thấy biến chứng",
   "Danh mục thuốc đang dùng, gồm thuốc độc thận và thuốc chặn bài tiết creatinine",
   "Cystatin C khi khối cơ cực trị, cùng nguyện vọng về thay thế thận ở giai đoạn muộn"
  ],
  "refs": [
   "KDIGO. Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease. Kidney Int. 2024",
   "KDIGO. Clinical Practice Guideline for Acute Kidney Injury. Kidney Int Suppl. 2012",
   "Inker LA và cộng sự. New Creatinine- and Cystatin C–Based Equations to Estimate GFR. N Engl J Med. 2021",
   "Tangri N và cộng sự. A predictive model for progression of chronic kidney disease to kidney failure. JAMA. 2011"
  ]
 },
 {
  "id": "copd-viem-phoi",
  "title": "COPD và viêm phổi: hai nhịp quyết định trong cùng một người bệnh",
  "question": "Ở phòng khám, người bệnh COPD này thuộc nhóm điều trị duy trì nào; và khi khó thở cấp, đây là đợt cấp, viêm phổi, hay cả hai, cần điều trị ở đâu?",
  "intro": "Chuỗi này cố ý chạy hai nhịp rất khác nhau. Nhịp chậm của COPD ổn định hỏi về triệu chứng, đợt cấp trong năm qua và tiên lượng dài hạn, tính bằng tuần và tháng. Nhịp nhanh của khó thở cấp hỏi về oxy hóa, toan máu và nơi điều trị, tính bằng phút và giờ. Lỗi thường gặp là mang thang của nhịp này sang quyết định nhịp kia, chẳng hạn dùng CAAT trong cấp cứu hay dùng CURB-65 cho đợt cấp không viêm phổi. Màn hình suy hô hấp cấp nay là danh sách khí máu và dấu hiệu theo 1493/QĐ-BYT 2015, không phân độ tự động, nên nó cũng không đứng làm mắt xích quyết định.",
  "steps": [
   {
    "calc": null,
    "label": "Hô hấp ký xác nhận chẩn đoán",
    "asks": "Có thật là COPD không, và mức giới hạn luồng khí bao nhiêu?",
    "note": "Cần FEV₁/FVC sau giãn phế quản dưới 0,7 cùng bối cảnh lâm sàng; FEV₁ phần trăm dự đoán một mình không chẩn đoán được. Không có bước này, mọi nhóm GOLD phía sau đều treo trên một giả định chưa kiểm chứng, nhất là khi hen còn trong chẩn đoán phân biệt."
   },
   {
    "calc": "mmrc",
    "label": "mMRC — khó thở theo hoạt động",
    "asks": "Khó thở đã cắt mất hoạt động hằng ngày tới đâu?",
    "note": "Một câu hỏi, năm độ, mốc từ 2 thường xem là nhiều triệu chứng. Nó chỉ đo khó thở, nên bệnh tim, thiếu máu hay thể lực kém đều đẩy điểm lên; [[nyha|NYHA]] hỏi câu gần giống cho suy tim và dễ bị nhầm nguồn gốc triệu chứng."
   },
   {
    "calc": "cat",
    "label": "CAAT — gánh nặng tổng thể",
    "asks": "Ngoài khó thở, ho đờm, giấc ngủ và năng lượng đang nặng thế nào?",
    "note": "Tám mục, tổng 0–40, mốc từ 10 là nhiều triệu chứng trong GOLD. CAAT thấy những thứ mMRC mù, nhưng cũng tăng theo bệnh đồng mắc và tâm trạng, nên điểm cao là lời mời hỏi thêm chứ không tự nó đổi thuốc hít."
   },
   {
    "calc": "gold",
    "label": "GOLD ABE — nhóm điều trị duy trì",
    "asks": "Triệu chứng và tiền sử đợt cấp đặt người bệnh vào nhóm A, B hay E?",
    "note": "GOLD 2026 chính thức, cũng là logic trong app: một đợt cấp vừa hoặc nặng đã là nhóm E, A/B chỉ khi không có đợt cấp; CAAT quyết định triệu chứng khi bất đồng với mMRC, và ABE không chấm lại mỗi lần tái khám. Bộ Y tế 2023 vẫn là ABCD."
   },
   {
    "calc": "bode",
    "label": "BODE khi cần tiên lượng",
    "asks": "Dinh dưỡng, tắc nghẽn, khó thở và khả năng gắng sức cùng nói gì về sống còn?",
    "note": "Chỉ số đa chiều cần nghiệm pháp đi bộ sáu phút chuẩn hóa, thứ nhiều phòng khám không có sẵn. Phần trăm sống còn từ đoàn hệ cũ không nên đọc như dự báo cá nhân trong điều trị hiện đại; BODE hợp để thấy xu hướng và nhu cầu phục hồi chức năng hơn."
   },
   {
    "calc": "news2",
    "label": "Nhịp nhanh: NEWS2 khi khó thở cấp",
    "asks": "Sinh tồn cấp tính có đòi tăng mức theo dõi ngay không?",
    "note": "Đây là thang đầu tiên của nhịp cấp, không phải CAAT hay mMRC. Ở COPD, thang SpO₂ 2 chỉ dùng khi suy hô hấp tăng CO₂ đã xác nhận và có mục tiêu 88–92%; chẩn đoán COPD một mình không tự động đổi thang."
   },
   {
    "calc": "curb65",
    "label": "CURB-65 chỉ khi là viêm phổi",
    "asks": "Nếu có viêm phổi mắc phải cộng đồng, nguy cơ và nơi điều trị ra sao?",
    "note": "Năm mục gồm lú lẫn, urea trên 7 mmol/L, nhịp thở từ 30, huyết áp thấp và tuổi từ 65. Thang không xét giảm oxy, bệnh đồng mắc hay hoàn cảnh xã hội, và không được mượn cho đợt cấp COPD không có thâm nhiễm. ICU xét theo tiêu chí viêm phổi nặng ATS (1 chính hoặc ≥3 phụ); ATS/IDSA 2019 ưu tiên PSI cho nhập viện, NICE NG250 2025 giữ CURB-65."
   },
   {
    "calc": "abg",
    "label": "Khí máu — toan và CO₂",
    "asks": "Có toan hô hấp, tăng CO₂ cấp trên mạn, hay giảm oxy nặng không?",
    "note": "Khí máu là bước quyết định của nhịp cấp mà không thang sinh tồn thay được, vì SpO₂ không nói gì về PaCO₂ hay pH. [[pf|P/F]] chuẩn hóa thêm mức oxy hóa; bảng [[arf|suy hô hấp cấp]] trong app chưa xác minh nguồn, chỉ nên xem như lời nhắc dấu hiệu nặng."
   }
  ],
  "shared": "Ở nhịp chậm, BODE đã chứa mMRC và FEV₁, cộng thêm BMI và đi bộ sáu phút, nên BODE cao cùng mMRC cao phần lớn là cùng một khó thở được đếm lại. GOLD cũng dùng lại mMRC hoặc CAAT và FEV₁, chỉ thêm tiền sử đợt cấp, vốn là thông tin mới thật sự. Ở nhịp nhanh, CURB-65 và NEWS2 cùng dùng nhịp thở và tri giác, khác nhau chủ yếu ở urea, tuổi so với SpO₂, mạch và nhiệt độ. Khí máu là mảnh độc lập nhất của cả chuỗi, vì pH và PaCO₂ không suy ra được từ bất kỳ thang sinh tồn nào.",
  "conflicts": [
   {
    "case": "mMRC 1 nhưng CAAT 22, chủ yếu vì ho đờm, ngủ kém và kiệt sức.",
    "think": "Hai thang đo hai thứ khác nhau, nên bất đồng này có thông tin: khó thở khi gắng sức còn nhẹ nhưng gánh nặng sống chung với bệnh đã nặng. GOLD tính nhiều triệu chứng khi một trong hai chạm mốc; câu hỏi tiếp theo là viêm phế quản mạn, giãn phế quản, trào ngược, trầm cảm hay rối loạn giấc ngủ đi kèm."
   },
   {
    "case": "FEV₁ rất thấp nhưng triệu chứng ít và chưa đợt cấp nào.",
    "think": "Tắc nghẽn nặng không tự động đẩy lên nhóm E, vì ABE xếp theo triệu chứng và đợt cấp, còn GOLD 1–4 chỉ mô tả luồng khí. Người ít vận động có thể báo ít triệu chứng giả tạo; hỏi họ đã bỏ những hoạt động nào, và cân nhắc đi bộ sáu phút."
   },
   {
    "case": "CURB-65 thấp ở người trẻ viêm phổi nhưng SpO₂ giảm rõ.",
    "think": "CURB-65 không có biến oxy hóa và cộng điểm cho tuổi, nên người trẻ nặng dễ điểm thấp. Giảm oxy, thâm nhiễm nhiều thùy, khả năng uống thuốc và hoàn cảnh nhà ở phải được cân riêng; thang hỗ trợ quyết định nơi điều trị chứ không phủ quyết lâm sàng."
   },
   {
    "case": "Đợt cấp COPD, CURB-65 cao, nhưng phim không có thâm nhiễm.",
    "think": "Thang đang bị dùng ngoài quần thể của nó. Urea, nhịp thở và tuổi vẫn gợi người bệnh nặng, nhưng con số không còn mang ý nghĩa tiên lượng viêm phổi đã thẩm định. Quay về khí máu, NEWS2 và đáp ứng điều trị đợt cấp để quyết định mức chăm sóc."
   }
  ],
  "missing": [
   "Hô hấp ký sau giãn phế quản đạt chuẩn, và bạch cầu ái toan máu khi bàn thuốc duy trì",
   "Kỹ thuật hít, tuân thủ, hút thuốc, tiêm chủng và phục hồi chức năng hô hấp",
   "X-quang ngực để tách viêm phổi khỏi đợt cấp, cùng ECG và peptide lợi niệu khi nghi suy tim",
   "Khí máu lặp lại sau xử trí, đáp ứng với oxy có kiểm soát và hỗ trợ thông khí",
   "Hoàn cảnh nhà ở, khả năng uống thuốc và oxy tại nhà khi quyết định nơi điều trị"
  ],
  "refs": [
   "Global Initiative for Chronic Obstructive Lung Disease. GOLD Report 2025, đối chiếu thay đổi trong GOLD Report 2026",
   "Lim WS và cộng sự. Defining community acquired pneumonia severity on presentation to hospital. Thorax. 2003",
   "Celli BR và cộng sự. The body-mass index, airflow obstruction, dyspnea, and exercise capacity index. N Engl J Med. 2004",
   "Jones PW và cộng sự. Development and first validation of the COPD Assessment Test. Eur Respir J. 2009"
  ]
 },
 {
  "id": "nguy-co-tim-mach",
  "title": "Phòng ngừa: nguy cơ tim mạch, đái tháo đường và thận nhìn cùng một lúc",
  "question": "Người chưa có bệnh tim mạch này có nguy cơ mười năm tới đâu, và đái tháo đường hay bệnh thận có làm thay đổi hẳn cách đọc nguy cơ ấy không?",
  "intro": "Phòng ngừa hỏng nhất khi một phần trăm nguy cơ được đọc tách khỏi thận và chuyển hóa. SCORE2 dành cho người chưa có bệnh tim mạch, đái tháo đường hay bệnh thận mạn; có đái tháo đường thì mô hình đúng là SCORE2-Diabetes, còn bệnh thận nặng tự nó đã đẩy người bệnh ra khỏi cả hai mô hình. Cả hai đều hiệu chuẩn theo vùng châu Âu và không có vùng Việt Nam, nên con số tuyệt đối chỉ để tham khảo và so sánh tương đối. Chuỗi vì vậy sàng lọc chuyển hóa và đo thận trước, rồi mới chọn mô hình.",
  "steps": [
   {
    "calc": "bmi",
    "label": "BMI châu Á và vòng eo",
    "asks": "Thể trạng có gợi nguy cơ chuyển hóa ở ngưỡng người châu Á không?",
    "note": "App dùng ngưỡng châu Á 23, 25 và 30, thấp hơn ngưỡng quốc tế vì nguy cơ tăng sớm hơn. BMI không phân biệt cơ với mỡ, nên vòng eo vẫn cần đo riêng, nhất là ở người Việt gầy nhưng mỡ bụng nhiều."
   },
   {
    "calc": "findrisc",
    "label": "FINDRISC — ai cần xét nghiệm",
    "asks": "Không xâm lấn, nguy cơ đái tháo đường mười năm có đủ để xét nghiệm chưa?",
    "note": "Tám câu hỏi với ngưỡng BMI và vòng eo châu Á (ModAsian) làm mặc định cho Việt Nam, và không còn phần trăm Phần Lan. BMI từ 23 kèm yếu tố nguy cơ đã đủ lý do xét nghiệm, nên thang này xếp thứ tự ưu tiên chứ không gác cổng xét nghiệm."
   },
   {
    "calc": null,
    "label": "Huyết áp, lipid, glucose, HbA1c",
    "asks": "Đã có đái tháo đường, tăng huyết áp hay rối loạn lipid thật chưa?",
    "note": "Đây là bước phân nhánh của cả chuỗi: kết quả xét nghiệm quyết định SCORE2 hay SCORE2-Diabetes, hoặc không mô hình nào. [[glucose|Quy đổi glucose và HbA1c]] trong app hỗ trợ diễn giải, nhưng chẩn đoán vẫn theo tiêu chí xét nghiệm chuẩn."
   },
   {
    "calc": "egfr",
    "label": "eGFR kèm uACR",
    "asks": "Thận đã bị tổn thương tới mức tự nó định lại nguy cơ chưa?",
    "note": "Đo cả eGFR và albumin niệu, vì bệnh thận mạn loại người bệnh khỏi SCORE2 thường và tổn thương cơ quan đích nặng cũng loại khỏi SCORE2-Diabetes. [[kdigo_ckd|Ma trận KDIGO G–A]] cho thấy mức nặng mà một eGFR đơn độc dễ che mất."
   },
   {
    "calc": "score2",
    "label": "SCORE2 khi chưa đái tháo đường, thận ổn",
    "asks": "Nguy cơ biến cố tim mạch mười năm ở người 40–89 tuổi khỏe mạnh là bao nhiêu?",
    "note": "Mô hình theo giới, tuổi, hút thuốc, huyết áp tâm thu và cholesterol, có nguy cơ cạnh tranh; từ 70 tuổi dùng SCORE2-OP. Không có vùng hiệu chuẩn Việt Nam, nên hãy dùng con số để xếp mức và trò chuyện, đừng coi phần trăm là tiên đoán chính xác. Vùng Cao là mặc định theo khuyến cáo lipid Việt Nam 2024, không phải hiệu chuẩn Việt Nam; mục tiêu LDL-C và ngưỡng bắt đầu thuốc của ESC/EAS 2025 là hai con số khác nhau."
   },
   {
    "calc": "score2dm",
    "label": "SCORE2-Diabetes khi đã đái tháo đường típ 2",
    "asks": "Tuổi chẩn đoán, HbA1c và eGFR làm nguy cơ mười năm thay đổi thế nào?",
    "note": "Dành cho tuổi 40–69 chưa có bệnh tim mạch xơ vữa hay tổn thương cơ quan đích nặng. Tổn thương cơ quan đích của ESC rộng hơn hai ví dụ trong app, nên hãy kiểm tra võng mạc, albumin niệu và bệnh mạch nhỏ trước khi tin mô hình."
   },
   {
    "calc": null,
    "label": "Yếu tố mô hình không thấy",
    "asks": "Điều gì ngoài công thức sẽ đổi cường độ phòng ngừa?",
    "note": "Hút thuốc chi tiết, tiền sử gia đình sớm, viêm mạn, thai kỳ từng tiền sản giật, hoàn cảnh kinh tế xã hội và nguyện vọng người bệnh. Lưu ý [[framingham|Framingham]] trong app là tiêu chuẩn chẩn đoán suy tim, không phải thang nguy cơ tim mạch, nên đừng gọi nó vào chuỗi này."
   }
  ],
  "shared": "SCORE2 và SCORE2-Diabetes là họ hàng gần, không phải hai ý kiến độc lập: bản đái tháo đường mở rộng đúng khung tuổi, giới, hút thuốc, huyết áp và cholesterol của SCORE2, rồi thêm tuổi chẩn đoán, HbA1c và eGFR. eGFR vì vậy nằm sẵn trong SCORE2-Diabetes, và thận xấu đi sẽ tự đẩy nguy cơ tim mạch lên trong cùng con số. BMI lại là biến của FINDRISC, nên hai bước đầu cũng chia sẻ thông tin. Thông tin thật sự mới trong chuỗi đến từ xét nghiệm và uACR, chứ không từ việc chấm thêm một mô hình nữa.",
  "conflicts": [
   {
    "case": "FINDRISC thấp ở người Việt gầy, nhưng vòng eo lớn và mẹ đái tháo đường.",
    "think": "Ngưỡng ModAsian nay đã nhìn thấy thể trạng này, nhưng thang vẫn không hỏi đái tháo đường thai kỳ, buồng trứng đa nang hay thuốc gây tăng glucose. Cứ xét nghiệm glucose hay HbA1c; xét nghiệm rẻ hơn nhiều so với một chẩn đoán bị trì hoãn mười năm."
   },
   {
    "case": "SCORE2 thấp ở người trẻ hút thuốc, cholesterol rất cao.",
    "think": "Tuổi chi phối nguy cơ mười năm, nên người trẻ gần như luôn trông an toàn trong cửa sổ ngắn. Câu hỏi đúng là nguy cơ trọn đời và khả năng tăng cholesterol gia đình; rối loạn lipid di truyền vốn đã nằm ngoài quần thể của SCORE2."
   },
   {
    "case": "SCORE2-Diabetes vừa phải nhưng uACR ở mức nặng.",
    "think": "Mô hình chứa eGFR chứ không chứa albumin niệu, nên nó mù trước đúng dấu hiệu tổn thương cơ quan đích này. Kiểm tra xem người bệnh còn thuộc quần thể của mô hình không, vì tổn thương nặng có thể đã đưa họ sang nhóm nguy cơ rất cao theo ESC."
   },
   {
    "case": "Hai vùng hiệu chuẩn châu Âu cho hai phần trăm khác nhau rõ.",
    "think": "Đó là lời nhắc rằng con số tuyệt đối phụ thuộc dân số nền, mà Việt Nam không có vùng riêng. Chọn một vùng nhất quán để theo dõi, ghi rõ giả định, và dựa quyết định nhiều hơn vào các yếu tố sửa được cùng mức nguy cơ tương đối."
   }
  ],
  "missing": [
   "Huyết áp đo chuẩn và lặp lại, lipid đầy đủ, glucose và HbA1c chẩn đoán",
   "uACR, soi đáy mắt và đánh giá tổn thương cơ quan đích ngoài eGFR",
   "Tiền sử gia đình sớm, hút thuốc, rượu, vận động và khả năng chi trả thuốc dài hạn",
   "Hình ảnh xơ vữa dưới lâm sàng khi quyết định thật sự còn treo ở ranh giới",
   "Nguyện vọng của người bệnh về thuốc phòng ngừa dài hạn và tác dụng phụ chấp nhận được"
  ],
  "refs": [
   "SCORE2 Working Group. SCORE2 risk prediction algorithms. Eur Heart J. 2021",
   "SCORE2-Diabetes Working Group. SCORE2-Diabetes. Eur Heart J. 2023",
   "Lindström J, Tuomilehto J. The diabetes risk score. Diabetes Care. 2003",
   "KDIGO. Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease. Kidney Int. 2024"
  ]
 },
 {
  "id": "toan-kiem-dien-giai",
  "title": "Toan kiềm, điện giải và cấp cứu tăng glucose: đọc con số theo đúng thứ tự",
  "question": "Rối loạn nguyên phát là gì, đã bù đúng mức chưa, và trong tăng glucose nặng thì natri, áp lực thẩm thấu cùng nước tự do đang nói điều gì?",
  "intro": "Xét nghiệm điện giải dễ bị đọc từng ô riêng lẻ, trong khi ý nghĩa nằm ở quan hệ giữa chúng. pH gần bình thường có thể che hai rối loạn ngược nhau, natri thấp trong tăng glucose nặng thường là pha loãng chứ không phải thiếu natri, và canxi thấp kèm albumin thấp chưa chắc là hạ canxi thật. Chuỗi này đi từ khí máu tới anion gap, rồi mới tới các hiệu chỉnh, vì hiệu chỉnh chỉ có nghĩa khi đã biết rối loạn nguyên phát. Kali, thứ app không tính, lại là con số nguy hiểm nhất trong phòng.",
  "steps": [
   {
    "calc": null,
    "label": "Kali, glucose, ceton, lâm sàng",
    "asks": "Có gì đe dọa tính mạng ngay, và bối cảnh là DKA, HHS hay chuyện khác?",
    "note": "Kali và điện tâm đồ đi trước mọi hiệu chỉnh đẹp đẽ, vì kali trong toan máu thường trông cao hơn dự trữ thật. Ceton máu hay niệu, tri giác, mất nước và yếu tố khởi phát như nhiễm khuẩn sẽ định hướng toàn bộ phần còn lại."
   },
   {
    "calc": "abg",
    "label": "Khí máu — nguyên phát và bù trừ",
    "asks": "Rối loạn nguyên phát là gì, bù có đúng kỳ vọng không, có rối loạn hỗn hợp không?",
    "note": "App kiểm tra nhất quán, tính bù trừ kỳ vọng, anion gap và oxy hóa theo cách tiếp cận sinh lý của Berend. Bù cần thời gian nên lệch sớm chưa chắc là hỗn hợp, và dung sai quanh dự đoán là lựa chọn kỹ thuật của app, không phải ngưỡng gốc."
   },
   {
    "calc": "osm_ag",
    "label": "Anion gap và áp lực thẩm thấu",
    "asks": "Toan chuyển hóa có gap cao không, và trương lực hiệu quả tới đâu?",
    "note": "Gap hiệu chỉnh albumin; thẩm thấu hiệu quả không tính urea mới đo trương lực. Tăng thẩm thấu theo ADA/EASD 2024 là hiệu quả trên 300 hoặc toàn phần trên 320 mOsm/kg, và app chỉ nói đạt hay chưa đạt tiêu chí thẩm thấu của HHS — ceton máu cùng khí máu mới phân DKA, HHS hay thể hỗn hợp. Khoảng tham chiếu của gap phụ thuộc máy xét nghiệm."
   },
   {
    "calc": "corr_na",
    "label": "Natri hiệu chỉnh theo glucose",
    "asks": "Khi glucose về gần bình thường, natri sẽ lộ ra là bao nhiêu?",
    "note": "Katz cộng 1,6 còn Hillier cộng 2,4 cho mỗi 5,55 mmol/L glucose vượt mốc, nên ở glucose rất cao hai hệ số lệch nhau đáng kể. Đây là ước tính kinh nghiệm để hiểu trương lực, không phải natri đo được và không tự quyết tốc độ truyền."
   },
   {
    "calc": "fwd",
    "label": "Thiếu nước tự do khi tăng natri",
    "asks": "Lượng nước tự do còn thiếu khoảng bao nhiêu, và hạ nhanh tới đâu là an toàn?",
    "note": "Ước tính từ nước toàn phần và natri mục tiêu, nhưng không gồm mất nước đang tiếp diễn hay natri trong dịch đang truyền. Tốc độ hạ an toàn phụ thuộc tăng natri cấp hay mạn; đo natri lặp lại quan trọng hơn độ chính xác của phép tính ban đầu. Hỏi cấp hay mạn trước: mạn giữ trần thận trọng, cấp trong 24–48 giờ cần giám sát chuyên khoa thay vì một tốc độ tự động."
   },
   {
    "calc": "corr_ca",
    "label": "Canxi hiệu chỉnh albumin",
    "asks": "Canxi thấp này là thật, hay chỉ vì albumin thấp?",
    "note": "Cộng 0,02 mmol/L cho mỗi g/L albumin dưới 40. Hiệu chỉnh thường sai ở bệnh thận mạn, bệnh nặng, rối loạn pH hay paraprotein, đúng những người ta hay tính nhất; quyết định quan trọng nên dựa vào canxi ion hóa. IOF/IFCC/EFLM 2026 khuyên không báo canxi hiệu chỉnh thường quy; quyết định phụ thuộc canxi thì đo canxi ion hóa."
   },
   {
    "calc": null,
    "label": "Đo lặp lại và tìm nguyên nhân",
    "asks": "Quỹ đạo có đi đúng hướng không, và nguyên nhân gốc đã xử lý chưa?",
    "note": "Chuỗi này phiên giải, không kê phác đồ: dịch, insulin và bù kali theo phác đồ địa phương và kết quả lặp lại. [[kdigo_aki|KDIGO AKI]] và [[news2|NEWS2]] giúp theo dõi thận và sinh tồn trong lúc điện giải đang được sửa."
   }
  ],
  "shared": "Anion gap xuất hiện cả trong khí máu lẫn trong [[osm_ag|anion gap và áp lực thẩm thấu]], từ cùng một natri, clorua và bicarbonate, nên hai màn hình khớp nhau không phải là xác nhận mà là cùng một phép trừ. Natri còn chạy xuyên suốt chuỗi: nó vào gap, vào áp lực thẩm thấu gấp đôi, là đối tượng của hiệu chỉnh theo glucose và là đầu vào của thiếu nước tự do, vì vậy một natri đo sai sẽ làm lệch mọi bước sau. Albumin cũng dùng chung cho gap hiệu chỉnh và canxi hiệu chỉnh. Glucose vừa nâng áp lực thẩm thấu vừa hạ natri đo được, và chính mối liên hệ đó là điều chuỗi muốn làm lộ ra.",
  "conflicts": [
   {
    "case": "Anion gap cao rõ nhưng pH gần bình thường.",
    "think": "Hãy nghĩ hai rối loạn ngược nhau trước khi nghĩ xét nghiệm sai: toan gap cao đi cùng kiềm chuyển hóa do nôn, hoặc kiềm hô hấp do tăng thông khí. Delta gap và delta ratio trong khí máu giúp kiểm tra giả thuyết này, còn lâm sàng sẽ cho biết nôn, lợi tiểu hay nhiễm khuẩn có mặt không."
   },
   {
    "case": "Natri đo thấp trong HHS, nhưng natri hiệu chỉnh lại cao.",
    "think": "Glucose kéo nước ra ngoài tế bào và pha loãng natri đo được, nên con số thấp che một tình trạng tăng trương lực. Khi glucose hạ, natri đo sẽ tự tăng; nếu nó không tăng như kỳ vọng, hãy xem lại lượng nước tự do đang vào."
   },
   {
    "case": "Bicarbonate thấp nhưng anion gap bình thường.",
    "think": "Đó là toan gap thường, hướng tới mất bicarbonate qua ruột, toan ống thận hay dịch clorua nhiều, khác hẳn toan ceton và toan lactic. Nhớ kiểm tra albumin trước, vì albumin thấp hạ gap và có thể giấu một gap cao thật sự."
   },
   {
    "case": "Canxi hiệu chỉnh bình thường nhưng người bệnh bệnh thận nặng có triệu chứng.",
    "think": "Công thức Payne kém tin cậy đúng ở bệnh thận, bệnh nặng và rối loạn pH. Triệu chứng thắng phép hiệu chỉnh; đo canxi ion hóa, kèm phosphat, magiê và PTH tùy bối cảnh, thay vì tranh luận với công thức."
   }
  ],
  "missing": [
   "Kali, magiê, phosphat và điện tâm đồ, những thứ quyết định an toàn tức thời",
   "Ceton, lactate, chức năng thận và khoảng trống áp lực thẩm thấu khi nghi độc chất",
   "Thuốc đang dùng, dịch đã truyền, nôn, tiêu chảy, lợi tiểu và lượng nước tiểu",
   "Canxi ion hóa khi quyết định phụ thuộc canxi, cùng PTH và vitamin D tùy bối cảnh",
   "Xét nghiệm lặp lại theo thời gian, vì quỹ đạo quan trọng hơn một bộ số đơn lẻ"
  ],
  "refs": [
   "Berend K, de Vries APJ, Gans ROB. Physiological Approach to Assessment of Acid-Base Disturbances. N Engl J Med. 2014",
   "Adrogué HJ, Madias NE. Hypernatremia. N Engl J Med. 2000",
   "Katz MA. Hyperglycemia-induced hyponatremia. N Engl J Med. 1973; Hillier TA và cộng sự. Am J Med. 1999",
   "American Diabetes Association. Standards of Care in Diabetes. Diabetes Care. 2026"
  ]
 }
];
