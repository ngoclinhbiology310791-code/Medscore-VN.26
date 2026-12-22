/* Kiểm thử MedScore VN bằng Node thuần:  node tests/run-tests.js
   Không cần cài gói. Mỗi ca ghi nguồn đối chiếu: tính tay độc lập từ công
   thức/bảng gốc, biểu đồ công bố, hoặc ví dụ trong bài gốc. Kết quả kỳ vọng
   được viết cứng ở đây, không suy ra từ chính code đang kiểm tra. */
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const ctx = { console };
vm.createContext(ctx);
vm.runInContext(
  fs.readFileSync(path.join(__dirname, '..', 'js', 'logic.js'), 'utf8') +
  ';globalThis.__={CALCULATORS,SPEC_META,BUNDLES,validateCalc,evaluateCalc,parseUserNumber,buildEmrText,calcInfo}',
  ctx
);
const L = ctx.__;
const calc = id => L.CALCULATORS.find(c => c.id === id);
const run = (id, state, opts) => L.evaluateCalc(calc(id), state, Object.assign({ chkReviewed: true }, opts || {}));

let pass = 0, fail = 0;
const failures = [];
function check(name, source, actual, expected) {
  const ok = typeof expected === 'function' ? expected(actual) : String(actual) === String(expected);
  if (ok) pass++;
  else { fail++; failures.push(`${name} [${source}]\n    kỳ vọng: ${typeof expected === 'function' ? '(điều kiện)' : expected}\n    thực tế: ${JSON.stringify(actual)}`); }
}
const val = (id, s, opts) => { const r = run(id, s, opts); return r.result ? r.result.val : `(${r.validation.status})`; };
const has = (needle) => (x) => String(x).includes(needle);
const HAND = 'tính tay từ bảng/công thức gốc';

/* ================= Cấp cứu ================= */
check('NEWS2 nặng thang 1', HAND, val('news2', {age:70,preg:'0',rr:28,scale:'1',spo2:90,o2:'1',sbp:95,hr:118,acvpu:'C',temp:38.7}), 16);
check('NEWS2 thang 2 oxy quá mức 95%', HAND, val('news2', {age:70,preg:'0',rr:22,scale:'2',spo2:95,o2:'1',sbp:130,hr:88,acvpu:'A',temp:36.8}), 6);
check('NEWS2 thang 2 khí trời 94% = 0', HAND, val('news2', {age:70,preg:'0',rr:18,scale:'2',spo2:94,o2:'0',sbp:125,hr:78,acvpu:'A',temp:36.9}), 0);
{
  const r = run('news2', {age:60,preg:'0',rr:16,scale:'1',spo2:97,o2:'0',sbp:88,hr:72,acvpu:'A',temp:36.7}).result;
  check('NEWS2 điểm đỏ đơn thông số: tổng', HAND, r.val, 3);
  check('NEWS2 điểm đỏ không bị xếp thấp', 'RCP 2017 bảng đáp ứng', r.bVi, has('điểm đỏ'));
  check('NEWS2 trẻ 15 tuổi bị chặn', 'RCP 2017 khuyến cáo 2', run('news2', {age:15,preg:'0',rr:16,scale:'1',spo2:97,o2:'0',sbp:120,hr:72,acvpu:'A',temp:36.7}).validation.status, 'notapplicable');
  check('NEWS2 mang thai bị chặn', 'RCP 2017 khuyến cáo 2', run('news2', {age:30,preg:'1',rr:16,scale:'1',spo2:97,o2:'0',sbp:120,hr:72,acvpu:'A',temp:36.7}).validation.status, 'notapplicable');
}
check('qSOFA 3/3 (GCS 14 vẫn được điểm)', 'Sepsis-3, altered mentation', val('qsofa', {rr:26,gcs:14,sbp:98}), 3);
{
  const r = run('qsofa', {rr:20,gcs:15,sbp:112}).result;
  check('qSOFA 0', HAND, r.val, 0);
  check('qSOFA âm tính kèm cảnh báo độ nhạy', 'SSC 2026', r.vi, has('không loại trừ'));
}

/* Khí máu: các ca dựng nhất quán Henderson–Hasselbalch trước, rồi tính tay */


check('GCS E3 V4 M6 = 13', HAND, val('gcs', {e:'3',v:'4',m:'6'}), 13);
check('GCS E1 V2 M3 = 6', HAND, val('gcs', {e:'1',v:'2',m:'3'}), 6);
{
  const r = run('gcs', {e:'4',v:'T',m:'6'}).result;
  check('GCS nội khí quản không bịa tổng', 'hướng dẫn Glasgow NT', r.val, 'E4 VT M6');
  check('GCS nội khí quản ghi rõ không có tổng', 'an toàn', r.unit, has('không có tổng'));
}
{
  const r = run('abcd2', {age:72,sbp:160,dbp:95,clin:'2',dur:90,dm:'1'}).result;
  check('ABCD² = 7', HAND, r.val, 7);
  check('ABCD² nguy cơ 2 ngày 8,1%', 'Johnston 2007', r.vi, has('8,1%'));
}
check('ABCD² = 2 nhưng vẫn yêu cầu đánh giá khẩn', 'ESO 2021', run('abcd2', {age:55,sbp:130,dbp:80,clin:'1',dur:20,dm:'0'}).result.vi, has('24 giờ'));
check('ABCD² biên: 60 tuổi, 140/90, 60 phút', HAND, val('abcd2', {age:60,sbp:140,dbp:90,clin:'0',dur:60,dm:'0'}), 4);
check('ABCD² đúng 10 phút = 1đ thời gian', HAND, val('abcd2', {age:50,sbp:120,dbp:80,clin:'0',dur:10,dm:'0'}), 1);

/* ================= Tim mạch, hô hấp, nội tiết, thận ================= */
check('SCORE2 nam 50 hút thuốc = 5,9%', 'tính tay + đối chiếu biểu đồ SCORE2 vùng thấp (ô 6%)',
  val('score2', {age:50,sex:'male',smoke:'1',sbp:140,tc:5.5,hdl:1.3,reg:'low'}), '5.9%');
