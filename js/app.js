/* ============================================================================
   MedScore VN — GIAO DIỆN (js/app.js)
   Toàn bộ phép tính nằm ở js/logic.js. File này lo điều hướng (tab, gói tình
   huống, thang điểm — đều nằm trong hash của URL), sao chép hồ sơ, bản in
   và PWA. App không lưu dữ liệu người bệnh: mỗi thang đứng độc lập, mở ra
   là trống, và localStorage chỉ còn giữ danh sách yêu thích và tab dùng lần trước.
   ============================================================================ */

const FAVS_KEY = 'medscore_vn26_favs';
const LAST_VIEW_KEY = 'medscore_vn26_last_view';
/* Phiên bệnh nhân và lịch sử đã bị xóa hẳn theo yêu cầu của người dùng;
   dọn luôn khóa cũ để máy họ không còn dữ liệu thừa. */
const LEGACY_KEYS = ['medscore_session_v2', 'medscore_history_v2'];

let activeFilter = 'cardio';   /* một chuyên khoa, hoặc 'fav' */
let searchOpen = false;
let preSearchScroll = null;
let searchQuery = '';
let currentCalc = null;
let activeBundle = null;
let favs = [];
let currentEntry = null;   /* nhập liệu của thang đang mở, và chỉ thang đó */
let lastEvaluation = null;
let homeScroll = 0;        /* vị trí cuộn trang chủ, để quay lại đúng chỗ */
let pendingHomeScroll = null;
let lastView = 'home';
let booted = false;
let calcStash = null;     /* nhập liệu của thang vừa rời để đi học, chỉ trong bộ nhớ */
let navStack = [];        /* các hash đã đi qua trong app, để nút quay lại biết đường */
let navIndex = -1;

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

/* Mỗi thang một bộ nhập liệu trống, sống đúng bằng thời gian thang đó đang
   mở. Không số đo nào đi sang thang khác, không gì được lưu xuống máy. */
