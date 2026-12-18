/* ============================================================================
   MedScore VN — LOGIC THUẦN (js/logic.js)
   File này không chạm DOM, không dùng localStorage: trình duyệt tải nó như
   một script thường, còn bộ kiểm thử trong tests/ nạp nó bằng Node thuần.
   Mọi giá trị số trong "state" luôn ở đơn vị SI nội bộ; giao diện chịu trách
   nhiệm quy đổi khi người dùng chọn đơn vị khác.
   ============================================================================ */

const SPEC_META = {
  cardio: { label: 'Tim mạch', en: 'Cardiology', cls: 'spec-cardio' },
  pulm:   { label: 'Hô hấp', en: 'Pulmonology', cls: 'spec-pulm' },
  endo:   { label: 'Nội tiết', en: 'Endocrinology', cls: 'spec-endo' },
  nephro: { label: 'Thận', en: 'Nephrology', cls: 'spec-nephro' },
  icu:    { label: 'Hồi sức – Cấp cứu', en: 'Critical Care & Emergency', cls: 'spec-icu' },
  neuro:  { label: 'Đột quỵ – Thần kinh', en: 'Stroke & Neurology', cls: 'spec-neuro' }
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
  kdigo_aki: s => (s.base != null && s.curr != null && +s.curr >= 353.6 && +s.curr < 1.5 * +s.base)
    ? [{ k: 'curr', level: 'warn', msg: 'Creatinine ≥ 353,6 µmol/L (4,0 mg/dL) nhưng tăng chưa tới 1,5 lần nền: KDIGO xếp độ 3 theo mốc tuyệt đối này khi có tăng cấp tính — đối chiếu diễn biến trước khi kết luận.' }] : [],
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
  { id: 'af', label: 'Rung nhĩ', en: 'Atrial fibrillation', icon: '♥',
    desc: 'Nguy cơ đột quỵ, nguy cơ chảy máu, chức năng thận để xét liều chống đông, triệu chứng mEHRA và QTc.',
    calcs: ['cha2ds2va', 'hasbled', 'crcl', 'ehra', 'qtc'] },
  { id: 'ckd', label: 'Bệnh thận mạn', en: 'Chronic kidney disease', icon: '◐',
    desc: 'eGFR, giai đoạn KDIGO G–A, độ thanh thải để chỉnh liều, nguy cơ suy thận KFRE, và KDIGO AKI khi creatinine đang động.',
    calcs: ['egfr', 'kdigo_ckd', 'crcl', 'kfre', 'kdigo_aki'] },
  { id: 'copd', label: 'COPD', en: 'COPD', icon: '≋',
    desc: 'Khó thở mMRC và gánh nặng triệu chứng CAAT (trước đây CAT) trước, vì nhóm GOLD 2026 cần cả hai; rồi tiên lượng BODE.',
    calcs: ['mmrc', 'cat', 'gold', 'bode'] },
  { id: 'stroke', label: 'Đột quỵ cấp', en: 'Acute stroke', icon: '⚡',
    desc: 'Trước viện RACE hoặc LAMS tùy quy trình địa phương (chọn một, chấm cả hai chỉ thêm phút), đường huyết loại trừ giả đột quỵ, NIHSS, GCS, ASPECTS/pc-ASPECTS và mRS trước đột quỵ. App chấm điểm, không tự ra chỉ định tiêu sợi huyết hay lấy huyết khối.',
    calcs: ['race', 'lams', 'glucose', 'nihss', 'gcs', 'aspects', 'pc_aspects', 'mrs'] },
  { id: 'sepsis', label: 'Nhiễm khuẩn / suy cơ quan', en: 'Sepsis & organ failure', icon: '✚',
    desc: 'NEWS2 để sàng lọc, SOFA gốc cho định nghĩa Sepsis-3, SOFA-2 để mô tả suy cơ quan hiện nay, kèm CURB-65, P/F và khí máu. qSOFA chỉ là lời nhắc tại giường.',
    calcs: ['news2', 'sofa', 'sofa2', 'qsofa', 'curb65', 'pf', 'abg'] },
  { id: 'acs', label: 'Đau ngực / hội chứng vành cấp', en: 'Acute coronary syndrome', icon: '∿',
    desc: 'HEART ở cửa cấp cứu; khi đã rõ vành cấp thì Killip trước vì nó là biến đầu vào của GRACE, rồi TIMI và giai đoạn sốc SCAI.',
    calcs: ['heart', 'killip', 'grace', 'timi', 'scai'] }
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


// Siêu dữ liệu an toàn + nguồn cho 42 thang cũ MedScore VN. Rà soát 18/12/2026.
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
    info:{use:'Ước tính xác suất lâm sàng trước xét nghiệm khi nghi thuyên tắc phổi hoặc huyết khối tĩnh mạch sâu chi dưới, nhằm chọn D-dimer hay hình ảnh.',limits:'Không dùng để trì hoãn hồi sức/CTPA khi huyết động không ổn định; thang DVT không dành cho chi trên, còn mục chẩn đoán khả dĩ nhất phụ thuộc phán đoán lâm sàng. D-dimer phải theo ngưỡng xét nghiệm và phác đồ đã chọn.',how:'PE cộng bảy mục có trọng số: hai mức ≤4/>4, ba mức <2, 2–6, >6. DVT: hai mức <2/≥2, ba mức ≤0, 1–2, ≥3. App hiện cả hai mô hình và không trộn Wells với D-dimer hiệu chỉnh tuổi hay YEARS một cách vô điều kiện — đó là các phác đồ riêng.',source:'Wells PS và cs., Lancet 1997 và N Engl J Med 2003 (DVT); Wells PS và cs., Thromb Haemost 2000 (PE)',doi:''}},
  spesi:{guide:'Jiménez 2010 · ESC PE, AHA/ACC PE 2026',ranges:{},
    info:{use:'Nhận diện nhóm thuyên tắc phổi cấp nguy cơ tử vong 30 ngày thấp khi không có mục nào, sau khi đã loại trừ mất ổn định huyết động.',limits:'Điểm từ 1 không tự nó phân biệt nguy cơ trung bình-thấp với trung bình-cao; vẫn cần hình ảnh thất phải và troponin theo ESC, và quyết định xuất viện còn phụ thuộc oxy, đau, bệnh đồng mắc cùng điều kiện theo dõi.',how:'Sáu mục mỗi mục 1 điểm: tuổi trên 80, ung thư, bệnh tim phổi mạn, nhịp tim từ 110, huyết áp tâm thu dưới 100 và SpO2 dưới 90%; 0 là điểm độ nặng thấp, từ 1 là điểm độ nặng tăng/không thấp — không phải thuyên tắc phổi nguy cơ cao, vì nguy cơ cao cần mất ổn định huyết động. AHA/ACC PE 2026 xếp bối cảnh A–E; chi tiết từng hạng chưa tiếp cận văn bản gốc.',source:'Jiménez D và cs., Arch Intern Med 2010',doi:''}},
  h2fpef:{guide:'Reddy 2018 · ESC suy tim 2026',ranges:{},
    info:{use:'Ước tính dải xác suất HFpEF ở người khó thở khi gắng sức chưa rõ nguyên nhân và LVEF ≥50%. ESC suy tim 2026 mở rộng HFrEF cho LVEF <50% và bỏ HFmrEF, nên thang này chỉ thuộc nhánh LVEF bảo tồn.',limits:'Nhóm 2–5 thường chưa kết luận được và có thể cần siêu âm gắng sức hoặc huyết động xâm lấn; rung nhĩ chiếm 3 điểm nên thang dễ cao dù khó thở do nguyên nhân khác.',how:'BMI trên 30 được 2, rung nhĩ 3, còn dùng ít nhất hai thuốc hạ áp, áp lực động mạch phổi tâm thu trên 35 mmHg, tuổi trên 60 và E/e′ trên 9 mỗi mục 1; tổng 0–9.',source:'Reddy YNV và cs., Circulation 2018',doi:'10.1161/CIRCULATIONAHA.118.034646'}},
  qtc:{guide:null,ranges:{qt:{phys:[200,800],apply:null,unit:'ms'},hr:{phys:[20,300],apply:null,unit:'lần/phút'}},
    info:{use:'Chuẩn hóa khoảng QT theo nhịp tim để sàng lọc QT kéo dài và theo dõi thuốc có nguy cơ xoắn đỉnh.',limits:'Công thức kém tin cậy khi QRS rộng, rung nhĩ, sóng U dính sóng T hoặc nhịp rất nhanh/chậm; Kéo dài là QTc ≥450 ms ở nam, ≥460 ms ở nữ (không phải trên các số này); 470/480 ms xấp xỉ bách phân vị 99 và ≥500 ms là cảnh báo mạnh. App hiện cả Bazett lẫn Fridericia và ghi rõ công thức nào đang gắn nhãn.',how:'RR tính bằng giây. Bazett lấy QT chia căn bậc hai RR; Fridericia lấy QT chia căn bậc ba RR và thường ít lệch hơn ở nhịp cực trị.',source:'Bazett HC, Heart 1920; Fridericia LS, Acta Med Scand 1920',doi:''}},
  map:{guide:null,ranges:{sbp:{phys:[30,300],apply:null,unit:'mmHg'},dbp:{phys:[10,200],apply:null,unit:'mmHg'}},
    info:{use:'Ước tính áp lực tưới máu động mạch trung bình từ huyết áp tâm thu và tâm trương đo không xâm lấn.',limits:'Công thức một phần ba chỉ là xấp xỉ và sai lệch khi nhịp rất nhanh, loạn nhịp, hẹp/hở van động mạch chủ nặng hoặc dùng bóng đối xung; mục tiêu 65 mmHg không phải mục tiêu chung cho mọi bệnh cảnh: ngoài sốc nhiễm khuẩn app chỉ báo con số, không tô đỏ và không gợi dịch hay vận mạch. Tiêu chí định nghĩa sốc nhiễm khuẩn Sepsis-3 (cần vận mạch giữ MAP ≥65 kèm lactate >2 mmol/L dù đã bù dịch) khác với mục tiêu điều trị ban đầu.',how:'MAP xấp xỉ bằng huyết áp tâm thu cộng hai lần huyết áp tâm trương, tất cả chia ba.',source:'Sinh lý tim mạch chuẩn; mục tiêu ban đầu trong sốc nhiễm khuẩn: Surviving Sepsis Campaign 2026 (65 mmHg, khoảng 60–65 khi tuổi ≥65)',doi:''}},
  gold:{guide:'GOLD 2026',ranges:{fev1:{phys:[5,150],apply:null,unit:'% dự đoán'},cat:{phys:[0,40],apply:null,unit:'điểm'},em:{phys:[0,20],apply:null,unit:'đợt'},es:{phys:[0,20],apply:null,unit:'đợt'}},
    info:{use:'Sau khi đã xác nhận COPD bằng hô hấp ký, phân mức giới hạn luồng khí và nhóm ABE để chọn điều trị duy trì ban đầu.',limits:'FEV1 phần trăm dự đoán một mình không chẩn đoán COPD; cần FEV1/FVC sau giãn phế quản dưới 0,7 và bối cảnh lâm sàng. GOLD 2026 chính thức: E khi có từ một đợt cấp vừa hoặc nặng trong năm trước; A/B chỉ khi không có đợt cấp nào. Hướng dẫn COPD Bộ Y tế 2023 vẫn dùng ABCD của GOLD 2022, và ERS/ATS dùng giới hạn dưới bình thường (LLN) thay vì tỷ số cố định 0,7 — app theo GOLD 2026 và ghi rõ bất đồng này. ABE dùng để khởi trị, không chấm lại ở mỗi lần tái khám.',how:'GOLD 1–4 theo FEV1 từ 80, 50–79, 30–49 và dưới 30% dự đoán. GOLD 2026: E khi ≥1 đợt cấp vừa (corticoid toàn thân và/hoặc kháng sinh) hoặc nặng (cấp cứu hoặc nhập viện) trong năm trước. Khi không có đợt cấp, B nếu triệu chứng nhiều (mMRC ≥2 hoặc CAAT ≥10), bằng không là A; khi mMRC và CAAT bất đồng, app để CAAT quyết định triệu chứng và hiện cảnh báo — đây là lựa chọn thiết kế của app, vì GOLD khuyến khích bộ câu hỏi toàn diện hơn là một câu khó thở.',source:'Global Initiative for Chronic Obstructive Lung Disease, GOLD Report 2026; hướng dẫn COPD Bộ Y tế 2023 (ABCD 2022) để đối chiếu',doi:''}},
  mmrc:{guide:'GOLD 2026',ranges:{},
    info:{use:'Đo mức khó thở liên quan hoạt động hằng ngày, thường dùng trong đánh giá triệu chứng COPD.',limits:'Chỉ đo khó thở, không đo ho, đờm, giấc ngủ hay năng lượng; bệnh tim, thiếu máu và thể lực kém cũng làm điểm cao.',how:'Chọn một độ từ 0, chỉ khó thở khi gắng sức nặng, đến 4, quá khó thở để ra khỏi nhà hoặc thay quần áo; từ 2 thường xem là nhiều triệu chứng trong GOLD.',source:'Bestall JC và cs., Thorax 1999; GOLD Report 2026',doi:''}},
  cat:{guide:'GOLD 2026 (CAAT, trước đây CAT)',ranges:{},
    info:{use:'Đo tác động tổng thể của COPD lên sức khỏe bằng tám câu hỏi do người bệnh tự đánh giá.',limits:'Không chẩn đoán COPD và không thay tiền sử đợt cấp hay hô hấp ký; điểm có thể tăng do bệnh đồng mắc và trạng thái tâm lý.',how:'Tám mục, mỗi mục 0–5, tổng 0–40; dưới 10 là tác động thấp, 10–20 trung bình, 21–30 cao và trên 30 rất cao.',source:'Jones PW và cs., Eur Respir J 2009; GOLD Report 2026',doi:''}},
  arf:{guide:'1493/QĐ-BYT 2015 (định tính)',ranges:{},
    info:{use:'Đối chiếu khí máu và danh sách dấu hiệu lâm sàng với mô tả suy hô hấp cấp của Bộ Y tế 2015 trong lúc đang đánh giá và hỗ trợ oxy.',limits:'Bảng ba mức trung bình/nặng/nguy kịch của bản trước không có trong 1493/QĐ-BYT 2015 nên đã bị bỏ. Văn bản 2015 mô tả hai mức nặng và nguy kịch một cách định tính và chưa được thẩm định như thang điểm; app vì thế không phân độ tự động và không tự chỉ định đặt nội khí quản.',how:'Tiêu chí khí máu 2015: PaO2 <60 mmHg khi thở khí phòng và/hoặc PaCO2 >50 mmHg, đặt cạnh các dấu hiệu lâm sàng định tính. Bác sĩ tự xếp nặng hay nguy kịch từ toàn cảnh, khí máu và đáp ứng điều trị.',source:'Bộ Y tế, 1493/QĐ-BYT 2015 (suy hô hấp cấp)',doi:''}},
  curb65:{guide:'Lim 2003 · ATS/IDSA 2019, NICE NG250 2025',ranges:{},
    info:{use:'Hỗ trợ tiên lượng tử vong 30 ngày và quyết định nơi điều trị trong viêm phổi mắc phải cộng đồng ở người lớn.',limits:'Không xét giảm oxy máu, bệnh đồng mắc, khả năng uống thuốc hay hoàn cảnh xã hội; người trẻ nặng có thể điểm thấp. CRB-65 bỏ urea có ngưỡng riêng, không phải chỉ để trống một mục của CURB-65.',how:'Mỗi mục lú lẫn mới, urea trên 7 mmol/L (BUN >19,6 mg/dL), nhịp thở từ 30, huyết áp thấp và tuổi từ 65 được 1 điểm; 0–1 thấp, 2 trung bình, 3–5 cao. ATS/IDSA 2019 ưu tiên PSI hơn CURB-65 cho quyết định nhập viện khi tính được, còn NICE NG250 (2025) vẫn giữ CURB-65; ICU xét theo tiêu chí viêm phổi nặng ATS (1 chính hoặc ≥3 phụ), không theo mốc CURB.',source:'Lim WS và cs., Thorax 2003',doi:''}},
  pf:{guide:null,ranges:{pao2:{phys:[20,700],apply:null,unit:'mmHg'},spo2:{phys:[30,100],apply:null,unit:'%'},fio2:{phys:[21,100],apply:null,unit:'%'}},
    info:{use:'Chuẩn hóa mức oxy hóa theo FiO2 và, khi đủ các tiêu chí còn lại, xếp mức ARDS ở người đặt nội khí quản.',limits:'Tỷ số một mình không chẩn đoán ARDS; cần khởi phát trong một tuần, mờ hai bên không giải thích đủ bởi suy tim/quá tải dịch và điều kiện hỗ trợ hô hấp. S/F chỉ dùng khi SpO2 không quá 97%.',how:'P/F bằng PaO2 mmHg chia FiO2 dạng thập phân; S/F thay PaO2 bằng SpO2 phần trăm. Ở người đặt nội khí quản với PEEP ≥5 cmH2O, định nghĩa toàn cầu 2024 phân độ được cả bằng P/F (200< P/F ≤300, 100< P/F ≤200, ≤100) lẫn S/F (235< S/F ≤315, 148< S/F ≤235, ≤148; S/F chỉ khi SpO2 ≤97%). Chưa đặt nội khí quản thì chỉ có ngưỡng vào định nghĩa, không có phân độ. App phân dải trước khi làm tròn.',source:'Matthay MA và cs., A New Global Definition of ARDS, Am J Respir Crit Care Med 2024',doi:'10.1164/rccm.202303-0558WS'}},
  act:{guide:'GINA 2026',ranges:{},
    info:{use:'Đánh giá kiểm soát triệu chứng hen trong bốn tuần qua ở người từ 12 tuổi và theo dõi đáp ứng điều trị.',limits:'Không đo nguy cơ đợt cấp tương lai, chức năng phổi, kỹ thuật hít hay tuân thủ; điểm tốt vẫn có thể đi kèm nguy cơ đợt cấp cao.',how:'Năm câu hỏi, mỗi câu 1–5, tổng 5–25; 20–25 là kiểm soát tốt (25 là hoàn toàn), 16–19 chưa kiểm soát tốt, 5–15 kiểm soát rất kém.',source:'Nathan RA và cs., J Allergy Clin Immunol 2004; GINA Strategy Report 2026',doi:''}},
  bode:{guide:null,ranges:{},
    info:{use:'Tiên lượng sống còn COPD bằng chỉ số đa chiều gồm dinh dưỡng, tắc nghẽn, khó thở và khả năng gắng sức.',limits:'Cần nghiệm pháp đi bộ sáu phút chuẩn hóa; phần trăm sống còn là của đoàn hệ 2004, trước điều trị hiện đại, nên app không đưa nó vào hồ sơ và không trình bày như dự báo cá nhân.',how:'BMI không quá 21 được 1; FEV1, mMRC và quãng đi bộ sáu phút mỗi mục 0–3 theo dải công bố, tổng 0–10.',source:'Celli BR và cs., N Engl J Med 2004',doi:''}},
  score2dm:{guide:'ESC 2023 đái tháo đường',ranges:{age:{phys:[0,120],apply:[40,69],unit:'tuổi'},sbp:{phys:[50,300],apply:null,unit:'mmHg'},tc:{phys:[1,20],apply:null,unit:'mmol/L'},hdl:{phys:[0.2,4],apply:null,unit:'mmol/L'},dmAge:{phys:[0,120],apply:null,unit:'tuổi'},hba1c:{phys:[3,20],apply:null,unit:'%'},egfr:{phys:[2,200],apply:null,unit:'mL/min/1,73m²'}},
    info:{use:'Ước tính nguy cơ tim mạch 10 năm ở người đái tháo đường típ 2 từ 40 đến 69 tuổi chưa có ASCVD hay tổn thương cơ quan đích nặng.',limits:'Mô hình hiệu chuẩn cho châu Âu và không có vùng Việt Nam; tổn thương cơ quan đích nặng của ESC 2023 gồm eGFR <45, hoặc eGFR 45–59 kèm uACR 3–30 mg/mmol, hoặc uACR >30 mg/mmol (>300 mg/g), hoặc bệnh vi mạch ở ít nhất ba vị trí — app ghi đủ cả bốn ở ô tích. Bản này đã sửa lỗi tương tác tuổi–đái tháo đường của bản trước theo phụ lục phương pháp gốc.',how:'Mở rộng SCORE2 bằng tuổi chẩn đoán đái tháo đường, HbA1c IFCC và log eGFR cùng số hạng bình phương, rồi hiệu chuẩn theo giới và vùng nguy cơ châu Âu.',source:'SCORE2-Diabetes Working Group, Eur Heart J 2023; ESC đái tháo đường và bệnh tim mạch 2023',doi:'10.1093/eurheartj/ehad260'}},
  bmi:{guide:'Asia-Pacific (IDI/WPRO) 2000',ranges:{wt:{phys:[2,400],apply:null,unit:'kg'},ht:{phys:[50,250],apply:null,unit:'cm'}},
    info:{use:'Phân loại cân nặng người trưởng thành châu Á, đồng thời tính diện tích da và cân nặng lý tưởng tham khảo.',limits:'BMI không phân biệt cơ với mỡ và không dùng các ngưỡng này cho trẻ em, thai kỳ hay phù/cổ trướng nhiều; vòng eo vẫn cần thiết. Cân nặng lý tưởng Devine không phải cân nặng mục tiêu cho mọi quyết định liều thuốc.',how:'BMI bằng kg chia bình phương chiều cao mét; ngưỡng châu Á 23, 25 và 30 theo Asia-Pacific 2000; app hiện song song phân loại quốc tế 25/30 vì hai hệ vẫn cùng tồn tại trong hồ sơ và nghiên cứu, và nhắc vòng eo vì BMI không nhìn thấy mỡ nội tạng. BSA Mosteller bằng căn bậc hai của cân nặng nhân chiều cao cm chia 3600.',source:'IDI/WPRO, The Asia-Pacific Perspective 2000; Mosteller RD, N Engl J Med 1987; Devine BJ 1974',doi:''}},
  glucose:{guide:'ADA 2026 · ADAG 2008',ranges:{glu:{phys:[0.5,100],apply:null,unit:'mmol/L'},a1c:{phys:[3,20],apply:null,unit:'%'}},
    info:{use:'Quy đổi glucose giữa mmol/L và mg/dL, và diễn giải HbA1c thành glucose trung bình ước tính để trao đổi với người bệnh.',limits:'eAG là giá trị trung bình quần thể, không thay glucose đo thật; HbA1c lệch khi thiếu máu, bệnh huyết sắc tố, thai kỳ, suy thận nặng hoặc hồng cầu sống bất thường. App hỏi bối cảnh vì cùng một HbA1c mang hai nghĩa: chưa chẩn đoán thì 5,7–6,4% là tiền đái tháo đường và ≥6,5% là vùng chẩn đoán cần hai kết quả bất thường xác nhận (trừ tăng glucose rõ kèm triệu chứng); đã đái tháo đường thì mục tiêu cá thể hóa — dưới 7% cho nhiều người, dưới 6,5% nếu đạt được an toàn, dưới 8% khi suy yếu. Không còn dải màu 6,5/7,5 tự đặt.',how:'Glucose mg/dL xấp xỉ mmol/L nhân 18,018. eAG mg/dL bằng 28,7 nhân HbA1c trừ 46,7; bản mmol/L trong app là 1,59 nhân HbA1c trừ 2,59.',source:'Nathan DM và cs., Diabetes Care 2008 (ADAG); ADA Standards of Care 2026',doi:''}},
  corr_na:{guide:'Katz 1973 · Hillier 1999 · ADA/EASD 2024',ranges:{na:{phys:[80,200],apply:null,unit:'mmol/L'},glu:{phys:[0.5,100],apply:null,unit:'mmol/L'}},
    info:{use:'Ước tính natri sẽ ra sao khi glucose trở về gần bình thường trong tăng glucose máu nặng, hỗ trợ hiểu trương lực. App không chọn dịch truyền thay bác sĩ.',limits:'Là hiệu chỉnh kinh nghiệm, không phải natri đo được; hai hệ số cho kết quả khác nhau đáng kể ở glucose rất cao và không nên dùng một mình để quyết định tốc độ truyền.',how:'Cộng 1,6 theo Katz hoặc 2,4 theo Hillier cho mỗi 5,55 mmol/L glucose vượt 5,55 mmol/L.',source:'Katz MA, N Engl J Med 1973; Hillier TA và cs., Am J Med 1999',doi:''}},
  osm_ag:{guide:'ADA/EASD 2024 (Umpierrez) · ADA 2026',ranges:{na:{phys:[80,200],apply:null,unit:'mmol/L'},cl:{phys:[50,170],apply:null,unit:'mmol/L'},hco3:{phys:[2,60],apply:null,unit:'mmol/L'},glu:{phys:[0.5,100],apply:null,unit:'mmol/L'},urea:{phys:[0.5,100],apply:null,unit:'mmol/L'},alb:{phys:[5,70],apply:null,unit:'g/L'}},
    info:{use:'Tính áp lực thẩm thấu huyết thanh và khoảng trống anion có hiệu chỉnh albumin khi đánh giá tăng glucose máu hay toan chuyển hóa.',limits:'Tăng thẩm thấu theo đồng thuận ADA/EASD 2024 là hiệu quả >300 mOsm/kg hoặc toàn phần >320; app chỉ nói đạt hay chưa đạt tiêu chí thẩm thấu của HHS, vì thẩm thấu và anion gap đơn độc không chẩn đoán được HHS hay DKA. DKA 2024 cần glucose ≥11,1 mmol/L hoặc tiền sử đái tháo đường, kèm β-hydroxybutyrate ≥3,0 mmol/L hoặc ceton niệu ≥2+, và pH <7,3 và/hoặc HCO3 <18 mmol/L — anion gap không còn là tiêu chí hàng đầu. Khoảng tham chiếu anion gap phụ thuộc xét nghiệm.',how:'Áp lực thẩm thấu toàn phần bằng hai lần natri cộng glucose cộng urea, đều theo mmol/L. Anion gap bằng natri trừ clorua trừ bicarbonate, rồi cộng 0,25 cho mỗi g/L albumin dưới 40.',source:'Figge J và cs., J Lab Clin Med 1991 (protein huyết thanh) và Crit Care Med 1998 (anion gap, albumin); đồng thuận ADA/EASD về cấp cứu tăng glucose, Diabetes Care 2024; ADA Standards of Care 2026 cho bối cảnh cấp cứu tăng glucose',doi:''}},
  corr_ca:{guide:'Payne 1973 · IOF/IFCC/EFLM 2026',ranges:{ca:{phys:[0.5,5],apply:null,unit:'mmol/L'},alb:{phys:[5,70],apply:null,unit:'g/L'}},
    info:{use:'Công cụ học và đối chiếu số cũ khi albumin bất thường. IOF/IFCC/EFLM 2026 khuyên không báo canxi hiệu chỉnh thường quy, nên app không còn chẩn đoán hạ hay tăng canxi theo số này.',limits:'Hiệu chỉnh thường sai ở bệnh thận mạn, bệnh nặng, rối loạn pH hay paraprotein. Khi quyết định phụ thuộc vào canxi, hãy đo canxi ion hóa.',how:'Canxi hiệu chỉnh mmol/L bằng canxi đo cộng 0,02 nhân hiệu 40 trừ albumin g/L.',source:'Payne RB và cs., Br Med J 1973; IOF/IFCC/EFLM 2026 (không báo thường quy canxi hiệu chỉnh)',doi:''}},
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
    info:{use:'Chẩn đoán và phân giai đoạn tổn thương thận cấp từ thay đổi creatinine, lượng nước tiểu và nhu cầu thay thế thận.',limits:'Thời gian là một phần của tiêu chí: tăng ít nhất 26,5 µmol/L phải trong 48 giờ, còn tăng ít nhất 1,5 lần phải đã biết hoặc giả định trong bảy ngày, nên app hỏi riêng và không phân độ theo creatinine khi chưa rõ. Creatinine nền không chắc chắn là nguồn sai lớn nhất.',how:'Giai đoạn 1 là 1,5–1,9 lần nền hoặc tăng ít nhất 26,5 µmol/L trong 48 giờ; 2 là 2–2,9 lần; 3 là từ 3 lần, tăng tới ít nhất 353,6 µmol/L, bắt đầu thay thế thận, hoặc tiêu chí nước tiểu tương ứng. Lấy giai đoạn nặng hơn giữa creatinine và nước tiểu.',source:'KDIGO Clinical Practice Guideline for Acute Kidney Injury, Kidney Int Suppl 2012; bản 2026 còn là dự thảo nên app chưa dùng',doi:''}},
  fena:{guide:null,ranges:{una:{phys:[0,300],apply:null,unit:'mmol/L'},sna:{phys:[80,200],apply:null,unit:'mmol/L'},ucr:{phys:[100,50000],apply:null,unit:'µmol/L'},scr:{phys:[10,3000],apply:null,unit:'µmol/L'}},
    info:{use:'Cho biết thận đang giữ natri mạnh, trung gian hay không giữ được natri trong AKI thiểu niệu. Đó là mô tả sinh lý, không phải chẩn đoán hoại tử ống thận.',limits:'Lợi tiểu, CKD, tắc nghẽn, viêm cầu thận, bệnh mạch thận và nhiễm khuẩn huyết đều có thể phá vỡ ngưỡng 1% và 2%; không dùng như xét nghiệm quyết định duy nhất.',how:'FENa phần trăm bằng natri niệu nhân creatinine máu, chia natri máu nhân creatinine niệu, rồi nhân 100, với từng cặp cùng đơn vị.',source:'Espinel CH, JAMA 1976',doi:''}},
  fwd:{guide:null,ranges:{na:{phys:[80,220],apply:null,unit:'mmol/L'},tg:{phys:[120,160],apply:null,unit:'mmol/L'},wt:{phys:[2,400],apply:null,unit:'kg'}},
    info:{use:'Ước tính lượng nước tự do còn thiếu trong tăng natri máu để lập kế hoạch bù và theo dõi.',limits:'Không gồm mất nước đang tiếp diễn, natri trong dịch đang truyền hay thay đổi glucose; App hỏi tăng natri cấp hay mạn/không rõ: mạn hoặc không rõ thì giữ trần hạ thận trọng, còn cấp trong 24–48 giờ thì không tự đưa một tốc độ duy nhất — tình huống đó cần giám sát chuyên khoa và đo natri lặp lại.',how:'Nước toàn phần ước tính bằng cân nặng nhân hệ số 0,45–0,6, rồi nhân với natri hiện tại chia natri mục tiêu trừ một.',source:'Adrogué HJ, Madias NE, N Engl J Med 2000',doi:''}},
  kfre:{guide:'Tangri 2011/2016 · KDIGO 2024',ranges:{age:{phys:[0,120],apply:[18,120],unit:'tuổi'},egfr:{phys:[2,200],apply:[5,59],unit:'mL/min/1,73m²'},uacr:{phys:[0.1,1000],apply:null,unit:'mg/mmol'}},
    info:{use:'Ước tính nguy cơ suy thận cần lọc máu hoặc ghép trong hai và năm năm ở CKD G3–G5, để hỗ trợ chuyển chuyên khoa và chuẩn bị thay thế thận.',limits:'Không thẩm định tốt cho G1–G2, AKI, ghép thận hay khi uACR bị thay bằng protein niệu chưa quy đổi; hiệu chuẩn ngoài Bắc Mỹ không đồng nghĩa đã hiệu chuẩn cho Việt Nam. Tử vong cạnh tranh đặc biệt quan trọng ở người rất cao tuổi. Mốc hành động KDIGO 2024: nguy cơ 5 năm 3–5% có thể dùng để chuyển thận học, 2 năm >10% cân nhắc chăm sóc đa ngành, 2 năm >40% giáo dục và chuẩn bị thay thế thận, đường mạch, ghép. Không mốc nào là lệnh lọc máu.',how:'Mô hình bốn biến Tangri dùng tuổi, giới, eGFR và log tự nhiên uACR mg/g; app dùng sống còn nền ngoài Bắc Mỹ 0,9832 cho hai năm và 0,9365 cho năm năm.',source:'Tangri N và cs., JAMA 2011; hiệu chuẩn đa quốc gia JAMA 2016; KDIGO CKD 2024',doi:''}}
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
      const bVi = sc>=2?'Chỉ định chống đông (Class I)':sc===1?'Cân nhắc chống đông (Class IIa)':'Nguy cơ thấp (0đ)';
      return {
        val: sc, unit: '/ 8 điểm', lv, bVi,
        vi: sc>=2?'Khuyến cáo dùng thuốc chống đông đường uống (ưu tiên DOAC/NOAC nếu không có hẹp van 2 lá vừa–nặng hoặc van cơ học).':sc===1?'Nên cân nhắc dùng chống đông đường uống (Class IIa) sau khi đánh giá HAS-BLED.':'Nguy cơ đột quỵ thấp — không chỉ định chống đông.',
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
        return { val:sc, unit:'/ 14 điểm', lv, bVi:`Tử vong 30d: ~${mort}%`, vi:`Tỷ lệ tử vong 30 ngày ước tính ~${sc>=9?'>35.9%':mort+'%'}.`, en:`TIMI STEMI = ${sc}/14 (30-day mortality ~${mort}%).`, emr:`TIMI (STEMI): ${sc}/14 điểm (Tử vong 30 ngày ~${mort}%).` };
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
      return { val:sc, unit:'điểm', lv:hi?'high':'low', bVi:hi?'Nguy cơ VTE cao (≥4)':'Nguy cơ thấp (<4)', vi:hi?'Nguy cơ VTE cao: đặt cạnh nguy cơ chảy máu (IMPROVE), tiểu cầu, thủ thuật sắp tới và vận động dự kiến rồi bác sĩ mới chọn thuốc, cơ học hay theo dõi. Điểm này không tự ra y lệnh.':'Nguy cơ VTE thấp hơn trong nghiên cứu gốc; vẫn chấm lại khi vận động hay bệnh cảnh thay đổi.', en:hi?'High VTE risk (≥4). Prophylaxis indicated.':'Low VTE risk (<4).', emr:`Padua Score: ${sc} điểm (${hi?'Nguy cơ VTE cao':'Nguy cơ thấp'}).` };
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
          vi:`Cùng một điểm, hai cách đọc: mô hình hai mức cắt tại 4, mô hình ba mức đặt người này ở nhóm ${three}. Phác đồ của cơ sở quyết định mô hình nào đi với D-dimer ngưỡng cố định, D-dimer hiệu chỉnh tuổi, YEARS hay hình ảnh thẳng — app không trộn các phác đồ đó vô điều kiện, vì mỗi phác đồ được thẩm định như một gói. Mất ổn định huyết động thì hồi sức và hình ảnh khẩn, không chờ điểm.`,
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
      const inRange = older ? (map >= 60 && map <= 65) : map >= 65;
      return { val:map, unit:'mmHg', lv:below?'very-high':inRange?'low':'moderate',
        bVi:below?`Dưới mục tiêu ban đầu (${target})`:inRange?`Trong mục tiêu ban đầu (${target})`:`Trên khoảng ban đầu (${target})`,
        vi:`SSC 2026: mục tiêu MAP ban đầu là 65 mmHg, riêng tuổi từ 65 là khoảng 60–65 mmHg. Đạt áp lực chưa chứng minh tưới máu đã đủ — lactate, đổ đầy mao mạch, tri giác và nước tiểu vẫn phải đi cùng, và SSC 2026 không khuyên đuổi lactate về bình thường bằng dịch. Phân biệt với định nghĩa: sốc nhiễm khuẩn Sepsis-3 là cần vận mạch để giữ MAP ≥65 kèm lactate >2 mmol/L dù đã bù dịch; đó là tiêu chí gọi tên, không phải mục tiêu điều trị cho mọi tuổi.`,
        en:`MAP = ${map} mmHg; SSC 2026 initial target ${target}.`, emr:`MAP: ${map} mmHg (HA ${s.sbp}/${s.dbp}; sốc nhiễm khuẩn, mục tiêu ban đầu ${target}).` };
    }
  },

  // ==================== II. HÔ HẤP (8) ====================
  {
    id: 'gold', spec: 'pulm', short: 'GOLD COPD (ABE & 1–4)',
    vi: 'GOLD COPD 2026 (Phân độ 1–4 & Nhóm ABE khởi trị)',
    en: 'GOLD COPD Airflow Limitation & ABE Group',
    sub: 'GOLD 2026: một đợt cấp vừa hoặc nặng trong năm trước đã là nhóm E. ABE để khởi trị, không chấm lại mỗi lần tái khám.',
    guide: 'GOLD 2026',
    kw: 'gold copd abe fev1 dot cap ho hap phoi tac nghen',
    inputs: [
      { k:'fev1', t:'num', vi:'FEV₁ sau giãn phế quản (% dự đoán)', en:'Post-BD FEV₁ (% pred)', u:'%' },
      { k:'mmrc', t:'select', vi:'Điểm khó thở mMRC', en:'mMRC Grade', opts:[{v:'0',l:'0'},{v:'1',l:'1'},{v:'2',l:'2'},{v:'3',l:'3'},{v:'4',l:'4'}] },
      { k:'cat', t:'num', vi:'Điểm CAAT, trước đây gọi CAT (0–40)', en:'CAAT Score (formerly CAT)', u:'điểm' },
      { k:'em', t:'num', vi:'Đợt cấp vừa trong 12 tháng qua (dùng corticoid toàn thân và/hoặc kháng sinh)', en:'Moderate exacerbations / year', u:'đợt' },
      { k:'es', t:'num', vi:'Đợt cấp nặng trong 12 tháng qua (đến cấp cứu hoặc nhập viện)', en:'Severe exacerbations / year', u:'đợt' }
    ],
    calc: (s) => {
      const f = +s.fev1;
      const g = f>=80?'GOLD 1 (Nhẹ)':f>=50?'GOLD 2 (TB)':f>=30?'GOLD 3 (Nặng)':'GOLD 4 (Rất nặng)';
      /* GOLD 2026: E từ MỘT đợt cấp vừa hoặc nặng; A/B chỉ khi 0 đợt.
         mMRC và CAAT bất đồng thì CAAT quyết định triệu chứng — lựa chọn
         thiết kế của app, vì GOLD khuyến khích bộ câu hỏi toàn diện. */
      const exac = (+s.em) + (+s.es);
      const symM = +s.mmrc >= 2, symC = +s.cat >= 10;
      const discord = symM !== symC;
      const grp = exac >= 1 ? 'E' : (symC ? 'B' : 'A');
      const lv = grp==='E'?'very-high':grp==='B'?'moderate':'low';
      const tx = grp==='E'?'GOLD 2026 gợi ý khởi trị nhóm E bằng LABA + LAMA, xét thêm ICS theo bạch cầu ái toan máu và bệnh cảnh.':grp==='B'?'GOLD 2026 gợi ý khởi trị nhóm B bằng giãn phế quản kép LABA + LAMA.':'GOLD 2026 gợi ý khởi trị nhóm A bằng một thuốc giãn phế quản.';
      const warnings = [];
      if (discord && exac === 0) warnings.push(`mMRC ${s.mmrc} và CAAT ${s.cat} bất đồng về mức triệu chứng. App để CAAT quyết định (nhóm ${grp}) — đây là lựa chọn thiết kế của app, dựa trên việc GOLD khuyến khích bộ câu hỏi toàn diện hơn một câu khó thở; hãy ghi cả hai số trong hồ sơ.`);
      if (discord && exac >= 1) warnings.push(`mMRC ${s.mmrc} và CAAT ${s.cat} bất đồng, nhưng đợt cấp đã đặt người này vào nhóm E bất kể triệu chứng.`);
      return { val:`Nhóm ${grp}`, unit:g, lv, bVi:`GOLD 2026 ${grp} • ${g}`, warnings,
        vi: tx + ' ABE là phân nhóm khởi trị: đừng chấm lại ABE ở mỗi lần tái khám rồi đổi thuốc theo nhóm mới — theo dõi đi theo triệu chứng và đợt cấp thực tế. Hướng dẫn COPD Bộ Y tế 2023 vẫn dùng ABCD của GOLD 2022, nên hồ sơ theo Bộ Y tế và nhóm này có thể khác tên cho cùng một người.',
        extra: '<strong>Định nghĩa đợt cấp đã dùng:</strong> vừa là corticoid toàn thân và/hoặc kháng sinh, nặng là đến cấp cứu hoặc nhập viện. Chẩn đoán COPD vẫn cần FEV₁/FVC sau giãn phế quản và bối cảnh; ERS/ATS dùng giới hạn dưới bình thường (LLN) thay vì 0,7 cố định, app theo GOLD và ghi rõ bất đồng.',
        en:`GOLD 2026 Group ${grp} (${g}).`, emr:`COPD ${g}, GOLD 2026 nhóm ${grp} (FEV1 ${f}%, mMRC ${s.mmrc}, CAAT ${s.cat}, đợt cấp vừa ${s.em}/nặng ${s.es}).` };
    }
  },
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
      return { val:`mMRC ${g}`, unit:'/ 4', lv:g>=3?'high':g===2?'moderate':'low', bVi:g>=2?'Triệu chứng nhiều (≥2)':'Triệu chứng ít (0–1)', vi:g>=2?'Đây là phía nhiều triệu chứng của trục triệu chứng. Một mình mMRC không cho nhóm GOLD: đợt cấp trong năm trước quyết định E trước, và khi mMRC bất đồng với CAAT, app để CAAT quyết định triệu chứng.':'Phía ít triệu chứng của trục khó thở. Nhóm GOLD vẫn cần CAAT và tiền sử đợt cấp.', en:`mMRC Grade ${g}.`, emr:`mMRC: ${g}/4 điểm.` };
    }
  },
  {
    id: 'cat', spec: 'pulm', short: 'CAAT (trước đây CAT)',
    vi: 'Bộ câu hỏi đánh giá COPD — CAAT (trước đây CAT)',
    en: 'COPD Assessment Test (CAAT, formerly CAT)',
    sub: '8 câu hỏi đánh giá tác động của COPD lên cuộc sống (0–40 điểm; mốc ≥ 10 là triệu chứng nhiều).',
    guide: 'GOLD 2026',
    kw: 'caat cat copd ho dom nang nguc giac ngu',
    inputs: [
      { k:'q1', t:'slider', vi:'1. Ho (0: Không ho ↔ 5: Ho thường xuyên)', min:0, max:5 },
      { k:'q2', t:'slider', vi:'2. Đờm trong phổi (0: Không ↔ 5: Rất nhiều đờm)', min:0, max:5 },
      { k:'q3', t:'slider', vi:'3. Nặng ngực (0: Không ↔ 5: Rất nặng ngực)', min:0, max:5 },
      { k:'q4', t:'slider', vi:'4. Khó thở khi lên dốc/tầng lầu (0: Không ↔ 5: Rất khó thở)', min:0, max:5 },
      { k:'q5', t:'slider', vi:'5. Hạn chế hoạt động ở nhà (0: Không ↔ 5: Rất hạn chế)', min:0, max:5 },
      { k:'q6', t:'slider', vi:'6. Tự tin ra khỏi nhà (0: Yên tâm ↔ 5: Không yên tâm)', min:0, max:5 },
      { k:'q7', t:'slider', vi:'7. Giấc ngủ (0: Ngủ ngon ↔ 5: Không ngủ ngon)', min:0, max:5 },
      { k:'q8', t:'slider', vi:'8. Năng lượng (0: Rất khỏe ↔ 5: Không còn sức lực)', min:0, max:5 }
    ],
    calc: (s) => {
      const sc = ['q1','q2','q3','q4','q5','q6','q7','q8'].reduce((a,k)=>a+(+s[k]),0);
      const lv = sc<10?'low':sc<=20?'moderate':sc<=30?'high':'very-high';
      const bVi = sc<10?'Ảnh hưởng thấp (<10)':sc<=20?'Trung bình (10–20)':sc<=30?'Cao (21–30)':'Rất cao (>30)';
      return { val:sc, unit:'/ 40 điểm', lv, bVi, vi:sc>=10?'CAAT ≥10 là phía nhiều triệu chứng. Nhóm GOLD còn cần tiền sử đợt cấp, vì một đợt cấp vừa hay nặng đã đặt người bệnh vào E bất kể điểm này.':'Gánh nặng triệu chứng thấp hơn (<10); đợt cấp trong năm trước vẫn có thể đặt người bệnh vào nhóm E.', en:`CAAT Score = ${sc}/40.`, emr:`CAAT (trước đây CAT): ${sc}/40 điểm (${bVi}).` };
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
      const caveat = ' Thang không xét giảm oxy máu, bệnh đồng mắc, khả năng uống thuốc hay hoàn cảnh xã hội; người trẻ nặng vẫn có thể điểm thấp. ATS/IDSA 2019 ưu tiên PSI cho quyết định nhập viện khi tính được, trong khi NICE NG250 (2025) vẫn giữ CURB-65.';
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
  {
    id: 'act', spec: 'pulm', short: 'ACT (Kiểm soát Hen)',
    vi: 'Kiểm soát Hen phế quản (ACT)',
    en: 'Asthma Control Test (ACT)',
    sub: '5 câu hỏi đánh giá mức độ kiểm soát hen trong 4 tuần qua (5–25 điểm).',
    guide: 'GINA 2026',
    kw: 'act hen phe quan asthma kiem soat gina',
    inputs: [
      { k:'q1', t:'slider', vi:'1. Hạn chế công việc/học tập (1: Luôn luôn ↔ 5: Không bao giờ)', min:1, max:5 },
      { k:'q2', t:'slider', vi:'2. Tần suất khó thở (1: >1 lần/ngày ↔ 5: Không bao giờ)', min:1, max:5 },
      { k:'q3', t:'slider', vi:'3. Thức giấc ban đêm do hen (1: ≥4 đêm/tuần ↔ 5: Không)', min:1, max:5 },
      { k:'q4', t:'slider', vi:'4. Dùng thuốc cắt cơn (1: ≥3 lần/ngày ↔ 5: Không dùng)', min:1, max:5 },
      { k:'q5', t:'slider', vi:'5. Tự đánh giá kiểm soát (1: Không kiểm soát ↔ 5: Hoàn toàn)', min:1, max:5 }
    ],
    calc: (s) => {
      const sc = ['q1','q2','q3','q4','q5'].reduce((a,k)=>a+(+s[k]),0);
      const lv = sc>=20?'low':sc>=16?'moderate':'very-high';
      const bVi = sc===25?'Kiểm soát hoàn toàn (25)':sc>=20?'Kiểm soát tốt (20–25)':sc>=16?'Chưa kiểm soát tốt (16–19)':'Kiểm soát rất kém (5–15)';
      return { val:sc, unit:'/ 25 điểm', lv, bVi,
        vi:(sc<=15?'Kiểm soát rất kém trong bốn tuần qua. Trước khi nâng bậc, kiểm tra kỹ thuật hít, tuân thủ, yếu tố khởi phát và chẩn đoán — GINA 2026 đặt các bước đó trước thuốc thêm.':sc<=19?'Chưa kiểm soát tốt. Kiểm tra kỹ thuật hít và tuân thủ trước, rồi mới bàn bậc điều trị theo GINA 2026.':'Triệu chứng kiểm soát tốt, nhưng ACT không đo nguy cơ đợt cấp tương lai: đợt cấp cũ, chức năng phổi và dùng thuốc cắt cơn vẫn phải hỏi riêng.'),
        en:`ACT Score = ${sc}/25.`, emr:`ACT (Hen): ${sc}/25 điểm (${bVi}).` };
    }
  },
  {
    id: 'bode', spec: 'pulm', short: 'BODE Index (COPD)',
    vi: 'Chỉ số BODE — Tiên lượng sống còn COPD',
    en: 'BODE Index for COPD Survival',
    sub: 'Tích hợp BMI, FEV₁%, mMRC và Nghiệm pháp đi bộ 6 phút (6MWD).',
    guide: 'GOLD / NEJM',
    kw: 'bode copd 6mwd tien luong song con',
    inputs: [
      { k:'bmi', t:'radio', row2:true, vi:'B — BMI', en:'Body Mass Index', opts:[{v:'0',l:'> 21 (0đ)'},{v:'1',l:'≤ 21 (+1đ)'}] },
      { k:'fev', t:'select', vi:'O — FEV₁ (% dự đoán)', en:'Airflow Obstruction', opts:[{v:'0',l:'≥ 65% (0đ)'},{v:'1',l:'50–64% (+1đ)'},{v:'2',l:'36–49% (+2đ)'},{v:'3',l:'≤ 35% (+3đ)'}] },
      { k:'mm', t:'select', vi:'D — Khó thở (mMRC)', en:'Dyspnea', opts:[{v:'0',l:'0–1 (0đ)'},{v:'1',l:'2 (+1đ)'},{v:'2',l:'3 (+2đ)'},{v:'3',l:'4 (+3đ)'}] },
      { k:'wk', t:'select', vi:'E — Đi bộ 6 phút (6MWD)', en:'6-Minute Walk Distance', opts:[{v:'0',l:'≥ 350 m (0đ)'},{v:'1',l:'250–349 m (+1đ)'},{v:'2',l:'150–249 m (+2đ)'},{v:'3',l:'≤ 149 m (+3đ)'}] }
    ],
    calc: (s) => {
      const sc = (+s.bmi)+(+s.fev)+(+s.mm)+(+s.wk);
      const sv = sc<=2?'80%':sc<=4?'67%':sc<=6?'57%':'18%';
      return { val:sc, unit:'/ 10 điểm', lv:sc<=2?'low':sc<=4?'moderate':sc<=6?'high':'very-high', bVi:sc<=2?'Nhóm I (0–2)':sc<=4?'Nhóm II (3–4)':sc<=6?'Nhóm III (5–6)':'Nhóm IV (7–10)', vi:`Trong đoàn hệ Celli 2004, nhóm này đi kèm sống còn bốn năm khoảng ${sv}. Đó là con số của đoàn hệ trước điều trị hiện đại, hữu ích để thấy gradient chứ không phải tiên lượng cá nhân — app vì thế không đưa phần trăm vào hồ sơ.`, en:`BODE Index = ${sc}/10.`, emr:`BODE Index: ${sc}/10 điểm.` };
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
      const eagM = hasA ? 1.59*a - 2.59 : null, eagMg = hasA ? 28.7*a - 46.7 : null;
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
        lv: (hasG&&g<3.9)?'very-high':'info', bVi:`HbA1c ${a.toFixed(1)}%`,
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
      return { val:main.toFixed(1), unit:'mmol/L', lv:(main<135||main>145)?'high':'low', bVi:useH?'Ưu tiên Hillier (Glu >22.2)':'Công thức Katz', vi:`Katz (+1.6): ${kz.toFixed(1)} mmol/L | Hillier (+2.4): ${hl.toFixed(1)} mmol/L. Số này giúp hiểu trương lực; app không chọn loại dịch hay tốc độ truyền, vì quyết định đó cần huyết động, thẩm thấu, kali, toan kiềm và diễn biến.`, en:`Corrected Na⁺: ${kz.toFixed(1)} (Katz) / ${hl.toFixed(1)} (Hillier) mmol/L.`, emr:`Na+ hiệu chỉnh: ${main.toFixed(1)} mmol/L (Katz ${kz.toFixed(1)}, Hillier ${hl.toFixed(1)}).` };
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
    id: 'corr_ca', spec: 'endo', short: 'Canxi hiệu chỉnh (Albumin)',
    vi: 'Canxi hiệu chỉnh theo Albumin máu',
    en: 'Corrected Calcium for Hypoalbuminemia',
    sub: 'Công cụ học và đối chiếu số cũ. IOF/IFCC/EFLM 2026 khuyên không báo canxi hiệu chỉnh thường quy.',
    guide: 'Payne 1973 · IOF/IFCC/EFLM 2026',
    kw: 'canxi calcium albumin ha canxi tang canxi',
    inputs: [
      { k:'ca', t:'num', vi:'Canxi toàn phần đo được', en:'Measured Total Ca', ut:{si:'mmol/L',cv:'mg/dL',f:4.0} },
      { k:'alb', t:'num', vi:'Albumin máu', en:'Serum Albumin', ut:{si:'g/L',cv:'g/dL',f:0.1} }
    ],
    calc: (s) => {
      const cca = (+s.ca) + 0.02*(40-(+s.alb));
      return { val:cca.toFixed(2), unit:`mmol/L (${(cca*4).toFixed(1)} mg/dL)`, lv:'info', bVi:'Số hiệu chỉnh — không chẩn đoán',
        vi:`Payne cho ${cca.toFixed(2)} mmol/L, nhưng app cố ý không gọi đó là hạ hay tăng canxi: IOF/IFCC/EFLM 2026 khuyên không báo canxi hiệu chỉnh thường quy, vì công thức sai lệch đúng ở những người ta hay dùng nó nhất (bệnh thận mạn, bệnh nặng, rối loạn pH, paraprotein). Khi quyết định phụ thuộc vào canxi, hãy đo canxi ion hóa; canxi toàn phần đo được là ${(+s.ca).toFixed(2)} mmol/L với albumin ${fmtNum(+s.alb)} g/L.`,
        en:`Payne-corrected Ca = ${cca.toFixed(2)} mmol/L (not a diagnosis).`, emr:`Canxi toàn phần ${(+s.ca).toFixed(2)} mmol/L, albumin ${fmtNum(+s.alb)} g/L; số hiệu chỉnh Payne ${cca.toFixed(2)} (chỉ đối chiếu).` };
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
      let sc = 0;
      if (timed) {
        sc = (rt>=3 || c>=353.6) ? 3 : rt>=2 ? 2
           : (rt>=1.5 || (s.when==='48h' && (c-b)>=26.5)) ? 1 : 0;
      }
      if (s.rrt) sc = 3;
      const st = Math.max(sc, +s.uo);
      const warnings = [];
      if (!timed) warnings.push('Chưa rõ thời gian tăng nên app không phân độ theo creatinine: +26,5 µmol/L chỉ là tiêu chí trong 48 giờ, còn tăng 1,5 lần phải đã biết hoặc giả định trong 7 ngày. Creatinine cao mạn tính không tự thành AKI độ 3.');
      if (timed && c>=353.6 && rt<1.5) warnings.push('Creatinine từ 353,6 µmol/L (4,0 mg/dL) là mốc độ 3 khi tăng tới mức đó trong bối cảnh cấp; đối chiếu diễn biến nếu nền vốn đã cao.');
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
      const def = (+s.wt)*(+s.g)*(((+s.na)/(+s.tg))-1);
      return { val:def.toFixed(2), unit:'Lít nước tự do', lv:'info', bVi:`Thiếu ~${def.toFixed(1)} L (chưa gồm mất đang tiếp diễn)`,
        vi: s.when==='acute'
          ? 'Tăng natri cấp chắc chắn trong 24–48 giờ là tình huống khác: não chưa kịp thích nghi, nên trần hạ chậm của thể mạn không tự động áp dụng, và app không tự đưa một tốc độ duy nhất. Việc này cần giám sát chuyên khoa, đo natri lặp lại vài giờ một lần và xử trí nguyên nhân (đái tháo đường nhạt, mất nước, nạp natri).'
          : 'Mạn hoặc không rõ thời gian thì giữ trần thận trọng: hạ không quá khoảng 8–10 mmol/L trong 24 giờ, bù trải nhiều ngày và đo natri lặp lại để chỉnh, vì phù não do hạ nhanh là nguy cơ chính. Con số trên không gồm mất nước đang tiếp diễn, natri trong dịch đang truyền hay thay đổi glucose.',
        en:`Free Water Deficit = ${def.toFixed(2)} L.`, emr:`Thiếu hụt nước tự do: ${def.toFixed(2)} L (Na+ ${s.na} -> ${s.tg} mmol/L, ${s.when==='acute'?'cấp':'mạn/không rõ'}).` };
    }
  },
  {
    id: 'kfre', spec: 'nephro', short: 'KFRE (Nguy cơ suy thận)',
    vi: 'KFRE — Nguy cơ tiến triển suy thận 2 & 5 năm',
    en: 'Kidney Failure Risk Equation (Tangri, 4-variable)',
    sub: 'Ước tính nguy cơ cần điều trị thay thế thận (lọc máu/ghép) trong 2 và 5 năm ở bệnh thận mạn G3–G5, từ tuổi, giới, eGFR và uACR.',
    guide: 'Tangri / KDIGO 2024',
    kw: 'kfre kidney failure risk tangri suy than loc mau ghep than ckd',
    inputs: [
      { k:'age', t:'num', vi:'Tuổi', en:'Age', u:'tuổi' },
      { k:'sex', t:'radio', row2:true, vi:'Giới tính', en:'Sex', opts:[{v:'male',l:'Nam'},{v:'female',l:'Nữ'}] },
      { k:'egfr', t:'num', vi:'eGFR (CKD-EPI 2021)', en:'eGFR', u:'mL/min/1.73m²' },
      { k:'uacr', t:'num', vi:'uACR (Albumin/Creatinine niệu)', en:'Urine ACR', ut:{si:'mg/mmol',cv:'mg/g',f:8.84} }
    ],
    calc: (s) => {
      const age=+s.age, egfr=+s.egfr, male=s.sex!=='female';
      const acrMgG = (+s.uacr)*8.84;
      const lp = -0.2201*((age/10)-7.036) + 0.2467*((male?1:0)-0.5642) - 0.5567*((egfr/5)-7.222) + 0.4510*(Math.log(acrMgG)-5.137);
      const r2 = (1-Math.pow(0.9832, Math.exp(lp)))*100;
      const r5 = (1-Math.pow(0.9365, Math.exp(lp)))*100;
      /* Mốc hành động KDIGO 2024, thay dải 3/10/20% tự đặt của bản trước:
         5 năm 3-5% có thể chuyển thận học, 2 năm >10% đa ngành,
         2 năm >40% giáo dục và chuẩn bị thay thế/đường mạch/ghép. */
      const lv = r2>40?'very-high':r2>10?'high':r5>=3?'moderate':'low';
      const bVi = r2>40?'2 năm >40% — chuẩn bị thay thế thận':r2>10?'2 năm >10% — chăm sóc đa ngành':r5>=3?'5 năm đạt vùng chuyển thận học':'Dưới các mốc KDIGO 2024';
      const act = r2>40?'Trên mốc 40% hai năm: KDIGO 2024 hướng tới giáo dục về thay thế thận và chuẩn bị đường mạch, lọc màng bụng hay ghép, theo lựa chọn của người bệnh.'
        : r2>10?'Trên mốc 10% hai năm: cân nhắc chăm sóc đa ngành theo KDIGO 2024, và bảo tồn tĩnh mạch tay từ bây giờ.'
        : r5>5?'Nguy cơ năm năm đã qua vùng 3–5% mà KDIGO 2024 gợi ý có thể dùng để chuyển thận học.'
        : r5>=3?'Nguy cơ năm năm nằm trong vùng 3–5% mà KDIGO 2024 gợi ý có thể dùng để chuyển thận học; ngưỡng cụ thể tùy hệ thống cơ sở.'
        : 'Dưới các mốc hành động KDIGO 2024; vẫn theo dõi theo ô KDIGO G–A vì KFRE không nhìn thấy nguyên nhân hay tốc độ mất eGFR gần đây.';
      return { val:r2.toFixed(1)+'%', unit:'KFRE 2 năm', lv, bVi,
        vi:`Nguy cơ suy thận cần thay thế thận: ${r2.toFixed(1)}% trong 2 năm và ${r5.toFixed(1)}% trong 5 năm. ${act} Không mốc nào là lệnh lọc máu: bắt đầu thay thế thận dựa trên triệu chứng, biến chứng và lựa chọn của người bệnh.`,
        en:`KFRE: 2-year risk ${r2.toFixed(1)}%, 5-year risk ${r5.toFixed(1)}% (Tangri 4-variable).`,
        extra:`<strong>KFRE 5 năm:</strong> ${r5.toFixed(1)}% &nbsp;|&nbsp; <strong>uACR quy đổi:</strong> ${Math.round(acrMgG)} mg/g<br><strong>Mốc KDIGO 2024:</strong> 5 năm 3–5% có thể chuyển thận học · 2 năm &gt;10% đa ngành · 2 năm &gt;40% giáo dục và chuẩn bị thay thế, đường mạch, ghép.`,
        emr:`KFRE: 2 năm ${r2.toFixed(1)}%, 5 năm ${r5.toFixed(1)}% (${bVi}).` };
    }
  }
];
/* ============================================================================
   HỒI SỨC – CẤP CỨU NỘI: NEWS2, qSOFA, SOFA, khí máu động mạch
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

function sofaPoints(s) {
  const pf = +s.pao2 / (+s.fio2 / 100);
  const support = s.support === '1';
  const resp = pf >= 400 ? 0 : pf >= 300 ? 1 : pf >= 200 ? 2 : !support ? 2 : pf >= 100 ? 3 : 4;
  const plt = +s.plt;
  const coag = plt >= 150 ? 0 : plt >= 100 ? 1 : plt >= 50 ? 2 : plt >= 20 ? 3 : 4;
  const bil = +s.bil; // µmol/L
  const liver = bil < 20 ? 0 : bil < 33 ? 1 : bil < 102 ? 2 : bil <= 204 ? 3 : 4;
  // Tim mạch: mức cao nhất trong các thuốc đang dùng; MAP chỉ quyết định 0/1
  let cardio = +s.mapv >= 70 ? 0 : 1;
  const drugNotes = [];
  if (s.dopa != null && s.dopa !== '') {
    const d = +s.dopa;
    cardio = Math.max(cardio, d <= 5 ? 2 : d <= 15 ? 3 : 4);
    drugNotes.push(`dopamin ${fmtNum(d)} µg/kg/phút`);
  }
  if (s.dobu) { cardio = Math.max(cardio, 2); drugNotes.push('dobutamin (bất kỳ liều)'); }
  for (const [k, name] of [['epi', 'epinephrin'], ['norepi', 'norepinephrin']]) {
    if (s[k] != null && s[k] !== '') {
      const d = +s[k];
      cardio = Math.max(cardio, d <= 0.1 ? 3 : 4);
      drugNotes.push(`${name} ${fmtNum(d, 3)} µg/kg/phút`);
    }
  }
  const g = +s.gcs;
  const neuro = g >= 15 ? 0 : g >= 13 ? 1 : g >= 10 ? 2 : g >= 6 ? 3 : 4;
  const cr = +s.cr; // µmol/L
  let renal = cr < 110 ? 0 : cr < 171 ? 1 : cr < 300 ? 2 : cr <= 440 ? 3 : 4;
  let urinePts = null;
  if (s.uo != null && s.uo !== '') {
    urinePts = +s.uo < 200 ? 4 : +s.uo < 500 ? 3 : 0;
    renal = Math.max(renal, urinePts);
  }
  return { pf, resp, coag, liver, cardio, neuro, renal, urinePts, drugNotes };
}

/* ---- Khí máu động mạch -----------------------------------------------------
   Quy ước hiển thị: toan/kiềm máu theo pH 7,35/7,45; thành phần bất thường
   khi HCO3- <22 hoặc >26, PaCO2 <35 hoặc >45 (khoảng tại giường). Công thức
   bù trừ theo Berend 2014. Dung sai ±2 mmol/L quanh dự đoán hô hấp cấp và
   dung sai nhất quán 10% là lựa chọn kỹ thuật, ghi rõ trong phần cách tính. */
function abgCompensation(kind, paco2, hco3) {
  if (kind === 'metAcid') {
    const exp = 1.5 * hco3 + 8;
    return { label: `Winter: PaCO₂ kỳ vọng ${fmtNum(exp, 1)} ± 2 mmHg (${fmtNum(exp - 2, 1)}–${fmtNum(exp + 2, 1)})`,
      fit: paco2 > exp + 2 ? 'high' : paco2 < exp - 2 ? 'low' : 'ok', exp };
  }
  if (kind === 'metAlk') {
    const exp = 40 + 0.7 * (hco3 - 24);
    return { label: `PaCO₂ kỳ vọng 40 + 0,7×(HCO₃⁻−24) = ${fmtNum(exp, 1)} ± 2 mmHg`,
      fit: paco2 > exp + 2 ? 'high' : paco2 < exp - 2 ? 'low' : 'ok', exp };
  }
  if (kind === 'respAcid') {
    const d = (paco2 - 40) / 10;
    const acute = 24 + d, lo = 24 + 4 * d, hi = 24 + 5 * d;
    const fit = hco3 < acute - 2 ? 'metAcid' : hco3 <= acute + 2 ? 'acute'
      : hco3 < lo - 1 ? 'partial' : hco3 <= hi + 1 ? 'chronic' : 'metAlk';
    return { label: `HCO₃⁻ kỳ vọng: cấp ≈ ${fmtNum(acute, 1)} mmol/L (+1 mỗi 10 mmHg); mạn ${fmtNum(lo, 1)}–${fmtNum(hi, 1)} (+4–5 mỗi 10 mmHg)`, fit, acute, lo, hi };
  }
  const d = (40 - paco2) / 10;
  const acute = 24 - 2 * d, lo = 24 - 5 * d, hi = 24 - 4 * d;
  const fit = hco3 > acute + 2 ? 'metAlk' : hco3 >= acute - 2 ? 'acute'
    : hco3 > hi + 1 ? 'partial' : hco3 >= lo - 1 ? 'chronic' : 'metAcid';
  return { label: `HCO₃⁻ kỳ vọng: cấp ≈ ${fmtNum(acute, 1)} mmol/L (−2 mỗi 10 mmHg); mạn ${fmtNum(lo, 1)}–${fmtNum(hi, 1)} (−4–5 mỗi 10 mmHg)`, fit, acute, lo, hi };
}

function interpretABG(s) {
  const ph = +s.ph, paco2 = +s.paco2, hco3 = +s.hco3;
  const notes = [], warnings = [];
  // Bước 0: nhất quán nội tại
  const hCalc = 24 * paco2 / hco3, hPh = Math.pow(10, 9 - ph);
  const inconsistent = Math.abs(hCalc - hPh) / hPh > 0.10;
  if (inconsistent) {
    return { inconsistent: true, hCalc, hPh,
      headline: 'Số liệu không nhất quán',
      detail: `[H⁺] tính từ PaCO₂/HCO₃⁻ là ${fmtNum(hCalc, 0)} nmol/L, trong khi pH ${ph.toFixed(2)} tương đương ${fmtNum(hPh, 0)} nmol/L — lệch quá 10%. Kiểm tra lỗi gõ và đơn vị (mmHg hay kPa) trước khi phiên giải; app không kết luận trên số liệu mâu thuẫn. Lưu ý máy khí máu thường tự tính HCO₃⁻ từ pH và PaCO₂, nên kiểm tra này chủ yếu bắt lỗi nhập tay hoặc HCO₃⁻ lấy từ huyết thanh độc lập.`,
      notes, warnings };
  }
  // Anion gap trước, vì nó quyết định nhiều nhánh pH bình thường
  let ag = null, agCorr = null, agHigh = false;
  const agCenter = (s.agc != null && s.agc !== '') ? +s.agc : 12;
  if (s.na != null && s.na !== '' && s.cl != null && s.cl !== '') {
    ag = +s.na - (+s.cl + hco3);
    agCorr = (s.alb != null && s.alb !== '') ? ag + 0.25 * (40 - +s.alb) : ag;
    agHigh = agCorr > agCenter + 4;
    notes.push(`Anion gap (không kali) = ${fmtNum(ag, 1)} mmol/L${agCorr !== ag ? `, hiệu chỉnh albumin = ${fmtNum(agCorr, 1)}` : ''} (tâm phòng xét nghiệm đang dùng: ${fmtNum(agCenter)}; hãy đặt lại theo máy của bạn nếu khác).`);
  } else {
    notes.push('Chưa có Na⁺/Cl⁻ nên chưa tính anion gap — một toan tăng anion gap ẩn có thể bị bỏ sót, nhất là khi pH gần bình thường.');
  }

  const acidemia = ph < 7.35, alkalemia = ph > 7.45;
  const hLow = hco3 < 22, hHigh = hco3 > 26, cLow = paco2 < 35, cHigh = paco2 > 45;
  let headline = '', detail = '';

  const metAcidText = () => {
    const c = abgCompensation('metAcid', paco2, hco3);
    notes.push(c.label + '. Bù hô hấp cần 12–24 giờ; toan mới vài giờ có thể chưa bù đủ mà không phải rối loạn hỗn hợp.');
    if (c.fit === 'high') return ['Toan chuyển hóa + toan hô hấp', `HCO₃⁻ giảm gây toan máu, nhưng PaCO₂ ${fmtNum(paco2)} mmHg cao hơn khoảng Winter — có thêm toan hô hấp (giảm thông khí so với nhu cầu bù). Một PaCO₂ "bình thường" trong toan chuyển hóa nặng là dấu hiệu nguy hiểm, không phải yên tâm.`];
    if (c.fit === 'low') return ['Toan chuyển hóa + kiềm hô hấp', `PaCO₂ ${fmtNum(paco2)} mmHg thấp hơn khoảng Winter — tăng thông khí vượt mức bù, gợi ý thêm kiềm hô hấp (đau, sốt, nhiễm khuẩn huyết, suy gan, thai kỳ...).`];
    return ['Toan chuyển hóa, bù hô hấp thích hợp', 'PaCO₂ nằm trong khoảng Winter: đáp ứng hô hấp phù hợp với một rối loạn chuyển hóa đơn thuần về mặt thông khí.'];
  };
  const metAlkText = () => {
    const c = abgCompensation('metAlk', paco2, hco3);
    notes.push(c.label + '. Đây là quy tắc bù kém dự đoán nhất; giảm thông khí bù bị giới hạn bởi giảm oxy máu.');
    if (c.fit === 'high') return ['Kiềm chuyển hóa + toan hô hấp', `PaCO₂ ${fmtNum(paco2)} mmHg cao hơn mức bù kỳ vọng — có thêm giảm thông khí nguyên phát.`];
    if (c.fit === 'low') return ['Kiềm chuyển hóa + kiềm hô hấp', `PaCO₂ ${fmtNum(paco2)} mmHg thấp hơn mức bù kỳ vọng — có thêm tăng thông khí nguyên phát.`];
    return ['Kiềm chuyển hóa, bù thích hợp', 'PaCO₂ nằm trong khoảng bù kỳ vọng của kiềm chuyển hóa đơn thuần.'];
  };
  const respText = (kind) => {
    const c = abgCompensation(kind, paco2, hco3);
    notes.push(c.label + '. Bù thận cần 2–5 ngày.');
    const acid = kind === 'respAcid';
    const name = acid ? 'Toan hô hấp' : 'Kiềm hô hấp';
    if (c.fit === 'acute') return [`${name} cấp`, `HCO₃⁻ ${fmtNum(hco3)} khớp dự đoán cấp (đệm tức thì), chưa có bù thận có ý nghĩa.`];
    if (c.fit === 'chronic') return [`${name} mạn đã bù`, `HCO₃⁻ ${fmtNum(hco3)} nằm trong khoảng mạn: thận đã bù gần đủ, rối loạn đã kéo dài nhiều ngày.`];
    if (c.fit === 'partial') return [`${name}, bù một phần`, 'HCO₃⁻ nằm giữa dự đoán cấp và mạn: hoặc đang bù dở, hoặc cấp trên nền mạn. Một khí máu đơn độc không phân biệt được — cần diễn biến và khí máu cũ.'];
    if (c.fit === 'metAcid') return [`${name} + toan chuyển hóa`, `HCO₃⁻ ${fmtNum(hco3)} thấp hơn cả dự đoán cấp — có thêm toan chuyển hóa đi kèm.`];
    return [`${name} + kiềm chuyển hóa`, `HCO₃⁻ ${fmtNum(hco3)} cao hơn khoảng mạn — có thêm kiềm chuyển hóa đi kèm (nôn, lợi tiểu, hạ kali...).`];
  };

  if (!hLow && !hHigh && !cLow && !cHigh && !acidemia && !alkalemia) {
    if (agHigh) {
      headline = 'Anion gap cao dù pH và HCO₃⁻ bình thường';
      detail = 'Có rối loạn ẩn: anion gap cao với HCO₃⁻ không giảm chứng tỏ một toan tăng anion gap đang bị quá trình nâng HCO₃⁻ (kiềm chuyển hóa hoặc bù mạn hô hấp) che lấp. Không kết luận khí máu bình thường.';
    } else {
      headline = 'Trong khoảng tham chiếu';
      detail = `pH, PaCO₂ và HCO₃⁻ đều trong khoảng tại giường${ag === null ? ' (nhưng chưa có điện giải để loại trừ anion gap cao)' : ' và anion gap không cao'}.`;
    }
  } else if (hLow && cHigh) {
    headline = 'Toan chuyển hóa + toan hô hấp';
    detail = 'Cả HCO₃⁻ giảm lẫn PaCO₂ tăng đều đẩy pH xuống: hai quá trình toan cùng lúc, không phải bù trừ (bù trừ luôn đi cùng chiều với rối loạn nguyên phát).';
    notes.push(abgCompensation('metAcid', paco2, hco3).label + '.');
  } else if (hHigh && cLow) {
    headline = 'Kiềm chuyển hóa + kiềm hô hấp';
    detail = 'Cả HCO₃⁻ tăng lẫn PaCO₂ giảm đều đẩy pH lên: hai quá trình kiềm cùng lúc, không phải bù trừ.';
    notes.push(abgCompensation('metAlk', paco2, hco3).label + '.');
  } else if (acidemia) {
    if (hLow || (!cHigh && hco3 < 24)) [headline, detail] = metAcidText();
    else [headline, detail] = respText('respAcid');
  } else if (alkalemia) {
    if (hHigh || (!cLow && hco3 > 24)) [headline, detail] = metAlkText();
    else [headline, detail] = respText('respAlk');
  } else if (cHigh && hHigh) {
    // pH bình thường, cả hai tăng: toan hô hấp mạn đã bù hay kiềm chuyển hóa đã bù
    const r = abgCompensation('respAcid', paco2, hco3), m = abgCompensation('metAlk', paco2, hco3);
    notes.push(r.label + '.'); notes.push(m.label + '.');
    const respFit = r.fit === 'chronic' || r.fit === 'partial';
    const metFit = m.fit === 'ok';
    if (respFit && !metFit) [headline, detail] = ['Phù hợp toan hô hấp mạn đã bù', 'pH bình thường nhưng PaCO₂ và HCO₃⁻ cùng tăng — không phải khí máu bình thường. HCO₃⁻ khớp bù thận mạn hơn là kiềm chuyển hóa đơn thuần.'];
    else if (metFit && !respFit) [headline, detail] = ['Phù hợp kiềm chuyển hóa đã bù', 'pH bình thường nhưng PaCO₂ và HCO₃⁻ cùng tăng — không phải khí máu bình thường. PaCO₂ khớp mức giảm thông khí bù của kiềm chuyển hóa.'];
    else {
      headline = 'PaCO₂ và HCO₃⁻ cùng tăng, pH bình thường';
      detail = `Cả hai giả thuyết đều có thể: toan hô hấp mạn đã bù (COPD giữ CO₂) hoặc kiềm chuyển hóa đã bù (nôn, lợi tiểu), hoặc cả hai. pH ${ph < 7.40 ? 'ở phía toan của 7,40, gợi ý yếu về phía hô hấp' : ph > 7.40 ? 'ở phía kiềm của 7,40, gợi ý yếu về phía chuyển hóa' : 'đúng 7,40 nên không gợi ý phía nào'} — cần bệnh cảnh để phân biệt, vì bù trừ đơn thuần hiếm khi đưa pH về đúng bình thường.`;
    }
  } else if (cLow && hLow) {
    if (agHigh) {
      [headline, detail] = metAcidText();
      detail += ' Anion gap cao xác nhận có toan chuyển hóa dù pH còn trong khoảng.';
    } else {
      const r = abgCompensation('respAlk', paco2, hco3), m = abgCompensation('metAcid', paco2, hco3);
      notes.push(r.label + '.'); notes.push(m.label + '.');
      if ((r.fit === 'chronic' || r.fit === 'partial') && m.fit !== 'ok') {
        headline = 'Phù hợp kiềm hô hấp mạn đã bù';
        detail = 'HCO₃⁻ khớp khoảng bù mạn của kiềm hô hấp và anion gap không cao. Kiềm hô hấp mạn là rối loạn duy nhất được chấp nhận rộng rãi là có thể đưa pH về bình thường; vẫn đối chiếu bệnh cảnh với toan chuyển hóa anion gap bình thường đã bù.';
      } else if (m.fit === 'ok' && r.fit !== 'chronic') {
        [headline, detail] = ['Phù hợp toan chuyển hóa đã bù', 'PaCO₂ nằm trong khoảng Winter. pH bình thường không loại trừ toan chuyển hóa khi HCO₃⁻ còn thấp.'];
      } else {
        headline = 'PaCO₂ và HCO₃⁻ cùng giảm, pH bình thường';
        detail = 'Có thể là kiềm hô hấp mạn đã bù hoặc toan chuyển hóa đã bù (hoặc cả hai). Anion gap và bệnh cảnh quyết định; một khí máu đơn độc không chốt được.';
      }
    }
  } else {
    // Bất thường nhẹ một thành phần, pH bình thường
    if (hLow) [headline, detail] = metAcidText();
    else if (hHigh) [headline, detail] = metAlkText();
    else if (cHigh) [headline, detail] = respText('respAcid');
    else [headline, detail] = respText('respAlk');
    detail += ' pH còn trong khoảng tham chiếu, nhưng thành phần bất thường nghĩa là vẫn có rối loạn.';
  }

  // Delta — chỉ khi anion gap cao
  if (agHigh) {
    const dAG = agCorr - agCenter, dH = 24 - hco3;
    if (hco3 >= 24) {
      notes.push(`Anion gap cao (ΔAG ${fmtNum(dAG, 1)}) mà HCO₃⁻ không giảm: chắc chắn có quá trình nâng HCO₃⁻ đi kèm (kiềm chuyển hóa hoặc bù mạn hô hấp). App không tính delta ratio ở đây vì mẫu số bằng 0 hoặc âm.`);
      if (!/kiềm chuyển hóa|ẩn/.test(headline)) warnings.push('Anion gap cao không được giải thích hết bởi rối loạn chính ở trên — tìm toan tăng anion gap đi kèm (lactic, ceton, suy thận, ngộ độc).');
    } else {
      const gap = dAG - dH, ratio = dH > 0 ? dAG / dH : null;
      let read = '';
      if (gap > 5) read = 'delta gap > +5 gợi ý thêm kiềm chuyển hóa (hoặc nền HCO₃⁻ cao từ trước)';
      else if (gap < -5) read = 'delta gap < −5 gợi ý thêm toan anion gap bình thường (tăng clo)';
      else read = 'delta gap trong ±5, phù hợp toan tăng anion gap là quá trình chuyển hóa chính';
      let ratioText = '';
      if (ratio !== null && dH >= 3) {
        const band = ratio < 0.4 ? 'toan tăng clo là chính' : ratio <= 0.8 ? 'hỗn hợp tăng AG + tăng clo (suy thận thường ở đây)'
          : ratio <= 2 ? 'toan tăng AG đơn thuần (ceton gần 1, lactic khoảng 1,6)' : 'toan tăng AG + kiềm chuyển hóa, hoặc nền HCO₃⁻ cao';
        ratioText = ` Delta ratio = ${fmtNum(ratio, 2)} (${band}, theo Rastegar — gợi ý sàng lọc, không phải phân loại cứng).`;
      } else if (dH < 3) {
        ratioText = ' HCO₃⁻ chỉ giảm rất ít nên delta ratio không ổn định; app chỉ dùng delta gap.';
      }
      notes.push(`Delta gap = ΔAG (${fmtNum(dAG, 1)}) − ΔHCO₃⁻ (${fmtNum(dH, 1)}) = ${gap >= 0 ? '+' : ''}${fmtNum(gap, 1)}: ${read}.${ratioText} Ở toan lactic quan hệ gần 0,6×ΔAG hơn 1:1, nên đọc dè dặt khi gần ranh giới.`);
      if (gap > 5 && !/kiềm chuyển hóa/.test(headline)) {
        headline += ' + kiềm chuyển hóa ẩn';
        warnings.push('Delta gap cho thấy một kiềm chuyển hóa đi kèm đang che một phần toan tăng anion gap — kinh điển là nôn kèm nhiễm toan ceton hoặc lactic. Đừng dừng ở công thức Winter.');
      }
      if (gap < -5) warnings.push('Delta gap gợi ý thêm toan tăng clo (tiêu chảy, truyền NaCl 0,9% nhiều, toan ống thận).');
    }
  }

  // A–a gradient
  let aa = null;
  if (s.pao2 != null && s.pao2 !== '' && s.fio2 != null && s.fio2 !== '') {
    const fio2 = +s.fio2 / 100;
    const pAO2 = fio2 * 713 - paco2 / 0.8;
    aa = pAO2 - +s.pao2;
    if (aa < 0) {
      warnings.push(`Chênh lệch A–a âm (${fmtNum(aa, 1)} mmHg) là không sinh lý — kiểm tra lại FiO₂ và số đã nhập.`);
    } else if (+s.fio2 <= 21) {
      const exp = (s.age != null && s.age !== '') ? +s.age / 4 + 4 : null;
      notes.push(`A–a = ${fmtNum(aa, 1)} mmHg khi thở khí trời${exp !== null ? ` (kỳ vọng theo tuổi ≈ tuổi/4 + 4 = ${fmtNum(exp, 1)})` : ''}. ${exp !== null && aa > exp + 5 ? 'Tăng rõ: hướng tới bất tương hợp V/Q, shunt hoặc rối loạn khuếch tán.' : 'A–a bình thường ở người giảm oxy hướng tới giảm thông khí đơn thuần.'} Giả định mực nước biển, RQ 0,8.`);
    } else {
      notes.push(`A–a = ${fmtNum(aa, 1)} mmHg ở FiO₂ ${fmtNum(+s.fio2)}%. Trên oxy bổ sung, A–a bình thường tự nó rộng ra nên app không gắn nhãn bình thường/bất thường — dùng tỷ số PaO₂/FiO₂ (${fmtNum(+s.pao2 / fio2, 0)} mmHg) thay thế.`);
    }
  }
  return { inconsistent: false, headline, detail, notes, warnings, ag, agCorr, aa };
}

const ICU_CALCULATORS = [
  {
    id: 'news2', spec: 'icu', short: 'NEWS2',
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
    id: 'qsofa', spec: 'icu', short: 'qSOFA',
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
          ? 'Ở người nghi nhiễm khuẩn, qSOFA ≥ 2 xác định nhóm nhiều khả năng có kết cục xấu. Đánh giá suy cơ quan bằng SOFA gốc cho định nghĩa Sepsis-3, SOFA-2 để mô tả, kèm lactate và đổ đầy mao mạch; không chờ đủ tiêu chí mới điều trị nếu lâm sàng nghi ngờ. qSOFA không phải định nghĩa nhiễm khuẩn huyết.'
          : 'qSOFA < 2 không loại trừ nhiễm khuẩn huyết. Độ nhạy ngoài ICU chỉ khoảng 51% trong phân tích gộp, và Surviving Sepsis Campaign 2026 dùng NEWS2 thay cho qSOFA đơn độc để sàng lọc. Nếu lâm sàng nghi ngờ, đánh giá đầy đủ bất kể điểm này.',
        en: `qSOFA = ${total}/3.`,
        emr: `qSOFA: ${total}/3 điểm.` };
    },
    info: {
      use: 'Lời nhắc tiên lượng nhanh tại giường ở người lớn nghi nhiễm khuẩn ngoài ICU, khi chưa có xét nghiệm.',
      limits: 'Độ nhạy thấp: bỏ sót khoảng một nửa số người ngoài ICU sau đó tử vong. SSC 2026 không dùng qSOFA đơn độc để sàng lọc nhiễm khuẩn huyết mà ưu tiên NEWS2; qSOFA còn lại là lời nhắc tiên lượng khi chưa có xét nghiệm. Định nghĩa nhiễm khuẩn huyết của Sepsis-3 là tăng SOFA ≥ 2 so với nền ở người nghi hoặc có nhiễm khuẩn.',
      how: 'Mỗi tiêu chí 1 điểm: nhịp thở ≥ 22/phút, thay đổi ý thức (bất kỳ GCS < 15 — nhóm đồng thuận chủ ý đơn giản hóa từ GCS ≤ 13 của mô hình gốc), huyết áp tâm thu ≤ 100 mmHg.',
      source: 'Singer M và cộng sự. The Third International Consensus Definitions for Sepsis and Septic Shock (Sepsis-3). JAMA. 2016;315(8):801–810; Surviving Sepsis Campaign 2026 (NEWS2 thay qSOFA đơn độc để sàng lọc; không đuổi lactate về bình thường bằng dịch; đổ đầy mao mạch là một dấu hiệu tưới máu tại giường)',
      doi: '10.1001/jama.2016.0287'
    }
  },
  {
    id: 'sofa', spec: 'icu', short: 'SOFA (gốc 1996)',
    vi: 'SOFA — Rối loạn chức năng sáu cơ quan',
    en: 'Sequential Organ Failure Assessment',
    sub: 'Sáu hệ cơ quan, mỗi hệ 0–4. Dùng giá trị xấu nhất trong khoảng đánh giá; thuốc adrenergic tính khi đã dùng ít nhất 1 giờ.',
    guide: 'Vincent 1996 / Sepsis-3',
    kw: 'sofa suy co quan nhiem khuan huyet van mach norepinephrin thong khi tieu cau bilirubin',
    inputs: [
      { k: 'pao2', t: 'num', vi: '1. Hô hấp — PaO₂', en: 'PaO₂', ut: { si: 'mmHg', cv: 'kPa', f: 0.133322 }, r: { phys: [10, 700] } },
      { k: 'fio2', t: 'num', vi: 'FiO₂ (21–100)', en: 'FiO₂ (%)', u: '%', r: { phys: [21, 100] } },
      { k: 'support', t: 'radio', row2: true, vi: 'Có hỗ trợ hô hấp?', en: 'Respiratory support? (điểm 3–4 chỉ khi có)', opts: [{ v: '0', l: 'Không' }, { v: '1', l: 'Có (thông khí xâm nhập/không xâm nhập)' }] },
      { k: 'plt', t: 'num', vi: '2. Đông máu — Tiểu cầu', en: 'Platelets', u: '×10⁹/L', r: { phys: [0, 2000] } },
      { k: 'bil', t: 'num', vi: '3. Gan — Bilirubin toàn phần', en: 'Bilirubin', ut: { si: 'µmol/L', cv: 'mg/dL', f: 1 / 17.1 }, r: { phys: [0, 1500] } },
      { k: 'mapv', t: 'num', vi: '4. Tim mạch — Huyết áp trung bình (MAP)', en: 'Mean arterial pressure', u: 'mmHg', r: { phys: [10, 250] } },
      { k: 'norepi', t: 'num', opt: true, vi: 'Norepinephrin (bỏ trống nếu không dùng)', en: 'Norepinephrine', u: 'µg/kg/phút', r: { phys: [0, 5] } },
      { k: 'epi', t: 'num', opt: true, vi: 'Epinephrin (bỏ trống nếu không dùng)', en: 'Epinephrine', u: 'µg/kg/phút', r: { phys: [0, 5] } },
      { k: 'dopa', t: 'num', opt: true, vi: 'Dopamin (bỏ trống nếu không dùng)', en: 'Dopamine', u: 'µg/kg/phút', r: { phys: [0, 60] } },
      { k: 'dobu', t: 'chk', pts: '2đ tim mạch', vi: 'Đang dùng dobutamin (bất kỳ liều)', en: 'Dobutamine, any dose' },
      { k: 'gcs', t: 'num', vi: '5. Thần kinh — GCS', en: 'Glasgow Coma Scale', u: 'điểm', r: { phys: [3, 15] },
        hint: 'Người an thần/đặt nội khí quản: dùng GCS ước tính trước an thần nếu biết. SOFA gốc không có công thức hiệu chỉnh.' },
      { k: 'cr', t: 'num', vi: '6. Thận — Creatinine', en: 'Creatinine', ut: { si: 'µmol/L', cv: 'mg/dL', f: 1 / 88.4 }, r: { phys: [10, 3000] } },
      { k: 'uo', t: 'num', opt: true, vi: 'Nước tiểu 24 giờ (nếu biết)', en: 'Urine output', u: 'mL/ngày', r: { phys: [0, 15000] } },
      { k: 'base', t: 'num', opt: true, vi: 'SOFA nền trước đợt này (nếu biết)', en: 'Baseline SOFA', u: 'điểm', r: { phys: [0, 24] },
        hint: 'Sepsis-3 giả định nền 0 chỉ khi không biết có rối loạn cơ quan từ trước.' }
    ],
    calc: (s) => {
      const p = sofaPoints(s);
      const total = p.resp + p.coag + p.liver + p.cardio + p.neuro + p.renal;
      const hasBase = s.base != null && s.base !== '';
      const delta = hasBase ? total - +s.base : null;
      const warnings = [];
      if (p.pf < 200 && s.support !== '1') warnings.push('PaO₂/FiO₂ dưới 200 nhưng chưa ghi hỗ trợ hô hấp, nên điểm hô hấp bị trần ở 2 theo bảng gốc. Nếu người bệnh đang thông khí, chọn lại "có hỗ trợ hô hấp".');
      return { val: total, unit: '/ 24 điểm',
        lv: 'info', /* không có dải màu tổng 2/7/12 nào trong bảng gốc, nên app bỏ màu tự tạo */
        bVi: delta !== null ? `ΔSOFA ${delta >= 0 ? '+' : ''}${delta} so với nền` : 'Chưa có SOFA nền',
        parts: [[`Hô hấp (P/F ${fmtNum(p.pf, 0)} mmHg${s.support === '1' ? ', có hỗ trợ' : ', không hỗ trợ'})`, p.resp + 'đ'],
          ['Đông máu (tiểu cầu)', p.coag + 'đ'], ['Gan (bilirubin)', p.liver + 'đ'],
          [`Tim mạch${p.drugNotes.length ? ' (' + p.drugNotes.join(', ') + ')' : ' (MAP)'}`, p.cardio + 'đ'],
          ['Thần kinh (GCS)', p.neuro + 'đ'],
          [`Thận${p.urinePts !== null && p.urinePts > 0 ? ' (nước tiểu quyết định nếu cao hơn)' : ''}`, p.renal + 'đ']],
        vi: (delta !== null
          ? (delta >= 2 ? `Tăng ${delta} điểm so với nền: đạt tiêu chí rối loạn chức năng cơ quan của Sepsis-3 nếu có nghi ngờ hoặc xác định nhiễm khuẩn.`
            : `Tăng ${delta} điểm so với nền, chưa đạt mốc ≥ 2 của Sepsis-3. Diễn biến theo thời gian quan trọng hơn một lần đo.`)
          : 'Nhập SOFA nền để biết ΔSOFA; Sepsis-3 chỉ giả định nền 0 khi không biết có rối loạn cơ quan từ trước.')
          + ' SOFA mô tả mức rối loạn cơ quan, app không quy ra phần trăm tử vong vì con số đó thay đổi theo quần thể và thời kỳ. Vasopressin, phenylephrin và milrinone không có trong bảng 1996 nên không được chấm tự động.',
        warnings,
        en: `SOFA (1996) = ${total}/24${delta !== null ? `, delta ${delta}` : ''}.`,
        emr: `SOFA: ${total}/24 điểm${delta !== null ? ` (nền ${s.base}, Δ${delta >= 0 ? '+' : ''}${delta})` : ''}.` };
    },
    info: {
      use: 'Mô tả và theo dõi rối loạn chức năng sáu hệ cơ quan; trong Sepsis-3, tăng ≥ 2 điểm so với nền ở người nghi nhiễm khuẩn là rối loạn chức năng cơ quan.',
      limits: 'Đây là SOFA gốc 1996, thang mà định nghĩa Sepsis-3 vẫn dựa vào. SOFA-2 (có máy tính riêng trong app) mô tả thực hành hồi sức hiện nay tốt hơn nhưng không thay SOFA gốc trong định nghĩa nhiễm khuẩn huyết, và không hoán đổi điểm giữa hai thang. App không tô màu tổng điểm vì bảng gốc không có dải màu nào. Thuốc vận mạch ngoài bảng 1996 không được quy đổi. GCS khi an thần có thể không phản ánh não.',
      how: 'Mỗi hệ 0–4: hô hấp PaO₂/FiO₂ (3–4 chỉ khi có hỗ trợ hô hấp), tiểu cầu, bilirubin, tim mạch theo MAP hoặc mức vận mạch cao nhất (dopamin ≤5 = 2, 5–15 = 3, >15 = 4; epi/norepi ≤0,1 = 3, >0,1 = 4 µg/kg/phút; dobutamin bất kỳ liều = 2), GCS, thận lấy cao hơn giữa creatinine và nước tiểu. Bảng gốc có khoảng hở do làm tròn; app đóng khoảng liên tục theo đơn vị SI và dùng ranh giới Sepsis-3 cho hô hấp/tiểu cầu.',
      source: 'Vincent JL và cộng sự. The SOFA score to describe organ dysfunction/failure. Intensive Care Med. 1996;22(7):707–710. SOFA-2: Moreno R và cộng sự, JAMA Network Open 2025;8(10):e2545040',
      doi: '10.1007/BF01709751'
    }
  },
  {
    id: 'sofa2', spec: 'icu', short: 'SOFA-2',
    vi: 'SOFA-2 — Suy cơ quan theo thực hành hồi sức hiện nay',
    en: 'Sequential Organ Failure Assessment 2.0',
    sub: 'Sáu ô chọn mức, chấm mức cao nhất trong 24 giờ. SOFA gốc vẫn là thang của định nghĩa Sepsis-3.',
    guide: 'SOFA-2 (Moreno 2025)',
    kw: 'sofa2 sofa-2 suy co quan van mach norepinephrin ecmo rrt hoi suc sảng delirium',
    inputs: [
      { k: 'brain', t: 'select', vi: '1. Não (GCS; an thần thì dùng GCS trước an thần)', en: 'Brain', opts: [
        { v: '0', l: '0 — GCS 15, không điều trị sảng' },
        { v: '1', l: '1 — GCS 13–14, hoặc đang điều trị sảng (delirium)' },
        { v: '2', l: '2 — GCS 9–12' },
        { v: '3', l: '3 — GCS 6–8' },
        { v: '4', l: '4 — GCS 3–5' }] },
      { k: 'resp', t: 'select', vi: '2. Hô hấp (P/F, hoặc S/F khi SpO₂ < 98%)', en: 'Respiration', opts: [
        { v: '0', l: '0 — P/F > 300 (S/F > 300)' },
        { v: '1', l: '1 — P/F ≤ 300 (S/F ≤ 300)' },
        { v: '2', l: '2 — P/F ≤ 225 (S/F ≤ 250), hoặc thấp hơn nhưng chưa hỗ trợ nâng cao' },
        { v: '3', l: '3 — P/F ≤ 150 (S/F ≤ 200) VÀ đang hỗ trợ hô hấp nâng cao' },
        { v: '4', l: '4 — P/F ≤ 75 (S/F ≤ 120) VÀ hỗ trợ nâng cao, hoặc đang ECMO' }] },
      { k: 'cardio', t: 'select', vi: '3. Tim mạch (norepinephrin + epinephrin tính theo base, µg/kg/phút)', en: 'Cardiovascular', opts: [
        { v: '0', l: '0 — MAP ≥ 70 mmHg, không vận mạch' },
        { v: '1', l: '1 — MAP < 70 mmHg, không vận mạch' },
        { v: '2', l: '2 — NE+Epi (base) ≤ 0,2, hoặc bất kỳ vận mạch/tăng co bóp khác, hoặc dopamin đơn độc ≤ 20' },
        { v: '3', l: '3 — NE+Epi > 0,2–0,4, hoặc ≤ 0,2 kèm thuốc khác, hoặc dopamin đơn độc > 20–40' },
        { v: '4', l: '4 — NE+Epi > 0,4, hoặc > 0,2–0,4 kèm thuốc khác, hoặc dopamin đơn độc > 40, hoặc hỗ trợ tuần hoàn cơ học' }] },
      { k: 'liver', t: 'select', vi: '4. Gan (bilirubin toàn phần)', en: 'Liver', opts: [
        { v: '0', l: '0 — ≤ 20,6 µmol/L (≤ 1,2 mg/dL)' },
        { v: '1', l: '1 — > 20,6 – 51,3 µmol/L' },
        { v: '2', l: '2 — > 51,3 – 102,6 µmol/L' },
        { v: '3', l: '3 — > 102,6 – 205 µmol/L' },
        { v: '4', l: '4 — > 205 µmol/L' }] },
      { k: 'renal', t: 'select', vi: '5. Thận (creatinine hoặc nước tiểu, lấy mức cao hơn)', en: 'Kidney', opts: [
        { v: '0', l: '0 — Creatinine ≤ 110 µmol/L' },
        { v: '1', l: '1 — Creatinine ≤ 170, hoặc nước tiểu < 0,5 mL/kg/giờ trong 6–12 giờ' },
        { v: '2', l: '2 — Creatinine ≤ 300, hoặc nước tiểu < 0,5 mL/kg/giờ ≥ 12 giờ' },
        { v: '3', l: '3 — Creatinine > 300, hoặc nước tiểu < 0,3 mL/kg/giờ ≥ 24 giờ' },
        { v: '4', l: '4 — Vô niệu ≥ 12 giờ, hoặc đang thay thế thận, hoặc đã đủ tiêu chí thay thế thận' }] },
      { k: 'coag', t: 'select', vi: '6. Đông máu (tiểu cầu)', en: 'Hemostasis', opts: [
        { v: '0', l: '0 — > 150 ×10⁹/L' },
        { v: '1', l: '1 — ≤ 150 ×10⁹/L' },
        { v: '2', l: '2 — ≤ 100 ×10⁹/L' },
        { v: '3', l: '3 — ≤ 80 ×10⁹/L' },
        { v: '4', l: '4 — ≤ 50 ×10⁹/L' }] }
    ],
    calc: (s) => {
      /* Sáu ô chọn mức thay vì ô liều tự do: liều vận mạch, muối thuốc và
         thuốc đi kèm là chỗ máy tính tự động sai âm thầm nhất, nên bác sĩ
         đối chiếu mô tả chính xác rồi tự chọn mức. */
      const items = [['Não', s.brain], ['Hô hấp', s.resp], ['Tim mạch', s.cardio],
        ['Gan', s.liver], ['Thận', s.renal], ['Đông máu', s.coag]];
      const total = items.reduce((a, [, v]) => a + (+v), 0);
      const worst = items.filter(([, v]) => +v === Math.max(...items.map(([, x]) => +x)) && +v > 0).map(([n]) => n);
      return { val: total, unit: '/ 24 điểm', lv: 'info',
        bVi: worst.length ? `Cơ quan nặng nhất: ${worst.join(', ')}` : 'Không cơ quan nào có điểm',
        parts: items.map(([n, v]) => [n, v + 'đ']),
        vi: 'SOFA-2 mô tả mức suy cơ quan trong 24 giờ qua theo thực hành hiện nay — vận mạch ngoài bảng 1996, ECMO, thay thế thận và điều trị sảng đều có chỗ đứng. Nó không kết luận nhiễm khuẩn huyết, vì định nghĩa Sepsis-3 vẫn dựa trên SOFA gốc tăng ≥2 so với nền ở người nghi nhiễm khuẩn, và app không quy tổng điểm ra phần trăm tử vong hay dải màu điều trị. Quỹ đạo theo ngày và cơ quan nào đang đổi điểm đáng đọc hơn một tổng số đơn độc.',
        extra: '<strong>Chú thích chấm.</strong> Chấm mức cao nhất trong 24 giờ. Norepinephrin quy theo base: 1 mg base = 2 mg bitartrate monohydrate, nên kiểm tra nhãn lọ thuốc trước khi chọn mức. An thần thì dùng GCS trước an thần. S/F chỉ khi SpO₂ &lt;98%. ECMO đặt hô hấp ở mức 4. Khi điều trị bị giới hạn có chủ ý (trần điều trị), tim mạch chấm theo MAP đạt được: ≥70 = 0, 60–69 = 1, 50–59 = 2, 40–49 = 3, &lt;40 mmHg = 4, để quyết định giới hạn điều trị không làm điểm trông nhẹ đi.',
        en: `SOFA-2 = ${total}/24.`,
        emr: `SOFA-2: ${total}/24 điểm (${items.map(([n, v]) => n + ' ' + v).join(', ')}).` };
    },
    info: {
      use: 'Mô tả và theo dõi suy sáu cơ quan ở người hồi sức, với ngưỡng và điều trị của thực hành hiện nay thay vì của năm 1996.',
      limits: 'Không thay SOFA gốc trong định nghĩa nhiễm khuẩn huyết Sepsis-3 và không hoán đổi điểm giữa hai thang: cùng một người thường ra hai tổng khác nhau. App không in phần trăm tử vong hay dải màu điều trị. Mức tim mạch phụ thuộc liều quy theo base và thuốc đi kèm, nên bác sĩ chọn mức từ mô tả thay vì app tự quy đổi liều.',
      how: 'Mỗi cơ quan 0–4, lấy mức cao nhất trong 24 giờ. Não thêm điều trị sảng ở mức 1; hô hấp nhận cả P/F lẫn S/F (SpO2 <98%) và ECMO; tim mạch theo tổng norepinephrin + epinephrin base (≤0,2, >0,2–0,4, >0,4 µg/kg/phút), thuốc đi kèm nâng một mức, dopamin đơn độc cắt tại 20 và 40, hỗ trợ cơ học là 4; thận nhận cả tiêu chí đủ điều kiện thay thế thận; tiểu cầu cắt tại 150/100/80/50.',
      source: 'Moreno R và cộng sự. SOFA-2. JAMA Network Open 2025;8(10):e2545040; SOFA gốc: Vincent JL và cộng sự, Intensive Care Med 1996',
      doi: ''
    }
  },
  {
    id: 'abg', spec: 'icu', short: 'Khí máu động mạch (ABG)',
    vi: 'Phiên giải khí máu động mạch — toan kiềm, anion gap, A–a',
    en: 'Arterial Blood Gas Interpretation',
    sub: 'Hỗ trợ phiên giải theo công thức sinh lý: rối loạn nguyên phát, bù trừ kỳ vọng, anion gap hiệu chỉnh, delta và A–a. Không thay bệnh cảnh.',
    guide: 'Berend, NEJM 2014',
    kw: 'abg khi mau dong mach toan kiem winter anion gap delta a-a ph paco2 hco3 phien giai',
    inputs: [
      { k: 'ph', t: 'num', vi: 'pH', en: 'pH (7,35–7,45)', u: '', r: { phys: [6.5, 8.0] } },
      { k: 'paco2', t: 'num', vi: 'PaCO₂', en: 'PaCO₂ (35–45 mmHg)', ut: { si: 'mmHg', cv: 'kPa', f: 0.133322 }, r: { phys: [5, 250] } },
      { k: 'hco3', t: 'num', vi: 'HCO₃⁻', en: 'Bicarbonate (22–26)', u: 'mmol/L', r: { phys: [1, 80] } },
      { k: 'na', t: 'num', opt: true, vi: 'Na⁺ (để tính anion gap)', en: 'Sodium', u: 'mmol/L', r: { phys: [90, 200] } },
      { k: 'cl', t: 'num', opt: true, vi: 'Cl⁻ (để tính anion gap)', en: 'Chloride', u: 'mmol/L', r: { phys: [60, 160] } },
      { k: 'alb', t: 'num', opt: true, vi: 'Albumin (hiệu chỉnh anion gap)', en: 'Albumin', ut: { si: 'g/L', cv: 'g/dL', f: 0.1 }, r: { phys: [5, 70] } },
      { k: 'pao2', t: 'num', opt: true, vi: 'PaO₂ (để tính A–a)', en: 'PaO₂', ut: { si: 'mmHg', cv: 'kPa', f: 0.133322 }, r: { phys: [10, 700] } },
      { k: 'fio2', t: 'num', opt: true, vi: 'FiO₂ (21 = khí trời)', en: 'FiO₂ (%)', u: '%', r: { phys: [21, 100] } },
      { k: 'age', t: 'num', opt: true, vi: 'Tuổi (A–a kỳ vọng)', en: 'Age', u: 'tuổi', r: { phys: [0, 120] } },
      { k: 'agc', t: 'num', opt: true, vi: 'Tâm anion gap của phòng xét nghiệm (bỏ trống = 12)', en: 'Local anion gap midpoint', u: 'mmol/L', r: { phys: [3, 20] },
        hint: 'Khoảng anion gap phụ thuộc máy xét nghiệm; delta dùng tâm này, nên hãy đặt theo phòng xét nghiệm của bạn.' }
    ],
    calc: (s) => {
      const r = interpretABG(s);
      if (r.inconsistent) {
        return { val: 'Kiểm tra lại', unit: 'số liệu mâu thuẫn', lv: 'very-high', bVi: r.headline, vi: r.detail,
          en: 'Internally inconsistent blood gas; check entry and units.', emr: 'Khí máu: số liệu không nhất quán nội tại, chưa phiên giải.' };
      }
      const ph = +s.ph;
      const lv = /bình thường|Trong khoảng/.test(r.headline) && !r.warnings.length ? 'low'
        : (ph < 7.20 || ph > 7.60) ? 'very-high' : (ph < 7.35 || ph > 7.45 || r.warnings.length) ? 'high' : 'moderate';
      return { val: 'pH ' + ph.toFixed(2), unit: `PaCO₂ ${fmtNum(+s.paco2)} · HCO₃⁻ ${fmtNum(+s.hco3)}`, lv, bVi: r.headline,
        vi: r.detail,
        extra: r.notes.map(n => '• ' + n).join('<br>') + '<br><em>Hỗ trợ phiên giải theo công thức sinh lý; bù trừ cần thời gian, anion gap phụ thuộc phòng xét nghiệm, và một khí máu đơn độc thường không phân biệt được cấp trên nền mạn với rối loạn hỗn hợp.</em>',
        warnings: r.warnings,
        en: `ABG: pH ${ph.toFixed(2)}, PaCO2 ${fmtNum(+s.paco2)} mmHg, HCO3 ${fmtNum(+s.hco3)} mmol/L — ${r.headline}.`,
        emr: `Khí máu: pH ${ph.toFixed(2)}, PaCO2 ${fmtNum(+s.paco2)}, HCO3 ${fmtNum(+s.hco3)} — ${r.headline}.` };
    },
    info: {
      use: 'Phiên giải có hệ thống một khí máu động mạch: kiểm tra nhất quán, rối loạn nguyên phát kể cả khi pH bình thường, bù trừ kỳ vọng, anion gap và oxy hóa.',
      limits: 'Hỗ trợ phiên giải, không chẩn đoán nguyên nhân. Công thức bù trừ có giới hạn tin cậy ở rối loạn mạn nặng; bù cần thời gian nên lệch sớm chưa chắc là hỗn hợp. Khoảng anion gap phụ thuộc máy xét nghiệm. Ngưỡng A–a theo tuổi chỉ có giá trị khi thở khí trời, giả định mực nước biển.',
      how: 'Khoảng pH 7,35–7,45 cùng HCO₃⁻ 22–26 và PaCO₂ 35–45 là quy ước tại giường của app; Berend 2014 dùng khoảng chặt hơn, nên ca sát biên có thể được gọi khác nhau giữa hai quy ước mà sinh lý không đổi. Winter cho toan chuyển hóa; 40 + 0,7×(HCO₃⁻−24) cho kiềm chuyển hóa; hô hấp cấp/mạn theo +1 và +4–5 (toan) hoặc −2 và −4–5 (kiềm) mỗi 10 mmHg. Anion gap không kali, hiệu chỉnh albumin 0,25×(40−albumin g/L); delta gap và delta ratio chỉ khi gap cao. Dung sai ±2 quanh dự đoán cấp và 10% cho nhất quán là lựa chọn kỹ thuật của app, không phải ngưỡng của Berend.',
      source: 'Berend K, de Vries APJ, Gans ROB. Physiological Approach to Assessment of Acid-Base Disturbances. N Engl J Med. 2014;371:1434–1445; Figge 1991 (protein huyết thanh), Wrenn 1990 (delta gap), Rastegar 2007 (delta ratio)',
      doi: '10.1056/NEJMra1003327'
    }
  }
];