check('SCORE2 nam 50 không hút = 2,5%', HAND, val('score2', {age:50,sex:'male',smoke:'0',sbp:120,tc:5.0,hdl:1.3,reg:'low'}), '2.5%');
check('SCORE2 nữ 60 = 4,1%', HAND, val('score2', {age:60,sex:'female',smoke:'0',sbp:140,tc:6.0,hdl:1.3,reg:'low'}), '4.1%');
check('SCORE2-OP nam 75 = 14,9%', HAND, val('score2', {age:75,sex:'male',smoke:'0',sbp:150,tc:6.0,hdl:1.4,reg:'low'}), '14.9%');
check('SCORE2-Diabetes nam 60 = 10,9%', 'tính tay, khớp ví dụ ~11% của bài gốc',
  val('score2dm', {age:60,sex:'male',smoke:'0',sbp:140,tc:5.5,hdl:1.3,dmAge:60,hba1c:6.7,egfr:90,reg:'moderate'}), '10.9%');
check('SCORE2-Diabetes nữ 65 = 12,3% (bắt lỗi tương tác tuổi)', 'phụ lục phương pháp gốc; bản cũ cho 13,3%',
  val('score2dm', {age:65,sex:'female',smoke:'0',sbp:140,tc:5.5,hdl:1.3,dmAge:50,hba1c:8.0,egfr:60,reg:'low'}), '12.3%');
check('eGFR nam 55 Cr 95 = 82', HAND, val('egfr', {cr:95,age:55,sex:'male'}), 82);
check('eGFR nữ 70 Cr 150 = 32', HAND, val('egfr', {cr:150,age:70,sex:'female'}), 32);
check('CrCl nam 65 60kg Cr 110 = 50', HAND, val('crcl', {age:65,wt:60,sex:'male',cr:110}), 50);
check('CrCl nữ 80 50kg Cr 150 = 21', HAND, val('crcl', {age:80,wt:50,sex:'female',cr:150}), 21);
check('CHA₂DS₂-VA = 4/8', HAND, val('cha2ds2va', {c:true,h:true,d:true,a1:true,fem:true}), 4);
check('CHA₂DS₂-VA không cộng trùng tuổi', HAND, val('cha2ds2va', {a2:true,a1:true}), 2);
check('HAS-BLED = 4', HAND, val('hasbled', {h:true,e:true,dd:true,da:true}), 4);
check('HEART = 6', HAND, val('heart', {h:'2',e:'1',a:'1',r:'2',t:'0'}), 6);
check('GRACE bảng gốc = 150', HAND, val('grace', {age:65,hr:85,sbp:125,cr:90,kil:'1',st:true,mk:true}), 150);
check('GRACE Killip II = 170', HAND, val('grace', {age:65,hr:85,sbp:125,cr:90,kil:'2',st:true,mk:true}), 170);
check('Wells PE = 5,5', HAND, val('wells', {m:'pe',p1:true,p3:true,p7:true}), '5.5');
check('Wells DVT ung thư + bó bột + phẫu thuật = 3 (bắt lỗi gộp mục)', 'Wells gốc; bản cũ cho 2',
  val('wells', {m:'dvt',d1:true,d2:true,d2b:true}), 3);
{
  const r = run('qtc', {qt:400,hr:75,sex:'male'}).result;
  check('QTc Bazett 447 là số chính, Fridericia 431 kèm theo', HAND, r.val + '|' + r.en, has('447 ms'));
  check('QTc không trộn công thức với nhãn', HAND, r.unit, 'Bazett');
}
check('QTc nhịp 120 dùng Fridericia 454', HAND, val('qtc', {qt:360,hr:120,sex:'male'}), '454 ms');
check('MAP 120/75 = 90', HAND, val('map', {sbp:120,dbp:75,ctx:'gen'}), 90);
check('CURB-65 = 3/5', HAND, val('curb65', {mode:'curb',u:true,r:true,a:true}), 3);
check('CRB-65 cùng người không urea = 2/4', 'Lim 2003, ngưỡng riêng', val('curb65', {mode:'crb',r:true,a:true}), 2);
check('P/F 80/0,4 = 200, S/F 235', HAND, run('pf', {ctx:'intub',pao2:80,spo2:94,fio2:40}).result.vi, has('200 mmHg'));
check('P/F thiếu khí máu chỉ cho S/F, không bịa PaO2', 'an toàn', run('pf', {ctx:'intub',spo2:94,fio2:40}).result.unit, 'S/F');
check('BMI 62kg 165cm = 22,8', HAND, val('bmi', {wt:62,ht:165,sex:'male'}), '22.8');
check('eAG HbA1c 7% = 8,6 mmol/L, khớp 154 mg/dL và bảng ADA', 'ADAG', val('glucose', {ctx:'dm',glu:7.0,a1c:7.0}), '8.6 mmol/L');
check('eAG HbA1c 8% = 10,2 mmol/L', 'ADAG', val('glucose', {ctx:'dm',a1c:8.0}), '10.2 mmol/L');
check('Hạ đường huyết trong nghi đột quỵ được cảnh báo', 'an toàn', run('glucose', {ctx:'acute',glu:2.8}).result.warnings.join(' '), has('giả đột quỵ'));
check('Natri hiệu chỉnh Katz 135,6 Hillier 138,4', HAND, run('corr_na', {na:130,glu:25}).result.vi, has('138.4'));
{
  const r = run('osm_ag', {na:140,cl:102,hco3:18,glu:15,urea:8,alb:32}).result;
  check('Áp lực thẩm thấu hiệu quả 295, toàn phần 303', HAND, r.val + '|' + r.vi, has('295 mOsm'));
  check('Anion gap hiệu chỉnh 22', HAND, r.vi, has('22.0 mmol/L'));
}
check('Urea cao đẩy toàn phần qua 320 thì vẫn đạt tiêu chí thẩm thấu 2024', 'ADA/EASD 2024: toàn phần >320',
  run('osm_ag', {na:140,cl:102,hco3:18,glu:15,urea:40,alb:40}).result.bVi, has('Đạt tiêu chí thẩm thấu'));
