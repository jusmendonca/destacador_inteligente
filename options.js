'use strict';
/**
 * TextGlow Options v2.1
 * - Paleta de cores curada (sem múltiplos hex inputs)
 * - Edição de nomes de categoria inline
 * - Modo claro / escuro
 * - Config de settings limpa e clara
 */

// ─── Paleta de estilos pré-definidos ─────────────────────────────────────────
// Cada estilo = { id, label, color, backgroundColor, borderColor }
const PALETTE = [
  { id:'red',    label:'V', color:'#dc2626', backgroundColor:'#fef2f2', borderColor:'#fca5a5' },
  { id:'orange', label:'V', color:'#ea580c', backgroundColor:'#fff7ed', borderColor:'#fdba74' },
  { id:'yellow', label:'V', color:'#ca8a04', backgroundColor:'#fefce8', borderColor:'#fde047' },
  { id:'green',  label:'V', color:'#16a34a', backgroundColor:'#f0fdf4', borderColor:'#86efac' },
  { id:'teal',   label:'V', color:'#0d9488', backgroundColor:'#f0fdfa', borderColor:'#5eead4' },
  { id:'blue',   label:'V', color:'#2563eb', backgroundColor:'#eff6ff', borderColor:'#93c5fd' },
  { id:'indigo', label:'V', color:'#4f46e5', backgroundColor:'#eef2ff', borderColor:'#a5b4fc' },
  { id:'purple', label:'V', color:'#9333ea', backgroundColor:'#faf5ff', borderColor:'#d8b4fe' },
  { id:'pink',   label:'V', color:'#db2777', backgroundColor:'#fdf2f8', borderColor:'#f9a8d4' },
  { id:'gray',   label:'V', color:'#475569', backgroundColor:'#f8fafc', borderColor:'#cbd5e1' },
];

// Cor "custom" escolhida pelo usuário via color picker
let customColor = null; // { color, backgroundColor, borderColor }

// ─── Estado ───────────────────────────────────────────────────────────────────
let ST = {
  highlights: {},
  settings: { enabled:true, caseSensitive:false, wholeWordsOnly:false, animationEnabled:true, theme:'dark' },
  openCats: new Set(),
};

// ─── Boot ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  await loadAll();
  applyTheme(ST.settings.theme);
  setupNav();
  setupAddForm();
  setupEditModal();
  setupSettings();
  setupImportExport();
  document.getElementById('expandAllBtn').addEventListener('click', toggleExpandAll);
  document.getElementById('resetBtn').addEventListener('click', handleReset);
  renderList();
  updateCatDatalist();
});

// ─── Data ─────────────────────────────────────────────────────────────────────
async function send(action, payload = {}) {
  const res = await chrome.runtime.sendMessage({ action, ...payload });
  if (!res) throw new Error('Sem resposta do background');
  return res;
}

async function loadAll() {
  try {
    const r = await send('getAll');
    ST.highlights = r.highlights || {};
    ST.settings   = r.settings   || ST.settings;
    // restore open cats
    const loc = await chrome.storage.local.get(['opt_open']);
    (loc.opt_open || []).forEach(c => ST.openCats.add(c));
  } catch(e) { console.error('[TG options]', e); }
}

// ─── NAV / TABS ───────────────────────────────────────────────────────────────
const PAGE_TITLES = { highlights:'Destaques', settings:'Configurações', importexport:'Importar / Exportar' };

function setupNav() {
  document.querySelectorAll('.nav-item[data-tab]').forEach(item => {
    item.addEventListener('click', () => {
      document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      item.classList.add('active');
      document.getElementById('tab-' + item.dataset.tab).classList.add('active');
      document.getElementById('pgTitle').textContent = PAGE_TITLES[item.dataset.tab] || '';
    });
  });
}

