/* ============================================================================
   MedScore VN — LOGIC THUẦN (js/logic.js)
   File này không chạm DOM, không dùng localStorage: trình duyệt tải nó như
   một script thường, còn bộ kiểm thử trong tests/ nạp nó bằng Node thuần.
   Mọi giá trị số trong "state" luôn ở đơn vị SI nội bộ; giao diện chịu trách
   nhiệm quy đổi khi người dùng chọn đơn vị khác.
   ============================================================================ */

/* Đúng sáu chuyên khoa và đúng 42 thang của bản MedScore VN Linh đang dùng
   trên GitHub Pages (Medscore-VN.26, đối chiếu 22/12/2026). Bản workspace
   58 thang chỉ còn là nguồn cải thiện nội dung cho chính các thang này;
   không thang nào của nó được đưa thêm vào danh sách. Kiểm thử khóa chặt
   danh sách id và số thang từng chuyên khoa. */
const SPEC_META = {
  cardio: { label: 'Tim mạch', en: 'Cardiology', cls: 'spec-cardio' },
  pulm:   { label: 'Hô hấp', en: 'Pulmonology', cls: 'spec-pulm' },
  endo:   { label: 'Nội tiết', en: 'Endocrinology', cls: 'spec-endo' },
  nephro: { label: 'Thận', en: 'Nephrology', cls: 'spec-nephro' },
  acute:  { label: 'Cấp cứu', en: 'Acute Care', cls: 'spec-acute' },
  gastro: { label: 'Tiêu hóa – Gan', en: 'Gastroenterology & Hepatology', cls: 'spec-gastro' }
};