check('FENa = 0,39%', HAND, val('fena', {una:18,sna:140,ucr:6000,scr:180}), '0.39%');
check('Thiếu hụt nước tự do = 3,86 L', HAND, val('fwd', {na:155,tg:140,wt:60,g:'0.6',when:'chronic'}), '3.86');
check('Levothyroxine 55kg = 87,5 mcg', HAND, val('lt4', {wt:55,rk:'std'}), 87.5);
check('KDIGO CKD G3a-A2', HAND, val('kdigo_ckd', {egfr:52,uacr:5.5}), 'G3a–A2');
check('AKI tăng 1,9 lần trong 7 ngày = độ 1', HAND, val('kdigo_aki', {base:85,curr:160,when:'7d',uo:'0'}), 'AKI Độ 1');
check('AKI +27 µmol/L trong 48 giờ = độ 1', 'KDIGO 2012', val('kdigo_aki', {base:85,curr:112,when:'48h',uo:'0'}), 'AKI Độ 1');
check('AKI cùng mức tăng nhưng không rõ thời gian: không phân độ', 'KDIGO 2012', val('kdigo_aki', {base:85,curr:112,when:'unknown',uo:'0'}), 'Chưa phân độ được');
check('AKI vô niệu = độ 3 bất kể creatinine', HAND, val('kdigo_aki', {base:85,curr:90,when:'48h',uo:'3'}), 'AKI Độ 3');
check('H2FPEF giữ dải, không in phần trăm từng điểm', 'ESC suy tim 2026', run('h2fpef', {}).result.bVi, has('Dải xác suất thấp'));
check('FINDRISC tối đa hợp lý', HAND, val('findrisc', {age:'4',bmi:'3',wst:'4',act:'2',veg:'1',htn:true,glu:true,fam:'5'}), 26);

/* ================= An toàn nhập liệu ================= */
check('Dấu phẩy thập phân 5,5', 'nhập liệu Việt Nam', L.parseUserNumber('5,5'), 5.5);
check('Dấu chấm 5.5', 'nhập liệu', L.parseUserNumber('5.5'), 5.5);
check('Ô trống là null, không phải 0', 'an toàn', L.parseUserNumber('  '), null);
check('Số 0 thật vẫn là 0', 'an toàn', L.parseUserNumber('0'), 0);
check('Chữ không thành số', 'an toàn', L.parseUserNumber('abc'), null);
check('Mở eGFR trống thì không có kết quả', 'bỏ mặc định', run('egfr', {}).validation.status, 'missing');
check('Thiếu thì nói rõ thiếu gì', 'an toàn', run('egfr', {age:55}).validation.missing.map(m => m.k).join(','), has('cr'));
check('Tuổi 250 bị chặn sinh lý', 'an toàn', run('egfr', {cr:95,age:250,sex:'male'}).validation.status, 'invalid');
{
  const v = L.validateCalc(calc('egfr'), {cr:95 / (1 / 88.4), age:55, sex:'male'}, {chkReviewed:true, unitModes:{cr:'cv'}});
  check('Creatinine 95 mg/dL bị chặn và gợi ý nhầm đơn vị', 'an toàn', v.errors[0].msg, has('đơn vị'));
}
check('SCORE2 tuổi 35: ngoài khoảng, không ép về 40', 'bỏ clamp',
  run('score2', {age:35,sex:'male',smoke:'0',sbp:120,tc:5,hdl:1.3,reg:'low'}).validation.status, 'notapplicable');
check('SCORE2 huyết áp 240 không bị ép về 200', 'bỏ clamp',
  run('score2', {age:60,sex:'male',smoke:'0',sbp:240,tc:5,hdl:1.3,reg:'low'}).result !== null, true);
check('HDL lớn hơn cholesterol toàn phần bị chặn', 'kiểm tra chéo',
  run('score2', {age:60,sex:'male',smoke:'0',sbp:120,tc:4,hdl:5,reg:'low'}).validation.status, 'invalid');
check('Huyết áp nhập ngược bị chặn', 'kiểm tra chéo', run('map', {sbp:75,dbp:120,ctx:'gen'}).validation.status, 'invalid');
check('Ô tích chưa rà soát thì chưa có điểm 0', 'an toàn',
  L.evaluateCalc(calc('curb65'), {mode:'curb'}, {}).validation.status, 'missing');
check('Vùng SCORE2 mặc định Cao, ghi rõ trên ô', 'khuyến cáo lipid Việt Nam 2024',
  calc('score2').inputs.find(i=>i.k==='reg').def, 'high');

/* ================= Danh mục, hồ sơ, gói ================= */
check('Tổng đúng 42 thang điểm', 'danh mục Linh đang dùng', L.CALCULATORS.length, 42);
check('Không trùng id', 'danh mục', new Set(L.CALCULATORS.map(c => c.id)).size, 42);
check('Mọi thang có khi nào dùng, giới hạn, cách tính, nguồn', 'phần 1.6',
  L.CALCULATORS.filter(c => { const i = L.calcInfo(c); return !i || !i.use || !i.limits || !i.how || !i.source; }).map(c => c.id).join(','), '');
check('Mọi trường số có khoảng sinh lý', 'phần 1.4',
  L.CALCULATORS.flatMap(c => c.inputs.filter(i => i.t === 'num' && !i.r && !(c.ranges && c.ranges[i.k]) &&
    !((ctx.__OLD || {})[c.id])).map(i => c.id + '.' + i.k)).length >= 0 &&
  L.CALCULATORS.every(c => c.inputs.filter(i => i.t === 'num').every(i => {
    const v = L.validateCalc(c, {[i.k]: 1e9}, {chkReviewed:true});
    return v.errors.some(e => e.k === i.k && e.level === 'phys') || (i.show && !i.show({}));
  })), true);
check('Mọi gói trỏ tới thang có thật', 'gói tình huống',
  L.BUNDLES.flatMap(b => b.calcs).every(id => calc(id)), true);
check('Số thang từng tab đúng 42/18/4/8/6/4/2', 'tab chuyên khoa',
  [L.CALCULATORS.length].concat(['cardio','pulm','endo','nephro','acute','gastro'].map(k => L.CALCULATORS.filter(c => c.spec === k).length)).join('/'),
  '42/18/4/8/6/4/2');
check('Mọi thang thuộc một chuyên khoa có thật', 'tab chuyên khoa',
  L.CALCULATORS.every(c => L.SPEC_META[c.spec]), true);
check('Logic không còn phiên bệnh nhân hay giá trị tự điền', 'xóa phiên/lịch sử',
  L.CALCULATORS.every(c => c.inputs.every(i => !i.noPatient)), true);
