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
    ? [{ k: 'spo2', level: 'warn', msg: 'SpO₂ > 97%: tỷ số S/F mất độ tin cậy ở vùng phẳng của đường cong phân ly oxy — định nghĩa ARDS toàn cầu chỉ dùng S/F khi SpO₂ ≤ 97%.' }] : [],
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
   Phiên bệnh nhân: trường dùng chung và cách chúng ánh xạ vào từng thang.
   Quy tắc duy nhất, hiển thị rõ trong giao diện: sửa một trường dùng chung ở
   bất cứ đâu (panel phiên hay trong thang điểm) đều cập nhật phiên, xóa trắng
   cũng xóa khỏi phiên.
   ---------------------------------------------------------------------------- */
const PATIENT_FIELDS = [
  { k: 'age', vi: 'Tuổi', u: 'tuổi', r: { phys: [0, 120] } },
  { k: 'sex', vi: 'Giới tính', t: 'radio', opts: [{ v: 'male', l: 'Nam' }, { v: 'female', l: 'Nữ' }] },
  { k: 'wt', vi: 'Cân nặng', u: 'kg', r: { phys: [2, 400] } },
  { k: 'ht', vi: 'Chiều cao', u: 'cm', r: { phys: [50, 250] } },
  { k: 'sbp', vi: 'Huyết áp tâm thu', u: 'mmHg', r: { phys: [30, 320] } },
  { k: 'dbp', vi: 'Huyết áp tâm trương', u: 'mmHg', r: { phys: [10, 220] } },
  { k: 'hr', vi: 'Nhịp tim', u: 'lần/phút', r: { phys: [10, 320] } },
  { k: 'cr', vi: 'Creatinine huyết thanh', ut: { si: 'µmol/L', cv: 'mg/dL', f: 1 / 88.4 }, r: { phys: [10, 3000] } },
  { k: 'glu', vi: 'Đường huyết', ut: { si: 'mmol/L', cv: 'mg/dL', f: 18.018 }, r: { phys: [0.5, 120] } }
];

/* Khóa trường trong thang -> khóa phiên. Chỉ ánh xạ trường số (và giới tính
   dạng radio), nên ô tích trùng tên như spesi.hr không bao giờ bị đụng tới. */
const PATIENT_KEY_MAP = { age: 'age', wt: 'wt', ht: 'ht', sbp: 'sbp', dbp: 'dbp', hr: 'hr', cr: 'cr', scr: 'cr', curr: 'cr', glu: 'glu' };

function patientKeyFor(calc, inp) {
  if (inp.noPatient) return null;
  if (inp.t === 'radio' && inp.k === 'sex') return 'sex';
  if (inp.t !== 'num') return null;
  // Tuổi chẩn đoán, creatinine nền, creatinine niệu... không phải số đo hiện tại
  return PATIENT_KEY_MAP[inp.k] || null;
}

/* Giá trị suy ra trong phiên (eGFR đã tính, GCS đã chấm) tự điền sang thang
   khác cần chúng, người dùng vẫn sửa được tại chỗ. */
const DERIVED_MAP = { egfr: 'egfr', gcs: 'gcs', mapv: 'map' };
function derivedKeyFor(calc, inp) {
  if (inp.t !== 'num') return null;
  return DERIVED_MAP[inp.k] || null;
}

/* ----------------------------------------------------------------------------
   Gói theo tình huống lâm sàng
   ---------------------------------------------------------------------------- */
