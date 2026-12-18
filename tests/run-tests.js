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
  ';globalThis.__={CALCULATORS,SPEC_META,BUNDLES,PATIENT_FIELDS,validateCalc,evaluateCalc,parseUserNumber,buildEmrText,interpretABG,patientKeyFor,calcInfo}',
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

/* ================= Hồi sức – Cấp cứu ================= */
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
  check('qSOFA âm tính kèm cảnh báo độ nhạy', 'SSC 2021', r.vi, has('không loại trừ'));
}
check('SOFA bình thường', HAND, val('sofa', {pao2:94.5,fio2:21,support:'0',plt:200,bil:15,mapv:80,gcs:15,cr:80}), 0);
check('SOFA thông khí + norepi 0,08', HAND, val('sofa', {pao2:90,fio2:60,support:'1',plt:80,bil:50,mapv:70,norepi:0.08,gcs:11,cr:200,uo:800}), 14);
check('SOFA nặng, thiểu niệu quyết định thận', HAND, val('sofa', {pao2:70,fio2:80,support:'1',plt:15,bil:150,mapv:60,norepi:0.25,gcs:8,cr:350,uo:150}), 22);
check('SOFA không hỗ trợ hô hấp thì trần 2', 'bảng gốc Vincent 1996', val('sofa', {pao2:90,fio2:60,support:'0',plt:120,bil:25,mapv:65,gcs:14,cr:120}), 7);
check('SOFA dopamin đúng 5 = 2đ tim mạch', 'ranh giới bảng gốc', run('sofa', {pao2:100,fio2:21,support:'0',plt:200,bil:10,mapv:80,dopa:5,gcs:15,cr:80}).result.parts[3][1], '2đ');
check('SOFA dobutamin không leo thang', HAND, run('sofa', {pao2:100,fio2:21,support:'0',plt:200,bil:10,mapv:60,dobu:true,gcs:15,cr:80}).result.parts[3][1], '2đ');

/* Khí máu: các ca dựng nhất quán Henderson–Hasselbalch trước, rồi tính tay */
const abg = s => L.interpretABG(s);
check('ABG bình thường', HAND, abg({ph:7.40,paco2:40,hco3:24,pao2:90,fio2:21,na:140,cl:104,age:40}).headline, has('Trong khoảng'));
check('ABG A–a bình thường ~9,7', HAND, Math.round(abg({ph:7.40,paco2:40,hco3:24,pao2:90,fio2:21,na:140,cl:104,age:40}).aa * 10) / 10, 9.7);
check('ABG toan chuyển hóa bù đủ Winter', HAND, abg({ph:7.28,paco2:26,hco3:12,na:140,cl:104}).headline, has('bù hô hấp thích hợp'));
check('ABG toan chuyển hóa + toan hô hấp (PaCO2 40 là nguy hiểm)', HAND, abg({ph:7.10,paco2:40,hco3:12,na:140,cl:104}).headline, 'Toan chuyển hóa + toan hô hấp');
check('ABG kiềm chuyển hóa bù đủ', HAND, abg({ph:7.50,paco2:48,hco3:36,na:140,cl:92}).headline, has('Kiềm chuyển hóa, bù'));
check('ABG toan hô hấp cấp', HAND, abg({ph:7.21,paco2:70,hco3:27}).headline, 'Toan hô hấp cấp');
check('ABG toan hô hấp mạn, cùng PaCO2', HAND, abg({ph:7.34,paco2:70,hco3:37}).headline, 'Toan hô hấp mạn đã bù');
check('ABG kiềm hô hấp cấp', HAND, abg({ph:7.54,paco2:25,hco3:21,pao2:70,fio2:21,age:30}).headline, 'Kiềm hô hấp cấp');
check('ABG A–a tăng 48,5', HAND, Math.round(abg({ph:7.54,paco2:25,hco3:17 + 4,pao2:70,fio2:21,age:30}).aa * 10) / 10, 48.5);
check('ABG kiềm hô hấp mạn pH bình thường', HAND, abg({ph:7.45,paco2:25,hco3:17,na:140,cl:111}).headline, has('kiềm hô hấp mạn'));
{
  const r = abg({ph:7.37,paco2:36,hco3:20,na:140,cl:88,alb:40});
  check('ABG hỗn hợp ẩn: anion gap 32', HAND, r.ag, 32);
  check('ABG hỗn hợp ẩn bị bắt bằng delta gap +16', HAND, r.headline, has('kiềm chuyển hóa ẩn'));
  check('ABG delta gap ghi +16', HAND, r.notes.join(' '), has('+16'));
}
check('ABG số liệu mâu thuẫn bị từ chối', 'Henderson–Hasselbalch', abg({ph:7.40,paco2:70,hco3:12}).inconsistent, true);
check('ABG anion gap hiệu chỉnh albumin', 'Figge 1998: 20 + 0,25×20', abg({ph:7.28,paco2:26,hco3:12,na:140,cl:108,alb:20}).agCorr, 25);

