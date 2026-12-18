/* ============================================================================
   MedScore VN — GIAO DIỆN (js/app.js)
   Toàn bộ phép tính nằm ở js/logic.js. File này lo phiên bệnh nhân, gói tình
   huống, lịch sử, sao chép hồ sơ, bản in và PWA. Không có dữ liệu nào rời
   khỏi máy: phiên và lịch sử chỉ ở localStorage của trình duyệt này.
   ============================================================================ */

const SESSION_KEY = 'medscore_session_v2';
const HISTORY_KEY = 'medscore_history_v2';
const FAVS_KEY = 'medscore_vn26_favs';
const SESSION_TTL_MS = 30 * 60 * 1000;

let activeFilter = 'all';
let searchQuery = '';
let currentCalc = null;
let activeBundle = null;
let favs = [];
let session = null;
let historyItems = [];
let lastEvaluation = null;

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(window._tt);
  window._tt = setTimeout(() => t.classList.add('hidden'), 2400);
}
function loadJSON(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; }
  catch (e) { return fallback; }
}
function saveJSON(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} }

/* ---------------- Phiên bệnh nhân ------------------------------------------ */
function freshSession() { return { patient: {}, derived: {}, calcs: {}, lastActivity: Date.now() }; }

function sessionExpired(s) { return !s || !s.lastActivity || (Date.now() - s.lastActivity > SESSION_TTL_MS); }

function saveSession(touch) {
  if (touch !== false) session.lastActivity = Date.now();
  saveJSON(SESSION_KEY, session);
}

function checkSessionExpiry(announce) {
  if (session && sessionExpired(session) && (Object.keys(session.patient).length || Object.keys(session.calcs).length)) {
    session = freshSession();
    saveSession(false);
    if (announce) showToast('Phiên bệnh nhân đã tự xóa sau 30 phút không hoạt động');
    if (currentCalc) { openCalculator(currentCalc.id, activeBundle); }
    renderPatientPanel(); renderBundles();
    return true;
  }
  return false;
}

function newPatient() {
  const has = Object.keys(session.patient).length || Object.keys(session.calcs).length;
  if (has && !window.confirm('Bắt đầu bệnh nhân mới?\n\nToàn bộ số đo trong phiên và mọi thang điểm đang chấm dở sẽ bị xóa khỏi máy này. Lịch sử kết quả đã lưu vẫn còn — xóa riêng trong mục Lịch sử nếu muốn.')) return;
  session = freshSession();
  saveSession();
  showToast('Đã xóa phiên — bệnh nhân mới');
  renderPatientPanel(); renderBundles();
  if (currentCalc) openCalculator(currentCalc.id, activeBundle);
  else if (activeBundle) renderBundle();
}

function entryFor(calcId) {
  if (!session.calcs[calcId]) session.calcs[calcId] = { state: {}, unitModes: {}, raw: {}, touched: [], chkReviewed: false };
  const e = session.calcs[calcId];
  e.state = e.state || {}; e.unitModes = e.unitModes || {}; e.raw = e.raw || {}; e.touched = e.touched || [];
  return e;
}

/* Số đo dùng chung và giá trị suy ra là nguồn sự thật duy nhất: thang điểm
   luôn phản chiếu phiên, nên sửa ở đâu cũng nhất quán. */
function syncEntryFromSession(calc, entry) {
  for (const inp of calc.inputs) {
    const pk = patientKeyFor(calc, inp);
    const dk = !pk && derivedKeyFor(calc, inp);
    const source = pk ? session.patient : dk ? session.derived : null;
    const key = pk || dk;
    if (!source || !key) continue;
    if (source[key] === undefined || source[key] === null) {
      if (entry.state[inp.k] !== undefined) { delete entry.state[inp.k]; delete entry.raw[inp.k]; }
    } else if (entry.state[inp.k] !== source[key]) {
      entry.state[inp.k] = source[key];
      delete entry.raw[inp.k];
    }
  }
}

function pushFieldToSession(calc, inp, value) {
  const pk = patientKeyFor(calc, inp);
  const dk = !pk && derivedKeyFor(calc, inp);
  const source = pk ? session.patient : dk ? session.derived : null;
  const key = pk || dk;
  if (!source || !key) return;
  if (value === null || value === undefined) delete source[key];
  else source[key] = value;
  refreshDerivedMap();
}

/* MAP suy ra từ huyết áp trong phiên, để SOFA không bắt nhập lại */
function refreshDerivedMap() {
  const { sbp, dbp } = session.patient;
  if (sbp != null && dbp != null && dbp < sbp) session.derived.map = Math.round((sbp + 2 * dbp) / 3);
  else delete session.derived.map;
}

function evaluateEntry(calc, entry) {
  syncEntryFromSession(calc, entry);
  const out = evaluateCalc(calc, entry.state, { unitModes: entry.unitModes, touched: entry.touched, chkReviewed: entry.chkReviewed });
  if (out.result && out.result.derived) Object.assign(session.derived, out.result.derived);
  return out;
}

function togglePatientPanel() {
  const p = document.getElementById('patientPanel');
  const open = p.classList.toggle('hidden') === false;
  const btn = document.getElementById('patientToggle');
  btn.classList.toggle('is-open', open);
  btn.setAttribute('aria-expanded', String(open));
  if (open) renderPatientPanel();
}

function patientUnitModes() {
  session.patientUnits = session.patientUnits || {};
  return session.patientUnits;
}