/* ============================================================================
   ĐỘT QUỴ – THẦN KINH
   Thang điểm theo tài liệu gốc; mốc điều trị đối chiếu AHA/ASA 2026
   (Stroke 2026;57:e316–e436, doi:10.1161/STR.0000000000000513) và ESO,
   luôn kèm đủ điều kiện và cấp khuyến cáo. App chấm điểm và sàng lọc,
   không tự ra chỉ định tiêu sợi huyết hay lấy huyết khối.
   ============================================================================ */

const REPERFUSION_WARNING = 'Điểm số chỉ hỗ trợ mô tả và sàng lọc. App không tự ra chỉ định tiêu sợi huyết tĩnh mạch (IVT) hay lấy huyết khối cơ học (EVT) — quyết định thuộc về bác sĩ/ê-kíp đột quỵ, dựa trên thời gian, hình ảnh học, chống chỉ định và quy trình tại cơ sở. Hướng dẫn đột quỵ Bộ Y tế là 5331/QĐ-BYT 2020, nên các mốc 2026 dưới đây không được ghi là theo Bộ Y tế.';

/* Khối mốc AHA/ASA 2026 mà bản trước còn thiếu. Chi tiết tiêu chí hình ảnh
   của các đường cửa sổ mở rộng và bản hiệu đính Stroke 2026 chưa được đối
   chiếu toàn văn, nên app nêu tên đường đi và cấp khuyến cáo đã xác minh,
   không tự xét đủ điều kiện. */