/* ================= Đột quỵ – Thần kinh ================= */
const nihss0 = {i1a:'0',i1b:'0',i1c:'0',i2:'0',i3:'0',i4:'0',i5a:'0',i5b:'0',i6a:'0',i6b:'0',i7:'0',i8:'0',i9:'0',i10:'0',i11:'0'};
check('NIHSS liệt phải + mất ngôn ngữ = 16', HAND, val('nihss', {...nihss0,i1b:'2',i1c:'1',i2:'1',i3:'1',i4:'2',i5b:'3',i6b:'2',i8:'1',i9:'2',i10:'1'}), 16);
{
  const r = run('nihss', {...nihss0,i1a:'1',i1b:'1',i4:'1',i5a:'UN',i5b:'1',i6b:'1',i10:'UN'}).result;
  check('NIHSS nội khí quản + cắt cụt = 5', HAND, r.val, 5);
  check('NIHSS UN không thành 0 im lặng', 'phiếu NINDS', r.unit + r.warnings.join(' '), has('UN'));
}
check('NIHSS hôn mê = 38', HAND, val('nihss', {i1a:'3',i1b:'2',i1c:'2',i2:'2',i3:'2',i4:'2',i5a:'4',i5b:'4',i6a:'4',i6b:'4',i7:'0',i8:'2',i9:'3',i10:'2',i11:'2'}), 38);
check('NIHSS chưa chấm đủ thì không có điểm', 'an toàn nhập liệu', run('nihss', {i1a:'0'}).validation.status, 'missing');
check('GCS E3 V4 M6 = 13', HAND, val('gcs', {e:'3',v:'4',m:'6'}), 13);
check('GCS E1 V2 M3 = 6', HAND, val('gcs', {e:'1',v:'2',m:'3'}), 6);
{
  const r = run('gcs', {e:'4',v:'T',m:'6'}).result;
  check('GCS nội khí quản không bịa tổng', 'hướng dẫn Glasgow NT', r.val, 'E4 VT M6');
  check('GCS nội khí quản không đổ tổng giả sang phiên', 'an toàn', r.derived.gcs, null);
}
check('RACE liệt phải = 8', HAND, val('race', {side:'right',face:'2',arm:'2',leg:'1',gaze:'1',lang:'2'}), 8);
check('RACE liệt trái nhẹ = 3 (chỉ một mục cuối)', HAND, val('race', {side:'left',face:'1',arm:'1',leg:'0',gaze:'0',agno:'1'}), 3);
check('LAMS tối đa 5', HAND, val('lams', {face:'1',arm:'2',grip:'2'}), 5);
check('LAMS 2', HAND, val('lams', {face:'0',arm:'1',grip:'1'}), 2);
check('LAMS đúng 4 là đạt ngưỡng', 'Nazliel 2008', run('lams', {face:'1',arm:'2',grip:'1'}).result.bVi, has('≥ 4'));
check('ASPECTS I+L+M2 = 7', HAND, val('aspects', {side:'left',mod:'ncct',i:true,l:true,m2:true}), 7);
check('ASPECTS lõi lớn 7 vùng = 3, không bị loại', 'AHA/ASA 2026 COR 1', run('aspects', {side:'right',mod:'ncct',c:true,l:true,ic:true,i:true,m1:true,m2:true,m5:true}).result.vi, has('không còn loại lõi lớn'));
check('ASPECTS bình thường 10', HAND, val('aspects', {side:'left',mod:'ncct'}), 10);
check('ASPECTS cả 10 vùng = 0', HAND, val('aspects', {side:'left',mod:'ncct',c:1,l:1,ic:1,i:1,m1:1,m2:1,m3:1,m4:1,m5:1,m6:1}), 0);
check('pc-ASPECTS chỉ cầu não = 8 (trừ 2, không theo bên)', HAND, val('pc_aspects', {mod:'ncct',pons:true}), 8);
check('pc-ASPECTS nặng = 3', HAND, val('pc_aspects', {mod:'cta',pons:true,mid:true,thl:true,cbr:true,pcal:true}), 3);
check('pc-ASPECTS đồi thị + tiểu não hai bên = 6', HAND, val('pc_aspects', {mod:'ncct',thl:true,thr:true,cbl:true,cbr:true}), 6);
{
  const r = run('abcd2', {age:72,sbp:160,dbp:95,clin:'2',dur:90,dm:'1'}).result;
  check('ABCD² = 7', HAND, r.val, 7);
  check('ABCD² nguy cơ 2 ngày 8,1%', 'Johnston 2007', r.vi, has('8,1%'));
}
check('ABCD² = 2 nhưng vẫn yêu cầu đánh giá khẩn', 'ESO 2021', run('abcd2', {age:55,sbp:130,dbp:80,clin:'1',dur:20,dm:'0'}).result.vi, has('24 giờ'));
check('ABCD² biên: 60 tuổi, 140/90, 60 phút', HAND, val('abcd2', {age:60,sbp:140,dbp:90,clin:'0',dur:60,dm:'0'}), 4);
check('ABCD² đúng 10 phút = 1đ thời gian', HAND, val('abcd2', {age:50,sbp:120,dbp:80,clin:'0',dur:10,dm:'0'}), 1);
check('mRS nền và hiện tại tách riêng', HAND, run('mrs', {pre:'0',now:'3'}).result.val, has('nền 0'));
{
  const r = run('ich', {age:65,gcs:14,a:3,b:2,cmode:'direct',c:2,ivh:'0',infra:'0'}).result;
  check('ICH Score 0, thể tích 6 mL', HAND, r.val + '|' + r.unit, has('0|/ 6 điểm · 6 mL'));
}
check('ICH Score 4, thể tích 60 mL', HAND, val('ich', {age:82,gcs:8,a:6,b:5,cmode:'direct',c:4,ivh:'1',infra:'0'}), 4);
check('ICH điểm 4 là 97%, không phải 94%', 'Hemphill 2001', run('ich', {age:82,gcs:8,a:6,b:5,cmode:'direct',c:4,ivh:'1',infra:'0'}).result.bVi, has('97%'));
check('ICH đếm lát: 6 đầy + 2 nửa, dày 0,5 → C 3,5', 'Kothari 1996',
  run('ich', {age:60,gcs:15,a:4,b:2,cmode:'slices',full:6,half:2,thick:0.5,ivh:'0',infra:'0'}).result.unit, has('14 mL'));