function freshEntry(calc) {
  const state = {};
  /* Mặc định duy nhất được phép là lựa chọn bối cảnh có ghi rõ lý do ngay
     trên ô (vùng Cao của SCORE2 theo khuyến cáo lipid Việt Nam 2024).
     Không số đo nào của người bệnh được điền sẵn. */
  for (const inp of (calc ? calc.inputs : [])) if (inp.def !== undefined) state[inp.k] = inp.def;
  return { state, unitModes: {}, raw: {}, touched: [], chkReviewed: false };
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

/* Không còn tab Tất cả: 58 thẻ thì chẳng ai cuộn thật, mà ô tìm kiếm giờ
   quét cả 58 thang nên nó làm đúng việc của tab đó, nhanh hơn. Còn lại sáu
   tab chuyên khoa trong lưới 3 × 2 trên điện thoại (một hàng trên máy
   tính), Yêu thích thu thành nút ngôi sao và tìm kiếm thành nút kính lúp ở
   hàng trên cùng. Thanh dính vì thế chỉ còn các tab. */
const TABS = [
  { k: 'cardio', label: 'Tim mạch' },
  { k: 'pulm', label: 'Hô hấp' },
  { k: 'endo', label: 'Nội tiết' },
  { k: 'nephro', label: 'Thận' },
  { k: 'icu', label: 'Hồi sức' },
  { k: 'neuro', label: 'Đột quỵ' }
];
const isSpec = k => TABS.some(t => t.k === k);
const isHomeView = k => isSpec(k) || k === 'fav';
function tabCount(k) { return CALCULATORS.filter(c => c.spec === k).length; }
function tabTitle(k) {
  if (k === 'fav') return '★ Yêu thích';
  return (SPEC_META[k] && SPEC_META[k].label) || 'Thang điểm';
}

/* Mở app vào chỗ dùng lần trước, vì bác sĩ thường quanh quẩn một hai chuyên
   khoa. Chưa có lần trước thì ưu tiên Yêu thích nếu đã ghim gì đó, không
   thì Tim mạch. Yêu thích trống thì không mở vào đó làm gì. */
function defaultView() {
  const last = loadJSON(LAST_VIEW_KEY, null);
  if (isSpec(last)) return last;
  if (last === 'fav' && favs.length) return 'fav';
  return favs.length ? 'fav' : 'cardio';
}
function rememberView(k) { if (isHomeView(k)) saveJSON(LAST_VIEW_KEY, k); }

function renderFilterBar() {
  /* Đang tìm kiếm thì kết quả thuộc mọi chuyên khoa, nên không tab nào
     được tô sáng — tô tab cũ là cách chắc chắn làm người dùng tưởng
     danh sách bị lỗi. */
  const searching = !!searchQuery.trim();
  document.getElementById('filterBar').innerHTML = TABS.map(t => `
    <button type="button" class="tab-btn ${!searching && activeFilter === t.k ? 'active' : ''}" data-tab="${t.k}"
      onclick="setFilter('${t.k}')" aria-pressed="${!searching && activeFilter === t.k}">
      <span class="tab-label">${esc(t.label)}</span><span class="tab-count">${tabCount(t.k)}</span>
    </button>`).join('');
  const fav = document.getElementById('favBtn');
  if (fav) {
    const on = !searching && activeFilter === 'fav';
    fav.classList.toggle('active', on);
    fav.setAttribute('aria-pressed', on);
    fav.setAttribute('aria-label', `Thang điểm yêu thích, ${favs.length} thang đã ghim`);
    const n = document.getElementById('favCount');
    n.textContent = favs.length;
    n.classList.toggle('hidden', !favs.length);
  }
  const sb = document.getElementById('searchBtn');
  if (sb) { sb.classList.toggle('active', searchOpen); sb.setAttribute('aria-expanded', searchOpen); }
}

/* Bấm tab là một quyết định rõ ràng, nên nó đóng luôn tìm kiếm đang dở và
   đưa người dùng về đầu danh sách của tab đó. */
function setFilter(f) {
  if (!isHomeView(f)) f = defaultView();
  hideSearch();
  activeFilter = f;
  rememberView(f);
  pendingHomeScroll = 'list';
  go('#/tab/' + f);
}
function showFavorites() { setFilter('fav'); }

/* ---------------- Tìm kiếm trong nút kính lúp ------------------------------
   Ô nhập mở ra trong thanh dính, không phải trong hàng thương hiệu, nên khi
   cuộn xem kết quả chữ đang tìm vẫn ở trước mắt. Chỗ đang đứng trước khi
   tìm (tab hoặc yêu thích, kèm vị trí cuộn) không bị đụng tới: xóa chữ hay
   đóng tìm kiếm là quay về đúng chỗ đó. */
function openSearch() {
  if (!searchOpen) {
    searchOpen = true;
    preSearchScroll = window.scrollY;
    document.getElementById('searchRow').classList.remove('hidden');
    renderFilterBar();
  }
  const inp = document.getElementById('searchInput');
  inp.focus({ preventScroll: true });
  inp.select();
}
function hideSearch() {
  searchOpen = false;
  searchQuery = '';
  preSearchScroll = null;
  const row = document.getElementById('searchRow');
  if (row) row.classList.add('hidden');
  const inp = document.getElementById('searchInput');
  if (inp) inp.value = '';
  const btn = document.getElementById('clearSearchBtn');
  if (btn) btn.classList.add('hidden');
}
function restorePreSearch() {
  const y = preSearchScroll;
  renderGrid();
  if (y != null) window.scrollTo({ top: y, behavior: 'instant' });
}
function clearSearch() {
  searchQuery = '';
  const inp = document.getElementById('searchInput');
  inp.value = '';
  document.getElementById('clearSearchBtn').classList.add('hidden');
  restorePreSearch();
  inp.focus({ preventScroll: true });
}
function closeSearch() {
  const y = preSearchScroll;
  hideSearch();
  renderGrid();
  if (y != null) window.scrollTo({ top: y, behavior: 'instant' });
  document.getElementById('searchBtn').focus({ preventScroll: true });
}
function clearSearchState() { hideSearch(); }

function scrollToListTop() {
  const hdr = document.querySelector('.home-header');
  window.scrollTo({ top: hdr ? hdr.offsetHeight : 0, behavior: 'instant' });
}

function renderGrid() {
  const q = stripVN(searchQuery.trim());
  /* Có chữ tìm là quét cả 58 thang, bất kể đang ở chuyên khoa nào hay ở
     Yêu thích — tìm kiếm thay thế tab Tất cả, nên nó không được bị giới
     hạn bởi chỗ người dùng tình cờ đang đứng. */
  const list = q
    ? CALCULATORS.filter(c => {
        const hay = stripVN(`${c.short} ${c.vi} ${c.en} ${c.sub} ${c.kw} ${SPEC_META[c.spec].label}`);
        return q.split(/\s+/).every(t => hay.includes(t));
      })
    : CALCULATORS.filter(c => activeFilter === 'fav' ? favs.includes(c.id) : c.spec === activeFilter);
  renderFilterBar();
  document.getElementById('resultCount').textContent = q
    ? `${list.length} kết quả trong cả ${CALCULATORS.length} thang điểm`
    : `${list.length} thang điểm`;
  /* Lối tắt tình huống ẩn khi đang tìm, để kết quả hiện ngay dưới thanh dính. */
  const bs = document.getElementById('bundleSection');
  if (bs) bs.classList.toggle('hidden', !!q);
  const ct = document.getElementById('calcSectionTitle');
  if (ct) ct.textContent = q ? `Tìm "${searchQuery.trim()}" trong tất cả chuyên khoa` : tabTitle(activeFilter);
  const grid = document.getElementById('calcGrid');
  const emp = document.getElementById('emptyState');
  if (!list.length) { grid.innerHTML = ''; renderEmptyState(q); emp.classList.remove('hidden'); return; }
  emp.classList.add('hidden');
  grid.innerHTML = list.map(c => {
    const sp = SPEC_META[c.spec], isF = favs.includes(c.id);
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
          <span class="card-foot-cta">Chấm điểm →</span>
        </div>
      </article>`;
  }).join('');
}

/* Trạng thái trống phải nói rõ vì sao trống và bấm gì tiếp; một câu "không
   tìm thấy" chung chung cho mọi trường hợp là thứ làm tab trông như bị lỗi. */
function renderEmptyState(q) {
  const emp = document.getElementById('emptyState');
  if (q) {
    emp.innerHTML = `
      <div class="empty-icon" aria-hidden="true">🔍</div>
      <div class="empty-title">Không thang điểm nào khớp "${esc(searchQuery.trim())}"</div>
      <p class="empty-note">Đã tìm trong cả ${CALCULATORS.length} thang của mọi chuyên khoa rồi. Thử tên tiếng Anh hoặc từ khóa không dấu (egfr, nihss, curb65, khi mau...).</p>
      <div class="empty-actions">
        <button class="bb-btn" onclick="closeSearch()">Đóng tìm kiếm, về ${esc(tabTitle(activeFilter))}</button>
        <button class="bb-btn bb-btn-ghost" onclick="clearSearch()">Xóa chữ tìm</button>
      </div>`;
    return;
  }
  if (activeFilter === 'fav') {
    emp.innerHTML = `
      <div class="empty-icon" aria-hidden="true">☆</div>
      <div class="empty-title">Chưa có thang điểm yêu thích</div>
      <p class="empty-note">Bấm ngôi sao ☆ ở góc một thẻ thang điểm để ghim nó vào đây, rồi lần sau mở app là thấy ngay. Danh sách này lưu trên máy bạn.</p>
      <button class="bb-btn" onclick="setFilter('cardio')">Bắt đầu với Tim mạch</button>`;
    return;
  }
  emp.innerHTML = `
    <div class="empty-icon" aria-hidden="true">🔍</div>
    <div class="empty-title">Chuyên khoa này chưa có thang điểm nào</div>
    <button class="bb-btn" onclick="setFilter('cardio')">Về Tim mạch</button>`;
}
/* ---------------- Lối tắt theo tình huống ---------------------------------
   Không còn phiên bệnh nhân nên gói không giữ dữ liệu hay tóm tắt gì nữa.
   Nó còn lại đúng một việc có ích: mở nhanh nhóm thang hay dùng cùng nhau,
   và chuyển giữa chúng bằng thanh điều hướng trong màn hình tính. Vì vậy
   trên trang chủ nó chỉ là một hàng nút nhỏ, không phải sáu thẻ lớn. */
const BUNDLE_SHORT = { af: 'Rung nhĩ', ckd: 'Bệnh thận mạn', copd: 'COPD', stroke: 'Đột quỵ cấp',
  sepsis: 'Nhiễm khuẩn', acs: 'Đau ngực' };

function renderBundles() {
  const el = document.getElementById('bundleGrid');
  if (!el) return;
  el.innerHTML = BUNDLES.map(b => `
    <button type="button" class="bundle-pill" onclick="openBundle('${b.id}')">
      <span aria-hidden="true">${b.icon}</span> ${esc(BUNDLE_SHORT[b.id] || b.label)}
      <span class="bundle-pill-count">${b.calcs.length}</span>
    </button>`).join('');
}
function openBundle(id) {
  if (lastView === 'home') homeScroll = window.scrollY;
  go('#/bundle/' + id);
}
function closeBundle() { go('#/tab/' + activeFilter); }

function renderBundleView(b) {
  activeBundle = b;
  currentCalc = null;
  lastView = 'bundle';
  document.getElementById('homeView').classList.add('hidden');
  document.getElementById('calcView').classList.add('hidden');
  document.getElementById('learnView').classList.add('hidden');
  document.getElementById('bundleView').classList.remove('hidden');
  document.getElementById('bundleTitle').textContent = b.label;
  document.getElementById('bundleTitleEn').textContent = b.en;
  const rows = b.calcs.map(id => {
    const c = CALCULATORS.find(x => x.id === id);
    if (!c) return '';
    const sp = SPEC_META[c.spec];
    return `<button type="button" class="bundle-row" onclick="openCalculator('${c.id}', true)">
      <div><h3>${esc(c.short)}</h3><p>${esc(c.sub)}</p>
      <span class="spec-tag ${sp.cls}">${esc(sp.label)}</span></div>
      <span class="bundle-arrow" aria-hidden="true">→</span></button>`;
  }).join('');
  document.getElementById('bundleBody').innerHTML = `
    <p class="section-note">${esc(b.desc)}</p>
    <p class="section-note">Mỗi thang đứng độc lập: mở thang nào bạn nhập thang đó, app không mang số đo từ thang trước sang.</p>
    ${rows}`;
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function renderBundleNav() {
  const nav = document.getElementById('bundleNav');
  if (!activeBundle || !currentCalc) { nav.classList.add('hidden'); nav.innerHTML = ''; return; }
  nav.classList.remove('hidden');
  nav.innerHTML = `<button type="button" onclick="openBundle('${activeBundle.id}')">← ${esc(activeBundle.label)}</button>` +
    activeBundle.calcs.map(id => {
      const c = CALCULATORS.find(x => x.id === id);
      return `<button type="button" class="${id === currentCalc.id ? 'active' : ''}" onclick="openCalculator('${id}', true)">${esc(c ? c.short : id)}</button>`;
    }).join('');
  const act = nav.querySelector('button.active');
  if (act) nav.scrollLeft = Math.max(0, act.offsetLeft - (nav.clientWidth - act.offsetWidth) / 2);
}

/* ---------------- Màn hình tính -------------------------------------------- */
function openCalculator(id, inBundle) {
  if (lastView === 'home') homeScroll = window.scrollY;
  go(inBundle && activeBundle ? `#/bundle/${activeBundle.id}/${id}` : '#/calc/' + id);
}

function renderCalculator(calc, bundle, restore) {
  currentCalc = calc;
  activeBundle = bundle || null;
  /* Trống, trừ đúng một trường hợp: người dùng vừa rời thang này để đọc bài
     học rồi quay lại. Xem calcStash trong route(). */
  currentEntry = restore ? restore.entry : freshEntry(calc);
  lastEvaluation = null;
  lastView = 'calc';

  const sp = SPEC_META[currentCalc.spec];
  document.getElementById('topTitleVi').textContent = currentCalc.short;
  document.getElementById('topTitleEn').textContent = currentCalc.en;
  const tag = document.getElementById('detailSpecTag');
  tag.className = 'spec-tag ' + sp.cls;
  tag.textContent = `${sp.label} (${sp.en})`;
  document.getElementById('detailGuideline').textContent = currentCalc.guide;
  document.getElementById('detailSubtitle').textContent = currentCalc.sub;
  document.getElementById('calcInfoDetails').open = !!(restore && restore.infoOpen);
  document.getElementById('calcLearnLink').href = '#/learn/' + currentCalc.id;
  renderCalcInfo();
  updateTopFav();

  document.getElementById('homeView').classList.add('hidden');
  document.getElementById('bundleView').classList.add('hidden');
  document.getElementById('learnView').classList.add('hidden');
  document.getElementById('calcView').classList.remove('hidden');
  renderBundleNav();
  renderInputs();
  updateResult();
  window.scrollTo({ top: restore ? restore.scrollY : 0, behavior: 'instant' });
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

/* Quay lại đúng nơi đã đi từ đó: gói tình huống, hoặc tab đang chọn với
   vị trí cuộn cũ (kể cả khi đang tìm kiếm dở). */
function closeCalculator() {
  if (activeBundle) { go('#/bundle/' + activeBundle.id); return; }
  pendingHomeScroll = 'restore';
  go('#/tab/' + activeFilter);
}

function resetCurrentCalculator() {
  if (!currentCalc) return;
  if (!window.confirm(`Xóa toàn bộ nhập liệu của "${currentCalc.short}"?`)) return;
  currentEntry = freshEntry(currentCalc);
  renderInputs(); updateResult();
  window.scrollTo({ top: 0, behavior: 'instant' });
  showToast('Đã xóa nhập liệu của thang này');
}

function scrollToResult() {
  document.getElementById('resultCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function inputBadges(calc, inp) {
  return inp.opt ? '<span class="opt-badge">tùy chọn</span>' : '';
}

function renderInputs() {
  const calc = currentCalc, entry = currentEntry, state = entry.state;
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
  const entry = currentEntry;
  entry.chkReviewed = true; renderInputs(); updateResult();
}

function onNum(k, raw) {
  const calc = currentCalc, entry = currentEntry;
  const inp = calc.inputs.find(i => i.k === k);
  entry.raw[k] = raw;
  const n = parseUserNumber(raw);
  if (n === null) {
    // Xóa trắng là xóa thật: rút giá trị khỏi state ngay,
    // nên kết quả cũ không còn treo trên màn hình.
    delete entry.state[k];
  } else {
    const mode = entry.unitModes[k] || 'si';
    const si = (inp.ut && mode === 'cv') ? n / inp.ut.f : n;
    entry.state[k] = si;
  }
  updateResult();
}
function toggleUnit(k) {
  const entry = currentEntry;
  entry.unitModes[k] = entry.unitModes[k] === 'cv' ? 'si' : 'cv';
  delete entry.raw[k]; renderInputs(); updateResult();
}
function onToggleChk(k) {
  const entry = currentEntry;
  entry.state[k] = !entry.state[k];
  if (!entry.touched.includes(k)) entry.touched.push(k); renderInputs(); updateResult();
}
function onField(k, v) {
  const entry = currentEntry;
  if (v === '') delete entry.state[k];
  else entry.state[k] = v;
  renderInputs(); updateResult();
}
function onSlider(k, v) {
  const entry = currentEntry;
  entry.state[k] = v; renderInputs(); updateResult();
}

function updateResult() {
  const calc = currentCalc, entry = currentEntry;
  const out = evaluateCalc(calc, entry.state, { unitModes: entry.unitModes, touched: entry.touched, chkReviewed: entry.chkReviewed });
  lastEvaluation = out;
  const { validation: v, result: r } = out;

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
      <button class="secondary-btn" onclick="printCurrentResult()">🖨 In / lưu PDF</button>
    </div>`;
  bbVal.className = `bb-val val-${lv}`; bbVal.textContent = r.val;
  bbUnit.textContent = r.unit || '';
  bbBadge.className = `bb-badge badge-${lv}`; bbBadge.textContent = r.bVi || '';
  renderBundleNav();
}

/* ---------------- Hồ sơ và bản in ----------------------------------- */
function currentEmrText() {
  if (!currentCalc || !lastEvaluation || !lastEvaluation.result) return null;
  const entry = currentEntry;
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
  copyText(text, 'Đã sao chép kết quả kèm thông số cho hồ sơ');
}
function printCurrentResult() {
  const text = currentEmrText();
  if (!text) return;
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

/* ---------------- Học tập ---------------------------------------------------
   Thư viện học, bài học của từng thang và mười một chuỗi quyết định.
   Nội dung (js/learn.js, khoảng 375 KB) được tải lười ở lần đầu người dùng
   mở phần học, vì nó lớn hơn toàn bộ phần tính cộng lại mà việc tính nhanh
   thì không được chậm đi chút nào. Service worker vẫn cache nó từ lúc cài,
   nên lần mở đầu trong bệnh viện không cần mạng. */
let learnLoading = null;
function learnReady() { return typeof LEARN !== 'undefined' && typeof CHAINS !== 'undefined'; }
function loadLearn() {
  if (learnReady()) return Promise.resolve();
  if (learnLoading) return learnLoading;
  learnLoading = new Promise((resolve, reject) => {
    const sc = document.createElement('script');
    sc.src = 'js/learn.js';
    sc.onload = () => resolve();
    sc.onerror = () => { learnLoading = null; sc.remove(); reject(new Error('learn.js')); };
    document.head.appendChild(sc);
  });
  return learnLoading;
}

/* Chữ thuần trước, liên kết sau: escape toàn bộ văn bản rồi mới thay
   [[id|nhãn]] bằng liên kết tới bài học của thang đó. Nhãn đã escape sẵn,
   còn id bị giới hạn trong biểu thức chính quy và phải là thang có thật,
   không thì giữ nguyên nhãn dạng chữ. */
function richText(s) {
  return esc(s).replace(/\[\[([a-z0-9_]+)\|([^\]]+)\]\]/g, (m, id, label) =>
    CALCULATORS.some(c => c.id === id) ? `<a class="xref" href="#/learn/${id}">${label}</a>` : label);
}
const paras = s => `<p>${richText(s)}</p>`;

function showLearnShell(title, sub, bodyHTML, opts) {
  document.getElementById('homeView').classList.add('hidden');
  document.getElementById('bundleView').classList.add('hidden');
  document.getElementById('calcView').classList.add('hidden');
  document.getElementById('learnView').classList.remove('hidden');
  document.getElementById('learnTitle').textContent = title;
  document.getElementById('learnTitleEn').textContent = sub || '';
  const lib = !!(opts && opts.hideLibrary);
  document.getElementById('learnLibraryBtn').classList.toggle('hidden', lib);
  document.getElementById('learnHomeBtn').classList.toggle('hidden', !lib);
  document.getElementById('learnBody').innerHTML = bodyHTML;
  window.scrollTo({ top: 0, behavior: 'instant' });
}
function renderLearnLoading() {
  lastView = 'learn';
  showLearnShell('Học tập', '', `<div class="learn-wrap"><p class="learn-loading">Đang mở nội dung học tập…</p></div>`);
}
function renderLearnError() {
  showLearnShell('Học tập', '', `<div class="learn-wrap"><div class="empty-box">
    <div class="empty-title">Chưa tải được nội dung học tập</div>
    <p class="empty-note">Phần tính vẫn dùng bình thường. Nếu bạn vừa mở app lần đầu khi không có mạng, hãy kết nối mạng một lần để app lưu phần học về máy, rồi thử lại.</p>
    <button class="bb-btn" onclick="route()">Thử lại</button></div></div>`);
}

function goHomeFromLearn() { pendingHomeScroll = 'restore'; go('#/tab/' + activeFilter); }
function openLibrary() {
  if (lastView === 'home') homeScroll = window.scrollY;
  go('#/learn');
}

/* Nút quay lại của thanh trên đi theo lịch sử thật khi người dùng đã đi
   trong app, vì chỉ lịch sử mới biết họ đến từ thang đang tính dở, từ một
   chuỗi hay từ thư viện. Mở thẳng bằng đường dẫn thì không có gì để quay
   lại, lúc đó thư viện là chỗ hợp lý nhất, và từ thư viện thì về trang chủ. */
function learnBack() {
  if (navIndex > 0) { history.back(); return; }
  if (location.hash === '#/learn') { pendingHomeScroll = 'restore'; go('#/tab/' + activeFilter); }
  else go('#/learn');
}

const chainCalcs = ch => ch.steps.filter(s => s.calc).map(s => s.calc);
function chainRow(ch) {
  const n = chainCalcs(ch).length, out = ch.steps.length - n;
  return `<a class="chain-row" href="#/chain/${ch.id}">
    <span class="chain-row-main">
      <span class="chain-row-title">${esc(ch.title)}</span>
      <span class="chain-row-q">${esc(ch.question)}</span>
      <span class="chain-row-meta">${ch.steps.length} bước · ${n} thang trong app · ${out} bước ngoài app</span>
    </span>
    <span class="bundle-arrow" aria-hidden="true">→</span></a>`;
}

function renderLibrary() {
  lastView = 'learn';
  currentCalc = null;
  const specs = TABS.map(t => {
    const list = CALCULATORS.filter(c => c.spec === t.k);
    const sp = SPEC_META[t.k];
    return `<section class="lib-spec">
      <h3 class="lib-spec-title"><span class="spec-tag ${sp.cls}">${esc(sp.label)}</span> <span class="lib-spec-count">${list.length} bài</span></h3>
      <div class="lib-rows">${list.map(c => `
        <a class="lib-row" href="#/learn/${c.id}">
          <span class="lib-row-main"><span class="lib-row-title">${esc(c.short)}</span>
          <span class="lib-row-sub">${esc(c.en)}</span></span>
          <span class="bundle-arrow" aria-hidden="true">→</span></a>`).join('')}
      </div></section>`;
  }).join('');
  showLearnShell('Thư viện học', 'Chuỗi quyết định và bài học của từng thang', `
    <div class="learn-wrap learn-wrap-wide">
      <p class="learn-lead-small">Thang điểm hiếm khi đứng một mình. Mười một chuỗi dưới đây sắp xếp các thang theo đúng thứ tự câu hỏi nảy ra, chỉ rõ chỗ chúng dùng chung biến số nên không phải bằng chứng độc lập, và những mảnh app không có. Bài học của từng thang nằm phía sau.</p>
      <h2 class="learn-h2">Chuỗi quyết định lâm sàng</h2>
      <div class="chain-rows">${CHAINS.map(chainRow).join('')}</div>
      <h2 class="learn-h2">Bài học theo chuyên khoa</h2>
      ${specs}
      <p class="learn-foot">Nội dung học tập hỗ trợ phiên giải và giảng dạy; nó không tự ra chỉ định điều trị. Vài bài nói thẳng chỗ app đang lệch so với hướng dẫn mới hơn, thay vì giấu đi.</p>
    </div>`, { hideLibrary: true });
}

const LEARN_SECTIONS = [
  ['origin', 'Ra đời từ đâu'],
  ['role', 'Nó gánh được quyết định nào'],
  ['reading', 'Đọc con số thế nào'],
  ['compare', 'So với thang gần nhất'],
  ['together', 'Đứng cùng các thang khác']
];

function renderLearnArticle(calc) {
  lastView = 'learn';
  currentCalc = null;
  const a = LEARN[calc.id], sp = SPEC_META[calc.spec];
  const chains = CHAINS.filter(ch => chainCalcs(ch).includes(calc.id));
  const sameSpec = CALCULATORS.filter(c => c.spec === calc.spec && c.id !== calc.id);
  const i = CALCULATORS.filter(c => c.spec === calc.spec).findIndex(c => c.id === calc.id);
  const all = CALCULATORS.filter(c => c.spec === calc.spec);
  const prev = all[i - 1], next = all[i + 1];
  showLearnShell(calc.short, calc.en, `
  <article class="learn-wrap">
    <div class="info-badges">
      <span class="spec-tag ${sp.cls}">${esc(sp.label)} (${esc(sp.en)})</span>
      <span class="guideline-tag">${esc(calc.guide)}</span>
    </div>
    <h2 class="learn-title">${esc(calc.vi || calc.short)}</h2>
    <p class="learn-essence">${richText(a.essence)}</p>
    ${LEARN_SECTIONS.map(([k, h]) => a[k] ? `<h3 class="learn-h3">${h}</h3>${paras(a[k])}` : '').join('')}
    <h3 class="learn-h3">Chỗ hay sai</h3>
    <ul class="pitfall-list">${a.pitfalls.map(p => `<li>${richText(p)}</li>`).join('')}</ul>
    <h3 class="learn-h3">Một ví dụ</h3>
    <div class="example-box"><p>${richText(a.example)}</p></div>
    ${chains.length ? `<h3 class="learn-h3">Thang này trong chuỗi quyết định</h3>
      <div class="chain-rows">${chains.map(chainRow).join('')}</div>` : ''}
    <a class="learn-calc-btn" href="#/calc/${calc.id}">Tính thang này →</a>
    <h3 class="learn-h3">Nguồn</h3>
    <ol class="ref-list">${a.refs.map(r => `<li>${richText(r)}</li>`).join('')}</ol>
    <nav class="learn-pager" aria-label="Thang khác cùng chuyên khoa">
      ${prev ? `<a class="pager-link" href="#/learn/${prev.id}"><span class="pager-dir">← Trước trong ${esc(sp.label)}</span><span class="pager-name">${esc(prev.short)}</span></a>` : '<span></span>'}
      ${next ? `<a class="pager-link pager-next" href="#/learn/${next.id}"><span class="pager-dir">Tiếp trong ${esc(sp.label)} →</span><span class="pager-name">${esc(next.short)}</span></a>` : '<span></span>'}
    </nav>
    <details class="learn-samespec">
      <summary>Tất cả bài ${esc(sp.label)} (${sameSpec.length + 1})</summary>
      <div class="lib-rows">${all.map(c => c.id === calc.id
        ? `<span class="lib-row is-current"><span class="lib-row-main"><span class="lib-row-title">${esc(c.short)}</span><span class="lib-row-sub">Đang đọc</span></span></span>`
        : `<a class="lib-row" href="#/learn/${c.id}"><span class="lib-row-main"><span class="lib-row-title">${esc(c.short)}</span><span class="lib-row-sub">${esc(c.en)}</span></span><span class="bundle-arrow" aria-hidden="true">→</span></a>`).join('')}
      </div>
    </details>
  </article>`);
}

function renderChain(ch) {
  lastView = 'learn';
  currentCalc = null;
  const steps = ch.steps.map((s, i) => {
    const c = s.calc && CALCULATORS.find(x => x.id === s.calc);
    if (!c) return `
      <li class="chain-step is-outside">
        <span class="step-dot" aria-hidden="true">${i + 1}</span>
        <div class="step-card">
          <div class="step-head"><h3 class="step-label">${esc(s.label)}</h3><span class="step-tag step-tag-out">Ngoài app</span></div>
          <p class="step-asks">${richText(s.asks)}</p>
          <p class="step-note">${richText(s.note)}</p>
        </div></li>`;
    const sp = SPEC_META[c.spec];
    return `
      <li class="chain-step">
        <span class="step-dot" aria-hidden="true">${i + 1}</span>
        <div class="step-card">
          <div class="step-head"><h3 class="step-label">${esc(s.label)}</h3><span class="spec-tag ${sp.cls}">${esc(sp.label)}</span></div>
          <p class="step-asks">${richText(s.asks)}</p>
          <p class="step-note">${richText(s.note)}</p>
          <div class="step-actions">
            <a class="step-btn step-btn-calc" href="#/calc/${c.id}" aria-label="Tính ${esc(c.short)}">Tính thang này</a>
            <a class="step-btn" href="#/learn/${c.id}" aria-label="Học về ${esc(c.short)}">Học</a>
          </div>
        </div></li>`;
  }).join('');
  const others = CHAINS.filter(x => x.id !== ch.id);
  showLearnShell('Chuỗi quyết định', ch.title, `
  <article class="learn-wrap">
    <h2 class="learn-title">${esc(ch.title)}</h2>
    <div class="chain-question"><span class="chain-question-label">Câu hỏi lâm sàng</span><p>${richText(ch.question)}</p></div>
    ${paras(ch.intro)}
    <p class="chain-legend"><span class="legend-swatch legend-in"></span> Thang có trong app
      <span class="legend-swatch legend-out"></span> Bước ngoài app, app không có mảnh này</p>
    <ol class="chain-steps">${steps}</ol>
    <h3 class="learn-h3">Biến dùng chung — không phải bằng chứng độc lập</h3>
    ${paras(ch.shared)}
    <h3 class="learn-h3">Khi các thang bất đồng</h3>
    ${ch.conflicts.map(c => `<div class="conflict-box"><p class="conflict-case">${richText(c.case)}</p><p>${richText(c.think)}</p></div>`).join('')}
    <h3 class="learn-h3">Mảnh còn thiếu ngoài app</h3>
    <ul class="missing-pieces">${ch.missing.map(m => `<li>${richText(m)}</li>`).join('')}</ul>
    <h3 class="learn-h3">Nguồn</h3>
    <ol class="ref-list">${ch.refs.map(r => `<li>${richText(r)}</li>`).join('')}</ol>
    <details class="learn-samespec">
      <summary>Mười chuỗi còn lại</summary>
      <div class="chain-rows">${others.map(chainRow).join('')}</div>
    </details>
  </article>`);
}

/* ---------------- Khởi động và PWA ----------------------------------------- */
/* Điều hướng bằng hash: mỗi tab, mỗi gói và mỗi thang điểm có địa chỉ
   riêng, nên nút quay lại của trình duyệt làm việc đúng và bạn chia sẻ
   được đường dẫn thẳng tới một tab. Bản cũ không có địa chỉ nào cả, bấm
   quay lại là rời khỏi app.
     #/tab/neuro            một tab chuyên khoa (hoặc #/tab/fav cho Yêu thích)
     #/calc/nihss           một thang điểm
     #/bundle/stroke        một gói tình huống
     #/bundle/stroke/nihss  thang điểm trong gói đó
     #/learn                thư viện học
     #/learn/nihss          bài học của một thang
     #/chain/rung-nhi       một chuỗi quyết định */
function go(hash) {
  if (location.hash === hash) route();
  else location.hash = hash;
}

function renderHome() {
  currentCalc = null;
  activeBundle = null;
  currentEntry = null;
  const cameFromElsewhere = lastView !== 'home';
  lastView = 'home';
  document.getElementById('calcView').classList.add('hidden');
  document.getElementById('bundleView').classList.add('hidden');
  document.getElementById('learnView').classList.add('hidden');
  document.getElementById('homeView').classList.remove('hidden');
  renderFilterBar();
  renderBundles();
  renderGrid();
  const mode = pendingHomeScroll;
  pendingHomeScroll = null;
  if (mode === 'list') scrollToListTop();
  else if (mode === 'restore' || cameFromElsewhere) window.scrollTo({ top: homeScroll, behavior: 'instant' });
  else if (mode === 'top') window.scrollTo({ top: 0, behavior: 'instant' });
  else scrollToListTop();   /* quay lại giữa các tab bằng nút của trình duyệt */
}

/* Lịch sử trong app, suy ra từ chính các hash đã đi qua: hash mới trùng
   mục trước hay mục sau thì đó là nút quay lại/tới của trình duyệt, còn
   lại là một bước đi mới và phần "tới" cũ bị cắt bỏ, đúng như trình duyệt
   vẫn làm. Chỉ nút quay lại của phần học cần tới nó. */
function trackNav(hash) {
  if (navStack[navIndex] === hash) return;
  if (navStack[navIndex - 1] === hash) { navIndex--; return; }
  if (navStack[navIndex + 1] === hash) { navIndex++; return; }
  navStack = navStack.slice(0, navIndex + 1);
  navStack.push(hash);
  navIndex = navStack.length - 1;
}

function route() {
  const isFirst = !booted;
  booted = true;
  const hash = location.hash || '';
  trackNav(hash);
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const toLearn = parts[0] === 'learn' || parts[0] === 'chain';

  /* Đang tính dở mà bấm sang bài học thì số đã nhập phải còn nguyên khi
     quay lại bằng nút của trình duyệt, kể cả sau vài liên kết chéo. Chỗ
     cất tạm này sống đúng cho chuyến đi học đó và chỉ trong bộ nhớ: về
     trang chủ, mở gói tình huống hay mở một thang khác là nó bị bỏ, nên mở
     thang từ trang chủ vẫn trống như cũ. Đây không phải phiên bệnh nhân
     quay lại dưới tên khác — không số nào đi sang thang khác, không gì
     xuống localStorage. */
  if (toLearn && lastView === 'calc' && currentCalc && currentEntry) {
    calcStash = {
      id: currentCalc.id,
      bundleId: activeBundle ? activeBundle.id : null,
      entry: currentEntry,
      scrollY: window.scrollY,
      infoOpen: document.getElementById('calcInfoDetails').open
    };
  }
  const takeStash = (calc, bundle) => {
    const ok = calcStash && lastView === 'learn' && calcStash.id === calc.id &&
      calcStash.bundleId === (bundle ? bundle.id : null);
    const st = ok ? calcStash : null;
    calcStash = null;
    return st;
  };

  if (parts[0] === 'calc') {
    const c = CALCULATORS.find(x => x.id === parts[1]);
    if (c) {
      /* Mở thẳng bằng đường dẫn: quay lại sẽ về tab của chính thang đó.
         Đi từ trang chủ sang thì giữ nguyên tab người dùng đang chọn. */
      if (isFirst) activeFilter = c.spec;
      renderCalculator(c, null, takeStash(c, null));
      return;
    }
  } else if (parts[0] === 'bundle') {
    const b = BUNDLES.find(x => x.id === parts[1]);
    if (b) {
      const c = parts[2] && CALCULATORS.find(x => x.id === parts[2] && b.calcs.includes(x.id));
      if (c) { renderCalculator(c, b, takeStash(c, b)); return; }
      calcStash = null;
      renderBundleView(b);
      return;
    }
  } else if (toLearn) {
    if (!learnReady()) {
      renderLearnLoading();
      loadLearn()
        .then(() => { if (location.hash === hash) route(); })
        .catch(() => { if (location.hash === hash) renderLearnError(); });
      return;
    }
    if (parts[0] === 'chain') {
      const ch = CHAINS.find(x => x.id === parts[1]);
      if (ch) { renderChain(ch); return; }
    } else if (parts[1]) {
      const c = CALCULATORS.find(x => x.id === parts[1] && LEARN[x.id]);
      if (c) { if (isFirst) activeFilter = c.spec; renderLearnArticle(c); return; }
    } else { renderLibrary(); return; }
    /* Bài học hay chuỗi không có thật: thư viện là chỗ gần nhất có ích, và
       sửa luôn địa chỉ để nút quay lại không vòng về chỗ hỏng. */
    try { history.replaceState(null, '', '#/learn'); } catch (e) {}
    navStack[navIndex] = '#/learn';
    renderLibrary();
    return;
  } else if (parts[0] === 'tab' && isHomeView(parts[1])) {
    calcStash = null;
    if (activeFilter !== parts[1]) { activeFilter = parts[1]; hideSearch(); }
    rememberView(parts[1]);
    renderHome();
    return;
  }
  /* Địa chỉ trống, không nhận ra, hoặc #/tab/all của bản cũ mà ai đó đã
     lưu: rơi về chỗ dùng lần trước và sửa luôn địa chỉ trên thanh URL,
     để nút quay lại không đưa người dùng vòng lại chỗ hỏng. */
  calcStash = null;
  activeFilter = defaultView();
  hideSearch();
  try { history.replaceState(null, '', '#/tab/' + activeFilter); } catch (e) {}
  navStack[navIndex] = '#/tab/' + activeFilter;
  if (!pendingHomeScroll) pendingHomeScroll = 'top';
  renderHome();
}

function init() {
  LEGACY_KEYS.forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
  favs = loadJSON(FAVS_KEY, []);
  if (!Array.isArray(favs)) favs = [];
  favs = favs.filter(id => CALCULATORS.some(c => c.id === id));
  activeFilter = defaultView();
  pendingHomeScroll = 'top';

  const specs = Object.keys(SPEC_META).map(k => SPEC_META[k].label.toLowerCase()).join(', ');
  document.getElementById('brandSub').textContent = `${CALCULATORS.length} thang điểm • Anh – Việt`;
  document.getElementById('homeDisclaimer').innerHTML =
    `<strong>MedScore VN</strong> — ${CALCULATORS.length} thang điểm và chỉ số (${esc(specs)}), mỗi thang ghi rõ khi nào dùng, giới hạn, cách tính và nguồn gốc. ` +
    'App chạy offline, không điền số mặc định, không ngoại suy ngoài khoảng áp dụng, và không tự ra chỉ định điều trị. ' +
    'App không lưu dữ liệu người bệnh: mỗi thang mở ra là trống, chỉ danh sách yêu thích và tab dùng lần trước nằm trên máy này. ' +
    'Kết quả hỗ trợ quyết định lâm sàng; bác sĩ đối chiếu với bệnh cảnh cụ thể và quy trình của cơ sở.';
  document.title = `MedScore VN — ${CALCULATORS.length} thang điểm lâm sàng`;

  const searchInput = document.getElementById('searchInput');
  searchInput.placeholder = `Tìm trong cả ${CALCULATORS.length} thang: NIHSS, eGFR, khí máu...`;
  searchInput.addEventListener('input', e => {
    searchQuery = e.target.value;
    document.getElementById('clearSearchBtn').classList.toggle('hidden', !searchQuery);
    if (!searchQuery.trim()) { restorePreSearch(); return; }
    renderGrid();
    /* Đang cuộn sâu mà gõ tìm kiếm thì đưa kết quả lên trước mắt. Ô nhập
       nằm trong thanh dính nên nó đi theo, chữ đang tìm vẫn ở đó. */
    const hdr = document.querySelector('.home-header');
    if (hdr && window.scrollY > hdr.offsetHeight) scrollToListTop();
  });
  searchInput.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); closeSearch(); }
  });
  /* "/" mở tìm kiếm trên máy tính, nhưng chỉ ở trang chủ và chỉ khi người
     dùng không đang gõ vào đâu cả — trong màn hình tính phím này thuộc về
     ô nhập của thang điểm. */
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && searchOpen && lastView === 'home') { closeSearch(); return; }
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (lastView !== 'home' || !t || t.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return;
    e.preventDefault();
    openSearch();
  });
  window.addEventListener('hashchange', route);
  route();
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