// ─── PALETTE BUILDER ──────────────────────────────────────────────────────────
function buildPalette(containerId, previewId, selectedId, onSelect) {
  const wrap = document.getElementById(containerId);
  wrap.innerHTML = '';

  PALETTE.forEach(p => {
    const label = document.createElement('label');
    label.className = 'pal-opt' + (selectedId === p.id ? ' selected' : '');
    label.title = p.id;
    label.style.cssText = `background:${p.backgroundColor};color:${p.color};border-color:${p.borderColor}`;
    label.innerHTML = `<input type="radio" name="${containerId}" value="${p.id}">A`;
    label.addEventListener('click', () => {
      wrap.querySelectorAll('.pal-opt,.pal-custom').forEach(el => el.classList.remove('selected'));
      label.classList.add('selected');
      customColor = null;
      onSelect(p);
      updateChip(previewId, document.getElementById(previewId.replace('Preview','Text') === previewId ? 'nText' : 'eText')?.value || 'texto exemplo', p);
    });
    wrap.appendChild(label);
  });

  // Custom swatch
  const cust = document.createElement('div');
  cust.className = 'pal-custom' + (selectedId === 'custom' ? ' selected' : '');
  cust.title = 'Cor personalizada';
  cust.innerHTML = `<span>+</span><input type="color" value="#6366f1">`;
  const picker = cust.querySelector('input[type=color]');
  picker.addEventListener('input', () => {
    const hex = picker.value;
    const bg  = hexToBg(hex);
    const bd  = hexToBorder(hex);
    customColor = { color: hex, backgroundColor: bg, borderColor: bd };
    wrap.querySelectorAll('.pal-opt,.pal-custom').forEach(el => el.classList.remove('selected'));
    cust.classList.add('selected');
    cust.style.background = bg;
    onSelect(customColor);
    const txtId = containerId === 'nPalette' ? 'nText' : 'eText';
    updateChip(previewId, document.getElementById(txtId)?.value || 'texto exemplo', customColor);
  });
  wrap.appendChild(cust);
}

// derive a soft background from a hex color
function hexToBg(hex) {
  const [r,g,b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},0.10)`;
}
function hexToBorder(hex) {
  const [r,g,b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},0.45)`;
}
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n>>16)&255,(n>>8)&255,n&255];
}

function updateChip(previewId, text, style) {
  const el = document.getElementById(previewId);
  if (!el) return;
  el.textContent = text || 'texto exemplo';
  el.style.color           = style.color;
  el.style.backgroundColor = style.backgroundColor;
  el.style.borderColor     = style.borderColor;
}

function getSelectedStyle(containerId) {
  if (customColor) return customColor;
  const selected = document.querySelector(`#${containerId} .pal-opt.selected`);
  if (!selected) return PALETTE[0];
  const id = selected.title;
  return PALETTE.find(p => p.id === id) || PALETTE[0];
}

function styleFromHighlight(hl) {
  // Try to match to a palette entry
  const match = PALETTE.find(p =>
    p.color.toLowerCase() === hl.color?.toLowerCase() &&
    p.backgroundColor.toLowerCase() === hl.backgroundColor?.toLowerCase()
  );
  return match ? match.id : 'custom';
}

// ─── ADD FORM ─────────────────────────────────────────────────────────────────
let nStyle = PALETTE[0];

function setupAddForm() {
  buildPalette('nPalette', 'nPreview', 'red', s => { nStyle = s; });

  document.getElementById('nText').addEventListener('input', e => {
    updateChip('nPreview', e.target.value, nStyle);
  });

  document.getElementById('nRegex').addEventListener('change', e => {
    document.getElementById('nRegexHint').classList.toggle('show', e.target.checked);
    document.getElementById('nText').placeholder = e.target.checked
      ? 'ex: \\d{3}-\\d{4} ou erro|falha'
      : 'ex: urgente';
  });

  document.getElementById('addBtn').addEventListener('click', handleAdd);
  document.getElementById('clearBtn').addEventListener('click', resetAddForm);
}

async function handleAdd() {
  const cat     = document.getElementById('nCat').value.trim().toLowerCase();
  const text    = document.getElementById('nText').value.trim();
  const isRegex = document.getElementById('nRegex').checked;
  if (!cat || !text) { toast('Preencha categoria e texto.', 'error'); return; }
  if (isRegex) { try { new RegExp(text); } catch(_) { toast('Expressão regular inválida.', 'error'); return; } }

  const btn = document.getElementById('addBtn');
  btn.disabled = true;
  try {
    const res = await send('addHighlight', { category: cat, highlight: { text, isRegex, ...nStyle } });
    if (!res.success) { toast(res.error || 'Erro ao adicionar.', 'error'); return; }
    ST.highlights = res.highlights;
    renderList();
    updateCatDatalist();
    resetAddForm();
    toast('Destaque adicionado!');
  } catch { toast('Erro de comunicação.', 'error'); }
  finally { btn.disabled = false; }
}