function renderPatientPanel() {
  const el = document.getElementById('patientPanel');
  if (!el) return;
  const modes = patientUnitModes();
  const fields = PATIENT_FIELDS.map(f => {
    if (f.t === 'radio') {
      return `<div class="patient-field"><label>${esc(f.vi)}</label>
        <div class="radio-stack row-2">${f.opts.map(o =>
          `<button type="button" class="radio-btn ${session.patient[f.k] === o.v ? 'selected' : ''}" data-fk="pat-${f.k}-${o.v}" onclick="setPatientSex('${o.v}')" aria-pressed="${session.patient[f.k] === o.v}"><span>${esc(o.l)}</span></button>`).join('')}
        </div></div>`;
    }
    const v = session.patient[f.k];
    const mode = modes[f.k] || 'si';
    const shown = v == null ? '' : fmtNum(f.ut && mode === 'cv' ? v * f.ut.f : v);
    const unit = f.ut
      ? `<button type="button" class="unit-btn" onclick="togglePatientUnit('${f.k}')">${mode === 'si' ? f.ut.si : f.ut.cv} ⇄</button>`
      : `<span class="unit-static">${esc(f.u || '')}</span>`;
    return `<div class="patient-field"><label for="pat-${f.k}">${esc(f.vi)}</label>
      <div class="num-row"><input id="pat-${f.k}" class="num-input" type="text" inputmode="decimal" autocomplete="off"
        value="${esc(shown)}" oninput="onPatientNum('${f.k}', this.value)" />${unit}</div>
      <div class="field-error hidden" id="paterr-${f.k}"></div></div>`;
  }).join('');
  el.innerHTML = `
    <h2>Phiên bệnh nhân (không cần tên)</h2>
    <p class="patient-note">Nhập một lần, mọi thang điểm có trường tương ứng tự lấy sang. Sửa một số đo dùng chung ở bất cứ đâu — trong panel này hay ngay trong thang điểm — đều cập nhật phiên; xóa trắng cũng xóa khỏi phiên.
    Dữ liệu chỉ lưu trên máy này, không gửi đi đâu, và <strong>tự xóa sau 30 phút không hoạt động</strong> hoặc khi bấm "Bệnh nhân mới".</p>
    <div class="patient-grid">${fields}</div>
    <p class="patient-summary" id="patientSummary"></p>`;
  updatePatientSummary();
}

function updatePatientSummary() {
  const el = document.getElementById('patientSummary');
  if (!el) return;
  const p = session.patient;
  const bits = [];
  if (p.age != null) bits.push(p.age + ' tuổi');
  if (p.sex) bits.push(p.sex === 'male' ? 'nam' : 'nữ');
  if (p.wt != null) bits.push(fmtNum(p.wt) + ' kg');
  if (p.sbp != null) bits.push('HA ' + fmtNum(p.sbp) + (p.dbp != null ? '/' + fmtNum(p.dbp) : ''));
  if (p.cr != null) bits.push('Cr ' + fmtNum(p.cr) + ' µmol/L');
  if (session.derived.egfr != null) bits.push('eGFR ' + session.derived.egfr);
  if (session.derived.gcs != null) bits.push('GCS ' + session.derived.gcs);
  el.textContent = bits.length ? 'Đang trong phiên: ' + bits.join(' · ') : 'Phiên đang trống.';
}

function onPatientNum(k, raw) {
  const f = PATIENT_FIELDS.find(x => x.k === k);
  const n = parseUserNumber(raw);
  const err = document.getElementById('paterr-' + k);
  if (n === null) {
    delete session.patient[k];
    if (err) { err.classList.add('hidden'); err.textContent = ''; }
  } else {
    const mode = patientUnitModes()[k] || 'si';
    const si = (f.ut && mode === 'cv') ? n / f.ut.f : n;
    session.patient[k] = si;
    if (err) {
      const bad = f.r && (si < f.r.phys[0] || si > f.r.phys[1]);
      err.classList.toggle('hidden', !bad);
      err.textContent = bad ? `Ngoài khoảng khả dĩ (${f.r.phys[0]}–${f.r.phys[1]} ${f.ut ? f.ut.si : f.u || ''}). Kiểm tra lại số và đơn vị.` : '';
    }
  }
  refreshDerivedMap();
  saveSession();
  updatePatientSummary();
  renderBundles();
}
function togglePatientUnit(k) {
  const modes = patientUnitModes();
  modes[k] = modes[k] === 'cv' ? 'si' : 'cv';
  saveSession(); renderPatientPanel();
}
function setPatientSex(v) {
  session.patient.sex = session.patient.sex === v ? undefined : v;
  if (!session.patient.sex) delete session.patient.sex;
  saveSession(); renderPatientPanel(); renderBundles();
}

/* ---------------- Trang chủ, lọc, tìm kiếm --------------------------------- */
function saveFavs() { saveJSON(FAVS_KEY, favs); }
function toggleFav(id, e) {
  if (e) e.stopPropagation();
  const i = favs.indexOf(id);
  if (i >= 0) favs.splice(i, 1); else favs.push(id);
  saveFavs(); renderFilterBar(); renderGrid();
  if (currentCalc && currentCalc.id === id) updateTopFav();
  showToast(i >= 0 ? 'Đã bỏ ghim' : 'Đã thêm vào Yêu thích ★');
}
function toggleCurrentFavorite() { if (currentCalc) toggleFav(currentCalc.id); }
function updateTopFav() {
  const isF = favs.includes(currentCalc.id);
  const btn = document.getElementById('topFavBtn');
  btn.textContent = isF ? '★' : '☆';
  btn.style.color = isF ? '#f59e0b' : '#94a3b8';
}