const STROKE_2026_EXTRA = '<strong>Mốc AHA/ASA 2026 hay bị bỏ sót.</strong> '
  + 'ICA/M1 ở 6–24 giờ với NIHSS ≥6, mRS nền 0–1 và ASPECTS ≥6 là COR 1, và hình ảnh tưới máu không bắt buộc cho đường này. '
  + 'mRS nền 2 trong 6 giờ với ASPECTS ≥6 là COR 2a, còn mRS nền 3–4 là COR 2b — tàn phế nền không còn là cửa sập. '
  + 'Tắc thân nền NIHSS 6–9 là COR 2b, bên dưới bộ tiêu chí COR 1 quen thuộc. '
  + 'M2 chi phối (dominant) là COR 2a, trong khi tắc mạch xa là COR 3, tức không nên lấy huyết khối thường quy. '
  + 'Khiếm khuyết nhẹ không gây tàn phế: tiêu sợi huyết tĩnh mạch là COR 3; bảng ví dụ khiếm khuyết gây tàn phế nằm trong bài học NIHSS, và câu hỏi quyết định vẫn là khiếm khuyết này có làm người bệnh mất chức năng họ coi trọng hay không. '
  + 'Cửa sổ tiêu sợi huyết mở rộng có ba đường hình ảnh riêng: 4,5–9 giờ có bất tương hợp tưới máu (COR 2a), không rõ giờ khởi phát/thức giấc với bất tương hợp DWI–FLAIR, và thức giấc/không rõ giờ xét bằng hình ảnh tưới máu. Tiêu chí hình ảnh chi tiết của từng đường cần đối chiếu văn bản gốc cùng bản hiệu đính Stroke 2026; app không tự xét đủ điều kiện.';