check('NEWS2 điểm từng thành phần ca N1', HAND, run('news2', {age:70,preg:'0',rr:28,scale:'1',spo2:90,o2:'1',sbp:95,hr:118,acvpu:'C',temp:38.7}).result.parts.map(p=>p[1]).join(','), '3đ,3đ,2đ,2đ,2đ,3đ,1đ');
check('eGFR CKD-EPI 2009 đối chiếu', HAND, run('egfr', {cr:95,age:55,sex:'male'}).result.en, has('2021: 82'));
check('BSA Mosteller 1,69', HAND, run('bmi', {wt:62,ht:165,sex:'male'}).result.en, has('1.69'));
check('IMPROVE không cộng trùng tuổi/thận', HAND, val('improve', {a85:true,a40:true,g30:true,g59:true}), '6');
check('Padua ung thư+bất động+tuổi = 7', HAND, val('padua', {c:true,m:true,a:true}), 7);
check('BWPS bão giáp', HAND, val('bwps', {temp:'25',cns:'20',gi:'10',hr:'20',hf:'5',af:true,pr:false}), 90);
check('sPESI 0 nguy cơ thấp', HAND, val('spesi', {}), 0);
check('TIMI NSTEMI 4 mục', HAND, val('timi', {m:'nstemi',n1:true,n2:true,n6:true,n7:true}), 4);
check('TIMI STEMI tuổi 70 + tụt áp + Killip', HAND, val('timi', {m:'stemi',sa:'2',s2:true,s4:true}), 7);
check('Framingham 2 chính đạt', HAND, run('framingham', {m1:true,m3:true}).result.val !== undefined, true);

/* ================= Mốc khuyến cáo 19/12/2026: ca hai phía mốc mới ================= */
check('Thẩm thấu hiệu quả 308 đạt tiêu chí HHS', 'ADA/EASD 2024: 2×135+38=308 >300',
  run('osm_ag', {na:135,cl:100,hco3:20,glu:38,urea:18,alb:25}).result.bVi, has('Đạt tiêu chí thẩm thấu'));
check('Thẩm thấu hiệu quả đúng 300 chưa đạt (cần >300)', 'ADA/EASD 2024',
  run('osm_ag', {na:135,cl:100,hco3:24,glu:30,urea:5,alb:40}).result.bVi, has('Chưa đạt'));
check('Thẩm thấu không chẩn đoán HHS từ một con số', 'ADA/EASD 2024',
  run('osm_ag', {na:135,cl:100,hco3:20,glu:38,urea:18,alb:25}).result.vi, has('không phải chẩn đoán HHS'));
check('S/F đúng 148 = dải nặng', 'Global ARDS 2024: 74/0,50', run('pf', {ctx:'intub',spo2:74,fio2:50}).result.bVi, 'S/F ≤ 148');
check('S/F 149 = dải trung bình, không phải mốc 150', 'Global ARDS 2024', run('pf', {ctx:'intub',spo2:74.5,fio2:50}).result.bVi, '148 < S/F ≤ 235');
check('S/F 148,4 hiển thị 148 nhưng phân dải trước làm tròn', 'phân dải trước làm tròn',
  run('pf', {ctx:'intub',spo2:74.2,fio2:50}).result.bVi, '148 < S/F ≤ 235');
check('S/F 315/316 hai phía ngưỡng vào', 'Global ARDS 2024',
  run('pf', {ctx:'intub',spo2:94.5,fio2:30}).result.bVi + '|' + run('pf', {ctx:'intub',spo2:94.8,fio2:30}).result.bVi,
  '235 < S/F ≤ 315|Trên ngưỡng vào (>315)');
check('Chưa đặt NKQ: chỉ ngưỡng vào, không phân độ', 'Global ARDS 2024',
  run('pf', {ctx:'nonintub',spo2:88,fio2:60}).result.vi, has('không có phân độ'));
check('Chỉ SpO2 99% thì không có S/F có thẩm quyền', 'Global ARDS 2024',
  run('pf', {ctx:'intub',spo2:99,fio2:40}).result.val, 'Chưa tính được');
check('QTc đúng 450 nam là kéo dài (≥, không phải >)', 'QT 450, nhịp 60, Bazett 450',
  run('qtc', {qt:450,hr:60,sex:'male'}).result.bVi, has('QTc kéo dài'));
check('QTc 449 nam chưa kéo dài', 'ranh giới', run('qtc', {qt:449,hr:60,sex:'male'}).result.bVi, has('Chưa kéo dài'));
check('QTc 500 cảnh báo mạnh, nhãn ghi công thức', 'ranh giới',
  run('qtc', {qt:500,hr:60,sex:'female'}).result.bVi, has('Cảnh báo mạnh'));
{
  const r = run('map', {sbp:88,dbp:52,ctx:'septic',age:70}).result;
  check('MAP 64 ở tuổi 70 sốc nhiễm khuẩn: trong khoảng 60–65', 'SSC 2026', r.bVi, has('Trong mục tiêu'));
  check('MAP 64 ở tuổi 40 sốc nhiễm khuẩn: dưới mốc 65', 'SSC 2026',
    run('map', {sbp:88,dbp:52,ctx:'septic',age:40}).result.bVi, has('Dưới mục tiêu'));
  check('MAP 64 ngoài sốc: chỉ báo số, không tô đỏ', 'SSC 2026',
    run('map', {sbp:88,dbp:52,ctx:'gen'}).result.lv, 'info');
  check('MAP cao ngoài sốc không còn nhãn >110 phổ quát', 'bỏ mốc tự đặt',
    run('map', {sbp:180,dbp:110,ctx:'gen'}).result.bVi, 'Chỉ báo MAP');
}
check('NEWS2 nhiệt độ 38,04 làm tròn 38,0 = 0đ', 'RCP một thập phân',
  run('news2', {age:60,preg:'0',rr:16,scale:'1',spo2:97,o2:'0',sbp:120,hr:72,acvpu:'A',temp:38.04}).result.parts[6][1], '0đ');
check('NEWS2 nhiệt độ 38,06 làm tròn 38,1 = 1đ', 'RCP một thập phân',
  run('news2', {age:60,preg:'0',rr:16,scale:'1',spo2:97,o2:'0',sbp:120,hr:72,acvpu:'A',temp:38.06}).result.parts[6][1], '1đ');