function renderFilterBar() {
  const items = [['all', `Tất cả (${CALCULATORS.length})`], ['fav', `★ Yêu thích (${favs.length})`]]
    .concat(Object.keys(SPEC_META).map(k => [k, `${SPEC_META[k].label} (${CALCULATORS.filter(c => c.spec === k).length})`]));
  document.getElementById('filterBar').innerHTML = items.map(([k, lbl]) =>
    `<button class="chip ${activeFilter === k ? 'active' : ''}" onclick="setFilter('${k}')" aria-pressed="${activeFilter === k}">${esc(lbl)}</button>`).join('');
}
function setFilter(f) { activeFilter = f; renderFilterBar(); renderGrid(); }
function clearSearch() {
  searchQuery = '';
  document.getElementById('searchInput').value = '';
  document.getElementById('clearSearchBtn').classList.add('hidden');
  renderGrid();
}
function resetFilters() { activeFilter = 'all'; clearSearch(); renderFilterBar(); }

function renderGrid() {
  const q = stripVN(searchQuery.trim());
  const list = CALCULATORS.filter(c => {
    if (activeFilter === 'fav' && !favs.includes(c.id)) return false;
    if (activeFilter !== 'all' && activeFilter !== 'fav' && c.spec !== activeFilter) return false;
    if (!q) return true;
    const hay = stripVN(`${c.short} ${c.vi} ${c.en} ${c.sub} ${c.kw} ${SPEC_META[c.spec].label}`);
    return q.split(/\s+/).every(t => hay.includes(t));
  });
  document.getElementById('resultCount').textContent = `${list.length} / ${CALCULATORS.length} thang điểm`;
  const grid = document.getElementById('calcGrid');
  const emp = document.getElementById('emptyState');
  if (!list.length) { grid.innerHTML = ''; emp.classList.remove('hidden'); return; }
  emp.classList.add('hidden');
  grid.innerHTML = list.map(c => {
    const sp = SPEC_META[c.spec], isF = favs.includes(c.id);
    const done = session.calcs[c.id] && evaluateEntry(c, entryFor(c.id)).result;
    return `
      <article class="calc-card" tabindex="0" role="button" aria-label="${esc(c.short)}"
        onclick="openCalculator('${c.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openCalculator('${c.id}')}">
        <div>
          <div class="card-top">
            <span class="spec-tag ${sp.cls}">${esc(sp.label)}</span>
            <button class="fav-btn ${isF ? 'is-fav' : ''}" onclick="toggleFav('${c.id}', event)" aria-label="Yêu thích ${esc(c.short)}">${isF ? '★' : '☆'}</button>
          </div>
          <h3 class="card-title-vi">${esc(c.short)}</h3>
          <p class="card-title-en">${esc(c.en)}</p>
          <p class="card-desc">${esc(c.sub)}</p>
        </div>
        <div class="card-foot">
          <span>${esc(c.guide)}</span>
          <span class="card-foot-cta">${done ? '✓ ' + esc(String(done.val)) + ' ' + esc(done.unit || '') : 'Chấm điểm →'}</span>
        </div>
      </article>`;
  }).join('');
}

/* ---------------- Gói tình huống ------------------------------------------- */
function bundleProgress(b) {
  return b.calcs.filter(id => {
    const c = CALCULATORS.find(x => x.id === id);
    return c && session.calcs[id] && evaluateEntry(c, entryFor(id)).result;
  }).length;
}
function renderBundles() {
  const el = document.getElementById('bundleGrid');
  if (!el) return;
  el.innerHTML = BUNDLES.map(b => `
    <button type="button" class="bundle-card" onclick="openBundle('${b.id}')">
      <span class="b-icon" aria-hidden="true">${b.icon}</span>
      <h3>${esc(b.label)}</h3>
      <p>${esc(b.desc)}</p>
      <div class="b-meta">${b.calcs.length} thang điểm${bundleProgress(b) ? ` · đã tính ${bundleProgress(b)}/${b.calcs.length} trong phiên` : ''}</div>
    </button>`).join('');
}
function openBundle(id) {
  activeBundle = BUNDLES.find(b => b.id === id);
  document.getElementById('homeView').classList.add('hidden');
  document.getElementById('calcView').classList.add('hidden');
  document.getElementById('bundleView').classList.remove('hidden');
  window.scrollTo(0, 0);
  renderBundle();
}
function closeBundle() {
  activeBundle = null;
  document.getElementById('bundleView').classList.add('hidden');
  document.getElementById('homeView').classList.remove('hidden');
  renderBundles(); renderGrid();
}
function renderBundle() {
  const b = activeBundle;
  if (!b) return;
  document.getElementById('bundleTitle').textContent = b.label;
  document.getElementById('bundleTitleEn').textContent = b.en;
  const rows = b.calcs.map(id => {
    const c = CALCULATORS.find(x => x.id === id);
    if (!c) return '';
    const out = session.calcs[id] ? evaluateEntry(c, entryFor(id)) : { result: null, validation: { progress: { done: 0, total: 0 }, status: 'missing' } };
    const r = out.result;
    const right = r
      ? `<div class="bundle-result"><div class="br-val val-${r.lv || 'info'}">${esc(String(r.val))}</div><div class="br-sub">${esc(r.bVi || r.unit || '')}</div></div>`
      : `<div class="bundle-result"><span class="br-empty">${out.validation.progress.done ? `Đang dở ${out.validation.progress.done}/${out.validation.progress.total}` : 'Chưa tính'} →</span></div>`;
    return `<button type="button" class="bundle-row" onclick="openCalculator('${c.id}', true)">
      <div><h3>${esc(c.short)}</h3><p>${esc(c.sub)}</p></div>${right}</button>`;
  }).join('');
  const summary = b.calcs.map(id => {
    const c = CALCULATORS.find(x => x.id === id);
    const r = c && session.calcs[id] ? evaluateEntry(c, entryFor(id)).result : null;
    return r ? `${c.short}: ${r.val}${r.unit ? ' ' + r.unit : ''}${r.bVi ? ' (' + r.bVi + ')' : ''}` : null;
  }).filter(Boolean);
  document.getElementById('bundleBody').innerHTML = `
    <p class="section-note">${esc(b.desc)}</p>
    ${rows}
    ${summary.length ? `<section class="history-section"><div class="history-head"><h2>Tóm tắt phiên này</h2>
      <button class="tool-btn" type="button" onclick="copyBundleSummary()">📋 Sao chép cả gói</button></div>
      <pre class="print-pre">${esc(summary.join('\n'))}</pre></section>` : ''}`;
  saveSession(false);
}
function copyBundleSummary() {
  const b = activeBundle;
  const blocks = b.calcs.map(id => {
    const c = CALCULATORS.find(x => x.id === id);
    if (!c || !session.calcs[id]) return null;
    const entry = entryFor(id);
    const out = evaluateEntry(c, entry);
    return out.result ? buildEmrText(c, entry.state, out.result, { unitModes: entry.unitModes }) : null;
  }).filter(Boolean);
  if (!blocks.length) { showToast('Chưa có kết quả nào trong gói'); return; }
  copyText(`=== ${b.label} ===\n\n` + blocks.join('\n\n---\n\n'), 'Đã sao chép cả gói cho hồ sơ');
}

