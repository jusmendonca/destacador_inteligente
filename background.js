// TextGlow — Background Service Worker v2.1

const DEFAULT_HIGHLIGHTS = {
  'importantes': [
    { id: 'h1', text: 'urgente',    color: '#dc2626', backgroundColor: '#fef2f2', borderColor: '#fca5a5' },
    { id: 'h2', text: 'importante', color: '#ea580c', backgroundColor: '#fff7ed', borderColor: '#fdba74' }
  ],
  'positivos': [
    { id: 'h3', text: 'aprovado', color: '#16a34a', backgroundColor: '#f0fdf4', borderColor: '#86efac' },
    { id: 'h4', text: 'sucesso',  color: '#0284c7', backgroundColor: '#f0f9ff', borderColor: '#7dd3fc' }
  ],
  'atenção': [
    { id: 'h5', text: 'atenção', color: '#d97706', backgroundColor: '#fffbeb', borderColor: '#fcd34d' },
    { id: 'h6', text: 'cuidado', color: '#dc2626', backgroundColor: '#fef2f2', borderColor: '#fca5a5' }
  ]
};

const DEFAULT_SETTINGS = {
  enabled: true,
  caseSensitive: false,
  wholeWordsOnly: false,
  animationEnabled: true,
  theme: 'dark'
};

chrome.runtime.onInstalled.addListener(async () => {
  try {
    const r = await chrome.storage.sync.get(['highlights', 'settings']);
    if (!r.highlights) await chrome.storage.sync.set({ highlights: DEFAULT_HIGHLIGHTS });
    if (!r.settings)   await chrome.storage.sync.set({ settings: DEFAULT_SETTINGS });
  } catch (e) { console.error('[TextGlow]', e); }
});

chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  handleMessage(req, sender, sendResponse);
  return true;
});