const NIHSS_ITEMS = [
  ['i1a', '1a. Mức ý thức', 'Level of consciousness', [
    '0 — Tỉnh, đáp ứng nhạy bén',
    '1 — Không tỉnh hẳn, đánh thức được bằng kích thích nhẹ',
    '2 — Cần kích thích lặp lại, hoặc lơ mơ cần kích thích mạnh/đau mới cử động',
    '3 — Chỉ đáp ứng phản xạ, hoặc không đáp ứng, mềm nhẽo, mất phản xạ']],
  ['i1b', '1b. Câu hỏi (tháng hiện tại, tuổi)', 'LOC questions', [
    '0 — Đúng cả hai',
    '1 — Đúng một (kể cả không nói được vì nội khí quản, chấn thương miệng-họng, nói khó nặng, rào cản ngôn ngữ — không do mất ngôn ngữ)',
    '2 — Không đúng câu nào (mất ngôn ngữ hoặc sững sờ không hiểu câu hỏi cũng là 2)']],
  ['i1c', '1c. Mệnh lệnh (nhắm/mở mắt; nắm rồi thả tay không liệt)', 'LOC commands', [
    '0 — Làm đúng cả hai', '1 — Đúng một', '2 — Không làm được cái nào']],
  ['i2', '2. Vận nhãn tốt nhất (chỉ ngang)', 'Best gaze', [
    '0 — Bình thường',
    '1 — Liệt vận nhãn một phần (mắt lệch nhưng không cố định, hoặc liệt vận nhãn ngoại biên đơn độc)',
    '2 — Lệch mắt cưỡng bức hoặc liệt vận nhãn toàn bộ, không thắng được bằng phản xạ mắt-đầu']],
  ['i3', '3. Thị trường', 'Visual', [
    '0 — Không mất thị trường', '1 — Bán manh một phần', '2 — Bán manh hoàn toàn',
    '3 — Bán manh hai bên (mù, kể cả mù vỏ não)']],
  ['i4', '4. Liệt mặt', 'Facial palsy', [
    '0 — Bình thường, đối xứng',
    '1 — Nhẹ (mờ rãnh mũi-má, mất đối xứng khi cười)',
    '2 — Một phần (liệt hoàn toàn hay gần hoàn toàn phần dưới mặt)',
    '3 — Hoàn toàn một hoặc hai bên (mất vận động phần trên và dưới)']],
  ['i5a', '5a. Vận động tay trái (90° ngồi / 45° nằm, 10 giây)', 'Motor arm, left', [
    '0 — Không trôi, giữ đủ 10 giây', '1 — Trôi xuống trước 10 giây, không chạm giường',
    '2 — Có gắng sức chống trọng lực nhưng không đạt/giữ được vị trí',
    '3 — Không gắng sức chống trọng lực, tay rơi', '4 — Không cử động'], 'Cắt cụt hoặc cứng khớp vai'],
  ['i5b', '5b. Vận động tay phải (90° ngồi / 45° nằm, 10 giây)', 'Motor arm, right', [
    '0 — Không trôi, giữ đủ 10 giây', '1 — Trôi xuống trước 10 giây, không chạm giường',
    '2 — Có gắng sức chống trọng lực nhưng không đạt/giữ được vị trí',
    '3 — Không gắng sức chống trọng lực, tay rơi', '4 — Không cử động'], 'Cắt cụt hoặc cứng khớp vai'],
  ['i6a', '6a. Vận động chân trái (30°, nằm ngửa, 5 giây)', 'Motor leg, left', [
    '0 — Không trôi, giữ đủ 5 giây', '1 — Trôi xuống trước 5 giây, không chạm giường',
    '2 — Có gắng sức chống trọng lực, rơi xuống giường trong 5 giây',
    '3 — Không gắng sức chống trọng lực, rơi ngay', '4 — Không cử động'], 'Cắt cụt hoặc cứng khớp háng'],
  ['i6b', '6b. Vận động chân phải (30°, nằm ngửa, 5 giây)', 'Motor leg, right', [
    '0 — Không trôi, giữ đủ 5 giây', '1 — Trôi xuống trước 5 giây, không chạm giường',
    '2 — Có gắng sức chống trọng lực, rơi xuống giường trong 5 giây',
    '3 — Không gắng sức chống trọng lực, rơi ngay', '4 — Không cử động'], 'Cắt cụt hoặc cứng khớp háng'],
  ['i7', '7. Thất điều chi (ngón tay-mũi, gót-gối)', 'Limb ataxia', [
    '0 — Không có (liệt hoặc không hiểu nhiệm vụ cũng là 0, không phải UN)',
    '1 — Có ở một chi', '2 — Có ở hai chi'], 'Cắt cụt hoặc cứng khớp'],
  ['i8', '8. Cảm giác (châm kim)', 'Sensory', [
    '0 — Bình thường',
    '1 — Mất nhẹ/vừa (kém sắc, hoặc mất châm kim nhưng còn nhận biết chạm)',
    '2 — Mất nặng/toàn bộ (hôn mê 1a = 3 thì mục này là 2)']],
  ['i9', '9. Ngôn ngữ tốt nhất (mô tả tranh, gọi tên, đọc)', 'Best language', [
    '0 — Không mất ngôn ngữ',
    '1 — Nhẹ/vừa: giảm lưu loát/hiểu nhưng vẫn nhận ra ý',
    '2 — Nặng: diễn đạt rời rạc, không nhận ra nội dung',
    '3 — Câm, mất ngôn ngữ toàn bộ (hôn mê 1a = 3 thì mục này là 3)']],
  ['i10', '10. Nói khó', 'Dysarthria', [
    '0 — Phát âm bình thường',
    '1 — Nhẹ/vừa: líu vài từ, hiểu được với chút khó khăn',
    '2 — Nặng: líu đến mức không hiểu, hoặc câm'], 'Nội khí quản hoặc rào cản thể chất khác với lời nói'],
  ['i11', '11. Triệt tiêu và mất chú ý', 'Extinction and inattention', [
    '0 — Không bất thường',
    '1 — Mất chú ý/triệt tiêu một phương thức cảm giác',
    '2 — Mất chú ý nửa bên sâu sắc hoặc triệt tiêu hơn một phương thức']]
];