function resetAddForm() {
  document.getElementById('nCat').value   = '';
  document.getElementById('nText').value  = '';
  document.getElementById('nText').placeholder = 'ex: urgente';
  document.getElementById('nRegex').checked    = false;
  document.getElementById('nRegexHint').classList.remove('show');
  nStyle = PALETTE[0];
  buildPalette('nPalette', 'nPreview', 'red', s => { nStyle = s; });
  updateChip('nPreview', 'texto exemplo', PALETTE[0]);
}

// ─── EDIT MODAL ───────────────────────────────────────────────────────────────
let eStyle = PALETTE[0];

function setupEditModal() {
  document.getElementById('cancelEditBtn').addEventListener('click', closeEditModal);
  document.getElementById('saveEditBtn').addEventListener('click', handleSaveEdit);
  document.getElementById('editModal').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeEditModal();
  });
  document.getElementById('eText').addEventListener('input', e => {
    updateChip('ePreview', e.target.value, eStyle);
  });
  document.getElementById('eRegex').addEventListener('change', e => {
    document.getElementById('eText').placeholder = e.target.checked
      ? 'ex: \\d{3}-\\d{4} ou erro|falha'
      : 'ex: urgente';
  });
}

function openEditModal(cat, hl) {
  document.getElementById('eId').value      = hl.id;
  document.getElementById('eOldCat').value  = cat;
  document.getElementById('eCat').value     = cat;
  document.getElementById('eText').value    = hl.text;
  document.getElementById('eRegex').checked = !!hl.isRegex;
  document.getElementById('eText').placeholder = hl.isRegex
    ? 'ex: \\d{3}-\\d{4} ou erro|falha'
    : 'ex: urgente';

  const styleId = styleFromHighlight(hl);
  eStyle = styleId === 'custom'
    ? { color: hl.color, backgroundColor: hl.backgroundColor, borderColor: hl.borderColor }
    : (PALETTE.find(p => p.id === styleId) || PALETTE[0]);

  if (styleId === 'custom') customColor = eStyle; else customColor = null;

  buildPalette('ePalette', 'ePreview', styleId, s => { eStyle = s; });
  updateChip('ePreview', hl.text, eStyle);

  document.getElementById('editModal').classList.add('open');
}

function closeEditModal() {
  document.getElementById('editModal').classList.remove('open');
  customColor = null;
}

async function handleSaveEdit() {
  const id      = document.getElementById('eId').value;
  const oldCat  = document.getElementById('eOldCat').value;
  const newCat  = document.getElementById('eCat').value.trim().toLowerCase();
  const text    = document.getElementById('eText').value.trim();
  const isRegex = document.getElementById('eRegex').checked;
  if (!newCat || !text) { toast('Preencha categoria e texto.', 'error'); return; }
  if (isRegex) { try { new RegExp(text); } catch(_) { toast('Expressão regular inválida.', 'error'); return; } }

  const btn = document.getElementById('saveEditBtn');
  btn.disabled = true;
  try {
    const res = await send('updateHighlight', {
      oldCategory: oldCat, newCategory: newCat,
      highlight: { id, text, isRegex, ...getSelectedStyle('ePalette') }
    });
    if (!res.success) { toast(res.error || 'Erro ao salvar.', 'error'); return; }
    ST.highlights = res.highlights;
    renderList();
    updateCatDatalist();
    closeEditModal();
    toast('Destaque atualizado!');
  } catch { toast('Erro de comunicação.', 'error'); }
  finally { btn.disabled = false; }
}

// ─── DELETE ───────────────────────────────────────────────────────────────────
async function deleteHighlight(cat, id) {
  if (!confirm('Excluir este destaque?')) return;
  try {
    const r = await send('deleteHighlight', { category: cat, id });
    if (!r.success) { toast('Erro ao excluir.', 'error'); return; }
    ST.highlights = r.highlights;
    renderList();
    updateCatDatalist();
    toast('Destaque excluído.');
  } catch { toast('Erro de comunicação.', 'error'); }
}

async function deleteCategory(cat) {
  if (!confirm(`Excluir categoria "${cat}" e seus ${ST.highlights[cat]?.length||0} destaques?`)) return;
  try {
    const r = await send('deleteCategory', { category: cat });
    if (!r.success) { toast('Erro ao excluir.', 'error'); return; }
    ST.highlights = r.highlights;
    ST.openCats.delete(cat);
    renderList();
    updateCatDatalist();
    toast(`Categoria "${cat}" excluída.`);
  } catch { toast('Erro de comunicação.', 'error'); }
}