check('ICH điểm 6 không in phần trăm bịa', 'đoàn hệ gốc không có ca nào',
  run('ich', {age:85,gcs:3,a:6,b:5,cmode:'direct',c:4,ivh:'1',infra:'1'}).result.bVi, has('không có dữ liệu'));
check('Hunt & Hess liệt dây sọ vẫn độ II', HAND, val('hunt_hess', {g:'II'}), 'Độ II');
check('WFNS GCS 14 không yếu = II', HAND, val('wfns', {gcs:14,deficit:'0'}), 'Độ II');
check('WFNS GCS 14 có yếu = III', HAND, val('wfns', {gcs:14,deficit:'1'}), 'Độ III');
check('WFNS GCS 9 = IV, GCS 6 = V', HAND, val('wfns', {gcs:9,deficit:'0'}) + val('wfns', {gcs:6,deficit:'1'}), 'Độ IVĐộ V');
check('WFNS GCS 15 kèm yếu: ngoài bảng, không xếp I', 'bảng gốc 1988', val('wfns', {gcs:15,deficit:'1'}), 'Ngoài bảng gốc');

/* ================= 42 thang cũ: ca quan trọng ================= */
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
check('KFRE 3,5% / 12,8%', HAND, run('kfre', {age:65,sex:'male',egfr:35,uacr:45}).result.vi, has('12.8%'));
check('KFRE nữ 50 = 15,4%', HAND, val('kfre', {age:50,sex:'female',egfr:25,uacr:100}), '15.4%');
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
check('MAP 120/75 = 90', HAND, val('map', {sbp:120,dbp:75}), 90);
check('CURB-65 = 3/5', HAND, val('curb65', {mode:'curb',u:true,r:true,a:true}), 3);
check('CRB-65 cùng người không urea = 2/4', 'Lim 2003, ngưỡng riêng', val('curb65', {mode:'crb',r:true,a:true}), 2);
check('P/F 80/0,4 = 200, S/F 235', HAND, run('pf', {pao2:80,spo2:94,fio2:40}).result.vi, has('200 mmHg'));
check('P/F thiếu khí máu chỉ cho S/F, không bịa PaO2', 'an toàn', run('pf', {spo2:94,fio2:40}).result.unit, has('chưa có khí máu'));
check('BODE = 6', HAND, val('bode', {bmi:'1',fev:'2',mm:'2',wk:'1'}), 6);
check('BMI 62kg 165cm = 22,8', HAND, val('bmi', {wt:62,ht:165,sex:'male'}), '22.8');
check('eAG HbA1c 7% = 8,5 mmol/L', 'ADAG', val('glucose', {glu:7.0,a1c:7.0}), '8.5 mmol/L');
check('Hạ đường huyết trong nghi đột quỵ được cảnh báo', 'an toàn', run('glucose', {glu:2.8}).result.warnings.join(' '), has('giả đột quỵ'));
check('Natri hiệu chỉnh Katz 135,6 Hillier 138,4', HAND, run('corr_na', {na:130,glu:25}).result.vi, has('138.4'));
{
  const r = run('osm_ag', {na:140,cl:102,hco3:18,glu:15,urea:8,alb:32}).result;
  check('Áp lực thẩm thấu hiệu quả 295, toàn phần 303', HAND, r.val + '|' + r.vi, has('295 mOsm'));
  check('Anion gap hiệu chỉnh 22', HAND, r.vi, has('22.0 mmol/L'));
}
check('Suy thận không đẩy HHS qua 320 bằng urea', 'mốc HHS dùng số hiệu quả',
  run('osm_ag', {na:140,cl:102,hco3:18,glu:15,urea:40,alb:40}).result.bVi, (x) => !String(x).includes('> 320'));