function renderBundleNav() {
  const nav = document.getElementById('bundleNav');
  if (!activeBundle || !currentCalc) { nav.classList.add('hidden'); nav.innerHTML = ''; return; }
  nav.classList.remove('hidden');
  nav.innerHTML = `<button type="button" onclick="openBundle('${activeBundle.id}')">← ${esc(activeBundle.label)}</button>` +
    activeBundle.calcs.map(id => {
      const c = CALCULATORS.find(x => x.id === id);
      const done = c && session.calcs[id] && evaluateEntry(c, entryFor(id)).result;
      return `<button type="button" class="${id === currentCalc.id ? 'active' : ''}" onclick="openCalculator('${id}', true)">${done ? '<span class="nav-done">✓</span> ' : ''}${esc(c ? c.short : id)}</button>`;
    }).join('');
}

/* ---------------- Màn hình tính -------------------------------------------- */
function openCalculator(id, inBundle) {
  checkSessionExpiry(false);
  currentCalc = CALCULATORS.find(c => c.id === id);
  if (!currentCalc) return;
  if (!inBundle && !(activeBundle && activeBundle.calcs.includes(id))) activeBundle = null;
  const entry = entryFor(id);
  syncEntryFromSession(currentCalc, entry);

  const sp = SPEC_META[currentCalc.spec];
  document.getElementById('topTitleVi').textContent = currentCalc.short;
  document.getElementById('topTitleEn').textContent = currentCalc.en;
  const tag = document.getElementById('detailSpecTag');
  tag.className = 'spec-tag ' + sp.cls;
  tag.textContent = `${sp.label} (${sp.en})`;
  document.getElementById('detailGuideline').textContent = currentCalc.guide;
  document.getElementById('detailSubtitle').textContent = currentCalc.sub;
  renderCalcInfo();
  updateTopFav();

  document.getElementById('homeView').classList.add('hidden');
  document.getElementById('bundleView').classList.add('hidden');
  document.getElementById('calcView').classList.remove('hidden');
  window.scrollTo(0, 0);
  renderBundleNav();
  renderInputs();
  updateResult();
  saveSession();
}

function renderCalcInfo() {
  const info = calcInfo(currentCalc);
  const body = document.getElementById('calcInfoBody');
  if (!info) { body.innerHTML = `<p>Nguồn: ${esc(currentCalc.guide)}.</p>`; return; }
  body.innerHTML = `
    ${info.use ? `<h4>Dùng khi nào</h4><p>${esc(info.use)}</p>` : ''}
    ${info.limits ? `<h4>Giới hạn — khi nào không dùng</h4><p>${esc(info.limits)}</p>` : ''}
    ${info.how ? `<h4>Cách tính</h4><p>${esc(info.how)}</p>` : ''}
    ${info.note ? `<h4>Ghi chú mốc điều trị</h4><p>${esc(info.note)}</p>` : ''}
    <h4>Nguồn</h4><p>${esc(info.source || currentCalc.guide)}${info.doi ? `<br><a href="https://doi.org/${esc(info.doi)}" target="_blank" rel="noopener">doi:${esc(info.doi)}</a>` : ''}</p>`;
}

function closeCalculator() {
  currentCalc = null;
  document.getElementById('calcView').classList.add('hidden');
  if (activeBundle) { document.getElementById('bundleView').classList.remove('hidden'); renderBundle(); }
  else { document.getElementById('homeView').classList.remove('hidden'); renderBundles(); renderGrid(); }
}

function resetCurrentCalculator() {
  if (!currentCalc) return;
  if (!window.confirm(`Xóa nhập liệu của "${currentCalc.short}"?\n\nSố đo dùng chung trong phiên bệnh nhân vẫn giữ nguyên — dùng "Bệnh nhân mới" nếu muốn xóa cả phiên.`)) return;
  const entry = entryFor(currentCalc.id);
  for (const inp of currentCalc.inputs) {
    if (!patientKeyFor(currentCalc, inp) && !derivedKeyFor(currentCalc, inp)) {
      delete entry.state[inp.k]; delete entry.raw[inp.k];
    }
  }
  entry.touched = []; entry.chkReviewed = false;
  saveSession(); renderInputs(); updateResult();
  showToast('Đã xóa nhập liệu của thang này');
}