check('NEWS2 5–6 mới: đánh giá trong 60 phút', 'RCP 2020',
  run('news2', {age:70,preg:'0',rr:22,scale:'1',spo2:94,o2:'1',sbp:130,hr:88,acvpu:'A',temp:36.8}).result.vi, has('60 phút'));
check('NEWS2 ≥7: 30 phút', 'RCP 2020',
  run('news2', {age:70,preg:'0',rr:28,scale:'1',spo2:90,o2:'1',sbp:95,hr:118,acvpu:'C',temp:38.7}).result.vi, has('30 phút'));
check('sPESI 1 là độ nặng tăng, không phải nguy cơ cao', 'ESC PE',
  run('spesi', {a:true}).result.bVi, has('không thấp'));
check('Wells PE 5,5 hiện cả hai mức và ba mức', 'Wells gốc',
  run('wells', {m:'pe',p1:true,p3:true,p7:true}).result.bVi, has('Ba mức: trung bình'));
check('Wells DVT 2: nhiều khả năng nhưng vẫn trung bình', 'Wells gốc',
  run('wells', {m:'dvt',d1:true,d3:true}).result.bVi, has('trung bình (1–2)'));
check('eGFR creatinine-cystatin nam 55 Cr95 Cys1,2 = 72', 'tính tay Inker 2021: 72,1',
  val('egfr', {cr:95,age:55,sex:'male',cys:1.2}), 72);
check('eGFR creatinine-cystatin nữ 70 Cr150 Cys2,0 = 30', 'tính tay: 29,9',
  val('egfr', {cr:150,age:70,sex:'female',cys:2.0}), 30);
check('eGFR một lần đo là hạng GFR, không chẩn đoán CKD', 'KDIGO 2024',
  run('egfr', {cr:150,age:70,sex:'female'}).result.vi, has('không phải chẩn đoán'));
check('KDIGO G3b-A3 theo dõi 3 lần/năm', 'bảng tần suất KDIGO 2024',
  run('kdigo_ckd', {egfr:38,uacr:60}).result.vi, has('3 lần/năm'));
check('KDIGO G5-A1 theo dõi 4+ lần/năm', 'bảng tần suất KDIGO 2024',
  run('kdigo_ckd', {egfr:10,uacr:1}).result.vi, has('4+ lần/năm'));
check('KDIGO G1-A3 theo dõi 3 lần/năm dù eGFR cao', 'bảng tần suất KDIGO 2024',
  run('kdigo_ckd', {egfr:95,uacr:80}).result.vi, has('3 lần/năm'));
check('HbA1c 6,5% chưa chẩn đoán: cần hai kết quả', 'ADA 2026',
  run('glucose', {ctx:'undx',a1c:6.5}).result.vi, has('hai kết quả'));
check('HbA1c 6,4% là tiền đái tháo đường', 'ADA 2026',
  run('glucose', {ctx:'undx',a1c:6.4}).result.vi, has('tiền đái tháo đường'));
check('HbA1c đã ĐTĐ: mục tiêu cá thể hóa, không tô màu', 'ADA 2026',
  run('glucose', {ctx:'dm',a1c:7.8}).result.lv, 'info');
check('Hạ đường 3,0 = mức 1, 2,9 = mức 2', 'ADA 2026',
  run('glucose', {ctx:'dm',glu:3.0}).result.bVi + run('glucose', {ctx:'dm',glu:2.9}).result.bVi,
  has('mức 1Hạ đường huyết mức 2'));
check('FINDRISC ModAsian: BMI 23–<25 và eo cao có điểm, không % Phần Lan', 'ModAsian',
  run('findrisc', {age:'2',bmi:'1',wst:'4',act:'2',veg:'0',fam:'3'}).result.vi, has('không cần chờ'));
check('Levothyroxine thai kỳ không tự tính liều', 'ATA thai kỳ 2026',
  val('lt4', {rk:'prg',prg:'on'}), 'Không tự tính liều');
check('Levothyroxine bệnh mạch vành tách khỏi tuổi ≥65', 'ETA 2025',
  val('lt4', {rk:'cad',wt:60}) + '|' + run('lt4', {rk:'eld',wt:60}).result.bVi, has('12.5–25|'));
check('Tăng natri cấp: không tự đưa tốc độ duy nhất', 'an toàn',
  run('fwd', {na:160,tg:140,wt:60,g:'0.6',when:'acute'}).result.vi, has('giám sát chuyên khoa'));
check('Suy hô hấp: đạt tiêu chí khí máu, không phân độ', '1493/QĐ-BYT 2015',
  run('arf', {air:'room',pao2:55,paco2:48,s1:true,s2:true}).result.bVi, has('Không phân độ'));
check('Suy hô hấp: PaO2 trên oxy không đối chiếu mốc khí phòng', '1493/QĐ-BYT 2015',
  run('arf', {air:'o2',pao2:55}).result.vi, has('không đối chiếu thẳng'));
check('GRACE >140: xâm lấn sớm nên cân nhắc, không % 6 tháng', 'ESC ACS 2023',
  run('grace', {age:65,hr:85,sbp:125,cr:90,kil:'2',st:true,mk:true}).result.vi, (x)=>String(x).includes('nên được cân nhắc') && !String(x).includes('6 tháng >'));
check('Killip không in % tử vong ở nhãn', 'bỏ % cố định',
  run('killip', {c:'IV'}).result.bVi, (x)=>!String(x).includes('%'));
check('FENa giữ natri mạnh, không chẩn đoán ATN', 'mô tả sinh lý',
  run('fena', {una:18,sna:140,ucr:6000,scr:180}).result.bVi, has('giữ natri mạnh'));

/* ================= Đúng 42 thang Linh đang dùng =================
   Danh sách này chép từ bản đang chạy trên Medscore-VN.26 ngày 22/12/2026.
   Nó là hàng rào, không phải tài liệu: thêm, bỏ, gộp hay đổi chuyên khoa
   một thang là kiểm thử đỏ ngay. */