function stripVN(s) {
  return (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}

/* ----------------------------------------------------------------------------
   Đọc số người dùng gõ: nhận cả dấu phẩy thập phân kiểu Việt Nam ("5,5")
   lẫn dấu chấm ("5.5"). Trả về null khi ô trống hoặc chưa phải một số hoàn
   chỉnh, để giao diện xóa hẳn giá trị cũ thay vì giữ lại kết quả cũ.
   ---------------------------------------------------------------------------- */
function parseUserNumber(raw) {
  if (raw === null || raw === undefined) return null;
  let t = String(raw).trim().replace(/\s+/g, '');
  if (t === '' || t === '-' || t === '+' || t === ',' || t === '.') return null;
  // "1.234,5" (dấu chấm ngăn nghìn + phẩy thập phân) và "5,5" đều về dạng chấm
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function fmtNum(n, digits) {
  if (n === null || n === undefined || !Number.isFinite(+n)) return '';
  const d = digits === undefined ? 2 : digits;
  let s = (+n).toFixed(d);
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return s;
}

function visibleInputs(calc, state) {
  return calc.inputs.filter(inp => !inp.show || inp.show(state));
}

function inputRange(calc, inp) {
  if (inp.r) return inp.r;
  const meta = (typeof OLD42_META !== 'undefined' && OLD42_META[calc.id]) || null;
  if (meta && meta.ranges && meta.ranges[inp.k]) return meta.ranges[inp.k];
  if (calc.ranges && calc.ranges[inp.k]) return calc.ranges[inp.k];
  return null;
}

function calcInfo(calc) {
  if (calc.info) return calc.info;
  const meta = (typeof OLD42_META !== 'undefined' && OLD42_META[calc.id]) || null;
  return (meta && meta.info) || null;
}

function isFilled(state, inp) {
  const v = state[inp.k];
  if (inp.t === 'chk') return true; // ô tích: không tích nghĩa là không có, xử lý riêng bằng bước rà soát
  if (v === undefined || v === null || v === '') return false;
  if (inp.t === 'num') return Number.isFinite(+v);
  return true;
}

/* ----------------------------------------------------------------------------
   Kiểm tra một thang điểm trước khi tính. Ba mức tách bạch:
   - 'phys'  : ngoài khoảng sinh lý khả dĩ -> gần như chắc chắn lỗi nhập liệu
               hoặc nhầm đơn vị. Không tính.
   - 'apply' : sinh lý được nhưng ngoài khoảng thang điểm được xây dựng để
               dùng -> nói rõ không áp dụng được, không đưa ra con số.
   - 'warn'  : vẫn tính, nhưng gắn cảnh báo vào kết quả.
   opts: { unitModes, touched (mảng khóa ô tích đã chạm), chkReviewed }
   ---------------------------------------------------------------------------- */
function validateCalc(calc, state, opts) {
  opts = opts || {};
  const unitModes = opts.unitModes || {};
  const touched = opts.touched || [];
  const vis = visibleInputs(calc, state);
  const missing = [];
  const errors = [];
  const warnings = [];

  for (const inp of vis) {
    if (inp.t === 'chk') continue;
    if (!isFilled(state, inp)) {
      if (!inp.opt) missing.push(inp);
      continue;
    }
    if (inp.t !== 'num') continue;
    const range = inputRange(calc, inp);
    if (!range) continue;
    const v = +state[inp.k];
    const siUnit = inp.ut ? inp.ut.si : (inp.u || '');
    const inRange = (r) => !r || (v >= r[0] && v <= r[1]);
    if (!inRange(range.phys)) {
      let msg = `${inp.vi}: ${fmtNum(v)} ${siUnit} nằm ngoài khoảng khả dĩ (${fmtNum(range.phys[0])}–${fmtNum(range.phys[1])} ${siUnit}).`;
      if (inp.ut) {
        const mode = unitModes[inp.k] || 'si';
        const shown = mode === 'cv' ? v * inp.ut.f : v;
        const otherUnit = mode === 'cv' ? inp.ut.si : inp.ut.cv;
        msg += ` Kiểm tra lại đơn vị — nếu số bạn gõ (${fmtNum(shown)}) thực ra là ${otherUnit}, hãy đổi đơn vị bằng nút bên cạnh ô.`;
      }
      errors.push({ k: inp.k, level: 'phys', msg });
    } else if (range.apply && !inRange(range.apply)) {
      errors.push({
        k: inp.k, level: 'apply',
        msg: `${inp.vi}: ${fmtNum(v)} ${siUnit} nằm ngoài khoảng áp dụng của thang điểm (${fmtNum(range.apply[0])}–${fmtNum(range.apply[1])} ${siUnit})${range.applyNote ? ' — ' + range.applyNote : ''}. App không ngoại suy ra ngoài khoảng này.`
      });
    }
  }

  // Nhóm "ít nhất một trường" (ví dụ P/F cần PaO2 hoặc SpO2)
  for (const group of (calc.requireAny || [])) {
    const inps = group.map(k => vis.find(i => i.k === k)).filter(Boolean);
    if (inps.length && !inps.some(i => isFilled(state, i))) {
      missing.push({ k: group.join('|'), vi: 'Ít nhất một trong: ' + inps.map(i => i.vi).join(' hoặc '), t: 'any' });
    }
  }

  // Ô tích: phải có bằng chứng người dùng đã rà soát, tránh điểm 0 "ma"
  const chks = vis.filter(i => i.t === 'chk');
  const chkDone = !chks.length || opts.chkReviewed || chks.some(i => touched.includes(i.k)) || chks.some(i => state[i.k]);
  if (chks.length && !chkDone) {
    missing.push({ k: '_chk', vi: 'Rà soát các tiêu chí dạng ô tích (tích những tiêu chí có, hoặc xác nhận không có tiêu chí nào)', t: 'chk-review' });
  }

  // Kiểm tra chéo giữa các trường của riêng từng thang
  const cross = (typeof CROSS_CHECKS !== 'undefined' && CROSS_CHECKS[calc.id]) || calc.cross;
  if (cross) {
    for (const e of (cross(state) || [])) {
      if (e.level === 'warn') warnings.push(e); else errors.push(e);
    }
  }

  const required = vis.filter(i => i.t !== 'chk' && !i.opt);
  const total = required.length + (chks.length ? 1 : 0) + (calc.requireAny || []).length;
  const done = required.filter(i => isFilled(state, i)).length + (chks.length && chkDone ? 1 : 0) +
    (calc.requireAny || []).filter(g => g.some(k => { const i = vis.find(x => x.k === k); return i && isFilled(state, i); })).length;

  let status = 'ok';
  if (errors.some(e => e.level === 'phys')) status = 'invalid';
  else if (errors.some(e => e.level === 'apply')) status = 'notapplicable';
  else if (missing.length) status = 'missing';
  return { status, missing, errors, warnings, progress: { done, total }, chkDone };
}

/* Tính nếu và chỉ nếu dữ liệu qua được kiểm tra. */
function evaluateCalc(calc, state, opts) {
  const v = validateCalc(calc, state, opts);
  if (v.status !== 'ok') return { validation: v, result: null };
  const result = calc.calc(state);
  if (result && v.warnings.length) result.warnings = (result.warnings || []).concat(v.warnings.map(w => w.msg));
  return { validation: v, result };
}

/* ----------------------------------------------------------------------------
   Kiểm tra chéo cho các thang cũ. Chỉ chạy khi đủ trường liên quan; thiếu thì
   im lặng để bước "còn thiếu" lo phần đó.
   ---------------------------------------------------------------------------- */
const CROSS_CHECKS = {
  score2: s => (s.tc != null && s.hdl != null && +s.hdl >= +s.tc)
    ? [{ k: 'hdl', level: 'phys', msg: 'HDL-Cholesterol phải nhỏ hơn cholesterol toàn phần. Kiểm tra lại hai số hoặc đơn vị.' }] : [],
  score2dm: s => {
    if (s.ascvd) return [];
    const out = [];
    if (s.tc != null && s.hdl != null && +s.hdl >= +s.tc) out.push({ k: 'hdl', level: 'phys', msg: 'HDL-Cholesterol phải nhỏ hơn cholesterol toàn phần.' });
    if (s.age != null && s.dmAge != null && +s.dmAge > +s.age) out.push({ k: 'dmAge', level: 'phys', msg: 'Tuổi lúc chẩn đoán đái tháo đường không thể lớn hơn tuổi hiện tại.' });
    return out;
  },
  map: s => (s.sbp != null && s.dbp != null && +s.dbp >= +s.sbp)
    ? [{ k: 'dbp', level: 'phys', msg: 'Huyết áp tâm trương phải nhỏ hơn huyết áp tâm thu. Có thể hai số đã bị nhập ngược.' }] : [],
  pf: s => (s.spo2 != null && +s.spo2 > 97)
    ? [{ k: 'spo2', level: 'warn', msg: 'SpO₂ > 97%: app không đưa tỷ số S/F có thẩm quyền ở vùng phẳng của đường cong phân ly oxy — định nghĩa ARDS toàn cầu 2024 chỉ dùng S/F khi SpO₂ ≤ 97%. Nếu chỉ có SpO₂ này, hãy làm khí máu.' }] : [],
  fwd: s => (s.na != null && s.tg != null && +s.na <= +s.tg)
    ? [{ k: 'na', level: 'apply', msg: 'Natri hiện tại không cao hơn mục tiêu: công thức thiếu hụt nước tự do chỉ áp dụng cho tăng natri máu.' }] : [],
  cha2ds2va: s => (s.a2 && s.a1)
    ? [{ k: 'a1', level: 'warn', msg: 'Đã tích cả "tuổi ≥ 75" và "65–74": app chỉ cộng mốc ≥ 75 (+2) theo đúng thang điểm.' }] : [],
  improve: s => {
    const out = [];
    if (s.a85 && s.a40) out.push({ k: 'a40', level: 'warn', msg: 'Đã tích cả hai nhóm tuổi: app chỉ cộng nhóm ≥ 85 theo đúng thang điểm.' });
    if (s.g30 && s.g59) out.push({ k: 'g59', level: 'warn', msg: 'Đã tích cả hai mức suy thận: app chỉ cộng mức nặng hơn (eGFR < 30).' });
    return out;
  }
};

/* ----------------------------------------------------------------------------
   Lối tắt theo tình huống lâm sàng: chỉ là nhóm thang hay dùng cùng nhau.
   Gói không giữ dữ liệu, mỗi thang trong gói nhập độc lập.
   ---------------------------------------------------------------------------- */
const BUNDLES = [
  { id: 'acs', label: 'Đau ngực / hội chứng vành cấp', en: 'Acute coronary syndrome', icon: '∿',
    desc: 'HEART ở cửa cấp cứu; khi đã rõ vành cấp thì Killip trước vì nó là biến đầu vào của GRACE, rồi TIMI và giai đoạn sốc SCAI.',
    calcs: ['heart', 'killip', 'grace', 'timi', 'scai'] },
  { id: 'af', label: 'Rung nhĩ', en: 'Atrial fibrillation', icon: '♥',
    desc: 'Nguy cơ đột quỵ, nguy cơ chảy máu, chức năng thận để xét liều chống đông, triệu chứng mEHRA và QTc.',
    calcs: ['cha2ds2va', 'hasbled', 'crcl', 'ehra', 'qtc'] },
  { id: 'sepsis', label: 'Nghi nhiễm khuẩn huyết', en: 'Suspected sepsis', icon: '✚',
    desc: 'NEWS2 để sàng lọc và theo dõi, qSOFA chỉ là lời nhắc tiên lượng tại giường, MAP cho mục tiêu tưới máu, CURB-65 khi ổ là viêm phổi và P/F khi hô hấp xấu đi. Lactate, cấy máu và tìm ổ nằm ngoài app.',
    calcs: ['news2', 'qsofa', 'map', 'curb65', 'pf'] },
  { id: 'hohap', label: 'Suy hô hấp / viêm phổi', en: 'Respiratory failure & pneumonia', icon: '≋',
    desc: 'NEWS2 trước để biết mức gấp, đối chiếu tiêu chí suy hô hấp cấp, CURB-65 cho viêm phổi cộng đồng và P/F hay S/F khi đã có FiO₂.',
    calcs: ['news2', 'arf', 'curb65', 'pf'] },
  { id: 'than', label: 'Thận: cấp hay mạn', en: 'Kidney: acute or chronic', icon: '◐',
    desc: 'Creatinine đang động thì KDIGO AKI và FENa; ổn định thì eGFR, giai đoạn KDIGO G–A và CrCl để chỉnh liều thuốc.',
    calcs: ['kdigo_aki', 'fena', 'egfr', 'kdigo_ckd', 'crcl'] },
  { id: 'gan', label: 'Xơ gan mất bù', en: 'Decompensated cirrhosis', icon: '◆',
    desc: 'Child–Pugh cho mức mất bù tại giường, MELD 3.0 cho mức nặng và thứ tự ưu tiên, kèm NEWS2 và GCS khi có bệnh não gan hay nghi nhiễm khuẩn.',
    calcs: ['childpugh', 'meld3', 'news2', 'gcs'] },
  { id: 'dotquy', label: 'Nghi đột quỵ / TIA', en: 'Suspected stroke & TIA', icon: '⚡',
    desc: 'Đường huyết loại trừ giả đột quỵ và GCS cho mức ý thức; ABCD² chỉ dành cho TIA đã hết triệu chứng. App không có NIHSS hay hình ảnh học, và không thang nào ở đây được phép làm chậm đường đột quỵ.',
    calcs: ['glucose', 'gcs', 'abcd2'] }
];

/* ----------------------------------------------------------------------------
   Văn bản cho hồ sơ bệnh án (EMR) và bản in
   ---------------------------------------------------------------------------- */
function htmlToText(h) {
  return String(h || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(tr|p|div|li)>/gi, '\n')
    .replace(/<t[dh][^>]*>/gi, ' | ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .split('\n').map(x => x.trim().replace(/^\|\s*/, '')).filter(Boolean).join('\n');
}

function describeInput(inp, state, unitModes) {
  const v = state[inp.k];
  if (inp.t === 'chk') return v ? 'Có' : 'Không';
  if (v === undefined || v === null || v === '') return '(chưa nhập)';
  if (inp.t === 'num') {
    if (inp.ut) {
      const mode = (unitModes || {})[inp.k] || 'si';
      if (mode === 'cv') return `${fmtNum(+v * inp.ut.f)} ${inp.ut.cv} (= ${fmtNum(+v)} ${inp.ut.si})`;
      return `${fmtNum(+v)} ${inp.ut.si}`;
    }
    return `${fmtNum(+v)}${inp.u ? ' ' + inp.u : ''}`;
  }
  if (inp.t === 'radio' || inp.t === 'select') {
    const o = (inp.opts || []).find(o => String(o.v) === String(v));
    return o ? o.l : String(v);
  }
  return String(v);
}

/* Điểm thành phần: thang mới tự trả về r.parts; thang cũ suy ra từ ô tích đã
   chọn, lựa chọn có ghi điểm trong nhãn, và các câu dạng thanh trượt. */
function resultParts(calc, state, result) {
  if (result && result.parts && result.parts.length) return result.parts;
  const parts = [];
  for (const inp of visibleInputs(calc, state)) {
    if (inp.t === 'chk' && state[inp.k] && inp.pts) parts.push([inp.vi, String(inp.pts)]);
    else if (inp.t === 'slider' && state[inp.k] != null) parts.push([inp.vi, String(state[inp.k]) + ' điểm']);
    else if ((inp.t === 'radio' || inp.t === 'select') && state[inp.k] != null) {
      const o = (inp.opts || []).find(o => String(o.v) === String(state[inp.k]));
      if (o && /[+−-]?\d+([.,]\d+)?\s*đ/.test(o.l)) parts.push([inp.vi, o.l]);
    }
  }
  return parts;
}

function buildEmrText(calc, state, result, opts) {
  opts = opts || {};
  const info = calcInfo(calc);
  const when = opts.when || new Date();
  const pad = n => String(n).padStart(2, '0');
  const stamp = `${pad(when.getDate())}/${pad(when.getMonth() + 1)}/${when.getFullYear()} ${pad(when.getHours())}:${pad(when.getMinutes())}`;
  const lines = [];
  lines.push(`[MedScore VN] ${calc.short} — ${calc.vi}`);
  lines.push(`Thời điểm tính: ${stamp}`);
  lines.push('');
  lines.push('Thông số đã nhập:');
  for (const inp of visibleInputs(calc, state)) {
    lines.push(`- ${inp.vi}: ${describeInput(inp, state, opts.unitModes)}`);
  }
  const parts = resultParts(calc, state, result);
  if (parts.length) {
    lines.push('');
    lines.push('Điểm thành phần:');
    for (const [a, b] of parts) lines.push(`- ${a}: ${b}`);
  }
  lines.push('');
  lines.push(`Kết quả: ${result.val}${result.unit ? ' ' + result.unit : ''}${result.bVi ? ' (' + result.bVi + ')' : ''}`);
  if (result.vi) lines.push(`Phiên giải: ${result.vi}`);
  const extra = htmlToText(result.extra);
  if (extra) lines.push(extra);
  for (const w of (result.warnings || [])) lines.push(`Cảnh báo: ${w}`);
  lines.push('');
  lines.push(`Nguồn: ${calc.guide}${info && info.source ? ' — ' + info.source : ''}${info && info.doi ? ' (doi:' + info.doi + ')' : ''}`);
  lines.push('Công cụ hỗ trợ quyết định lâm sàng; kết quả cần được bác sĩ đối chiếu với bệnh cảnh cụ thể.');
  return lines.join('\n');
}

/* Mô hình SCORE2 / SCORE2-OP / SCORE2-Diabetes và bảng điểm GRACE.
   Bản gốc âm thầm ép tuổi, huyết áp, cholesterol và eGFR về giới hạn;
   nay khoảng áp dụng được kiểm tra trước và ngoài khoảng thì không tính. */
function calcSCORE2Model(age, sex, smoke, sbp, tc, hdl, region) {
  // Không ép số về giới hạn: khoảng áp dụng được kiểm tra trước ở validateCalc,
  // nên hàm này chỉ nhận giá trị đã qua kiểm tra.
  const a = age, s = sbp, t = tc, h = hdl;
  const sm = smoke ? 1 : 0;
  let uncal = 0, s1 = 0, s2 = 1;

  if (a < 70) {
    const ca = (a - 60) / 5, cs = (s - 120) / 20, ct = t - 6, ch = (h - 1.3) / 0.5;
    if (sex === 'male') {
      const x = 0.3742*ca + 0.6012*sm + 0.2777*cs + 0.1458*ct - 0.2698*ch - 0.0755*ca*sm - 0.0255*ca*cs - 0.0281*ca*ct + 0.0426*ca*ch;
      uncal = 1 - Math.pow(0.9605, Math.exp(x));
      [s1, s2] = ({ low:[-0.5699,0.7476], moderate:[-0.1565,0.8009], high:[0.3207,0.9360], 'very-high':[0.5836,0.8294] })[region] || [-0.5699,0.7476];
    } else {
      const x = 0.4648*ca + 0.7744*sm + 0.3131*cs + 0.1002*ct - 0.2606*ch - 0.1088*ca*sm - 0.0277*ca*cs - 0.0226*ca*ct + 0.0613*ca*ch;
      uncal = 1 - Math.pow(0.9776, Math.exp(x));
      [s1, s2] = ({ low:[-0.7380,0.7019], moderate:[-0.3143,0.7701], high:[0.5710,0.9369], 'very-high':[0.9412,0.8329] })[region] || [-0.7380,0.7019];
    }
  } else {
    const ca = a - 73, cs = s - 150, ct = t - 6, ch = h - 1.4;
    if (sex === 'male') {
      const x = 0.0634*ca + 0.3524*sm + 0.0094*cs + 0.0850*ct - 0.3564*ch - 0.0247*ca*sm - 0.0005*ca*cs + 0.0073*ca*ct + 0.0091*ca*ch;
      uncal = 1 - Math.pow(0.7576, Math.exp(x - 0.0929));
      [s1, s2] = ({ low:[-0.34,1.19], moderate:[0.01,1.25], high:[0.08,1.15], 'very-high':[0.05,0.70] })[region] || [-0.34,1.19];
    } else {
      const x = 0.0789*ca + 0.4921*sm + 0.0102*cs + 0.0605*ct - 0.3040*ch - 0.0255*ca*sm - 0.0004*ca*cs - 0.0009*ca*ct + 0.0154*ca*ch;
      uncal = 1 - Math.pow(0.8082, Math.exp(x - 0.229));
      [s1, s2] = ({ low:[-0.52,1.01], moderate:[-0.10,1.10], high:[0.38,1.09], 'very-high':[0.38,0.69] })[region] || [-0.52,1.01];
    }
  }
  uncal = Math.max(1e-9, Math.min(1-1e-9, uncal)); // chỉ chặn lỗi số học log(0), không đổi giá trị lâm sàng
  return (1 - Math.exp(-Math.exp(s1 + s2 * Math.log(-Math.log(1 - uncal))))) * 100;
}

function calcSCORE2Diabetes(age, sex, smoke, sbp, tc, hdl, dmAge, hba1cPct, egfr, region) {
  const a = age;
  const ca = (a - 60)/5, cs = (sbp - 120)/20, ct = tc - 6, ch = (hdl - 1.3)/0.5, sm = smoke ? 1 : 0;
  const cdm = (dmAge - 50)/5; // dmAge > age bị chặn ở kiểm tra chéo
  const chb = ((hba1cPct - 2.15)*10.929 - 31)/9.34;
  const cgfr = (Math.log(egfr) - 4.5)/0.15;
  let uncal = 0, s1 = 0, s2 = 1;
  if (sex === 'male') {
    const x = 0.5368*ca + 0.4774*sm + 0.1322*cs + 0.1102*ct - 0.1087*ch - 0.0672*ca*sm - 0.0268*ca*cs - 0.0181*ca*ct + 0.0095*ca*ch
       + 0.6457 - 0.0983*ca - 0.0998*cdm + 0.0955*chb - 0.0591*cgfr + 0.0058*cgfr*cgfr - 0.0134*chb*ca + 0.0115*cgfr*ca;
    uncal = 1 - Math.pow(0.9605, Math.exp(x));
    [s1, s2] = ({ low:[-0.5699,0.7476], moderate:[-0.1565,0.8009], high:[0.3207,0.9360], 'very-high':[0.5836,0.8294] })[region] || [-0.5699,0.7476];
  } else {
    const x = 0.6624*ca + 0.6139*sm + 0.1421*cs + 0.1127*ct - 0.1568*ch - 0.1122*ca*sm - 0.0167*ca*cs - 0.0200*ca*ct + 0.0186*ca*ch
       + 0.8096 - 0.1272*ca - 0.1180*cdm + 0.1173*chb - 0.0640*cgfr + 0.0062*cgfr*cgfr - 0.0196*chb*ca + 0.0169*cgfr*ca;
    uncal = 1 - Math.pow(0.9776, Math.exp(x));
    [s1, s2] = ({ low:[-0.7380,0.7019], moderate:[-0.3143,0.7701], high:[0.5710,0.9369], 'very-high':[0.9412,0.8329] })[region] || [-0.7380,0.7019];
  }
  uncal = Math.max(1e-9, Math.min(1-1e-9, uncal)); // chỉ chặn lỗi số học log(0), không đổi giá trị lâm sàng
  return (1 - Math.exp(-Math.exp(s1 + s2 * Math.log(-Math.log(1 - uncal))))) * 100;
}

function calcGRACEPoints(age, hr, sbp, crMg, killip, arrest, st, mk) {
  let p = 0;
  p += age<30?0 : age<40?8 : age<50?25 : age<60?41 : age<70?58 : age<80?75 : age<90?91 : 100;
  p += hr<50?0 : hr<70?3 : hr<90?9 : hr<110?15 : hr<150?24 : hr<200?38 : 46;
  p += sbp<80?58 : sbp<100?53 : sbp<120?43 : sbp<140?34 : sbp<160?24 : sbp<200?10 : 0;
  p += crMg<0.4?1 : crMg<0.8?4 : crMg<1.2?7 : crMg<1.6?10 : crMg<2.0?13 : crMg<4.0?21 : 28;
  p += ({ '1':0, '2':20, '3':39, '4':59 })[killip] || 0;
  if (arrest) p += 39;
  if (st) p += 28;
  if (mk) p += 14;
  return p;
}


// Siêu dữ liệu an toàn + nguồn cho các thang tim mạch, hô hấp, nội tiết và thận. Rà soát 18/12/2026.
// phys: chặn/cảnh báo lỗi nhập thô. apply: khoảng áp dụng chính thức nếu có, không có thì null.
// guide: nhãn nguồn nên thay; null = giữ nhãn gốc. doi để rỗng nếu chưa xác minh trong lần rà soát này.
const OLD42_META = {
  score2:{guide:null,ranges:{age:{phys:[0,120],apply:[40,89],unit:'tuổi'},sbp:{phys:[50,300],apply:null,unit:'mmHg'},tc:{phys:[1,20],apply:null,unit:'mmol/L'},hdl:{phys:[0.2,4],apply:null,unit:'mmol/L'},ldl:{phys:[0.2,15],apply:null,unit:'mmol/L'}},
    info:{use:'Ước tính nguy cơ biến cố tim mạch xơ vữa tử vong và không tử vong trong 10 năm ở người 40–89 tuổi chưa có bệnh tim mạch, để hỗ trợ quyết định phòng ngừa nguyên phát.',limits:'Không dùng khi đã có ASCVD, đái tháo đường, bệnh thận mạn hoặc rối loạn lipid/huyết áp di truyền; mô hình hiệu chuẩn theo bốn vùng tử vong tim mạch châu Âu nên không có vùng chính thức cho Việt Nam và con số tuyệt đối chỉ nên xem là tham khảo. App mặc định vùng Cao theo khuyến cáo rối loạn lipid máu Việt Nam 2024 (vẫn đổi được); mặc định này không phải hiệu chuẩn cho Việt Nam. Bệnh thận mạn, tăng cholesterol gia đình, lipid hoặc huyết áp cực cao và đái tháo đường kèm tổn thương cơ quan đích tự xếp nguy cơ cao/rất cao bất kể phần trăm.',how:'Mô hình hồi quy nguy cơ cạnh tranh theo giới, tuổi, hút thuốc, huyết áp tâm thu, cholesterol toàn phần và HDL-C, có tương tác với tuổi, rồi hiệu chuẩn lại theo vùng nguy cơ; 40–69 tuổi dùng SCORE2, từ 70 tuổi dùng SCORE2-OP.',source:'SCORE2 Working Group, Eur Heart J 2021; SCORE2-OP Working Group, Eur Heart J 2021; ESC phòng ngừa 2021; cập nhật rối loạn lipid ESC/EAS 2025; khuyến cáo rối loạn lipid máu Việt Nam 2024 (vùng Cao mặc định)',doi:''}},
  cha2ds2va:{guide:'ESC 2024 AF',ranges:{},
    info:{use:'Hỗ trợ quyết định chống đông đường uống ở người rung nhĩ không có van cơ học hay hẹp van hai lá vừa–nặng.',limits:'Không thay thế đánh giá riêng cho bệnh cơ tim phì đại, amyloidosis, hẹp van hai lá vừa–nặng hoặc van cơ học; điểm 1 cần quyết định chung với người bệnh sau khi xử lý yếu tố chảy máu có thể sửa được.',how:'Cộng 1 điểm cho suy tim, tăng huyết áp, đái tháo đường, bệnh mạch máu và tuổi 65–74; 2 điểm cho tuổi từ 75 và tiền sử đột quỵ/TIA/thuyên tắc, tối đa 8. ESC 2024 khuyến cáo chống đông từ 2 điểm và nên cân nhắc ở 1 điểm.',source:'2024 ESC Guidelines for the management of atrial fibrillation, Eur Heart J 2024',doi:'10.1093/eurheartj/ehae176'}},
  hasbled:{guide:'Pisters 2010 · ESC 2024 (không chỉ định thang cụ thể)',ranges:{},
    info:{use:'Hệ thống hóa việc tìm yếu tố nguy cơ chảy máu có thể sửa được ở người rung nhĩ dùng chống đông và xác định ai cần theo dõi sát hơn.',limits:'ESC 2024 không khuyến cáo một thang chảy máu cụ thể và nói rõ không dùng thang chảy máu để quyết định bắt đầu hay ngừng chống đông; khả năng dự báo chỉ ở mức khiêm tốn.',how:'Chín mục, mỗi mục 1 điểm: tăng huyết áp không kiểm soát, suy thận, suy gan, đột quỵ, chảy máu trước đó, INR dao động, tuổi trên 65, thuốc làm tăng chảy máu và rượu quá mức. Từ 3 điểm thường được xem là nguy cơ cao.',source:'Pisters R và cs., Chest 2010; bối cảnh sử dụng theo ESC rung nhĩ 2024',doi:''}},
  heart:{guide:'Six 2008 · bối cảnh ESC ACS 2023, ACC/AHA ACS 2025',ranges:{},
    info:{use:'Phân tầng nguy cơ biến cố tim mạch lớn trong khoảng sáu tuần ở người đau ngực cấp tại cấp cứu, cùng với troponin nối tiếp và đánh giá lâm sàng.',limits:'Không dùng đơn độc để cho xuất viện, đặc biệt khi đau ngực đang diễn tiến, huyết động không ổn định, ECG thiếu máu rõ hoặc troponin độ nhạy cao chưa đủ thời gian; mục bệnh sử mang tính chủ quan.',how:'Năm thành phần History, ECG, Age, Risk factors và Troponin, mỗi thành phần 0–2 điểm, tổng 0–10; thường chia 0–3 thấp, 4–6 trung bình và 7–10 cao.',source:'Six AJ và cs., Neth Heart J 2008; Backus BE và cs., Int J Cardiol 2013',doi:''}},
  timi:{guide:'Antman/Morrow 2000 · ESC ACS 2023, ACC/AHA ACS 2025',ranges:{},
    info:{use:'Ước tính tiên lượng sớm trong đau thắt ngực không ổn định/NSTEMI hoặc STEMI bằng hai thang riêng biệt.',limits:'Hai thang có đầu ra và mốc thời gian khác nhau nên không được trộn; chúng ra đời trước thực hành troponin độ nhạy cao và tái tưới máu hiện đại, vì vậy phần trăm tuyệt đối có thể lệch với quần thể ngày nay.',how:'UA/NSTEMI cộng bảy mục nhị phân để ước tính tử vong, nhồi máu mới/tái phát hoặc tái tưới máu khẩn trong 14 ngày; STEMI cộng điểm có trọng số 0–14 để ước tính tử vong 30 ngày.',source:'Antman EM và cs., JAMA 2000 (UA/NSTEMI); Morrow DA và cs., Circulation 2000 (STEMI)',doi:''}},
  grace:{guide:'GRACE gốc 2003 · ESC ACS 2023, ACC/AHA ACS 2025',ranges:{age:{phys:[0,120],apply:null,unit:'tuổi'},hr:{phys:[20,300],apply:null,unit:'lần/phút'},sbp:{phys:[30,300],apply:null,unit:'mmHg'},cr:{phys:[10,3000],apply:null,unit:'µmol/L'}},
    info:{use:'Phân tầng nguy cơ tử vong lúc nhập viện trong hội chứng vành cấp; điểm trên 140 là một tiêu chí nguy cơ cao của NSTE-ACS trong ESC 2023, khi đó xâm lấn sớm trong 24 giờ nên được cân nhắc (không phải y lệnh tự động).',limits:'Bảng điểm trong app là nomogram GRACE gốc cho tử vong nội viện, không phải mô hình liên tục GRACE 2.0; ngưỡng và phần trăm cho STEMI, NSTE-ACS, nội viện và sáu tháng không giống nhau nên không nên gộp một câu diễn giải.',how:'Cộng điểm theo dải tuổi, nhịp tim, huyết áp tâm thu và creatinine, cộng Killip 0/20/39/59, ngừng tuần hoàn 39, lệch ST 28 và men tim tăng 14; tổng tối đa 372.',source:'Granger CB và cs., Arch Intern Med 2003; ESC hội chứng vành cấp 2023',doi:''}},
  killip:{guide:'Killip 1967 · ESC ACS 2023, ACC/AHA ACS 2025',ranges:{},
    info:{use:'Mô tả nhanh mức suy tim sung huyết đi kèm nhồi máu cơ tim cấp lúc khám.',limits:'Chỉ là phân độ lâm sàng, không xác định nguyên nhân hay thay siêu âm tim; phần trăm tử vong kèm theo thay đổi mạnh theo thời đại tái tưới máu nên không nên trình bày như tiên lượng cố định cho từng người.',how:'Độ I không suy tim, II ran ẩm/T3/tĩnh mạch cổ nổi, III phù phổi, IV sốc tim.',source:'Killip T, Kimball JT, Am J Cardiol 1967',doi:''}},
  scai:{guide:'SCAI 2026',ranges:{},
    info:{use:'Xếp giai đoạn sốc tim từ nguy cơ đến nguy kịch để trao đổi trong nhóm điều trị và theo dõi quỹ đạo diễn tiến.',limits:'Cần bằng chứng giảm tưới máu mô và quỹ đạo theo thời gian; chỉ chọn một mô tả tổng quát thì dễ xếp sai. App chưa tiếp cận bảng chi tiết SCAI 2026 nên cố ý không thêm ngưỡng lactate cứng chưa đọc bảng gốc.',how:'A nguy cơ, B bắt đầu bất ổn huyết động nhưng chưa giảm tưới máu, C có giảm tưới máu mô (giai đoạn C không được định nghĩa bằng thuốc đang dùng), D xấu đi dù điều trị, E nguy kịch. Ký hiệu (A) chỉ thêm khi có ngừng tuần hoàn và khả năng hồi phục thần kinh chưa chắc chắn.',source:'SCAI SHOCK Stage Classification, cập nhật 2026 (nền Naidu SS và cs. 2022); bảng chi tiết 2026 chưa tiếp cận văn bản gốc',doi:''}},
  nyha:{guide:'NYHA · ESC suy tim 2026',ranges:{},
    info:{use:'Ghi nhận mức hạn chế hoạt động do triệu chứng suy tim và theo dõi thay đổi cơ năng theo thời gian.',limits:'Mang tính chủ quan và bị ảnh hưởng bởi bệnh phổi, thiếu máu, béo phì hay ít vận động; không chẩn đoán suy tim và không thay phân suất tống máu hay peptide lợi niệu. ESC suy tim 2026 mở rộng HFrEF cho LVEF <50% và bỏ nhóm HFmrEF; NYHA vẫn chỉ mô tả cơ năng, không quyết định kiểu hình.',how:'Độ I không hạn chế hoạt động thường, II hạn chế nhẹ, III hạn chế rõ và IV có triệu chứng cả khi nghỉ.',source:'New York Heart Association, Nomenclature and Criteria for Diagnosis of Diseases of the Heart, 1964',doi:''}},
  framingham:{guide:'Framingham 1971 · ESC suy tim 2026',ranges:{},
    info:{use:'Tiêu chuẩn dịch tễ kinh điển hỗ trợ nhận diện hội chứng suy tim sung huyết từ triệu chứng và dấu hiệu.',limits:'Không phải con đường chẩn đoán hiện đại đơn độc; nhiều mục không đặc hiệu và cần peptide lợi niệu, ECG, X-quang và siêu âm tim để xác định kiểu hình cùng nguyên nhân.',how:'Đạt tiêu chuẩn khi có ít nhất hai tiêu chuẩn chính, hoặc một chính kèm ít nhất hai phụ, với điều kiện tiêu chuẩn phụ không giải thích tốt hơn bởi bệnh khác.',source:'McKee PA và cs., N Engl J Med 1971 (Framingham Heart Study)',doi:''}},
  ehra:{guide:'ESC 2024 AF',ranges:{},
    info:{use:'Đánh giá gánh nặng triệu chứng rung nhĩ trước và sau thay đổi điều trị kiểm soát tần số hoặc nhịp.',limits:'Triệu chứng khó thở, mệt hay hồi hộp có thể do bệnh đồng mắc; phân độ không quyết định chống đông.',how:'mEHRA 1 không triệu chứng, 2a nhẹ và không gây khó chịu, 2b gây khó chịu nhưng chưa hạn chế sinh hoạt, 3 hạn chế sinh hoạt, 4 làm ngừng sinh hoạt.',source:'Wynn GJ và cs., Europace 2014; ESC rung nhĩ 2024',doi:''}},
  padua:{guide:null,ranges:{},
    info:{use:'Ước tính nguy cơ thuyên tắc huyết khối tĩnh mạch ở người bệnh nội khoa nhập viện để cân nhắc dự phòng.',limits:'Không áp dụng máy móc cho phẫu thuật, thai kỳ, ung thư ngoại trú hay người đã chống đông; luôn phải đánh giá chảy máu và tình trạng vận động dự kiến.',how:'Cộng 3 điểm cho ung thư hoạt động, VTE trước đó, giảm vận động ít nhất ba ngày và tăng đông đã biết; 2 cho chấn thương/phẫu thuật gần đây; 1 cho sáu mục còn lại. Từ 4 điểm là nguy cơ cao trong nghiên cứu gốc.',source:'Barbar S và cs., J Thromb Haemost 2010',doi:''}},
  improve:{guide:null,ranges:{},
    info:{use:'Ước tính nguy cơ chảy máu nặng và có ý nghĩa lâm sàng trong lúc nằm viện ở người bệnh nội khoa cấp, để đặt cạnh nguy cơ VTE.',limits:'Không phải chống chỉ định tuyệt đối với dự phòng bằng thuốc; quyết định còn phụ thuộc tổn thương đang chảy máu, thủ thuật sắp tới, tiểu cầu và khả năng dùng biện pháp cơ học.',how:'Cộng 13 yếu tố có trọng số từ 1 đến 4,5 điểm, tránh cộng trùng hai dải tuổi và hai mức suy thận; từ 7 điểm là nguy cơ chảy máu cao.',source:'Decousus H và cs., Chest 2011 (IMPROVE)',doi:''}},
  wells:{guide:null,ranges:{},
    info:{use:'Ước tính xác suất lâm sàng trước xét nghiệm khi nghi thuyên tắc phổi hoặc huyết khối tĩnh mạch sâu chi dưới, nhằm chọn D-dimer hay hình ảnh.',limits:'Không dùng để trì hoãn hồi sức/CTPA khi huyết động không ổn định; thang DVT không dành cho chi trên, còn mục chẩn đoán khả dĩ nhất phụ thuộc phán đoán lâm sàng. D-dimer phải theo ngưỡng xét nghiệm và phác đồ đã chọn.',how:'PE cộng bảy mục có trọng số: hai mức ≤4/>4, ba mức <2, 2–6, >6. DVT: hai mức <2/≥2, ba mức ≤0, 1–2, ≥3. App hiện cả hai mô hình và không trộn Wells với D-dimer hiệu chỉnh tuổi hay YEARS một cách vô điều kiện — đó là các phác đồ riêng ngoài app, tiêu chí của chúng ghi trong phần chiến lược khi dải điểm cần tới.',source:'Wells PS và cs., Lancet 1997 và N Engl J Med 2003 (DVT); Wells PS và cs., Thromb Haemost 2000 (PE)',doi:''}},
  spesi:{guide:'Jiménez 2010 · ESC PE, AHA/ACC PE 2026',ranges:{},
    info:{use:'Nhận diện nhóm thuyên tắc phổi cấp nguy cơ tử vong 30 ngày thấp khi không có mục nào, sau khi đã loại trừ mất ổn định huyết động.',limits:'Điểm từ 1 không tự nó phân biệt nguy cơ trung bình-thấp với trung bình-cao; vẫn cần hình ảnh thất phải và troponin theo ESC, và quyết định xuất viện còn phụ thuộc oxy, đau, bệnh đồng mắc cùng điều kiện theo dõi.',how:'Sáu mục mỗi mục 1 điểm: tuổi trên 80, ung thư, bệnh tim phổi mạn, nhịp tim từ 110, huyết áp tâm thu dưới 100 và SpO2 dưới 90%; 0 là điểm độ nặng thấp, từ 1 là điểm độ nặng tăng/không thấp — không phải thuyên tắc phổi nguy cơ cao, vì nguy cơ cao cần mất ổn định huyết động. AHA/ACC PE 2026 xếp bối cảnh A–E; chi tiết từng hạng chưa tiếp cận văn bản gốc.',source:'Jiménez D và cs., Arch Intern Med 2010',doi:''}},
  h2fpef:{guide:'Reddy 2018 · ESC suy tim 2026',ranges:{},
    info:{use:'Ước tính dải xác suất HFpEF ở người khó thở khi gắng sức chưa rõ nguyên nhân và LVEF ≥50%. ESC suy tim 2026 mở rộng HFrEF cho LVEF <50% và bỏ HFmrEF, nên thang này chỉ thuộc nhánh LVEF bảo tồn.',limits:'Nhóm 2–5 thường chưa kết luận được và có thể cần siêu âm gắng sức hoặc huyết động xâm lấn; rung nhĩ chiếm 3 điểm nên thang dễ cao dù khó thở do nguyên nhân khác.',how:'BMI trên 30 được 2, rung nhĩ 3, còn dùng ít nhất hai thuốc hạ áp, áp lực động mạch phổi tâm thu trên 35 mmHg, tuổi trên 60 và E/e′ trên 9 mỗi mục 1; tổng 0–9.',source:'Reddy YNV và cs., Circulation 2018',doi:'10.1161/CIRCULATIONAHA.118.034646'}},
  qtc:{guide:null,ranges:{qt:{phys:[200,800],apply:null,unit:'ms'},hr:{phys:[20,300],apply:null,unit:'lần/phút'}},
    info:{use:'Chuẩn hóa khoảng QT theo nhịp tim để sàng lọc QT kéo dài và theo dõi thuốc có nguy cơ xoắn đỉnh.',limits:'Công thức kém tin cậy khi QRS rộng, rung nhĩ, sóng U dính sóng T hoặc nhịp rất nhanh/chậm; Kéo dài là QTc ≥450 ms ở nam, ≥460 ms ở nữ (không phải trên các số này); 470/480 ms xấp xỉ bách phân vị 99 và ≥500 ms là cảnh báo mạnh. App hiện cả Bazett lẫn Fridericia và ghi rõ công thức nào đang gắn nhãn.',how:'RR tính bằng giây. Bazett lấy QT chia căn bậc hai RR; Fridericia lấy QT chia căn bậc ba RR và thường ít lệch hơn ở nhịp cực trị.',source:'Bazett HC, Heart 1920; Fridericia LS, Acta Med Scand 1920',doi:''}},
  map:{guide:null,ranges:{sbp:{phys:[30,300],apply:null,unit:'mmHg'},dbp:{phys:[10,200],apply:null,unit:'mmHg'}},
    info:{use:'Ước tính áp lực tưới máu động mạch trung bình từ huyết áp tâm thu và tâm trương đo không xâm lấn.',limits:'Công thức một phần ba chỉ là xấp xỉ và sai lệch khi nhịp rất nhanh, loạn nhịp, hẹp/hở van động mạch chủ nặng hoặc dùng bóng đối xung; mục tiêu 65 mmHg không phải mục tiêu chung cho mọi bệnh cảnh: ngoài sốc nhiễm khuẩn app chỉ báo con số, không tô đỏ và không gợi dịch hay vận mạch. Tiêu chí định nghĩa sốc nhiễm khuẩn Sepsis-3 (cần vận mạch giữ MAP ≥65 kèm lactate >2 mmol/L dù đã bù dịch) khác với mục tiêu điều trị ban đầu.',how:'MAP xấp xỉ bằng huyết áp tâm thu cộng hai lần huyết áp tâm trương, tất cả chia ba.',source:'Sinh lý tim mạch chuẩn; mục tiêu ban đầu trong sốc nhiễm khuẩn: Surviving Sepsis Campaign 2026 (65 mmHg, khoảng 60–65 khi tuổi ≥65)',doi:''}},
  mmrc:{guide:'GOLD 2026',ranges:{},
    info:{use:'Đo mức khó thở liên quan hoạt động hằng ngày, thường dùng trong đánh giá triệu chứng COPD.',limits:'Chỉ đo khó thở, không đo ho, đờm, giấc ngủ hay năng lượng; bệnh tim, thiếu máu và thể lực kém cũng làm điểm cao. App không có CAAT hay thang xếp nhóm GOLD, nên mMRC ở đây chỉ là trục khó thở.',how:'Chọn một độ từ 0, chỉ khó thở khi gắng sức nặng, đến 4, quá khó thở để ra khỏi nhà hoặc thay quần áo; từ 2 thường xem là nhiều triệu chứng trong GOLD.',source:'Bestall JC và cs., Thorax 1999; GOLD Report 2026',doi:''}},
  arf:{guide:'1493/QĐ-BYT 2015 (định tính)',ranges:{},
    info:{use:'Đối chiếu khí máu và danh sách dấu hiệu lâm sàng với mô tả suy hô hấp cấp của Bộ Y tế 2015 trong lúc đang đánh giá và hỗ trợ oxy.',limits:'Bảng ba mức trung bình/nặng/nguy kịch của bản trước không có trong 1493/QĐ-BYT 2015 nên đã bị bỏ. Văn bản 2015 mô tả hai mức nặng và nguy kịch một cách định tính và chưa được thẩm định như thang điểm; app vì thế không phân độ tự động và không tự chỉ định đặt nội khí quản.',how:'Tiêu chí khí máu 2015: PaO2 <60 mmHg khi thở khí phòng và/hoặc PaCO2 >50 mmHg, đặt cạnh các dấu hiệu lâm sàng định tính. Bác sĩ tự xếp nặng hay nguy kịch từ toàn cảnh, khí máu và đáp ứng điều trị.',source:'Bộ Y tế, 1493/QĐ-BYT 2015 (suy hô hấp cấp)',doi:''}},
  curb65:{guide:'Lim 2003 · ATS/IDSA 2019, NICE NG250 2025',ranges:{},
    info:{use:'Hỗ trợ tiên lượng tử vong 30 ngày và quyết định nơi điều trị trong viêm phổi mắc phải cộng đồng ở người lớn.',limits:'Không xét giảm oxy máu, bệnh đồng mắc, khả năng uống thuốc hay hoàn cảnh xã hội; người trẻ nặng có thể điểm thấp. CRB-65 bỏ urea có ngưỡng riêng, không phải chỉ để trống một mục của CURB-65.',how:'Mỗi mục lú lẫn mới, urea trên 7 mmol/L (BUN >19,6 mg/dL), nhịp thở từ 30, huyết áp thấp và tuổi từ 65 được 1 điểm; 0–1 thấp, 2 trung bình, 3–5 cao. ATS/IDSA 2019 ưu tiên PSI (app không có thang này) hơn CURB-65 cho quyết định nhập viện khi tính được, còn NICE NG250 (2025) vẫn giữ CURB-65; ICU xét theo tiêu chí viêm phổi nặng ATS (1 chính hoặc ≥3 phụ), không theo mốc CURB.',source:'Lim WS và cs., Thorax 2003',doi:''}},
  pf:{guide:null,ranges:{pao2:{phys:[20,700],apply:null,unit:'mmHg'},spo2:{phys:[30,100],apply:null,unit:'%'},fio2:{phys:[21,100],apply:null,unit:'%'}},
    info:{use:'Chuẩn hóa mức oxy hóa theo FiO2 và, khi đủ các tiêu chí còn lại, xếp mức ARDS ở người đặt nội khí quản.',limits:'Tỷ số một mình không chẩn đoán ARDS; cần khởi phát trong một tuần, mờ hai bên không giải thích đủ bởi suy tim/quá tải dịch và điều kiện hỗ trợ hô hấp. S/F chỉ dùng khi SpO2 không quá 97%.',how:'P/F bằng PaO2 mmHg chia FiO2 dạng thập phân; S/F thay PaO2 bằng SpO2 phần trăm. Ở người đặt nội khí quản với PEEP ≥5 cmH2O, định nghĩa toàn cầu 2024 phân độ được cả bằng P/F (200< P/F ≤300, 100< P/F ≤200, ≤100) lẫn S/F (235< S/F ≤315, 148< S/F ≤235, ≤148; S/F chỉ khi SpO2 ≤97%). Chưa đặt nội khí quản thì chỉ có ngưỡng vào định nghĩa, không có phân độ. App phân dải trước khi làm tròn.',source:'Matthay MA và cs., A New Global Definition of ARDS, Am J Respir Crit Care Med 2024',doi:'10.1164/rccm.202303-0558WS'}},
  score2dm:{guide:'ESC 2023 đái tháo đường',ranges:{age:{phys:[0,120],apply:[40,69],unit:'tuổi'},sbp:{phys:[50,300],apply:null,unit:'mmHg'},tc:{phys:[1,20],apply:null,unit:'mmol/L'},hdl:{phys:[0.2,4],apply:null,unit:'mmol/L'},dmAge:{phys:[0,120],apply:null,unit:'tuổi'},hba1c:{phys:[3,20],apply:null,unit:'%'},egfr:{phys:[2,200],apply:null,unit:'mL/min/1,73m²'}},
    info:{use:'Ước tính nguy cơ tim mạch 10 năm ở người đái tháo đường típ 2 từ 40 đến 69 tuổi chưa có ASCVD hay tổn thương cơ quan đích nặng.',limits:'Mô hình hiệu chuẩn cho châu Âu và không có vùng Việt Nam; tổn thương cơ quan đích nặng của ESC 2023 gồm eGFR <45, hoặc eGFR 45–59 kèm uACR 3–30 mg/mmol, hoặc uACR >30 mg/mmol (>300 mg/g), hoặc bệnh vi mạch ở ít nhất ba vị trí — app ghi đủ cả bốn ở ô tích. Bản này đã sửa lỗi tương tác tuổi–đái tháo đường của bản trước theo phụ lục phương pháp gốc.',how:'Mở rộng SCORE2 bằng tuổi chẩn đoán đái tháo đường, HbA1c IFCC và log eGFR cùng số hạng bình phương, rồi hiệu chuẩn theo giới và vùng nguy cơ châu Âu.',source:'SCORE2-Diabetes Working Group, Eur Heart J 2023; ESC đái tháo đường và bệnh tim mạch 2023',doi:'10.1093/eurheartj/ehad260'}},
  bmi:{guide:'Asia-Pacific (IDI/WPRO) 2000',ranges:{wt:{phys:[2,400],apply:null,unit:'kg'},ht:{phys:[50,250],apply:null,unit:'cm'}},
    info:{use:'Phân loại cân nặng người trưởng thành châu Á, đồng thời tính diện tích da và cân nặng lý tưởng tham khảo.',limits:'BMI không phân biệt cơ với mỡ và không dùng các ngưỡng này cho trẻ em, thai kỳ hay phù/cổ trướng nhiều; vòng eo vẫn cần thiết. Cân nặng lý tưởng Devine không phải cân nặng mục tiêu cho mọi quyết định liều thuốc.',how:'BMI bằng kg chia bình phương chiều cao mét; ngưỡng châu Á 23, 25 và 30 theo Asia-Pacific 2000; app hiện song song phân loại quốc tế 25/30 vì hai hệ vẫn cùng tồn tại trong hồ sơ và nghiên cứu, và nhắc vòng eo vì BMI không nhìn thấy mỡ nội tạng. BSA Mosteller bằng căn bậc hai của cân nặng nhân chiều cao cm chia 3600.',source:'IDI/WPRO, The Asia-Pacific Perspective 2000; Mosteller RD, N Engl J Med 1987; Devine BJ 1974',doi:''}},
  glucose:{guide:'ADA 2026 · ADAG 2008',ranges:{glu:{phys:[0.5,100],apply:null,unit:'mmol/L'},a1c:{phys:[3,20],apply:null,unit:'%'}},
    info:{use:'Quy đổi glucose giữa mmol/L và mg/dL, và diễn giải HbA1c thành glucose trung bình ước tính để trao đổi với người bệnh.',limits:'eAG là giá trị trung bình quần thể, không thay glucose đo thật; HbA1c lệch khi thiếu máu, bệnh huyết sắc tố, thai kỳ, suy thận nặng hoặc hồng cầu sống bất thường. App hỏi bối cảnh vì cùng một HbA1c mang hai nghĩa: chưa chẩn đoán thì 5,7–6,4% là tiền đái tháo đường và ≥6,5% là vùng chẩn đoán cần hai kết quả bất thường xác nhận (trừ tăng glucose rõ kèm triệu chứng); đã đái tháo đường thì mục tiêu cá thể hóa — dưới 7% cho nhiều người, dưới 6,5% nếu đạt được an toàn, dưới 8% khi suy yếu. Không còn dải màu 6,5/7,5 tự đặt.',how:'Glucose mg/dL xấp xỉ mmol/L nhân 18,018. eAG mg/dL bằng 28,7 nhân HbA1c trừ 46,7, rồi app quy đổi chính con số đó sang mmol/L (chia 18,018) nên hai đơn vị luôn khớp nhau và khớp bảng ADA; dạng 1,59 nhân HbA1c trừ 2,59 trong bài gốc đã làm tròn hệ số nên lệch 0,1 ở vài mốc.',source:'Nathan DM và cs., Diabetes Care 2008 (ADAG); ADA Standards of Care 2026',doi:''}},
  corr_na:{guide:'Katz 1973 · Hillier 1999 · ADA/EASD 2024',ranges:{na:{phys:[80,200],apply:null,unit:'mmol/L'},glu:{phys:[0.5,100],apply:null,unit:'mmol/L'}},
    info:{use:'Ước tính natri sẽ ra sao khi glucose trở về gần bình thường trong tăng glucose máu nặng, hỗ trợ hiểu trương lực. App không chọn dịch truyền thay bác sĩ.',limits:'Là hiệu chỉnh kinh nghiệm, không phải natri đo được; hai hệ số cho kết quả khác nhau đáng kể ở glucose rất cao và không nên dùng một mình để quyết định tốc độ truyền.',how:'Cộng 1,6 theo Katz hoặc 2,4 theo Hillier cho mỗi 5,55 mmol/L glucose vượt 5,55 mmol/L.',source:'Katz MA, N Engl J Med 1973; Hillier TA và cs., Am J Med 1999',doi:''}},
  osm_ag:{guide:'ADA/EASD 2024 (Umpierrez) · ADA 2026',ranges:{na:{phys:[80,200],apply:null,unit:'mmol/L'},cl:{phys:[50,170],apply:null,unit:'mmol/L'},hco3:{phys:[2,60],apply:null,unit:'mmol/L'},glu:{phys:[0.5,100],apply:null,unit:'mmol/L'},urea:{phys:[0.5,100],apply:null,unit:'mmol/L'},alb:{phys:[5,70],apply:null,unit:'g/L'}},
    info:{use:'Tính áp lực thẩm thấu huyết thanh và khoảng trống anion có hiệu chỉnh albumin khi đánh giá tăng glucose máu hay toan chuyển hóa.',limits:'Tăng thẩm thấu theo đồng thuận ADA/EASD 2024 là hiệu quả >300 mOsm/kg hoặc toàn phần >320; app chỉ nói đạt hay chưa đạt tiêu chí thẩm thấu của HHS, vì thẩm thấu và anion gap đơn độc không chẩn đoán được HHS hay DKA. DKA 2024 cần glucose ≥11,1 mmol/L hoặc tiền sử đái tháo đường, kèm β-hydroxybutyrate ≥3,0 mmol/L hoặc ceton niệu ≥2+, và pH <7,3 và/hoặc HCO3 <18 mmol/L — anion gap không còn là tiêu chí hàng đầu. Khoảng tham chiếu anion gap phụ thuộc xét nghiệm.',how:'Áp lực thẩm thấu toàn phần bằng hai lần natri cộng glucose cộng urea, đều theo mmol/L. Anion gap bằng natri trừ clorua trừ bicarbonate, rồi cộng 0,25 cho mỗi g/L albumin dưới 40.',source:'Figge J và cs., J Lab Clin Med 1991 (protein huyết thanh) và Crit Care Med 1998 (anion gap, albumin); đồng thuận ADA/EASD về cấp cứu tăng glucose, Diabetes Care 2024; ADA Standards of Care 2026 cho bối cảnh cấp cứu tăng glucose',doi:''}},
  bwps:{guide:'Burch-Wartofsky 1993 · ATA cường giáp 2016',ranges:{},
    info:{use:'Hỗ trợ nhận diện cơn bão giáp từ nhiệt độ, thần kinh, tiêu hóa-gan, nhịp tim, suy tim, rung nhĩ và yếu tố thúc đẩy.',limits:'Nhiễm khuẩn và bệnh nặng khác có thể làm điểm cao, trong khi chẹn beta hay hạ sốt có thể làm điểm thấp giả; không chờ đủ điểm mới điều trị nếu lâm sàng rất gợi ý. ATA cường giáp 2016 vẫn là bản hiện hành của hội đó; ETA 2026 có biến thể khác ở bảng nhiệt độ, app giữ bảng Burch-Wartofsky gốc và ghi rõ thay vì trộn hai bảng.',how:'Cộng điểm có trọng số của bảy nhóm; dưới 25 ít khả năng, 25–44 dọa bão giáp và từ 45 rất gợi ý bão giáp trong thang gốc.',source:'Burch HB, Wartofsky L, Endocrinol Metab Clin North Am 1993',doi:''}},
  findrisc:{guide:'FINDRISC sửa đổi châu Á (ModAsian)',ranges:{},
    info:{use:'Sàng lọc không xâm lấn nguy cơ đái tháo đường típ 2 trong 10 năm để quyết định ai nên xét nghiệm glucose hoặc HbA1c.',limits:'App dùng ngưỡng ModAsian làm mặc định cho Việt Nam (BMI <23 = 0, 23–<25 = 1, ≥25 = 3; eo nam <82/82–90/>90 cm, nữ <72/72–80/>80 cm) thay vì ngưỡng Phần Lan, và bỏ phần trăm cá nhân Phần Lan vì nó không chuyển được sang dân số này. Điểm không chẩn đoán đái tháo đường; BMI ≥23 kèm yếu tố nguy cơ đã đủ lý do xét nghiệm, không cần chờ 15 điểm.',how:'Tám câu hỏi về tuổi, BMI, vòng eo, vận động, rau quả, thuốc tăng huyết áp, glucose cao trước đây và tiền sử gia đình, tổng 0–26.',source:'Lindström J, Tuomilehto J, Diabetes Care 2003; ngưỡng sửa đổi châu Á (ModAsian)',doi:''}},
  lt4:{guide:'ATA 2014 · ETA 2025 · ATA thai kỳ 2026',ranges:{wt:{phys:[2,400],apply:null,unit:'kg'}},
    info:{use:'Ước tính liều levothyroxine thay thế đầy đủ ở người trưởng thành suy giáp nguyên phát và nhắc khởi liều thấp khi cao tuổi hay bệnh mạch vành.',limits:'Không áp dụng máy móc cho suy giáp trung ương, sau ung thư tuyến giáp cần ức chế TSH, hấp thu kém hay béo phì nặng. Thai kỳ không có hệ số nhân chung: người đã dùng levothyroxine thường tăng khoảng 20–30% ngay khi thử thai dương tính (ATA thai kỳ 2026), còn mới chẩn đoán và suy giáp dưới lâm sàng là hai tình huống khác — app chỉ hướng dẫn bằng chữ ở nhánh thai, không tự tính liều.',how:'Liều đầy đủ thường khoảng 1,6 mcg/kg/ngày ở người trẻ khỏe; bệnh mạch vành thường bắt đầu 12,5–25 mcg/ngày; tuổi ≥65 là nhóm riêng, khởi thấp hơn liều đầy đủ và tăng chậm tùy lâm sàng chứ không tự động cùng liều với bệnh mạch vành. TSH kiểm tra lại sau 6 tuần (ETA 2025).',source:'Jonklaas J và cs., Thyroid 2014 (ATA); ETA suy giáp 2025; ATA thai kỳ 2026',doi:''}},
  egfr:{guide:'KDIGO 2024',ranges:{cr:{phys:[10,3000],apply:null,unit:'µmol/L'},age:{phys:[0,120],apply:[18,120],unit:'tuổi'}},
    info:{use:'Ước tính mức lọc cầu thận ở người trưởng thành từ creatinine chuẩn hóa, tuổi và giới để phân giai đoạn thận và theo dõi xu hướng.',limits:'Chỉ đúng khi creatinine tương đối ổn định; lệch ở AKI, khối cơ cực trị, cắt cụt, thai kỳ, ăn nhiều thịt/creatine và thuốc chặn bài tiết creatinine. Nhập thêm cystatin C thì app tính CKD-EPI 2021 creatinine–cystatin và lấy nó làm số chính, đúng hướng KDIGO 2024 khi quyết định phụ thuộc độ chính xác. Kết quả là hạng GFR của lần đo này, không phải chẩn đoán bệnh thận mạn từ một lần đo.',how:'CKD-EPI 2021 dùng hàm spline của creatinine chia 0,7 ở nữ hoặc 0,9 ở nam, nhân 0,9938 lũy thừa tuổi và 1,012 nếu nữ; không có hệ số chủng tộc. Bản creatinine–cystatin 2021: 135 × min(SCr/κ,1)^α × max(SCr/κ,1)^−0,544 × min(SCys/0,8,1)^−0,323 × max(SCys/0,8,1)^−0,778 × 0,9961^tuổi × 0,963 nếu nữ (κ 0,7/0,9, α −0,219/−0,144).',source:'Inker LA và cs., N Engl J Med 2021; KDIGO CKD 2024',doi:''}},
  crcl:{guide:'Cockcroft-Gault 1976 · FDA 2024',ranges:{age:{phys:[0,120],apply:[18,120],unit:'tuổi'},wt:{phys:[2,400],apply:null,unit:'kg'},cr:{phys:[10,3000],apply:null,unit:'µmol/L'}},
    info:{use:'Ước tính độ thanh thải creatinine khi nhãn thuốc hoặc nghiên cứu gốc dùng Cockcroft–Gault để chỉnh liều.',limits:'Cân nặng thực làm kết quả cao giả ở béo phì/phù và công thức hỏng khi creatinine chưa ổn định; không thay eGFR để chẩn đoán CKD. Không có luật chống đông chung suy từ một con số này: nhãn từng thuốc quyết định công thức và ngưỡng, và FDA 2024 chấp nhận eGFR tuyệt đối (không chuẩn hóa 1,73 m²) trong nhiều bối cảnh chỉnh liều.',how:'Lấy 140 trừ tuổi, nhân cân nặng kg, chia cho 72 nhân creatinine mg/dL; nữ nhân thêm 0,85.',source:'Cockcroft DW, Gault MH, Nephron 1976',doi:''}},
  kdigo_ckd:{guide:'KDIGO 2024 · 2388/QĐ-BYT 2024',ranges:{egfr:{phys:[2,200],apply:null,unit:'mL/min/1,73m²'},uacr:{phys:[0,1000],apply:null,unit:'mg/mmol'}},
    info:{use:'Xếp bệnh thận mạn theo eGFR và albumin niệu, rồi đọc nguy cơ tổng hợp trên ma trận KDIGO để lên kế hoạch theo dõi.',limits:'CKD cần bất thường kéo dài ít nhất ba tháng; một eGFR hay uACR đơn độc trong bệnh cấp chưa đủ. Nguyên nhân bệnh thận vẫn là một phần của phân loại CGA.',how:'G1 từ 90 xuống G5 dưới 15 mL/min/1,73m²; A1 uACR dưới 3, A2 3–30 và A3 trên 30 mg/mmol. Ô giao nhau cho nguy cơ và tần suất theo dõi tối thiểu mỗi năm của chính ô đó (G1: 1,1,3; G2: 1,1,3; G3a: 1,2,3; G3b: 2,3,3; G4: 3,3,4+; G5: 4+,4+,4+). Thuốc bảo vệ thận được đánh giá theo điều kiện của từng người, không tự động theo ô màu.',source:'KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of CKD, Kidney Int 2024',doi:''}},
  kdigo_aki:{guide:'KDIGO AKI 2012 (2026 còn dự thảo)',ranges:{base:{phys:[10,3000],apply:null,unit:'µmol/L'},curr:{phys:[10,3000],apply:null,unit:'µmol/L'}},
    info:{use:'Chẩn đoán và phân giai đoạn tổn thương thận cấp từ thay đổi creatinine, lượng nước tiểu và nhu cầu thay thế thận.',limits:'Thời gian là một phần của tiêu chí: tăng ít nhất 26,5 µmol/L phải trong 48 giờ, còn tăng ít nhất 1,5 lần phải đã biết hoặc giả định trong bảy ngày, nên app hỏi riêng và không phân độ theo creatinine khi chưa rõ. Creatinine nền không chắc chắn là nguồn sai lớn nhất.',how:'Giai đoạn 1 là 1,5–1,9 lần nền hoặc tăng ít nhất 26,5 µmol/L trong 48 giờ; 2 là 2–2,9 lần; 3 là từ 3 lần, tăng cấp tới ít nhất 353,6 µmol/L (đã đạt tiêu chí AKI theo creatinine trước đã; nền cao sẵn mà mức tăng chưa đạt tiêu chí thì con số tuyệt đối một mình không cho độ 3), bắt đầu thay thế thận, hoặc tiêu chí nước tiểu tương ứng. Lấy giai đoạn nặng hơn giữa creatinine và nước tiểu.',source:'KDIGO Clinical Practice Guideline for Acute Kidney Injury, Kidney Int Suppl 2012; bản 2026 còn là dự thảo nên app chưa dùng',doi:''}},
  fena:{guide:null,ranges:{una:{phys:[0,300],apply:null,unit:'mmol/L'},sna:{phys:[80,200],apply:null,unit:'mmol/L'},ucr:{phys:[100,50000],apply:null,unit:'µmol/L'},scr:{phys:[10,3000],apply:null,unit:'µmol/L'}},
    info:{use:'Cho biết thận đang giữ natri mạnh, trung gian hay không giữ được natri trong AKI thiểu niệu. Đó là mô tả sinh lý, không phải chẩn đoán hoại tử ống thận.',limits:'Lợi tiểu, CKD, tắc nghẽn, viêm cầu thận, bệnh mạch thận và nhiễm khuẩn huyết đều có thể phá vỡ ngưỡng 1% và 2%; không dùng như xét nghiệm quyết định duy nhất.',how:'FENa phần trăm bằng natri niệu nhân creatinine máu, chia natri máu nhân creatinine niệu, rồi nhân 100, với từng cặp cùng đơn vị.',source:'Espinel CH, JAMA 1976',doi:''}},
  fwd:{guide:null,ranges:{na:{phys:[80,220],apply:null,unit:'mmol/L'},tg:{phys:[120,160],apply:null,unit:'mmol/L'},wt:{phys:[2,400],apply:null,unit:'kg'}},
    info:{use:'Ước tính lượng nước tự do còn thiếu trong tăng natri máu để lập kế hoạch bù và theo dõi.',limits:'Không gồm mất nước đang tiếp diễn, natri trong dịch đang truyền hay thay đổi glucose; App hỏi tăng natri cấp hay mạn/không rõ: mạn hoặc không rõ thì giữ trần hạ thận trọng, còn cấp trong 24–48 giờ thì không tự đưa một tốc độ duy nhất — tình huống đó cần giám sát chuyên khoa và đo natri lặp lại.',how:'Nước toàn phần ước tính bằng cân nặng nhân hệ số 0,45–0,6, rồi nhân với natri hiện tại chia natri mục tiêu trừ một.',source:'Adrogué HJ, Madias NE, N Engl J Med 2000',doi:''}},
};

const OLD_CALCULATORS = [
  // ==================== I. TIM MẠCH (18) ====================
  {
    id: 'score2', spec: 'cardio', short: 'SCORE2 & SCORE2-OP',
    vi: 'SCORE2 & SCORE2-OP (Nguy cơ tim mạch 10 năm)',
    en: 'Systematic Coronary Risk Evaluation 2 & Older Persons',
    sub: 'Ước tính nguy cơ biến cố tim mạch 10 năm (tử vong & không tử vong) ở người khỏe mạnh 40–89 tuổi.',
    guide: 'ESC 2021 / ESC-EAS 2025',
    kw: 'score2 score2-op tim mach nguy co 10 nam cvd lipid statin non-hdl',
    inputs: [
      { k:'age', t:'num', vi:'Tuổi (40–69: SCORE2; ≥70: SCORE2-OP)', en:'Age (years)', u:'tuổi' },
      { k:'sex', t:'radio', row2:true, vi:'Giới tính', en:'Sex', opts:[{v:'male',l:'Nam (Male)'},{v:'female',l:'Nữ (Female)'}] },
      { k:'smoke', t:'radio', row2:true, vi:'Hút thuốc lá hiện tại', en:'Current Smoking', opts:[{v:'0',l:'Không (No)'},{v:'1',l:'Có (Yes)'}] },
      { k:'sbp', t:'num', vi:'Huyết áp tâm thu (HATT)', en:'Systolic BP', u:'mmHg' },
      { k:'tc', t:'num', vi:'Cholesterol toàn phần (Total-C)', en:'Total Cholesterol', ut:{si:'mmol/L',cv:'mg/dL',f:38.67} },
      { k:'hdl', t:'num', vi:'HDL-Cholesterol', en:'HDL-C (Auto-tính Non-HDL-C)', ut:{si:'mmol/L',cv:'mg/dL',f:38.67} },
      { k:'ldl', t:'num', opt:true, vi:'LDL-C hiện tại (tùy chọn, để đối chiếu ngưỡng thuốc)', en:'LDL-C (optional)', ut:{si:'mmol/L',cv:'mg/dL',f:38.67} },
      { k:'reg', t:'select', def:'high', vi:'Phân vùng nguy cơ dân số (mặc định Cao theo khuyến cáo lipid Việt Nam 2024)', en:'Population Risk Region', opts:[
        {v:'low',l:'Nguy cơ thấp (Low)'},{v:'moderate',l:'Nguy cơ trung bình (Moderate)'},
        {v:'high',l:'Nguy cơ cao (High) — mặc định Việt Nam 2024'},{v:'very-high',l:'Nguy cơ rất cao (Very High)'}
      ]}
    ],
    calc: (s) => {
      const age = +s.age, tc = +s.tc, hdl = +s.hdl, nhdl = tc - hdl;
      const r = calcSCORE2Model(age, s.sex, s.smoke==='1', +s.sbp, tc, hdl, s.reg || 'high');
      const isOP = age >= 70;
      let lv = 'low', bVi = 'Nguy cơ thấp–TB', bEn = 'Low-Moderate';
      if (age < 50) { if (r>=7.5){lv='very-high';bVi='Rất cao';bEn='Very High';} else if (r>=2.5){lv='high';bVi='Cao';bEn='High';} }
      else if (age < 70) { if (r>=10){lv='very-high';bVi='Rất cao';bEn='Very High';} else if (r>=5){lv='high';bVi='Cao';bEn='High';} }
      else { if (r>=15){lv='very-high';bVi='Rất cao';bEn='Very High';} else if (r>=7.5){lv='high';bVi='Cao';bEn='High';} }
      const esc25 = r<2?'Thấp (<2%)':r<10?'Trung bình (2–<10%)':r<20?'Cao (10–<20%)':'Rất cao (≥20%)';
      const ldl = r>=20?'< 1.4 mmol/L (<55 mg/dL) & giảm ≥50%':r>=10?'< 1.8 mmol/L (<70 mg/dL) & giảm ≥50%':r>=2?'< 2.6 mmol/L (<100 mg/dL)':'< 3.0 mmol/L (<116 mg/dL)';
      const rec = lv==='very-high'?'ESC khuyến cáo điều trị yếu tố nguy cơ ở mức này; thuốc cụ thể và cường độ do bác sĩ quyết định cùng người bệnh.'
        : lv==='high'?'Nên cân nhắc điều trị yếu tố nguy cơ dựa trên lợi ích dài hạn, yếu tố tăng nặng và ý kiến người bệnh.'
        : 'Tối ưu lối sống; thuốc chưa chắc đã cần nếu không có yếu tố tăng nặng hay tình trạng tự xếp nguy cơ.';
      /* ESC/EAS 2025 tách mục tiêu LDL-C khỏi ngưỡng bắt đầu thuốc: ngưỡng
         khuyến cáo thuốc là LDL-C ≥1,8 mmol/L ở nguy cơ rất cao và ≥2,6 ở
         nguy cơ cao, dưới các mốc đó vẫn có thể cân nhắc. Mục tiêu thấp hơn
         ngưỡng thuốc không có nghĩa mọi người chưa đạt mục tiêu đều phải
         uống thuốc ngay. */
      const cat25 = r>=20?'rất cao':r>=10?'cao':r>=2?'trung bình':'thấp';
      const drug = r>=20 ? 'Ngưỡng khuyến cáo thuốc hạ lipid (ESC/EAS 2025): LDL-C ≥ 1,8 mmol/L; dưới mốc này vẫn có thể cân nhắc.'
        : r>=10 ? 'Ngưỡng khuyến cáo thuốc hạ lipid (ESC/EAS 2025): LDL-C ≥ 2,6 mmol/L; dưới mốc này vẫn có thể cân nhắc.'
        : 'ESC/EAS 2025 không đặt ngưỡng thuốc tự động cho dải này chỉ từ phần trăm; quyết định theo LDL-C, yếu tố tăng nặng và ưu tiên của người bệnh.';
      const ldlNote = s.ldl != null ? ` LDL-C đã nhập ${(+s.ldl).toFixed(2)} mmol/L (${Math.round((+s.ldl)*38.67)} mg/dL), nguy cơ ${cat25} theo dải phần trăm.` : '';
      const warnings = ['Trước khi tin phần trăm, kiểm tra tình trạng tự xếp nguy cơ cao/rất cao: bệnh thận mạn, tăng cholesterol gia đình, cholesterol toàn phần >8 hay LDL-C >4,9 mmol/L, huyết áp ≥180/110 mmHg, đái tháo đường kèm tổn thương cơ quan đích, hoặc đã có ASCVD. Có một trong các tình trạng đó thì không suy mục tiêu chỉ từ SCORE2.'];
      return {
        val: r.toFixed(1)+'%', unit: isOP?'SCORE2-OP (10 năm)':'SCORE2 (10 năm)', lv, bVi: `ESC 2021: ${bVi}`,
        vi: rec, warnings, en: `10-year fatal & non-fatal CVD risk: ${r.toFixed(1)}% (${bEn}). Non-HDL-C: ${nhdl.toFixed(1)} mmol/L.`,
        extra: `<strong>Non-HDL-C tự tính:</strong> ${nhdl.toFixed(2)} mmol/L (${Math.round(nhdl*38.67)} mg/dL)<br><strong>Phân tầng ESC/EAS 2025:</strong> ${esc25}<br><strong>Mục tiêu LDL-C nếu điều trị:</strong> ${ldl}.<br><strong>Ngưỡng thuốc, tách khỏi mục tiêu:</strong> ${drug}${ldlNote}<br>Vùng Cao là mặc định theo khuyến cáo rối loạn lipid máu Việt Nam 2024 và đổi được ở ô vùng; bốn vùng hiệu chuẩn vẫn là của châu Âu, nên mặc định này không phải hiệu chuẩn cho Việt Nam.`,
        emr: `${isOP?'SCORE2-OP':'SCORE2'}: ${r.toFixed(1)}% (ESC 2021: ${bVi}; ESC/EAS 2025: ${esc25}).`
      };
    }
  },
  {
    id: 'cha2ds2va', spec: 'cardio', short: 'CHA₂DS₂-VA (ESC 2024)',
    vi: 'CHA₂DS₂-VA — Nguy cơ đột quỵ Rung nhĩ',
    en: 'CHA₂DS₂-VA Score for Atrial Fibrillation',
    sub: 'ESC 2024: Bỏ tiêu chí giới tính nữ để đơn giản hóa chỉ định chống đông đường uống (OAC).',
    guide: 'ESC 2024 AF',
    kw: 'cha2ds2va cha2ds2-vasc rung nhi af dot quy chong dong oac noac',
    inputs: [
      { k:'c', t:'chk', pts:'+1', vi:'C — Suy tim sung huyết hoặc LVEF ≤ 40%', en:'Congestive Heart Failure / LV dysfunction' },
      { k:'h', t:'chk', pts:'+1', vi:'H — Tăng huyết áp (HA > 140/90 hoặc đang điều trị)', en:'Hypertension' },
      { k:'a2', t:'chk', pts:'+2', vi:'A₂ — Tuổi ≥ 75 tuổi', en:'Age ≥ 75 years' },
      { k:'d', t:'chk', pts:'+1', vi:'D — Đái tháo đường', en:'Diabetes Mellitus' },
      { k:'s2', t:'chk', pts:'+2', vi:'S₂ — Tiền sử đột quỵ, TIA hoặc thuyên tắc mạch', en:'Prior Stroke / TIA / Thromboembolism' },
      { k:'v', t:'chk', pts:'+1', vi:'V — Bệnh mạch máu (NMCT cũ, PAD, mảng xơ vữa ĐMC)', en:'Vascular Disease' },
      { k:'a1', t:'chk', pts:'+1', vi:'A — Tuổi 65 – 74 tuổi (không cộng thêm nếu đã ≥ 75)', en:'Age 65–74 years' },
      { k:'fem', t:'chk', pts:'0', vi:'[Tham khảo cũ] Giới tính Nữ (chỉ để đối chiếu CHA₂DS₂-VASc)', en:'Female sex (removed in ESC 2024)' }
    ],
    calc: (s) => {
      const sc = (s.c?1:0)+(s.h?1:0)+(s.a2?2:(s.a1?1:0))+(s.d?1:0)+(s.s2?2:0)+(s.v?1:0);
      const vasc = sc + (s.fem?1:0);
      const lv = sc>=2?'high':sc===1?'moderate':'low';
      /* Huy hiệu nói nguy cơ và ngưỡng của khuyến cáo, không ra y lệnh:
         app trình bày tiêu chí, bác sĩ quyết sau khi kiểm chống chỉ định. */
      const bVi = sc>=2?'Nguy cơ đột quỵ tăng — đạt ngưỡng ESC 2024 xét chống đông (≥2đ)':sc===1?'Vùng cân nhắc chống đông (1đ)':'Nguy cơ đột quỵ thấp (0đ)';
      return {
        val: sc, unit: '/ 8 điểm', lv, bVi,
        vi: sc>=2?'Điểm này đạt ngưỡng ESC 2024 khuyến cáo chống đông đường uống (Class I/C) — đó là tiêu chí để bác sĩ quyết, không phải y lệnh của app. Trước khi chốt: hẹp van hai lá do thấp vừa–nặng hay van cơ học (khi đó warfarin là đường duy nhất, DOAC chống chỉ định), chảy máu đang hoạt động, tiểu cầu, chức năng thận/gan, thuốc tương tác và thủ thuật sắp tới. HAS-BLED dùng để sửa yếu tố chảy máu và hẹn theo dõi sát, không tự nó từ chối chống đông.':sc===1?'ESC 2024 nói nên cân nhắc chống đông đường uống ở 1 điểm (Class IIa/C), không phải mặc định không. Đặt điểm này cạnh HAS-BLED, yếu tố ngoài thang (gánh rung nhĩ, nhĩ trái, bệnh thận, quỹ đạo tuổi) và ưu tiên của người bệnh rồi bác sĩ quyết; chưa dùng thì ghi rõ lý do và mốc chấm lại.':'Nguy cơ đột quỵ đủ thấp để chống đông thường gây hại nhiều hơn lợi, nhưng kiểm các ngoại lệ bất kể điểm trước khi yên tâm: bệnh cơ tim phì đại hay amyloid tim, van cơ học hoặc hẹp van hai lá do thấp; chống đông quanh chuyển nhịp là chuyện riêng của thủ thuật.',
        en: `CHA₂DS₂-VA = ${sc}/8 (Legacy CHA₂DS₂-VASc = ${vasc}/9).`,
        extra: `Đối chiếu thang điểm cũ <strong>CHA₂DS₂-VASc: ${vasc} điểm</strong>. Đánh giá kèm <strong>HAS-BLED</strong> để kiểm soát yếu tố nguy cơ chảy máu.`,
        emr: `CHA2DS2-VA: ${sc}/8 điểm (${bVi}).`
      };
    }
  },
  {
    id: 'hasbled', spec: 'cardio', short: 'HAS-BLED',
    vi: 'HAS-BLED — Nguy cơ chảy máu khi dùng chống đông',
    en: 'HAS-BLED Score for Major Bleeding Risk',
    sub: 'Đánh giá nguy cơ chảy máu nặng để kiểm soát yếu tố nguy cơ có thể điều chỉnh (≥3: nguy cơ cao).',
    guide: 'Pisters 2010 · ESC 2024',
    kw: 'has-bled hasbled chay mau xuat huyet chong dong rung nhi',
    inputs: [
      { k:'h', t:'chk', pts:'+1', vi:'H — Tăng huyết áp không kiểm soát (HATT > 160 mmHg)', en:'Uncontrolled Hypertension' },
      { k:'ar', t:'chk', pts:'+1', vi:'A — Suy thận (Lọc máu, ghép thận, Cr ≥ 200 µmol/L)', en:'Abnormal Renal Function' },
      { k:'al', t:'chk', pts:'+1', vi:'A — Suy gan (Xơ gan, Bilirubin > 2×, AST/ALT > 3×)', en:'Abnormal Liver Function' },
      { k:'s', t:'chk', pts:'+1', vi:'S — Tiền sử đột quỵ', en:'Stroke History' },
      { k:'b', t:'chk', pts:'+1', vi:'B — Tiền sử chảy máu nặng hoặc dễ chảy máu', en:'Bleeding History / Predisposition' },
      { k:'l', t:'chk', pts:'+1', vi:'L — INR dao động (TTR < 60%)', en:'Labile INR' },
      { k:'e', t:'chk', pts:'+1', vi:'E — Tuổi > 65', en:'Elderly (Age > 65)' },
      { k:'dd', t:'chk', pts:'+1', vi:'D — Dùng kèm kháng kết tập tiểu cầu / NSAIDs', en:'Concomitant Antiplatelets / NSAIDs' },
      { k:'da', t:'chk', pts:'+1', vi:'D — Lạm dụng rượu (≥ 8 đơn vị/tuần)', en:'Alcohol Excess' }
    ],
    calc: (s) => {
      const sc = ['h','ar','al','s','b','l','e','dd','da'].reduce((a,k)=>a+(s[k]?1:0),0);
      const hi = sc >= 3;
      return {
        val: sc, unit: '/ 9 điểm', lv: hi?'high':'low', bVi: hi?'Nguy cơ chảy máu cao (≥3)':'Nguy cơ thấp–TB (<3)',
        vi: hi?'HAS-BLED ≥ 3: KHÔNG tự động chống chỉ định chống đông, nhưng cần theo dõi sát và xử lý các yếu tố có thể thay đổi (kiểm soát HA, ngưng NSAIDs, giảm rượu).':'Nguy cơ chảy máu ở mức thấp–trung bình.',
        en: hi?'High bleeding risk (≥3). Address modifiable risk factors; do not automatically withhold OAC.':'Low-to-moderate bleeding risk (<3).',
        emr: `HAS-BLED: ${sc}/9 điểm (${hi?'Nguy cơ chảy máu cao':'Nguy cơ thấp-TB'}).`
      };
    }
  },
  {
    id: 'heart', spec: 'cardio', short: 'HEART Score',
    vi: 'HEART Score — Phân tầng nguy cơ Đau ngực cấp',
    en: 'HEART Score for Major Cardiac Events (MACE)',
    sub: 'Dự báo nguy cơ biến cố tim mạch lớn trong 6 tuần tại cấp cứu (đã hiệu đính chuẩn quốc tế).',
    guide: 'Six 2008 · ESC ACS 2023, ACC/AHA ACS 2025',
    kw: 'heart dau nguc cap chest pain mace troponin',
    inputs: [
      { k:'h', t:'radio', vi:'H — Bệnh sử (History)', en:'History', opts:[{v:'0',l:'0đ — Ít nghi ngờ'},{v:'1',l:'1đ — Nghi ngờ vừa'},{v:'2',l:'2đ — Rất nghi ngờ'}] },
      { k:'e', t:'radio', vi:'E — Điện tâm đồ (ECG)', en:'ECG', opts:[{v:'0',l:'0đ — Bình thường'},{v:'1',l:'1đ — Rối loạn tái cực không đặc hiệu / LBBB'},{v:'2',l:'2đ — ST chênh xuống/lên có ý nghĩa'}] },
      { k:'a', t:'radio', vi:'A — Tuổi (Age)', en:'Age', opts:[{v:'0',l:'0đ — < 45 tuổi'},{v:'1',l:'1đ — 45 – 64 tuổi'},{v:'2',l:'2đ — ≥ 65 tuổi'}] },
      { k:'r', t:'radio', vi:'R — Yếu tố nguy cơ (Risk Factors)', en:'HTN, DM, Smoking, Lipid, Family Hx, BMI>30', opts:[{v:'0',l:'0đ — Không có YTNC'},{v:'1',l:'1đ — 1 – 2 YTNC'},{v:'2',l:'2đ — ≥ 3 YTNC hoặc tiền sử bệnh xơ vữa (ASCVD)'}] },
      { k:'t', t:'radio', vi:'T — Troponin ban đầu', en:'Initial Troponin', opts:[{v:'0',l:'0đ — ≤ giới hạn bình thường (≤ ULN)'},{v:'1',l:'1đ — > 1 đến < 3× giới hạn trên'},{v:'2',l:'2đ — ≥ 3× giới hạn trên bình thường'}] }
    ],
    calc: (s) => {
      const sc = (+s.h)+(+s.e)+(+s.a)+(+s.r)+(+s.t);
      const lv = sc<=3?'low':sc<=6?'moderate':'very-high';
      const bVi = sc<=3?'Thấp (MACE ~1.7%)':sc<=6?'Trung bình (~16.6%)':'Cao (~50–65%)';
      return {
        val: sc, unit: '/ 10 điểm', lv, bVi,
        vi: sc<=3?'Điểm thấp chỉ mở cửa cho quyết định xuất viện khi đủ mọi điều kiện đi kèm: troponin độ nhạy cao nối tiếp theo phác đồ cơ sở không tăng, ECG không thiếu máu tiến triển, hết đau và huyết động ổn định, không rối loạn nhịp hay suy tim, nguyên nhân nguy hiểm khác đã được xét, và có hẹn tái khám cùng hướng dẫn quay lại rõ ràng. Thiếu một điều kiện thì điểm thấp không đủ.':sc<=6?'Vùng trung bình: động học troponin độ nhạy cao và đánh giá thêm thường quyết định bước tiếp hơn là tính lại HEART.':'Nguy cơ MACE cao trong đoàn hệ thẩm định — xử trí theo đường hội chứng vành cấp của cơ sở, không chờ thang khác.',
        en: `HEART Score = ${sc}/10 (${lv.toUpperCase()} risk).`,
        emr: `HEART Score: ${sc}/10 điểm (${bVi}).`
      };
    }
  },
  {
    id: 'timi', spec: 'cardio', short: 'TIMI Risk Score',
    vi: 'TIMI Risk Score (UA/NSTEMI & STEMI)',
    en: 'TIMI Risk Score for Acute Coronary Syndrome',
    sub: 'Đánh giá nguy cơ tử vong, nhồi máu cơ tim tái phát hoặc tái tưới máu khẩn trong 14–30 ngày.',
    guide: 'Antman/Morrow 2000 · ESC ACS 2023, ACC/AHA ACS 2025',
    kw: 'timi acs nstemi stemi nhoi mau co tim vanh cap',
    inputs: [
      { k:'m', t:'radio', row2:true, vi:'Thể bệnh', en:'ACS Type', opts:[{v:'nstemi',l:'UA / NSTEMI (0–7đ)'},{v:'stemi',l:'STEMI (0–14đ)'}] },
      { k:'n1', t:'chk', pts:'+1', show:s=>s.m==='nstemi', vi:'Tuổi ≥ 65', en:'Age ≥ 65' },
      { k:'n2', t:'chk', pts:'+1', show:s=>s.m==='nstemi', vi:'≥ 3 yếu tố nguy cơ BMV (THA, ĐTĐ, Hút thuốc, RLLP, Tiền sử GĐ)', en:'≥ 3 CAD Risk Factors' },
      { k:'n3', t:'chk', pts:'+1', show:s=>s.m==='nstemi', vi:'Tiền sử hẹp ĐMV ≥ 50%', en:'Known CAD ≥ 50%' },
      { k:'n4', t:'chk', pts:'+1', show:s=>s.m==='nstemi', vi:'Dùng Aspirin trong 7 ngày qua', en:'Aspirin use in past 7 days' },
      { k:'n5', t:'chk', pts:'+1', show:s=>s.m==='nstemi', vi:'≥ 2 cơn đau thắt ngực trong 24 giờ qua', en:'Severe angina (≥2 in 24h)' },
      { k:'n6', t:'chk', pts:'+1', show:s=>s.m==='nstemi', vi:'Thay đổi đoạn ST ≥ 0.5 mm', en:'ST deviation ≥ 0.5 mm' },
      { k:'n7', t:'chk', pts:'+1', show:s=>s.m==='nstemi', vi:'Tăng dấu ấn sinh học tim (Troponin)', en:'Elevated cardiac markers' },
      { k:'sa', t:'radio', show:s=>s.m==='stemi', vi:'Nhóm tuổi', en:'Age', opts:[{v:'0',l:'< 65 tuổi (0đ)'},{v:'2',l:'65 – 74 tuổi (+2đ)'},{v:'3',l:'≥ 75 tuổi (+3đ)'}] },
      { k:'s1', t:'chk', pts:'+1', show:s=>s.m==='stemi', vi:'ĐTĐ, Tăng huyết áp hoặc Đau thắt ngực', en:'DM, HTN, or Angina' },
      { k:'s2', t:'chk', pts:'+3', show:s=>s.m==='stemi', vi:'HATT < 100 mmHg', en:'SBP < 100 mmHg' },
      { k:'s3', t:'chk', pts:'+2', show:s=>s.m==='stemi', vi:'Nhịp tim > 100 lần/phút', en:'HR > 100 bpm' },
      { k:'s4', t:'chk', pts:'+2', show:s=>s.m==='stemi', vi:'Phân độ Killip II – IV', en:'Killip Class II–IV' },
      { k:'s5', t:'chk', pts:'+1', show:s=>s.m==='stemi', vi:'Cân nặng < 67 kg', en:'Weight < 67 kg' },
      { k:'s6', t:'chk', pts:'+1', show:s=>s.m==='stemi', vi:'ST chênh lên thành trước hoặc LBBB mới', en:'Anterior STE or LBBB' },
      { k:'s7', t:'chk', pts:'+1', show:s=>s.m==='stemi', vi:'Thời gian đến khi điều trị > 4 giờ', en:'Time to treatment > 4h' }
    ],
    calc: (s) => {
      if (s.m === 'nstemi') {
        const sc = ['n1','n2','n3','n4','n5','n6','n7'].reduce((a,k)=>a+(s[k]?1:0),0);
        const pct = [4.7,4.7,8.3,13.2,19.9,26.2,40.9,40.9][sc];
        const lv = sc<=2?'low':sc<=4?'moderate':'very-high';
        return { val:sc, unit:'/ 7 điểm', lv, bVi:`Nguy cơ 14d: ~${pct}%`, vi:`Nguy cơ tử vong/NMCT/tái tưới máu khẩn trong 14 ngày ước tính ~${pct}%.`, en:`TIMI UA/NSTEMI = ${sc}/7 (14-day risk ~${pct}%).`, emr:`TIMI (UA/NSTEMI): ${sc}/7 điểm (Nguy cơ 14 ngày ~${pct}%).` };
      } else {
        const sc = (+s.sa)+(s.s1?1:0)+(s.s2?3:0)+(s.s3?2:0)+(s.s4?2:0)+(s.s5?1:0)+(s.s6?1:0)+(s.s7?1:0);
        const mort = [0.8,1.6,2.2,4.4,7.3,12.4,16.1,23.4,26.8,35.9][Math.min(sc,9)];
        const lv = sc<=2?'low':sc<=5?'moderate':'very-high';
        /* Morrow 2000 gộp mọi điểm trên 8 thành một nhóm duy nhất có tử vong
           30 ngày 35,9% — không phải "trên 35,9%", và app không tách nhỏ
           nhóm đó ra thành số riêng cho từng điểm. */
        return { val:sc, unit:'/ 14 điểm', lv, bVi:`Tử vong 30d: ~${mort}%`, vi:sc>8?'Điểm trên 8 thuộc nhóm cao nhất của Morrow 2000, và cả nhóm đó có tử vong 30 ngày 35,9% trong nghiên cứu gốc — nghiên cứu không cho số riêng cho từng điểm 9–14.':`Tử vong 30 ngày khoảng ${String(mort).replace('.', ',')}% trong nghiên cứu gốc.`, en:`TIMI STEMI = ${sc}/14 (30-day mortality ~${mort}%${sc>8?', the single >8 group in Morrow 2000':''}).`, emr:`TIMI (STEMI): ${sc}/14 điểm (Tử vong 30 ngày ~${mort}%${sc>8?', nhóm trên 8 điểm':''}).` };
      }
    }
  },
  {
    id: 'grace', spec: 'cardio', short: 'GRACE (bảng điểm gốc)',
    vi: 'GRACE — Bảng điểm gốc 2003 cho hội chứng vành cấp',
    en: 'Global Registry of Acute Coronary Events (0–372)',
    sub: 'Bảng điểm gốc cho tử vong nội viện. App không gắn phần trăm sáu tháng của mô hình khác vào nomogram này.',
    guide: 'GRACE gốc 2003 · ESC ACS 2023, ACC/AHA ACS 2025',
    kw: 'grace acs nhoi mau co tim can thiep mach vanh',
    inputs: [
      { k:'age', t:'num', vi:'Tuổi', en:'Age', u:'tuổi' },
      { k:'hr', t:'num', vi:'Nhịp tim lúc vào viện', en:'Heart Rate', u:'lần/phút' },
      { k:'sbp', t:'num', vi:'Huyết áp tâm thu (HATT)', en:'Systolic BP', u:'mmHg' },
      { k:'cr', t:'num', vi:'Creatinine huyết thanh', en:'Serum Creatinine', ut:{si:'µmol/L',cv:'mg/dL',f:1/88.4} },
      { k:'kil', t:'select', vi:'Phân độ Killip', en:'Killip Class', opts:[{v:'1',l:'Độ I — Không suy tim (0đ)'},{v:'2',l:'Độ II — Ran ẩm / T3 / TM cổ nổi (+20đ)'},{v:'3',l:'Độ III — Phù phổi cấp (+39đ)'},{v:'4',l:'Độ IV — Sốc tim (+59đ)'}] },
      { k:'arr', t:'chk', pts:'+39', vi:'Ngừng tuần hoàn lúc nhập viện', en:'Cardiac arrest at admission' },
      { k:'st', t:'chk', pts:'+28', vi:'Thay đổi đoạn ST trên ECG', en:'ST-segment deviation' },
      { k:'mk', t:'chk', pts:'+14', vi:'Tăng men tim (Troponin)', en:'Elevated cardiac enzymes' }
    ],
    calc: (s) => {
      const pts = calcGRACEPoints(+s.age, +s.hr, +s.sbp, (+s.cr)/88.4, s.kil, s.arr, s.st, s.mk);
      const lv = pts<109?'low':pts<=140?'moderate':'very-high';
      const bVi = pts<109?'Nguy cơ thấp (<109)':pts<=140?'Trung bình (109–140)':'Nguy cơ cao (>140)';
      return {
        val: pts, unit: 'điểm', lv, bVi,
        vi: pts>140?'Trên 140 là một tiêu chí nguy cơ cao: ở NSTE-ACS, chiến lược xâm lấn sớm trong 24 giờ nên được cân nhắc theo ESC 2023, cùng với đau kháng trị, huyết động, ECG động và nguy cơ chảy máu. Đây không phải y lệnh chụp mạch tự động, và ở STEMI tái tưới máu không chờ GRACE.':pts>=109?'Dải giữa của nomogram nội viện gốc. Thời điểm xâm lấn còn phụ thuộc troponin động, ECG, triệu chứng và bệnh đồng mắc.':'Dải thấp của nomogram nội viện gốc; điểm thấp không hủy bỏ tiêu chí lâm sàng nguy cơ cao nếu có.',
        en: `GRACE (original) = ${pts} pts (${lv.toUpperCase()} risk).`,
        emr: `GRACE (bảng gốc): ${pts} điểm (${bVi}).`
      };
    }
  },
  {
    id: 'killip', spec: 'cardio', short: 'Phân độ Killip',
    vi: 'Phân độ Killip — Suy tim cấp trong NMCT',
    en: 'Killip Classification for Acute MI',
    sub: 'Mô tả mức suy tim sung huyết lúc khám trong nhồi máu cơ tim cấp. App không in phần trăm tử vong cố định.',
    guide: 'Killip 1967 · ESC ACS 2023, ACC/AHA ACS 2025',
    kw: 'killip nhoi mau co tim suy tim cap phu phoi soc tim',
    inputs: [
      { k:'c', t:'radio', vi:'Chọn mức độ lâm sàng', en:'Clinical Class', opts:[
        {v:'I',l:'Độ I — Không có dấu hiệu suy tim sung huyết'},
        {v:'II',l:'Độ II — Ran ẩm khu trú, T3 hoặc TM cổ nổi'},
        {v:'III',l:'Độ III — Phù phổi cấp'},
        {v:'IV',l:'Độ IV — Sốc tim (tụt áp kèm giảm tưới máu)'}
      ]}
    ],
    calc: (s) => {
      const m = { I:{lv:'low',v:'Chưa thấy suy tim sung huyết trên lâm sàng — điều đó không có nghĩa tim bình thường.'}, II:{lv:'moderate',v:'Sung huyết nhẹ–vừa: ran khu trú, T3 hoặc tĩnh mạch cổ nổi.'}, III:{lv:'high',v:'Phù phổi cấp. Xử trí hô hấp và nguyên nhân song song với đường tái tưới máu.'}, IV:{lv:'very-high',v:'Sốc tim: tụt áp kèm giảm tưới máu mô, không chỉ huyết áp hơi thấp. Từ đây SCAI là thang theo dõi quỹ đạo.'} }[s.c];
      return { val:'Killip '+s.c, unit:'', lv:m.lv, bVi:'Độ '+s.c+' (lâm sàng)', vi:m.v+' Gradient tiên lượng của Killip vẫn thật, nhưng phần trăm tử vong thay đổi mạnh theo thời đại tái tưới máu nên app không in một con số cố định cho từng người.', en:`Killip Class ${s.c}.`, emr:`Killip độ ${s.c}.` };
    }
  },
  {
    id: 'scai', spec: 'cardio', short: 'SCAI Shock (2026)',
    vi: 'Phân loại Sốc tim SCAI (2026)',
    en: 'SCAI Cardiogenic Shock Classification',
    sub: 'Giai đoạn A–E theo giảm tưới máu và quỹ đạo diễn tiến, không theo tên thuốc đang dùng.',
    guide: 'SCAI 2026',
    kw: 'scai soc tim cardiogenic shock huyet dong',
    inputs: [
      { k:'st', t:'radio', vi:'Giai đoạn Sốc tim', en:'Shock Stage', opts:[
        {v:'A',l:'A (At Risk — Nguy cơ): Huyết động ổn định, không giảm tưới máu'},
        {v:'B',l:'B (Beginning — Bắt đầu): Tụt áp/nhịp nhanh nhưng CHƯA giảm tưới máu'},
        {v:'C',l:'C (Classic — Kinh điển): Có giảm tưới máu mô (không định nghĩa bằng thuốc đang dùng)'},
        {v:'D',l:'D (Deteriorating — Xấu đi): Quỹ đạo xấu đi hoặc không cải thiện dù đã điều trị ban đầu'},
        {v:'E',l:'E (Extremis — Nguy kịch): Sốc dai dẳng, chuẩn bị ngừng tuần hoàn / ECMO'}
      ]},
      { k:'arr', t:'chk', pts:'(A)', vi:'Ký hiệu (A): Có ngừng tuần hoàn VÀ khả năng hồi phục thần kinh chưa chắc chắn', en:'Modifier (A): Cardiac arrest' }
    ],
    calc: (s) => {
      const lv = {A:'low',B:'moderate',C:'high',D:'very-high',E:'very-high'}[s.st];
      const lbl = s.st + (s.arr?' (A)':'');
      return { val:'SCAI '+lbl, unit:'', lv, bVi:'Giai đoạn '+lbl, vi:(s.st==='A'?'Có nguy cơ nhưng huyết động và tưới máu còn giữ được; chấm lại khi tình trạng đổi.':s.st==='B'?'Huyết động bắt đầu bất ổn nhưng chưa có bằng chứng giảm tưới máu mô — ranh giới B sang C là tưới máu, không phải một con số huyết áp.':'Đã có giảm tưới máu mô; giai đoạn chứa cả quỹ đạo, nên chấm lại sau mỗi thay đổi điều trị quan trọng.')+' App chưa tiếp cận bảng chi tiết SCAI 2026, vì vậy không tự thêm ngưỡng lactate cứng; hãy đối chiếu bảng của cơ sở.', en:`SCAI Cardiogenic Shock Stage ${lbl}.`, emr:`Sốc tim SCAI giai đoạn ${lbl}.` };
    }
  },
  {
    id: 'nyha', spec: 'cardio', short: 'Phân độ NYHA',
    vi: 'Phân độ Suy tim theo NYHA',
    en: 'NYHA Functional Classification',
    sub: 'Đánh giá mức độ hạn chế thể lực do triệu chứng suy tim.',
    guide: 'NYHA · ESC suy tim 2026',
    kw: 'nyha suy tim heart failure kho tho gang suc',
    inputs: [
      { k:'c', t:'radio', vi:'Mức độ triệu chứng cơ năng', en:'Functional Class', opts:[
        {v:'I',l:'NYHA I — Không hạn chế hoạt động thể lực thông thường'},
        {v:'II',l:'NYHA II — Mệt, khó thở khi gắng sức thường; hết khi nghỉ'},
        {v:'III',l:'NYHA III — Mệt, khó thở khi hoạt động nhẹ dưới mức bình thường'},
        {v:'IV',l:'NYHA IV — Mệt, khó thở ngay cả khi nghỉ ngơi'}
      ]}
    ],
    calc: (s) => {
      const lv = {I:'low',II:'moderate',III:'high',IV:'very-high'}[s.c];
      return { val:'NYHA '+s.c, unit:'', lv, bVi:'Cơ năng độ '+s.c, vi:`Cơ năng NYHA độ ${s.c}. ESC suy tim 2026 mở rộng HFrEF cho LVEF <50% và bỏ nhóm HFmrEF; NYHA không quyết định kiểu hình ấy, nó theo dõi người bệnh sống ra sao với triệu chứng.`, en:`NYHA Functional Class ${s.c}.`, emr:`Phân độ suy tim: NYHA ${s.c}.` };
    }
  },
  {
    id: 'framingham', spec: 'cardio', short: 'Tiêu chuẩn Framingham',
    vi: 'Tiêu chuẩn Framingham — Hội chứng suy tim sung huyết',
    en: 'Framingham Criteria for Heart Failure',
    sub: 'Đạt tiêu chuẩn khi có ≥2 chính, hoặc 1 chính + ≥2 phụ không giải thích tốt hơn bởi bệnh khác. Đạt tiêu chuẩn không phải đã chẩn đoán.',
    guide: 'Framingham 1971 · ESC suy tim 2026',
    kw: 'framingham suy tim chan doan heart failure',
    inputs: [
      { k:'m1', t:'chk', pts:'Chính', vi:'Khó thở kịch phát về đêm (PND)', en:'Major: Paroxysmal nocturnal dyspnea' },
      { k:'m2', t:'chk', pts:'Chính', vi:'Tĩnh mạch cổ nổi', en:'Major: Neck vein distention' },
      { k:'m3', t:'chk', pts:'Chính', vi:'Ran ẩm ở phổi', en:'Major: Rales' },
      { k:'m4', t:'chk', pts:'Chính', vi:'Bóng tim to trên X-quang', en:'Major: Radiographic cardiomegaly' },
      { k:'m5', t:'chk', pts:'Chính', vi:'Phù phổi cấp', en:'Major: Acute pulmonary edema' },
      { k:'m6', t:'chk', pts:'Chính', vi:'Tiếng ngựa phi T3', en:'Major: S3 gallop' },
      { k:'m7', t:'chk', pts:'Chính', vi:'Phản hồi gan – tĩnh mạch cổ (+)', en:'Major: Hepatojugular reflux' },
      { k:'m8', t:'chk', pts:'Chính', vi:'Áp lực TM trung tâm > 16 cmH₂O', en:'Major: CVP > 16 cmH₂O' },
      { k:'m9', t:'chk', pts:'Chính', vi:'Giảm > 4.5 kg trong 5 ngày đáp ứng điều trị', en:'Major: Weight loss >4.5 kg in 5 days' },
      { k:'n1', t:'chk', pts:'Phụ', vi:'Phù hai mắt cá chân', en:'Minor: Bilateral ankle edema' },
      { k:'n2', t:'chk', pts:'Phụ', vi:'Ho về đêm', en:'Minor: Nocturnal cough' },
      { k:'n3', t:'chk', pts:'Phụ', vi:'Khó thở khi gắng sức thường', en:'Minor: Dyspnea on ordinary exertion' },
      { k:'n4', t:'chk', pts:'Phụ', vi:'Gan to', en:'Minor: Hepatomegaly' },
      { k:'n5', t:'chk', pts:'Phụ', vi:'Tràn dịch màng phổi', en:'Minor: Pleural effusion' },
      { k:'n6', t:'chk', pts:'Phụ', vi:'Nhịp tim ≥ 120 lần/phút', en:'Minor: Tachycardia >120 bpm' },
      { k:'n7', t:'chk', pts:'Phụ', vi:'Giảm dung tích sống 1/3 so với mức cực đại', en:'Minor: Vital capacity decreased by 1/3' }
    ],
    calc: (s) => {
      const mj = ['m1','m2','m3','m4','m5','m6','m7','m8','m9'].reduce((a,k)=>a+(s[k]?1:0),0);
      const mn = ['n1','n2','n3','n4','n5','n6','n7'].reduce((a,k)=>a+(s[k]?1:0),0);
      const ok = mj>=2 || (mj>=1 && mn>=2);
      return { val:`${mj}C + ${mn}P`, unit:'', lv:ok?'high':'low', bVi:ok?'Đạt tiêu chuẩn Framingham':'Chưa đạt tiêu chuẩn', vi:ok?'Đạt tiêu chuẩn Framingham — đó là mô tả hội chứng, chưa phải chẩn đoán suy tim. Chẩn đoán hiện nay cần peptide lợi niệu và siêu âm tim để xác định kiểu hình (ESC 2026: LVEF <50% thuộc HFrEF mở rộng, không còn HFmrEF) cùng nguyên nhân.':'Chưa đạt tiêu chuẩn (cần ≥2 chính hoặc 1 chính + ≥2 phụ). Suy tim vẫn có thể có mặt, nhất là đã lợi tiểu hoặc kiểu hình bảo tồn.', en:ok?'Meets Framingham HF Criteria.':'Criteria not met.', emr:`Framingham: ${mj} chính, ${mn} phụ (${ok?'đạt tiêu chuẩn, chưa phải chẩn đoán':'chưa đạt tiêu chuẩn'}).` };
    }
  },
  {
    id: 'ehra', spec: 'cardio', short: 'Phân độ EHRA',
    vi: 'Phân độ EHRA — Triệu chứng Rung nhĩ',
    en: 'Modified EHRA Symptom Classification',
    sub: 'Đánh giá mức độ ảnh hưởng của rung nhĩ lên sinh hoạt hàng ngày.',
    guide: 'ESC 2024 AF',
    kw: 'ehra rhra rung nhi af trieu chung',
    inputs: [
      { k:'c', t:'radio', vi:'Mức độ triệu chứng', en:'mEHRA Class', opts:[
        {v:'1',l:'EHRA 1 — Không có triệu chứng'},
        {v:'2a',l:'EHRA 2a (Nhẹ) — Không ảnh hưởng sinh hoạt, không khó chịu'},
        {v:'2b',l:'EHRA 2b (Trung bình) — Không ảnh hưởng sinh hoạt nhưng gây khó chịu'},
        {v:'3',l:'EHRA 3 (Nặng) — Ảnh hưởng rõ đến hoạt động hàng ngày'},
        {v:'4',l:'EHRA 4 (Mất khả năng) — Phải ngừng hoạt động hàng ngày'}
      ]}
    ],
    calc: (s) => {
      const lv = {'1':'low','2a':'low','2b':'moderate','3':'high','4':'very-high'}[s.c];
      return { val:'EHRA '+s.c, unit:'', lv, bVi:'Mức độ '+s.c, vi:(s.c==='2b'||s.c==='3'||s.c==='4')?'Triệu chứng gây khó chịu/ảnh hưởng sinh hoạt — cân nhắc kiểm soát nhịp (thuốc hoặc triệt đốt).':'Triệu chứng nhẹ hoặc không có triệu chứng.', en:`Modified EHRA Class ${s.c}.`, emr:`Phân độ rung nhĩ: EHRA ${s.c}.` };
    }
  },
  {
    id: 'padua', spec: 'cardio', short: 'Padua Score (VTE)',
    vi: 'Padua — Nguy cơ Thuyên tắc huyết khối tĩnh mạch',
    en: 'Padua Prediction Score for VTE',
    sub: 'Nguy cơ VTE ở người bệnh nội khoa nhập viện. Từ 4 điểm là nguy cơ cao trong nghiên cứu gốc, không phải y lệnh dự phòng.',
    guide: 'ACCP / ESC VTE',
    kw: 'padua vte huyet khoi tinh mach du phong chong dong noi khoa',
    inputs: [
      { k:'c', t:'chk', pts:'+3', vi:'Ung thư tiến triển', en:'Active cancer' },
      { k:'v', t:'chk', pts:'+3', vi:'Tiền sử VTE (trừ huyết khối TM nông)', en:'Previous VTE' },
      { k:'m', t:'chk', pts:'+3', vi:'Bất động / giảm vận động ≥ 3 ngày', en:'Reduced mobility' },
      { k:'t', t:'chk', pts:'+3', vi:'Tình trạng tăng đông đã biết', en:'Known thrombophilic condition' },
      { k:'s', t:'chk', pts:'+2', vi:'Mới chấn thương / phẫu thuật ≤ 1 tháng', en:'Recent trauma/surgery ≤1 mo' },
      { k:'a', t:'chk', pts:'+1', vi:'Tuổi ≥ 70', en:'Age ≥ 70' },
      { k:'hf', t:'chk', pts:'+1', vi:'Suy tim và/hoặc suy hô hấp', en:'Heart / respiratory failure' },
      { k:'mi', t:'chk', pts:'+1', vi:'NMCT cấp hoặc đột quỵ thiếu máu não cấp', en:'Acute MI or ischemic stroke' },
      { k:'inf', t:'chk', pts:'+1', vi:'Nhiễm khuẩn cấp / bệnh khớp do thấp', en:'Acute infection / rheumatologic disorder' },
      { k:'ob', t:'chk', pts:'+1', vi:'Béo phì (BMI ≥ 30)', en:'Obesity (BMI ≥30)' },
      { k:'hm', t:'chk', pts:'+1', vi:'Đang điều trị hormone', en:'Ongoing hormonal treatment' }
    ],
    calc: (s) => {
      const sc = (s.c?3:0)+(s.v?3:0)+(s.m?3:0)+(s.t?3:0)+(s.s?2:0)+(s.a?1:0)+(s.hf?1:0)+(s.mi?1:0)+(s.inf?1:0)+(s.ob?1:0)+(s.hm?1:0);
      const hi = sc >= 4;
      return { val:sc, unit:'điểm', lv:hi?'high':'low', bVi:hi?'Nguy cơ VTE cao (≥4)':'Nguy cơ thấp (<4)', vi:hi?'Nguy cơ VTE cao: đặt cạnh nguy cơ chảy máu (IMPROVE), tiểu cầu, thủ thuật sắp tới và vận động dự kiến rồi bác sĩ mới chọn thuốc, cơ học hay theo dõi. Điểm này không tự ra y lệnh.':'Nguy cơ VTE thấp hơn trong nghiên cứu gốc; vẫn chấm lại khi vận động hay bệnh cảnh thay đổi.', en:hi?'High VTE risk (≥4) in the original cohort. Weigh bleeding risk (IMPROVE), platelets, upcoming procedures and expected mobility before the clinician chooses drug, mechanical prophylaxis or monitoring — this score does not order prophylaxis.':'Lower VTE risk (<4) in the original cohort; rescore when mobility or the clinical picture changes.', emr:`Padua Score: ${sc} điểm (${hi?'Nguy cơ VTE cao':'Nguy cơ thấp'}).` };
    }
  },
  {
    id: 'improve', spec: 'cardio', short: 'IMPROVE Bleeding',
    vi: 'IMPROVE — Nguy cơ Chảy máu ở BN nội khoa',
    en: 'IMPROVE Bleeding Risk Score',
    sub: 'Đánh giá nguy cơ chảy máu nặng trước khi dự phòng chống đông ở bệnh nhân nội khoa (≥7: nguy cơ cao).',
    guide: 'IMPROVE Registry',
    kw: 'improve chay mau xuat huyet noi khoa du phong vte',
    inputs: [
      { k:'ulc', t:'chk', pts:'+4.5', vi:'Loét dạ dày tá tràng tiến triển', en:'Active gastroduodenal ulcer' },
      { k:'bld', t:'chk', pts:'+4', vi:'Chảy máu trong 3 tháng trước nhập viện', en:'Bleeding in 3 months prior' },
      { k:'plt', t:'chk', pts:'+4', vi:'Tiểu cầu < 50 G/L', en:'Platelets < 50 × 10⁹/L' },
      { k:'a85', t:'chk', pts:'+3.5', vi:'Tuổi ≥ 85', en:'Age ≥ 85' },
      { k:'liv', t:'chk', pts:'+2.5', vi:'Suy gan (INR > 1.5)', en:'Hepatic failure (INR >1.5)' },
      { k:'g30', t:'chk', pts:'+2.5', vi:'Suy thận nặng (eGFR < 30)', en:'Severe renal failure (GFR <30)' },
      { k:'icu', t:'chk', pts:'+2.5', vi:'Đang nằm ICU / CCU', en:'ICU / CCU admission' },
      { k:'cvc', t:'chk', pts:'+2', vi:'Có catheter tĩnh mạch trung tâm', en:'Central venous catheter' },
      { k:'rhm', t:'chk', pts:'+2', vi:'Bệnh thấp khớp', en:'Rheumatic disease' },
      { k:'can', t:'chk', pts:'+2', vi:'Ung thư tiến triển', en:'Current cancer' },
      { k:'a40', t:'chk', pts:'+1.5', vi:'Tuổi 40 – 84 (không cộng nếu ≥85)', en:'Age 40–84' },
      { k:'mal', t:'chk', pts:'+1', vi:'Giới tính Nam', en:'Male sex' },
      { k:'g59', t:'chk', pts:'+1', vi:'Suy thận vừa (eGFR 30–59)', en:'Moderate renal failure (GFR 30–59)' }
    ],
    calc: (s) => {
      const sc = (s.ulc?4.5:0)+(s.bld?4:0)+(s.plt?4:0)+(s.a85?3.5:(s.a40?1.5:0))+(s.liv?2.5:0)+(s.g30?2.5:(s.g59?1:0))+(s.icu?2.5:0)+(s.cvc?2:0)+(s.rhm?2:0)+(s.can?2:0)+(s.mal?1:0);
      const hi = sc >= 7;
      return { val:sc.toFixed(1).replace(/\.0$/,''), unit:'điểm', lv:hi?'very-high':'low', bVi:hi?'Nguy cơ chảy máu cao (≥7)':'Dưới 7 — chưa phải an toàn', vi:hi?'Nguy cơ chảy máu cao: dự phòng bằng thuốc cần cân nhắc rất kỹ, nhưng điểm này cũng không phải chống chỉ định tuyệt đối — tổn thương đang chảy máu, tiểu cầu và thủ thuật sắp tới mới quyết định.':'Dưới 7 không có nghĩa an toàn. Thang không nhìn thấy mọi tổn thương chảy máu, thuốc đi kèm hay thủ thuật sắp tới; hãy kiểm tra các thứ đó trước khi quyết định dự phòng.', en:hi?'High bleeding risk (≥7).':'Low bleeding risk (<7).', emr:`IMPROVE Bleeding: ${sc} điểm (${hi?'Nguy cơ chảy máu cao':'Nguy cơ thấp'}).` };
    }
  },
  {
    id: 'wells', spec: 'cardio', short: 'Wells Criteria (DVT & PE)',
    vi: 'Tiêu chuẩn Wells — DVT & Thuyên tắc phổi (PE)',
    en: "Wells' Criteria for DVT & Pulmonary Embolism",
    sub: 'Xác suất lâm sàng trước xét nghiệm, hiện cả mô hình hai mức lẫn ba mức. Chọn phác đồ D-dimer hay hình ảnh theo quy trình cơ sở.',
    guide: 'Wells gốc · ESC PE, AHA/ACC PE 2026',
    kw: 'wells dvt pe huyet khoi tinh mach sau thuyen tac phoi d-dimer',
    inputs: [
      { k:'m', t:'radio', row2:true, vi:'Chọn hội chứng', en:'Select Condition', opts:[{v:'pe',l:'Thuyên tắc phổi (PE)'},{v:'dvt',l:'Huyết khối TM sâu (DVT)'}] },
      { k:'p1', t:'chk', pts:'+3', show:s=>s.m==='pe', vi:'Dấu hiệu lâm sàng của DVT', en:'Clinical signs/symptoms of DVT' },
      { k:'p2', t:'chk', pts:'+3', show:s=>s.m==='pe', vi:'PE là chẩn đoán khả dĩ nhất', en:'PE is #1 diagnosis or equally likely' },
      { k:'p3', t:'chk', pts:'+1.5', show:s=>s.m==='pe', vi:'Nhịp tim > 100 lần/phút', en:'Heart rate > 100 bpm' },
      { k:'p4', t:'chk', pts:'+1.5', show:s=>s.m==='pe', vi:'Bất động ≥ 3 ngày hoặc phẫu thuật trong 4 tuần', en:'Immobilization ≥3d or surgery in 4w' },
      { k:'p5', t:'chk', pts:'+1.5', show:s=>s.m==='pe', vi:'Tiền sử DVT/PE đã được chẩn đoán', en:'Previous objectively diagnosed PE/DVT' },
      { k:'p6', t:'chk', pts:'+1', show:s=>s.m==='pe', vi:'Ho ra máu', en:'Hemoptysis' },
      { k:'p7', t:'chk', pts:'+1', show:s=>s.m==='pe', vi:'Ung thư tiến triển', en:'Malignancy' },
      { k:'d1', t:'chk', pts:'+1', show:s=>s.m==='dvt', vi:'Ung thư tiến triển', en:'Active cancer' },
      { k:'d2', t:'chk', pts:'+1', show:s=>s.m==='dvt', vi:'Liệt, yếu chi hoặc mới bó bột chi dưới', en:'Paralysis, paresis or recent plaster immobilization' },
      { k:'d2b', t:'chk', pts:'+1', show:s=>s.m==='dvt', vi:'Nằm liệt giường ≥ 3 ngày, hoặc phẫu thuật lớn trong 12 tuần qua', en:'Recently bedridden ≥3 days or major surgery within 12 weeks' },
      { k:'d3', t:'chk', pts:'+1', show:s=>s.m==='dvt', vi:'Đau dọc theo hệ tĩnh mạch sâu', en:'Localized tenderness along deep veins' },
      { k:'d4', t:'chk', pts:'+1', show:s=>s.m==='dvt', vi:'Sưng toàn bộ chân', en:'Entire leg swollen' },
      { k:'d5', t:'chk', pts:'+1', show:s=>s.m==='dvt', vi:'Chu vi bắp chân lớn hơn bên lành ≥ 3 cm (đo 10 cm dưới lồi củ chày)', en:'Calf swelling >3 cm' },
      { k:'d6', t:'chk', pts:'+1', show:s=>s.m==='dvt', vi:'Phù ấn lõm chỉ ở chân có triệu chứng', en:'Pitting edema confined to symptomatic leg' },
      { k:'d7', t:'chk', pts:'+1', show:s=>s.m==='dvt', vi:'Tĩnh mạch nông bàng hệ', en:'Collateral superficial veins' },
      { k:'d8', t:'chk', pts:'+1', show:s=>s.m==='dvt', vi:'Tiền sử DVT đã được chẩn đoán', en:'Previously documented DVT' },
      { k:'d9', t:'chk', pts:'-2', show:s=>s.m==='dvt', vi:'Có chẩn đoán khác khả dĩ hơn hoặc tương đương DVT', en:'Alternative diagnosis at least as likely' }
    ],
    calc: (s) => {
      if (s.m === 'pe') {
        const sc = (s.p1?3:0)+(s.p2?3:0)+(s.p3?1.5:0)+(s.p4?1.5:0)+(s.p5?1.5:0)+(s.p6?1:0)+(s.p7?1:0);
        const hi = sc > 4;
        const three = sc < 2 ? 'thấp (<2)' : sc <= 6 ? 'trung bình (2–6)' : 'cao (>6)';
        return { val:sc.toFixed(1).replace(/\.0$/,''), unit:'điểm (PE)', lv:sc>6?'very-high':hi?'high':sc>=2?'moderate':'low',
          bVi:`Hai mức: ${hi?'nhiều khả năng (>4)':'ít khả năng (≤4)'} · Ba mức: ${three}`,
          vi:`Cùng một điểm, hai cách đọc: mô hình hai mức cắt tại 4, mô hình ba mức đặt người này ở nhóm ${three}. Phác đồ của cơ sở quyết định mô hình nào đi với D-dimer ngưỡng cố định, D-dimer hiệu chỉnh tuổi, YEARS hay hình ảnh thẳng (các phác đồ D-dimer đó nằm ngoài app, tiêu chí ghi trong phần chiến lược) — app không trộn chúng vô điều kiện, vì mỗi phác đồ được thẩm định như một gói. Mất ổn định huyết động thì hồi sức và hình ảnh khẩn, không chờ điểm.`,
          en:`Wells PE ${sc}: two-tier ${hi?'likely':'unlikely'}, three-tier ${three}.`, emr:`Wells PE: ${sc} điểm (hai mức ${hi?'>4':'≤4'}; ba mức ${three}).` };
      } else {
        const sc = (s.d1?1:0)+(s.d2?1:0)+(s.d2b?1:0)+(s.d3?1:0)+(s.d4?1:0)+(s.d5?1:0)+(s.d6?1:0)+(s.d7?1:0)+(s.d8?1:0)-(s.d9?2:0);
        const hi = sc >= 2;
        const three = sc <= 0 ? 'thấp (≤0)' : sc <= 2 ? 'trung bình (1–2)' : 'cao (≥3)';
        return { val:sc, unit:'điểm (DVT)', lv:sc>=3?'very-high':hi?'high':sc>=1?'moderate':'low',
          bVi:`Hai mức: ${hi?'nhiều khả năng (≥2)':'ít khả năng (<2)'} · Ba mức: ${three}`,
          vi:`Mô hình hai mức cắt tại 2, ba mức đặt người này ở nhóm ${three} — chú ý điểm 2 là nhiều khả năng ở mô hình hai mức nhưng vẫn trung bình ở ba mức. D-dimer hay siêu âm thẳng tùy phác đồ cơ sở đã chọn trọn gói; app không trộn Wells với ngưỡng D-dimer của phác đồ khác.`,
          en:`Wells DVT ${sc}: two-tier ${hi?'likely':'unlikely'}, three-tier ${three}.`, emr:`Wells DVT: ${sc} điểm (hai mức ${hi?'≥2':'<2'}; ba mức ${three}).` };
      }
    }
  },
  {
    id: 'spesi', spec: 'cardio', short: 'sPESI (Thuyên tắc phổi)',
    vi: 'sPESI — Tiên lượng độ nặng Thuyên tắc phổi cấp',
    en: 'Simplified Pulmonary Embolism Severity Index',
    sub: 'Điểm độ nặng sau khi PE đã xác nhận: 0 là thấp, từ 1 là tăng/không thấp. Nguy cơ cao cần mất ổn định huyết động.',
    guide: 'Jiménez 2010 · ESC PE, AHA/ACC PE 2026',
    kw: 'spesi pesi thuyen tac phoi pe tien luong',
    inputs: [
      { k:'a', t:'chk', pts:'+1', vi:'Tuổi > 80', en:'Age > 80 years' },
      { k:'c', t:'chk', pts:'+1', vi:'Tiền sử ung thư', en:'History of cancer' },
      { k:'cp', t:'chk', pts:'+1', vi:'Bệnh tim phổi mạn tính', en:'Chronic cardiopulmonary disease' },
      { k:'hr', t:'chk', pts:'+1', vi:'Nhịp tim ≥ 110 lần/phút', en:'Heart rate ≥ 110 bpm' },
      { k:'sbp', t:'chk', pts:'+1', vi:'HATT < 100 mmHg', en:'Systolic BP < 100 mmHg' },
      { k:'spo2', t:'chk', pts:'+1', vi:'SpO₂ < 90%', en:'O₂ saturation < 90%' }
    ],
    calc: (s) => {
      const sc = ['a','c','cp','hr','sbp','spo2'].reduce((acc,k)=>acc+(s[k]?1:0),0);
      const hi = sc >= 1;
      return { val:sc, unit:'/ 6 điểm', lv:hi?'high':'low', bVi:hi?'Điểm độ nặng tăng — không thấp (≥1)':'Điểm độ nặng thấp (0)', vi:(hi?'Từ 1 điểm không phải thuyên tắc phổi nguy cơ cao: nhóm nguy cơ cao đòi mất ổn định huyết động (sốc, tụt áp dai dẳng hay ngừng tuần hoàn). Nếu huyết động ổn định, hình ảnh thất phải và troponin mới tách trung bình-cao khỏi trung bình-thấp.':'Không mục nào dương tính là điểm độ nặng thấp, nhưng quyết định nơi điều trị còn cần huyết động, oxy, đau, bệnh đồng mắc và điều kiện theo dõi — điểm 0 chưa phải giấy xuất viện.')+' AHA/ACC PE 2026 xếp thuyên tắc phổi theo hạng A–E; app chưa tiếp cận chi tiết từng hạng trong văn bản gốc nên không tự gán hạng.', en:`sPESI = ${sc}/6 (${hi?'elevated severity score':'low severity score'}).`, emr:`sPESI: ${sc}/6 điểm (${hi?'độ nặng tăng/không thấp':'thấp'}).` };
    }
  },
  {
    id: 'h2fpef', spec: 'cardio', short: 'H₂FPEF Score (HFpEF)',
    vi: 'H₂FPEF — Sàng lọc Suy tim phân suất tống máu bảo tồn',
    en: 'H₂FPEF Score for HFpEF Probability',
    sub: 'Ước tính xác suất mắc HFpEF ở bệnh nhân khó thở chưa rõ nguyên nhân có LVEF ≥ 50%.',
    guide: 'Reddy 2018 · ESC suy tim 2026',
    kw: 'h2fpef hfpef suy tim bao ton kho tho',
    inputs: [
      { k:'h1', t:'chk', pts:'+2', vi:'Heavy — Béo phì (BMI > 30 kg/m²)', en:'BMI > 30 kg/m²' },
      { k:'h2', t:'chk', pts:'+1', vi:'Hypertensive — Dùng ≥ 2 thuốc hạ áp', en:'≥ 2 antihypertensive meds' },
      { k:'f', t:'chk', pts:'+3', vi:'Atrial Fibrillation — Rung nhĩ kịch phát/dai dẳng', en:'Paroxysmal or persistent AF' },
      { k:'p', t:'chk', pts:'+1', vi:'Pulmonary HTN — Tăng áp phổi (PASP > 35 mmHg)', en:'Doppler PASP > 35 mmHg' },
      { k:'e', t:'chk', pts:'+1', vi:'Elder — Tuổi > 60', en:'Age > 60 years' },
      { k:'fp', t:'chk', pts:'+1', vi:"Filling Pressure — Áp lực đổ đầy tăng (E/e' > 9)", en:"Doppler E/e' > 9" }
    ],
    calc: (s) => {
      const sc = (s.h1?2:0)+(s.h2?1:0)+(s.f?3:0)+(s.p?1:0)+(s.e?1:0)+(s.fp?1:0);
      /* Giữ dải xác suất, bỏ phần trăm từng điểm: đoàn hệ chuyển tuyến của
         Reddy không phải phòng khám của bạn, và app chưa đối chiếu lại
         được bảng phần trăm từng điểm trong văn bản gốc. */
      const lv = sc<=1?'low':sc<=5?'moderate':'high';
      const band = sc>=6?'Dải xác suất cao':sc>=2?'Dải trung gian (2–5)':'Dải xác suất thấp (0–1)';
      return { val:sc, unit:'/ 9 điểm', lv, bVi:band, vi:(sc>=6?'HFpEF nhiều khả năng trong đoàn hệ công bố; vẫn đối chiếu siêu âm, peptide lợi niệu và nguyên nhân khó thở khác.':sc>=2?'Vùng chưa kết luận được — đây là chỗ siêu âm gắng sức hoặc huyết động xâm lấn, khi thích hợp, mới đổi được quyết định.':'HFpEF ít khả năng hơn, nhưng không bị loại trừ; tìm nguyên nhân khó thở khác trước.')+' Thang chỉ thuộc nhánh LVEF ≥50%: ESC suy tim 2026 đã mở rộng HFrEF cho LVEF <50% và bỏ HFmrEF.', en:`H2FPEF = ${sc}/9 (${band}).`, emr:`H2FPEF: ${sc}/9 điểm (${band}).` };
    }
  },
  {
    id: 'qtc', spec: 'cardio', short: 'QTc (Bazett & Fridericia)',
    vi: 'Tính khoảng QTc hiệu chỉnh (Bazett & Fridericia)',
    en: 'Corrected QT Interval (QTc)',
    sub: 'Đánh giá nguy cơ kéo dài QT và xoắn đỉnh khi dùng thuốc chống loạn nhịp, kháng sinh.',
    guide: 'AHA/ACC/HRS',
    kw: 'qtc qt bazett fridericia xoan dinh dien tam do ecg',
    inputs: [
      { k:'qt', t:'num', vi:'Khoảng QT đo được', en:'Measured QT Interval', u:'ms' },
      { k:'hr', t:'num', vi:'Nhịp tim (HR)', en:'Heart Rate', u:'lần/phút' },
      { k:'sex', t:'radio', row2:true, vi:'Giới tính', en:'Sex', opts:[{v:'male',l:'Nam (kéo dài ≥450 ms)'},{v:'female',l:'Nữ (kéo dài ≥460 ms)'}] }
    ],
    calc: (s) => {
      const qt = +s.qt, hr = +s.hr, rr = 60/hr;
      const baz = Math.round(qt/Math.sqrt(rr)), fri = Math.round(qt/Math.cbrt(rr));
      const pref = (hr<60||hr>100)?fri:baz, lim = s.sex==='male'?450:460;
      const p99 = s.sex==='male'?470:480;
      const formula = (hr<60||hr>100)?'Fridericia':'Bazett';
      const lv = pref>=500?'very-high':pref>=lim?'high':'low';
      const bVi = pref>=500?`Cảnh báo mạnh (≥500 ms, ${formula})`:pref>=p99?`Kéo dài rõ (≥${p99} ms ~ bách phân vị 99, ${formula})`:pref>=lim?`QTc kéo dài (≥${lim} ms, ${formula})`:`Chưa kéo dài (${formula})`;
      return { val:pref+' ms', unit:(hr<60||hr>100)?'Fridericia (nhịp cực trị)':'Bazett', lv, bVi, vi:(pref>=500?'QTc ≥ 500 ms là mốc nguy cơ cao xoắn đỉnh: rà soát thuốc kéo dài QT, kiểm tra và bù K⁺/Mg²⁺, theo dõi điện tâm đồ. ':'')+`Số lớn là ${(hr<60||hr>100)?'Fridericia, vì nhịp dưới 60 hoặc trên 100 làm Bazett lệch nhiều':'Bazett'}. Mốc đọc: kéo dài từ ${lim} ms, khoảng ${p99} ms là bách phân vị 99, từ 500 ms là cảnh báo mạnh bất kể giới. Hai công thức có thể nằm hai phía của một mốc; nhãn của app đi theo ${formula} và cả hai số đều hiện ở dưới. QRS rộng, rung nhĩ hay sóng U dính sóng T đều làm phép hiệu chỉnh kém tin cậy.`, en:`Fridericia: ${fri} ms | Bazett: ${baz} ms.`, extra:`<strong>Bazett:</strong> ${baz} ms &nbsp;|&nbsp; <strong>Fridericia:</strong> ${fri} ms &nbsp;|&nbsp; <strong>RR:</strong> ${rr.toFixed(2)} s`, emr:`QTc Fridericia: ${fri} ms, Bazett: ${baz} ms (${bVi}).` };
    }
  },
  {
    id: 'map', spec: 'cardio', short: 'Huyết áp trung bình (MAP)',
    vi: 'Huyết áp Động mạch Trung bình (MAP)',
    en: 'Mean Arterial Pressure (MAP)',
    sub: 'Ngoài sốc nhiễm khuẩn, app chỉ báo con số. Mục tiêu 65 mmHg thuộc về một bệnh cảnh, không phải của mọi huyết áp.',
    guide: 'SSC 2026 (bối cảnh sốc nhiễm khuẩn)',
    kw: 'map huyet ap trung binh mean arterial pressure soc',
    inputs: [
      { k:'sbp', t:'num', vi:'Huyết áp tâm thu (HATT)', en:'Systolic BP', u:'mmHg' },
      { k:'dbp', t:'num', vi:'Huyết áp tâm trương (HATTr)', en:'Diastolic BP', u:'mmHg' },
      { k:'ctx', t:'radio', vi:'Bối cảnh', en:'Context', opts:[
        {v:'gen',l:'Không phải sốc nhiễm khuẩn — chỉ báo MAP'},
        {v:'septic',l:'Sốc nhiễm khuẩn đang hồi sức (SSC 2026)'}] },
      { k:'age', t:'num', show:s=>s.ctx==='septic', vi:'Tuổi (mục tiêu đổi từ 65 tuổi)', en:'Age', u:'tuổi', r:{phys:[0,120]} }
    ],
    calc: (s) => {
      const map = Math.round(((+s.sbp)+2*(+s.dbp))/3);
      if (s.ctx !== 'septic') {
        return { val:map, unit:'mmHg', lv:'info', bVi:'Chỉ báo MAP',
          vi:'App không gắn màu hay mục tiêu phổ quát cho con số này: 65 mmHg là mục tiêu ban đầu của sốc nhiễm khuẩn, không phải ngưỡng tưới máu của mọi người, và một MAP cao cũng không có nhãn chung tách khỏi bệnh cảnh (đột quỵ, chấn thương sọ não, tăng huyết áp mạn và thai kỳ đều có khung riêng). Áp lực cũng chưa phải lưu lượng — hãy đọc cùng tri giác, da, nước tiểu và lactate khi có.',
          en:`MAP = ${map} mmHg (no universal target applied).`, emr:`MAP: ${map} mmHg (HA ${s.sbp}/${s.dbp}).` };
      }
      const older = +s.age >= 65;
      const target = older ? 'khoảng 60–65 mmHg' : '65 mmHg';
      const below = older ? map < 60 : map < 65;
      /* 65 ở người trẻ hơn là một mốc ban đầu, không phải khoảng kéo dài vô
         hạn: MAP 120 từng mang huy hiệu xanh "trong mục tiêu" vì luật cũ
         chỉ hỏi map >= 65. Trên 80, app đổi câu hỏi sang vận mạch có thừa
         không; 80 là mốc mô tả của app (khớp phần chiến lược), không phải
         ngưỡng của SSC, và phiên giải nói rõ điều đó. */
      const above = older ? map > 65 : map > 80;
      return { val:map, unit:'mmHg', lv:below?'very-high':above?'moderate':'low',
        bVi:below?`Dưới mục tiêu ban đầu (${target})`
          :above?(older?`Trên khoảng ban đầu (${target})`:'Trên mốc ban đầu nhiều (65 mmHg)')
          :(older?`Trong mục tiêu ban đầu (${target})`:'Đã đạt mốc ban đầu (65 mmHg)'),
        vi:`SSC 2026: mục tiêu MAP ban đầu là 65 mmHg, riêng tuổi từ 65 là khoảng 60–65 mmHg.${!older && above ? ` MAP ${map} đã vượt xa mốc đó, nên câu hỏi không còn là nâng áp lực mà là vận mạch có đang thừa không và tưới máu có theo kịp không; mốc 80 chỉ là chỗ app đổi câu hỏi, không phải ngưỡng của SSC, và mục tiêu cao hơn vẫn có thể đúng khi có lý do cụ thể ghi trong hồ sơ.` : ''} Đạt áp lực chưa chứng minh tưới máu đã đủ — lactate, đổ đầy mao mạch, tri giác và nước tiểu vẫn phải đi cùng, và SSC 2026 không khuyên đuổi lactate về bình thường bằng dịch. Phân biệt với định nghĩa: sốc nhiễm khuẩn Sepsis-3 là cần vận mạch để giữ MAP ≥65 kèm lactate >2 mmol/L dù đã bù dịch; đó là tiêu chí gọi tên, không phải mục tiêu điều trị cho mọi tuổi.`,
        en:`MAP = ${map} mmHg; SSC 2026 initial target ${target}.`, emr:`MAP: ${map} mmHg (HA ${s.sbp}/${s.dbp}; sốc nhiễm khuẩn, mục tiêu ban đầu ${target}).` };
    }
  },

  // ==================== II. HÔ HẤP (8) ====================
  {
    id: 'mmrc', spec: 'pulm', short: 'mMRC (Khó thở)',
    vi: 'Thang điểm khó thở mMRC',
    en: 'Modified Medical Research Council (mMRC)',
    sub: 'Đánh giá mức độ khó thở trong sinh hoạt (mốc ≥ 2 điểm là triệu chứng nhiều trong COPD).',
    guide: 'GOLD 2026',
    kw: 'mmrc kho tho dyspnea copd ho hap',
    inputs: [
      { k:'g', t:'radio', vi:'Chọn mức độ khó thở', en:'Dyspnea Grade', opts:[
        {v:'0',l:'Độ 0 — Chỉ khó thở khi gắng sức nặng'},
        {v:'1',l:'Độ 1 — Khó thở khi đi nhanh hoặc lên dốc nhẹ'},
        {v:'2',l:'Độ 2 — Đi chậm hơn người cùng tuổi hoặc phải dừng thở khi đi đường bằng'},
        {v:'3',l:'Độ 3 — Phải dừng thở sau khi đi ~100m hoặc vài phút đường bằng'},
        {v:'4',l:'Độ 4 — Quá khó thở không ra khỏi nhà / khi mặc cởi quần áo'}
      ]}
    ],
    calc: (s) => {
      const g = +s.g;
      return { val:`mMRC ${g}`, unit:'/ 4', lv:g>=3?'high':g===2?'moderate':'low', bVi:g>=2?'Triệu chứng nhiều (≥2)':'Triệu chứng ít (0–1)', vi:g>=2?'Đây là phía nhiều triệu chứng của trục khó thở (mốc GOLD từ 2). Một mình mMRC không cho nhóm GOLD: tiền sử đợt cấp quyết định E trước, và app này không có CAAT hay thang xếp nhóm GOLD — cơ sở nào dùng bộ câu hỏi triệu chứng toàn diện hơn đó thì đối chiếu ngoài app, nhất là khi nó bất đồng với mMRC.':'Phía ít triệu chứng của trục khó thở. Nhóm GOLD vẫn cần tiền sử đợt cấp, và chẩn đoán cần hô hấp ký. App không có CAAT, nên ho đờm, mất ngủ hay mất tự tin ra khỏi nhà nhiều hơn con số gợi ý thì cần đánh giá triệu chứng toàn diện ngoài app thay vì tin một câu khó thở.', en:`mMRC Grade ${g}.`, emr:`mMRC: ${g}/4 điểm.` };
    }
  },
  {
    id: 'arf', spec: 'pulm', short: 'Suy hô hấp cấp (BYT 2015)',
    vi: 'Suy hô hấp cấp — khí máu và dấu hiệu lâm sàng (1493/QĐ-BYT 2015)',
    en: 'Acute Respiratory Failure: Blood Gas and Clinical Signs',
    sub: 'Danh sách đối chiếu, không phải thang điểm. Văn bản 2015 mô tả nặng và nguy kịch một cách định tính.',
    guide: '1493/QĐ-BYT 2015',
    kw: 'suy ho hap cap spo2 pao2 paco2 khi mau kho tho tim tai bo y te',
    inputs: [
      { k:'air', t:'radio', row2:true, vi:'Khí máu lấy khi nào?', en:'Sampling condition', opts:[
        {v:'room',l:'Thở khí phòng'},{v:'o2',l:'Đang thở oxy / hỗ trợ hô hấp'}] },
      { k:'pao2', t:'num', opt:true, vi:'PaO₂ (nếu có khí máu)', en:'PaO2', ut:{si:'mmHg',cv:'kPa',f:0.133322}, r:{phys:[10,700]} },
      { k:'paco2', t:'num', opt:true, vi:'PaCO₂ (nếu có khí máu)', en:'PaCO2', ut:{si:'mmHg',cv:'kPa',f:0.133322}, r:{phys:[5,250]} },
      { k:'s1', t:'chk', pts:'dấu hiệu', vi:'Tri giác giảm, kích thích, lơ mơ hoặc hôn mê', en:'Altered consciousness' },
      { k:'s2', t:'chk', pts:'dấu hiệu', vi:'Công thở tăng rõ: co kéo cơ hô hấp phụ, thở nghịch thường, không nói hết câu', en:'Increased work of breathing' },
      { k:'s3', t:'chk', pts:'dấu hiệu', vi:'Nhịp thở rất nhanh hoặc rất chậm, hoặc có cơn ngừng thở', en:'Extreme respiratory rate' },
      { k:'s4', t:'chk', pts:'dấu hiệu', vi:'Tím tái, vã mồ hôi, hoặc SpO₂ không giữ được dù đã cho oxy', en:'Cyanosis / refractory hypoxemia' },
      { k:'s5', t:'chk', pts:'dấu hiệu', vi:'Huyết động không ổn định đi kèm (tụt áp, rối loạn nhịp)', en:'Hemodynamic instability' },
      { k:'s6', t:'chk', pts:'dấu hiệu', vi:'Diễn biến xấu nhanh hoặc không đáp ứng hỗ trợ oxy đang dùng', en:'Rapid deterioration' }
    ],
    calc: (s) => {
      /* Bảng ba mức trung bình/nặng/nguy kịch của bản trước không có trong
         1493/QĐ-BYT 2015. Văn bản đó cho tiêu chí khí máu và mô tả hai mức
         nặng/nguy kịch bằng chữ, chưa thẩm định; dựng một luật cộng điểm
         từ đó sẽ là bịa độ chính xác, nên app chỉ đối chiếu và liệt kê. */
      const signs = ['s1','s2','s3','s4','s5','s6'].filter(k=>s[k]).length;
      const hasP = s.pao2 != null, hasC = s.paco2 != null;
      const hypox = hasP && s.air==='room' && +s.pao2 < 60;
      const hyper = hasC && +s.paco2 > 50;
      const gas = [];
      if (hasP) gas.push(s.air==='room'
        ? `PaO₂ ${fmtNum(+s.pao2)} mmHg thở khí phòng ${hypox?'đạt':'chưa đạt'} tiêu chí <60 mmHg của văn bản 2015`
        : `PaO₂ ${fmtNum(+s.pao2)} mmHg lấy khi đang thở oxy, nên không đối chiếu thẳng với mốc <60 mmHg khí phòng được — dùng tỷ số P/F thay thế`);
      if (hasC) gas.push(`PaCO₂ ${fmtNum(+s.paco2)} mmHg ${hyper?'trên':'không trên'} mốc 50 mmHg`);
      if (!gas.length) gas.push('Chưa có khí máu, nên chưa đối chiếu được tiêu chí PaO₂ <60 mmHg thở khí phòng hay PaCO₂ >50 mmHg');
      const met = hypox || hyper;
      return { val: met?'Đạt tiêu chí khí máu':'Chưa kết luận từ khí máu', unit:`${signs} dấu hiệu lâm sàng đã tích`,
        lv:'info', bVi:'Không phân độ tự động (BYT 2015 định tính)',
        vi: gas.join('. ') + `. Bộ Y tế 2015 (1493/QĐ-BYT) mô tả hai mức nặng và nguy kịch bằng chữ, chưa được thẩm định như một thang điểm, và bảng ba mức của bản trước không nằm trong văn bản đó. App vì thế không tự xếp mức và không tự chỉ định đặt nội khí quản: quyết định dựa trên oxy hóa, thông khí và pH, tri giác cùng khả năng bảo vệ đường thở, công thở, huyết động và đáp ứng với hỗ trợ đang dùng.`,
        extra: '<strong>Đi tiếp:</strong> khí máu đầy đủ cho pH và bù trừ, tỷ số P/F hoặc S/F cho oxy hóa theo FiO₂, NEWS2 cho quỹ đạo sinh hiệu. Tăng CO₂ mạn ở COPD có thể cho PaCO₂ trên 50 mmHg mà không phải suy hô hấp cấp mới — pH và diễn biến mới phân biệt được.',
        en:`Acute respiratory failure checklist: ${signs} clinical signs; blood-gas criterion ${met?'met':'not established'}. No automatic grading.`,
        emr:`Suy hô hấp cấp (đối chiếu BYT 2015): ${gas.join('; ')}; ${signs} dấu hiệu lâm sàng. App không phân độ tự động.` };
    }
  },
  {
    id: 'curb65', spec: 'pulm', short: 'CURB-65 / CRB-65',
    vi: 'CURB-65 / CRB-65 — Viêm phổi cộng đồng (CAP)',
    en: 'CURB-65 Severity Score for Pneumonia',
    sub: 'Tiên lượng và hỗ trợ quyết định nơi điều trị. ICU xét theo tiêu chí viêm phổi nặng ATS, không theo mốc CURB.',
    guide: 'Lim 2003 · ATS/IDSA 2019, NICE NG250 2025',
    kw: 'curb65 crb65 viem phoi cap pneumonia ho hap',
    inputs: [
      { k:'mode', t:'radio', row2:true, vi:'Có xét nghiệm urea không?', en:'Urea available?', opts:[{v:'curb',l:'Có — CURB-65 (0–5)'},{v:'crb',l:'Không — CRB-65 (0–4)'}] },
      { k:'c', t:'chk', pts:'+1', vi:'C — Lú lẫn mới xuất hiện', en:'New-onset confusion' },
      { k:'u', t:'chk', pts:'+1', show:s=>s.mode==='curb', vi:'U — Urea > 7 mmol/L (BUN > 19,6 mg/dL)', en:'Urea > 7 mmol/L' },
      { k:'r', t:'chk', pts:'+1', vi:'R — Nhịp thở ≥ 30 lần/phút', en:'Respiratory rate ≥ 30/min' },
      { k:'b', t:'chk', pts:'+1', vi:'B — Huyết áp thấp (HATT < 90 hoặc HATTr ≤ 60 mmHg)', en:'BP < 90/60 mmHg' },
      { k:'a', t:'chk', pts:'+1', vi:'65 — Tuổi ≥ 65', en:'Age ≥ 65 years' }
    ],
    calc: (s) => {
      const curb = s.mode === 'curb';
      const sc = ['c','r','b','a'].reduce((a,k)=>a+(s[k]?1:0),0) + (curb && s.u ? 1 : 0);
      const caveat = ' Thang không xét giảm oxy máu, bệnh đồng mắc, khả năng uống thuốc hay hoàn cảnh xã hội; người trẻ nặng vẫn có thể điểm thấp. ATS/IDSA 2019 ưu tiên PSI (app không có thang này) cho quyết định nhập viện khi tính được, trong khi NICE NG250 (2025) vẫn giữ CURB-65.';
      if (!curb) {
        const lv = sc===0?'low':sc<=2?'moderate':'very-high';
        const bVi = sc===0?'Thấp (0)':sc<=2?'Trung bình (1–2)':'Cao (3–4)';
        return { val:sc, unit:'/ 4 điểm (CRB-65)', lv, bVi,
          vi:(sc===0?'Nguy cơ thấp trong đoàn hệ gốc.':sc<=2?'Nguy cơ trung bình — cân nhắc nhập viện và làm urea để chấm CURB-65 đầy đủ.':'Nguy cơ cao — nhập viện; mức chăm sóc xét theo tiêu chí viêm phổi nặng ATS và nhu cầu hỗ trợ cơ quan.')+caveat,
          en:`CRB-65 = ${sc}/4.`, emr:`CRB-65: ${sc}/4 điểm (${bVi}).` };
      }
      const lv = sc<=1?'low':sc===2?'moderate':'very-high';
      const bVi = sc<=1?'Thấp (0–1)':sc===2?'Trung bình (2)':'Cao (3–5)';
      return { val:sc, unit:'/ 5 điểm (CURB-65)', lv, bVi,
        vi:(sc<=1?'Tử vong 30 ngày dưới khoảng 3% trong đoàn hệ gốc; điều trị ngoại trú chỉ hợp lý khi oxy hóa, uống thuốc và theo dõi đều ổn.':sc===2?'Tử vong 30 ngày khoảng 9% trong đoàn hệ gốc — thường nhập viện.':'Tử vong 30 ngày cao trong đoàn hệ gốc. App không suy ICU từ mốc CURB: tiêu chí viêm phổi nặng ATS là một tiêu chí chính (sốc nhiễm khuẩn cần vận mạch, hoặc suy hô hấp cần thông khí) hoặc từ ba tiêu chí phụ — xem bài học.')+caveat,
        en:`CURB-65 = ${sc}/5.`, emr:`CURB-65: ${sc}/5 điểm (${bVi}).` };
    }
  },
  {
    id: 'pf', spec: 'pulm', short: 'Tỷ số P/F & S/F (ARDS)',
    vi: 'Tỷ số PaO₂/FiO₂ (P/F) & SpO₂/FiO₂ (S/F)',
    en: 'PaO2/FiO2 & SpO2/FiO2 Ratio (ARDS)',
    sub: 'Định nghĩa ARDS toàn cầu 2024: phân độ S/F được ở người đặt nội khí quản với PEEP ≥5; chưa đặt ống chỉ có ngưỡng vào.',
    guide: 'Global ARDS 2024',
    kw: 'pf sf pao2 fio2 spo2 ards oxy mau ho hap peep',
    requireAny: [['pao2','spo2']],
    inputs: [
      { k:'ctx', t:'radio', vi:'Bối cảnh hỗ trợ hô hấp', en:'Respiratory support', opts:[
        {v:'intub',l:'Đặt nội khí quản, PEEP ≥ 5 cmH₂O (phân độ được)'},
        {v:'nonintub',l:'Chưa đặt nội khí quản (chỉ có ngưỡng vào định nghĩa)'},
        {v:'unknown',l:'Chưa rõ / chỉ cần tỷ số'}] },
      { k:'pao2', t:'num', opt:true, vi:'PaO₂ (khí máu động mạch)', en:'PaO2', u:'mmHg' },
      { k:'spo2', t:'num', opt:true, vi:'SpO₂ (S/F chỉ khi ≤ 97%)', en:'SpO2', u:'%' },
      { k:'fio2', t:'num', vi:'FiO₂ (21% đến 100%)', en:'FiO2 (%)', u:'%' }
    ],
    calc: (s) => {
      /* Phân dải trên số chưa làm tròn: S/F 148,4 hiển thị 148 nhưng thuộc
         dải trên, và mốc nặng là ≤148 chứ không phải 150. */
      const f = (+s.fio2)/100;
      const pf = s.pao2 != null ? (+s.pao2)/f : null;
      const sfOk = s.spo2 != null && +s.spo2 <= 97;
      const sf = sfOk ? (+s.spo2)/f : null;
      const intub = s.ctx === 'intub';
      const caveat = ' Đây mới là tiêu chí oxy hóa: ARDS còn cần khởi phát trong một tuần, mờ hai bên không giải thích đủ bởi suy tim hay quá tải dịch, và điều kiện hỗ trợ hô hấp của định nghĩa.';
      if (pf === null && sf === null) {
        return { val:'Chưa tính được', unit:'SpO₂ > 97%', lv:'info', bVi:'Không có tỷ số có thẩm quyền',
          vi:'Chỉ có SpO₂ trên 97%, vùng phẳng của đường cong phân ly oxy, nên app không đưa S/F. Định nghĩa toàn cầu 2024 chỉ dùng S/F khi SpO₂ ≤97%. Hãy làm khí máu, hoặc đo lại khi FiO₂ đã hạ an toàn.',
          en:'No authoritative S/F when SpO2 > 97%.', emr:`P/F-S/F: chưa tính được (chỉ có SpO2 ${s.spo2}%).` };
      }
      if (pf === null) {
        const band = sf > 315 ? ['Trên ngưỡng vào (>315)','low']
          : sf > 235 ? ['235 < S/F ≤ 315','moderate']
          : sf > 148 ? ['148 < S/F ≤ 235','high'] : ['S/F ≤ 148','very-high'];
        const grade = sf > 315 ? 'trên ngưỡng oxy hóa của định nghĩa'
          : sf > 235 ? 'dải oxy hóa nhẹ' : sf > 148 ? 'dải oxy hóa trung bình' : 'dải oxy hóa nặng';
        return { val:Math.round(sf), unit:'S/F', lv:band[1], bVi:band[0],
          vi:`S/F = ${fmtNum(sf,1)} (phân dải trước làm tròn). ` + (intub
            ? `Ở người đặt nội khí quản với PEEP ≥5 cmH₂O, định nghĩa toàn cầu 2024 phân độ được bằng S/F: đây là ${grade}. Câu cũ rằng phân độ chính thức chỉ dựa P/F không còn đúng.`
            : s.ctx==='nonintub' ? `Chưa đặt nội khí quản thì định nghĩa chỉ cho ngưỡng vào (S/F ≤315 khi SpO₂ ≤97%, kèm điều kiện hỗ trợ oxy), không có phân độ nhẹ/vừa/nặng. Dải số học ở trên chỉ để mô tả.` 
            : 'Chưa rõ bối cảnh hỗ trợ nên app chỉ mô tả dải số học, không gán độ ARDS.') + caveat,
          en:`SpO2/FiO2 = ${fmtNum(sf,1)} (${band[0]}).`, emr:`S/F: ${Math.round(sf)} (${band[0]}${intub?', đặt NKQ PEEP ≥5':''}).` };
      }
      const band = pf > 300 ? ['Trên 300','low']
        : pf > 200 ? ['200 < P/F ≤ 300','moderate']
        : pf > 100 ? ['100 < P/F ≤ 200','high'] : ['P/F ≤ 100','very-high'];
      const grade = pf > 300 ? 'trên ngưỡng oxy hóa của định nghĩa'
        : pf > 200 ? 'dải oxy hóa nhẹ' : pf > 100 ? 'dải oxy hóa trung bình' : 'dải oxy hóa nặng';
      return { val:Math.round(pf), unit:'mmHg (P/F)', lv:band[1], bVi:band[0],
        vi:`P/F = ${fmtNum(pf,1)} mmHg${sf!==null?`, S/F = ${fmtNum(sf,1)}`:(s.spo2!=null?' (SpO₂ >97% nên không tính S/F)':'')} (phân dải trước làm tròn). ` + (intub
          ? `Đặt nội khí quản với PEEP ≥5 cmH₂O: đây là ${grade} nếu đủ các tiêu chí còn lại.`
          : s.ctx==='nonintub' ? 'Chưa đặt nội khí quản thì chỉ có ngưỡng vào định nghĩa (P/F ≤300 kèm điều kiện hỗ trợ), không có phân độ.'
          : 'Chưa rõ bối cảnh hỗ trợ nên app chỉ mô tả dải số học.') + caveat,
        en:`PaO2/FiO2 = ${fmtNum(pf,1)} mmHg${sf!==null?`, SpO2/FiO2 = ${fmtNum(sf,1)}`:''}.`,
        emr:`P/F: ${Math.round(pf)} mmHg (${band[0]}${intub?', đặt NKQ PEEP ≥5':''})${sf!==null?`, S/F: ${Math.round(sf)}`:''}.` };
    }
  },

  // ==================== III. NỘI TIẾT & CHUYỂN HÓA (9) ====================
  {
    id: 'score2dm', spec: 'endo', short: 'SCORE2-Diabetes',
    vi: 'SCORE2-Diabetes (Nguy cơ tim mạch 10 năm ở ĐTĐ típ 2)',
    en: 'SCORE2-Diabetes 10-Year CVD Risk',
    sub: 'Phân tầng nguy cơ tim mạch 10 năm cho BN ĐTĐ típ 2 (40–69 tuổi, chưa có ASCVD/TOD nặng).',
    guide: 'ESC đái tháo đường 2023',
    kw: 'score2-diabetes dai thao duong tim mach hba1c egfr',
    inputs: [
      { k:'ascvd', t:'chk', pts:'Rất cao', vi:'ĐÃ CÓ ASCVD, hoặc tổn thương cơ quan đích nặng: eGFR <45; hoặc eGFR 45–59 kèm uACR 3–30 mg/mmol; hoặc uACR >30 mg/mmol (>300 mg/g); hoặc bệnh vi mạch ở ≥3 vị trí', en:'Established ASCVD or Severe Target-Organ Damage' },
      { k:'age', t:'num', show:s=>!s.ascvd, vi:'Tuổi hiện tại (40–69)', en:'Age', u:'tuổi' },
      { k:'sex', t:'radio', show:s=>!s.ascvd, row2:true, vi:'Giới tính', en:'Sex', opts:[{v:'male',l:'Nam'},{v:'female',l:'Nữ'}] },
      { k:'smoke', t:'radio', show:s=>!s.ascvd, row2:true, vi:'Hút thuốc lá', en:'Smoking', opts:[{v:'0',l:'Không'},{v:'1',l:'Có'}] },
      { k:'sbp', t:'num', show:s=>!s.ascvd, vi:'Huyết áp tâm thu (HATT)', en:'Systolic BP', u:'mmHg' },
      { k:'tc', t:'num', show:s=>!s.ascvd, vi:'Cholesterol toàn phần', en:'Total Cholesterol', ut:{si:'mmol/L',cv:'mg/dL',f:38.67} },
      { k:'hdl', t:'num', show:s=>!s.ascvd, vi:'HDL-Cholesterol', en:'HDL-C', ut:{si:'mmol/L',cv:'mg/dL',f:38.67} },
      { k:'dmAge', t:'num', show:s=>!s.ascvd, vi:'Tuổi lúc chẩn đoán ĐTĐ', en:'Age at DM diagnosis', u:'tuổi' },
      { k:'hba1c', t:'num', show:s=>!s.ascvd, vi:'HbA1c', en:'HbA1c (%)', u:'%' },
      { k:'egfr', t:'num', show:s=>!s.ascvd, vi:'eGFR (CKD-EPI)', en:'eGFR', u:'mL/min' },
      { k:'reg', t:'select', show:s=>!s.ascvd, vi:'Phân vùng nguy cơ dân số', en:'Risk Region', opts:[{v:'low',l:'Thấp (Low)'},{v:'moderate',l:'Trung bình (Moderate)'},{v:'high',l:'Cao (High)'},{v:'very-high',l:'Rất cao (Very High)'}] }
    ],
    calc: (s) => {
      if (s.ascvd) return { val:'Rất cao', unit:'(ASCVD / TOD)', lv:'very-high', bVi:'Nguy cơ rất cao', vi:'ESC 2023 xếp thẳng nhóm nguy cơ rất cao, nên không tính phần trăm nữa. Mục tiêu LDL-C <1,4 mmol/L (<55 mg/dL) và giảm ≥50% so với nền; SGLT2i và/hoặc GLP-1 RA được xét theo tim, thận và cân nặng chứ không tự động theo ô tích này.', en:'Automatic Very High CVD Risk.', emr:'SCORE2-Diabetes: Nguy cơ RẤT CAO (có ASCVD/TOD nặng).' };
      const r = calcSCORE2Diabetes(+s.age, s.sex, s.smoke==='1', +s.sbp, +s.tc, +s.hdl, +s.dmAge, +s.hba1c, +s.egfr, s.reg);
      const lv = r<5?'low':r<10?'moderate':r<20?'high':'very-high';
      const bVi = r<5?'Thấp (<5%)':r<10?'Trung bình (5–<10%)':r<20?'Cao (10–<20%)':'Rất cao (≥20%)';
      const ldl = r>=20?'Mục tiêu LDL-C <1,4 mmol/L (<55 mg/dL) và giảm ≥50% so với nền.'
        : r>=10?'Mục tiêu LDL-C <1,8 mmol/L (<70 mg/dL) và giảm ≥50% so với nền.'
        : r>=5?'Mục tiêu LDL-C <2,6 mmol/L (<100 mg/dL).'
        : 'ESC 2023 không đặt mục tiêu LDL-C riêng cho dải thấp này, nên app không bịa một con số; quyết định theo LDL-C thực tế và yếu tố đi kèm.';
      return { val:r.toFixed(1)+'%', unit:'10 năm', lv, bVi, vi:`${ldl} Bốn vùng hiệu chuẩn là của châu Âu và không có vùng Việt Nam, nên phần trăm tuyệt đối chỉ để tham khảo.`, en:`SCORE2-Diabetes 10-year risk: ${r.toFixed(1)}%.`, emr:`SCORE2-Diabetes: ${r.toFixed(1)}% (${bVi}).` };
    }
  },
  {
    id: 'bmi', spec: 'endo', short: 'BMI (Châu Á) & BSA',
    vi: 'BMI (Chuẩn Châu Á – IDI & WPRO) & Diện tích da (BSA)',
    en: 'Asian BMI, Mosteller BSA & Ideal Body Weight',
    sub: 'Phân loại thừa cân/béo phì phù hợp thể trạng người Việt Nam kèm BSA và cân nặng lý tưởng.',
    guide: 'Asia-Pacific (IDI/WPRO) 2000 · Mosteller',
    kw: 'bmi bsa ibw can nang chieu cao beo phi dien tich da',
    inputs: [
      { k:'wt', t:'num', vi:'Cân nặng', en:'Weight', u:'kg' },
      { k:'ht', t:'num', vi:'Chiều cao', en:'Height', u:'cm' },
      { k:'sex', t:'radio', row2:true, vi:'Giới tính (để tính cân nặng lý tưởng)', en:'Sex (for IBW)', opts:[{v:'male',l:'Nam'},{v:'female',l:'Nữ'}] }
    ],
    calc: (s) => {
      const w = +s.wt, hcm = +s.ht, hm = hcm/100;
      const bmi = w/(hm*hm), bsa = Math.sqrt((w*hcm)/3600);
      const ibw = (s.sex==='male'?50:45.5) + 2.3 * ((hcm/2.54) - 60);
      let lv='low', bVi='Bình thường (18.5–22.9)';
      if (bmi<18.5){lv='moderate';bVi='Gầy / Thiếu cân (<18.5)';}
      else if (bmi>=30){lv='very-high';bVi='Béo phì độ II (≥30)';}
      else if (bmi>=25){lv='high';bVi='Béo phì độ I (25–29.9)';}
      else if (bmi>=23){lv='moderate';bVi='Thừa cân (23–24.9)';}
      const intl = bmi<18.5?'gầy (<18,5)':bmi<25?'bình thường (18,5–24,9)':bmi<30?'thừa cân (25–29,9)':'béo phì (≥30)';
      return { val:bmi.toFixed(1), unit:'kg/m²', lv, bVi, vi:`Châu Á – Thái Bình Dương (IDI/WPRO 2000, ngưỡng 23/25/30): ${bVi}. Song song đó, phân loại quốc tế (ngưỡng 25/30) gọi cùng con số này là ${intl} — hai hệ vẫn cùng tồn tại trong hồ sơ và nghiên cứu, nên ghi rõ hệ bạn dùng. BMI không nhìn thấy mỡ nội tạng: vòng eo vẫn cần đo riêng, nhất là khi BMI quanh 23.`,  en:`BMI = ${bmi.toFixed(1)} kg/m² | BSA = ${bsa.toFixed(2)} m² | IBW = ${ibw.toFixed(1)} kg.`, extra:`<strong>Diện tích da (BSA):</strong> ${bsa.toFixed(2)} m² &nbsp;|&nbsp; <strong>Cân nặng lý tưởng (IBW):</strong> ${ibw.toFixed(1)} kg`, emr:`BMI: ${bmi.toFixed(1)} kg/m2 (${bVi}); BSA: ${bsa.toFixed(2)} m2.` };
    }
  },
  {
    id: 'glucose', spec: 'endo', short: 'Đường huyết & HbA1c ↔ eAG',
    vi: 'Chuyển đổi Đường huyết & HbA1c ↔ eAG',
    en: 'Glucose Converter & Estimated Average Glucose',
    sub: 'Quy đổi mmol/L ↔ mg/dL và đọc HbA1c theo bối cảnh ADA 2026, vì cùng một số mang hai nghĩa.',
    guide: 'ADA 2026 · ADAG 2008',
    kw: 'glucose duong huyet hba1c eag mmol mgdl dai thao duong ha duong huyet dot quy tien dai thao duong',
    requireAny: [['glu','a1c']],
    inputs: [
      { k:'ctx', t:'radio', vi:'Bối cảnh', en:'Context', opts:[
        {v:'undx',l:'Chưa chẩn đoán đái tháo đường (sàng lọc / chẩn đoán)'},
        {v:'dm',l:'Đã có đái tháo đường (mục tiêu cá thể hóa)'},
        {v:'acute',l:'Cấp cứu — nghi đột quỵ, lơ mơ, bệnh cấp'}] },
      { k:'glu', t:'num', opt:true, vi:'Đường huyết (Glucose)', en:'Blood Glucose', ut:{si:'mmol/L',cv:'mg/dL',f:18.018} },
      { k:'a1c', t:'num', opt:true, vi:'HbA1c (%)', en:'HbA1c (%)', u:'%' }
    ],
    calc: (s) => {
      const hasG = s.glu != null, hasA = s.a1c != null;
      const g = hasG ? +s.glu : null, a = hasA ? +s.a1c : null;
      /* Một hồi quy ADAG duy nhất rồi quy đổi đơn vị, thay vì chạy thêm
         dạng 1,59×HbA1c − 2,59 đã làm tròn hệ số: dạng đó cho 8,54 ở
         HbA1c 7% nên hiện 8,5, trong khi 154 mg/dL của chính app quy đổi
         ra 8,56 và bảng ADA ghi 8,6. Hai con số trên cùng một dòng phải
         khớp nhau. */
      const eagMg = hasA ? 28.7*a - 46.7 : null, eagM = hasA ? eagMg/18.018 : null;
      const warnings = [];
      /* Hạ đường huyết ADA: mức 1 là <3,9 và ≥3,0, mức 2 là <3,0 mmol/L,
         mức 3 là biến cố nặng cần người khác hỗ trợ bất kể con số. */
      if (hasG && g < 3.9) warnings.push(`Đường huyết ${g.toFixed(1)} mmol/L (${Math.round(g*18.018)} mg/dL) là hạ đường huyết ${g<3.0?'mức 2 (<3,0 mmol/L)':'mức 1 (3,0–<3,9 mmol/L)'}. Mức 3 là biến cố nặng cần người khác hỗ trợ, bất kể con số đo được. Trong bệnh cảnh nghi đột quỵ, đây là giả đột quỵ phải xử trí trước rồi chấm lại thần kinh.`);
      const parts = [];
      if (hasG) parts.push(`Đường huyết ${g.toFixed(1)} mmol/L = ${Math.round(g*18.018)} mg/dL.`);
      if (hasA) {
        parts.push(`HbA1c ${a.toFixed(1)}% tương đương glucose trung bình ước tính (eAG) ${eagM.toFixed(1)} mmol/L (${Math.round(eagMg)} mg/dL).`);
        if (s.ctx === 'undx') parts.push(a < 5.7 ? 'Dưới 5,7%: chưa vào vùng tiền đái tháo đường của ADA 2026, nhưng một HbA1c không loại trừ rối loạn glucose đói hay sau ăn.'
          : a < 6.5 ? '5,7–6,4% là vùng tiền đái tháo đường theo ADA 2026.'
          : 'Từ 6,5% là vùng chẩn đoán đái tháo đường, nhưng chẩn đoán cần hai kết quả bất thường xác nhận (cùng mẫu hai xét nghiệm khác nhau, hoặc hai mẫu) trừ khi có triệu chứng tăng glucose rõ kèm glucose bất kỳ ≥11,1 mmol/L. Một HbA1c đơn độc chưa đủ.');
        else if (s.ctx === 'dm') parts.push('Mục tiêu HbA1c cá thể hóa theo ADA 2026: dưới 7% cho nhiều người lớn, dưới 6,5% nếu đạt được mà không hạ đường huyết đáng kể hay gánh nặng điều trị quá mức, và dưới 8% khi suy yếu, nhiều bệnh đồng mắc hay kỳ vọng sống hạn chế. App không tô màu theo một mốc chung vì mốc đúng phụ thuộc người này.');
        else parts.push('Trong bệnh cấp, HbA1c giúp biết tăng glucose là mạn hay mới, nhưng không quyết định xử trí cấp cứu; thiếu máu, truyền máu và suy thận đều làm nó lệch.');
        parts.push('eAG là hồi quy ADAG trên quần thể, dao động đáng kể giữa các cá nhân.');
      }
      if (!hasA) return { val:g.toFixed(1), unit:`mmol/L (${Math.round(g*18.018)} mg/dL)`,
        lv: g<3.9?'very-high':'info', bVi: g<3.0?'Hạ đường huyết mức 2':g<3.9?'Hạ đường huyết mức 1':'Đường huyết',
        vi: parts.join(' '), warnings, en:`Glucose ${g.toFixed(1)} mmol/L.`, emr:`Glucose: ${g.toFixed(1)} mmol/L (${Math.round(g*18.018)} mg/dL).` };
      return { val:eagM.toFixed(1)+' mmol/L', unit:`eAG (${Math.round(eagMg)} mg/dL)`,
        lv: (hasG&&g<3.9)?'very-high':'info', bVi: (hasG&&g<3.9)?(g<3.0?'Hạ đường huyết mức 2':'Hạ đường huyết mức 1'):'eAG ước tính (ADAG)',
        vi: parts.join(' '), warnings, en:`eAG ${eagM.toFixed(1)} mmol/L.`,
        emr:`${hasG?`Glucose: ${g.toFixed(1)} mmol/L; `:''}HbA1c ${a}% (eAG ${eagM.toFixed(1)} mmol/L).` };
    }
  },
  {
    id: 'corr_na', spec: 'endo', short: 'Natri hiệu chỉnh (Đường huyết)',
    vi: 'Natri hiệu chỉnh theo Đường huyết (Katz & Hillier)',
    en: 'Corrected Sodium in Hyperglycemia',
    sub: 'Tính nồng độ Natri thực trong nhiễm toan ceton (DKA) và tăng áp lực thẩm thấu (HHS).',
    guide: 'Katz 1973 · Hillier 1999',
    kw: 'natri hieu chinh sodium katz hillier dka hhs tang duong huyet',
    inputs: [
      { k:'na', t:'num', vi:'Natri máu đo được (Na⁺)', en:'Measured Sodium', u:'mmol/L' },
      { k:'glu', t:'num', vi:'Đường huyết (Glucose)', en:'Serum Glucose', ut:{si:'mmol/L',cv:'mg/dL',f:18.018} }
    ],
    calc: (s) => {
      const na = +s.na, g = +s.glu, d = Math.max(0,(g-5.55)/5.55);
      const kz = na+1.6*d, hl = na+2.4*d, useH = g>22.2, main = useH?hl:kz;
      /* Đây là phép quy đổi, không phải thang nguy cơ: lv luôn 'info'. Tô đỏ
         một ước lượng mà hai công thức còn bất đồng với nhau là gán độ nặng
         cho thứ chưa phải natri thật sẽ hiện ra sau điều trị. */
      return { val:main.toFixed(1), unit:'mmol/L', lv:'info', bVi:useH?'Ưu tiên Hillier (Glu >22.2)':'Công thức Katz', vi:`Katz (+1.6): ${kz.toFixed(1)} mmol/L | Hillier (+2.4): ${hl.toFixed(1)} mmol/L. App không tô màu nguy cơ cho con số này, vì nó là ước lượng trương lực chứ không phải natri thật sau điều trị, và hai công thức bất đồng càng nhiều khi glucose càng cao. Số này giúp hiểu trương lực; app không chọn loại dịch hay tốc độ truyền, vì quyết định đó cần huyết động, thẩm thấu, kali, toan kiềm và diễn biến.`, en:`Corrected Na⁺: ${kz.toFixed(1)} (Katz) / ${hl.toFixed(1)} (Hillier) mmol/L.`, emr:`Na+ hiệu chỉnh: ${main.toFixed(1)} mmol/L (Katz ${kz.toFixed(1)}, Hillier ${hl.toFixed(1)}).` };
    }
  },
  {
    id: 'osm_ag', spec: 'endo', short: 'Áp lực thẩm thấu & Anion Gap',
    vi: 'Áp lực thẩm thấu máu & Khoảng trống Anion hiệu chỉnh',
    en: 'Serum Osmolality & Albumin-Corrected Anion Gap',
    sub: 'Tăng thẩm thấu theo ADA/EASD 2024: hiệu quả >300 hoặc toàn phần >320 mOsm/kg.',
    guide: 'ADA/EASD 2024 · ADA 2026',
    kw: 'osmolality ap luc tham thau anion gap dka hhs toan chuyen hoa ceton beta hydroxybutyrate',
    inputs: [
      { k:'na', t:'num', vi:'Natri (Na⁺)', en:'Sodium', u:'mmol/L' },
      { k:'cl', t:'num', vi:'Clo (Cl⁻)', en:'Chloride', u:'mmol/L' },
      { k:'hco3', t:'num', vi:'Bicarbonate (HCO₃⁻)', en:'Bicarbonate', u:'mmol/L' },
      { k:'glu', t:'num', vi:'Glucose', en:'Glucose', ut:{si:'mmol/L',cv:'mg/dL',f:18.018} },
      { k:'urea', t:'num', vi:'Urea máu', en:'Urea', u:'mmol/L' },
      { k:'alb', t:'num', vi:'Albumin máu', en:'Albumin', ut:{si:'g/L',cv:'g/dL',f:0.1} }
    ],
    calc: (s) => {
      const eff = 2*(+s.na)+(+s.glu);           // hiệu quả: không có urea
      const osm = eff + (+s.urea);              // toàn phần
      const ag = (+s.na)-(+s.cl)-(+s.hco3);
      const cag = ag + 0.25*(40-(+s.alb));
      /* ADA/EASD 2024: tăng thẩm thấu là hiệu quả >300 HOẶC toàn phần >320.
         Bản trước gắn cờ ở hiệu quả >320, tức bỏ sót cả dải 300–320. */
      const hyper = eff > 300 || osm > 320;
      const why = eff > 300 && osm > 320 ? 'cả hiệu quả >300 lẫn toàn phần >320'
        : eff > 300 ? 'hiệu quả >300 mOsm/kg' : 'toàn phần >320 mOsm/kg';
      return { val:Math.round(eff)+' mOsm', unit:`hiệu quả · toàn phần ${Math.round(osm)}`,
        lv: hyper?'very-high':cag>16?'high':'info',
        bVi: hyper?'Đạt tiêu chí thẩm thấu của HHS':'Chưa đạt tiêu chí thẩm thấu của HHS',
        vi:`Hiệu quả (2Na + glucose) = ${eff.toFixed(1)} mOsm/kg, toàn phần cộng urea = ${osm.toFixed(1)}. `
          + (hyper ? `Đạt tiêu chí thẩm thấu của HHS theo ADA/EASD 2024 (${why}). Đó mới là một mảnh của chẩn đoán, không phải chẩn đoán HHS.`
                   : 'Chưa đạt tiêu chí thẩm thấu (hiệu quả >300 hoặc toàn phần >320).')
          + ` Anion gap đo ${ag.toFixed(1)}, hiệu chỉnh albumin ${cag.toFixed(1)} mmol/L (khoảng tham chiếu phụ thuộc máy xét nghiệm); anion gap không còn là tiêu chí hàng đầu của DKA, nên app không chẩn đoán DKA hay HHS từ hai con số này.`,
        extra: '<strong>Tiêu chí ADA/EASD 2024 (Umpierrez).</strong> DKA: glucose ≥11,1 mmol/L hoặc tiền sử đái tháo đường, kèm β-hydroxybutyrate ≥3,0 mmol/L hoặc ceton niệu ≥2+, và pH &lt;7,3 và/hoặc HCO₃⁻ &lt;18 mmol/L. HHS: glucose ≥33,3 mmol/L, thẩm thấu hiệu quả &gt;300 hoặc toàn phần &gt;320 mOsm/kg, β-hydroxybutyrate &lt;3,0, pH ≥7,3 và HCO₃⁻ ≥15 mmol/L. Hai hội chứng chồng lấp được: thể hỗn hợp DKA–HHS không hiếm, và ceton máu cùng khí máu mới phân được.',
        en:`Effective osmolality ${eff.toFixed(1)}, total ${osm.toFixed(1)} mOsm/kg; corrected AG ${cag.toFixed(1)}.`,
        emr:`ALTT hiệu quả: ${eff.toFixed(1)} mOsm/kg (toàn phần ${osm.toFixed(1)}; ${hyper?'đạt':'chưa đạt'} tiêu chí thẩm thấu HHS); anion gap hiệu chỉnh: ${cag.toFixed(1)} mmol/L.` };
    }
  },
  {
    id: 'bwps', spec: 'endo', short: 'Burch-Wartofsky (Bão giáp)',
    vi: 'Burch-Wartofsky (BWPS) — Cơn bão giáp',
    en: 'Burch-Wartofsky Point Scale for Thyroid Storm',
    sub: 'Chẩn đoán sớm cơn bão giáp (≥45: rất gợi ý bão giáp; 25–44: dọa bão giáp).',
    guide: 'Burch-Wartofsky 1993 · ATA cường giáp 2016',
    kw: 'burch wartofsky bwps bao giap cuong giap thyroid storm',
    inputs: [
      { k:'temp', t:'select', vi:'Nhiệt độ cơ thể', en:'Temperature (°C)', opts:[{v:'0',l:'< 37.2°C (0đ)'},{v:'5',l:'37.2–37.7°C (+5đ)'},{v:'10',l:'37.8–38.2°C (+10đ)'},{v:'15',l:'38.3–38.8°C (+15đ)'},{v:'20',l:'38.9–39.3°C (+20đ)'},{v:'25',l:'39.4–39.9°C (+25đ)'},{v:'30',l:'≥ 40.0°C (+30đ)'}] },
      { k:'cns', t:'select', vi:'Thần kinh trung ương', en:'CNS Effects', opts:[{v:'0',l:'Không (0đ)'},{v:'10',l:'Nhẹ: Kích thích (+10đ)'},{v:'20',l:'Vừa: Mê sảng, ngủ gà (+20đ)'},{v:'30',l:'Nặng: Co giật, hôn mê (+30đ)'}] },
      { k:'gi', t:'select', vi:'Tiêu hóa – Gan mật', en:'GI-Hepatic', opts:[{v:'0',l:'Không (0đ)'},{v:'10',l:'Vừa: Tiêu chảy, nôn, đau bụng (+10đ)'},{v:'20',l:'Nặng: Vàng da không rõ nguyên nhân (+20đ)'}] },
      { k:'hr', t:'select', vi:'Nhịp tim nhanh', en:'Tachycardia (bpm)', opts:[{v:'0',l:'< 90 (0đ)'},{v:'5',l:'90–109 (+5đ)'},{v:'10',l:'110–119 (+10đ)'},{v:'15',l:'120–129 (+15đ)'},{v:'20',l:'130–139 (+20đ)'},{v:'25',l:'≥ 140 (+25đ)'}] },
      { k:'hf', t:'select', vi:'Suy tim sung huyết', en:'Heart Failure', opts:[{v:'0',l:'Không (0đ)'},{v:'5',l:'Nhẹ: Phù chân (+5đ)'},{v:'10',l:'Vừa: Ran ẩm đáy phổi (+10đ)'},{v:'15',l:'Nặng: Phù phổi cấp (+15đ)'}] },
      { k:'af', t:'chk', pts:'+10', vi:'Rung nhĩ', en:'Atrial Fibrillation' },
      { k:'pr', t:'chk', pts:'+10', vi:'Có yếu tố thúc đẩy (nhiễm trùng, phẫu thuật, ngưng thuốc...)', en:'Precipitating Event' }
    ],
    calc: (s) => {
      const sc = (+s.temp)+(+s.cns)+(+s.gi)+(+s.hr)+(+s.hf)+(s.af?10:0)+(s.pr?10:0);
      const lv = sc>=45?'very-high':sc>=25?'high':'low';
      const bVi = sc>=45?'Cơn bão giáp (≥45)':sc>=25?'Dọa bão giáp (25–44)':'Ít khả năng (<25)';
      return { val:sc, unit:'điểm', lv, bVi, vi:(sc>=45?'Rất gợi ý cơn bão giáp — đây là cấp cứu nội tiết, xử trí theo phác đồ cơ sở và hội chẩn ngay.':sc>=25?'Vùng dọa bão giáp: nhiễm khuẩn hay bệnh nặng khác cũng chấm được tới đây, nên bệnh cảnh và chức năng giáp mới quyết định.':'Ít khả năng hơn, nhưng chẹn beta và hạ sốt có thể làm điểm thấp giả.')+' Bảng nhiệt độ là của Burch-Wartofsky gốc; ETA 2026 có biến thể khác và app không trộn hai bảng.', en:`BWPS = ${sc} pts.`, emr:`Burch-Wartofsky: ${sc} điểm (${bVi}).` };
    }
  },
  {
    id: 'findrisc', spec: 'endo', short: 'FINDRISC (Sàng lọc ĐTĐ)',
    vi: 'FINDRISC sửa đổi châu Á — Sàng lọc Đái tháo đường típ 2',
    en: 'Finnish Diabetes Risk Score',
    sub: 'Ngưỡng BMI và vòng eo châu Á (ModAsian) làm mặc định cho Việt Nam. App không in phần trăm Phần Lan.',
    guide: 'ModAsian FINDRISC',
    kw: 'findrisc sang loc dai thao duong tip 2 t2dm',
    inputs: [
      { k:'age', t:'select', vi:'Tuổi', en:'Age', opts:[{v:'0',l:'< 45 tuổi (0đ)'},{v:'2',l:'45–54 (+2đ)'},{v:'3',l:'55–64 (+3đ)'},{v:'4',l:'> 64 (+4đ)'}] },
      { k:'bmi', t:'select', vi:'BMI', en:'BMI', opts:[{v:'0',l:'< 23 (0đ)'},{v:'1',l:'23 – <25 (+1đ)'},{v:'3',l:'≥ 25 (+3đ)'}] },
      { k:'wst', t:'select', vi:'Vòng eo (Nam / Nữ)', en:'Waist', opts:[{v:'0',l:'Nam <82 | Nữ <72 cm (0đ)'},{v:'3',l:'Nam 82–90 | Nữ 72–80 cm (+3đ)'},{v:'4',l:'Nam >90 | Nữ >80 cm (+4đ)'}] },
      { k:'act', t:'radio', row2:true, vi:'Vận động ≥ 30 phút/ngày', en:'Daily activity ≥30m', opts:[{v:'0',l:'Có (0đ)'},{v:'2',l:'Không (+2đ)'}] },
      { k:'veg', t:'radio', row2:true, vi:'Ăn rau/trái cây hàng ngày', en:'Daily vegetables', opts:[{v:'0',l:'Có (0đ)'},{v:'1',l:'Không (+1đ)'}] },
      { k:'htn', t:'chk', pts:'+2', vi:'Đã từng dùng thuốc điều trị tăng huyết áp', en:'History of HTN meds' },
      { k:'glu', t:'chk', pts:'+5', vi:'Đã từng phát hiện đường huyết cao', en:'History of high glucose' },
      { k:'fam', t:'select', vi:'Tiền sử gia đình mắc ĐTĐ', en:'Family history', opts:[{v:'0',l:'Không (0đ)'},{v:'3',l:'Họ hàng bậc 2 (+3đ)'},{v:'5',l:'Họ hàng bậc 1: Cha mẹ, anh chị em, con (+5đ)'}] }
    ],
    calc: (s) => {
      const sc = (+s.age)+(+s.bmi)+(+s.wst)+(+s.act)+(+s.veg)+(s.htn?2:0)+(s.glu?5:0)+(+s.fam);
      const lv = sc<12?'low':sc<=14?'moderate':sc<=20?'high':'very-high';
      const bVi = sc<7?'Dải điểm thấp (<7)':sc<=11?'Hơi tăng (7–11)':sc<=14?'Trung bình (12–14)':sc<=20?'Cao (15–20)':'Rất cao (>20)';
      const bmiRisk = s.bmi !== '0';
      return { val:sc, unit:'/ 26 điểm', lv, bVi,
        vi:(sc>=15?'Dải điểm cao: xét nghiệm glucose đói, HbA1c hoặc OGTT là bước tiếp hợp lý.':bmiRisk?'BMI từ 23 kèm yếu tố nguy cơ đã đủ lý do xét nghiệm theo ADA — không cần chờ tới 15 điểm mới xét nghiệm người này.':'Điểm sàng lọc thấp hơn không loại trừ đái tháo đường, nhất là khi có triệu chứng hay tiền sử thai kỳ đáng chú ý.')
          +' App bỏ phần trăm mười năm của quần thể Phần Lan: ngưỡng đã đổi sang châu Á thì phần trăm cũ không còn thuộc về thang này nữa.',
        en:`ModAsian FINDRISC = ${sc}/26.`, emr:`FINDRISC (ModAsian): ${sc}/26 điểm (${bVi}).` };
    }
  },
  {
    id: 'lt4', spec: 'endo', short: 'Liều Levothyroxine (Suy giáp)',
    vi: 'Levothyroxine (LT4) theo tình huống',
    en: 'Levothyroxine Dosing by Situation',
    sub: 'Cân nặng chỉ quyết định liều ở một nhánh. Thai kỳ là ba tình huống khác nhau, không phải một hệ số nhân.',
    guide: 'ATA 2014 · ETA 2025 · ATA thai kỳ 2026',
    kw: 'levothyroxine lt4 suy giap hypothyroidism lieu thuoc thai ky mang thai tsh',
    inputs: [
      { k:'rk', t:'radio', vi:'Tình huống', en:'Situation', opts:[
        {v:'std',l:'Người lớn < 65 tuổi, không bệnh mạch vành'},
        {v:'eld',l:'Tuổi ≥ 65, không bệnh mạch vành rõ'},
        {v:'cad',l:'Có bệnh mạch vành / nguy cơ tim mạch đáng kể'},
        {v:'prg',l:'Thai kỳ (app chỉ hướng dẫn, không tự tính liều)'}
      ]},
      { k:'prg', t:'radio', show:s=>s.rk==='prg', vi:'Tình huống thai kỳ', en:'Pregnancy situation', opts:[
        {v:'on',l:'Đã dùng levothyroxine từ trước khi có thai'},
        {v:'new',l:'Mới chẩn đoán suy giáp rõ trong thai kỳ'},
        {v:'sub',l:'Suy giáp dưới lâm sàng trong thai kỳ'}
      ]},
      { k:'wt', t:'num', show:s=>!!s.rk && s.rk!=='prg', vi:'Cân nặng (hoặc cân nặng lý tưởng nếu béo phì)', en:'Weight', u:'kg' }
    ],
    calc: (s) => {
      if (s.rk === 'prg') {
        /* Nhánh thai cố ý không có con số: ba tình huống cần ba cách xử trí
           và TSH theo tam cá nguyệt, một công thức cân nặng sẽ giả vờ
           chính xác ở đúng chỗ nguy hiểm nhất. */
        const m = {
          on:'Người đã dùng levothyroxine thường cần tăng liều khoảng 20–30% ngay khi thử thai dương tính (ATA thai kỳ 2026), tính từ liều trước thai chứ không từ cân nặng hiện tại, rồi kiểm tra TSH sớm và đều trong thai kỳ. Đừng chờ tới lịch khám thường quy mới tăng.',
          new:'Suy giáp rõ mới chẩn đoán trong thai kỳ cần điều trị đầy đủ và nhanh, với liều theo cân nặng cùng TSH đích theo tam cá nguyệt và theo dõi sát. Đây là quyết định của bác sĩ nội tiết/sản khoa, app không tự ra liều khởi đầu.',
          sub:'Suy giáp dưới lâm sàng trong thai kỳ: quyết định điều trị phụ thuộc TSH, kháng thể TPO và tiền sử sản khoa, và các hội vẫn không hoàn toàn thống nhất. App không suy liều từ cân nặng cho tình huống này.'
        }[s.prg];
        return { val:'Không tự tính liều', unit:'thai kỳ', lv:'info', bVi:'Hướng dẫn theo tình huống',
          vi:m+' Bản trước nhân 1,25 cho mọi thai kỳ; hệ số đó đã bị bỏ vì nó sai ở cả ba nhánh theo ba cách khác nhau.',
          en:'Pregnancy: situation-specific guidance, no automatic dose.', emr:'Levothyroxine trong thai kỳ: xử trí theo tình huống, app không tự tính liều.' };
      }
      const full = Math.round(((+s.wt)*1.6)/12.5)*12.5;
      if (s.rk === 'cad') return { val:'12.5–25', unit:'mcg/ngày khởi đầu', lv:'moderate', bVi:'Bệnh mạch vành — khởi thấp',
        vi:`Khởi 12,5–25 mcg/ngày rồi tăng chậm theo TSH và triệu chứng tim mạch, để tránh đau thắt ngực hay loạn nhịp. Liều đầy đủ theo cân nặng ước tính ~${full} mcg/ngày, nhưng nhiều người không cần tới đó. TSH kiểm tra lại sau 6 tuần mỗi lần đổi liều (ETA 2025).`,
        en:`Start 12.5-25 mcg/day; weight-based full dose ~${full} mcg/day.`, emr:`Levothyroxine: khởi 12,5–25 mcg/ngày (bệnh mạch vành), TSH sau 6 tuần.` };
      if (s.rk === 'eld') return { val:'~'+full, unit:'mcg/ngày (liều đầy đủ ước tính)', lv:'moderate', bVi:'Tuổi ≥65 — khởi thấp hơn liều đầy đủ',
        vi:`Tuổi ≥65 không tự động cùng liều khởi đầu với bệnh mạch vành: thường khởi thấp hơn liều đầy đủ ước tính (~${full} mcg/ngày) rồi tăng theo TSH, cân nhắc suy yếu, cân nặng thật và bệnh đồng mắc. Nhu cầu theo kg giảm theo tuổi, nên liều đầy đủ theo cân nặng hay là trần hơn là đích. TSH sau 6 tuần (ETA 2025).`,
        en:`Estimated full dose ~${full} mcg/day; start lower.`, emr:`Levothyroxine: liều đầy đủ ước tính ~${full} mcg/ngày, khởi thấp hơn (tuổi ≥65), TSH sau 6 tuần.` };
      return { val:full, unit:'mcg/ngày', lv:'low', bVi:'Liều đầy đủ ~1,6 mcg/kg',
        vi:'Uống một lần lúc đói, tách khỏi sắt, canxi và cà phê. Kiểm tra lại TSH sau 6 tuần (ETA 2025) — sớm hơn thì TSH chưa ổn định và dễ chỉnh quá tay.',
        en:`Estimated LT4 dose: ${full} mcg/day.`, emr:`Levothyroxine ước tính: ${full} mcg/ngày, TSH sau 6 tuần.` };
    }
  },

  // ==================== IV. THẬN (7) ====================
  {
    id: 'egfr', spec: 'nephro', short: 'eGFR (CKD-EPI 2021)',
    vi: 'eGFR — Mức lọc cầu thận (CKD-EPI 2021, có cystatin C)',
    en: 'CKD-EPI Creatinine Equation (2021 Race-Free)',
    sub: 'CKD-EPI 2021 không chủng tộc; nhập thêm cystatin C thì số chính là bản creatinine–cystatin.',
    guide: 'KDIGO 2024',
    kw: 'egfr cystatin ckd-epi muc loc cau than creatinine than',
    inputs: [
      { k:'cr', t:'num', vi:'Creatinine huyết thanh', en:'Serum Creatinine', ut:{si:'µmol/L',cv:'mg/dL',f:1/88.4} },
      { k:'age', t:'num', vi:'Tuổi', en:'Age', u:'tuổi' },
      { k:'sex', t:'radio', row2:true, vi:'Giới tính', en:'Sex', opts:[{v:'male',l:'Nam'},{v:'female',l:'Nữ'}] },
      { k:'cys', t:'num', opt:true, vi:'Cystatin C (tùy chọn)', en:'Cystatin C', u:'mg/L', r:{phys:[0.2,10]},
        hint: 'Có cystatin C thì app lấy CKD-EPI 2021 creatinine–cystatin làm số chính, hữu ích khi khối cơ bất thường hoặc quyết định nằm sát một mốc.' }
    ],
    calc: (s) => {
      const scr = (+s.cr)/88.4, age = +s.age, fem = s.sex==='female';
      const k = fem?0.7:0.9;
      const e21 = Math.round(142 * Math.pow(Math.min(scr/k,1), fem?-0.241:-0.302) * Math.pow(Math.max(scr/k,1), -1.200) * Math.pow(0.9938, age) * (fem?1.012:1));
      const e09 = Math.round(141 * Math.pow(Math.min(scr/k,1), fem?-0.329:-0.411) * Math.pow(Math.max(scr/k,1), -1.209) * Math.pow(0.993, age) * (fem?1.018:1));
      /* CKD-EPI 2021 creatinine-cystatin (Inker 2021), SCr mg/dL, SCys mg/L */
      let ecc = null;
      if (s.cys != null) {
        const scys = +s.cys, alpha = fem ? -0.219 : -0.144;
        ecc = Math.round(135 * Math.pow(Math.min(scr/k,1), alpha) * Math.pow(Math.max(scr/k,1), -0.544)
          * Math.pow(Math.min(scys/0.8,1), -0.323) * Math.pow(Math.max(scys/0.8,1), -0.778)
          * Math.pow(0.9961, age) * (fem ? 0.963 : 1));
      }
      const main = ecc !== null ? ecc : e21;
      let g='G1 (≥90)', lv='low';
      if (main<15){g='G5 (<15)';lv='very-high';}
      else if (main<30){g='G4 (15–29)';lv='very-high';}
      else if (main<45){g='G3b (30–44)';lv='high';}
      else if (main<60){g='G3a (45–59)';lv='moderate';}
      else if (main<90){g='G2 (60–89)';lv='low';}
      return { val:main, unit:'mL/min/1.73m²', lv, bVi:`Hạng GFR lần đo này: ${g}`,
        vi:`${g} là hạng GFR của lần đo này, không phải chẩn đoán bệnh thận mạn: CKD cần bất thường kéo dài ít nhất ba tháng, và một eGFR trong bệnh cấp chủ yếu nói về hôm nay. ${ecc!==null?`Số chính là bản creatinine–cystatin (${ecc}), vì KDIGO 2024 ưu tiên nó khi độ chính xác đổi được quyết định; bản chỉ creatinine cho ${e21}.`:'Nhập cystatin C nếu khối cơ bất thường hoặc kết quả nằm sát một mốc quyết định.'} Kết hợp uACR mới phân tầng được nguy cơ.`,
        en:`CKD-EPI 2021: ${e21}${ecc!==null?` | creatinine-cystatin: ${ecc}`:''} | CKD-EPI 2009: ${e09} mL/min/1.73m2.`,
        extra:`<strong>CKD-EPI 2021 creatinine:</strong> ${e21} mL/min/1.73m²${ecc!==null?`<br><strong>CKD-EPI 2021 creatinine–cystatin (số chính):</strong> ${ecc} mL/min/1.73m²`:''}<br><strong>CKD-EPI 2009 (đối chiếu cũ):</strong> ${e09} mL/min/1.73m²`,
        emr:`eGFR (CKD-EPI 2021${ecc!==null?' creatinine-cystatin':''}): ${main} mL/min/1.73m2 (hạng ${g} lần đo này).` };
    }
  },
  {
    id: 'crcl', spec: 'nephro', short: 'CrCl (Cockcroft-Gault)',
    vi: 'Độ thanh thải Creatinine — Cockcroft-Gault',
    en: 'Creatinine Clearance (Drug Dosing)',
    sub: 'Khi nhãn thuốc hoặc nghiên cứu gốc dùng Cockcroft–Gault. Không có luật chống đông chung suy từ con số này.',
    guide: 'Cockcroft-Gault 1976 · FDA 2024',
    kw: 'crcl cockcroft gault chinh lieu thuoc noac khang sinh thanh thai',
    inputs: [
      { k:'age', t:'num', vi:'Tuổi', en:'Age', u:'tuổi' },
      { k:'wt', t:'num', vi:'Cân nặng thực tế', en:'Actual Weight', u:'kg' },
      { k:'sex', t:'radio', row2:true, vi:'Giới tính', en:'Sex', opts:[{v:'male',l:'Nam'},{v:'female',l:'Nữ (× 0.85)'}] },
      { k:'cr', t:'num', vi:'Creatinine huyết thanh', en:'Serum Creatinine', ut:{si:'µmol/L',cv:'mg/dL',f:1/88.4} }
    ],
    calc: (s) => {
      let c = ((140-(+s.age))*(+s.wt))/(72*((+s.cr)/88.4));
      if (s.sex==='female') c *= 0.85;
      const v = Math.round(c);
      const lv = v<30?'very-high':v<50?'high':v<60?'moderate':'low';
      const note = 'Nhãn từng thuốc quyết định công thức và ngưỡng: có thuốc dùng CrCl Cockcroft–Gault, có thuốc dùng eGFR, và apixaban chẳng hạn giảm liều theo hai trong ba tiêu chí tuổi, cân nặng và creatinine chứ không theo CrCl đơn độc. FDA 2024 chấp nhận eGFR tuyệt đối (không chuẩn hóa 1,73 m²) trong nhiều bối cảnh chỉnh liều, nên đừng ép mọi thuốc qua con số này. Cân nặng thực ở béo phì hay phù làm CrCl lệch, và công thức hỏng khi creatinine chưa ổn định.';
      return { val:v, unit:'mL/phút', lv, bVi:'Tra liều theo nhãn từng thuốc', vi:note, en:`CrCl (Cockcroft-Gault) = ${v} mL/min.`, emr:`CrCl (Cockcroft-Gault): ${v} mL/phút.` };
    }
  },
  {
    id: 'kdigo_ckd', spec: 'nephro', short: 'KDIGO Bệnh thận mạn (G–A)',
    vi: 'Phân giai đoạn & Ma trận Nguy cơ Bệnh thận mạn',
    en: 'KDIGO CKD Staging & Risk Matrix (2024)',
    sub: 'Kết hợp eGFR và uACR (mg/mmol hoặc mg/g) để xác định mức nguy cơ trên ma trận màu KDIGO.',
    guide: 'KDIGO 2024 · 2388/QĐ-BYT 2024',
    kw: 'kdigo ckd benh than man uacr albumin nieu ma tran',
    inputs: [
      { k:'egfr', t:'num', vi:'eGFR (CKD-EPI)', en:'eGFR', u:'mL/min' },
      { k:'uacr', t:'num', vi:'uACR (Albumin/Creatinine niệu)', en:'Urine ACR', ut:{si:'mg/mmol',cv:'mg/g',f:8.84} }
    ],
    calc: (s) => {
      const e = +s.egfr, a = +s.uacr;
      const gi = e>=90?0:e>=60?1:e>=45?2:e>=30?3:e>=15?4:5;
      const gl = ['G1','G2','G3a','G3b','G4','G5'][gi];
      const ai = a<3?0:a<=30?1:2;
      const mat = [[0,1,2],[0,1,2],[1,2,3],[2,3,3],[3,3,3],[3,3,3]];
      const r = mat[gi][ai];
      const lv = ['low','moderate','high','very-high'][r];
      const bVi = ['Nguy cơ thấp','Trung bình','Nguy cơ cao','Nguy cơ rất cao'][r];
      /* Tần suất theo dõi tối thiểu mỗi năm của TỪNG Ô (KDIGO 2024), không
         phải theo màu: cùng màu đỏ mà G3b-A3 và G5-A1 khác nhau. */
      const freq = [['1','1','3'],['1','1','3'],['1','2','3'],['2','3','3'],['3','3','4+'],['4+','4+','4+']][gi][ai];
      const mon = `Tần suất theo dõi tối thiểu của ô ${gl}A${ai+1} là ${freq} lần/năm (eGFR và uACR), tăng thêm khi đang đổi thuốc hay bệnh cấp. Thuốc ức chế hệ renin-angiotensin và SGLT2i được đánh giá theo điều kiện của từng người — huyết áp, kali, eGFR, albumin niệu, đái tháo đường, suy tim và chống chỉ định — chứ ô màu không tự chỉ định chúng.`;
      const gNames = ['G1 (≥90)','G2 (60–89)','G3a (45–59)','G3b (30–44)','G4 (15–29)','G5 (<15)'];
      const tbl = `<table class="kdigo-tbl"><tr><th>eGFR \\ uACR</th><th>A1 (&lt;3)</th><th>A2 (3–30)</th><th>A3 (&gt;30)</th></tr>` +
        mat.map((row,i)=>`<tr><th>${gNames[i]}</th>${row.map((c,j)=>`<td class="km-${c} ${i===gi&&j===ai?'km-active':''}">${i===gi&&j===ai?'●':''}</td>`).join('')}</tr>`).join('') + `</table>`;
      return { val:`${gl}–A${ai+1}`, unit:'', lv, bVi, vi:`Giai đoạn ${gl}A${ai+1}. ${mon}`, en:`KDIGO CKD Stage ${gl}A${ai+1}.`, extra:`<strong>Ma trận nguy cơ KDIGO (uACR mg/mmol):</strong>${tbl}`, emr:`KDIGO CKD: Giai đoạn ${gl}A${ai+1} (${bVi}).` };
    }
  },
  {
    id: 'kdigo_aki', spec: 'nephro', short: 'KDIGO Tổn thương thận cấp (AKI)',
    vi: 'Phân giai đoạn Tổn thương thận cấp (KDIGO AKI)',
    en: 'KDIGO Acute Kidney Injury Staging',
    sub: 'Chẩn đoán và phân độ AKI (Độ 1, 2, 3) theo Creatinine và lưu lượng nước tiểu.',
    guide: 'KDIGO AKI 2012 (2026 còn dự thảo)',
    kw: 'kdigo aki ton thuong than cap suy than cap creatinine nuoc tieu',
    inputs: [
      { k:'base', t:'num', vi:'Creatinine nền dùng để so sánh', en:'Baseline Cr', ut:{si:'µmol/L',cv:'mg/dL',f:1/88.4} },
      { k:'curr', t:'num', vi:'Creatinine hiện tại', en:'Current Cr', ut:{si:'µmol/L',cv:'mg/dL',f:1/88.4} },
      { k:'when', t:'radio', vi:'Mức tăng này xảy ra trong bao lâu?', en:'Timing of the rise', opts:[
        {v:'48h',l:'Trong 48 giờ (tiêu chí +26,5 µmol/L áp dụng được)'},
        {v:'7d',l:'Đã biết hoặc giả định trong 7 ngày qua (chỉ tiêu chí gấp lần)'},
        {v:'unknown',l:'Không rõ thời gian / nền không chắc'}] },
      { k:'uo', t:'select', vi:'Lưu lượng nước tiểu', en:'Urine Output', opts:[
        {v:'0',l:'Bình thường (≥ 0.5 mL/kg/giờ)'},
        {v:'1',l:'< 0.5 mL/kg/giờ trong 6–12 giờ (Độ 1)'},
        {v:'2',l:'< 0.5 mL/kg/giờ trong ≥ 12 giờ (Độ 2)'},
        {v:'3',l:'< 0.3 mL/kg/giờ ≥ 24h HOẶC vô niệu ≥ 12h (Độ 3)'}
      ]},
      { k:'rrt', t:'chk', pts:'Độ 3', vi:'Đã khởi trị thay thế thận (Lọc máu / RRT)', en:'Renal Replacement Therapy' }
    ],
    calc: (s) => {
      const b = +s.base, c = +s.curr, rt = c/b;
      const timed = s.when !== 'unknown';
      /* Chẩn đoán trước, phân độ sau. Mốc 353,6 của KDIGO là "tăng tới" mức
         đó, nên nó chỉ cho độ 3 khi mức tăng đã đạt tiêu chí AKI theo
         creatinine (từ 1,5 lần trong 7 ngày, hoặc +26,5 µmol/L trong 48 giờ).
         Nền 300 lên 360 trong 7 ngày từng ra độ 3 dù chưa phải AKI; ngược
         lại, cùng hai số đó trong 48 giờ là tăng cấp thật và độ 3 là đúng
         theo văn bản, kể cả khi chưa tới 1,5 lần. */
      const acuteCr = timed && (rt>=1.5 || (s.when==='48h' && (c-b)>=26.5));
      let sc = 0;
      if (acuteCr) sc = (rt>=3 || c>=353.6) ? 3 : rt>=2 ? 2 : 1;
      if (s.rrt) sc = 3;
      const st = Math.max(sc, +s.uo);
      const warnings = [];
      if (!timed) warnings.push('Chưa rõ thời gian tăng nên app không phân độ theo creatinine: +26,5 µmol/L chỉ là tiêu chí trong 48 giờ, còn tăng 1,5 lần phải đã biết hoặc giả định trong 7 ngày. Creatinine cao mạn tính không tự thành AKI độ 3.');
      if (timed && c>=353.6 && !acuteCr) warnings.push('Creatinine đã từ 353,6 µmol/L (4,0 mg/dL), nhưng mức tăng so với nền chưa đạt tiêu chí AKI theo creatinine (từ 1,5 lần trong 7 ngày, hoặc +26,5 µmol/L trong 48 giờ), nên app không xếp độ 3 từ con số tuyệt đối này. Mốc 353,6 của KDIGO là tăng cấp tới mức đó; độ hiện tại, nếu có, đến từ nước tiểu hoặc thay thế thận. Con số này vẫn cần đối chiếu diễn biến và điện giải, vì nền cao sẵn không làm nó vô hại.');
      if (acuteCr && c>=353.6 && rt<1.5) warnings.push('Độ 3 ở đây đến từ mốc tuyệt đối 353,6 µmol/L (4,0 mg/dL) chứ không từ số lần tăng, vì nền vốn đã cao: KDIGO xếp tăng cấp tới mức đó là độ 3, và ca này đã đạt tiêu chí tăng cấp +26,5 µmol/L trong 48 giờ. Đối chiếu creatinine cũ hơn nữa để biết phần mạn nằm ở đâu.');
      if (!timed && st===0) return { val:'Chưa phân độ được', unit:`Cr ×${rt.toFixed(2)}`, lv:'info', bVi:'Thiếu thông tin thời gian',
        vi:'Nước tiểu và thay thế thận chưa cho độ nào, còn creatinine cần mốc thời gian. Tìm creatinine cũ trong 48 giờ và trong 7 ngày — hai nền đó có thể khác nhau.',
        warnings, en:'AKI cannot be staged without timing.', emr:`KDIGO AKI: chưa phân độ được (Cr ${b} -> ${c} µmol/L, không rõ thời gian).` };
      return { val:st===0?'Không AKI':`AKI Độ ${st}`, unit:`Cr ×${rt.toFixed(2)}`, lv:['low','moderate','high','very-high'][st],
        bVi:st===0?'Chưa đạt tiêu chuẩn KDIGO':`AKI giai đoạn ${st}`,
        vi:st===0?'Chưa đạt tiêu chuẩn KDIGO theo creatinine đã có mốc thời gian và nước tiểu. Vẫn theo dõi nếu lâm sàng nghi ngờ, vì creatinine tăng muộn hơn tổn thương.':'Rà soát thuốc độc thận, tối ưu huyết động và thể tích, theo dõi điện giải, toan kiềm và nước tiểu; chỉ định thay thế thận dựa trên biến chứng chứ không chỉ dựa trên độ.',
        warnings, en:`KDIGO AKI: ${st===0?'no AKI':'stage '+st}.`,
        emr:`KDIGO AKI: ${st===0?'không AKI':'độ '+st} (Cr ${b} -> ${c} µmol/L, ${s.when}).` };
    }
  },
  {
    id: 'fena', spec: 'nephro', short: 'FENa (Phân suất thải Natri)',
    vi: 'Phân suất thải Natri (FENa)',
    en: 'Fractional Excretion of Sodium',
    sub: 'Thận đang giữ natri mạnh, trung gian hay không giữ được. Mô tả sinh lý, không chẩn đoán hoại tử ống thận.',
    guide: 'Nephrology',
    kw: 'fena phan suat thai natri aki truoc than tai than',
    inputs: [
      { k:'una', t:'num', vi:'Natri niệu (Urine Na⁺)', en:'Urine Na', u:'mmol/L' },
      { k:'sna', t:'num', vi:'Natri máu (Serum Na⁺)', en:'Serum Na', u:'mmol/L' },
      { k:'ucr', t:'num', vi:'Creatinine niệu (Urine Cr)', en:'Urine Cr', ut:{si:'µmol/L',cv:'mg/dL',f:1/88.4} },
      { k:'scr', t:'num', vi:'Creatinine máu (Serum Cr)', en:'Serum Cr', ut:{si:'µmol/L',cv:'mg/dL',f:1/88.4} }
    ],
    calc: (s) => {
      const f = (((+s.una)*(+s.scr))/((+s.sna)*(+s.ucr)))*100;
      const lv = f<1?'moderate':f<=2?'info':'high';
      const bVi = f<1?'<1%: giữ natri mạnh':f<=2?'1–2%: trung gian':'>2%: không giữ được natri';
      return { val:f.toFixed(2)+'%', unit:'FENa', lv, bVi, vi:`${bVi}. Giữ natri mạnh hợp với thiếu tưới máu nhưng cũng gặp ở suy tim mất bù thừa dịch, viêm cầu thận và tắc nghẽn sớm; không giữ được natri hợp với tổn thương ống nhưng lợi tiểu, bệnh thận mạn và nhiễm khuẩn huyết đều đẩy FENa lên. App không chẩn đoán hoại tử ống thận từ phần trăm này.`, en:`FENa = ${f.toFixed(2)}%.`, emr:`FENa: ${f.toFixed(2)}% (${bVi}).` };
    }
  },
  {
    id: 'fwd', spec: 'nephro', short: 'Thiếu hụt nước tự do (Tăng Na⁺)',
    vi: 'Lượng nước tự do thiếu hụt (Tăng Natri máu)',
    en: 'Free Water Deficit in Hypernatremia',
    sub: 'Ước tính nước tự do thiếu hụt. Tốc độ hạ an toàn phụ thuộc cấp hay mạn, nên app hỏi trước.',
    guide: 'Fluid & Electrolyte',
    kw: 'free water deficit thieu hut nuoc tu do tang natri mau hypernatremia',
    inputs: [
      { k:'na', t:'num', vi:'Natri máu hiện tại', en:'Current Na⁺', u:'mmol/L' },
      { k:'tg', t:'num', vi:'Natri máu mục tiêu', en:'Target Na⁺', u:'mmol/L' },
      { k:'wt', t:'num', vi:'Cân nặng', en:'Weight', u:'kg' },
      { k:'g', t:'select', vi:'Hệ số nước toàn phần (TBW)', en:'TBW Factor', opts:[{v:'0.6',l:'Nam trưởng thành (0.6)'},{v:'0.5',l:'Nữ trưởng thành / Nam cao tuổi (0.5)'},{v:'0.45',l:'Nữ cao tuổi (0.45)'}] },
      { k:'when', t:'radio', vi:'Tăng natri xảy ra trong bao lâu?', en:'Timing', opts:[
        {v:'chronic',l:'Mạn, hoặc không rõ thời gian'},
        {v:'acute',l:'Cấp, chắc chắn trong 24–48 giờ'}] }
    ],
    calc: (s) => {
      /* Kiểm tra chéo đã chặn natri không cao hơn mục tiêu ở cửa nhập, nhưng
         hàm tính tự giữ hàng rào của mình: không đường nào được in ra
         "thiếu ~-2,6 L", vì một số âm ở huy hiệu trông như y lệnh hạn chế nước. */
      if (+s.na <= +s.tg) return { val:'Không thiếu', unit:'nước tự do theo công thức này', lv:'info',
        bVi:'Natri không cao hơn mục tiêu',
        vi:'Natri hiện tại không cao hơn mục tiêu, nên không có thiếu hụt nước tự do nào để bù theo công thức này. App không in con số âm của phép tính, vì nó không phải lượng nước cần hạn chế. Kiểm tra lại mục tiêu đã nhập, glucose đi kèm (tăng đường huyết làm natri đo được thấp giả) và thể tích thật; nghi rối loạn natri thì đi theo thẩm thấu máu/niệu và natri niệu thay vì trang này.',
        en:'Current sodium is not above target: no free water deficit by this formula.',
        emr:`Thiếu hụt nước tự do: không áp dụng (Na+ ${s.na} không cao hơn mục tiêu ${s.tg} mmol/L).` };
      const def = (+s.wt)*(+s.g)*(((+s.na)/(+s.tg))-1);
      return { val:def.toFixed(2), unit:'Lít nước tự do', lv:'info', bVi:`Thiếu ~${def.toFixed(1)} L (chưa gồm mất đang tiếp diễn)`,
        vi: s.when==='acute'
          ? 'Tăng natri cấp chắc chắn trong 24–48 giờ là tình huống khác: não chưa kịp thích nghi, nên trần hạ chậm của thể mạn không tự động áp dụng, và app không tự đưa một tốc độ duy nhất. Việc này cần giám sát chuyên khoa, đo natri lặp lại vài giờ một lần và xử trí nguyên nhân (đái tháo đường nhạt, mất nước, nạp natri).'
          : 'Mạn hoặc không rõ thời gian thì giữ trần thận trọng: hạ không quá khoảng 8–10 mmol/L trong 24 giờ, bù trải nhiều ngày và đo natri lặp lại để chỉnh, vì phù não do hạ nhanh là nguy cơ chính. Con số trên không gồm mất nước đang tiếp diễn, natri trong dịch đang truyền hay thay đổi glucose.',
        en:`Free Water Deficit = ${def.toFixed(2)} L.`, emr:`Thiếu hụt nước tự do: ${def.toFixed(2)} L (Na+ ${s.na} -> ${s.tg} mmol/L, ${s.when==='acute'?'cấp':'mạn/không rõ'}).` };
    }
  },
];
/* ============================================================================
   CẤP CỨU: NEWS2, qSOFA, GCS, ABCD²
   Bảng điểm và ngưỡng theo tài liệu gốc ghi ở từng thang; các chỗ bảng gốc có
   khoảng hở do làm tròn được đóng liên tục và ghi rõ trong phần cách tính.
   ============================================================================ */

function news2Points(s) {
  const rr = +s.rr, spo2 = +s.spo2, sbp = +s.sbp, hr = +s.hr;
  /* RCP chấm nhiệt độ ở một chữ số thập phân: làm tròn trước khi chấm,
     để 38,04 không nhảy điểm so với máy đo hiển thị 38,0. */
  const temp = Math.round((+s.temp) * 10) / 10;
  const onO2 = s.o2 === '1';
  const p = {};
  p.rr = rr <= 8 ? 3 : rr <= 11 ? 1 : rr <= 20 ? 0 : rr <= 24 ? 2 : 3;
  if (s.scale === '2') {
    p.spo2 = spo2 <= 83 ? 3 : spo2 <= 85 ? 2 : spo2 <= 87 ? 1 : spo2 <= 92 ? 0
      : !onO2 ? 0 : spo2 <= 94 ? 1 : spo2 <= 96 ? 2 : 3;
  } else {
    p.spo2 = spo2 <= 91 ? 3 : spo2 <= 93 ? 2 : spo2 <= 95 ? 1 : 0;
  }
  p.o2 = onO2 ? 2 : 0;
  p.sbp = sbp <= 90 ? 3 : sbp <= 100 ? 2 : sbp <= 110 ? 1 : sbp <= 219 ? 0 : 3;
  p.hr = hr <= 40 ? 3 : hr <= 50 ? 1 : hr <= 90 ? 0 : hr <= 110 ? 1 : hr <= 130 ? 2 : 3;
  p.acvpu = s.acvpu === 'A' ? 0 : 3;
  p.temp = temp <= 35.0 ? 3 : temp <= 36.0 ? 1 : temp <= 38.0 ? 0 : temp <= 39.0 ? 1 : 2;
  return p;
}




const ACUTE_CALCULATORS = [
  {
    id: 'news2', spec: 'acute', short: 'NEWS2 (Cảnh báo sớm)',
    vi: 'NEWS2 — Điểm cảnh báo sớm (RCP 2017)',
    en: 'National Early Warning Score 2',
    sub: 'Bảy thành phần, đủ hai thang SpO₂. Thang 2 chỉ khi bác sĩ đã chỉ định mục tiêu SpO₂ 88–92% vì suy hô hấp tăng CO₂.',
    guide: 'RCP 2017, đáp ứng 2020 · SSC 2026',
    kw: 'news2 canh bao som early warning spo2 nhip tho mach nhiet do cap cuu hoi suc',
    inputs: [
      { k: 'age', t: 'num', vi: 'Tuổi', en: 'Age (NEWS2 chỉ cho ≥ 16 tuổi)', u: 'tuổi', r: { phys: [0, 120], apply: [16, 120], applyNote: 'NEWS2 không dùng cho trẻ dưới 16 tuổi' } },
      { k: 'preg', t: 'radio', row2: true, vi: 'Đang mang thai?', en: 'Pregnant?', opts: [{ v: '0', l: 'Không' }, { v: '1', l: 'Có' }] },
      { k: 'rr', t: 'num', vi: 'Nhịp thở', en: 'Respiratory rate', u: 'lần/phút', r: { phys: [0, 80] } },
      { k: 'scale', t: 'radio', vi: 'Thang SpO₂', en: 'SpO₂ scale', opts: [
        { v: '1', l: 'Thang 1 — mặc định cho hầu hết người bệnh' },
        { v: '2', l: 'Thang 2 — CHỈ khi suy hô hấp tăng CO₂ đã xác nhận và bác sĩ đã chỉ định mục tiêu SpO₂ 88–92%' }] },
      { k: 'spo2', t: 'num', vi: 'SpO₂', en: 'Oxygen saturation', u: '%', r: { phys: [40, 100] } },
      { k: 'o2', t: 'radio', row2: true, vi: 'Khí trời hay oxy bổ sung?', en: 'Air or oxygen?', opts: [{ v: '0', l: 'Khí trời (0đ)' }, { v: '1', l: 'Đang thở oxy (+2đ)' }] },
      { k: 'sbp', t: 'num', vi: 'Huyết áp tâm thu', en: 'Systolic BP', u: 'mmHg', r: { phys: [30, 320] } },
      { k: 'hr', t: 'num', vi: 'Mạch', en: 'Pulse', u: 'lần/phút', r: { phys: [10, 320] } },
      { k: 'acvpu', t: 'radio', vi: 'Ý thức (ACVPU)', en: 'Consciousness', opts: [
        { v: 'A', l: 'A — Tỉnh táo (0đ)' },
        { v: 'C', l: 'C — Lú lẫn MỚI xuất hiện (+3đ)' },
        { v: 'V', l: 'V — Đáp ứng lời nói (+3đ)' },
        { v: 'P', l: 'P — Đáp ứng đau (+3đ)' },
        { v: 'U', l: 'U — Không đáp ứng (+3đ)' }] },
      { k: 'temp', t: 'num', vi: 'Nhiệt độ (một chữ số thập phân)', en: 'Temperature', u: '°C', r: { phys: [28, 45] } }
    ],
    cross: s => s.preg === '1'
      ? [{ k: 'preg', level: 'apply', msg: 'NEWS2 không dùng cho phụ nữ mang thai: đáp ứng sinh lý với bệnh cấp thay đổi ở nhóm này (RCP 2017). Dùng thang cảnh báo sớm sản khoa của cơ sở.' }] : [],
    calc: (s) => {
      const p = news2Points(s);
      const total = p.rr + p.spo2 + p.o2 + p.sbp + p.hr + p.acvpu + p.temp;
      const red = [p.rr, p.spo2, p.sbp, p.hr, p.acvpu, p.temp].some(x => x === 3);
      let lv, bVi, vi;
      if (total >= 7) {
        lv = 'very-high'; bVi = 'Nguy cơ cao (≥ 7)';
        vi = 'Ngưỡng đáp ứng cấp cứu: RCP 2020 yêu cầu đánh giá trong 30 phút, theo dõi liên tục và cân nhắc chăm sóc tích cực, với đội có năng lực hồi sức gồm kỹ năng đường thở nâng cao.';
      } else if (total >= 5) {
        lv = 'high'; bVi = 'Nguy cơ trung bình (5–6)';
        vi = 'Ngưỡng đáp ứng khẩn: điểm 5–6 mới xuất hiện cần đánh giá trong 60 phút theo RCP 2020, theo dõi ít nhất mỗi giờ trong môi trường có phương tiện theo dõi. SSC 2026 dùng NEWS2 thay cho qSOFA đơn độc để sàng lọc nhiễm khuẩn huyết, nhưng từ 5 điểm không phải chẩn đoán nhiễm khuẩn huyết — nó là lý do đi tìm nguồn nhiễm và suy cơ quan.';
      } else if (red) {
        lv = 'moderate'; bVi = 'Thấp–trung bình (điểm đỏ đơn thông số)';
        vi = 'Tổng điểm dưới 5 nhưng một thông số đạt 3 điểm ("điểm đỏ"): theo RCP, bác sĩ tại khoa cần xem khẩn và theo dõi ít nhất mỗi giờ — không xử trí như nhóm thấp thông thường.';
      } else if (total >= 1) {
        lv = 'low'; bVi = 'Nguy cơ thấp (1–4)';
        vi = 'Theo dõi NEWS2 4–6 giờ/lần; điều dưỡng phụ trách đánh giá xem có cần tăng tần suất theo dõi hay nâng mức chăm sóc không.';
      } else {
        lv = 'low'; bVi = 'Nguy cơ thấp (0)';
        vi = 'Tiếp tục theo dõi thường quy, tối thiểu 12 giờ/lần theo RCP.';
      }
      const parts = [['Nhịp thở', p.rr + 'đ'], [`SpO₂ (thang ${s.scale}${s.o2 === '1' ? ', thở oxy' : ', khí trời'})`, p.spo2 + 'đ'],
        ['Oxy bổ sung', p.o2 + 'đ'], ['Huyết áp tâm thu', p.sbp + 'đ'], ['Mạch', p.hr + 'đ'], ['Ý thức ACVPU', p.acvpu + 'đ'], ['Nhiệt độ', p.temp + 'đ']];
      return { val: total, unit: '/ 20 điểm', lv, bVi, parts,
        vi: vi + ' Khung đáp ứng RCP 2017 với thời gian đánh giá của bản 2020; quy trình cơ sở có thể chặt hơn. Lo ngại lâm sàng vẫn phải được xử trí kể cả khi điểm thấp.',
        en: `NEWS2 = ${total} (SpO2 scale ${s.scale}${red ? ', single-parameter red score' : ''}).`,
        emr: `NEWS2: ${total} điểm (${bVi}).` };
    },
    info: {
      use: 'Nhận diện và theo dõi mức độ nặng của bệnh cấp ở người lớn ≥ 16 tuổi, chuẩn hóa ngôn ngữ báo động giữa các tuyến chăm sóc.',
      limits: 'Không dùng cho trẻ dưới 16 tuổi và phụ nữ mang thai. Có thể không tin cậy ở tổn thương tủy sống do rối loạn thần kinh tự chủ. Thang SpO₂ 2 không tự động theo chẩn đoán COPD: chỉ khi suy hô hấp tăng CO₂ đã xác nhận và có chỉ định mục tiêu 88–92%.',
      how: 'Sáu thông số sinh lý (nhịp thở, SpO₂, huyết áp tâm thu, mạch, ý thức ACVPU, nhiệt độ) cộng 2 điểm nếu thở oxy. Thang 2 phạt cả SpO₂ cao khi thở oxy, vì oxy quá mức có thể làm nặng tăng CO₂. Một thông số 3 điểm tự nó nâng mức đáp ứng dù tổng thấp.',
      source: 'Royal College of Physicians. National Early Warning Score (NEWS) 2. London: RCP; 2017, và hướng dẫn đáp ứng 2020 (5–6 mới: 60 phút; ≥7: 30 phút); Surviving Sepsis Campaign 2026', doi: ''
    }
  },
  {
    id: 'qsofa', spec: 'acute', short: 'qSOFA (Nghi nhiễm khuẩn huyết)',
    vi: 'qSOFA — Lời nhắc tiên lượng tại giường',
    en: 'Quick Sequential Organ Failure Assessment',
    sub: 'Ba tiêu chí không cần xét nghiệm ở người nghi nhiễm khuẩn ngoài ICU. qSOFA âm tính không loại trừ nhiễm khuẩn huyết.',
    guide: 'Sepsis-3 (JAMA 2016) / SSC 2026',
    kw: 'qsofa nhiem khuan huyet sepsis sang loc nhip tho huyet ap y thuc',
    inputs: [
      { k: 'rr', t: 'num', vi: 'Nhịp thở', en: 'Respiratory rate (≥ 22 = 1đ)', u: 'lần/phút', r: { phys: [0, 80] } },
      { k: 'gcs', t: 'num', vi: 'GCS (thay đổi ý thức = GCS < 15)', en: 'Glasgow Coma Scale', u: 'điểm', r: { phys: [3, 15] } },
      { k: 'sbp', t: 'num', vi: 'Huyết áp tâm thu', en: 'Systolic BP (≤ 100 = 1đ)', u: 'mmHg', r: { phys: [30, 320] } }
    ],
    calc: (s) => {
      const a = +s.rr >= 22 ? 1 : 0, b = +s.gcs < 15 ? 1 : 0, c = +s.sbp <= 100 ? 1 : 0;
      const total = a + b + c;
      return { val: total, unit: '/ 3 điểm', lv: total >= 2 ? 'very-high' : total === 1 ? 'moderate' : 'info',
        bVi: total >= 2 ? 'qSOFA dương tính (≥ 2)' : 'qSOFA < 2 — không loại trừ',
        parts: [['Nhịp thở ≥ 22/phút', a + 'đ'], ['Thay đổi ý thức (GCS < 15)', b + 'đ'], ['Huyết áp tâm thu ≤ 100 mmHg', c + 'đ']],
        vi: total >= 2
          ? 'Ở người nghi nhiễm khuẩn, qSOFA ≥ 2 xác định nhóm nhiều khả năng có kết cục xấu. Đánh giá suy cơ quan đầy đủ bằng khám và xét nghiệm cơ quan (creatinine, bilirubin, tiểu cầu, đông máu, khí máu khi cần), kèm lactate và đổ đầy mao mạch. App này không có SOFA gốc hay SOFA-2, nên cơ sở nào chấm chúng cho định nghĩa Sepsis-3 hay để mô tả quỹ đạo thì đó là việc ngoài app. Không chờ đủ tiêu chí mới điều trị nếu lâm sàng nghi ngờ; qSOFA không phải định nghĩa nhiễm khuẩn huyết.'
          : 'qSOFA < 2 không loại trừ nhiễm khuẩn huyết. Độ nhạy ngoài ICU chỉ khoảng 51% trong phân tích gộp, và Surviving Sepsis Campaign 2026 dùng NEWS2 thay cho qSOFA đơn độc để sàng lọc. Nếu lâm sàng nghi ngờ, đánh giá đầy đủ bất kể điểm này.',
        en: `qSOFA = ${total}/3.`,
        emr: `qSOFA: ${total}/3 điểm.` };
    },
    info: {
      use: 'Lời nhắc tiên lượng nhanh tại giường ở người lớn nghi nhiễm khuẩn ngoài ICU, khi chưa có xét nghiệm.',
      limits: 'Độ nhạy thấp: bỏ sót khoảng một nửa số người ngoài ICU sau đó tử vong. SSC 2026 không dùng qSOFA đơn độc để sàng lọc nhiễm khuẩn huyết mà ưu tiên NEWS2; qSOFA còn lại là lời nhắc tiên lượng khi chưa có xét nghiệm. Định nghĩa nhiễm khuẩn huyết của Sepsis-3 là tăng SOFA ≥ 2 so với nền ở người nghi hoặc có nhiễm khuẩn — đó là định nghĩa để hiểu, còn app này không có SOFA gốc hay SOFA-2.',
      how: 'Mỗi tiêu chí 1 điểm: nhịp thở ≥ 22/phút, thay đổi ý thức (bất kỳ GCS < 15 — nhóm đồng thuận chủ ý đơn giản hóa từ GCS ≤ 13 của mô hình gốc), huyết áp tâm thu ≤ 100 mmHg.',
      source: 'Singer M và cộng sự. The Third International Consensus Definitions for Sepsis and Septic Shock (Sepsis-3). JAMA. 2016;315(8):801–810; Surviving Sepsis Campaign 2026 (NEWS2 thay qSOFA đơn độc để sàng lọc; không đuổi lactate về bình thường bằng dịch; đổ đầy mao mạch là một dấu hiệu tưới máu tại giường)',
      doi: '10.1001/jama.2016.0287'
    }
  },
  {
    id: 'gcs', spec: 'acute', short: 'GCS (Glasgow)',
    vi: 'Thang hôn mê Glasgow',
    en: 'Glasgow Coma Scale (3–15)',
    sub: 'Mắt, lời nói, vận động. Đặt nội khí quản thì ghi VT và app không bịa tổng.',
    guide: 'Teasdale & Jennett 1974',
    kw: 'gcs glasgow hon me tri giac y thuc noi khi quan duong tho',
    inputs: [
      { k: 'e', t: 'radio', vi: 'Mắt (E)', en: 'Eye', opts: [
        { v: '4', l: '4 — Mở tự nhiên' }, { v: '3', l: '3 — Mở khi nghe tiếng/gọi' },
        { v: '2', l: '2 — Mở khi ấn đau' }, { v: '1', l: '1 — Không mở' },
        { v: 'NT', l: 'NT — Không đánh giá được (sưng nhắm mắt, chấn thương)' }] },
      { k: 'v', t: 'radio', vi: 'Lời nói (V)', en: 'Verbal', opts: [
        { v: '5', l: '5 — Định hướng đúng (tên, nơi, thời gian)' },
        { v: '4', l: '4 — Lú lẫn (thành câu nhưng mất định hướng)' },
        { v: '3', l: '3 — Từ rời hiểu được' }, { v: '2', l: '2 — Âm thanh (rên/gầm)' },
        { v: '1', l: '1 — Không có' },
        { v: 'T', l: 'T — Nội khí quản / mở khí quản, không đánh giá được' }] },
      { k: 'm', t: 'radio', vi: 'Vận động (M, đáp ứng tốt nhất)', en: 'Motor', opts: [
        { v: '6', l: '6 — Tuân lệnh' }, { v: '5', l: '5 — Định vị đau' },
        { v: '4', l: '4 — Gập bình thường / rút lui' },
        { v: '3', l: '3 — Gập bất thường (mất vỏ)' }, { v: '2', l: '2 — Duỗi (mất não)' },
        { v: '1', l: '1 — Không có' },
        { v: 'NT', l: 'NT — Không đánh giá được (giãn cơ, tổn thương tủy)' }] }
    ],
    calc: (s) => {
      const chain = `E${s.e} V${s.v} M${s.m}`;
      const parts = [['Mắt', s.e], ['Lời nói', s.v], ['Vận động', s.m]];
      if ([s.e, s.v, s.m].some(x => x === 'NT' || x === 'T')) {
        return { val: chain, unit: 'không có tổng', lv: 'info', bVi: 'Có thành phần không đánh giá được', parts,
          vi: 'Hướng dẫn chính thức là ghi NT/T kèm lý do và không báo tổng, vì tổng sẽ thấp giả tạo. Khi một thang khác cần tổng GCS, đừng nhập một tổng giả — hãy dùng GCS trước an thần/đặt ống kèm thời điểm, hoặc để trống và ghi rõ.',
          en: `GCS ${chain}; no total because a component is not testable.`,
          emr: `GCS: ${chain} (không có tổng).` };
      }
      const total = +s.e + +s.v + +s.m;
      /* Không mượn nhãn nhẹ/vừa/nặng của chấn thương sọ não cho mọi bệnh cảnh: con số tự nói, còn nguyên nhân mới nói nó nghĩa là gì. */
      const band = total >= 13 ? ['GCS 13–15', 'low'] : total >= 9 ? ['GCS 9–12 — ý thức giảm rõ', 'moderate'] : ['GCS 3–8 — hôn mê', 'very-high'];
      return { val: total, unit: `/ 15 (${chain})`, lv: band[1], bVi: band[0], parts,
        vi: (total <= 8 ? 'GCS ≤ 8 là dấu hiệu cảnh báo đường thở và khả năng bảo vệ đường thở, không phải chỉ định đặt nội khí quản tự động — quyết định dựa trên oxy hóa, thông khí, phản xạ bảo vệ và diễn biến. ' : '')
          + 'Luôn báo cả ba thành phần, không chỉ tổng. An thần, rượu, mất ngôn ngữ, điếc hay sa sút trí tuệ làm tụt điểm lời nói mà ý thức không tụt tương ứng.',
        en: `GCS ${total}/15 (${chain}).`, emr: `GCS: ${total}/15 (${chain}).` };
    },
    info: {
      use: 'Mô tả và theo dõi mức ý thức; trong app nó đứng cạnh qSOFA, và ngoài app là biến đầu vào của nhiều thang thần kinh và hồi sức.',
      limits: 'App không gắn nhãn tổn thương nhẹ, vừa hay nặng, vì các nhãn đó thuộc về chấn thương sọ não và không chuyển sang bệnh não gan, nhiễm khuẩn hay hạ đường huyết được. Không mặc định lời nói = 1 cho người đặt nội khí quản.',
      how: 'Mắt 1–4, lời nói 1–5, vận động 1–6 theo đáp ứng tốt nhất. Thành phần không đánh giá được ghi NT/T và không cộng tổng.',
      source: 'Teasdale G, Jennett B. Assessment of coma and impaired consciousness: a practical scale. Lancet. 1974;2(7872):81–84',
      doi: '10.1016/s0140-6736(74)91639-0'
    }
  },
  {
    id: 'abcd2', spec: 'acute', short: 'ABCD² (Sau TIA)',
    vi: 'ABCD² — Nguy cơ đột quỵ sớm sau cơn thiếu máu thoáng qua',
    en: 'ABCD² Score for Transient Ischaemic Attack',
    sub: 'Nguy cơ 2, 7 và 90 ngày theo Johnston 2007. Điểm thấp không phải lý do cho về: mọi TIA cần đánh giá chuyên khoa khẩn.',
    guide: 'Johnston 2007 · ESO 2021, AHA/ASA 2026',
    kw: 'abcd2 tia con thieu mau thoang qua dapt chong ket tap tieu cau dot quy som',
    inputs: [
      { k: 'age', t: 'num', vi: 'Tuổi (A: ≥ 60 = 1đ)', en: 'Age', u: 'tuổi', r: { phys: [0, 120] } },
      { k: 'sbp', t: 'num', vi: 'Huyết áp tâm thu lúc đánh giá đầu', en: 'Systolic BP', u: 'mmHg', r: { phys: [30, 320] } },
      { k: 'dbp', t: 'num', vi: 'Huyết áp tâm trương (B: ≥140 hoặc ≥90 = 1đ)', en: 'Diastolic BP', u: 'mmHg', r: { phys: [10, 220] } },
      { k: 'clin', t: 'radio', vi: 'Lâm sàng (C)', en: 'Clinical features', opts: [
        { v: '2', l: '2 — Yếu một bên' }, { v: '1', l: '1 — Rối loạn lời nói mà không yếu' },
        { v: '0', l: '0 — Khác' }] },
      { k: 'dur', t: 'num', vi: 'Thời gian triệu chứng (D: ≥60 phút = 2đ, 10–59 = 1đ)', en: 'Duration', u: 'phút', r: { phys: [0, 1440] } },
      { k: 'dm', t: 'radio', row2: true, vi: 'Đái tháo đường (D)', en: 'Diabetes', opts: [{ v: '0', l: 'Không (0đ)' }, { v: '1', l: 'Có (+1đ)' }] }
    ],
    calc: (s) => {
      const a = +s.age >= 60 ? 1 : 0;
      const b = (+s.sbp >= 140 || +s.dbp >= 90) ? 1 : 0;
      const c = +s.clin;
      const d = +s.dur >= 60 ? 2 : +s.dur >= 10 ? 1 : 0;
      const dm = +s.dm;
      const total = a + b + c + d + dm;
      const band = total <= 3 ? ['Thấp (0–3)', 'low', '1,0%', '1,2%', '3,1%']
        : total <= 5 ? ['Vừa (4–5)', 'moderate', '4,1%', '5,9%', '9,8%']
        : ['Cao (6–7)', 'very-high', '8,1%', '11,7%', '17,8%'];
      return { val: total, unit: '/ 7 điểm', lv: band[1], bVi: band[0] + (total >= 4 ? ' · ≥ 4 là ngưỡng thử nghiệm DAPT' : ''),
        parts: [['A — Tuổi ≥ 60', a + 'đ'], ['B — Huyết áp ≥140/90', b + 'đ'], ['C — Lâm sàng', c + 'đ'],
          ['D — Thời gian', d + 'đ'], ['D — Đái tháo đường', dm + 'đ']],
        vi: `Nguy cơ đột quỵ trong quần thể Johnston 2007: ${band[2]} trong 2 ngày, ${band[3]} trong 7 ngày, ${band[4]} trong 90 ngày. Điều trị hiện nay làm nguy cơ tuyệt đối thấp hơn các con số này. `
          + (total >= 4
            ? 'AHA/ASA 2026 khuyến cáo kháng kết tập tiểu cầu kép ngắn hạn (COR 1) khi ABCD² ≥4, bắt đầu trong 24 giờ và người bệnh không tiêu sợi huyết; app cố ý không in liều. Nhưng TIA nguy cơ cao của ESO rộng hơn điểm số này — hẹp động mạch lớn, hình ảnh dương tính, rung nhĩ hay TIA lặp lại đều nâng nguy cơ bất kể ABCD². '
            : 'Điểm ≤3 vẫn gồm người có hẹp cảnh, rung nhĩ hay tổn thương trên MRI; TIA nguy cơ cao của ESO rộng hơn thang này, nên điểm thấp không hạ mức khẩn. ')
          + 'ESO 2021 khuyến cáo khám chuyên khoa trong 24 giờ và khuyến cáo không dùng ABCD² đơn độc để phân loại hay quyết định điều trị, nên app cố ý không hiện luật nhập viện hay cho về.',
        en: `ABCD2 = ${total}/7 (2-day ${band[2]}, 7-day ${band[3]}, 90-day ${band[4]}, Johnston 2007).`,
        emr: `ABCD2: ${total}/7 điểm (${band[0]}; 2 ngày ${band[2]}, 7 ngày ${band[3]}, 90 ngày ${band[4]}).` };
    },
    info: {
      use: 'Ước tính nguy cơ đột quỵ rất sớm sau TIA và nhận diện nhóm nguy cơ cao trong các thử nghiệm kháng kết tập tiểu cầu kép.',
      limits: 'Không chứa hẹp cảnh, rung nhĩ, hình ảnh học, TIA lặp lại hay triệu chứng tuần hoàn sau. Chẩn đoán TIA sai làm điểm vô nghĩa, và thang không áp cho người còn khiếm khuyết — đó là đột quỵ. Không xác minh được ngưỡng nhập viện dựa trên ABCD² trong AHA/ASA 2026 hay ESO 2021.',
      how: 'Tuổi ≥ 60 (1), huyết áp ≥140/90 (1), yếu một bên (2) hoặc rối loạn lời nói không yếu (1), thời gian ≥ 60 phút (2) hoặc 10–59 (1), đái tháo đường (1).',
      source: 'Johnston SC và cộng sự. Validation and refinement of scores to predict very early stroke risk after transient ischaemic attack. Lancet. 2007;369:283–292; Fonseca AC và cộng sự. ESO guideline on TIA. Eur Stroke J. 2021',
      doi: '10.1016/S0140-6736(07)60150-0'
    }
  },
];


/* ============================================================================
   TIÊU HÓA – GAN: Child–Pugh và MELD 3.0
   Hai thang này lấy từ bản 42 thang đang chạy trên mạng, nhưng không giữ
   cách điền sẵn số của bản đó. Chúng đi qua đúng lớp kiểm tra của mọi thang
   còn lại: ô trống là chưa có kết quả, số ngoài khoảng sinh lý bị chặn kèm
   gợi ý nhầm đơn vị, và các giới hạn của chính công thức MELD (sàn 1,0,
   creatinine trần 3,0 mg/dL...) thì hiện ra cho người đọc thấy thay vì âm
   thầm sửa số.
   ============================================================================ */
const GASTRO_CALCULATORS = [
  {
    id: 'childpugh', spec: 'gastro', short: 'Child–Pugh (Xơ gan)',
    vi: 'Child–Pugh — Mức độ nặng bệnh gan mạn/xơ gan',
    en: 'Child–Pugh Score',
    sub: 'Năm yếu tố, mỗi yếu tố 1–3 điểm: bilirubin, albumin, INR, cổ trướng và bệnh não gan.',
    guide: 'Pugh et al. 1973',
    kw: 'child pugh xo gan bilirubin albumin inr co truong benh nao gan mat bu',
    inputs: [
      { k: 'bili', t: 'num', vi: 'Bilirubin toàn phần', en: 'Total bilirubin', ut: { si: 'µmol/L', cv: 'mg/dL', f: 1 / 17.1 }, r: { phys: [1, 1500] } },
      { k: 'alb', t: 'num', vi: 'Albumin máu', en: 'Serum albumin', ut: { si: 'g/L', cv: 'g/dL', f: 0.1 }, r: { phys: [5, 65] },
        hint: 'Albumin vừa truyền sẽ làm điểm đẹp giả; ghi rõ thời điểm lấy mẫu nếu đang truyền albumin.' },
      { k: 'inr', t: 'num', vi: 'INR', en: 'INR', u: '', r: { phys: [0.5, 20] },
        hint: 'Đang dùng warfarin hay vừa truyền huyết tương thì INR không còn phản ánh chức năng tổng hợp của gan.' },
      { k: 'asc', t: 'radio', vi: 'Cổ trướng', en: 'Ascites', opts: [
        { v: '1', l: 'Không (1 điểm)' }, { v: '2', l: 'Nhẹ / đáp ứng lợi tiểu (2 điểm)' }, { v: '3', l: 'Vừa–nặng / kháng trị (3 điểm)' }] },
      { k: 'enc', t: 'radio', vi: 'Bệnh não gan', en: 'Hepatic encephalopathy', opts: [
        { v: '1', l: 'Không (1 điểm)' }, { v: '2', l: 'Độ I–II (2 điểm)' }, { v: '3', l: 'Độ III–IV (3 điểm)' }] }
    ],
    calc: (s) => {
      /* Cắt thẳng theo SI như bảng gốc bản SI (<34 / 34–50 / >50 µmol/L).
         Đổi sang mg/dL rồi mới cắt làm 34 µmol/L tụt xuống 1 điểm và
         51 µmol/L kẹt ở 2, lệch một điểm đúng ở biên. */
      const inr = +s.inr;
      const pb = +s.bili < 34 ? 1 : +s.bili <= 50 ? 2 : 3;
      const pa = +s.alb > 35 ? 1 : +s.alb >= 28 ? 2 : 3;
      const pi = inr < 1.7 ? 1 : inr <= 2.3 ? 2 : 3;
      const sc = pb + pa + pi + (+s.asc) + (+s.enc);
      const cls = sc <= 6 ? 'A' : sc <= 9 ? 'B' : 'C';
      const lv = cls === 'A' ? 'low' : cls === 'B' ? 'high' : 'very-high';
      const vi = cls === 'A'
        ? 'Lớp A là điểm thấp, không phải chứng nhận còn bù: mất bù được định nghĩa bằng biến cố — cổ trướng, bệnh não, xuất huyết giãn tĩnh mạch, vàng da — và một biến cố đã qua vẫn tính kể cả khi xét nghiệm hôm nay đẹp. Điểm này cũng không loại trừ giãn tĩnh mạch thực quản hay ung thư biểu mô tế bào gan, hai tầm soát đó vẫn theo lịch riêng.'
        : cls === 'B'
          ? 'Lớp B là chức năng gan đã suy giảm rõ và là vùng quyết định khó nhất: cùng 8 điểm có thể đến từ cổ trướng kiểm soát được hoặc từ INR và bilirubin xấu đi, mà hai người bệnh đó không giống nhau. Hội chẩn gan mật, thận trọng thuốc chuyển hóa qua gan và mọi can thiệp hay phẫu thuật.'
          : 'Lớp C là mất bù nặng. Việc cấp thiết thường không phải bản thân con số mà yếu tố thúc đẩy đợt này — nhiễm khuẩn, xuất huyết tiêu hóa, rối loạn điện giải, thuốc an thần — vì đó là phần sửa được. Hội chẩn gan mật khẩn và bàn chuyện ghép gan hay mục tiêu chăm sóc một cách chủ động.';
      return { val: cls, unit: `${sc} / 15 điểm`, lv, bVi: `Child–Pugh ${cls} (${sc} điểm)`, vi,
        parts: [['Bilirubin', pb + 'đ'], ['Albumin', pa + 'đ'], ['INR', pi + 'đ'],
          ['Cổ trướng', s.asc + 'đ'], ['Bệnh não gan', s.enc + 'đ']],
        en: `Child–Pugh class ${cls} (${sc} points).`,
        emr: `Child–Pugh: ${cls} (${sc}/15 điểm).` };
    },
    info: {
      use: 'Xếp mức mất bù của xơ gan tại giường và ước lượng nguy cơ quanh phẫu thuật hay can thiệp, bằng ba xét nghiệm và hai dấu hiệu lâm sàng.',
      limits: 'Cổ trướng và bệnh não gan chấm theo cảm nhận nên cùng một người bệnh có thể lệch một lớp giữa hai người khám, và cả hai đều đổi nhanh sau lợi tiểu hay lactulose. Thang không chứa creatinine hay natri, nên nó mù trước hội chứng gan thận — đó là lý do MELD 3.0 đứng cạnh nó. App dùng ngưỡng bilirubin chuẩn; bệnh gan ứ mật có biến thể ngưỡng cao hơn mà app không tự áp. Phần trăm sống còn của các đoàn hệ cũ không được in, vì chúng đến từ thời trước điều trị nguyên nhân hiện nay.',
      how: 'Bilirubin dưới 34, 34–50, trên 50 µmol/L (cắt thẳng theo SI, không đổi sang mg/dL trước); albumin trên 35, 28–35, dưới 28 g/L; INR dưới 1,7, 1,7–2,3, trên 2,3; cổ trướng và bệnh não gan mỗi mục ba mức. Tổng 5–6 là A, 7–9 là B, 10–15 là C. Một số bảng dùng mốc INR 2,2 thay vì 2,3; app giữ mốc của bản đang dùng và ghi rõ ở đây.',
      source: 'Pugh RNH và cộng sự. Transection of the oesophagus for bleeding oesophageal varices. Br J Surg. 1973;60:646–649',
      doi: ''
    }
  },
  {
    id: 'meld3', spec: 'gastro', short: 'MELD 3.0 (Bệnh gan)',
    vi: 'MELD 3.0 — Mức độ nặng bệnh gan giai đoạn cuối',
    en: 'Model for End-Stage Liver Disease 3.0',
    sub: 'Công thức OPTN hiện hành (từ 13/7/2023) gồm bilirubin, INR, creatinine, natri, albumin và giới tính.',
    guide: 'Kim et al. 2021; OPTN 2023',
    kw: 'meld 3.0 xo gan ghep gan bilirubin inr creatinine natri albumin gan than',
    inputs: [
      { k: 'sex', t: 'radio', row2: true, vi: 'Giới tính', en: 'Sex', opts: [
        { v: 'male', l: 'Nam' }, { v: 'female', l: 'Nữ (+1,33)' }] },
      { k: 'bili', t: 'num', vi: 'Bilirubin toàn phần', en: 'Total bilirubin', ut: { si: 'µmol/L', cv: 'mg/dL', f: 1 / 17.1 }, r: { phys: [1, 1500] } },
      { k: 'inr', t: 'num', vi: 'INR', en: 'INR', u: '', r: { phys: [0.5, 20] },
        hint: 'Chống đông và huyết tương tươi đều bóp méo INR; điểm tính trong lúc đó không so được với điểm nền.' },
      { k: 'cr', t: 'num', vi: 'Creatinine huyết thanh', en: 'Serum creatinine', ut: { si: 'µmol/L', cv: 'mg/dL', f: 1 / 88.4 }, r: { phys: [10, 2500] } },
      { k: 'dial', t: 'chk', vi: 'Lọc máu ≥ 2 lần hoặc CVVHD ≥ 24 giờ trong 7 ngày qua (creatinine tính 3,0 mg/dL)', en: 'Dialysis / CVVHD' },
      { k: 'na', t: 'num', vi: 'Natri máu', en: 'Serum sodium', u: 'mmol/L', r: { phys: [90, 180] } },
      { k: 'alb', t: 'num', vi: 'Albumin máu', en: 'Serum albumin', ut: { si: 'g/L', cv: 'g/dL', f: 0.1 }, r: { phys: [5, 65] },
        hint: 'Truyền albumin nâng con số này tạm thời và hạ điểm; OPTN vẫn tính theo giá trị đo được, nhưng người đọc cần biết.' }
    ],
    calc: (s) => {
      /* Các giới hạn dưới đây là một phần của định nghĩa MELD 3.0, không
         phải app tự ép số cho vừa: sàn 1,0 tránh logarit âm, trần
         creatinine 3,0 và khoảng natri/albumin là quy định phân bổ của
         OPTN. App nói rõ khi một giới hạn thật sự cắn vào số đã nhập. */
      const rawB = +s.bili / 17.1, rawI = +s.inr, rawC = +s.cr / 88.4, rawN = +s.na, rawA = +s.alb / 10;
      const bili = Math.max(1, rawB), inr = Math.max(1, rawI);
      const cr = s.dial ? 3 : Math.min(3, Math.max(1, rawC));
      const na = Math.min(137, Math.max(125, rawN));
      const alb = Math.min(3.5, Math.max(1.5, rawA));
      const capped = [];
      if (rawB < 1) capped.push(`bilirubin ${fmtNum(rawB)} → 1,0 mg/dL`);
      if (rawI < 1) capped.push(`INR ${fmtNum(rawI)} → 1,0`);
      if (s.dial) capped.push('creatinine cố định 3,0 mg/dL vì lọc máu');
      else if (rawC < 1) capped.push(`creatinine ${fmtNum(rawC)} → 1,0 mg/dL`);
      else if (rawC > 3) capped.push(`creatinine ${fmtNum(rawC)} → trần 3,0 mg/dL`);
      if (na !== rawN) capped.push(`natri ${fmtNum(rawN)} → ${na} mmol/L`);
      if (alb !== rawA) capped.push(`albumin ${fmtNum(rawA)} → ${fmtNum(alb)} g/dL`);
      let sc = (s.sex === 'female' ? 1.33 : 0) + 4.56 * Math.log(bili) + 0.82 * (137 - na)
        - 0.24 * (137 - na) * Math.log(bili) + 9.09 * Math.log(inr) + 11.14 * Math.log(cr)
        + 1.85 * (3.5 - alb) - 1.83 * (3.5 - alb) * Math.log(cr) + 6;
      const uncapped = Math.round(sc);
      sc = Math.min(40, Math.max(6, uncapped));
      if (sc !== uncapped) capped.push(`điểm thô ${uncapped} → ${sc} (khoảng 6–40)`);
      /* Dải cắt ở mốc quyết định thật, không phải nhãn độ nặng tự đặt:
         15 là mốc giới thiệu đánh giá ghép gan, nên nó không được nằm
         giữa một dải. Khớp đúng các dải của phần chiến lược. */
      const lv = sc >= 30 ? 'very-high' : sc >= 20 ? 'high' : sc >= 10 ? 'moderate' : 'low';
      const bVi = sc >= 30 ? 'Từ 30 — nguy cơ ngắn hạn rất cao' : sc >= 20 ? '20–29 — nặng'
        : sc >= 15 ? '15–19 — đã qua mốc đánh giá ghép gan' : sc >= 10 ? '10–14 — vùng chuyển tiếp' : 'Dưới 10';
      const vi = (sc >= 20
        ? 'Mức này cần hội chẩn gan mật sớm và bàn chuyện ghép gan nếu người bệnh có thể là ứng viên, đồng thời theo dõi sát suy thận, nhiễm khuẩn và bệnh não gan vì chúng đổi điểm nhanh nhất. '
        : 'Điểm chưa cao không có nghĩa là an toàn: MELD không nhìn thấy cổ trướng kháng trị, bệnh não gan hay xuất huyết giãn tĩnh mạch. ') +
        'MELD 3.0 sinh ra để xếp thứ tự ưu tiên ghép gan theo nguy cơ tử vong ngắn hạn khi chờ, không phải lệnh ghép hay lệnh ngừng điều trị cho một người bệnh cụ thể. Chấm lại khi xét nghiệm đổi; quỹ đạo quan trọng hơn một con số đứng yên.';
      return { val: sc, unit: 'điểm (6–40)', lv, bVi, vi,
        parts: [['Bilirubin vào công thức', fmtNum(bili) + ' mg/dL'], ['INR', fmtNum(inr)],
          ['Creatinine', fmtNum(cr) + ' mg/dL'], ['Natri', na + ' mmol/L'], ['Albumin', fmtNum(alb) + ' g/dL']],
        warnings: capped.length ? ['Giới hạn của chính công thức đã áp vào số bạn nhập: ' + capped.join('; ') + '. Đây là quy định MELD 3.0 của OPTN, không phải app sửa số liệu.'] : [],
        en: `MELD 3.0 = ${sc} points.`,
        emr: `MELD 3.0: ${sc} điểm (${bVi}).` };
    },
    info: {
      use: 'Ước lượng mức nặng và nguy cơ tử vong ngắn hạn của bệnh gan mạn giai đoạn cuối, và là điểm phân bổ gan ghép hiện hành của OPTN.',
      limits: 'MELD 3.0 không dùng cho suy gan cấp, và nó không chứa cổ trướng, bệnh não gan hay xuất huyết nên người bệnh mất bù lâm sàng rõ vẫn có thể mang điểm khiêm tốn. Creatinine bị thổi phồng bởi teo cơ, INR bị bóp méo bởi chống đông và huyết tương, albumin bị nâng tạm thời sau truyền. Trần creatinine 3,0 mg/dL nghĩa là suy thận nặng hơn nữa không làm điểm cao thêm, nên điểm đứng yên không chứng minh thận đứng yên. Ngưỡng chuyển ghép và thứ tự ưu tiên ở Việt Nam theo quy định của cơ sở và điều phối ghép tạng, app không mượn mốc phân bổ của Mỹ làm chỉ định trong nước.',
      how: 'Hồi quy trên logarit bilirubin, INR và creatinine, cộng natri, albumin, 1,33 điểm cho nữ và hai số hạng tương tác. Xét nghiệm sàn 1,0; creatinine trần 3,0 mg/dL và cố định 3,0 nếu lọc máu ít nhất hai lần hay CVVHD từ 24 giờ trong bảy ngày; natri kẹp 125–137, albumin kẹp 1,5–3,5 g/dL; làm tròn rồi kẹp điểm 6–40.',
      source: 'Kim WR và cộng sự. MELD 3.0: The Model for End-Stage Liver Disease Updated for the Modern Era. Gastroenterology. 2021;161:1887–1895; OPTN triển khai 13/7/2023',
      doi: ''
    }
  }
];


/* ----------------------------------------------------------------------------
   Danh mục cuối cùng. Nhãn khuyến cáo của 42 thang cũ được thay bằng nhãn đã
   rà soát trong OLD42_META khi nhãn gốc không đứng vững (xem CHANGELOG).
   ---------------------------------------------------------------------------- */
for (const c of OLD_CALCULATORS) {
  const meta = OLD42_META[c.id];
  if (meta && meta.guide) c.guide = meta.guide;
}
const CALCULATORS = OLD_CALCULATORS.concat(ACUTE_CALCULATORS, GASTRO_CALCULATORS);