function scrollToResult() {
  document.getElementById('resultCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function inputBadges(calc, inp) {
  const bits = [];
  if (patientKeyFor(calc, inp)) bits.push('<span class="sync-badge" title="Số đo dùng chung của phiên bệnh nhân">phiên</span>');
  else if (derivedKeyFor(calc, inp)) bits.push('<span class="sync-badge" title="Tự lấy từ thang đã tính trong phiên, sửa được">tự lấy</span>');
  if (inp.opt) bits.push('<span class="opt-badge">tùy chọn</span>');
  return bits.length ? `<span style="display:flex;gap:4px;flex-shrink:0;">${bits.join('')}</span>` : '';
}

function renderInputs() {
  const calc = currentCalc, entry = entryFor(calc.id), state = entry.state;
  const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.fk : null;
  const el = document.getElementById('calcInputs');
  el.innerHTML = visibleInputs(calc, state).map(inp => {
    if (inp.t === 'num') {
      const mode = entry.unitModes[inp.k] || 'si';
      const v = state[inp.k];
      const shown = entry.raw[inp.k] !== undefined ? entry.raw[inp.k]
        : v == null ? '' : fmtNum(inp.ut && mode === 'cv' ? v * inp.ut.f : v, 3);
      const unit = inp.ut
        ? `<button type="button" class="unit-btn" data-fk="unit-${inp.k}" onclick="toggleUnit('${inp.k}')" aria-label="Đổi đơn vị">${mode === 'si' ? inp.ut.si : inp.ut.cv} ⇄</button>`
        : `<span class="unit-static">${esc(inp.u || '')}</span>`;
      return `<div class="input-card" id="card-${inp.k}">
        <div class="input-head"><div><label class="lbl-vi" for="in-${inp.k}">${esc(inp.vi)}</label>${inp.en ? `<span class="lbl-en">${esc(inp.en)}</span>` : ''}</div>${inputBadges(calc, inp)}</div>
        <div class="num-row">
          <input id="in-${inp.k}" class="num-input" type="text" inputmode="decimal" autocomplete="off" placeholder="—"
            value="${esc(shown)}" oninput="onNum('${inp.k}', this.value)" />
          ${unit}
        </div>
        ${inp.hint ? `<div class="field-hint">${esc(inp.hint)}</div>` : ''}
        <div class="field-error hidden" id="err-${inp.k}" role="alert"></div>
      </div>`;
    }
    if (inp.t === 'chk') {
      const on = !!state[inp.k];
      return `<button type="button" class="chk-card ${on ? 'checked' : ''}" data-fk="chk-${inp.k}" aria-pressed="${on}" onclick="onToggleChk('${inp.k}')">
        <div class="chk-box">${on ? '✓' : ''}</div>
        <div class="chk-text"><span class="lbl-vi">${esc(inp.vi)}</span>${inp.en ? `<span class="lbl-en">${esc(inp.en)}</span>` : ''}</div>
        ${inp.pts ? `<span class="pts-pill">${esc(inp.pts)}</span>` : ''}
      </button>`;
    }
    if (inp.t === 'radio') {
      return `<div class="input-card" id="card-${inp.k}">
        <div class="input-head"><div><span class="lbl-vi">${esc(inp.vi)}</span>${inp.en ? `<span class="lbl-en">${esc(inp.en)}</span>` : ''}</div>${inputBadges(calc, inp)}</div>
        <div class="radio-stack ${inp.row2 ? 'row-2' : ''}" role="group" aria-label="${esc(inp.vi)}">
          ${inp.opts.map(o => {
            const sel = state[inp.k] !== undefined && String(state[inp.k]) === String(o.v);
            return `<button type="button" class="radio-btn ${sel ? 'selected' : ''}" data-fk="r-${inp.k}-${esc(o.v)}" aria-pressed="${sel}" onclick="onField('${inp.k}','${esc(o.v)}')"><span>${esc(o.l)}</span>${sel ? '<span aria-hidden="true">✓</span>' : ''}</button>`;
          }).join('')}
        </div>
        ${inp.hint ? `<div class="field-hint">${esc(inp.hint)}</div>` : ''}
        <div class="field-error hidden" id="err-${inp.k}" role="alert"></div>
      </div>`;
    }
    if (inp.t === 'select') {
      return `<div class="input-card" id="card-${inp.k}">
        <div class="input-head"><div><label class="lbl-vi" for="in-${inp.k}">${esc(inp.vi)}</label>${inp.en ? `<span class="lbl-en">${esc(inp.en)}</span>` : ''}</div>${inputBadges(calc, inp)}</div>
        <select id="in-${inp.k}" class="select-input" data-fk="s-${inp.k}" onchange="onField('${inp.k}', this.value)">
          <option value="" ${state[inp.k] === undefined ? 'selected' : ''}>— Chọn —</option>
          ${inp.opts.map(o => `<option value="${esc(o.v)}" ${state[inp.k] !== undefined && String(state[inp.k]) === String(o.v) ? 'selected' : ''}>${esc(o.l)}</option>`).join('')}
        </select>
        <div class="field-error hidden" id="err-${inp.k}" role="alert"></div>
      </div>`;
    }
    if (inp.t === 'slider') {
      const vals = [];
      for (let i = inp.min; i <= inp.max; i++) vals.push(i);
      return `<div class="input-card" id="card-${inp.k}">
        <div class="input-head"><span class="lbl-vi">${esc(inp.vi)}</span>${state[inp.k] != null ? `<span class="slider-val">${esc(state[inp.k])}</span>` : '<span class="opt-badge">chưa chọn</span>'}</div>
        <div class="seg-row" role="group" aria-label="${esc(inp.vi)}">
          ${vals.map(i => `<button type="button" class="seg-btn ${String(state[inp.k]) === String(i) ? 'selected' : ''}" data-fk="seg-${inp.k}-${i}" aria-pressed="${String(state[inp.k]) === String(i)}" onclick="onSlider('${inp.k}', ${i})">${i}</button>`).join('')}
        </div>
      </div>`;
    }
    return '';
  }).join('');

  // Nút rà soát ô tích: điểm 0 phải là một quyết định, không phải mặc định
  const chks = visibleInputs(calc, state).filter(i => i.t === 'chk');
  const reviewed = entry.chkReviewed || chks.some(i => entry.touched.includes(i.k)) || chks.some(i => state[i.k]);
  document.getElementById('chkReviewBox').innerHTML = !chks.length ? ''
    : reviewed ? '<p class="chk-reviewed-note">Đã rà soát các tiêu chí dạng ô tích.</p>'
    : `<button type="button" class="chk-review-btn" onclick="reviewCheckboxes()">✓ Đã rà soát — không có tiêu chí nào ở trên</button>`;

  if (focused) {
    const again = el.querySelector(`[data-fk="${CSS.escape(focused)}"]`);
    if (again && document.activeElement === document.body) again.focus();
  }
}

function reviewCheckboxes() {
  const entry = entryFor(currentCalc.id);
  entry.chkReviewed = true;
  saveSession(); renderInputs(); updateResult();
}

function onNum(k, raw) {
  const calc = currentCalc, entry = entryFor(calc.id);
  const inp = calc.inputs.find(i => i.k === k);
  entry.raw[k] = raw;
  const n = parseUserNumber(raw);
  if (n === null) {
    // Xóa trắng là xóa thật: rút giá trị khỏi state và khỏi phiên ngay,
    // nên kết quả cũ không còn treo trên màn hình.
    delete entry.state[k];
    pushFieldToSession(calc, inp, null);
  } else {
    const mode = entry.unitModes[k] || 'si';
    const si = (inp.ut && mode === 'cv') ? n / inp.ut.f : n;
    entry.state[k] = si;
    pushFieldToSession(calc, inp, si);
  }
  saveSession();
  updateResult();
}
function toggleUnit(k) {
  const entry = entryFor(currentCalc.id);
  entry.unitModes[k] = entry.unitModes[k] === 'cv' ? 'si' : 'cv';
  delete entry.raw[k];
  saveSession(); renderInputs(); updateResult();
}
function onToggleChk(k) {
  const entry = entryFor(currentCalc.id);
  entry.state[k] = !entry.state[k];
  if (!entry.touched.includes(k)) entry.touched.push(k);
  saveSession(); renderInputs(); updateResult();
}
function onField(k, v) {
  const calc = currentCalc, entry = entryFor(calc.id);
  const inp = calc.inputs.find(i => i.k === k);
  if (v === '') { delete entry.state[k]; pushFieldToSession(calc, inp, null); }
  else { entry.state[k] = v; pushFieldToSession(calc, inp, v); }
  saveSession(); renderInputs(); updateResult();
}
function onSlider(k, v) {
  const entry = entryFor(currentCalc.id);
  entry.state[k] = v;
  saveSession(); renderInputs(); updateResult();
}

function updateResult() {
  const calc = currentCalc, entry = entryFor(calc.id);
  const out = evaluateEntry(calc, entry);
  lastEvaluation = out;
  const { validation: v, result: r } = out;
  saveSession(false);

  // Lỗi ngay tại ô
  for (const inp of calc.inputs) {
    const errEl = document.getElementById('err-' + inp.k);
    const card = document.getElementById('card-' + inp.k);
    if (!errEl) continue;
    const err = v.errors.find(e => e.k === inp.k);
    errEl.classList.toggle('hidden', !err);
    errEl.className = 'field-error' + (err && err.level === 'apply' ? ' apply' : '') + (err ? '' : ' hidden');
    errEl.textContent = err ? err.msg : '';
    if (card) {
      card.classList.toggle('has-error', !!(err && err.level === 'phys'));
      card.classList.toggle('has-apply', !!(err && err.level === 'apply'));
    }
  }

  const prog = document.getElementById('calcProgress');
  const pct = v.progress.total ? Math.round(100 * v.progress.done / v.progress.total) : 100;
  prog.innerHTML = `Đã nhập ${v.progress.done}/${v.progress.total} mục bắt buộc
    <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>`;

  const card = document.getElementById('resultCard');
  const bbVal = document.getElementById('bbVal'), bbUnit = document.getElementById('bbUnit'), bbBadge = document.getElementById('bbBadge');

  if (!r) {
    const errors = v.errors;
    if (v.status === 'invalid' || v.status === 'notapplicable') {
      const apply = v.status === 'notapplicable';
      card.className = 'result-card ' + (apply ? 'is-notapplicable' : 'is-invalid');
      card.innerHTML = `
        <div class="res-top"><span class="res-label">${apply ? 'Ngoài khoảng áp dụng' : 'Số liệu cần kiểm tra lại'}</span></div>
        <div class="res-val-row"><div class="res-val" style="font-size:26px;">${apply ? 'Không áp dụng được' : 'Chưa tính'}</div></div>
        <ul class="missing-list">${errors.map(e => `<li>${esc(e.msg)}</li>`).join('')}</ul>
        ${v.missing.length ? `<p class="res-en" style="margin-top:10px;">Ngoài ra còn thiếu: ${esc(v.missing.map(m => m.vi).join('; '))}</p>` : ''}
        <p class="res-en" style="margin-top:10px;">${apply ? 'App không ép số về giới hạn và không ngoại suy, vì con số đó sẽ trông chính xác mà không có giá trị.' : 'Giá trị ngoài khoảng sinh lý gần như luôn là lỗi gõ hoặc nhầm đơn vị.'}</p>`;
      bbVal.className = 'bb-val val-very-high'; bbVal.textContent = '—';
      bbUnit.textContent = apply ? 'ngoài khoảng áp dụng' : 'kiểm tra lại số liệu';
      bbBadge.className = 'bb-badge badge-very-high'; bbBadge.textContent = errors[0] ? errors[0].msg : '';
    } else {
      card.className = 'result-card is-missing';
      card.innerHTML = `
        <div class="res-top"><span class="res-label">Chưa đủ dữ liệu</span><span class="risk-badge badge-info">${v.progress.done}/${v.progress.total}</span></div>
        <div class="res-val-row"><div class="res-val" style="font-size:26px;color:var(--text-muted);">Còn thiếu ${v.missing.length} mục</div></div>
        <ul class="missing-list">${v.missing.map(m => `<li>${esc(m.vi)}</li>`).join('')}</ul>
        <p class="res-en" style="margin-top:10px;">App không điền số mặc định, nên không có kết quả nào hiện ra trước khi bạn nhập đủ của người bệnh này.</p>`;
      bbVal.className = 'bb-val'; bbVal.textContent = `${v.progress.done}/${v.progress.total}`;
      bbUnit.textContent = 'mục bắt buộc';
      bbBadge.className = 'bb-badge badge-info';
      bbBadge.textContent = 'Còn thiếu: ' + v.missing.map(m => m.vi).join('; ');
    }
    renderBundleNav();
    return;
  }

  const lv = r.lv || 'info';
  const parts = resultParts(calc, entry.state, r);
  card.className = `result-card risk-${lv}`;
  card.innerHTML = `
    <div class="res-top"><span class="res-label">Kết quả &amp; phiên giải</span>
      ${r.bVi ? `<span class="risk-badge badge-${lv}">${esc(r.bVi)}</span>` : ''}</div>
    <div class="res-val-row"><div class="res-val val-${lv}">${esc(String(r.val))}</div>
      <div class="res-unit">${esc(r.unit || '')}</div></div>
    <p class="res-vi">${esc(r.vi || '')}</p>
    ${r.en ? `<p class="res-en">${esc(r.en)}</p>` : ''}
    ${r.extra ? `<div class="res-extra">${r.extra}</div>` : ''}
    ${(r.warnings || []).map(w => `<div class="result-warning">⚠ ${esc(w)}</div>`).join('')}
    ${parts.length ? `<details class="info-details"><summary>Điểm thành phần (${parts.length} mục)</summary>
      <table class="parts-table">${parts.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</table></details>` : ''}
    <div class="result-actions">
      <button class="copy-btn" onclick="copyCurrentResult()">📋 Sao chép cho hồ sơ (đủ thông số)</button>
      <button class="secondary-btn" onclick="saveCurrentToHistory(true)">Lưu lịch sử</button>
      <button class="secondary-btn" onclick="printCurrentResult()">🖨 In / lưu PDF</button>
    </div>`;
  bbVal.className = `bb-val val-${lv}`; bbVal.textContent = r.val;
  bbUnit.textContent = r.unit || '';
  bbBadge.className = `bb-badge badge-${lv}`; bbBadge.textContent = r.bVi || '';
  renderBundleNav();
}

/* ---------------- Hồ sơ, lịch sử, bản in ----------------------------------- */
function currentEmrText() {
  if (!currentCalc || !lastEvaluation || !lastEvaluation.result) return null;
  const entry = entryFor(currentCalc.id);
  return buildEmrText(currentCalc, entry.state, lastEvaluation.result, { unitModes: entry.unitModes });
}
function copyText(text, okMsg) {
  const done = () => showToast(okMsg || 'Đã sao chép');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => legacyCopy(text, done));
  } else legacyCopy(text, done);
}
function legacyCopy(text, done) {
  const h = document.getElementById('copyHelper');
  h.value = text; h.select(); h.setSelectionRange(0, 999999);
  try { document.execCommand('copy'); done(); }
  catch (e) { showToast('Không sao chép tự động được — hãy dùng nút In / lưu PDF'); }
}
function copyCurrentResult() {
  const text = currentEmrText();
  if (!text) return;
  saveCurrentToHistory(false);
  copyText(text, 'Đã sao chép kết quả kèm thông số cho hồ sơ');
}
function saveCurrentToHistory(announce) {
  const text = currentEmrText();
  if (!text) return;
  const r = lastEvaluation.result;
  const item = {
    id: Date.now() + '-' + currentCalc.id,
    calcId: currentCalc.id, short: currentCalc.short,
    summary: `${r.val}${r.unit ? ' ' + r.unit : ''}${r.bVi ? ' — ' + r.bVi : ''}`,
    at: new Date().toISOString(), text
  };
  // Không nhân bản cùng một kết quả khi bấm sao chép nhiều lần
  historyItems = historyItems.filter(h => h.text !== text);
  historyItems.unshift(item);
  historyItems = historyItems.slice(0, 200);
  saveJSON(HISTORY_KEY, historyItems);
  if (announce) showToast('Đã lưu vào lịch sử trên máy này');
}
function printCurrentResult() {
  const text = currentEmrText();
  if (!text) return;
  saveCurrentToHistory(false);
  printText(currentCalc.short, text);
}
function printText(title, text) {
  document.getElementById('printArea').innerHTML = `
    <h1>${esc(title)}</h1>
    <p class="print-sub">MedScore VN — công cụ hỗ trợ quyết định lâm sàng</p>
    <pre>${esc(text)}</pre>
    <p class="print-foot">Bản in không chứa tên người bệnh. Bác sĩ đối chiếu kết quả với bệnh cảnh cụ thể trước khi quyết định.</p>`;
  window.print();
}

