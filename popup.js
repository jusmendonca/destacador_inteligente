'use strict';
const CAT_COLORS = {
  importantes:'#ef4444', positivos:'#22c55e', atenção:'#f59e0b',
  negativos:'#f43f5e', trabalho:'#6366f1', estudo:'#a855f7'
};
const open = new Set();

document.addEventListener('DOMContentLoaded', async () => {
  const tog    = document.getElementById('tog');
  const dot    = document.getElementById('dot');
  const stTxt  = document.getElementById('stTxt');
  const listEl = document.getElementById('list');
  const cfgBtn = document.getElementById('cfgBtn');

  // Restore open categories
  try {
    const r = await chrome.storage.local.get(['pu_open']);
    (r.pu_open || []).forEach(c => open.add(c));
  } catch(_){}

  // Load data
  let hl = {}, enabled = true, theme = 'dark';
  try {
    const r = await chrome.runtime.sendMessage({ action: 'getAll' });
    hl      = r.highlights || {};
    enabled = r.settings?.enabled ?? true;
    theme   = r.settings?.theme || 'dark';
  } catch(_) {
    listEl.innerHTML = '<div class="empty">Erro ao carregar.<br>Reabra o popup.</div>';
    return;
  }

  document.documentElement.setAttribute('data-theme', theme);

  function setEnabled(v) {
    enabled = v;
    tog.checked    = v;
    dot.className  = 'dot' + (v ? '' : ' off');
    stTxt.textContent = v ? 'Destaques ativos' : 'Destaques desativados';
  }
  setEnabled(enabled);

  tog.addEventListener('change', async () => {
    try {
      const r = await chrome.runtime.sendMessage({ action: 'toggleHighlights' });
      if (r.success) setEnabled(r.enabled); else tog.checked = enabled;
    } catch(_) { tog.checked = enabled; }
  });

  function render() {
    const cats  = Object.keys(hl);
    const total = cats.reduce((a, c) => a + hl[c].length, 0);
    if (!total) { listEl.innerHTML = '<div class="empty">Nenhum destaque.<br>Configure na página de opções.</div>'; return; }

    listEl.innerHTML = cats.map(cat => {
      const items = hl[cat];
      const color = CAT_COLORS[cat] || '#c8ff00';
      const isOpen = open.has(cat);
      return `
        <div class="cb">
          <div class="ch" data-cat="${esc(cat)}">
            <div class="cdot" style="background:${color}"></div>
            <span class="cname">${esc(cat)}</span>
            <span class="cbadge">${items.length}</span>
            <span class="carr ${isOpen?'open':''}">▶</span>
          </div>
          <div class="ci ${isOpen?'open':''}">
            ${items.map(h=>`
              <div class="hr">
                <span class="chip" style="color:${h.color};background:${h.backgroundColor};border-color:${h.borderColor}">${esc(h.text)}</span>
                ${h.isRegex ? '<span style="font-size:9px;background:var(--border);color:var(--muted);padding:1px 5px;border-radius:4px;letter-spacing:.5px;font-weight:600;flex-shrink:0">rx</span>' : ''}
                <span class="hlb">${esc(h.text)}</span>
              </div>`).join('')}
          </div>
        </div>`;
    }).join('');

    listEl.querySelectorAll('.ch').forEach(h => {
      h.addEventListener('click', () => {
        const c = h.dataset.cat;
        open.has(c) ? open.delete(c) : open.add(c);
        chrome.storage.local.set({ pu_open: [...open] }).catch(()=>{});
        render();
      });
    });
  }
  render();

  cfgBtn.addEventListener('click', () => chrome.runtime.openOptionsPage());
});

function esc(s) {
  const d = document.createElement('div');
  d.textContent = String(s);
  return d.innerHTML;
}