const NEURO_CALCULATORS = [
  {
    id: 'nihss', spec: 'neuro', short: 'NIHSS',
    vi: 'NIHSS — Độ nặng đột quỵ thiếu máu não cấp',
    en: 'National Institutes of Health Stroke Scale (0–42)',
    sub: '15 dòng chấm theo phiếu NINDS. Chấm cái người bệnh làm được ở lần thử đầu, không gợi ý; mục không đánh giá được ghi UN chứ không thành 0.',
    guide: 'NINDS / AHA-ASA 2026',
    kw: 'nihss dot quy do nang liet mat ngon ngu tieu soi huyet lay huyet khoi evt ivt than nen',
    inputs: NIHSS_ITEMS.map(([k, vi, en, opts, un]) => ({
      k, t: 'radio', vi, en,
      opts: opts.map((l, i) => ({ v: String(i), l })).concat(un ? [{ v: 'UN', l: `UN — Không đánh giá được (${un})` }] : [])
    })),
    calc: (s) => {
      let total = 0;
      const uns = [];
      const parts = NIHSS_ITEMS.map(([k, vi]) => {
        if (s[k] === 'UN') { uns.push(vi.split('.')[0]); return [vi, 'UN']; }
        total += +s[k];
        return [vi, s[k] + 'đ'];
      });
      const band = total === 0 ? ['Không triệu chứng đo được', 'low']
        : total <= 4 ? ['Nhẹ (1–4)', 'low'] : total <= 15 ? ['Vừa (5–15)', 'moderate']
        : total <= 20 ? ['Vừa-nặng (16–20)', 'high'] : ['Nặng (21–42)', 'very-high'];
      const warnings = [];
      if (uns.length) warnings.push(`Có ${uns.length} mục không đánh giá được (${uns.join(', ')}). Tổng ${total} không cộng các mục này — UN không đồng nghĩa 0, nên điểm thật có thể cao hơn. Ghi kèm lý do trong hồ sơ.`);
      if (s.i1a === '3' && (s.i8 !== '2' || s.i9 !== '3')) warnings.push('Hôn mê (1a = 3) thì theo phiếu NINDS cảm giác là 2 và ngôn ngữ là 3. Kiểm tra lại hai mục đó.');
      return { val: total, unit: `/ 42 điểm${uns.length ? ` (+${uns.length} UN)` : ''}`, lv: band[1],
        bVi: band[0] + ' — phân mức quy ước', parts, warnings,
        vi: 'NIHSS nặng về tuần hoàn trước và bán cầu ưu thế: đột quỵ tuần hoàn sau, tiểu não hay bán cầu không ưu thế có thể điểm thấp mà vẫn tàn phế nặng. Với tiêu sợi huyết, AHA/ASA 2026 nhấn mạnh khiếm khuyết có gây tàn phế hay không, bất kể điểm — mất ngôn ngữ hay bán manh ở điểm thấp vẫn có thể gây tàn phế, còn hội chứng cảm giác đơn thuần thì thử nghiệm không cho thấy lợi ích.',
        extra: '<strong>Mốc AHA/ASA 2026 để đối chiếu, không phải chỉ định của app.</strong> Lấy huyết khối tuần hoàn trước (ICA/M1): trong 6 giờ, NIHSS ≥ 6, mRS trước đột quỵ 0–1, ASPECTS 3–10 (COR 1); 6–24 giờ ở người chọn lọc dưới 80 tuổi, ASPECTS 3–5, không hiệu ứng khối đáng kể (COR 1); ASPECTS 0–2 trong 6 giờ là hợp lý ở người chọn lọc (COR 2a). Tắc thân nền: mRS nền 0–1, NIHSS ≥ 10 và pc-ASPECTS ≥ 6, EVT trong 24 giờ (COR 1) — cần đủ cả ba điều kiện. Tiêu sợi huyết trong 4,5 giờ cho người đủ điều kiện có khiếm khuyết gây tàn phế; cửa sổ mở rộng 4,5–9 giờ cần hình ảnh tưới máu (COR 2a).<br>' + STROKE_2026_EXTRA + '<br><em>' + REPERFUSION_WARNING + '</em>',
        en: `NIHSS = ${total}/42${uns.length ? ` with ${uns.length} untestable item(s)` : ''}.`,
        emr: `NIHSS: ${total}/42 điểm${uns.length ? ` (UN: ${uns.join(', ')})` : ''} — ${band[0]}.` };
    },
    info: {
      use: 'Mô tả độ nặng và theo dõi diễn biến thần kinh trong đột quỵ thiếu máu não cấp; là một tiêu chí số học trong chỉ định lấy huyết khối.',
      limits: 'Không chẩn đoán, không phân biệt nhồi máu với xuất huyết, không thay hình ảnh học. Điểm thấp không loại trừ tàn phế nặng ở tuần hoàn sau. App cố ý không có luật "NIHSS ≥ X thì tiêu sợi huyết", vì guideline 2026 xét khiếm khuyết gây tàn phế chứ không xét ngưỡng điểm.',
      how: '15 dòng trong 11 mục, chấm đúng thứ tự và không quay lại sửa. Chỉ 5a/5b/6a/6b/7/10 có mã UN. Không nói được vì nội khí quản thì 1b = 1 (không phải 2), ngôn ngữ chấm bằng viết, nói khó là UN. Liệt thì thất điều là 0. Hôn mê kéo theo cảm giác 2 và ngôn ngữ 3. Phân mức 1–4/5–15/16–20/21–42 là quy ước giảng dạy phổ biến, không truy được về văn bản gốc NINDS.',
      note: 'Mốc 2026 đã đối chiếu văn bản gốc, gồm thân nền NIHSS ≥ 10 kèm mRS 0–1 và pc-ASPECTS ≥ 6 trong 24 giờ (COR 1), và lõi lớn ASPECTS 3–5 (COR 1 trong điều kiện chọn lọc). Bản hiệu đính Stroke 2026;57:e461–e467 chưa được đối chiếu toàn văn, và hướng dẫn đột quỵ Bộ Y tế hiện hành là 5331/QĐ-BYT 2020, nên không mốc 2026 nào trong app được ghi là theo Bộ Y tế.',
      source: 'Brott T và cộng sự. Measurements of acute cerebral infarction: a clinical examination scale. Stroke. 1989;20:864–870; phiếu chấm NINDS sửa 2003. Prabhakaran S và cộng sự. 2026 Guideline for the Early Management of Patients With Acute Ischemic Stroke. Stroke. 2026;57(8):e316–e436',
      doi: '10.1161/STR.0000000000000513'
    }
  },
  {
    id: 'gcs', spec: 'neuro', short: 'GCS (Glasgow)',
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
          vi: 'Hướng dẫn chính thức là ghi NT/T kèm lý do và không báo tổng, vì tổng sẽ thấp giả tạo. Ở ICH Score, WFNS hay SOFA, đừng nhập một tổng giả — hãy nhập GCS trước an thần/đặt ống kèm thời điểm, hoặc để trống và ghi rõ.',
          en: `GCS ${chain}; no total because a component is not testable.`,
          emr: `GCS: ${chain} (không có tổng).` };
      }
      const total = +s.e + +s.v + +s.m;
      const band = total >= 13 ? ['Nhẹ (13–15)', 'low'] : total >= 9 ? ['Vừa (9–12)', 'moderate'] : ['Nặng (3–8)', 'very-high'];
      return { val: total, unit: `/ 15 (${chain})`, lv: band[1], bVi: band[0], parts,
        vi: (total <= 8 ? 'GCS ≤ 8 là dấu hiệu cảnh báo đường thở và khả năng bảo vệ đường thở, không phải chỉ định đặt nội khí quản tự động — quyết định dựa trên oxy hóa, thông khí, phản xạ bảo vệ và diễn biến. ' : '')
          + 'Luôn báo cả ba thành phần, không chỉ tổng. An thần, rượu, mất ngôn ngữ, điếc hay sa sút trí tuệ làm tụt điểm lời nói mà ý thức không tụt tương ứng.',
        en: `GCS ${total}/15 (${chain}).`, emr: `GCS: ${total}/15 (${chain}).` };
    },
    info: {
      use: 'Mô tả và theo dõi mức ý thức; là biến đầu vào của ICH Score, WFNS, SOFA và qSOFA.',
      limits: 'Phân mức nhẹ/vừa/nặng vốn cho chấn thương sọ não, dùng thận trọng ngoài bối cảnh đó. Không mặc định lời nói = 1 cho người đặt nội khí quản.',
      how: 'Mắt 1–4, lời nói 1–5, vận động 1–6 theo đáp ứng tốt nhất. Thành phần không đánh giá được ghi NT/T và không cộng tổng.',
      source: 'Teasdale G, Jennett B. Assessment of coma and impaired consciousness: a practical scale. Lancet. 1974;2(7872):81–84',
      doi: '10.1016/s0140-6736(74)91639-0'
    }
  },
  {
    id: 'race', spec: 'neuro', short: 'RACE (sàng lọc LVO)',
    vi: 'RACE — Sàng lọc tắc mạch lớn trước viện',
    en: 'Rapid Arterial oCclusion Evaluation (0–9)',
    sub: 'Hỗ trợ chọn nơi chuyển đến khi nghi tắc mạch lớn. Giá trị dự báo dương thấp: điểm cao không chẩn đoán được LVO.',
    guide: 'Pérez de la Ossa 2014',
    kw: 'race lvo tac mach lon sang loc truoc vien chuyen vien dot quy',
    inputs: [
      { k: 'side', t: 'radio', row2: true, vi: 'Bên liệt', en: 'Affected side', opts: [{ v: 'right', l: 'Phải (hoặc không yếu cơ)' }, { v: 'left', l: 'Trái' }] },
      { k: 'face', t: 'radio', vi: 'Liệt mặt (nhe răng/cười)', en: 'Facial palsy', opts: [
        { v: '0', l: '0 — Không có, đối xứng' }, { v: '1', l: '1 — Nhẹ, hơi bất đối xứng' },
        { v: '2', l: '2 — Vừa-nặng, bất đối xứng hoàn toàn' }] },
      { k: 'arm', t: 'radio', vi: 'Vận động tay, bên yếu hơn (90° ngồi / 45° nằm)', en: 'Arm motor', opts: [
        { v: '0', l: '0 — Bình thường-nhẹ, giữ trên 10 giây' }, { v: '1', l: '1 — Vừa, giữ dưới 10 giây' },
        { v: '2', l: '2 — Nặng, không nâng được chống trọng lực' }] },
      { k: 'leg', t: 'radio', vi: 'Vận động chân (30° nằm ngửa)', en: 'Leg motor', opts: [
        { v: '0', l: '0 — Bình thường-nhẹ, giữ trên 5 giây' }, { v: '1', l: '1 — Vừa, giữ dưới 5 giây' },
        { v: '2', l: '2 — Nặng, không nâng được chống trọng lực' }] },
      { k: 'gaze', t: 'radio', row2: true, vi: 'Lệch đầu và mắt', en: 'Head and gaze deviation', opts: [
        { v: '0', l: '0 — Không có' }, { v: '1', l: '1 — Mắt và/hoặc đầu lệch một bên' }] },
      { k: 'lang', t: 'radio', show: s => s.side === 'right',
        vi: 'Mất ngôn ngữ — hai mệnh lệnh: "nhắm mắt lại", "nắm tay lại"', en: 'Aphasia (right-sided)', opts: [
        { v: '0', l: '0 — Đúng cả hai' }, { v: '1', l: '1 — Đúng một' }, { v: '2', l: '2 — Không đúng cái nào' }] },
      { k: 'agno', t: 'radio', show: s => s.side === 'left',
        vi: 'Mất nhận thức — nhận ra tay liệt của mình? nhận ra mình đang yếu?', en: 'Agnosia (left-sided)', opts: [
        { v: '0', l: '0 — Nhận ra cả hai' }, { v: '1', l: '1 — Không nhận ra tay HOẶC không nhận ra khiếm khuyết' },
        { v: '2', l: '2 — Không nhận ra cả hai' }] }
    ],
    calc: (s) => {
      const last = s.side === 'right' ? +s.lang : +s.agno;
      const total = +s.face + +s.arm + +s.leg + +s.gaze + last;
      return { val: total, unit: '/ 9 điểm', lv: total >= 5 ? 'very-high' : total >= 3 ? 'moderate' : 'low',
        bVi: total >= 5 ? 'RACE ≥ 5 — gợi ý tắc mạch lớn' : 'Dưới ngưỡng 5',
        parts: [['Liệt mặt', s.face + 'đ'], ['Tay', s.arm + 'đ'], ['Chân', s.leg + 'đ'], ['Lệch đầu/mắt', s.gaze + 'đ'],
          [s.side === 'right' ? 'Mất ngôn ngữ' : 'Mất nhận thức', last + 'đ']],
        vi: total >= 5
          ? 'Trong nghiên cứu xác thực gốc, RACE ≥ 5 có độ nhạy 0,85 và đặc hiệu 0,68 nhưng giá trị dự báo dương chỉ 0,42 — khoảng 6 trong 10 người đạt ngưỡng không có tắc mạch lớn. Điểm này hỗ trợ kích hoạt quy trình và chọn nơi chuyển, không chẩn đoán và không thay chụp mạch.'
          : 'Dưới 5 không loại trừ đột quỵ hay tắc mạch lớn, nhất là tuần hoàn sau và thân nền vốn dễ bị thang này bỏ sót. Xuất huyết não cũng có thể cho điểm cao.',
        en: `RACE = ${total}/9.`, emr: `RACE: ${total}/9 điểm.` };
    },
    info: {
      use: 'Sàng lọc nhanh tắc mạch lớn tuần hoàn trước để quyết định chuyển thẳng trung tâm can thiệp.',
      limits: 'Xây cho tuần hoàn trước; đoàn hệ bên ngoài cho độ chính xác thấp hơn nghiên cứu gốc. Guideline không chọn một thang trước viện cụ thể nào, và ngưỡng chuyển tuyến thuộc quy trình của vùng (quãng đường, năng lực nơi nhận) chứ không thuộc về thang. Không phân biệt xuất huyết.',
      how: 'Mặt, tay, chân mỗi mục 0–2, lệch đầu/mắt 0–1, và chỉ một trong hai mục mất ngôn ngữ (liệt phải) hoặc mất nhận thức (liệt trái) 0–2. Cộng cả hai sẽ sai thành tối đa 11.',
      source: 'Pérez de la Ossa N và cộng sự. Design and validation of a prehospital stroke scale to predict large arterial occlusion: the RACE scale. Stroke. 2014;45(1):87–91',
      doi: '10.1161/STROKEAHA.113.003071'
    }
  },
  {
    id: 'lams', spec: 'neuro', short: 'LAMS (sàng lọc LVO)',
    vi: 'LAMS — Thang vận động Los Angeles',
    en: 'Los Angeles Motor Scale (0–5)',
    sub: 'Ba mục vận động cho sàng lọc tắc mạch lớn tại hiện trường. Thuần vận động nên bỏ sót nhiều hơn RACE.',
    guide: 'Llanes 2004 / Nazliel 2008',
    kw: 'lams lvo tac mach lon van dong mat tay suc nam sang loc',
    inputs: [
      { k: 'face', t: 'radio', row2: true, vi: 'Xệ mặt (bên yếu hơn)', en: 'Facial droop', opts: [{ v: '0', l: '0 — Không có' }, { v: '1', l: '1 — Có' }] },
      { k: 'arm', t: 'radio', vi: 'Trôi tay (10 giây)', en: 'Arm drift', opts: [
        { v: '0', l: '0 — Không trôi' }, { v: '1', l: '1 — Trôi xuống' }, { v: '2', l: '2 — Rơi nhanh' }] },
      { k: 'grip', t: 'radio', vi: 'Sức nắm', en: 'Grip strength', opts: [
        { v: '0', l: '0 — Bình thường' }, { v: '1', l: '1 — Yếu' }, { v: '2', l: '2 — Không nắm được' }] }
    ],
    calc: (s) => {
      const total = +s.face + +s.arm + +s.grip;
      return { val: total, unit: '/ 5 điểm', lv: total >= 4 ? 'very-high' : total >= 2 ? 'moderate' : 'low',
        bVi: total >= 4 ? 'LAMS ≥ 4 — gợi ý tắc mạch lớn' : 'Dưới ngưỡng 4',
        parts: [['Xệ mặt', s.face + 'đ'], ['Trôi tay', s.arm + 'đ'], ['Sức nắm', s.grip + 'đ']],
        vi: 'Nazliel 2008 (khám tại cấp cứu, thiếu máu tuần hoàn trước trong 12 giờ) cho độ nhạy 0,81 và đặc hiệu 0,89 ở ngưỡng ≥ 4; xác thực trước viện khiêm tốn hơn, khoảng nhạy 0,68–0,76. Thang không có ngôn ngữ, mất chú ý, thị trường hay ý thức, nên bỏ sót tuần hoàn sau và đột quỵ bán cầu phải chủ yếu nhận thức.',
        en: `LAMS = ${total}/5.`, emr: `LAMS: ${total}/5 điểm.` };
    },
    info: {
      use: 'Sàng lọc vận động rất nhanh tại hiện trường.',
      limits: 'Ngưỡng nghiên cứu là ≥ 4, không phải > 4. Guideline không chọn thang trước viện cụ thể; ngưỡng chuyển tuyến là quyết định của quy trình vùng. Không phân biệt xuất huyết.',
      how: 'Xệ mặt 0–1, trôi tay 0–2, sức nắm 0–2, chấm bên yếu hơn.',
      source: 'Llanes JN và cộng sự. Prehosp Emerg Care. 2004;8:46–50; Nazliel B và cộng sự. Stroke. 2008;39:2264–2267',
      doi: '10.1161/STROKEAHA.107.508127'
    }
  },
  {
    id: 'aspects', spec: 'neuro', short: 'ASPECTS',
    vi: 'ASPECTS — Tổn thương thiếu máu sớm tuần hoàn trước',
    en: 'Alberta Stroke Program Early CT Score (0–10)',
    sub: 'Bắt đầu 10, trừ 1 mỗi vùng MCA có thay đổi thiếu máu sớm. Lõi lớn 3–5 không còn là lý do loại lấy huyết khối.',
    guide: 'Barber 2000 / AHA-ASA 2026',
    kw: 'aspects ct loi nhoi mau lon mca dao insula lay huyet khoi evt',
    inputs: [
      { k: 'side', t: 'radio', row2: true, vi: 'Bán cầu tổn thương', en: 'Affected hemisphere', opts: [{ v: 'left', l: 'Trái' }, { v: 'right', l: 'Phải' }] },
      { k: 'mod', t: 'select', vi: 'Phương thức hình ảnh', en: 'Imaging modality', opts: [
        { v: 'ncct', l: 'CT không thuốc (chuẩn của thang)' }, { v: 'cta', l: 'Ảnh nguồn CTA' },
        { v: 'dwi', l: 'MRI khuếch tán (DWI-ASPECTS)' }, { v: 'ctp', l: 'CT tưới máu' }] },
      { k: 'c', t: 'chk', pts: '−1', vi: 'C — Đầu nhân đuôi', en: 'Caudate' },
      { k: 'l', t: 'chk', pts: '−1', vi: 'L — Nhân đậu (bèo sẫm + cầu nhạt)', en: 'Lentiform' },
      { k: 'ic', t: 'chk', pts: '−1', vi: 'IC — Bao trong', en: 'Internal capsule' },
      { k: 'i', t: 'chk', pts: '−1', vi: 'I — Dải đảo', en: 'Insular ribbon' },
      { k: 'm1', t: 'chk', pts: '−1', vi: 'M1 — Vỏ MCA trước (nắp trán)', en: 'Anterior MCA cortex' },
      { k: 'm2', t: 'chk', pts: '−1', vi: 'M2 — Vỏ MCA ngoài dải đảo (thái dương trước)', en: 'MCA cortex lateral to insula' },
      { k: 'm3', t: 'chk', pts: '−1', vi: 'M3 — Vỏ MCA sau (thái dương sau)', en: 'Posterior MCA cortex' },
      { k: 'm4', t: 'chk', pts: '−1', vi: 'M4 — Trên hạch nền, trước (trên M1)', en: 'Supraganglionic anterior' },
      { k: 'm5', t: 'chk', pts: '−1', vi: 'M5 — Trên hạch nền, ngoài (trên M2)', en: 'Supraganglionic lateral' },
      { k: 'm6', t: 'chk', pts: '−1', vi: 'M6 — Trên hạch nền, sau (trên M3)', en: 'Supraganglionic posterior' }
    ],
    calc: (s) => {
      const regions = [['c', 'C'], ['l', 'L'], ['ic', 'IC'], ['i', 'I'], ['m1', 'M1'], ['m2', 'M2'], ['m3', 'M3'], ['m4', 'M4'], ['m5', 'M5'], ['m6', 'M6']];
      const hit = regions.filter(([k]) => s[k]).map(([, n]) => n);
      const score = 10 - hit.length;
      const band = score === 10 ? 'CT không thấy thay đổi sớm' : score >= 6 ? 'Lõi nhỏ–vừa (6–9)'
        : score >= 3 ? 'Lõi lớn (3–5)' : 'Lõi rất lớn (0–2)';
      return { val: score, unit: '/ 10 điểm', lv: score >= 8 ? 'low' : score >= 6 ? 'moderate' : score >= 3 ? 'high' : 'very-high',
        bVi: band,
        parts: regions.map(([k, n]) => [n, s[k] ? '−1 (có tổn thương sớm)' : '0']),
        vi: `Bán cầu ${s.side === 'left' ? 'trái' : 'phải'}${hit.length ? ', vùng đã trừ: ' + hit.join(', ') : ', không vùng nào bị trừ'}. `
          + (score >= 3 && score <= 5
            ? 'AHA/ASA 2026 không còn loại lõi lớn: ICA/M1 trong 6 giờ với ASPECTS 3–10 là COR 1, và 6–24 giờ ở người chọn lọc dưới 80 tuổi, NIHSS ≥ 6, mRS 0–1, ASPECTS 3–5, không hiệu ứng khối đáng kể cũng là COR 1. '
            : score <= 2
            ? 'ASPECTS 0–2 trong 6 giờ ở người chọn lọc dưới 80 tuổi, NIHSS ≥ 6, mRS 0–1, không hiệu ứng khối đáng kể: lấy huyết khối là hợp lý theo AHA/ASA 2026, nhưng chỉ ở cấp COR 2a chứ không phải khuyến cáo mạnh. '
            : 'ICA/M1 với ASPECTS ≥6 vẫn là COR 1 ở 6–24 giờ khi NIHSS ≥6 và mRS nền 0–1, không bắt buộc hình ảnh tưới máu; mRS nền 2 trong 6 giờ là COR 2a và 3–4 là COR 2b ở cùng dải ASPECTS này. M2 chi phối là COR 2a, mạch xa là COR 3. ')
          + REPERFUSION_WARNING,
        en: `ASPECTS ${score}/10 (${s.side}).`,
        emr: `ASPECTS: ${score}/10 (bán cầu ${s.side === 'left' ? 'trái' : 'phải'}${hit.length ? ', trừ ' + hit.join(', ') : ''}).` };
    },
    info: {
      use: 'Định lượng mức tổn thương thiếu máu sớm lãnh thổ động mạch não giữa để mô tả lõi và đối chiếu tiêu chí can thiệp.',
      limits: 'Chỉ lãnh thổ MCA; tuần hoàn sau dùng pc-ASPECTS. Đồng thuận giữa người đọc còn hạn chế, nhất là rất sớm và ở vùng sâu. CT sớm bình thường không loại trừ nhồi máu. ASPECTS trên DWI hay CT tưới máu không hoán đổi tùy tiện với CT không thuốc.',
      how: 'Bắt đầu 10, trừ 1 cho mỗi vùng có giảm đậm độ, mất phân biệt chất xám-trắng hoặc phù khu trú: 7 vùng ở mức hạch nền (C, L, IC, I, M1–M3) và 3 vùng trên hạch nền (M4–M6).',
      note: 'Mốc cũ "ASPECTS ≥ 6 mới được lấy huyết khối" đã bị thay. Thử nghiệm nền gồm SELECT2 và ANGEL-ASPECT (ASPECTS 3–5, đến 24 giờ) và RESCUE-Japan LIMIT.',
      source: 'Barber PA và cộng sự. Validity and reliability of a quantitative computed tomography score. Lancet. 2000;355:1670–1674; AHA/ASA Guideline 2026',
      doi: '10.1161/STR.0000000000000513'
    }
  },
  {
    id: 'pc_aspects', spec: 'neuro', short: 'pc-ASPECTS',
    vi: 'pc-ASPECTS — Tuần hoàn sau và thân nền',
    en: 'Posterior Circulation ASPECTS (0–10)',
    sub: 'Thân não trừ 2 mỗi cấu trúc bất kể bên. Tổn thương thân não nhỏ vẫn có thể chí mạng dù điểm còn cao.',
    guide: 'Puetz 2008 / AHA-ASA 2026',
    kw: 'pc-aspects than nen basilar tuan hoan sau cau nao trung nao tieu nao',
    inputs: [
      { k: 'mod', t: 'select', vi: 'Phương thức hình ảnh', en: 'Imaging modality', opts: [
        { v: 'ncct', l: 'CT không thuốc' }, { v: 'cta', l: 'Ảnh nguồn CTA (nghiên cứu gốc)' },
        { v: 'dwi', l: 'MRI khuếch tán' }] },
      { k: 'mid', t: 'chk', pts: '−2', vi: 'Trung não — bất kỳ phần nào, một hay hai bên', en: 'Midbrain' },
      { k: 'pons', t: 'chk', pts: '−2', vi: 'Cầu não — bất kỳ phần nào', en: 'Pons' },
      { k: 'thl', t: 'chk', pts: '−1', vi: 'Đồi thị trái', en: 'Thalamus, left' },
      { k: 'thr', t: 'chk', pts: '−1', vi: 'Đồi thị phải', en: 'Thalamus, right' },
      { k: 'cbl', t: 'chk', pts: '−1', vi: 'Bán cầu tiểu não trái', en: 'Cerebellum, left' },
      { k: 'cbr', t: 'chk', pts: '−1', vi: 'Bán cầu tiểu não phải', en: 'Cerebellum, right' },
      { k: 'pcal', t: 'chk', pts: '−1', vi: 'Lãnh thổ động mạch não sau trái (gồm thùy chẩm)', en: 'PCA territory, left' },
      { k: 'pcar', t: 'chk', pts: '−1', vi: 'Lãnh thổ động mạch não sau phải', en: 'PCA territory, right' }
    ],
    calc: (s) => {
      const items = [['mid', 'Trung não', 2], ['pons', 'Cầu não', 2], ['thl', 'Đồi thị trái', 1], ['thr', 'Đồi thị phải', 1],
        ['cbl', 'Tiểu não trái', 1], ['cbr', 'Tiểu não phải', 1], ['pcal', 'PCA trái', 1], ['pcar', 'PCA phải', 1]];
      const score = 10 - items.reduce((a, [k, , w]) => a + (s[k] ? w : 0), 0);
      return { val: score, unit: '/ 10 điểm', lv: score >= 8 ? 'low' : score >= 6 ? 'moderate' : 'very-high',
        bVi: score >= 7 ? 'pc-ASPECTS 7–10' : score === 6 ? 'pc-ASPECTS 6 — hai hội đọc khác nhau' : 'pc-ASPECTS 0–5',
        parts: items.map(([k, n, w]) => [n, s[k] ? `−${w}` : '0']),
        vi: 'AHA/ASA 2026 dùng pc-ASPECTS ≥6 cùng NIHSS ≥10 và mRS nền 0–1 cho lấy huyết khối thân nền trong 24 giờ (COR 1), còn NIHSS 6–9 là COR 2b. ESO thân nền 2024 đặt vùng rõ ràng ở 7–10 và coi 0–6 là chưa đủ bằng chứng, nên đúng điểm 6 là chỗ hai hội tách nhau: đủ theo AHA, chưa đủ bằng chứng theo ESO. App hiện cả hai cách đọc thay vì chọn hộ ê-kíp. ' + REPERFUSION_WARNING,
        en: `pc-ASPECTS ${score}/10.`, emr: `pc-ASPECTS: ${score}/10.` };
    },
    info: {
      use: 'Định lượng tổn thương sớm tuần hoàn sau, hỗ trợ quyết định ở tắc động mạch thân nền.',
      limits: 'Hố sau nhiều nhiễu xương trên CT. Hành não không nằm trong thang. Điểm cao không làm tắc thân nền thành nhẹ.',
      how: 'Bắt đầu 10: trung não −2, cầu não −2 (bất kỳ phần nào, không theo bên), đồi thị, tiểu não và lãnh thổ PCA mỗi bên −1.',
      source: 'Puetz V và cộng sự. Stroke. 2008;39:2485–2490; AHA/ASA 2026; ESO tắc thân nền 2024',
      doi: '10.1161/STROKEAHA.107.511162'
    }
  },
  {
    id: 'abcd2', spec: 'neuro', short: 'ABCD² (TIA)',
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
  {
    id: 'mrs', spec: 'neuro', short: 'mRS (Rankin sửa đổi)',
    vi: 'mRS — Mức tàn phế trước đột quỵ và hiện tại',
    en: 'Modified Rankin Scale (0–6)',
    sub: 'Hai trường riêng, vì hỏi lẫn mRS nền với mRS hiện tại là lỗi nguy hiểm nhất của thang này.',
    guide: 'Rankin 1957 / van Swieten 1988',
    kw: 'mrs rankin tan phe doc lap chuc nang truoc dot quy ket cuc 90 ngay',
    requireAny: [['pre', 'now']],
    inputs: [
      { k: 'pre', t: 'radio', opt: true, vi: 'mRS TRƯỚC đột quỵ này (nền)', en: 'Pre-stroke mRS', opts: [
        { v: '0', l: '0 — Không triệu chứng' },
        { v: '1', l: '1 — Còn triệu chứng nhưng làm được mọi việc thường ngày' },
        { v: '2', l: '2 — Bỏ một số hoạt động trước đây, vẫn tự lo được' },
        { v: '3', l: '3 — Cần ít trợ giúp, đi lại không cần người đỡ' },
        { v: '4', l: '4 — Không đi lại được nếu không trợ giúp, không tự lo nhu cầu cơ thể' },
        { v: '5', l: '5 — Liệt giường, không tự chủ, chăm sóc liên tục' }] },
      { k: 'now', t: 'radio', opt: true, vi: 'mRS HIỆN TẠI / kết cục (ví dụ 90 ngày)', en: 'Current or outcome mRS', opts: [
        { v: '0', l: '0 — Không triệu chứng' },
        { v: '1', l: '1 — Không tàn phế đáng kể' },
        { v: '2', l: '2 — Tàn phế nhẹ, tự lo được không cần trợ giúp' },
        { v: '3', l: '3 — Tàn phế vừa, cần ít trợ giúp, đi lại không cần đỡ' },
        { v: '4', l: '4 — Tàn phế vừa-nặng' },
        { v: '5', l: '5 — Tàn phế nặng, liệt giường, chăm sóc liên tục' },
        { v: '6', l: '6 — Chết' }] }
    ],
    calc: (s) => {
      const bits = [];
      if (s.pre != null) bits.push(`nền ${s.pre}`);
      if (s.now != null) bits.push(`hiện tại ${s.now}`);
      const n = s.now != null ? +s.now : +s.pre;
      return { val: 'mRS ' + bits.join(' → '), unit: '', lv: n <= 1 ? 'low' : n <= 2 ? 'moderate' : n <= 3 ? 'high' : 'very-high',
        bVi: s.pre != null && +s.pre <= 1 ? 'Nền 0–1 (tiêu chí thường gặp của EVT)' : 'Ghi rõ thời điểm chấm',
        parts: [['mRS trước đột quỵ', s.pre != null ? String(s.pre) : 'chưa chấm'], ['mRS hiện tại/kết cục', s.now != null ? String(s.now) : 'chưa chấm']],
        vi: 'AHA/ASA 2026 không còn dùng mRS nền làm cửa sập: nền 2 trong 6 giờ với ASPECTS ≥6 là COR 2a, nền 3–4 là COR 2b, bên cạnh các bộ tiêu chí COR 1 quen thuộc đòi nền 0–1. Quy ước thử nghiệm: 0–1 kết cục rất tốt, 0–2 độc lập chức năng. Thang thô và thiên về đi lại, nhạy kém với nhận thức, ngôn ngữ, mệt mỏi và trầm cảm; phỏng vấn có cấu trúc cho đồng thuận tốt hơn ấn tượng chung. Không suy mRS từ NIHSS.',
        en: `mRS ${bits.join(', ')}.`, emr: `mRS: ${bits.join(', ')}.` };
    },
    info: {
      use: 'Mô tả tàn phế nền khi xét can thiệp và kết cục chức năng, thường ở 90 ngày.',
      limits: 'Độ 6 (chết) được thêm sau cho phân tích thử nghiệm, không chấm cho người đang sống và không có trong trường nền của app.',
      how: 'Sáu độ từ không triệu chứng đến liệt giường, cộng độ 6 cho tử vong ở trường kết cục. Ranh giới thực tế nhất: cần trợ giúp là ít nhất 3, không đi được nếu thiếu trợ giúp là ít nhất 4.',
      source: 'Rankin J. 1957; van Swieten JC và cộng sự. Interobserver agreement for the assessment of handicap in stroke patients. Stroke. 1988;19:604–607',
      doi: '10.1161/01.str.19.5.604'
    }
  },
  {
    id: 'ich', spec: 'neuro', short: 'ICH Score + ABC/2',
    vi: 'ICH Score — Xuất huyết trong não tự phát',
    en: 'Intracerebral Hemorrhage Score (0–6)',
    sub: 'Tích hợp thể tích máu tụ ABC/2. Số tiên lượng từ năm 2001 và bị ảnh hưởng bởi quyết định rút lui điều trị sớm.',
    guide: 'Hemphill 2001 · AHA/ASA ICH 2026, ESO/EANS 2025',
    kw: 'ich xuat huyet nao abc the tich mau tu hemphill nao that duoi leu',
    inputs: [
      { k: 'age', t: 'num', vi: 'Tuổi (≥ 80 = 1đ)', en: 'Age', u: 'tuổi', r: { phys: [0, 120] } },
      { k: 'gcs', t: 'num', vi: 'GCS thật (13–15 = 0, 5–12 = 1, 3–4 = 2)', en: 'Glasgow Coma Scale', u: 'điểm', r: { phys: [3, 15] },
        hint: 'Nội khí quản thì nhập GCS trước đặt ống kèm thời điểm trong hồ sơ; đừng bịa tổng từ thành phần không đánh giá được.' },
      { k: 'a', t: 'num', vi: 'A — Đường kính lớn nhất trên lát có diện tích máu lớn nhất', en: 'A', u: 'cm', r: { phys: [0.1, 20] } },
      { k: 'b', t: 'num', vi: 'B — Đường kính vuông góc với A, cùng lát', en: 'B', u: 'cm', r: { phys: [0.1, 20] } },
      { k: 'cmode', t: 'radio', row2: true, vi: 'Cách nhập C (chiều dọc)', en: 'C entry', opts: [
        { v: 'direct', l: 'Nhập thẳng C (cm)' }, { v: 'slices', l: 'Đếm lát cắt' }] },
      { k: 'c', t: 'num', show: s => s.cmode === 'direct', vi: 'C — Chiều dọc khối máu', en: 'C', u: 'cm', r: { phys: [0.1, 20] } },
      { k: 'full', t: 'num', show: s => s.cmode === 'slices', vi: 'Số lát đầy (diện tích máu trên 75% lát lớn nhất)', en: 'Full slices', u: 'lát', r: { phys: [0, 200] } },
      { k: 'half', t: 'num', show: s => s.cmode === 'slices', vi: 'Số lát nửa (25–75%; dưới 25% không tính)', en: 'Half slices', u: 'lát', r: { phys: [0, 200] } },
      { k: 'thick', t: 'num', show: s => s.cmode === 'slices', vi: 'Bề dày lát', en: 'Slice thickness', u: 'cm', r: { phys: [0.05, 2] } },
      { k: 'ivh', t: 'radio', row2: true, vi: 'Xuất huyết não thất', en: 'Intraventricular hemorrhage', opts: [{ v: '0', l: 'Không (0đ)' }, { v: '1', l: 'Có (+1đ)' }] },
      { k: 'infra', t: 'radio', row2: true, vi: 'Nguồn dưới lều (thân não/tiểu não)', en: 'Infratentorial origin', opts: [{ v: '0', l: 'Không (0đ)' }, { v: '1', l: 'Có (+1đ)' }] }
    ],
    calc: (s) => {
      const c = s.cmode === 'slices' ? (+s.full + 0.5 * +s.half) * +s.thick : +s.c;
      const vol = +s.a * +s.b * c / 2;
      const pGcs = +s.gcs >= 13 ? 0 : +s.gcs >= 5 ? 1 : 2;
      const pVol = vol >= 30 ? 1 : 0;
      const pAge = +s.age >= 80 ? 1 : 0;
      const total = pGcs + pVol + +s.ivh + +s.infra + pAge;
      const mort = ['0%', '13%', '26%', '72%', '97%', '100%', null][total];
      return { val: total, unit: `/ 6 điểm · ${fmtNum(vol, 1)} mL`,
        lv: total <= 1 ? 'low' : total === 2 ? 'moderate' : total === 3 ? 'high' : 'very-high',
        bVi: mort ? `Tử vong 30 ngày ${mort} trong đoàn hệ 2001` : 'Điểm 6: không có dữ liệu gốc',
        parts: [[`Thể tích ABC/2 = ${fmtNum(+s.a)}×${fmtNum(+s.b)}×${fmtNum(c, 2)}/2`, fmtNum(vol, 1) + ' mL'],
          ['GCS', pGcs + 'đ'], ['Thể tích ≥ 30 mL', pVol + 'đ'], ['Xuất huyết não thất', s.ivh + 'đ'],
          ['Dưới lều', s.infra + 'đ'], ['Tuổi ≥ 80', pAge + 'đ']],
        vi: (mort
          ? `Trong đoàn hệ xây dựng một trung tâm năm 2001 (152 người), điểm ${total} đi kèm tử vong 30 ngày ${mort}.`
          : 'Không người nào trong đoàn hệ gốc đạt 6 điểm, nên app không in một phần trăm bịa ra vẻ chính xác; tiên lượng rõ ràng rất xấu.')
          + ' Con số nhóm này bị ảnh hưởng mạnh bởi rút lui điều trị sớm (tiên đoán tự ứng nghiệm). AHA/ASA xuất huyết não 2026 (17/12/2026) và ESO/EANS 2025 cùng hướng: không dùng một điểm số đơn độc để giới hạn điều trị, và chăm sóc tích cực ít nhất 48 giờ là hợp lý trước khi bàn giới hạn, trừ khi nguyện vọng người bệnh đã rõ. App không gắn cấp khuyến cáo (Class) cho các câu này vì chưa xác minh được trong văn bản gốc. ABC/2 ước lượng quá cao với khối máu không đều hoặc nhiều thùy.',
        en: `ICH Score ${total}/6, volume ${fmtNum(vol, 1)} mL.`,
        emr: `ICH Score: ${total}/6 (thể tích ${fmtNum(vol, 1)} mL theo ABC/2).` };
    },
    info: {
      use: 'Phân tầng độ nặng ban đầu của xuất huyết trong não tự phát và chuẩn hóa trao đổi giữa các ê-kíp.',
      limits: 'Không áp tùy tiện cho xuất huyết chấn thương, u, dị dạng mạch hay chuyển dạng xuất huyết của nhồi máu. Một số máy tính trên mạng in 94% cho điểm 4; số đối chiếu được là 97%.',
      how: 'GCS 0–2, thể tích ≥ 30 mL 1, xuất huyết não thất 1, dưới lều 1, tuổi ≥ 80 1. Thể tích = A×B×C/2, với C đếm lát theo Kothari: lát trên 75% diện tích lớn nhất tính 1, 25–75% tính 0,5, dưới 25% bỏ.',
      source: 'Hemphill JC 3rd và cộng sự. Stroke. 2001;32:891–897; Kothari RU và cộng sự. Stroke. 1996;27:1304–1305; AHA/ASA ICH Guideline 2026; ESO/EANS 2025',
      doi: ''
    }
  },
  {
    id: 'hunt_hess', spec: 'neuro', short: 'Hunt & Hess',
    vi: 'Hunt & Hess — Xuất huyết dưới nhện do phình mạch',
    en: 'Hunt and Hess Grading (I–V)',
    sub: 'Phân độ lâm sàng kinh điển. App không in phần trăm tử vong, vì số liệu lưu hành chênh nhau dữ dội theo thời đại.',
    guide: 'Hunt & Hess 1968 · AHA SAH 2023, ESO 2026',
    kw: 'hunt hess xuat huyet duoi nhen sah phinh mach co that mach',
    inputs: [
      { k: 'g', t: 'radio', vi: 'Tình trạng lâm sàng', en: 'Clinical grade', opts: [
        { v: 'I', l: 'I — Không triệu chứng, hoặc đau đầu nhẹ và cứng gáy nhẹ' },
        { v: 'II', l: 'II — Đau đầu vừa đến nặng, cứng gáy; không khiếm khuyết thần kinh nào ngoài liệt dây sọ' },
        { v: 'III', l: 'III — Ngủ gà/lơ mơ, lú lẫn, hoặc khiếm khuyết khu trú nhẹ' },
        { v: 'IV', l: 'IV — Sững sờ; liệt nửa người vừa đến nặng; có thể cứng mất não sớm, rối loạn thực vật' },
        { v: 'V', l: 'V — Hôn mê sâu; cứng mất não; vẻ hấp hối' }] }
    ],
    calc: (s) => {
      const m = { I: ['low', 'Độ thấp, thuận lợi hơn'], II: ['moderate', 'Độ thấp, thuận lợi hơn'],
        III: ['high', 'Trung gian'], IV: ['very-high', 'Độ cao, nặng'], V: ['very-high', 'Độ cao, nguy kịch'] }[s.g];
      return { val: 'Độ ' + s.g, unit: 'Hunt & Hess', lv: m[0], bVi: m[1],
        vi: 'Độ lâm sàng là yếu tố dự báo sớm mạnh nhưng không quyết định một mình việc điều trị phình mạch. Bản gốc còn xếp xuống hạng kém hơn khi có bệnh toàn thân nặng hoặc co thắt mạch nặng trên chụp mạch; thực hành hiện nay không thống nhất nên app không tự cộng độ. An thần, co giật và não úng thủy làm độ xấu đi tạm thời — chấm lại sau hồi sức hoặc dẫn lưu.',
        en: `Hunt and Hess grade ${s.g}.`, emr: `Hunt & Hess: độ ${s.g}.` };
    },
    info: {
      use: 'Phân độ lâm sàng xuất huyết dưới nhện do vỡ phình mạch.',
      limits: 'Ranh giới giữa các độ mơ hồ, đồng thuận chỉ vừa phải. Không xác thực cho xuất huyết dưới nhện chấn thương và không dùng để chẩn đoán. "Độ 0" cho phình mạch chưa vỡ là quy ước thêm sau nên app không đưa vào.',
      how: 'Năm độ theo đau đầu/cứng gáy, mức ý thức và khiếm khuyết khu trú. Liệt dây sọ đơn độc vẫn là độ II.',
      source: 'Hunt WE, Hess RM. Surgical risk as related to time of intervention in the repair of intracranial aneurysms. J Neurosurg. 1968;28:14–20',
      doi: ''
    }
  },
  {
    id: 'wfns', spec: 'neuro', short: 'WFNS',
    vi: 'WFNS — Phân độ xuất huyết dưới nhện',
    en: 'World Federation of Neurological Surgeons Grading',
    sub: 'Chỉ cần GCS và khiếm khuyết khu trú lớn. GCS 15 kèm yếu cơ không có ô trong bảng gốc, và app nói thẳng điều đó.',
    guide: 'WFNS 1988 · AHA SAH 2023, ESO 2026',
    kw: 'wfns xuat huyet duoi nhen sah gcs khiem khuyet van dong',
    inputs: [
      { k: 'gcs', t: 'num', vi: 'Tổng GCS thật', en: 'Glasgow Coma Scale', u: 'điểm', r: { phys: [3, 15] },
        hint: 'Có thành phần nội khí quản thì không có tổng để xếp WFNS; dùng GCS trước an thần/đặt ống.' },
      { k: 'deficit', t: 'radio', row2: true, vi: 'Khiếm khuyết khu trú lớn (vận động/mất ngôn ngữ)', en: 'Major focal deficit', opts: [
        { v: '0', l: 'Không' }, { v: '1', l: 'Có' }] }
    ],
    calc: (s) => {
      const g = +s.gcs, d = s.deficit === '1';
      if (g === 15 && d) {
        return { val: 'Ngoài bảng gốc', unit: 'GCS 15 kèm khiếm khuyết', lv: 'moderate', bVi: 'Bảng WFNS 1988 không có ô này',
          vi: 'GCS 15 kèm khiếm khuyết vận động không xuất hiện trong bảng gốc, nên app không im lặng xếp vào độ I. Nhiều trung tâm xếp II hoặc III tùy quy ước; ghi riêng "GCS 15, có khiếm khuyết khu trú" trong hồ sơ và theo quy ước của cơ sở.',
          warnings: ['Đừng báo độ I cho trường hợp này.'],
          en: 'WFNS: GCS 15 with focal deficit is not covered by the original table.',
          emr: 'WFNS: GCS 15 kèm khiếm khuyết khu trú (ngoài bảng gốc).' };
      }
      const grade = g === 15 ? 'I' : g >= 13 ? (d ? 'III' : 'II') : g >= 7 ? 'IV' : 'V';
      const lv = grade === 'I' ? 'low' : grade === 'II' ? 'moderate' : grade === 'III' ? 'high' : 'very-high';
      return { val: 'Độ ' + grade, unit: 'WFNS', lv, bVi: (grade === 'IV' || grade === 'V') ? 'Xuất huyết dưới nhện độ cao' : 'Độ ' + grade,
        parts: [['GCS', String(g)], ['Khiếm khuyết khu trú lớn', d ? 'Có' : 'Không']],
        vi: 'Khiếm khuyết chỉ đổi độ ở dải GCS 13–14 (II thành III). Độ IV bao phủ GCS 7–12 nên rất không đồng nhất, và thang không chứa lượng máu trên CT, tuổi hay kích thước phình mạch. App không in phần trăm tử vong cố định.',
        en: `WFNS grade ${grade}.`, emr: `WFNS: độ ${grade} (GCS ${g}${d ? ', có khiếm khuyết' : ''}).` };
    },
    info: {
      use: 'Phân độ xuất huyết dưới nhện tái lập được hơn Hunt & Hess, dựa trên GCS.',
      limits: 'Phụ thuộc hoàn toàn vào chất lượng và thời điểm chấm GCS. WFNS sửa đổi chỉ được bàn trong bài học, app không chấm nó song song vì hai độ cùng tên trong hồ sơ là công thức gây nhầm. Bối cảnh điều trị theo AHA xuất huyết dưới nhện 2023 và ESO 2026.',
      how: 'I: GCS 15 không khiếm khuyết. II: 13–14 không khiếm khuyết. III: 13–14 có khiếm khuyết. IV: 7–12. V: 3–6.',
      source: 'Drake CG (chủ trì). Report of World Federation of Neurological Surgeons Committee on a Universal Subarachnoid Hemorrhage Grading Scale. J Neurosurg. 1988;68:985–986',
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
const CALCULATORS = OLD_CALCULATORS.concat(ICU_CALCULATORS, NEURO_CALCULATORS);