function toggleHistory() {
  const el = document.getElementById('historySection');
  const open = el.classList.toggle('hidden') === false;
  if (open) { renderHistory(); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}
function renderHistory() {
  const el = document.getElementById('historySection');
  if (!historyItems.length) {
    el.innerHTML = `<div class="history-head"><h2>Lịch sử kết quả</h2></div>
      <p class="section-note">Chưa có kết quả nào. Kết quả được lưu khi bạn bấm "Lưu lịch sử", sao chép cho hồ sơ hoặc in — chỉ trên máy này, không kèm tên người bệnh.</p>`;
    return;
  }
  el.innerHTML = `
    <div class="history-head"><h2>Lịch sử kết quả (${historyItems.length})</h2>
      <button class="tool-btn danger-ghost" type="button" onclick="clearHistory()">Xóa toàn bộ lịch sử</button></div>
    <p class="section-note">Chỉ lưu trên máy này và không chứa tên người bệnh. Lịch sử không tự xóa theo phiên 30 phút, nên hãy xóa khi dùng máy chung.</p>
    ${historyItems.map((h, i) => `
      <details class="history-item">
        <summary>${esc(h.short)} — ${esc(h.summary)} <span style="color:var(--text-muted);font-weight:600;">· ${new Date(h.at).toLocaleString('vi-VN')}</span></summary>
        <pre>${esc(h.text)}</pre>
        <div class="history-actions">
          <button type="button" onclick="copyHistory(${i})">📋 Sao chép</button>
          <button type="button" onclick="printHistory(${i})">🖨 In / PDF</button>
          <button type="button" onclick="deleteHistory(${i})">Xóa mục này</button>
        </div>
      </details>`).join('')}`;
}
function copyHistory(i) { copyText(historyItems[i].text, 'Đã sao chép kết quả trong lịch sử'); }
function printHistory(i) { printText(historyItems[i].short, historyItems[i].text); }
function deleteHistory(i) { historyItems.splice(i, 1); saveJSON(HISTORY_KEY, historyItems); renderHistory(); }
function clearHistory() {
  if (!window.confirm('Xóa toàn bộ lịch sử kết quả trên máy này? Không khôi phục được.')) return;
  historyItems = []; saveJSON(HISTORY_KEY, historyItems); renderHistory();
  showToast('Đã xóa lịch sử');
}

/* ---------------- Khởi động và PWA ----------------------------------------- */
function init() {
  favs = loadJSON(FAVS_KEY, []);
  historyItems = loadJSON(HISTORY_KEY, []);
  const stored = loadJSON(SESSION_KEY, null);
  session = (stored && !sessionExpired(stored)) ? stored : freshSession();
  session.patient = session.patient || {}; session.derived = session.derived || {}; session.calcs = session.calcs || {};
  refreshDerivedMap();

  const specs = Object.keys(SPEC_META).map(k => SPEC_META[k].label.toLowerCase()).join(', ');
  document.getElementById('brandSub').textContent = `${CALCULATORS.length} thang điểm • Song ngữ Anh – Việt`;
  document.getElementById('resetFiltersBtn').textContent = `Xem tất cả ${CALCULATORS.length} thang điểm`;
  document.getElementById('homeDisclaimer').innerHTML =
    `<strong>MedScore VN</strong> — ${CALCULATORS.length} thang điểm và chỉ số (${esc(specs)}), mỗi thang ghi rõ khi nào dùng, giới hạn, cách tính và nguồn gốc. ` +
    'App chạy offline, không điền số mặc định, không ngoại suy ngoài khoảng áp dụng, và không tự ra chỉ định điều trị. ' +
    'Kết quả hỗ trợ quyết định lâm sàng; bác sĩ đối chiếu với bệnh cảnh cụ thể và quy trình của cơ sở. Dữ liệu phiên và lịch sử chỉ nằm trên máy này.';
  document.title = `MedScore VN — ${CALCULATORS.length} thang điểm lâm sàng`;

  renderPatientPanel();
  renderFilterBar();
  renderBundles();
  renderGrid();

  document.getElementById('searchInput').addEventListener('input', e => {
    searchQuery = e.target.value;
    document.getElementById('clearSearchBtn').classList.toggle('hidden', !searchQuery);
    renderGrid();
  });
  // Phiên tự hết hạn cả khi app đang mở trên máy chung
  setInterval(() => checkSessionExpiry(true), 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkSessionExpiry(true); });
}

let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); deferredInstallPrompt = e;
  const b = document.getElementById('installBtn'); if (b) b.classList.remove('hidden');
});
window.addEventListener('appinstalled', () => {
  const b = document.getElementById('installBtn'); if (b) b.classList.add('hidden');
  deferredInstallPrompt = null; showToast('Đã cài MedScore VN lên màn hình chính');
});
document.addEventListener('DOMContentLoaded', () => {
  init();
  const b = document.getElementById('installBtn');
  if (b) b.addEventListener('click', async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      try { await deferredInstallPrompt.userChoice; } catch (e) {}
      deferredInstallPrompt = null; b.classList.add('hidden');
    } else showToast('Mở menu trình duyệt (⋮ / Chia sẻ) → Thêm vào màn hình chính để cài app');
  });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* mở bằng file:// thì không có SW, app vẫn chạy */ });
  }
});