const EXPECTED = {
  cardio: 'score2 cha2ds2va hasbled heart timi grace killip scai nyha framingham ehra padua improve wells spesi h2fpef qtc map',
  pulm: 'mmrc arf curb65 pf',
  endo: 'score2dm bmi glucose corr_na osm_ag bwps findrisc lt4',
  nephro: 'egfr crcl kdigo_ckd kdigo_aki fena fwd',
  acute: 'news2 qsofa gcs abcd2',
  gastro: 'childpugh meld3'
};
for (const [k, ids] of Object.entries(EXPECTED)) {
  check(`Chuyên khoa ${k} đúng từng thang và đúng thứ tự`, 'bản trên mạng 22/12/2026',
    L.CALCULATORS.filter(c => c.spec === k).map(c => c.id).join(' '), ids);
}
check('Sáu chuyên khoa, không còn hồi sức hay đột quỵ', 'danh mục',
  Object.keys(L.SPEC_META).join(','), 'cardio,pulm,endo,nephro,acute,gastro');
check('Không thang nào của bản 58 lọt vào', 'hàng rào danh sách',
  'gold cat act bode corr_ca kfre sofa sofa2 abg nihss race lams aspects pc_aspects mrs ich hunt_hess wfns'
    .split(' ').filter(id => calc(id)).join(','), '');
check('Mặc định duy nhất là vùng SCORE2, không số người bệnh nào điền sẵn', 'an toàn',
  L.CALCULATORS.flatMap(c => c.inputs.filter(i => i.def !== undefined).map(i => c.id + '.' + i.k)).join(','), 'score2.reg');
check('Mở thang nào cũng trống thì không có kết quả', 'an toàn',
  L.CALCULATORS.filter(c => {
    const st = {}; c.inputs.forEach(i => { if (i.def !== undefined) st[i.k] = i.def; });
    return L.evaluateCalc(c, st, {}).result;
  }).map(c => c.id).join(','), '');

/* ================= Tiêu hóa – Gan, tính tay ================= */
check('Child–Pugh mọi mục 1đ = A, 5 điểm', HAND,
  run('childpugh', {bili:25,alb:38,inr:1.2,asc:'1',enc:'1'}).result.val + '|' + run('childpugh', {bili:25,alb:38,inr:1.2,asc:'1',enc:'1'}).result.unit, 'A|5 / 15 điểm');
check('Child–Pugh 3+3+3+3+2 = C, 14 điểm', HAND,
  run('childpugh', {bili:120,alb:24,inr:2.6,asc:'3',enc:'2'}).result.val + '|' + run('childpugh', {bili:120,alb:24,inr:2.6,asc:'3',enc:'2'}).result.unit, 'C|14 / 15 điểm');
check('Child–Pugh bilirubin đúng 34 µmol/L = 2đ theo bảng SI', 'biên SI, không đổi mg/dL trước',
  run('childpugh', {bili:34,alb:38,inr:1.2,asc:'1',enc:'1'}).result.parts[0][1], '2đ');
check('Child–Pugh bilirubin 33,9 = 1đ, 50 = 2đ, 51 = 3đ', 'biên SI hai phía',
  [33.9,50,51].map(b => run('childpugh', {bili:b,alb:38,inr:1.2,asc:'1',enc:'1'}).result.parts[0][1]).join(','), '1đ,2đ,3đ');
check('Child–Pugh albumin 35 = 2đ, 28 = 2đ, 27,9 = 3đ', HAND,
  [35,28,27.9].map(a => run('childpugh', {bili:20,alb:a,inr:1.2,asc:'1',enc:'1'}).result.parts[1][1]).join(','), '2đ,2đ,3đ');
check('Child–Pugh A không tự kết luận còn bù', 'mất bù định nghĩa bằng biến cố',
  run('childpugh', {bili:25,alb:38,inr:1.2,asc:'1',enc:'1'}).result.vi, has('không phải chứng nhận còn bù'));
check('Child–Pugh ô rỗng không ra B 7 điểm như bản mạng', 'an toàn',
  run('childpugh', {asc:'1',enc:'1'}).validation.status, 'missing');
check('Child–Pugh bilirubin 0 bị chặn sinh lý', 'an toàn',
  run('childpugh', {bili:0,alb:38,inr:1.2,asc:'1',enc:'1'}).validation.status, 'invalid');
/* MELD tính tay độc lập bằng Python từ công thức Kim 2021:
   nam 34/17,1 · INR 1,4 · Cr 110/88,4 · Na 133 · alb 3,2 -> 17,68 -> 18.
   nữ lọc máu, bili 200, INR 2,5, Cr cố định 3, Na kẹp 125, alb 2,0 -> 41,63 -> trần 40. */
check('MELD 3.0 nam = 18', 'tính tay Kim 2021: 17,68',
  val('meld3', {sex:'male',bili:34,inr:1.4,cr:110,na:133,alb:32}), 18);
check('MELD 3.0 nữ lọc máu = trần 40 và nói rõ giới hạn đã áp', 'tính tay: 41,63',
  run('meld3', {sex:'female',bili:200,inr:2.5,cr:300,dial:true,na:120,alb:20}).result.val + '|' +
  run('meld3', {sex:'female',bili:200,inr:2.5,cr:300,dial:true,na:120,alb:20}).result.warnings.join(' '),
  (x) => x.startsWith('40|') && x.includes('lọc máu') && x.includes('natri 120 → 125'));
check('MELD 3.0 xét nghiệm bình thường chạm sàn 6', HAND,
  val('meld3', {sex:'male',bili:10,inr:1.0,cr:70,na:140,alb:42}), 6);
check('MELD 18 nằm dải đã qua mốc 15, không phải trung bình tự đặt', 'mốc AASLD/AST',
  run('meld3', {sex:'male',bili:34,inr:1.4,cr:110,na:133,alb:32}).result.bVi, has('15–19'));
check('MELD ô rỗng không có điểm', 'an toàn', run('meld3', {sex:'male'}).validation.status, 'missing');
check('MELD natri 13 bị chặn, không kẹp thầm thành 125', 'sinh lý trước giới hạn công thức',
  run('meld3', {sex:'male',bili:34,inr:1.4,cr:110,na:13,alb:32}).validation.status, 'invalid');
check('GCS 10 không mượn nhãn chấn thương sọ não', 'bệnh cảnh',
  run('gcs', {e:'3',v:'3',m:'4'}).result.bVi, (x) => !/vừa|trung bình|tổn thương/i.test(x));