async function handleMessage(req, sender, sendResponse) {
  try {
    switch (req.action) {

      case 'getAll': {
        const d = await chrome.storage.sync.get(['highlights', 'settings']);
        sendResponse({ highlights: d.highlights || DEFAULT_HIGHLIGHTS, settings: d.settings || DEFAULT_SETTINGS });
        break;
      }
      case 'getAllHighlights': {
        const d = await chrome.storage.sync.get(['highlights']);
        sendResponse({ highlights: d.highlights || DEFAULT_HIGHLIGHTS });
        break;
      }
      case 'getSettings': {
        const d = await chrome.storage.sync.get(['settings']);
        sendResponse({ settings: d.settings || DEFAULT_SETTINGS });
        break;
      }

      case 'saveHighlights': {
        const highlights = sanitize(req.highlights);
        await chrome.storage.sync.set({ highlights });
        await broadcast('highlightsUpdated', highlights);
        sendResponse({ success: true, highlights });
        break;
      }

      case 'saveSettings': {
        const settings = { ...DEFAULT_SETTINGS, ...req.settings };
        await chrome.storage.sync.set({ settings });
        await broadcast('settingsUpdated', settings);
        sendResponse({ success: true, settings });
        break;
      }

      case 'addHighlight': {
        const d = await chrome.storage.sync.get(['highlights']);
        const hl = d.highlights || {};
        const { category, highlight } = req;
        if (!category || !highlight?.text) { sendResponse({ success: false, error: 'Dados inválidos' }); break; }
        const dup = Object.values(hl).flat().some(h =>
          h.text === highlight.text && !!h.isRegex === !!highlight.isRegex);
        if (dup) { sendResponse({ success: false, error: 'Texto já existe' }); break; }
        if (!hl[category]) hl[category] = [];
        highlight.id = uid();
        hl[category].push(highlight);
        await chrome.storage.sync.set({ highlights: hl });
        await broadcast('highlightsUpdated', hl);
        sendResponse({ success: true, highlights: hl });
        break;
      }

      case 'updateHighlight': {
        const d = await chrome.storage.sync.get(['highlights']);
        const hl = d.highlights || {};
        const { oldCategory, newCategory, highlight } = req;
        if (hl[oldCategory]) {
          hl[oldCategory] = hl[oldCategory].filter(h => h.id !== highlight.id);
          if (!hl[oldCategory].length) delete hl[oldCategory];
        }
        if (!hl[newCategory]) hl[newCategory] = [];
        hl[newCategory].push(highlight);
        await chrome.storage.sync.set({ highlights: hl });
        await broadcast('highlightsUpdated', hl);
        sendResponse({ success: true, highlights: hl });
        break;
      }

      case 'deleteHighlight': {
        const d = await chrome.storage.sync.get(['highlights']);
        const hl = d.highlights || {};
        if (hl[req.category]) {
          hl[req.category] = hl[req.category].filter(h => h.id !== req.id);
          if (!hl[req.category].length) delete hl[req.category];
        }
        await chrome.storage.sync.set({ highlights: hl });
        await broadcast('highlightsUpdated', hl);
        sendResponse({ success: true, highlights: hl });
        break;
      }

      case 'deleteCategory': {
        const d = await chrome.storage.sync.get(['highlights']);
        const hl = d.highlights || {};
        delete hl[req.category];
        await chrome.storage.sync.set({ highlights: hl });
        await broadcast('highlightsUpdated', hl);
        sendResponse({ success: true, highlights: hl });
        break;
      }

      case 'renameCategory': {
        const d = await chrome.storage.sync.get(['highlights']);
        const hl = d.highlights || {};
        const { oldName, newName } = req;
        if (!oldName || !newName || oldName === newName)    { sendResponse({ success: false, error: 'Nome inválido' }); break; }
        if (hl[newName] !== undefined)                      { sendResponse({ success: false, error: 'Nome já existe' }); break; }
        if (!hl[oldName])                                   { sendResponse({ success: false, error: 'Categoria não encontrada' }); break; }
        // Rebuild preserving insertion order
        const next = {};
        for (const [k, v] of Object.entries(hl)) next[k === oldName ? newName : k] = v;
        await chrome.storage.sync.set({ highlights: next });
        await broadcast('highlightsUpdated', next);
        sendResponse({ success: true, highlights: next });
        break;
      }

      case 'toggleHighlights': {
        const d = await chrome.storage.sync.get(['settings']);
        const s = { ...(d.settings || DEFAULT_SETTINGS), enabled: !(d.settings?.enabled ?? true) };
        await chrome.storage.sync.set({ settings: s });
        await broadcast('settingsUpdated', s);
        sendResponse({ success: true, enabled: s.enabled });
        break;
      }

      case 'resetToDefaults': {
        await chrome.storage.sync.set({ highlights: DEFAULT_HIGHLIGHTS, settings: DEFAULT_SETTINGS });
        await broadcast('highlightsUpdated', DEFAULT_HIGHLIGHTS);
        await broadcast('settingsUpdated', DEFAULT_SETTINGS);
        sendResponse({ success: true });
        break;
      }

      default:
        sendResponse({ success: false, error: 'Ação desconhecida: ' + req.action });
    }
  } catch (err) {
    console.error('[TextGlow]', err);
    sendResponse({ success: false, error: err.message });
  }
}

async function broadcast(action, data) {
  const tabs = await chrome.tabs.query({}).catch(() => []);
  for (const tab of tabs) {
    try {
      const frames = await chrome.webNavigation.getAllFrames({ tabId: tab.id }).catch(() => null);
      if (frames && frames.length) {
        for (const frame of frames) {
          try { await chrome.tabs.sendMessage(tab.id, { action, data }, { frameId: frame.frameId }); } catch (_) {}
        }
      } else {
        try { await chrome.tabs.sendMessage(tab.id, { action, data }); } catch (_) {}
      }
    } catch (_) {}
  }
}

function uid() { return 'h_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7); }

function sanitize(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const out = {};
  for (const [cat, items] of Object.entries(raw)) {
    if (!Array.isArray(items)) continue;
    const clean = items.filter(h => h?.id && h?.text).map(h => ({
      id: h.id, text: String(h.text),
      color: h.color || '#333',
      backgroundColor: h.backgroundColor || '#fffbf0',
      borderColor: h.borderColor || '#ccc',
      isRegex: !!h.isRegex
    }));
    if (clean.length) out[String(cat)] = clean;
  }
  return out;
}