check('FENa = 0,39%', HAND, val('fena', {una:18,sna:140,ucr:6000,scr:180}), '0.39%');
check('Thiếu hụt nước tự do = 3,86 L', HAND, val('fwd', {na:155,tg:140,wt:60,g:'0.6'}), '3.86');
check('Levothyroxine 55kg = 87,5 mcg', HAND, val('lt4', {wt:55,rk:'std'}), 87.5);
check('KDIGO CKD G3a-A2', HAND, val('kdigo_ckd', {egfr:52,uacr:5.5}), 'G3a–A2');
check('AKI tăng 1,9 lần trong 7 ngày = độ 1', HAND, val('kdigo_aki', {base:85,curr:160,when:'7d',uo:'0'}), 'AKI Độ 1');
check('AKI +27 µmol/L trong 48 giờ = độ 1', 'KDIGO 2012', val('kdigo_aki', {base:85,curr:112,when:'48h',uo:'0'}), 'AKI Độ 1');
check('AKI cùng mức tăng nhưng không rõ thời gian: không phân độ', 'KDIGO 2012', val('kdigo_aki', {base:85,curr:112,when:'unknown',uo:'0'}), 'Chưa phân độ được');
check('AKI vô niệu = độ 3 bất kể creatinine', HAND, val('kdigo_aki', {base:85,curr:90,when:'48h',uo:'3'}), 'AKI Độ 3');
check('H2FPEF xác suất đã công bố', 'Reddy 2018', run('h2fpef', {}).result.unit, has('14%'));
check('FINDRISC tối đa hợp lý', HAND, val('findrisc', {age:'4',bmi:'3',wst:'4',act:'2',veg:'1',htn:true,glu:true,fam:'5'}), 26);
check('CAT 8 câu đều 5 = 40', HAND, val('cat', {q1:5,q2:5,q3:5,q4:5,q5:5,q6:5,q7:5,q8:5}), 40);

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
check('Huyết áp nhập ngược bị chặn', 'kiểm tra chéo', run('map', {sbp:75,dbp:120}).validation.status, 'invalid');
check('KFRE eGFR 80 ngoài G3–G5', 'khoảng áp dụng', run('kfre', {age:65,sex:'male',egfr:80,uacr:45}).validation.status, 'notapplicable');
check('Ô tích chưa rà soát thì chưa có điểm 0', 'an toàn',
  L.evaluateCalc(calc('curb65'), {mode:'curb'}, {}).validation.status, 'missing');