const BUNDLES = [
  { id: 'af', label: 'Rung nhĩ', en: 'Atrial fibrillation', icon: '♥',
    desc: 'Nguy cơ đột quỵ, nguy cơ chảy máu, chức năng thận để xét liều chống đông và QTc.',
    calcs: ['cha2ds2va', 'hasbled', 'crcl', 'qtc'] },
  { id: 'ckd', label: 'Bệnh thận mạn', en: 'Chronic kidney disease', icon: '◐',
    desc: 'eGFR, giai đoạn KDIGO G–A, độ thanh thải để chỉnh liều và nguy cơ suy thận KFRE.',
    calcs: ['egfr', 'kdigo_ckd', 'crcl', 'kfre'] },
  { id: 'copd', label: 'COPD', en: 'COPD', icon: '≋',
    desc: 'Nhóm GOLD, khó thở mMRC, gánh nặng triệu chứng CAT và tiên lượng BODE.',
    calcs: ['gold', 'mmrc', 'cat', 'bode'] },
  { id: 'stroke', label: 'Đột quỵ cấp', en: 'Acute stroke', icon: '⚡',
    desc: 'Đường huyết loại trừ giả đột quỵ, NIHSS, GCS, ASPECTS/pc-ASPECTS và mRS trước đột quỵ. App chấm điểm, không tự ra chỉ định tiêu sợi huyết hay lấy huyết khối.',
    calcs: ['glucose', 'nihss', 'gcs', 'aspects', 'pc_aspects', 'mrs'] },
  { id: 'sepsis', label: 'Nhiễm khuẩn / suy cơ quan', en: 'Sepsis & organ failure', icon: '✚',
    desc: 'NEWS2, qSOFA, SOFA, CURB-65, tỷ số P/F và khí máu động mạch.',
    calcs: ['news2', 'qsofa', 'sofa', 'curb65', 'pf', 'abg'] },
  { id: 'acs', label: 'Đau ngực / hội chứng vành cấp', en: 'Acute coronary syndrome', icon: '∿',
    desc: 'HEART, TIMI, GRACE và Killip trong cùng một phiên.',
    calcs: ['heart', 'timi', 'grace', 'killip'] }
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
  score2:{guide:null,ranges:{age:{phys:[0,120],apply:[40,89],unit:'tuổi'},sbp:{phys:[50,300],apply:null,unit:'mmHg'},tc:{phys:[1,20],apply:null,unit:'mmol/L'},hdl:{phys:[0.2,4],apply:null,unit:'mmol/L'}},
    info:{use:'Ước tính nguy cơ biến cố tim mạch xơ vữa tử vong và không tử vong trong 10 năm ở người 40–89 tuổi chưa có bệnh tim mạch, để hỗ trợ quyết định phòng ngừa nguyên phát.',limits:'Không dùng khi đã có ASCVD, đái tháo đường, bệnh thận mạn hoặc rối loạn lipid/huyết áp di truyền; mô hình hiệu chuẩn theo bốn vùng tử vong tim mạch châu Âu nên không có vùng chính thức cho Việt Nam và con số tuyệt đối chỉ nên xem là tham khảo.',how:'Mô hình hồi quy nguy cơ cạnh tranh theo giới, tuổi, hút thuốc, huyết áp tâm thu, cholesterol toàn phần và HDL-C, có tương tác với tuổi, rồi hiệu chuẩn lại theo vùng nguy cơ; 40–69 tuổi dùng SCORE2, từ 70 tuổi dùng SCORE2-OP.',source:'SCORE2 Working Group, Eur Heart J 2021; SCORE2-OP Working Group, Eur Heart J 2021; ESC phòng ngừa 2021 và cập nhật rối loạn lipid ESC/EAS 2025',doi:''}},
  cha2ds2va:{guide:'ESC 2024 AF',ranges:{},
    info:{use:'Hỗ trợ quyết định chống đông đường uống ở người rung nhĩ không có van cơ học hay hẹp van hai lá vừa–nặng.',limits:'Không thay thế đánh giá riêng cho bệnh cơ tim phì đại, amyloidosis, hẹp van hai lá vừa–nặng hoặc van cơ học; điểm 1 cần quyết định chung với người bệnh sau khi xử lý yếu tố chảy máu có thể sửa được.',how:'Cộng 1 điểm cho suy tim, tăng huyết áp, đái tháo đường, bệnh mạch máu và tuổi 65–74; 2 điểm cho tuổi từ 75 và tiền sử đột quỵ/TIA/thuyên tắc, tối đa 8. ESC 2024 khuyến cáo chống đông từ 2 điểm và nên cân nhắc ở 1 điểm.',source:'2024 ESC Guidelines for the management of atrial fibrillation, Eur Heart J 2024',doi:'10.1093/eurheartj/ehae176'}},
  hasbled:{guide:'Pisters 2010 · ESC 2024 (không chỉ định thang cụ thể)',ranges:{},
    info:{use:'Hệ thống hóa việc tìm yếu tố nguy cơ chảy máu có thể sửa được ở người rung nhĩ dùng chống đông và xác định ai cần theo dõi sát hơn.',limits:'ESC 2024 không khuyến cáo một thang chảy máu cụ thể và nói rõ không dùng thang chảy máu để quyết định bắt đầu hay ngừng chống đông; khả năng dự báo chỉ ở mức khiêm tốn.',how:'Chín mục, mỗi mục 1 điểm: tăng huyết áp không kiểm soát, suy thận, suy gan, đột quỵ, chảy máu trước đó, INR dao động, tuổi trên 65, thuốc làm tăng chảy máu và rượu quá mức. Từ 3 điểm thường được xem là nguy cơ cao.',source:'Pisters R và cs., Chest 2010; bối cảnh sử dụng theo ESC rung nhĩ 2024',doi:''}},
  heart:{guide:null,ranges:{},
    info:{use:'Phân tầng nguy cơ biến cố tim mạch lớn trong khoảng sáu tuần ở người đau ngực cấp tại cấp cứu, cùng với troponin nối tiếp và đánh giá lâm sàng.',limits:'Không dùng đơn độc để cho xuất viện, đặc biệt khi đau ngực đang diễn tiến, huyết động không ổn định, ECG thiếu máu rõ hoặc troponin độ nhạy cao chưa đủ thời gian; mục bệnh sử mang tính chủ quan.',how:'Năm thành phần History, ECG, Age, Risk factors và Troponin, mỗi thành phần 0–2 điểm, tổng 0–10; thường chia 0–3 thấp, 4–6 trung bình và 7–10 cao.',source:'Six AJ và cs., Neth Heart J 2008; Backus BE và cs., Int J Cardiol 2013',doi:''}},
  timi:{guide:null,ranges:{},
    info:{use:'Ước tính tiên lượng sớm trong đau thắt ngực không ổn định/NSTEMI hoặc STEMI bằng hai thang riêng biệt.',limits:'Hai thang có đầu ra và mốc thời gian khác nhau nên không được trộn; chúng ra đời trước thực hành troponin độ nhạy cao và tái tưới máu hiện đại, vì vậy phần trăm tuyệt đối có thể lệch với quần thể ngày nay.',how:'UA/NSTEMI cộng bảy mục nhị phân để ước tính tử vong, nhồi máu mới/tái phát hoặc tái tưới máu khẩn trong 14 ngày; STEMI cộng điểm có trọng số 0–14 để ước tính tử vong 30 ngày.',source:'Antman EM và cs., JAMA 2000 (UA/NSTEMI); Morrow DA và cs., Circulation 2001 (STEMI)',doi:''}},
  grace:{guide:'ESC ACS 2023 · GRACE gốc 2003',ranges:{age:{phys:[0,120],apply:null,unit:'tuổi'},hr:{phys:[20,300],apply:null,unit:'lần/phút'},sbp:{phys:[30,300],apply:null,unit:'mmHg'},cr:{phys:[10,3000],apply:null,unit:'µmol/L'}},
    info:{use:'Phân tầng nguy cơ tử vong lúc nhập viện trong hội chứng vành cấp; điểm trên 140 là một tiêu chí nguy cơ cao của NSTE-ACS trong ESC 2023.',limits:'Bảng điểm trong app là nomogram GRACE gốc cho tử vong nội viện, không phải mô hình liên tục GRACE 2.0; ngưỡng và phần trăm cho STEMI, NSTE-ACS, nội viện và sáu tháng không giống nhau nên không nên gộp một câu diễn giải.',how:'Cộng điểm theo dải tuổi, nhịp tim, huyết áp tâm thu và creatinine, cộng Killip 0/20/39/59, ngừng tuần hoàn 39, lệch ST 28 và men tim tăng 14; tổng tối đa 372.',source:'Granger CB và cs., Arch Intern Med 2003; ESC hội chứng vành cấp 2023',doi:''}},
  killip:{guide:null,ranges:{},
    info:{use:'Mô tả nhanh mức suy tim sung huyết đi kèm nhồi máu cơ tim cấp lúc khám.',limits:'Chỉ là phân độ lâm sàng, không xác định nguyên nhân hay thay siêu âm tim; phần trăm tử vong kèm theo thay đổi mạnh theo thời đại tái tưới máu nên không nên trình bày như tiên lượng cố định cho từng người.',how:'Độ I không suy tim, II ran ẩm/T3/tĩnh mạch cổ nổi, III phù phổi, IV sốc tim.',source:'Killip T, Kimball JT, Am J Cardiol 1967',doi:''}},
  scai:{guide:'SCAI 2022',ranges:{},
    info:{use:'Xếp giai đoạn sốc tim từ nguy cơ đến nguy kịch để trao đổi trong nhóm điều trị và theo dõi diễn tiến huyết động.',limits:'Cần dữ liệu tưới máu mô, lactate, huyết áp, thuốc vận mạch và đáp ứng điều trị; chỉ chọn một mô tả tổng quát thì dễ xếp sai, nhất là giữa B, C và D.',how:'A nguy cơ, B bắt đầu tụt huyết áp nhưng chưa giảm tưới máu, C sốc kinh điển có giảm tưới máu, D xấu đi dù điều trị, E nguy kịch; thêm ký hiệu A nếu có ngừng tuần hoàn.',source:'Naidu SS và cs., SCAI SHOCK Stage Classification Expert Consensus Update, J Soc Cardiovasc Angiogr Interv 2022',doi:''}},
  nyha:{guide:null,ranges:{},
    info:{use:'Ghi nhận mức hạn chế hoạt động do triệu chứng suy tim và theo dõi thay đổi cơ năng theo thời gian.',limits:'Mang tính chủ quan và bị ảnh hưởng bởi bệnh phổi, thiếu máu, béo phì hay ít vận động; không chẩn đoán suy tim và không thay phân suất tống máu hay peptide lợi niệu.',how:'Độ I không hạn chế hoạt động thường, II hạn chế nhẹ, III hạn chế rõ và IV có triệu chứng cả khi nghỉ.',source:'New York Heart Association, Nomenclature and Criteria for Diagnosis of Diseases of the Heart, 1964',doi:''}},
  framingham:{guide:null,ranges:{},
    info:{use:'Tiêu chuẩn dịch tễ kinh điển hỗ trợ nhận diện hội chứng suy tim sung huyết từ triệu chứng và dấu hiệu.',limits:'Không phải con đường chẩn đoán hiện đại đơn độc; nhiều mục không đặc hiệu và cần peptide lợi niệu, ECG, X-quang và siêu âm tim để xác định kiểu hình cùng nguyên nhân.',how:'Đạt tiêu chuẩn khi có ít nhất hai tiêu chuẩn chính, hoặc một chính kèm ít nhất hai phụ, với điều kiện tiêu chuẩn phụ không giải thích tốt hơn bởi bệnh khác.',source:'McKee PA và cs., N Engl J Med 1971 (Framingham Heart Study)',doi:''}},
  ehra:{guide:'ESC 2024 AF',ranges:{},
    info:{use:'Đánh giá gánh nặng triệu chứng rung nhĩ trước và sau thay đổi điều trị kiểm soát tần số hoặc nhịp.',limits:'Triệu chứng khó thở, mệt hay hồi hộp có thể do bệnh đồng mắc; phân độ không quyết định chống đông.',how:'mEHRA 1 không triệu chứng, 2a nhẹ và không gây khó chịu, 2b gây khó chịu nhưng chưa hạn chế sinh hoạt, 3 hạn chế sinh hoạt, 4 làm ngừng sinh hoạt.',source:'Wynn GJ và cs., Europace 2014; ESC rung nhĩ 2024',doi:''}},
  padua:{guide:null,ranges:{},
    info:{use:'Ước tính nguy cơ thuyên tắc huyết khối tĩnh mạch ở người bệnh nội khoa nhập viện để cân nhắc dự phòng.',limits:'Không áp dụng máy móc cho phẫu thuật, thai kỳ, ung thư ngoại trú hay người đã chống đông; luôn phải đánh giá chảy máu và tình trạng vận động dự kiến.',how:'Cộng 3 điểm cho ung thư hoạt động, VTE trước đó, giảm vận động ít nhất ba ngày và tăng đông đã biết; 2 cho chấn thương/phẫu thuật gần đây; 1 cho sáu mục còn lại. Từ 4 điểm là nguy cơ cao trong nghiên cứu gốc.',source:'Barbar S và cs., J Thromb Haemost 2010',doi:''}},
  improve:{guide:null,ranges:{},
    info:{use:'Ước tính nguy cơ chảy máu nặng và có ý nghĩa lâm sàng trong lúc nằm viện ở người bệnh nội khoa cấp, để đặt cạnh nguy cơ VTE.',limits:'Không phải chống chỉ định tuyệt đối với dự phòng bằng thuốc; quyết định còn phụ thuộc tổn thương đang chảy máu, thủ thuật sắp tới, tiểu cầu và khả năng dùng biện pháp cơ học.',how:'Cộng 13 yếu tố có trọng số từ 1 đến 4,5 điểm, tránh cộng trùng hai dải tuổi và hai mức suy thận; từ 7 điểm là nguy cơ chảy máu cao.',source:'Decousus H và cs., Chest 2011 (IMPROVE)',doi:''}},
  wells:{guide:null,ranges:{},
    info:{use:'Ước tính xác suất lâm sàng trước xét nghiệm khi nghi thuyên tắc phổi hoặc huyết khối tĩnh mạch sâu chi dưới, nhằm chọn D-dimer hay hình ảnh.',limits:'Không dùng để trì hoãn hồi sức/CTPA khi huyết động không ổn định; thang DVT không dành cho chi trên, còn mục chẩn đoán khả dĩ nhất phụ thuộc phán đoán lâm sàng. D-dimer phải theo ngưỡng xét nghiệm và phác đồ đã chọn.',how:'PE cộng bảy mục có trọng số, trên 4 là nhiều khả năng trong mô hình hai mức. DVT gốc có chín mục dương mỗi mục 1 điểm và trừ 2 nếu chẩn đoán khác ít nhất cũng khả dĩ; từ 2 là nhiều khả năng.',source:'Wells PS và cs., Lancet 1997 và N Engl J Med 2003 (DVT); Wells PS và cs., Thromb Haemost 2000 (PE)',doi:''}},
  spesi:{guide:null,ranges:{},
    info:{use:'Nhận diện nhóm thuyên tắc phổi cấp nguy cơ tử vong 30 ngày thấp khi không có mục nào, sau khi đã loại trừ mất ổn định huyết động.',limits:'Điểm từ 1 không tự nó phân biệt nguy cơ trung bình-thấp với trung bình-cao; vẫn cần hình ảnh thất phải và troponin theo ESC, và quyết định xuất viện còn phụ thuộc oxy, đau, bệnh đồng mắc cùng điều kiện theo dõi.',how:'Sáu mục mỗi mục 1 điểm: tuổi trên 80, ung thư, bệnh tim phổi mạn, nhịp tim từ 110, huyết áp tâm thu dưới 100 và SpO2 dưới 90%; 0 là thấp, từ 1 là không thấp.',source:'Jiménez D và cs., Arch Intern Med 2010',doi:''}},
  h2fpef:{guide:null,ranges:{},
    info:{use:'Ước tính xác suất HFpEF ở người khó thở khi gắng sức chưa rõ nguyên nhân và phân suất tống máu bảo tồn.',limits:'Nhóm 2–5 thường chưa kết luận được và có thể cần siêu âm gắng sức hoặc huyết động xâm lấn; rung nhĩ chiếm 3 điểm nên thang dễ cao dù khó thở do nguyên nhân khác.',how:'BMI trên 30 được 2, rung nhĩ 3, còn dùng ít nhất hai thuốc hạ áp, áp lực động mạch phổi tâm thu trên 35 mmHg, tuổi trên 60 và E/e′ trên 9 mỗi mục 1; tổng 0–9.',source:'Reddy YNV và cs., Circulation 2018',doi:'10.1161/CIRCULATIONAHA.118.034646'}},
  qtc:{guide:null,ranges:{qt:{phys:[200,800],apply:null,unit:'ms'},hr:{phys:[20,300],apply:null,unit:'lần/phút'}},
    info:{use:'Chuẩn hóa khoảng QT theo nhịp tim để sàng lọc QT kéo dài và theo dõi thuốc có nguy cơ xoắn đỉnh.',limits:'Công thức kém tin cậy khi QRS rộng, rung nhĩ, sóng U dính sóng T hoặc nhịp rất nhanh/chậm; ngưỡng 450/460 ms chủ yếu gắn với Bazett, nên phải nói rõ công thức nào đang được dùng để gắn nhãn.',how:'RR tính bằng giây. Bazett lấy QT chia căn bậc hai RR; Fridericia lấy QT chia căn bậc ba RR và thường ít lệch hơn ở nhịp cực trị.',source:'Bazett HC, Heart 1920; Fridericia LS, Acta Med Scand 1920',doi:''}},
  map:{guide:null,ranges:{sbp:{phys:[30,300],apply:null,unit:'mmHg'},dbp:{phys:[10,200],apply:null,unit:'mmHg'}},
    info:{use:'Ước tính áp lực tưới máu động mạch trung bình từ huyết áp tâm thu và tâm trương đo không xâm lấn.',limits:'Công thức một phần ba chỉ là xấp xỉ và sai lệch khi nhịp rất nhanh, loạn nhịp, hẹp/hở van động mạch chủ nặng hoặc dùng bóng đối xung; mục tiêu 65 mmHg không phải mục tiêu chung cho mọi bệnh cảnh.',how:'MAP xấp xỉ bằng huyết áp tâm thu cộng hai lần huyết áp tâm trương, tất cả chia ba.',source:'Sinh lý tim mạch chuẩn; bối cảnh mục tiêu ban đầu trong sốc nhiễm khuẩn: Surviving Sepsis Campaign 2021',doi:''}},
  gold:{guide:'GOLD 2025 (logic hiện tại)',ranges:{fev1:{phys:[5,150],apply:null,unit:'% dự đoán'},cat:{phys:[0,40],apply:null,unit:'điểm'},em:{phys:[0,20],apply:null,unit:'đợt'},es:{phys:[0,20],apply:null,unit:'đợt'}},
    info:{use:'Sau khi đã xác nhận COPD bằng hô hấp ký, phân mức giới hạn luồng khí và nhóm ABE để chọn điều trị duy trì ban đầu.',limits:'FEV1 phần trăm dự đoán một mình không chẩn đoán COPD; cần FEV1/FVC sau giãn phế quản dưới 0,7 và bối cảnh lâm sàng. Logic nhóm E trong app là ngưỡng GOLD 2025, vì GOLD 2026 đã điều chỉnh tiêu chí quanh một đợt cấp vừa.',how:'GOLD 1–4 theo FEV1 từ 80, 50–79, 30–49 và dưới 30% dự đoán. Trong bản 2025, E khi có ít nhất hai đợt cấp vừa hoặc một đợt nhập viện; còn lại B nếu mMRC từ 2 hay CAT từ 10, bằng không là A.',source:'Global Initiative for Chronic Obstructive Lung Disease, GOLD Report 2025; đối chiếu thay đổi trong GOLD Report 2026',doi:''}},
  mmrc:{guide:'GOLD 2026',ranges:{},
    info:{use:'Đo mức khó thở liên quan hoạt động hằng ngày, thường dùng trong đánh giá triệu chứng COPD.',limits:'Chỉ đo khó thở, không đo ho, đờm, giấc ngủ hay năng lượng; bệnh tim, thiếu máu và thể lực kém cũng làm điểm cao.',how:'Chọn một độ từ 0, chỉ khó thở khi gắng sức nặng, đến 4, quá khó thở để ra khỏi nhà hoặc thay quần áo; từ 2 thường xem là nhiều triệu chứng trong GOLD.',source:'Bestall JC và cs., Thorax 1999; GOLD Report 2026',doi:''}},
  cat:{guide:'GOLD 2026',ranges:{},
    info:{use:'Đo tác động tổng thể của COPD lên sức khỏe bằng tám câu hỏi do người bệnh tự đánh giá.',limits:'Không chẩn đoán COPD và không thay tiền sử đợt cấp hay hô hấp ký; điểm có thể tăng do bệnh đồng mắc và trạng thái tâm lý.',how:'Tám mục, mỗi mục 0–5, tổng 0–40; dưới 10 là tác động thấp, 10–20 trung bình, 21–30 cao và trên 30 rất cao.',source:'Jones PW và cs., Eur Respir J 2009; GOLD Report 2026',doi:''}},
  arf:{guide:'Chưa xác minh nguồn chuẩn',ranges:{},
    info:{use:'Nhắc nhanh các dấu hiệu nặng của suy hô hấp cấp trong lúc đang đánh giá và hỗ trợ oxy.',limits:'Đây là bảng ghép lâm sàng chưa tìm thấy nghiên cứu thẩm định hay văn bản gốc đủ rõ trong lần rà soát này; không nên dùng nhãn trung bình/nặng/nguy kịch của nó để quyết định đặt nội khí quản thay cho khám, khí máu và đáp ứng điều trị.',how:'App lấy mức nặng nhất trong năm mục tri giác, nhịp thở, SpO2, tím tái/vã mồ hôi và pH; cách lấy giá trị lớn nhất này chưa được thẩm định như một thang điểm.',source:'Chưa xác minh được tài liệu gốc của bảng ghép này',doi:''}},
  curb65:{guide:null,ranges:{},
    info:{use:'Hỗ trợ tiên lượng tử vong 30 ngày và quyết định nơi điều trị trong viêm phổi mắc phải cộng đồng ở người lớn.',limits:'Không xét giảm oxy máu, bệnh đồng mắc, khả năng uống thuốc hay hoàn cảnh xã hội; người trẻ nặng có thể điểm thấp. CRB-65 bỏ urea có ngưỡng riêng, không phải chỉ để trống một mục của CURB-65.',how:'Mỗi mục lú lẫn mới, urea trên 7 mmol/L, nhịp thở từ 30, huyết áp thấp và tuổi từ 65 được 1 điểm; 0–1 thấp, 2 trung bình, 3–5 cao.',source:'Lim WS và cs., Thorax 2003',doi:''}},
  pf:{guide:null,ranges:{pao2:{phys:[20,700],apply:null,unit:'mmHg'},spo2:{phys:[30,100],apply:null,unit:'%'},fio2:{phys:[21,100],apply:null,unit:'%'}},
    info:{use:'Chuẩn hóa mức oxy hóa theo FiO2 và, khi đủ các tiêu chí còn lại, xếp mức ARDS ở người đặt nội khí quản.',limits:'Tỷ số một mình không chẩn đoán ARDS; cần khởi phát trong một tuần, mờ hai bên không giải thích đủ bởi suy tim/quá tải dịch và điều kiện hỗ trợ hô hấp. S/F chỉ dùng khi SpO2 không quá 97%.',how:'P/F bằng PaO2 mmHg chia FiO2 dạng thập phân; S/F thay PaO2 bằng SpO2 phần trăm. ARDS đặt nội khí quản: nhẹ P/F trên 200 đến 300, trung bình trên 100 đến 200, nặng không quá 100, với PEEP ít nhất 5 cmH2O.',source:'Matthay MA và cs., A New Global Definition of ARDS, Am J Respir Crit Care Med 2024',doi:'10.1164/rccm.202303-0558WS'}},
  act:{guide:'GINA 2026',ranges:{},
    info:{use:'Đánh giá kiểm soát triệu chứng hen trong bốn tuần qua ở người từ 12 tuổi và theo dõi đáp ứng điều trị.',limits:'Không đo nguy cơ đợt cấp tương lai, chức năng phổi, kỹ thuật hít hay tuân thủ; điểm tốt vẫn có thể đi kèm nguy cơ đợt cấp cao.',how:'Năm câu hỏi, mỗi câu 1–5, tổng 5–25; 25 là kiểm soát hoàn toàn, 20–24 kiểm soát tốt và không quá 19 là chưa kiểm soát tốt.',source:'Nathan RA và cs., J Allergy Clin Immunol 2004; GINA Strategy Report 2026',doi:''}},
  bode:{guide:null,ranges:{},
    info:{use:'Tiên lượng sống còn COPD bằng chỉ số đa chiều gồm dinh dưỡng, tắc nghẽn, khó thở và khả năng gắng sức.',limits:'Cần nghiệm pháp đi bộ sáu phút chuẩn hóa; phần trăm sống còn từ đoàn hệ cũ không nên xem là dự báo cá nhân chính xác trong điều trị hiện đại.',how:'BMI không quá 21 được 1; FEV1, mMRC và quãng đi bộ sáu phút mỗi mục 0–3 theo dải công bố, tổng 0–10.',source:'Celli BR và cs., N Engl J Med 2004',doi:''}},
  score2dm:{guide:'ESC 2023 đái tháo đường',ranges:{age:{phys:[0,120],apply:[40,69],unit:'tuổi'},sbp:{phys:[50,300],apply:null,unit:'mmHg'},tc:{phys:[1,20],apply:null,unit:'mmol/L'},hdl:{phys:[0.2,4],apply:null,unit:'mmol/L'},dmAge:{phys:[0,120],apply:null,unit:'tuổi'},hba1c:{phys:[3,20],apply:null,unit:'%'},egfr:{phys:[2,200],apply:null,unit:'mL/min/1,73m²'}},
    info:{use:'Ước tính nguy cơ tim mạch 10 năm ở người đái tháo đường típ 2 từ 40 đến 69 tuổi chưa có ASCVD hay tổn thương cơ quan đích nặng.',limits:'Mô hình hiệu chuẩn cho châu Âu và không có vùng Việt Nam; tổn thương cơ quan đích nặng của ESC rộng hơn hai ví dụ trong app. Bản này đã sửa lỗi tương tác tuổi–đái tháo đường của bản trước theo phụ lục phương pháp gốc.',how:'Mở rộng SCORE2 bằng tuổi chẩn đoán đái tháo đường, HbA1c IFCC và log eGFR cùng số hạng bình phương, rồi hiệu chuẩn theo giới và vùng nguy cơ châu Âu.',source:'SCORE2-Diabetes Working Group, Eur Heart J 2023; ESC đái tháo đường và bệnh tim mạch 2023',doi:'10.1093/eurheartj/ehad260'}},
  bmi:{guide:null,ranges:{wt:{phys:[2,400],apply:null,unit:'kg'},ht:{phys:[50,250],apply:null,unit:'cm'}},
    info:{use:'Phân loại cân nặng người trưởng thành châu Á, đồng thời tính diện tích da và cân nặng lý tưởng tham khảo.',limits:'BMI không phân biệt cơ với mỡ và không dùng các ngưỡng này cho trẻ em, thai kỳ hay phù/cổ trướng nhiều; vòng eo vẫn cần thiết. Cân nặng lý tưởng Devine không phải cân nặng mục tiêu cho mọi quyết định liều thuốc.',how:'BMI bằng kg chia bình phương chiều cao mét; ngưỡng châu Á 23, 25 và 30. BSA Mosteller bằng căn bậc hai của cân nặng nhân chiều cao cm chia 3600.',source:'IDI/WPRO, The Asia-Pacific Perspective 2000; Mosteller RD, N Engl J Med 1987; Devine BJ 1974',doi:''}},
  glucose:{guide:null,ranges:{glu:{phys:[0.5,100],apply:null,unit:'mmol/L'},a1c:{phys:[3,20],apply:null,unit:'%'}},
    info:{use:'Quy đổi glucose giữa mmol/L và mg/dL, và diễn giải HbA1c thành glucose trung bình ước tính để trao đổi với người bệnh.',limits:'eAG là giá trị trung bình quần thể, không thay glucose đo thật; HbA1c lệch khi thiếu máu, bệnh huyết sắc tố, thai kỳ, suy thận nặng hoặc hồng cầu sống bất thường.',how:'Glucose mg/dL xấp xỉ mmol/L nhân 18,018. eAG mg/dL bằng 28,7 nhân HbA1c trừ 46,7; bản mmol/L trong app là 1,59 nhân HbA1c trừ 2,59.',source:'Nathan DM và cs., Diabetes Care 2008 (ADAG); ADA Standards of Care 2026',doi:''}},
  corr_na:{guide:'Katz 1973 · Hillier 1999',ranges:{na:{phys:[80,200],apply:null,unit:'mmol/L'},glu:{phys:[0.5,100],apply:null,unit:'mmol/L'}},
    info:{use:'Ước tính natri sẽ ra sao khi glucose trở về gần bình thường trong tăng glucose máu nặng, hỗ trợ hiểu trương lực và chọn dịch.',limits:'Là hiệu chỉnh kinh nghiệm, không phải natri đo được; hai hệ số cho kết quả khác nhau đáng kể ở glucose rất cao và không nên dùng một mình để quyết định tốc độ truyền.',how:'Cộng 1,6 theo Katz hoặc 2,4 theo Hillier cho mỗi 5,55 mmol/L glucose vượt 5,55 mmol/L.',source:'Katz MA, N Engl J Med 1973; Hillier TA và cs., Am J Med 1999',doi:''}},
  osm_ag:{guide:null,ranges:{na:{phys:[80,200],apply:null,unit:'mmol/L'},cl:{phys:[50,170],apply:null,unit:'mmol/L'},hco3:{phys:[2,60],apply:null,unit:'mmol/L'},glu:{phys:[0.5,100],apply:null,unit:'mmol/L'},urea:{phys:[0.5,100],apply:null,unit:'mmol/L'},alb:{phys:[5,70],apply:null,unit:'g/L'}},
    info:{use:'Tính áp lực thẩm thấu huyết thanh và khoảng trống anion có hiệu chỉnh albumin khi đánh giá tăng glucose máu hay toan chuyển hóa.',limits:'Tiêu chí HHS dùng áp lực thẩm thấu hiệu quả không có urea; app hiện cả hai và chỉ so số hiệu quả với mốc 320. Khoảng tham chiếu anion gap phụ thuộc xét nghiệm.',how:'Áp lực thẩm thấu toàn phần bằng hai lần natri cộng glucose cộng urea, đều theo mmol/L. Anion gap bằng natri trừ clorua trừ bicarbonate, rồi cộng 0,25 cho mỗi g/L albumin dưới 40.',source:'Figge J và cs., J Lab Clin Med 1998; ADA Standards of Care 2026 cho bối cảnh cấp cứu tăng glucose',doi:''}},
  corr_ca:{guide:null,ranges:{ca:{phys:[0.5,5],apply:null,unit:'mmol/L'},alb:{phys:[5,70],apply:null,unit:'g/L'}},
    info:{use:'Ước tính canxi toàn phần khi albumin bất thường và chưa có canxi ion hóa.',limits:'Hiệu chỉnh thường sai ở bệnh thận mạn, bệnh nặng, rối loạn pH hay paraprotein; quyết định quan trọng nên dựa trên canxi ion hóa.',how:'Canxi hiệu chỉnh mmol/L bằng canxi đo cộng 0,02 nhân hiệu 40 trừ albumin g/L.',source:'Payne RB và cs., Br Med J 1973',doi:''}},
  bwps:{guide:null,ranges:{},
    info:{use:'Hỗ trợ nhận diện cơn bão giáp từ nhiệt độ, thần kinh, tiêu hóa-gan, nhịp tim, suy tim, rung nhĩ và yếu tố thúc đẩy.',limits:'Nhiễm khuẩn và bệnh nặng khác có thể làm điểm cao, trong khi chẹn beta hay hạ sốt có thể làm điểm thấp giả; không chờ đủ điểm mới điều trị nếu lâm sàng rất gợi ý.',how:'Cộng điểm có trọng số của bảy nhóm; dưới 25 ít khả năng, 25–44 dọa bão giáp và từ 45 rất gợi ý bão giáp trong thang gốc.',source:'Burch HB, Wartofsky L, Endocrinol Metab Clin North Am 1993',doi:''}},
  findrisc:{guide:null,ranges:{},
    info:{use:'Sàng lọc không xâm lấn nguy cơ đái tháo đường típ 2 trong 10 năm để quyết định ai nên xét nghiệm glucose hoặc HbA1c.',limits:'Ngưỡng BMI và vòng eo lấy từ quần thể Phần Lan nên có thể kém nhạy ở người Việt Nam, nơi nguy cơ tăng ở BMI thấp hơn; điểm không chẩn đoán đái tháo đường.',how:'Tám câu hỏi về tuổi, BMI, vòng eo, vận động, rau quả, thuốc tăng huyết áp, glucose cao trước đây và tiền sử gia đình, tổng 0–26.',source:'Lindström J, Tuomilehto J, Diabetes Care 2003',doi:''}},
  lt4:{guide:null,ranges:{wt:{phys:[2,400],apply:null,unit:'kg'}},
    info:{use:'Ước tính liều levothyroxine thay thế đầy đủ ở người trưởng thành suy giáp nguyên phát và nhắc khởi liều thấp khi cao tuổi hay bệnh mạch vành.',limits:'Không áp dụng máy móc cho suy giáp trung ương, sau ung thư tuyến giáp cần ức chế TSH, hấp thu kém hay béo phì nặng. Thai kỳ cần chỉnh theo liều trước thai và TSH từng tam cá nguyệt, không chỉ nhân cân nặng hiện tại.',how:'Liều đầy đủ thường khoảng 1,6 mcg/kg/ngày ở người trẻ khỏe; người cao tuổi hoặc bệnh mạch vành thường bắt đầu 12,5–25 mcg/ngày rồi chỉnh theo TSH sau bốn đến sáu tuần.',source:'Jonklaas J và cs., Thyroid 2014 (American Thyroid Association)',doi:''}},
  egfr:{guide:'KDIGO 2024',ranges:{cr:{phys:[10,3000],apply:null,unit:'µmol/L'},age:{phys:[0,120],apply:[18,120],unit:'tuổi'}},
    info:{use:'Ước tính mức lọc cầu thận ở người trưởng thành từ creatinine chuẩn hóa, tuổi và giới để phân giai đoạn thận và theo dõi xu hướng.',limits:'Chỉ đúng khi creatinine tương đối ổn định; lệch ở AKI, khối cơ cực trị, cắt cụt, thai kỳ, ăn nhiều thịt/creatine và thuốc chặn bài tiết creatinine. Cystatin C nên được cân nhắc khi quyết định phụ thuộc độ chính xác.',how:'CKD-EPI 2021 dùng hàm spline của creatinine chia 0,7 ở nữ hoặc 0,9 ở nam, nhân 0,9938 lũy thừa tuổi và 1,012 nếu nữ; không có hệ số chủng tộc.',source:'Inker LA và cs., N Engl J Med 2021; KDIGO CKD 2024',doi:''}},
  crcl:{guide:null,ranges:{age:{phys:[0,120],apply:[18,120],unit:'tuổi'},wt:{phys:[2,400],apply:null,unit:'kg'},cr:{phys:[10,3000],apply:null,unit:'µmol/L'}},
    info:{use:'Ước tính độ thanh thải creatinine khi nhãn thuốc hoặc nghiên cứu gốc dùng Cockcroft–Gault để chỉnh liều.',limits:'Cân nặng thực làm kết quả cao giả ở béo phì/phù và công thức hỏng khi creatinine chưa ổn định; không thay eGFR để chẩn đoán CKD. Giảm liều apixaban không dựa trên CrCl đơn độc.',how:'Lấy 140 trừ tuổi, nhân cân nặng kg, chia cho 72 nhân creatinine mg/dL; nữ nhân thêm 0,85.',source:'Cockcroft DW, Gault MH, Nephron 1976',doi:''}},
  kdigo_ckd:{guide:'KDIGO 2024',ranges:{egfr:{phys:[2,200],apply:null,unit:'mL/min/1,73m²'},uacr:{phys:[0,1000],apply:null,unit:'mg/mmol'}},
    info:{use:'Xếp bệnh thận mạn theo eGFR và albumin niệu, rồi đọc nguy cơ tổng hợp trên ma trận KDIGO để lên kế hoạch theo dõi.',limits:'CKD cần bất thường kéo dài ít nhất ba tháng; một eGFR hay uACR đơn độc trong bệnh cấp chưa đủ. Nguyên nhân bệnh thận vẫn là một phần của phân loại CGA.',how:'G1 từ 90 xuống G5 dưới 15 mL/min/1,73m²; A1 uACR dưới 3, A2 3–30 và A3 trên 30 mg/mmol. Ô giao nhau cho nguy cơ thấp, trung bình, cao hoặc rất cao.',source:'KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of CKD, Kidney Int 2024',doi:''}},
  kdigo_aki:{guide:'KDIGO AKI 2012',ranges:{base:{phys:[10,3000],apply:null,unit:'µmol/L'},curr:{phys:[10,3000],apply:null,unit:'µmol/L'}},
    info:{use:'Chẩn đoán và phân giai đoạn tổn thương thận cấp từ thay đổi creatinine, lượng nước tiểu và nhu cầu thay thế thận.',limits:'Thời gian là một phần của tiêu chí: tăng ít nhất 26,5 µmol/L phải trong 48 giờ, còn tăng ít nhất 1,5 lần phải đã biết hoặc giả định trong bảy ngày, nên app hỏi riêng và không phân độ theo creatinine khi chưa rõ. Creatinine nền không chắc chắn là nguồn sai lớn nhất.',how:'Giai đoạn 1 là 1,5–1,9 lần nền hoặc tăng ít nhất 26,5 µmol/L trong 48 giờ; 2 là 2–2,9 lần; 3 là từ 3 lần, tăng tới ít nhất 353,6 µmol/L, bắt đầu thay thế thận, hoặc tiêu chí nước tiểu tương ứng. Lấy giai đoạn nặng hơn giữa creatinine và nước tiểu.',source:'KDIGO Clinical Practice Guideline for Acute Kidney Injury, Kidney Int Suppl 2012',doi:''}},
  fena:{guide:null,ranges:{una:{phys:[0,300],apply:null,unit:'mmol/L'},sna:{phys:[80,200],apply:null,unit:'mmol/L'},ucr:{phys:[100,50000],apply:null,unit:'µmol/L'},scr:{phys:[10,3000],apply:null,unit:'µmol/L'}},
    info:{use:'Hỗ trợ phân biệt giảm tưới máu thận với hoại tử ống thận trong AKI thiểu niệu khi bối cảnh chưa rõ.',limits:'Lợi tiểu, CKD, tắc nghẽn, viêm cầu thận, bệnh mạch thận và nhiễm khuẩn huyết đều có thể phá vỡ ngưỡng 1% và 2%; không dùng như xét nghiệm quyết định duy nhất.',how:'FENa phần trăm bằng natri niệu nhân creatinine máu, chia natri máu nhân creatinine niệu, rồi nhân 100, với từng cặp cùng đơn vị.',source:'Espinel CH, JAMA 1976',doi:''}},
  fwd:{guide:null,ranges:{na:{phys:[80,220],apply:null,unit:'mmol/L'},tg:{phys:[120,160],apply:null,unit:'mmol/L'},wt:{phys:[2,400],apply:null,unit:'kg'}},
    info:{use:'Ước tính lượng nước tự do còn thiếu trong tăng natri máu để lập kế hoạch bù và theo dõi.',limits:'Không gồm mất nước đang tiếp diễn, natri trong dịch đang truyền hay thay đổi glucose; tốc độ hạ an toàn phụ thuộc tăng natri cấp hay mạn và cần đo natri lặp lại.',how:'Nước toàn phần ước tính bằng cân nặng nhân hệ số 0,45–0,6, rồi nhân với natri hiện tại chia natri mục tiêu trừ một.',source:'Adrogué HJ, Madias NE, N Engl J Med 2000',doi:''}},
  kfre:{guide:null,ranges:{age:{phys:[0,120],apply:[18,120],unit:'tuổi'},egfr:{phys:[2,200],apply:[5,59],unit:'mL/min/1,73m²'},uacr:{phys:[0.1,1000],apply:null,unit:'mg/mmol'}},
    info:{use:'Ước tính nguy cơ suy thận cần lọc máu hoặc ghép trong hai và năm năm ở CKD G3–G5, để hỗ trợ chuyển chuyên khoa và chuẩn bị thay thế thận.',limits:'Không thẩm định tốt cho G1–G2, AKI, ghép thận hay khi uACR bị thay bằng protein niệu chưa quy đổi; hiệu chuẩn ngoài Bắc Mỹ không đồng nghĩa đã hiệu chuẩn cho Việt Nam. Tử vong cạnh tranh đặc biệt quan trọng ở người rất cao tuổi.',how:'Mô hình bốn biến Tangri dùng tuổi, giới, eGFR và log tự nhiên uACR mg/g; app dùng sống còn nền ngoài Bắc Mỹ 0,9832 cho hai năm và 0,9365 cho năm năm.',source:'Tangri N và cs., JAMA 2011; hiệu chuẩn đa quốc gia JAMA 2016; KDIGO CKD 2024',doi:''}}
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
      { k:'reg', t:'select', vi:'Phân vùng nguy cơ dân số', en:'Population Risk Region', opts:[
        {v:'low',l:'Nguy cơ thấp (Low)'},{v:'moderate',l:'Nguy cơ trung bình (Moderate)'},
        {v:'high',l:'Nguy cơ cao (High)'},{v:'very-high',l:'Nguy cơ rất cao (Very High)'}
      ]}
    ],
    calc: (s) => {
      const age = +s.age, tc = +s.tc, hdl = +s.hdl, nhdl = tc - hdl;
      const r = calcSCORE2Model(age, s.sex, s.smoke==='1', +s.sbp, tc, hdl, s.reg);
      const isOP = age >= 70;
      let lv = 'low', bVi = 'Nguy cơ thấp–TB', bEn = 'Low-Moderate';
      if (age < 50) { if (r>=7.5){lv='very-high';bVi='Rất cao';bEn='Very High';} else if (r>=2.5){lv='high';bVi='Cao';bEn='High';} }
      else if (age < 70) { if (r>=10){lv='very-high';bVi='Rất cao';bEn='Very High';} else if (r>=5){lv='high';bVi='Cao';bEn='High';} }
      else { if (r>=15){lv='very-high';bVi='Rất cao';bEn='Very High';} else if (r>=7.5){lv='high';bVi='Cao';bEn='High';} }
      const esc25 = r<2?'Thấp (<2%)':r<10?'Trung bình (2–<10%)':r<20?'Cao (10–<20%)':'Rất cao (≥20%)';
      const ldl = r>=20?'< 1.4 mmol/L (<55 mg/dL) & giảm ≥50%':r>=10?'< 1.8 mmol/L (<70 mg/dL) & giảm ≥50%':r>=2?'< 2.6 mmol/L (<100 mg/dL)':'< 3.0 mmol/L (<116 mg/dL)';
      const rec = lv==='very-high'?'Khuyến cáo điều trị yếu tố nguy cơ (Class I) — Statin cường độ cao & kiểm soát huyết áp.'
        : lv==='high'?'Nên cân nhắc điều trị yếu tố nguy cơ (Class IIa) dựa trên lợi ích dài hạn và ý kiến người bệnh.'
        : 'Tối ưu lối sống; thường chưa cần thuốc ngay nếu không có yếu tố tăng nặng.';
      return {
        val: r.toFixed(1)+'%', unit: isOP?'SCORE2-OP (10 năm)':'SCORE2 (10 năm)', lv, bVi: `ESC 2021: ${bVi}`,
        vi: rec, en: `10-year fatal & non-fatal CVD risk: ${r.toFixed(1)}% (${bEn}). Non-HDL-C: ${nhdl.toFixed(1)} mmol/L.`,
        extra: `<strong>Non-HDL-C tự tính:</strong> ${nhdl.toFixed(2)} mmol/L (${Math.round(nhdl*38.67)} mg/dL)<br><strong>Phân tầng ESC/EAS 2025:</strong> ${esc25}<br><strong>Mục tiêu LDL-C theo dải phần trăm:</strong> ${ldl}. ESC/EAS còn xếp thẳng nguy cơ cao/rất cao khi có bệnh thận mạn, tăng cholesterol gia đình, cholesterol toàn phần trên 8 hay LDL-C trên 4,9 mmol/L, huyết áp từ 180/110, hoặc đái tháo đường kèm tổn thương cơ quan đích — những trường hợp đó không suy mục tiêu chỉ từ phần trăm. Bốn vùng hiệu chuẩn là của châu Âu; Việt Nam không có vùng chính thức.`,
        emr: `${isOP?'SCORE2-OP':'SCORE2'}: ${r.toFixed(1)}% (ESC 2021: ${bVi}; ESC/EAS 2025: ${esc25}).`
      };
    }
  },
  {
    id: 'cha2ds2va', spec: 'cardio', short: 'CHA₂DS₂-VA (ESC 2024)',
    vi: 'CHA₂DS₂-VA — Nguy cơ đột quỵ Rung nhĩ',
    en: 'CHA₂DS₂-VA Score for Atrial Fibrillation',
    sub: 'Cập nhật ESC 2024/2026: Bỏ tiêu chí giới tính nữ để đơn giản hóa chỉ định chống đông đường uống (OAC).',
    guide: 'ESC 2024/2026 AF',
    kw: 'cha2ds2va cha2ds2-vasc rung nhi af dot quy chong dong oac noac',
    inputs: [
      { k:'c', t:'chk', pts:'+1', vi:'C — Suy tim sung huyết hoặc LVEF ≤ 40%', en:'Congestive Heart Failure / LV dysfunction' },
      { k:'h', t:'chk', pts:'+1', vi:'H — Tăng huyết áp (HA > 140/90 hoặc đang điều trị)', en:'Hypertension' },
      { k:'a2', t:'chk', pts:'+2', vi:'A₂ — Tuổi ≥ 75 tuổi', en:'Age ≥ 75 years' },
      { k:'d', t:'chk', pts:'+1', vi:'D — Đái tháo đường', en:'Diabetes Mellitus' },
      { k:'s2', t:'chk', pts:'+2', vi:'S₂ — Tiền sử đột quỵ, TIA hoặc thuyên tắc mạch', en:'Prior Stroke / TIA / Thromboembolism' },
      { k:'v', t:'chk', pts:'+1', vi:'V — Bệnh mạch máu (NMCT cũ, PAD, mảng xơ vữa ĐMC)', en:'Vascular Disease' },
      { k:'a1', t:'chk', pts:'+1', vi:'A — Tuổi 65 – 74 tuổi (không cộng thêm nếu đã ≥ 75)', en:'Age 65–74 years' },
      { k:'fem', t:'chk', pts:'0', vi:'[Tham khảo cũ] Giới tính Nữ (chỉ để đối chiếu CHA₂DS₂-VASc)', en:'Female sex (Removed in ESC 2024/2026)' }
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
    guide: 'ESC 2024/2026',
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
    guide: 'AHA/ACC & ESC ACS',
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
        vi: sc<=3?'Cân nhắc xuất viện sớm nếu Troponin lặp lại âm tính và lâm sàng ổn định.':sc<=6?'Nhập viện theo dõi, làm Troponin động học và test không xâm lấn.':'Nguy cơ MACE rất cao — điều trị tích cực & cân nhắc can thiệp xâm lấn sớm.',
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
    guide: 'ACC/AHA & ESC',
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
    sub: 'Tính theo bảng điểm chuẩn quốc tế để tiên lượng tử vong nội viện/6 tháng và chỉ định can thiệp sớm.',
    guide: 'ESC ACS 2023/2026',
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
        vi: pts>140?'Tử vong nội viện >3% (6 tháng >8%). Khuyến cáo chiến lược can thiệp xâm lấn sớm trong 24 giờ ở NSTE-ACS.':pts>=109?'Tử vong nội viện 1–3% (6 tháng 3–8%). Theo dõi sát & cân nhắc chụp mạch vành nội viện.':'Nguy cơ tử vong nội viện thấp (<1%).',
        en: `GRACE (original) = ${pts} pts (${lv.toUpperCase()} risk).`,
        emr: `GRACE (bảng gốc): ${pts} điểm (${bVi}).`
      };
    }
  },
  {
    id: 'killip', spec: 'cardio', short: 'Phân độ Killip',
    vi: 'Phân độ Killip — Suy tim cấp trong NMCT',
    en: 'Killip Classification for Acute MI',
    sub: 'Đánh giá mức độ suy tim sung huyết lúc nhập viện và tiên lượng tử vong 30 ngày.',
    guide: 'ESC / AHA',
    kw: 'killip nhoi mau co tim suy tim cap phu phoi soc tim',
    inputs: [
      { k:'c', t:'radio', vi:'Chọn mức độ lâm sàng', en:'Clinical Class', opts:[
        {v:'I',l:'Độ I — Không có dấu hiệu suy tim sung huyết (<5%)'},
        {v:'II',l:'Độ II — Ran ẩm <50% phổi, T3 hoặc TM cổ nổi (5–15%)'},
        {v:'III',l:'Độ III — Phù phổi cấp / ran ẩm >50% phổi (>30%)'},
        {v:'IV',l:'Độ IV — Sốc tim (HATT <90 + giảm tưới máu) (>50%)'}
      ]}
    ],
    calc: (s) => {
      const m = { I:{lv:'low',p:'<5%',v:'Không suy tim lâm sàng.'}, II:{lv:'moderate',p:'5–15%',v:'Suy tim nhẹ–vừa. Cần lợi tiểu & theo dõi sát.'}, III:{lv:'high',p:'>30%',v:'Phù phổi cấp huyết động. Oxy/NIV, giãn mạch, lợi tiểu, tái tưới máu khẩn.'}, IV:{lv:'very-high',p:'>50%',v:'Sốc tim. Vận mạch, cân nhắc hỗ trợ tuần hoàn cơ học (MCS) & PCI cấp cứu.'} }[s.c];
      return { val:'Killip '+s.c, unit:'Tử vong 30d: '+m.p, lv:m.lv, bVi:'Tử vong: '+m.p, vi:m.v, en:`Killip Class ${s.c} (30-day mortality ${m.p}).`, emr:`Killip độ ${s.c} (Tử vong 30 ngày ${m.p}).` };
    }
  },
  {
    id: 'scai', spec: 'cardio', short: 'SCAI Shock (2022)',
    vi: 'Phân loại Sốc tim SCAI (2022)',
    en: 'SCAI Cardiogenic Shock Classification',
    sub: 'Phân giai đoạn sốc tim từ A (Nguy cơ) đến E (Nguy kịch) theo Hội Can thiệp Tim mạch Hoa Kỳ.',
    guide: 'SCAI 2022/2026',
    kw: 'scai soc tim cardiogenic shock huyet dong',
    inputs: [
      { k:'st', t:'radio', vi:'Giai đoạn Sốc tim', en:'Shock Stage', opts:[
        {v:'A',l:'A (At Risk — Nguy cơ): Huyết động ổn định, không giảm tưới máu'},
        {v:'B',l:'B (Beginning — Bắt đầu): Tụt áp/nhịp nhanh nhưng CHƯA giảm tưới máu'},
        {v:'C',l:'C (Classic — Kinh điển): Có giảm tưới máu mô cần vận mạch/cơ học'},
        {v:'D',l:'D (Deteriorating — Nặng): Xấu đi dù đã điều trị ban đầu'},
        {v:'E',l:'E (Extremis — Nguy kịch): Sốc dai dẳng, chuẩn bị ngừng tuần hoàn / ECMO'}
      ]},
      { k:'arr', t:'chk', pts:'(A)', vi:'Yếu tố hiệu chỉnh (A): Có ngừng tuần hoàn (Cardiac Arrest)', en:'Modifier (A): Cardiac arrest' }
    ],
    calc: (s) => {
      const lv = {A:'low',B:'moderate',C:'high',D:'very-high',E:'very-high'}[s.st];
      const lbl = s.st + (s.arr?' (A)':'');
      return { val:'SCAI '+lbl, unit:'', lv, bVi:'Giai đoạn '+lbl, vi:s.st==='A'?'Theo dõi sát huyết động.':s.st==='B'?'Tiền sốc — can thiệp sớm trước khi giảm tưới máu tạng.':'Sốc tim thực sự — hội chẩn Shock Team, vận mạch & cân nhắc MCS (IABP/Impella/VA-ECMO).', en:`SCAI Cardiogenic Shock Stage ${lbl}.`, emr:`Sốc tim SCAI giai đoạn ${lbl}.` };
    }
  },
  {
    id: 'nyha', spec: 'cardio', short: 'Phân độ NYHA',
    vi: 'Phân độ Suy tim theo NYHA',
    en: 'NYHA Functional Classification',
    sub: 'Đánh giá mức độ hạn chế thể lực do triệu chứng suy tim.',
    guide: 'ESC / AHA HF',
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
      return { val:'NYHA '+s.c, unit:'', lv, bVi:'Suy tim độ '+s.c, vi:`Suy tim chức năng NYHA độ ${s.c}. Tối ưu phác đồ tứ trụ GDMT theo phân suất tống máu.`, en:`NYHA Functional Class ${s.c}.`, emr:`Phân độ suy tim: NYHA ${s.c}.` };
    }
  },
  {
    id: 'framingham', spec: 'cardio', short: 'Tiêu chuẩn Framingham',
    vi: 'Tiêu chuẩn Framingham — Chẩn đoán Suy tim',
    en: 'Framingham Criteria for Heart Failure',
    sub: 'Chẩn đoán xác định khi có ≥ 2 tiêu chuẩn chính HOẶC 1 chính + ≥ 2 phụ.',
    guide: 'Framingham Criteria',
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
      return { val:`${mj}C + ${mn}P`, unit:'', lv:ok?'high':'low', bVi:ok?'Đạt tiêu chuẩn Suy tim':'Chưa đủ tiêu chuẩn', vi:ok?'Đủ tiêu chuẩn Framingham chẩn đoán Suy tim. Làm thêm NT-proBNP và siêu âm tim.':'Chưa đủ tiêu chuẩn (cần ≥2 chính hoặc 1 chính + ≥2 phụ).', en:ok?'Meets Framingham HF Criteria.':'Criteria not met.', emr:`Framingham: ${mj} chính, ${mn} phụ (${ok?'Đạt tiêu chuẩn suy tim':'Chưa đủ'}).` };
    }
  },
  {
    id: 'ehra', spec: 'cardio', short: 'Phân độ EHRA',
    vi: 'Phân độ EHRA — Triệu chứng Rung nhĩ',
    en: 'Modified EHRA Symptom Classification',
    sub: 'Đánh giá mức độ ảnh hưởng của rung nhĩ lên sinh hoạt hàng ngày.',
    guide: 'ESC 2024/2026 AF',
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
    sub: 'Đánh giá nguy cơ VTE ở bệnh nhân nội khoa nhập viện (≥4: chỉ định dự phòng huyết khối).',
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
      return { val:sc, unit:'điểm', lv:hi?'high':'low', bVi:hi?'Nguy cơ VTE cao (≥4)':'Nguy cơ thấp (<4)', vi:hi?'Chỉ định dự phòng VTE (dùng thuốc nếu IMPROVE <7, hoặc dự phòng cơ học nếu nguy cơ chảy máu cao).':'Nguy cơ VTE thấp — khuyến khích vận động sớm.', en:hi?'High VTE risk (≥4). Prophylaxis indicated.':'Low VTE risk (<4).', emr:`Padua Score: ${sc} điểm (${hi?'Nguy cơ VTE cao':'Nguy cơ thấp'}).` };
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
      return { val:sc.toFixed(1).replace(/\.0$/,''), unit:'điểm', lv:hi?'very-high':'low', bVi:hi?'Nguy cơ chảy máu cao (≥7)':'Nguy cơ thấp (<7)', vi:hi?'Nguy cơ chảy máu nặng cao — ưu tiên dự phòng VTE cơ học thay vì thuốc chống đông.':'Nguy cơ chảy máu thấp — an toàn cân nhắc chống đông dự phòng nếu Padua ≥ 4.', en:hi?'High bleeding risk (≥7).':'Low bleeding risk (<7).', emr:`IMPROVE Bleeding: ${sc} điểm (${hi?'Nguy cơ chảy máu cao':'Nguy cơ thấp'}).` };
    }
  },
  {
    id: 'wells', spec: 'cardio', short: 'Wells Criteria (DVT & PE)',
    vi: 'Tiêu chuẩn Wells — DVT & Thuyên tắc phổi (PE)',
    en: "Wells' Criteria for DVT & Pulmonary Embolism",
    sub: 'Đánh giá xác suất lâm sàng trước xét nghiệm để chỉ định D-dimer, siêu âm hay CTPA.',
    guide: 'ESC PE/DVT',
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
        return { val:sc.toFixed(1).replace(/\.0$/,''), unit:'điểm (PE)', lv:hi?'high':'low', bVi:hi?'Nhiều khả năng PE (>4)':'Ít khả năng PE (≤4)', vi:hi?'Chỉ định chụp CT động mạch phổi (CTPA) ngay.':'Làm xét nghiệm D-dimer (hiệu chỉnh theo tuổi) để loại trừ PE.', en:hi?'PE Likely (>4) — Order CTPA.':'PE Unlikely (≤4) — Order D-dimer.', emr:`Wells PE: ${sc} điểm (${hi?'Nhiều khả năng PE':'Ít khả năng PE'}).` };
      } else {
        const sc = (s.d1?1:0)+(s.d2?1:0)+(s.d2b?1:0)+(s.d3?1:0)+(s.d4?1:0)+(s.d5?1:0)+(s.d6?1:0)+(s.d7?1:0)+(s.d8?1:0)-(s.d9?2:0);
        const hi = sc >= 2;
        return { val:sc, unit:'điểm (DVT)', lv:hi?'high':'low', bVi:hi?'Nhiều khả năng DVT (≥2)':'Ít khả năng DVT (<2)', vi:hi?'Chỉ định siêu âm Doppler tĩnh mạch chi dưới.':'Làm xét nghiệm D-dimer để loại trừ DVT.', en:hi?'DVT Likely (≥2) — Order Ultrasound.':'DVT Unlikely (<2) — Order D-dimer.', emr:`Wells DVT: ${sc} điểm (${hi?'Nhiều khả năng DVT':'Ít khả năng DVT'}).` };
      }
    }
  },
  {
    id: 'spesi', spec: 'cardio', short: 'sPESI (Thuyên tắc phổi)',
    vi: 'sPESI — Tiên lượng độ nặng Thuyên tắc phổi cấp',
    en: 'Simplified Pulmonary Embolism Severity Index',
    sub: 'Phân tầng nguy cơ tử vong 30 ngày ở bệnh nhân PE cấp (0đ: thấp; ≥1đ: cao).',
    guide: 'ESC PE',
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
      return { val:sc, unit:'/ 6 điểm', lv:hi?'high':'low', bVi:hi?'Nguy cơ cao (~10.9%)':'Nguy cơ thấp (~1.0%)', vi:hi?'Nhập viện theo dõi, đánh giá rối loạn chức năng thất phải (siêu âm tim/CT) và Troponin.':'Nguy cơ tử vong 30 ngày thấp (~1.0%). Cân nhắc xuất viện sớm nếu thất phải bình thường.', en:`sPESI = ${sc}/6 (${hi?'High risk':'Low risk'}).`, emr:`sPESI: ${sc}/6 điểm (${hi?'Nguy cơ cao':'Nguy cơ thấp'}).` };
    }
  },
  {
    id: 'h2fpef', spec: 'cardio', short: 'H₂FPEF Score (HFpEF)',
    vi: 'H₂FPEF — Sàng lọc Suy tim phân suất tống máu bảo tồn',
    en: 'H₂FPEF Score for HFpEF Probability',
    sub: 'Ước tính xác suất mắc HFpEF ở bệnh nhân khó thở chưa rõ nguyên nhân có LVEF ≥ 50%.',
    guide: 'AHA/ACC & ESC HF',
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
      const prob = ['~14%','~25%','~40%','~56%','~72%','~84%','~91%','~95%','~98%','~99%'][sc];
      const lv = sc<=1?'low':sc<=5?'moderate':'high';
      return { val:sc, unit:`/ 9đ (Xác suất ${prob})`, lv, bVi:sc>=6?'Xác suất cao (HFpEF)':sc>=2?'Xác suất trung bình':'Xác suất thấp', vi:sc>=6?'Xác suất HFpEF cao theo đoàn hệ công bố; vẫn đối chiếu siêu âm, peptide lợi niệu và nguyên nhân khó thở khác.':sc>=2?'Xác suất trung bình — cân nhắc siêu âm tim gắng sức hoặc thông tim phải.':'Ít khả năng HFpEF — tìm nguyên nhân khó thở ngoài tim.', en:`H₂FPEF = ${sc}/9 (Probability ${prob}).`, emr:`H2FPEF: ${sc}/9 điểm (Xác suất HFpEF ${prob}).` };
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
      { k:'sex', t:'radio', row2:true, vi:'Giới tính', en:'Sex', opts:[{v:'male',l:'Nam (>450ms)'},{v:'female',l:'Nữ (>460ms)'}] }
    ],
    calc: (s) => {
      const qt = +s.qt, hr = +s.hr, rr = 60/hr;
      const baz = Math.round(qt/Math.sqrt(rr)), fri = Math.round(qt/Math.cbrt(rr));
      const pref = (hr<60||hr>100)?fri:baz, lim = s.sex==='male'?450:460;
      const lv = pref>=500?'very-high':pref>lim?'high':'low';
      const bVi = pref>=500?'Kéo dài nặng (≥500ms)':pref>lim?'QTc kéo dài':'Bình thường';
      return { val:pref+' ms', unit:(hr<60||hr>100)?'Fridericia (nhịp cực trị)':'Bazett', lv, bVi, vi:(pref>=500?'QTc ≥ 500 ms là mốc nguy cơ cao xoắn đỉnh: rà soát thuốc kéo dài QT, kiểm tra và bù K⁺/Mg²⁺, theo dõi điện tâm đồ. ':'')+`Số lớn là ${(hr<60||hr>100)?'Fridericia, vì nhịp dưới 60 hoặc trên 100 làm Bazett lệch nhiều':'Bazett, công thức gắn với ngưỡng 450/460 ms quen dùng'}. QRS rộng, rung nhĩ hay sóng U dính sóng T đều làm phép hiệu chỉnh kém tin cậy.`, en:`Fridericia: ${fri} ms | Bazett: ${baz} ms.`, extra:`<strong>Bazett:</strong> ${baz} ms &nbsp;|&nbsp; <strong>Fridericia:</strong> ${fri} ms &nbsp;|&nbsp; <strong>RR:</strong> ${rr.toFixed(2)} s`, emr:`QTc Fridericia: ${fri} ms, Bazett: ${baz} ms (${bVi}).` };
    }
  },
  {
    id: 'map', spec: 'cardio', short: 'Huyết áp trung bình (MAP)',
    vi: 'Huyết áp Động mạch Trung bình (MAP)',
    en: 'Mean Arterial Pressure (MAP)',
    sub: 'Đánh giá áp lực tưới máu tạng đích (mục tiêu ≥ 65 mmHg trong hồi sức sốc).',
    guide: 'Surviving Sepsis',
    kw: 'map huyet ap trung binh mean arterial pressure soc',
    inputs: [
      { k:'sbp', t:'num', vi:'Huyết áp tâm thu (HATT)', en:'Systolic BP', u:'mmHg' },
      { k:'dbp', t:'num', vi:'Huyết áp tâm trương (HATTr)', en:'Diastolic BP', u:'mmHg' }
    ],
    calc: (s) => {
      const map = Math.round(((+s.sbp)+2*(+s.dbp))/3);
      const lv = map<65?'very-high':map>110?'high':'low';
      return { val:map, unit:'mmHg', lv, bVi:map<65?'Giảm tưới máu (<65)':map>110?'Tăng cao (>110)':'Bình thường', vi:map<65?'MAP < 65 mmHg: Nguy cơ giảm tưới máu cơ quan đích — cần bù dịch/vận mạch.':'Áp lực tưới máu đạt mục tiêu (≥ 65 mmHg).', en:`MAP = ${map} mmHg.`, emr:`MAP: ${map} mmHg (HA ${s.sbp}/${s.dbp}).` };
    }
  },

  // ==================== II. HÔ HẤP (8) ====================
  {
    id: 'gold', spec: 'pulm', short: 'GOLD COPD (ABE & 1–4)',
    vi: 'GOLD COPD 2025/2026 (Phân độ 1–4 & Nhóm ABE)',
    en: 'GOLD COPD Airflow Limitation & ABE Group',
    sub: 'Tự động phân độ tắc nghẽn (GOLD 1–4) và Nhóm điều trị (A, B, E) theo khuyến cáo GOLD mới nhất.',
    guide: 'GOLD 2025/2026',
    kw: 'gold copd abe fev1 dot cap ho hap phoi tac nghen',
    inputs: [
      { k:'fev1', t:'num', vi:'FEV₁ sau giãn phế quản (% dự đoán)', en:'Post-BD FEV₁ (% pred)', u:'%' },
      { k:'mmrc', t:'select', vi:'Điểm khó thở mMRC', en:'mMRC Grade', opts:[{v:'0',l:'0'},{v:'1',l:'1'},{v:'2',l:'2'},{v:'3',l:'3'},{v:'4',l:'4'}] },
      { k:'cat', t:'num', vi:'Điểm CAT (0–40)', en:'CAT Score', u:'điểm' },
      { k:'em', t:'num', vi:'Số đợt cấp vừa trong 12 tháng qua', en:'Moderate exacerbations / year', u:'đợt' },
      { k:'es', t:'num', vi:'Số đợt cấp nhập viện trong 12 tháng qua', en:'Hospitalized exacerbations / year', u:'đợt' }
    ],
    calc: (s) => {
      const f = +s.fev1;
      const g = f>=80?'GOLD 1 (Nhẹ)':f>=50?'GOLD 2 (TB)':f>=30?'GOLD 3 (Nặng)':'GOLD 4 (Rất nặng)';
      const grp = ((+s.em>=2)||(+s.es>=1))?'E':((+s.mmrc>=2)||(+s.cat>=10))?'B':'A';
      const lv = grp==='E'?'very-high':grp==='B'?'moderate':'low';
      const tx = grp==='E'?'Khởi trị: LABA + LAMA (Thêm ICS thành bộ ba nếu Eosinophil máu ≥ 300 tế bào/µL).':grp==='B'?'Khởi trị: Phối hợp giãn phế quản kép LABA + LAMA.':'Khởi trị: Một thuốc giãn phế quản (ưu tiên tác dụng kéo dài).';
      return { val:`Nhóm ${grp}`, unit:g, lv, bVi:`GOLD ${grp} • ${g}`, vi:tx, en:`GOLD 2025/2026 Group ${grp} (${g}).`, emr:`COPD ${g}, Nhóm ${grp} (FEV1 ${f}%, mMRC ${s.mmrc}, CAT ${s.cat}).` };
    }
  },
  {
    id: 'mmrc', spec: 'pulm', short: 'mMRC (Khó thở)',
    vi: 'Thang điểm khó thở mMRC',
    en: 'Modified Medical Research Council (mMRC)',
    sub: 'Đánh giá mức độ khó thở trong sinh hoạt (mốc ≥ 2 điểm là triệu chứng nhiều trong COPD).',
    guide: 'GOLD 2025/2026',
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
      return { val:`mMRC ${g}`, unit:'/ 4', lv:g>=3?'high':g===2?'moderate':'low', bVi:g>=2?'Triệu chứng nhiều (≥2)':'Triệu chứng ít (0–1)', vi:g>=2?'Mức độ khó thở nhiều (tương ứng Nhóm B hoặc E trong COPD).':'Mức độ khó thở nhẹ.', en:`mMRC Grade ${g}.`, emr:`mMRC: ${g}/4 điểm.` };
    }
  },
  {
    id: 'cat', spec: 'pulm', short: 'CAT (COPD Test)',
    vi: 'Bộ câu hỏi đánh giá COPD (CAT)',
    en: 'COPD Assessment Test (CAT)',
    sub: '8 câu hỏi đánh giá tác động của COPD lên cuộc sống (0–40 điểm; mốc ≥ 10 là triệu chứng nhiều).',
    guide: 'GOLD 2025/2026',
    kw: 'cat copd ho dom nang nguc giac ngu',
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
      return { val:sc, unit:'/ 40 điểm', lv, bVi, vi:sc>=10?'CAT ≥ 10 điểm: Gánh nặng triệu chứng cao (Nhóm B hoặc E trong GOLD).':'Gánh nặng triệu chứng thấp (<10).', en:`CAT Score = ${sc}/40.`, emr:`CAT Score: ${sc}/40 điểm (${bVi}).` };
    }
  },
  {
    id: 'arf', spec: 'pulm', short: 'Phân độ Suy hô hấp cấp',
    vi: 'Phân độ Suy hô hấp cấp (Lâm sàng & Khí máu)',
    en: 'Acute Respiratory Failure Severity Grading',
    sub: 'Đánh giá nhanh mức độ suy hô hấp (Trung bình / Nặng / Nguy kịch).',
    guide: 'Bộ Y tế VN / Hồi sức',
    kw: 'suy ho hap cap spo2 ph mach nhip tho tim tai',
    inputs: [
      { k:'gcs', t:'select', vi:'Tri giác (Glasgow)', en:'GCS', opts:[{v:'0',l:'GCS 15 — Trung bình'},{v:'1',l:'GCS 13–15, kích thích — Nặng'},{v:'2',l:'GCS <13, lơ mơ, hôn mê — Nguy kịch'}] },
      { k:'rr', t:'select', vi:'Nhịp thở', en:'Respiratory Rate', opts:[{v:'0',l:'25–30 lần/phút — Trung bình'},{v:'1',l:'30–40 lần/phút — Nặng'},{v:'2',l:'>40 hoặc <10 lần/phút — Nguy kịch'}] },
      { k:'spo2', t:'select', vi:'SpO₂ (thở khí trời)', en:'SpO₂', opts:[{v:'0',l:'< 95% — Trung bình'},{v:'1',l:'< 92% — Nặng'},{v:'2',l:'< 90% — Nguy kịch'}] },
      { k:'cy', t:'select', vi:'Tím tái & Vã mồ hôi', en:'Cyanosis / Sweating', opts:[{v:'0',l:'Nhẹ (+) — Trung bình'},{v:'1',l:'Rõ (++) — Nặng'},{v:'2',l:'Nhiều (+++) — Nguy kịch'}] },
      { k:'ph', t:'select', vi:'pH máu động mạch', en:'Arterial pH', opts:[{v:'0',l:'7.35 – 7.45 — Trung bình'},{v:'1',l:'7.25 – 7.35 — Nặng'},{v:'2',l:'< 7.25 — Nguy kịch'}] }
    ],
    calc: (s) => {
      const mx = Math.max(+s.gcs,+s.rr,+s.spo2,+s.cy,+s.ph);
      const m = [{v:'Trung bình',lv:'moderate',r:'Thở oxy kính mũi/mask, theo dõi SpO₂.'},{v:'Nặng',lv:'high',r:'Oxy lưu lượng cao / HFNC hoặc NIV, làm khí máu.'},{v:'Nguy kịch',lv:'very-high',r:'Cấp cứu ngay! Chuẩn bị đặt nội khí quản & thở máy.'}][mx];
      return { val:m.v, unit:'Suy hô hấp', lv:m.lv, bVi:'Mức độ '+m.v, vi:m.r, en:`Acute Respiratory Failure: ${mx===2?'Critical':mx===1?'Severe':'Moderate'}.`, emr:`Suy hô hấp cấp: Mức độ ${m.v}.` };
    }
  },
  {
    id: 'curb65', spec: 'pulm', short: 'CURB-65 / CRB-65',
    vi: 'CURB-65 / CRB-65 — Viêm phổi cộng đồng (CAP)',
    en: 'CURB-65 Severity Score for Pneumonia',
    sub: 'Đánh giá độ nặng và quyết định nơi điều trị (Ngoại trú / Nội trú / ICU).',
    guide: 'BTS / ATS-IDSA',
    kw: 'curb65 crb65 viem phoi cap pneumonia ho hap',
    inputs: [
      { k:'mode', t:'radio', row2:true, vi:'Có xét nghiệm urea không?', en:'Urea available?', opts:[{v:'curb',l:'Có — CURB-65 (0–5)'},{v:'crb',l:'Không — CRB-65 (0–4)'}] },
      { k:'c', t:'chk', pts:'+1', vi:'C — Lú lẫn mới xuất hiện', en:'New-onset confusion' },
      { k:'u', t:'chk', pts:'+1', show:s=>s.mode==='curb', vi:'U — Urea > 7 mmol/L (hoặc BUN > 19 mg/dL)', en:'Urea > 7 mmol/L' },
      { k:'r', t:'chk', pts:'+1', vi:'R — Nhịp thở ≥ 30 lần/phút', en:'Respiratory rate ≥ 30/min' },
      { k:'b', t:'chk', pts:'+1', vi:'B — Huyết áp thấp (HATT < 90 hoặc HATTr ≤ 60 mmHg)', en:'BP < 90/60 mmHg' },
      { k:'a', t:'chk', pts:'+1', vi:'65 — Tuổi ≥ 65', en:'Age ≥ 65 years' }
    ],
    calc: (s) => {
      const curb = s.mode === 'curb';
      const sc = ['c','r','b','a'].reduce((a,k)=>a+(s[k]?1:0),0) + (curb && s.u ? 1 : 0);
      const caveat = ' Thang không xét giảm oxy máu, bệnh đồng mắc, khả năng uống thuốc hay hoàn cảnh xã hội; người trẻ nặng vẫn có thể điểm thấp.';
      if (!curb) {
        const lv = sc===0?'low':sc<=2?'moderate':'very-high';
        const bVi = sc===0?'Thấp (0)':sc<=2?'Trung bình (1–2)':'Cao (3–4)';
        return { val:sc, unit:'/ 4 điểm (CRB-65)', lv, bVi,
          vi:(sc===0?'Nguy cơ thấp trong đoàn hệ gốc.':sc<=2?'Nguy cơ trung bình — cân nhắc nhập viện và làm urea để chấm CURB-65 đầy đủ.':'Nguy cơ cao — nhập viện, cân nhắc chăm sóc tích cực.')+caveat,
          en:`CRB-65 = ${sc}/4.`, emr:`CRB-65: ${sc}/4 điểm (${bVi}).` };
      }
      const lv = sc<=1?'low':sc===2?'moderate':'very-high';
      const bVi = sc<=1?'Thấp (0–1)':sc===2?'Trung bình (2)':'Cao (3–5)';
      return { val:sc, unit:'/ 5 điểm (CURB-65)', lv, bVi,
        vi:(sc<=1?'Tử vong 30 ngày dưới khoảng 3% trong đoàn hệ gốc; điều trị ngoại trú chỉ hợp lý khi oxy hóa, uống thuốc và theo dõi đều ổn.':sc===2?'Tử vong 30 ngày khoảng 9% trong đoàn hệ gốc — thường nhập viện.':'Tử vong 30 ngày cao trong đoàn hệ gốc — điều trị tích cực, cân nhắc ICU, đặc biệt từ 4 điểm.')+caveat,
        en:`CURB-65 = ${sc}/5.`, emr:`CURB-65: ${sc}/5 điểm (${bVi}).` };
    }
  },
  {
    id: 'pf', spec: 'pulm', short: 'Tỷ số P/F & S/F (ARDS)',
    vi: 'Tỷ số PaO₂/FiO₂ (P/F) & SpO₂/FiO₂ (S/F)',
    en: 'PaO₂/FiO₂ & SpO₂/FiO₂ Ratio (ARDS)',
    sub: 'Đánh giá mức độ suy hô hấp giảm oxy máu và phân độ ARDS theo Global ARDS 2024.',
    guide: 'Global ARDS 2024',
    kw: 'pf sf pao2 fio2 spo2 ards oxy mau ho hap',
    requireAny: [['pao2','spo2']],
    inputs: [
      { k:'pao2', t:'num', opt:true, vi:'PaO₂ (khí máu động mạch)', en:'PaO₂', u:'mmHg' },
      { k:'spo2', t:'num', opt:true, vi:'SpO₂ (khi không có khí máu; S/F chỉ tin cậy khi ≤ 97%)', en:'SpO₂', u:'%' },
      { k:'fio2', t:'num', vi:'FiO₂ (21% đến 100%)', en:'FiO₂ (%)', u:'%' }
    ],
    calc: (s) => {
      const f = (+s.fio2)/100;
      const hasP = s.pao2 != null, hasS = s.spo2 != null;
      const pf = hasP ? Math.round((+s.pao2)/f) : null;
      const sf = hasS ? Math.round((+s.spo2)/f) : null;
      if (pf === null) {
        const lv = sf>315?'low':sf>235?'moderate':sf>150?'high':'very-high';
        return { val:sf, unit:'S/F (chưa có khí máu)', lv, bVi: sf<=315?'S/F ≤ 315 — tương đương P/F ≤ 300':'S/F > 315',
          vi:`Tỷ số SpO₂/FiO₂ = ${sf}. Định nghĩa ARDS toàn cầu dùng S/F ≤ 315 khi SpO₂ ≤ 97% thay cho P/F ≤ 300; phân độ nặng chính thức vẫn dựa trên P/F và mức PEEP/hỗ trợ hô hấp, nên làm khí máu khi có thể.`,
          en:`SpO2/FiO2 = ${sf}.`, emr:`S/F: ${sf} (chưa có khí máu).` };
      }
      const lv = pf>300?'low':pf>200?'moderate':pf>100?'high':'very-high';
      const bVi = pf>300?'Trên 300':pf>200?'ARDS nhẹ theo oxy hóa (201–300)':pf>100?'ARDS vừa theo oxy hóa (101–200)':'ARDS nặng theo oxy hóa (≤100)';
      return { val:pf, unit:'mmHg (P/F)', lv, bVi,
        vi:`P/F = ${pf} mmHg${sf!==null?`, S/F = ${sf}`:''}. Đây mới là tiêu chí oxy hóa: chẩn đoán và phân độ ARDS còn cần thời điểm khởi phát, hình ảnh hai phổi, loại trừ phù phổi do tim và mức PEEP/hỗ trợ hô hấp.`,
        en:`PaO2/FiO2 = ${pf} mmHg${sf!==null?` | SpO2/FiO2 = ${sf}`:''}.`, emr:`P/F: ${pf} mmHg (${bVi})${sf!==null?`, S/F: ${sf}`:''}.` };
    }
  },
  {
    id: 'act', spec: 'pulm', short: 'ACT (Kiểm soát Hen)',
    vi: 'Kiểm soát Hen phế quản (ACT)',
    en: 'Asthma Control Test (ACT)',
    sub: '5 câu hỏi đánh giá mức độ kiểm soát hen trong 4 tuần qua (5–25 điểm).',
    guide: 'GINA 2025/2026',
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
      const bVi = sc===25?'Kiểm soát hoàn toàn':sc>=20?'Kiểm soát tốt (20–24)':'Chưa kiểm soát (≤19)';
      return { val:sc, unit:'/ 25 điểm', lv, bVi, vi:sc<=19?'Hen chưa kiểm soát — kiểm tra kỹ thuật hít, tuân thủ và cân nhắc nâng bậc theo GINA.':'Hen kiểm soát tốt. Duy trì phác đồ và tái khám định kỳ.', en:`ACT Score = ${sc}/25.`, emr:`ACT (Hen): ${sc}/25 điểm (${bVi}).` };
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
      return { val:sc, unit:'/ 10 điểm', lv:sc<=2?'low':sc<=4?'moderate':sc<=6?'high':'very-high', bVi:`Sống còn 4 năm: ${sv}`, vi:`Tỷ lệ sống còn sau 4 năm ước tính khoảng ${sv}.`, en:`BODE Index = ${sc}/10 (4-yr survival ~${sv}).`, emr:`BODE Index: ${sc}/10 điểm (Sống còn 4 năm ~${sv}).` };
    }
  },

  // ==================== III. NỘI TIẾT & CHUYỂN HÓA (9) ====================
  {
    id: 'score2dm', spec: 'endo', short: 'SCORE2-Diabetes',
    vi: 'SCORE2-Diabetes (Nguy cơ tim mạch 10 năm ở ĐTĐ típ 2)',
    en: 'SCORE2-Diabetes 10-Year CVD Risk',
    sub: 'Phân tầng nguy cơ tim mạch 10 năm cho BN ĐTĐ típ 2 (40–69 tuổi, chưa có ASCVD/TOD nặng).',
    guide: 'ESC 2023 DM / ADA 2025–2026',
    kw: 'score2-diabetes dai thao duong tim mach hba1c egfr',
    inputs: [
      { k:'ascvd', t:'chk', pts:'Rất cao', vi:'ĐÃ CÓ bệnh tim mạch xơ vữa (ASCVD) hoặc tổn thương cơ quan đích nặng (eGFR <45, uACR >300)', en:'Established ASCVD or Severe Target-Organ Damage' },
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
      if (s.ascvd) return { val:'Rất cao', unit:'(ASCVD / TOD)', lv:'very-high', bVi:'Nguy cơ rất cao', vi:'Tự động thuộc nhóm NGUY CƠ RẤT CAO. Mục tiêu LDL-C < 1.4 mmol/L (<55 mg/dL); ưu tiên SGLT2i và/hoặc GLP-1 RA.', en:'Automatic Very High CVD Risk.', emr:'SCORE2-Diabetes: Nguy cơ RẤT CAO (có ASCVD/TOD nặng).' };
      const r = calcSCORE2Diabetes(+s.age, s.sex, s.smoke==='1', +s.sbp, +s.tc, +s.hdl, +s.dmAge, +s.hba1c, +s.egfr, s.reg);
      const lv = r<5?'low':r<10?'moderate':r<20?'high':'very-high';
      const bVi = r<5?'Thấp (<5%)':r<10?'Trung bình (5–<10%)':r<20?'Cao (10–<20%)':'Rất cao (≥20%)';
      const ldl = r>=20?'< 1.4 mmol/L (<55 mg/dL)':r>=10?'< 1.8 mmol/L (<70 mg/dL)':'< 2.6 mmol/L (<100 mg/dL)';
      return { val:r.toFixed(1)+'%', unit:'10 năm', lv, bVi, vi:`Mục tiêu LDL-C: ${ldl}. ${r>=10?'Cân nhắc SGLT2i hoặc GLP-1 RA để bảo vệ tim mạch.':'Kiểm soát tốt đường huyết, HA & lối sống.'}`, en:`SCORE2-Diabetes 10-year risk: ${r.toFixed(1)}%.`, emr:`SCORE2-Diabetes: ${r.toFixed(1)}% (${bVi}).` };
    }
  },
  {
    id: 'bmi', spec: 'endo', short: 'BMI (Châu Á) & BSA',
    vi: 'BMI (Chuẩn Châu Á – IDI & WPRO) & Diện tích da (BSA)',
    en: 'Asian BMI, Mosteller BSA & Ideal Body Weight',
    sub: 'Phân loại thừa cân/béo phì phù hợp thể trạng người Việt Nam kèm BSA và cân nặng lý tưởng.',
    guide: 'IDI & WPRO / Mosteller',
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
      return { val:bmi.toFixed(1), unit:'kg/m²', lv, bVi, vi:`Phân loại Châu Á (IDI & WPRO): ${bVi}.`, en:`BMI = ${bmi.toFixed(1)} kg/m² | BSA = ${bsa.toFixed(2)} m² | IBW = ${ibw.toFixed(1)} kg.`, extra:`<strong>Diện tích da (BSA):</strong> ${bsa.toFixed(2)} m² &nbsp;|&nbsp; <strong>Cân nặng lý tưởng (IBW):</strong> ${ibw.toFixed(1)} kg`, emr:`BMI: ${bmi.toFixed(1)} kg/m2 (${bVi}); BSA: ${bsa.toFixed(2)} m2.` };
    }
  },
  {
    id: 'glucose', spec: 'endo', short: 'Đường huyết & HbA1c ↔ eAG',
    vi: 'Chuyển đổi Đường huyết & HbA1c ↔ eAG',
    en: 'Glucose Converter & Estimated Average Glucose',
    sub: 'Quy đổi nhanh mmol/L ↔ mg/dL và ước tính đường huyết trung bình 3 tháng theo ADA 2026.',
    guide: 'ADA 2026',
    kw: 'glucose duong huyet hba1c eag mmol mgdl dai thao duong ha duong huyet dot quy',
    requireAny: [['glu','a1c']],
    inputs: [
      { k:'glu', t:'num', opt:true, vi:'Đường huyết (Glucose)', en:'Blood Glucose', ut:{si:'mmol/L',cv:'mg/dL',f:18.018} },
      { k:'a1c', t:'num', opt:true, vi:'HbA1c (%)', en:'HbA1c (%)', u:'%' }
    ],
    calc: (s) => {
      const hasG = s.glu != null, hasA = s.a1c != null;
      const g = hasG ? +s.glu : null, a = hasA ? +s.a1c : null;
      const eagM = hasA ? 1.59*a - 2.59 : null, eagMg = hasA ? 28.7*a - 46.7 : null;
      const warnings = [];
      if (hasG && g < 3.9) warnings.push(`Đường huyết ${g.toFixed(1)} mmol/L (${Math.round(g*18.018)} mg/dL) là hạ đường huyết${g<3.0?' nặng về mặt sinh hóa (< 3,0 mmol/L)':''}. Trong bệnh cảnh nghi đột quỵ, hạ đường huyết là giả đột quỵ phải loại trừ và xử trí trước, rồi chấm lại thần kinh.`);
      const parts = [];
      if (hasG) parts.push(`Đường huyết ${g.toFixed(1)} mmol/L = ${Math.round(g*18.018)} mg/dL.`);
      if (hasA) parts.push(`HbA1c ${a.toFixed(1)}% tương đương đường huyết trung bình ước tính (eAG) ${eagM.toFixed(1)} mmol/L (${Math.round(eagMg)} mg/dL) trong khoảng 3 tháng.`);
      if (!hasA) return { val:g.toFixed(1), unit:`mmol/L (${Math.round(g*18.018)} mg/dL)`,
        lv: g<3.9?'very-high':g>11.1?'high':'info', bVi: g<3.9?'Hạ đường huyết':'Đường huyết',
        vi: parts.join(' '), warnings, en:`Glucose ${g.toFixed(1)} mmol/L.`, emr:`Glucose: ${g.toFixed(1)} mmol/L (${Math.round(g*18.018)} mg/dL).` };
      return { val:eagM.toFixed(1)+' mmol/L', unit:`eAG (${Math.round(eagMg)} mg/dL)`,
        lv: (hasG&&g<3.9)?'very-high':a<6.5?'low':a<=7.5?'moderate':'high', bVi:`HbA1c ${a.toFixed(1)}%`,
        vi: parts.join(' ') + ' eAG là ước tính từ hồi quy ADAG, dao động đáng kể giữa các cá nhân và sai lệch khi có thiếu máu, bệnh hemoglobin hoặc suy thận.',
        warnings, en:`eAG ${eagM.toFixed(1)} mmol/L.`,
        emr:`${hasG?`Glucose: ${g.toFixed(1)} mmol/L; `:''}HbA1c ${a}% (eAG ${eagM.toFixed(1)} mmol/L).` };
    }
  },
  {
    id: 'corr_na', spec: 'endo', short: 'Natri hiệu chỉnh (Đường huyết)',
    vi: 'Natri hiệu chỉnh theo Đường huyết (Katz & Hillier)',
    en: 'Corrected Sodium in Hyperglycemia',
    sub: 'Tính nồng độ Natri thực trong nhiễm toan ceton (DKA) và tăng áp lực thẩm thấu (HHS).',
    guide: 'ADA DKA/HHS 2024/2026',
    kw: 'natri hieu chinh sodium katz hillier dka hhs tang duong huyet',
    inputs: [
      { k:'na', t:'num', vi:'Natri máu đo được (Na⁺)', en:'Measured Sodium', u:'mmol/L' },
      { k:'glu', t:'num', vi:'Đường huyết (Glucose)', en:'Serum Glucose', ut:{si:'mmol/L',cv:'mg/dL',f:18.018} }
    ],
    calc: (s) => {
      const na = +s.na, g = +s.glu, d = Math.max(0,(g-5.55)/5.55);
      const kz = na+1.6*d, hl = na+2.4*d, useH = g>22.2, main = useH?hl:kz;
      return { val:main.toFixed(1), unit:'mmol/L', lv:(main<135||main>145)?'high':'low', bVi:useH?'Ưu tiên Hillier (Glu >22.2)':'Công thức Katz', vi:`Katz (+1.6): ${kz.toFixed(1)} mmol/L | Hillier (+2.4): ${hl.toFixed(1)} mmol/L. Dùng Na⁺ hiệu chỉnh để chọn dịch truyền NaCl 0.9% hay 0.45%.`, en:`Corrected Na⁺: ${kz.toFixed(1)} (Katz) / ${hl.toFixed(1)} (Hillier) mmol/L.`, emr:`Na+ hiệu chỉnh: ${main.toFixed(1)} mmol/L (Katz ${kz.toFixed(1)}, Hillier ${hl.toFixed(1)}).` };
    }
  },
  {
    id: 'osm_ag', spec: 'endo', short: 'Áp lực thẩm thấu & Anion Gap',
    vi: 'Áp lực thẩm thấu máu & Khoảng trống Anion hiệu chỉnh',
    en: 'Serum Osmolality & Albumin-Corrected Anion Gap',
    sub: 'Áp lực thẩm thấu hiệu quả (mốc HHS) tách khỏi toàn phần có urea, kèm anion gap hiệu chỉnh albumin.',
    guide: 'ADA / ICU',
    kw: 'osmolality ap luc tham thau anion gap dka hhs toan chuyen hoa',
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
      const lv = (eff>320||cag>16)?'very-high':(cag>12||eff>295)?'moderate':'low';
      return { val:Math.round(eff)+' mOsm', unit:`hiệu quả · cAG ${cag.toFixed(1)}`, lv,
        bVi:eff>320?'Áp lực thẩm thấu hiệu quả > 320':cag>12?'Tăng anion gap (>12)':'Không tăng rõ',
        vi:`Hiệu quả (2Na + glucose) = ${eff.toFixed(1)} mOsm/kg — đây là con số so với mốc HHS 320. Toàn phần cộng thêm urea = ${osm.toFixed(1)}; urea qua màng tự do nên suy thận có thể đẩy số toàn phần qua 320 trong khi trương lực chưa tới đó. Anion gap đo ${ag.toFixed(1)}, hiệu chỉnh albumin ${cag.toFixed(1)} mmol/L (khoảng tham chiếu phụ thuộc máy xét nghiệm).`,
        en:`Effective osmolality ${eff.toFixed(1)}, total ${osm.toFixed(1)} mOsm/kg; corrected AG ${cag.toFixed(1)}.`,
        emr:`ALTT hiệu quả: ${eff.toFixed(1)} mOsm/kg (toàn phần ${osm.toFixed(1)}); anion gap hiệu chỉnh: ${cag.toFixed(1)} mmol/L.` };
    }
  },
  {
    id: 'corr_ca', spec: 'endo', short: 'Canxi hiệu chỉnh (Albumin)',
    vi: 'Canxi hiệu chỉnh theo Albumin máu',
    en: 'Corrected Calcium for Hypoalbuminemia',
    sub: 'Tính nồng độ Canxi toàn phần thực khi bệnh nhân giảm Albumin máu.',
    guide: 'Endocrine Society',
    kw: 'canxi calcium albumin ha canxi tang canxi',
    inputs: [
      { k:'ca', t:'num', vi:'Canxi toàn phần đo được', en:'Measured Total Ca', ut:{si:'mmol/L',cv:'mg/dL',f:4.0} },
      { k:'alb', t:'num', vi:'Albumin máu', en:'Serum Albumin', ut:{si:'g/L',cv:'g/dL',f:0.1} }
    ],
    calc: (s) => {
      const cca = (+s.ca) + 0.02*(40-(+s.alb));
      const lv = (cca<2.15||cca>2.6)?'high':'low';
      const bVi = cca<2.15?'Hạ Canxi máu':cca>2.6?'Tăng Canxi máu':'Bình thường (2.15–2.60)';
      return { val:cca.toFixed(2), unit:`mmol/L (${(cca*4).toFixed(1)} mg/dL)`, lv, bVi, vi:`Canxi hiệu chỉnh = ${cca.toFixed(2)} mmol/L (${(cca*4).toFixed(1)} mg/dL). Nên đo trực tiếp Ca²⁺ ion hóa nếu nghi ngờ rối loạn nặng.`, en:`Corrected Ca = ${cca.toFixed(2)} mmol/L.`, emr:`Canxi hiệu chỉnh: ${cca.toFixed(2)} mmol/L (${bVi}).` };
    }
  },
  {
    id: 'bwps', spec: 'endo', short: 'Burch-Wartofsky (Bão giáp)',
    vi: 'Burch-Wartofsky (BWPS) — Cơn bão giáp',
    en: 'Burch-Wartofsky Point Scale for Thyroid Storm',
    sub: 'Chẩn đoán sớm cơn bão giáp (≥45: rất gợi ý bão giáp; 25–44: dọa bão giáp).',
    guide: 'ATA Guidelines',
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
      return { val:sc, unit:'điểm', lv, bVi, vi:sc>=45?'Cấp cứu nội tiết! Khởi trị PTU/Methimazole, Iod (sau 1h), Chẹn beta, Corticoid & hồi sức.':sc>=25?'Dọa bão giáp — nhập viện theo dõi sát và cân nhắc điều trị tích cực sớm.':'Ít khả năng cơn bão giáp.', en:`BWPS = ${sc} pts.`, emr:`Burch-Wartofsky: ${sc} điểm (${bVi}).` };
    }
  },
  {
    id: 'findrisc', spec: 'endo', short: 'FINDRISC (Sàng lọc ĐTĐ)',
    vi: 'FINDRISC — Sàng lọc Nguy cơ Đái tháo đường típ 2',
    en: 'Finnish Diabetes Risk Score',
    sub: 'Ước tính nguy cơ mắc ĐTĐ típ 2 trong 10 năm tại phòng khám ngoại trú.',
    guide: 'IDF / Bộ Y tế VN',
    kw: 'findrisc sang loc dai thao duong tip 2 t2dm',
    inputs: [
      { k:'age', t:'select', vi:'Tuổi', en:'Age', opts:[{v:'0',l:'< 45 tuổi (0đ)'},{v:'2',l:'45–54 (+2đ)'},{v:'3',l:'55–64 (+3đ)'},{v:'4',l:'> 64 (+4đ)'}] },
      { k:'bmi', t:'select', vi:'BMI', en:'BMI', opts:[{v:'0',l:'< 25 (0đ)'},{v:'1',l:'25–30 (+1đ)'},{v:'3',l:'> 30 (+3đ)'}] },
      { k:'wst', t:'select', vi:'Vòng eo (Nam / Nữ)', en:'Waist', opts:[{v:'0',l:'Nam <94 | Nữ <80 cm (0đ)'},{v:'3',l:'Nam 94–102 | Nữ 80–88 cm (+3đ)'},{v:'4',l:'Nam >102 | Nữ >88 cm (+4đ)'}] },
      { k:'act', t:'radio', row2:true, vi:'Vận động ≥ 30 phút/ngày', en:'Daily activity ≥30m', opts:[{v:'0',l:'Có (0đ)'},{v:'2',l:'Không (+2đ)'}] },
      { k:'veg', t:'radio', row2:true, vi:'Ăn rau/trái cây hàng ngày', en:'Daily vegetables', opts:[{v:'0',l:'Có (0đ)'},{v:'1',l:'Không (+1đ)'}] },
      { k:'htn', t:'chk', pts:'+2', vi:'Đã từng dùng thuốc điều trị tăng huyết áp', en:'History of HTN meds' },
      { k:'glu', t:'chk', pts:'+5', vi:'Đã từng phát hiện đường huyết cao', en:'History of high glucose' },
      { k:'fam', t:'select', vi:'Tiền sử gia đình mắc ĐTĐ', en:'Family history', opts:[{v:'0',l:'Không (0đ)'},{v:'3',l:'Họ hàng bậc 2 (+3đ)'},{v:'5',l:'Họ hàng bậc 1: Cha mẹ, anh chị em, con (+5đ)'}] }
    ],
    calc: (s) => {
      const sc = (+s.age)+(+s.bmi)+(+s.wst)+(+s.act)+(+s.veg)+(s.htn?2:0)+(s.glu?5:0)+(+s.fam);
      const pct = sc<7?'1%':sc<=11?'4%':sc<=14?'17%':sc<=20?'33%':'50%';
      const lv = sc<12?'low':sc<=14?'moderate':sc<=20?'high':'very-high';
      const bVi = sc<7?'Thấp (1%)':sc<=11?'Hơi tăng (4%)':sc<=14?'Trung bình (17%)':sc<=20?'Cao (33%)':'Rất cao (50%)';
      return { val:sc, unit:`/ 26đ (${pct})`, lv, bVi, vi:sc>=15?'Nguy cơ cao — chỉ định làm Đường huyết đói / HbA1c / OGTT tầm soát ngay.':'Duy trì cân nặng hợp lý và vận động đều đặn.', en:`FINDRISC = ${sc}/26 (10-yr risk ~${pct}).`, emr:`FINDRISC: ${sc}/26 điểm (Nguy cơ ĐTĐ 10 năm: ${bVi}).` };
    }
  },
  {
    id: 'lt4', spec: 'endo', short: 'Liều Levothyroxine (Suy giáp)',
    vi: 'Tính liều Levothyroxine (LT4) theo cân nặng',
    en: 'Weight-Based Levothyroxine Dosing',
    sub: 'Ước tính liều thay thế (1.6 mcg/kg/ngày) và điều chỉnh an toàn cho người cao tuổi/bệnh mạch vành.',
    guide: 'ATA Hypothyroidism',
    kw: 'levothyroxine lt4 suy giap hypothyroidism lieu thuoc',
    inputs: [
      { k:'wt', t:'num', vi:'Cân nặng (hoặc cân nặng lý tưởng nếu béo phì)', en:'Weight', u:'kg' },
      { k:'rk', t:'radio', vi:'Nhóm đối tượng', en:'Patient Profile', opts:[
        {v:'std',l:'Người lớn < 65 tuổi, không bệnh mạch vành'},
        {v:'eld',l:'Người ≥ 65 tuổi hoặc có bệnh mạch vành (CAD)'},
        {v:'prg',l:'Phụ nữ mang thai (nhu cầu tăng ~25%)'}
      ]}
    ],
    calc: (s) => {
      const full = Math.round(((+s.wt)*1.6)/12.5)*12.5;
      if (s.rk === 'eld') return { val:'12.5–25', unit:'mcg/ngày', lv:'moderate', bVi:'Khởi liều thấp', vi:`Khởi đầu 12.5–25 mcg/ngày, tăng dần mỗi 4–6 tuần theo TSH để tránh đau thắt ngực/loạn nhịp (liều đích ước tính ~${full} mcg/ngày).`, en:`Start low (12.5–25 mcg/day); est. full dose ~${full} mcg/day.`, emr:`Levothyroxine: Khởi đầu 12.5–25 mcg/ngày (Người cao tuổi/CAD).` };
      const v = s.rk==='prg'?Math.round((full*1.25)/12.5)*12.5:full;
      return { val:v, unit:'mcg/ngày', lv:'low', bVi:s.rk==='prg'?'Liều thai kỳ':'Liều chuẩn (1.6 mcg/kg)', vi:`Uống 1 lần lúc đói (trước ăn sáng 30–60 phút). Kiểm tra lại TSH sau 6–8 tuần.`, en:`Estimated LT4 dose: ${v} mcg/day.`, emr:`Levothyroxine ước tính: ${v} mcg/ngày.` };
    }
  },

  // ==================== IV. THẬN - TIẾT NIỆU (6) ====================
  {
    id: 'egfr', spec: 'nephro', short: 'eGFR (CKD-EPI 2021)',
    vi: 'eGFR — Mức lọc cầu thận (CKD-EPI 2021 & 2009)',
    en: 'CKD-EPI Creatinine Equation (2021 Race-Free)',
    sub: 'Công thức chuẩn KDIGO 2024/2026 không phụ thuộc chủng tộc. Mặc định nhập Creatinine µmol/L.',
    guide: 'KDIGO 2024/2026',
    kw: 'egfr ckd-epi muc loc cau than creatinine than',
    inputs: [
      { k:'cr', t:'num', vi:'Creatinine huyết thanh', en:'Serum Creatinine', ut:{si:'µmol/L',cv:'mg/dL',f:1/88.4} },
      { k:'age', t:'num', vi:'Tuổi', en:'Age', u:'tuổi' },
      { k:'sex', t:'radio', row2:true, vi:'Giới tính', en:'Sex', opts:[{v:'male',l:'Nam'},{v:'female',l:'Nữ'}] }
    ],
    calc: (s) => {
      const scr = (+s.cr)/88.4, age = +s.age, fem = s.sex==='female';
      const k = fem?0.7:0.9;
      const e21 = Math.round(142 * Math.pow(Math.min(scr/k,1), fem?-0.241:-0.302) * Math.pow(Math.max(scr/k,1), -1.200) * Math.pow(0.9938, age) * (fem?1.012:1));
      const e09 = Math.round(141 * Math.pow(Math.min(scr/k,1), fem?-0.329:-0.411) * Math.pow(Math.max(scr/k,1), -1.209) * Math.pow(0.993, age) * (fem?1.018:1));
      let g='G1 (Bình thường)', lv='low';
      if (e21<15){g='G5 (Suy thận GĐ cuối)';lv='very-high';}
      else if (e21<30){g='G4 (Giảm nặng)';lv='very-high';}
      else if (e21<45){g='G3b (Giảm vừa–nặng)';lv='high';}
      else if (e21<60){g='G3a (Giảm nhẹ–vừa)';lv='moderate';}
      else if (e21<90){g='G2 (Giảm nhẹ)';lv='low';}
      return { val:e21, unit:'mL/min/1.73m²', lv, bVi:g, vi:`Phân độ chức năng thận KDIGO: ${g}. Kết hợp uACR để phân tầng nguy cơ CKD.`, en:`CKD-EPI 2021: ${e21} | CKD-EPI 2009: ${e09} mL/min/1.73m².`, extra:`<strong>CKD-EPI 2021 (Chuẩn):</strong> ${e21} mL/min/1.73m²<br><strong>CKD-EPI 2009 (Đối chiếu):</strong> ${e09} mL/min/1.73m²`, derived:{ egfr: e21 }, emr:`eGFR (CKD-EPI 2021): ${e21} mL/min/1.73m2 (${g}).` };
    }
  },
  {
    id: 'crcl', spec: 'nephro', short: 'CrCl (Cockcroft-Gault)',
    vi: 'Độ thanh thải Creatinine — Cockcroft-Gault',
    en: 'Creatinine Clearance (Drug Dosing)',
    sub: 'Tiêu chuẩn bắt buộc để hiệu chỉnh liều thuốc chống đông (NOACs) và kháng sinh thải qua thận.',
    guide: 'Dược lâm sàng / ESC',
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
      const note = v<15?'Chống chỉ định hầu hết NOACs; chỉnh liều tối đa các thuốc thải qua thận.':v<30?'Chống chỉ định Dabigatran; thận trọng/giảm liều Rivaroxaban, Apixaban, Edoxaban và kháng sinh.':v<50?'Nhiều thuốc thải qua thận cần giảm liều ở mức này; tra từng thuốc, vì apixaban chẳng hạn giảm liều theo hai trong ba tiêu chí tuổi, cân nặng và creatinine chứ không theo CrCl đơn độc.':'Chưa phải bảo đảm liều chuẩn cho mọi thuốc — ngưỡng thay đổi theo thuốc, và cân nặng thực ở béo phì hay phù làm CrCl lệch.';
      return { val:v, unit:'mL/phút', lv, bVi:v<50?'Rà soát liều thuốc thải qua thận':'Tra liều theo từng thuốc', vi:note, en:`CrCl (Cockcroft-Gault) = ${v} mL/min.`, emr:`CrCl (Cockcroft-Gault): ${v} mL/phút.` };
    }
  },
  {
    id: 'kdigo_ckd', spec: 'nephro', short: 'KDIGO Bệnh thận mạn (G–A)',
    vi: 'Phân giai đoạn & Ma trận Nguy cơ Bệnh thận mạn',
    en: 'KDIGO CKD Staging & Risk Matrix (2024/2026)',
    sub: 'Kết hợp eGFR và uACR (mg/mmol hoặc mg/g) để xác định mức nguy cơ trên ma trận màu KDIGO.',
    guide: 'KDIGO 2024/2026',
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
      const mon = ['Theo dõi 1 lần/năm (nếu có CKD).','Theo dõi 1 lần/năm; kiểm soát HA & cân nhắc RASi/SGLT2i.','Theo dõi 2 lần/năm; chỉ định RASi + SGLT2i bảo vệ thận.','Theo dõi 3–4+ lần/năm; hội chẩn chuyên khoa Thận học sớm.'][r];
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
    guide: 'KDIGO AKI',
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
    sub: 'Phân biệt AKI trước thận (<1%) với hoại tử ống thận cấp (>2%).',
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
      const bVi = f<1?'<1%: AKI trước thận':f<=2?'1–2%: Trung gian':'>2%: Tổn thương tại thận (ATN)';
      return { val:f.toFixed(2)+'%', unit:'FENa', lv, bVi, vi:`${bVi}. Nếu đang dùng lợi tiểu, FENa có thể tăng giả — cân nhắc dùng FEUrea.`, en:`FENa = ${f.toFixed(2)}%.`, emr:`FENa: ${f.toFixed(2)}% (${bVi}).` };
    }
  },
  {
    id: 'fwd', spec: 'nephro', short: 'Thiếu hụt nước tự do (Tăng Na⁺)',
    vi: 'Lượng nước tự do thiếu hụt (Tăng Natri máu)',
    en: 'Free Water Deficit in Hypernatremia',
    sub: 'Lập kế hoạch bù dịch an toàn trong tăng Natri máu (tốc độ hạ tối đa 8–10 mmol/L mỗi 24 giờ).',
    guide: 'Fluid & Electrolyte',
    kw: 'free water deficit thieu hut nuoc tu do tang natri mau hypernatremia',
    inputs: [
      { k:'na', t:'num', vi:'Natri máu hiện tại', en:'Current Na⁺', u:'mmol/L' },
      { k:'tg', t:'num', vi:'Natri máu mục tiêu', en:'Target Na⁺', u:'mmol/L' },
      { k:'wt', t:'num', vi:'Cân nặng', en:'Weight', u:'kg' },
      { k:'g', t:'select', vi:'Hệ số nước toàn phần (TBW)', en:'TBW Factor', opts:[{v:'0.6',l:'Nam trưởng thành (0.6)'},{v:'0.5',l:'Nữ trưởng thành / Nam cao tuổi (0.5)'},{v:'0.45',l:'Nữ cao tuổi (0.45)'}] }
    ],
    calc: (s) => {
      const def = (+s.wt)*(+s.g)*(((+s.na)/(+s.tg))-1);
      return { val:def.toFixed(2), unit:'Lít nước tự do', lv:def>3?'high':'moderate', bVi:`Thiếu ~${def.toFixed(1)} L`, vi:`Bù chậm trong 48–72 giờ. KHÔNG hạ Natri máu quá 8–10 mmol/L trong 24 giờ để tránh phù não.`, en:`Free Water Deficit = ${def.toFixed(2)} L (max correction 8–10 mEq/L per 24h).`, emr:`Thiếu hụt nước tự do: ${def.toFixed(2)} L (Na+ ${s.na} -> ${s.tg} mmol/L).` };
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
      const hi = r2>=10, lv = r2>=20?'very-high':r2>=10?'high':r2>=3?'moderate':'low';
      const bVi = r2>=20?'Nguy cơ rất cao':r2>=10?'Nguy cơ cao':r2>=3?'Nguy cơ trung bình':'Nguy cơ thấp';
      return { val:r2.toFixed(1)+'%', unit:'KFRE 2 năm', lv, bVi,
        vi:`Nguy cơ suy thận cần thay thế thận: ${r2.toFixed(1)}% trong 2 năm và ${r5.toFixed(1)}% trong 5 năm. ${hi?'Nên hội chẩn chuyên khoa Thận học, chuẩn bị kế hoạch điều trị thay thế thận và bảo tồn tĩnh mạch tay.':'Tiếp tục điều trị bảo vệ thận (RASi, SGLT2i theo chỉ định) và theo dõi định kỳ.'} Các mốc 3/10/20% trong app chỉ là dải hiển thị, không phải ngưỡng chuyển chuyên khoa phổ quát của Tangri hay KDIGO — ngưỡng hành động theo hệ thống của cơ sở.`,
        en:`KFRE: 2-year risk ${r2.toFixed(1)}%, 5-year risk ${r5.toFixed(1)}% (Tangri 4-variable).`,
        extra:`<strong>KFRE 5 năm:</strong> ${r5.toFixed(1)}% &nbsp;|&nbsp; <strong>uACR quy đổi:</strong> ${Math.round(acrMgG)} mg/g`,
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
  const rr = +s.rr, spo2 = +s.spo2, sbp = +s.sbp, hr = +s.hr, temp = +s.temp;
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
    guide: 'RCP 2017',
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
        vi = 'Ngưỡng đáp ứng cấp cứu theo RCP: theo dõi liên tục, báo ngay đội điều trị ở cấp cao hơn, đánh giá cấp cứu bởi đội có năng lực hồi sức gồm kỹ năng đường thở nâng cao, cân nhắc HDU/ICU.';
      } else if (total >= 5) {
        lv = 'high'; bVi = 'Nguy cơ trung bình (5–6)';
        vi = 'Ngưỡng đáp ứng khẩn theo RCP: theo dõi ít nhất mỗi giờ, đánh giá khẩn bởi bác sĩ có năng lực chăm sóc bệnh cấp trong môi trường có phương tiện theo dõi, cân nhắc hồi sức.';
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
        vi: vi + ' Khuyến nghị đáp ứng của RCP 2017; áp dụng theo quy trình cấp cứu và hội chẩn của cơ sở. Lo ngại lâm sàng vẫn phải được xử trí kể cả khi điểm thấp.',
        en: `NEWS2 = ${total} (SpO2 scale ${s.scale}${red ? ', single-parameter red score' : ''}).`,
        emr: `NEWS2: ${total} điểm (${bVi}).` };
    },
    info: {
      use: 'Nhận diện và theo dõi mức độ nặng của bệnh cấp ở người lớn ≥ 16 tuổi, chuẩn hóa ngôn ngữ báo động giữa các tuyến chăm sóc.',
      limits: 'Không dùng cho trẻ dưới 16 tuổi và phụ nữ mang thai. Có thể không tin cậy ở tổn thương tủy sống do rối loạn thần kinh tự chủ. Thang SpO₂ 2 không tự động theo chẩn đoán COPD: chỉ khi suy hô hấp tăng CO₂ đã xác nhận và có chỉ định mục tiêu 88–92%.',
      how: 'Sáu thông số sinh lý (nhịp thở, SpO₂, huyết áp tâm thu, mạch, ý thức ACVPU, nhiệt độ) cộng 2 điểm nếu thở oxy. Thang 2 phạt cả SpO₂ cao khi thở oxy, vì oxy quá mức có thể làm nặng tăng CO₂. Một thông số 3 điểm tự nó nâng mức đáp ứng dù tổng thấp.',
      source: 'Royal College of Physicians. National Early Warning Score (NEWS) 2. London: RCP; 2017', doi: ''
    }
  },
  {
    id: 'qsofa', spec: 'icu', short: 'qSOFA',
    vi: 'qSOFA — Lời nhắc tiên lượng tại giường',
    en: 'Quick Sequential Organ Failure Assessment',
    sub: 'Ba tiêu chí không cần xét nghiệm ở người nghi nhiễm khuẩn ngoài ICU. qSOFA âm tính không loại trừ nhiễm khuẩn huyết.',
    guide: 'Sepsis-3 (JAMA 2016) / SSC 2021',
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
          ? 'Ở người nghi nhiễm khuẩn, qSOFA ≥ 2 xác định nhóm nhiều khả năng có kết cục xấu (nằm ICU kéo dài hoặc tử vong). Đánh giá rối loạn chức năng cơ quan bằng SOFA, lactate và xử trí theo quy trình nhiễm khuẩn huyết; không chờ đủ tiêu chí mới điều trị nếu lâm sàng nghi ngờ. qSOFA không phải định nghĩa nhiễm khuẩn huyết.'
          : 'qSOFA < 2 không loại trừ nhiễm khuẩn huyết. Độ nhạy ngoài ICU chỉ khoảng 51% trong phân tích gộp, và Surviving Sepsis Campaign 2021 khuyến cáo mạnh chống việc dùng qSOFA đơn độc để sàng lọc. Nếu lâm sàng nghi ngờ, đánh giá đầy đủ bất kể điểm này.',
        en: `qSOFA = ${total}/3.`,
        emr: `qSOFA: ${total}/3 điểm.` };
    },
    info: {
      use: 'Lời nhắc tiên lượng nhanh tại giường ở người lớn nghi nhiễm khuẩn ngoài ICU, khi chưa có xét nghiệm.',
      limits: 'Độ nhạy thấp: bỏ sót khoảng một nửa số người ngoài ICU sau đó tử vong. SSC 2021 khuyến cáo không dùng qSOFA đơn độc để sàng lọc nhiễm khuẩn huyết. Định nghĩa nhiễm khuẩn huyết của Sepsis-3 là tăng SOFA ≥ 2 so với nền ở người nghi hoặc có nhiễm khuẩn.',
      how: 'Mỗi tiêu chí 1 điểm: nhịp thở ≥ 22/phút, thay đổi ý thức (bất kỳ GCS < 15 — nhóm đồng thuận chủ ý đơn giản hóa từ GCS ≤ 13 của mô hình gốc), huyết áp tâm thu ≤ 100 mmHg.',
      source: 'Singer M và cộng sự. The Third International Consensus Definitions for Sepsis and Septic Shock (Sepsis-3). JAMA. 2016;315(8):801–810; Evans L và cộng sự. Surviving Sepsis Campaign 2021. Intensive Care Med. 2021;47:1181–1247',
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
      { k: 'base', t: 'num', opt: true, noPatient: true, vi: 'SOFA nền trước đợt này (nếu biết)', en: 'Baseline SOFA', u: 'điểm', r: { phys: [0, 24] },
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
        lv: total >= 12 ? 'very-high' : total >= 7 ? 'high' : total >= 2 ? 'moderate' : 'low',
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
      limits: 'Đây là SOFA gốc 1996. SOFA-2 đã công bố năm 2025 nhưng chưa có khuyến cáo xác minh được về việc thay SOFA gốc trong định nghĩa nhiễm khuẩn huyết, nên không hoán đổi điểm giữa hai thang. Thuốc vận mạch ngoài bảng 1996 không được quy đổi. GCS khi an thần có thể không phản ánh não.',
      how: 'Mỗi hệ 0–4: hô hấp PaO₂/FiO₂ (3–4 chỉ khi có hỗ trợ hô hấp), tiểu cầu, bilirubin, tim mạch theo MAP hoặc mức vận mạch cao nhất (dopamin ≤5 = 2, 5–15 = 3, >15 = 4; epi/norepi ≤0,1 = 3, >0,1 = 4 µg/kg/phút; dobutamin bất kỳ liều = 2), GCS, thận lấy cao hơn giữa creatinine và nước tiểu. Bảng gốc có khoảng hở do làm tròn; app đóng khoảng liên tục theo đơn vị SI và dùng ranh giới Sepsis-3 cho hô hấp/tiểu cầu.',
      source: 'Vincent JL và cộng sự. The SOFA score to describe organ dysfunction/failure. Intensive Care Med. 1996;22(7):707–710. SOFA-2: Moreno R và cộng sự, JAMA Network Open 2025;8(10):e2545040',
      doi: '10.1007/BF01709751'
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
      how: 'Toan/kiềm máu theo pH 7,35/7,45, thành phần bất thường khi HCO₃⁻ <22 hoặc >26 và PaCO₂ <35 hoặc >45. Winter cho toan chuyển hóa; 40 + 0,7×(HCO₃⁻−24) cho kiềm chuyển hóa; hô hấp cấp/mạn theo +1 và +4–5 (toan) hoặc −2 và −4–5 (kiềm) mỗi 10 mmHg. Anion gap không kali, hiệu chỉnh albumin 0,25×(40−albumin g/L); delta gap và delta ratio chỉ khi gap cao. Dung sai ±2 quanh dự đoán cấp và 10% cho nhất quán là lựa chọn kỹ thuật của app, không phải ngưỡng của Berend.',
      source: 'Berend K, de Vries APJ, Gans ROB. Physiological Approach to Assessment of Acid-Base Disturbances. N Engl J Med. 2014;371:1434–1445; Figge 1998 (albumin), Wrenn 1990 (delta gap), Rastegar 2007 (delta ratio)',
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

const REPERFUSION_WARNING = 'Điểm số chỉ hỗ trợ mô tả và sàng lọc. App không tự ra chỉ định tiêu sợi huyết tĩnh mạch (IVT) hay lấy huyết khối cơ học (EVT) — quyết định thuộc về bác sĩ/ê-kíp đột quỵ, dựa trên thời gian, hình ảnh học, chống chỉ định và quy trình tại cơ sở.';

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
        extra: '<strong>Mốc AHA/ASA 2026 để đối chiếu, không phải chỉ định của app.</strong> Lấy huyết khối tuần hoàn trước (ICA/M1): trong 6 giờ, NIHSS ≥ 6, mRS trước đột quỵ 0–1, ASPECTS 3–10 (COR 1); 6–24 giờ ở người chọn lọc dưới 80 tuổi, ASPECTS 3–5, không hiệu ứng khối đáng kể (COR 1); ASPECTS 0–2 trong 6 giờ là hợp lý ở người chọn lọc (COR 2a). Tắc thân nền: mRS nền 0–1, NIHSS ≥ 10 và pc-ASPECTS ≥ 6, EVT trong 24 giờ (COR 1) — cần đủ cả ba điều kiện. Tiêu sợi huyết trong 4,5 giờ cho người đủ điều kiện có khiếm khuyết gây tàn phế; cửa sổ mở rộng 4,5–9 giờ cần hình ảnh tưới máu (COR 2a).<br><em>' + REPERFUSION_WARNING + '</em>',
        en: `NIHSS = ${total}/42${uns.length ? ` with ${uns.length} untestable item(s)` : ''}.`,
        derived: { nihss: total },
        emr: `NIHSS: ${total}/42 điểm${uns.length ? ` (UN: ${uns.join(', ')})` : ''} — ${band[0]}.` };
    },
    info: {
      use: 'Mô tả độ nặng và theo dõi diễn biến thần kinh trong đột quỵ thiếu máu não cấp; là một tiêu chí số học trong chỉ định lấy huyết khối.',
      limits: 'Không chẩn đoán, không phân biệt nhồi máu với xuất huyết, không thay hình ảnh học. Điểm thấp không loại trừ tàn phế nặng ở tuần hoàn sau. App cố ý không có luật "NIHSS ≥ X thì tiêu sợi huyết", vì guideline 2026 xét khiếm khuyết gây tàn phế chứ không xét ngưỡng điểm.',
      how: '15 dòng trong 11 mục, chấm đúng thứ tự và không quay lại sửa. Chỉ 5a/5b/6a/6b/7/10 có mã UN. Không nói được vì nội khí quản thì 1b = 1 (không phải 2), ngôn ngữ chấm bằng viết, nói khó là UN. Liệt thì thất điều là 0. Hôn mê kéo theo cảm giác 2 và ngôn ngữ 3. Phân mức 1–4/5–15/16–20/21–42 là quy ước giảng dạy phổ biến, không truy được về văn bản gốc NINDS.',
      note: 'Mốc 2026 đã đối chiếu văn bản gốc, gồm thân nền NIHSS ≥ 10 kèm mRS 0–1 và pc-ASPECTS ≥ 6 trong 24 giờ (COR 1), và lõi lớn ASPECTS 3–5 (COR 1 trong điều kiện chọn lọc). Bản hiệu đính Stroke 2026;57:e461–e467 chưa được đối chiếu toàn văn, và khuyến cáo Việt Nam hiện hành cần tra riêng trước khi ghi "theo Bộ Y tế".',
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
          vi: 'Hướng dẫn chính thức là ghi NT/T kèm lý do và không báo tổng, vì tổng sẽ thấp giả tạo. App cũng không tự đổ một tổng giả sang ICH Score, WFNS hay SOFA — ở những thang đó hãy nhập GCS trước an thần/đặt ống kèm thời điểm, hoặc để trống và ghi rõ.',
          derived: { gcs: null },
          en: `GCS ${chain}; no total because a component is not testable.`,
          emr: `GCS: ${chain} (không có tổng).` };
      }
      const total = +s.e + +s.v + +s.m;
      const band = total >= 13 ? ['Nhẹ (13–15)', 'low'] : total >= 9 ? ['Vừa (9–12)', 'moderate'] : ['Nặng (3–8)', 'very-high'];
      return { val: total, unit: `/ 15 (${chain})`, lv: band[1], bVi: band[0], parts,
        vi: (total <= 8 ? 'GCS ≤ 8 là dấu hiệu cảnh báo đường thở và khả năng bảo vệ đường thở, không phải chỉ định đặt nội khí quản tự động — quyết định dựa trên oxy hóa, thông khí, phản xạ bảo vệ và diễn biến. ' : '')
          + 'Luôn báo cả ba thành phần, không chỉ tổng. An thần, rượu, mất ngôn ngữ, điếc hay sa sút trí tuệ làm tụt điểm lời nói mà ý thức không tụt tương ứng.',
        derived: { gcs: total },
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
      limits: 'Xây cho tuần hoàn trước; đoàn hệ bên ngoài cho độ chính xác thấp hơn nghiên cứu gốc, nên không hứa hẹn hiệu năng tại địa phương. Không phân biệt xuất huyết.',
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
      limits: 'Ngưỡng là ≥ 4, không phải > 4 như một số tờ hướng dẫn địa phương in sai. Không phân biệt xuất huyết.',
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
            : 'Điểm này chỉ là một trong các tiêu chí; còn vị trí tắc, NIHSS, mRS nền, tuổi, thời gian và hiệu ứng khối. ')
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
        bVi: score >= 6 ? 'pc-ASPECTS ≥ 6' : 'Dưới mốc 6 của guideline',
        parts: items.map(([k, n, w]) => [n, s[k] ? `−${w}` : '0']),
        vi: 'AHA/ASA 2026 dùng pc-ASPECTS ≥ 6 cùng với NIHSS ≥ 10 và mRS nền 0–1 cho lấy huyết khối tắc thân nền trong 24 giờ (COR 1) — cần đủ cả ba, điểm hình ảnh một mình không đủ. Nghiên cứu gốc nhỏ thấy ≥ 8 trên ảnh nguồn CTA liên quan kết cục tốt hơn, nhưng đó không phải ngưỡng điều trị. ' + REPERFUSION_WARNING,
        en: `pc-ASPECTS ${score}/10.`, emr: `pc-ASPECTS: ${score}/10.` };
    },
    info: {
      use: 'Định lượng tổn thương sớm tuần hoàn sau, hỗ trợ quyết định ở tắc động mạch thân nền.',
      limits: 'Hố sau nhiều nhiễu xương trên CT. Hành não không nằm trong thang. Điểm cao không làm tắc thân nền thành nhẹ.',
      how: 'Bắt đầu 10: trung não −2, cầu não −2 (bất kỳ phần nào, không theo bên), đồi thị, tiểu não và lãnh thổ PCA mỗi bên −1.',
      source: 'Puetz V và cộng sự. Extent of hypoattenuation on CT angiography source images predicts functional outcome in basilar artery occlusion. Stroke. 2008;39:2485–2490; AHA/ASA Guideline 2026',
      doi: '10.1161/STROKEAHA.107.511162'
    }
  },
  {
    id: 'abcd2', spec: 'neuro', short: 'ABCD² (TIA)',
    vi: 'ABCD² — Nguy cơ đột quỵ sớm sau cơn thiếu máu thoáng qua',
    en: 'ABCD² Score for Transient Ischaemic Attack',
    sub: 'Nguy cơ 2, 7 và 90 ngày theo Johnston 2007. Điểm thấp không phải lý do cho về: mọi TIA cần đánh giá chuyên khoa khẩn.',
    guide: 'Johnston 2007 / ESO 2021',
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
            ? 'ABCD² ≥ 4 là định nghĩa "TIA nguy cơ cao" trong CHANCE/POINT và khuyến cáo ESO 2021 về kháng kết tập tiểu cầu kép ngắn hạn khi không thuyên tắc từ tim; THALES dùng ngưỡng khác (≥ 6 hoặc hẹp ≥ 50%), nên app không gộp thành một luật duy nhất. '
            : 'Điểm ≤ 3 vẫn gồm không ít người có hẹp cảnh hoặc rung nhĩ cần đánh giá sớm. ')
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
        vi: 'Quy ước thử nghiệm: 0–1 kết cục rất tốt, 0–2 độc lập chức năng, 0–3 thường dùng cho tắc thân nền và lõi lớn. Thang thô và thiên về đi lại, nhạy kém với nhận thức, ngôn ngữ, mệt mỏi và trầm cảm; phỏng vấn có cấu trúc cho đồng thuận tốt hơn ấn tượng chung. Không suy mRS từ NIHSS.',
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
    guide: 'Hemphill 2001 / Kothari 1996',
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
          + ' Con số nhóm này bị ảnh hưởng mạnh bởi rút lui điều trị sớm (tiên đoán tự ứng nghiệm) và không được dùng để gợi ý ngừng chăm sóc cho một người cụ thể. ABC/2 ước lượng quá cao với khối máu không đều hoặc nhiều thùy.',
        en: `ICH Score ${total}/6, volume ${fmtNum(vol, 1)} mL.`,
        emr: `ICH Score: ${total}/6 (thể tích ${fmtNum(vol, 1)} mL theo ABC/2).` };
    },
    info: {
      use: 'Phân tầng độ nặng ban đầu của xuất huyết trong não tự phát và chuẩn hóa trao đổi giữa các ê-kíp.',
      limits: 'Không áp tùy tiện cho xuất huyết chấn thương, u, dị dạng mạch hay chuyển dạng xuất huyết của nhồi máu. Một số máy tính trên mạng in 94% cho điểm 4; số đối chiếu được là 97%.',
      how: 'GCS 0–2, thể tích ≥ 30 mL 1, xuất huyết não thất 1, dưới lều 1, tuổi ≥ 80 1. Thể tích = A×B×C/2, với C đếm lát theo Kothari: lát trên 75% diện tích lớn nhất tính 1, 25–75% tính 0,5, dưới 25% bỏ.',
      source: 'Hemphill JC 3rd và cộng sự. The ICH score. Stroke. 2001;32:891–897; Kothari RU và cộng sự. The ABCs of measuring intracerebral hemorrhage volumes. Stroke. 1996;27:1304–1305',
      doi: ''
    }
  },
  {
    id: 'hunt_hess', spec: 'neuro', short: 'Hunt & Hess',
    vi: 'Hunt & Hess — Xuất huyết dưới nhện do phình mạch',
    en: 'Hunt and Hess Grading (I–V)',
    sub: 'Phân độ lâm sàng kinh điển. App không in phần trăm tử vong, vì số liệu lưu hành chênh nhau dữ dội theo thời đại.',
    guide: 'Hunt & Hess 1968',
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
    guide: 'WFNS 1988',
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
      limits: 'Phụ thuộc hoàn toàn vào chất lượng và thời điểm chấm GCS. App ghi khiếm khuyết là "vận động/mất ngôn ngữ" vì các bản in khác nhau ở điểm này.',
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