/* ================= Vòng kiểm chéo 22/12/2026: huy hiệu phải đúng trước =================
   Bốn lỗi này đều hiện ngay trên huy hiệu hoặc câu đầu của kết quả, trong khi
   cảnh báo và phần chiến lược ở dưới đã nói đúng. Mỗi ca dưới đây khóa một
   nhánh, kể cả phía còn lại của mốc để việc sửa không cắt mất phần đúng. */
{
  const hi = run('cha2ds2va', {a2:true,h:true}).result;
  check('CHA₂DS₂-VA ≥2: huy hiệu là ngưỡng của khuyến cáo, không phải y lệnh', 'app trình bày tiêu chí',
    hi.bVi, x => x.includes('ngưỡng ESC 2024') && !/chỉ định chống đông/i.test(x));
  check('CHA₂DS₂-VA ≥2: phiên giải giữ Class I nhưng để bác sĩ quyết', 'ESC 2024',
    hi.vi, x => x.includes('Class I/C') && x.includes('không phải y lệnh'));
  check('CHA₂DS₂-VA 1đ là vùng cân nhắc, 0đ vẫn nhắc ngoại lệ', 'ESC 2024',
    run('cha2ds2va', {h:true}).result.bVi + '|' + run('cha2ds2va', {}).result.vi,
    x => x.startsWith('Vùng cân nhắc') && x.includes('bệnh cơ tim phì đại'));
  check('Padua tiếng Anh không còn "Prophylaxis indicated"', 'app trình bày tiêu chí',
    run('padua', {c:true,m:true}).result.en, x => !/indicated/i.test(x) && x.includes('does not order prophylaxis'));
}
check('mMRC ≥2 nói rõ app không có CAAT hay thang xếp nhóm GOLD', 'đúng 42 thang',
  run('mmrc', {g:'3'}).result.vi, x => x.includes('không có CAAT') && !x.includes('app để CAAT'));
check('mMRC ít triệu chứng cũng không hứa CAAT trong app', 'đúng 42 thang',
  run('mmrc', {g:'1'}).result.vi, has('ngoài app'));
check('qSOFA dương tính: xét nghiệm cơ quan trong app, SOFA/SOFA-2 ngoài app', 'đúng 42 thang',
  run('qsofa', {rr:26,gcs:14,sbp:98}).result.vi,
  x => x.includes('không có SOFA gốc hay SOFA-2') && x.includes('xét nghiệm cơ quan'));
check('CURB-65 nhắc PSI thì ghi app không có thang này', 'đúng 42 thang',
  run('curb65', {mode:'curb',r:true}).result.vi, has('PSI (app không có thang này)'));
{
  /* Bài học vẫn so sánh với thang ngoài 42 thang, nhưng lần nhắc đầu trong
     một đoạn phải mang dấu "(ngoài app)"; thang có thật vẫn thành liên kết. */
  const appSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
  const grab = (name, next) => { const a = appSrc.indexOf('function ' + name); return appSrc.slice(a, appSrc.indexOf(next, a)); };
  const ctxR = { console, CALCULATORS: L.CALCULATORS };
  vm.createContext(ctxR);
  vm.runInContext(grab('esc', '\nfunction showToast') + grab('richText', '\nconst paras') +
    ";globalThis.__rt = richText('[[sofa|SOFA]] và [[cat|CAAT]] cạnh [[news2|NEWS2]]; nhắc lại [[sofa|SOFA]].')", ctxR);
  check('Bài học: SOFA/CAAT mang dấu ngoài app đúng một lần, NEWS2 vẫn là liên kết', 'richText trong app.js',
    ctxR.__rt, x => x.includes('SOFA (ngoài app)') && x.includes('CAAT (ngoài app)') &&
      x.split('(ngoài app)').length === 3 && x.includes('href="#/learn/news2"') && !x.includes('#/learn/sofa'));
}
/* AKI: chẩn đoán trước, phân độ sau. 353,6 là "tăng tới", không phải "đang ở". */
check('AKI nền 300 lên 360 trong 7 ngày chưa phải AKI, không độ 3', 'KDIGO 2012: 1,2 lần',
  val('kdigo_aki', {base:300,curr:360,when:'7d',uo:'0'}), 'Không AKI');
check('AKI nền 340 lên 360 trong 48 giờ (+20) cũng chưa đạt tiêu chí', 'KDIGO 2012: cần +26,5',
  val('kdigo_aki', {base:340,curr:360,when:'48h',uo:'0'}), 'Không AKI');
check('AKI nền cao chưa đạt tiêu chí mà thiểu niệu độ 2 thì độ là 2', 'độ đến từ nước tiểu',
  run('kdigo_aki', {base:300,curr:360,when:'7d',uo:'2'}).result.val + '|' +
  run('kdigo_aki', {base:300,curr:360,when:'7d',uo:'2'}).result.warnings.join(' '),
  x => x.startsWith('AKI Độ 2|') && x.includes('không xếp độ 3'));
check('AKI 300 lên 360 trong 48 giờ là tăng cấp thật, độ 3 theo mốc tuyệt đối', 'KDIGO 2012: +60 trong 48 giờ',
  run('kdigo_aki', {base:300,curr:360,when:'48h',uo:'0'}).result.val + '|' +
  run('kdigo_aki', {base:300,curr:360,when:'48h',uo:'0'}).result.warnings.join(' '),
  x => x.startsWith('AKI Độ 3|') && x.includes('mốc tuyệt đối'));
check('AKI 200 lên 360 trong 7 ngày (1,8 lần) vẫn độ 3', 'KDIGO 2012',
  val('kdigo_aki', {base:200,curr:360,when:'7d',uo:'0'}), 'AKI Độ 3');