check('Vùng SCORE2 là bắt buộc, không rơi về vùng thấp', 'an toàn',
  run('score2', {age:60,sex:'male',smoke:'0',sbp:120,tc:5,hdl:1.3}).validation.status, 'missing');

/* ================= Danh mục, hồ sơ, gói ================= */
check('Tổng 57 thang điểm', 'danh mục', L.CALCULATORS.length, 57);
check('Không trùng id', 'danh mục', new Set(L.CALCULATORS.map(c => c.id)).size, 57);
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
check('Creatinine nền không đồng bộ phiên', 'phiên bệnh nhân',
  L.patientKeyFor(calc('kdigo_aki'), calc('kdigo_aki').inputs.find(i => i.k === 'base')), null);
check('Creatinine hiện tại có đồng bộ phiên', 'phiên bệnh nhân',
  L.patientKeyFor(calc('kdigo_aki'), calc('kdigo_aki').inputs.find(i => i.k === 'curr')), 'cr');
check('Ô tích trùng tên nhịp tim không bị phiên đụng tới', 'phiên bệnh nhân',
  L.patientKeyFor(calc('spesi'), calc('spesi').inputs.find(i => i.k === 'hr')), null);
{
  const c = calc('nihss');
  const state = {...nihss0, i4:'2', i5b:'3', i10:'UN'};
  const r = L.evaluateCalc(c, state, {chkReviewed:true}).result;
  const text = L.buildEmrText(c, state, r, {when: new Date(2026, 11, 18, 23, 50)});
  check('EMR có thông số, điểm thành phần, nguồn, thời điểm', 'phần 3.1',
    ['Thông số đã nhập', 'Điểm thành phần', 'Nguồn:', '18/12/2026 23:50', 'UN'].every(x => text.includes(x)), true);
  check('EMR là văn bản thuần', 'phần 3.1', /<[a-z]+>/.test(text), false);
}