// ─── RENAME CATEGORY ──────────────────────────────────────────────────────────
function startRename(cat, nameEl, renameBtn) {
  renameBtn.style.display = 'none';
  const inp = document.createElement('input');
  inp.className = 'cat-rename-input';
  inp.value = cat;
  inp.maxLength = 40;
  nameEl.replaceWith(inp);
  inp.focus();
  inp.select();

  const commit = async () => {
    const newName = inp.value.trim().toLowerCase();
    if (!newName || newName === cat) { inp.replaceWith(nameEl); renameBtn.style.display=''; return; }
    try {
      const r = await send('renameCategory', { oldName: cat, newName });
      if (!r.success) { toast(r.error || 'Erro ao renomear.', 'error'); inp.replaceWith(nameEl); renameBtn.style.display=''; return; }
      ST.highlights = r.highlights;
      if (ST.openCats.has(cat)) { ST.openCats.delete(cat); ST.openCats.add(newName); }
      renderList();
      updateCatDatalist();
      toast(`Categoria renomeada para "${newName}".`);
    } catch { toast('Erro de comunicação.', 'error'); inp.replaceWith(nameEl); renameBtn.style.display=''; }
  };

  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter')  commit();
    if (e.key === 'Escape') { inp.replaceWith(nameEl); renameBtn.style.display=''; }
  });
  inp.addEventListener('blur', commit);
}

// ─── RENDER LIST ──────────────────────────────────────────────────────────────
const CAT_COLORS = {
  importantes:'#ef4444', positivos:'#22c55e', atenção:'#f59e0b',
  negativos:'#f43f5e', trabalho:'#818cf8', estudo:'#a78bfa'
};