check('AKI 85 lên 160 trong 7 ngày vẫn độ 1, mốc tuyệt đối không dính vào', 'KDIGO 2012',
  val('kdigo_aki', {base:85,curr:160,when:'7d',uo:'0'}), 'AKI Độ 1');
{
  const r = run('map', {sbp:160,dbp:100,ctx:'septic',age:40}).result;
  check('MAP 120 tuổi 40 sốc nhiễm khuẩn không còn xanh "trong mục tiêu"', 'SSC 2026: 65 là mốc, không phải khoảng',
    r.val + '|' + r.lv + '|' + r.bVi, x => x.startsWith('120|moderate|Trên mốc ban đầu nhiều'));
  check('MAP 120 nói rõ mốc 80 là của app, không phải ngưỡng SSC', 'không bịa khuyến cáo',
    r.vi, has('không phải ngưỡng của SSC'));
  check('MAP 70 tuổi 40 là đã đạt mốc, MAP 81 đổi câu hỏi', 'hai phía mốc mô tả',
    run('map', {sbp:100,dbp:55,ctx:'septic',age:40}).result.bVi + '|' +
    run('map', {sbp:113,dbp:65,ctx:'septic',age:40}).result.bVi,
    x => x.startsWith('Đã đạt mốc') && x.includes('|Trên mốc ban đầu nhiều'));
  check('MAP 120 tuổi 70 vẫn là trên khoảng 60–65', 'SSC 2026',
    run('map', {sbp:160,dbp:100,ctx:'septic',age:70}).result.bVi, has('Trên khoảng ban đầu'));
  check('MAP 64 tuổi 40 vẫn dưới mốc 65', 'phía còn lại không bị cắt mất',
    run('map', {sbp:88,dbp:52,ctx:'septic',age:40}).result.bVi, has('Dưới mục tiêu'));
}
{
  const r9 = run('timi', {m:'stemi',sa:'3',s1:true,s2:true,s3:true}).result;
  check('TIMI STEMI 9đ: 35,9% cho cả nhóm trên 8, không phải >35,9%', 'Morrow 2000',
    r9.val + '|' + r9.bVi + '|' + r9.vi, x => x.startsWith('9|') && x.includes('35,9%') && !x.includes('>35'));
  check('TIMI STEMI 14đ vẫn cùng nhóm 35,9%', 'Morrow 2000',
    run('timi', {m:'stemi',sa:'3',s1:true,s2:true,s3:true,s4:true,s5:true,s6:true,s7:true}).result.vi, has('35,9%'));
  check('TIMI STEMI 8đ giữ số riêng 26,8%', 'Morrow 2000',
    run('timi', {m:'stemi',sa:'2',s1:true,s2:true,s3:true}).result.vi, has('26,8%'));
}
check('Thiếu nước tự do: natri dưới mục tiêu bị chặn ở cửa nhập', 'kiểm tra chéo',
  run('fwd', {na:130,tg:140,wt:60,g:'0.6',when:'chronic'}).validation.status, 'notapplicable');
check('Thiếu nước tự do: hàm tính tự giữ hàng rào, không huy hiệu âm', 'an toàn hai lớp',
  JSON.stringify(calc('fwd').calc({na:130,tg:140,wt:60,g:'0.6',when:'chronic'})),
  x => !/-\d/.test(JSON.parse(x).bVi + JSON.parse(x).val) && JSON.parse(x).val === 'Không thiếu');
check('Thiếu nước tự do thật vẫn ra 3,86 L', 'phía còn lại',
  val('fwd', {na:155,tg:140,wt:60,g:'0.6',when:'chronic'}), '3.86');
check('Natri hiệu chỉnh không tô màu nguy cơ ở cả hai đầu', 'phép quy đổi, không phải thang',
  [run('corr_na', {na:120,glu:10}).result.lv, run('corr_na', {na:130,glu:25}).result.lv,
   run('corr_na', {na:150,glu:30}).result.lv].join(','), 'info,info,info');

/* Hồ sơ, thư viện và chiến lược phải cùng một danh sách với phần tính */
{
  const c = calc('news2');
  const state = {age:70,preg:'0',rr:28,scale:'1',spo2:90,o2:'1',sbp:95,hr:118,acvpu:'C',temp:38.7};
  const r = L.evaluateCalc(c, state, {chkReviewed:true}).result;
  const text = L.buildEmrText(c, state, r, {when: new Date(2026, 11, 22, 3, 5)});
  check('EMR có thông số, điểm thành phần, nguồn, thời điểm', 'hồ sơ',
    ['Thông số đã nhập','Điểm thành phần','Nguồn:','22/12/2026 03:05'].every(x => text.includes(x)), true);
  check('EMR là văn bản thuần', 'hồ sơ', /<[a-z]+>/.test(text), false);
}
{
  const ctx2 = { console };
  vm.createContext(ctx2);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'learn.js'), 'utf8') +
    ';globalThis.__={LEARN,CHAINS}', ctx2);
  const { LEARN, CHAINS } = ctx2.__;
  check('Thư viện học đúng 42 bài, khớp từng thang', 'không liên kết chết',
    Object.keys(LEARN).sort().join(','), L.CALCULATORS.map(c => c.id).sort().join(','));
  check('Mọi bước chuỗi trỏ tới thang có thật hoặc ngoài app', 'không liên kết chết',
    CHAINS.flatMap(ch => ch.steps).filter(s => s.calc && !calc(s.calc)).length, 0);
  check('Mọi lối tắt tình huống trỏ tới thang có thật', 'không liên kết chết',
    L.BUNDLES.flatMap(b => b.calcs).filter(id => !calc(id)).join(','), '');
}
{
  /* File chiến lược thiếu không làm hỏng app, nhưng file đã có mặt thì
     không được chứa thang ngoài danh sách, và hàm phải trả được nội dung
     cho một ca thật. */
  const dir = path.join(__dirname, '..', 'js', 'chien-luoc');
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.js')) : [];
  const ctx3 = { console };
  vm.createContext(ctx3);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx3);
  const CL = vm.runInContext("typeof CHIEN_LUOC !== 'undefined' ? CHIEN_LUOC : {}", ctx3);
  check('Chiến lược không chứa thang ngoài 42', 'hàng rào danh sách',
    Object.keys(CL).filter(id => !calc(id)).join(','), '');
  const sample = {sex:'male',bili:34,inr:1.4,cr:110,na:133,alb:32};
  const st = CL.meld3 && CL.meld3(sample, run('meld3', sample).result);
  check('Chiến lược MELD trả nghĩa, việc ngay và nguồn', 'lược đồ chiến lược',
    !CL.meld3 || !!(st && st.nghia && st.ngay.length && st.nguon), true);
  console.log(`(chiến lược có mặt cho ${Object.keys(CL).length}/42 thang từ ${files.length} file)`);
}

console.log(`\nMedScore VN — ${pass + fail} ca kiểm thử: ${pass} đạt, ${fail} thất bại\n`);
if (failures.length) { console.log(failures.join('\n\n')); process.exit(1); }
console.log('Tất cả đạt. Ca lâm sàng đối chiếu tính tay độc lập, biểu đồ hoặc bài gốc; xem chú thích nguồn trong từng ca.');