check('ABG Winter đúng 26 ± 2 khi HCO3 12', '1,5×12+8', abg({ph:7.28,paco2:26,hco3:12,na:140,cl:104}).notes.join(' '), has('kỳ vọng 26 ± 2'));
check('ABG kiềm chuyển hóa kỳ vọng 48.4', '40+0,7×12', abg({ph:7.50,paco2:48,hco3:36,na:140,cl:92}).notes.join(' '), has('48.4'));
check('ABG hô hấp cấp kỳ vọng HCO3 27, mạn 36–39', HAND, abg({ph:7.21,paco2:70,hco3:27}).notes.join(' '), has('mạn 36–39'));
check('ABG anion gap ca Winter = 24', HAND, abg({ph:7.28,paco2:26,hco3:12,na:140,cl:104}).ag, 24);
check('SOFA điểm từng cơ quan ca S2', HAND, run('sofa', {pao2:90,fio2:60,support:'1',plt:80,bil:50,mapv:70,norepi:0.08,gcs:11,cr:200,uo:800}).result.parts.map(p=>p[1]).join(','), '3đ,2đ,2đ,3đ,2đ,2đ');
check('NEWS2 điểm từng thành phần ca N1', HAND, run('news2', {age:70,preg:'0',rr:28,scale:'1',spo2:90,o2:'1',sbp:95,hr:118,acvpu:'C',temp:38.7}).result.parts.map(p=>p[1]).join(','), '3đ,3đ,2đ,2đ,2đ,3đ,1đ');
check('eGFR CKD-EPI 2009 đối chiếu', HAND, run('egfr', {cr:95,age:55,sex:'male'}).result.en, has('2021: 82'));
check('BSA Mosteller 1,69', HAND, run('bmi', {wt:62,ht:165,sex:'male'}).result.en, has('1.69'));
check('Canxi hiệu chỉnh 2,24', '2,0+0,02×12', val('corr_ca', {ca:2.0,alb:28}), '2.24');
check('IMPROVE không cộng trùng tuổi/thận', HAND, val('improve', {a85:true,a40:true,g30:true,g59:true}), '6');
check('Padua ung thư+bất động+tuổi = 7', HAND, val('padua', {c:true,m:true,a:true}), 7);
check('BWPS bão giáp', HAND, val('bwps', {temp:'25',cns:'20',gi:'10',hr:'20',hf:'5',af:true,pr:false}), 90);
check('GOLD 2 nhóm B theo logic 2025', HAND, val('gold', {fev1:62,mmrc:'2',cat:12,em:0,es:0}), 'Nhóm B');
check('GOLD một đợt nhập viện = E', HAND, val('gold', {fev1:62,mmrc:'1',cat:8,em:0,es:1}), 'Nhóm E');
check('ACT 25 kiểm soát hoàn toàn', HAND, val('act', {q1:5,q2:5,q3:5,q4:5,q5:5}), 25);
check('sPESI 0 nguy cơ thấp', HAND, val('spesi', {}), 0);
check('TIMI NSTEMI 4 mục', HAND, val('timi', {m:'nstemi',n1:true,n2:true,n6:true,n7:true}), 4);
check('TIMI STEMI tuổi 70 + tụt áp + Killip', HAND, val('timi', {m:'stemi',sa:'2',s2:true,s4:true}), 7);
check('Framingham 2 chính đạt', HAND, run('framingham', {m1:true,m3:true}).result.val !== undefined, true);

console.log(`\nMedScore VN — ${pass + fail} ca kiểm thử: ${pass} đạt, ${fail} thất bại\n`);
if (failures.length) { console.log(failures.join('\n\n')); process.exit(1); }
console.log('Tất cả đạt. Ca lâm sàng đối chiếu tính tay độc lập, biểu đồ hoặc bài gốc; xem chú thích nguồn trong từng ca.');