function renderList() {
  const container = document.getElementById('hlList');
  const cats  = Object.keys(ST.highlights);
  const total = cats.reduce((a,c) => a + ST.highlights[c].length, 0);
  document.getElementById('hlCount').textContent = total
    ? `${total} destaque${total!==1?'s':''}` : '';

  if (!cats.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">✦</div>
        <h3>Nenhum destaque</h3>
        <p>Use o formulário acima para criar seu primeiro destaque.</p>
      </div>`;
    return;
  }

  container.innerHTML = '';

  cats.forEach(cat => {
    const items  = ST.highlights[cat];
    const color  = CAT_COLORS[cat] || '#94a3b8';
    const isOpen = ST.openCats.has(cat);

    const block = document.createElement('div');
    block.className = 'cat-block';

    // ── header ───────────────────────────────────────────────────────────────
    const hd = document.createElement('div');
    hd.className = 'cat-hd';
    hd.innerHTML = `
      <div class="cat-dot" style="background:${color}"></div>
      <div class="cat-name-wrap">
        <span class="cat-name-text">${esc(cat)}</span>
        <button class="cat-rename-btn btn btn-sm" title="Renomear categoria">✎ renomear</button>
      </div>
      <span class="cat-badge">${items.length}</span>
      <button class="cat-del-btn btn btn-danger btn-sm">excluir</button>
      <span class="cat-arrow ${isOpen?'open':''}">▶</span>
    `;

    // rename
    const nameText  = hd.querySelector('.cat-name-text');
    const renameBtn = hd.querySelector('.cat-rename-btn');
    renameBtn.addEventListener('click', e => {
      e.stopPropagation();
      startRename(cat, nameText, renameBtn);
    });

    // delete category
    hd.querySelector('.cat-del-btn').addEventListener('click', e => {
      e.stopPropagation();
      deleteCategory(cat);
    });

    // toggle open
    hd.addEventListener('click', e => {
      if (e.target.closest('button') || e.target.tagName === 'INPUT') return;
      ST.openCats.has(cat) ? ST.openCats.delete(cat) : ST.openCats.add(cat);
      chrome.storage.local.set({ opt_open: [...ST.openCats] }).catch(()=>{});
      renderList();
    });

    // ── items ─────────────────────────────────────────────────────────────────
    const itemsWrap = document.createElement('div');
    itemsWrap.className = 'cat-items' + (isOpen ? ' open' : '');

    items.forEach(hl => {
      const row = document.createElement('div');
      row.className = 'hl-row';
      row.innerHTML = `
        <span class="hl-chip" style="color:${hl.color};background:${hl.backgroundColor};border-color:${hl.borderColor}">${esc(hl.text)}</span>
        ${hl.isRegex ? '<span class="hl-badge-rx">rx</span>' : ''}
        <span class="hl-text">${esc(hl.text)}</span>
        <div class="hl-actions">
          <button class="btn btn-icon btn-sm" title="Editar">✎</button>
          <button class="btn btn-icon btn-sm btn-danger" title="Excluir">✕</button>
        </div>`;

      row.querySelector('[title=Editar]').addEventListener('click', () => openEditModal(cat, hl));
      row.querySelector('[title=Excluir]').addEventListener('click', () => deleteHighlight(cat, hl.id));
      itemsWrap.appendChild(row);
    });

    block.appendChild(hd);
    block.appendChild(itemsWrap);
    container.appendChild(block);
  });
}

function toggleExpandAll() {
  const cats = Object.keys(ST.highlights);
  const allOpen = cats.every(c => ST.openCats.has(c));
  if (allOpen) ST.openCats.clear(); else cats.forEach(c => ST.openCats.add(c));
  renderList();
}

function updateCatDatalist() {
  const dl = document.getElementById('catList');
  if (!dl) return;
  dl.innerHTML = Object.keys(ST.highlights).map(c => `<option value="${esc(c)}">`).join('');
}

// ─── SETTINGS ─────────────────────────────────────────────────────────────────
function setupSettings() {
  // Theme buttons
  document.querySelectorAll('.th-opt').forEach(btn => {
    btn.addEventListener('click', async () => {
      const t = btn.dataset.th;
      document.querySelectorAll('.th-opt').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      applyTheme(t);
      ST.settings.theme = t;
      await saveSettings();
    });
  });

  // Toggles
  ['sAnim','sEnabled','sCase','sWhole'].forEach(id => {
    document.getElementById(id).addEventListener('change', saveSettings);
  });

  // Apply current
  applySettingsUI();
}

function applySettingsUI() {
  document.getElementById('sEnabled').checked = !!ST.settings.enabled;
  document.getElementById('sAnim').checked    = !!ST.settings.animationEnabled;
  document.getElementById('sCase').checked    = !!ST.settings.caseSensitive;
  document.getElementById('sWhole').checked   = !!ST.settings.wholeWordsOnly;

  document.querySelectorAll('.th-opt').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.th === (ST.settings.theme || 'dark'));
  });
}

async function saveSettings() {
  ST.settings = {
    ...ST.settings,
    enabled:          document.getElementById('sEnabled').checked,
    animationEnabled: document.getElementById('sAnim').checked,
    caseSensitive:    document.getElementById('sCase').checked,
    wholeWordsOnly:   document.getElementById('sWhole').checked,
  };
  try {
    const r = await send('saveSettings', { settings: ST.settings });
    if (r.success) toast('Configurações salvas.');
    else toast('Erro ao salvar.', 'error');
  } catch { toast('Erro de comunicação.', 'error'); }
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme || 'dark');
}

async function handleReset() {
  if (!confirm('Restaurar TUDO para o padrão de fábrica? Esta ação é irreversível.')) return;
  try {
    await send('resetToDefaults');
    await loadAll();
    applyTheme(ST.settings.theme);
    applySettingsUI();
    renderList();
    updateCatDatalist();
    toast('Padrões restaurados.');
  } catch { toast('Erro ao restaurar.', 'error'); }
}

// ─── IMPORT / EXPORT ──────────────────────────────────────────────────────────
function setupImportExport() {
  document.getElementById('expCsvBtn').addEventListener('click',  exportCsv);
  document.getElementById('expJsonBtn').addEventListener('click', exportJson);
  document.getElementById('impCsvBtn').addEventListener('click',  () => document.getElementById('csvFile').click());
  document.getElementById('impJsonBtn').addEventListener('click', () => document.getElementById('jsonFile').click());
  document.getElementById('csvFile').addEventListener('change', importCsv);
  document.getElementById('jsonFile').addEventListener('change', importJson);
}

function exportCsv() {
  const rows = ['categoria,texto,cor_texto,cor_fundo,cor_borda'];
  for (const [cat, items] of Object.entries(ST.highlights))
    items.forEach(h => rows.push([cat,h.text,h.color,h.backgroundColor,h.borderColor].map(csvQ).join(',')));
  if (rows.length === 1) { toast('Nenhum destaque para exportar.', 'error'); return; }
  dl(rows.join('\n'), `textglow_${ds()}.csv`, 'text/csv;charset=utf-8;');
  toast('CSV exportado!');
}

function exportJson() {
  dl(JSON.stringify({ highlights: ST.highlights, settings: ST.settings, at: new Date().toISOString() }, null, 2),
    `textglow_backup_${ds()}.json`, 'application/json');
  toast('JSON exportado!');
}

async function importCsv(e) {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const text = await f.text();
    const rows = parseCsv(text);
    if (!rows.length) { toast('Nenhum destaque válido no CSV.', 'error'); return; }
    const newHl = JSON.parse(JSON.stringify(ST.highlights));
    let added = 0, skipped = 0;
    for (const row of rows) {
      const dup = Object.values(newHl).flat().some(h => h.text.toLowerCase() === row.text.toLowerCase());
      if (dup) { skipped++; continue; }
      if (!newHl[row.category]) newHl[row.category] = [];
      newHl[row.category].push({ id: uid(), text: row.text, color: row.color, backgroundColor: row.backgroundColor, borderColor: row.borderColor });
      added++;
    }
    const r = await send('saveHighlights', { highlights: newHl });
    if (!r.success) { toast('Erro ao salvar importação.', 'error'); return; }
    ST.highlights = r.highlights;
    renderList(); updateCatDatalist();
    toast(`${added} adicionados, ${skipped} ignorados.`);
  } catch(err) { console.error(err); toast('Erro ao processar CSV.', 'error'); }
}

async function importJson(e) {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    const replace = confirm('Substituir dados atuais? "Cancelar" para mesclar.');
    let newHl = replace ? {} : JSON.parse(JSON.stringify(ST.highlights));
    let added = 0;
    for (const [cat, items] of Object.entries(data.highlights || {})) {
      if (!Array.isArray(items)) continue;
      if (!newHl[cat]) newHl[cat] = [];
      for (const h of items) {
        if (!h?.text) continue;
        const dup = Object.values(newHl).flat().some(x => x.text.toLowerCase() === h.text.toLowerCase());
        if (dup && !replace) continue;
        newHl[cat].push({ ...h, id: uid() });
        added++;
      }
    }
    const r = await send('saveHighlights', { highlights: newHl });
    if (!r.success) { toast('Erro ao salvar.', 'error'); return; }
    ST.highlights = r.highlights;
    renderList(); updateCatDatalist();
    toast(`${added} destaques importados.`);
  } catch(err) { console.error(err); toast('JSON inválido.', 'error'); }
}

// ─── TOAST ────────────────────────────────────────────────────────────────────
let _tt = null;
function toast(msg, type = 'success') {
  const el = document.getElementById('toast');
  document.getElementById('toastIcon').textContent = type === 'success' ? '✓' : '⚠';
  document.getElementById('toastMsg').textContent  = msg;
  el.className = 'show ' + type;
  clearTimeout(_tt);
  _tt = setTimeout(() => { el.className = ''; }, 3200);
}

// ─── UTILS ────────────────────────────────────────────────────────────────────
function esc(s) { const d = document.createElement('div'); d.textContent = String(s); return d.innerHTML; }
function uid() { return 'h_' + Date.now() + '_' + Math.random().toString(36).slice(2,7); }
function ds()  { return new Date().toISOString().split('T')[0]; }
function dl(content, name, mime) {
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(new Blob([content], { type: mime })), download: name
  });
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
}
function csvQ(s) {
  s = String(s ?? '');
  return (s.includes(',') || s.includes('"') || s.includes('\n'))
    ? '"' + s.replace(/"/g,'""') + '"' : s;
}
function parseCsv(text) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const hasHeader = lines[0].toLowerCase().includes('categoria') || lines[0].toLowerCase().includes('texto');
  const result = [];
  for (let i = hasHeader ? 1 : 0; i < lines.length; i++) {
    const cols = csvLine(lines[i]);
    if (cols.length < 2) continue;
    result.push({
      category:        (cols[0] || 'geral').trim().toLowerCase(),
      text:            (cols[1] || '').trim(),
      color:           /^#[0-9a-f]{3,6}$/i.test(cols[2]) ? cols[2].trim() : '#333',
      backgroundColor: /^#[0-9a-f]{3,6}$/i.test(cols[3]) ? cols[3].trim() : '#fffbf0',
      borderColor:     /^#[0-9a-f]{3,6}$/i.test(cols[4]) ? cols[4].trim() : '#ccc',
    });
  }
  return result.filter(r => r.text);
}
function csvLine(line) {
  const r = []; let cur = '', inQ = false;
  for (const ch of line) {
    if (ch === '"') inQ = !inQ;
    else if (ch === ',' && !inQ) { r.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  r.push(cur.trim());
  return r.map(c => c.replace(/^"|"$/g,'').trim());
}
