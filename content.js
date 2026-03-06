// TextGlow — Content Script v2.1
// Roda em TODOS os frames (main + iframes) via manifest all_frames: true

class TextGlowHighlighter {
  constructor() {
    this.highlights = {};
    this.settings   = { enabled: true, caseSensitive: false, wholeWordsOnly: false, animationEnabled: true };
    this.marked     = new Set();   // elementos span criados por nós
    this.observer   = null;
    this.styleEl    = null;
    this.debounce   = null;
    this.init();
  }

  async init() {
    try {
      const res = await chrome.runtime.sendMessage({ action: 'getAll' });
      if (res) {
        this.highlights = res.highlights || {};
        this.settings   = res.settings   || this.settings;
      }
    } catch (_) {}

    this.injectStyle();
    if (this.settings.enabled) this.applyAll();
    this.watchDOM();
    this.listenMessages();
  }

  // ── CSS ──────────────────────────────────────────────────────────────────
  injectStyle() {
    this.styleEl?.remove();
    const s = document.createElement('style');
    s.id = 'tg-style';
    s.textContent = `
      .tg {
        border-radius: 3px;
        padding: 1px 3px;
        margin: 0 1px;
        border: 1px solid;
        font-weight: 600;
        cursor: default;
        display: inline;
        transition: box-shadow .18s, transform .18s;
      }
      .tg:hover {
        transform: scale(1.04);
        box-shadow: 0 2px 10px rgba(0,0,0,.22);
        position: relative;
        z-index: 9999;
      }
      @keyframes tgPulse {
        0%,100%{opacity:1} 50%{opacity:.6}
      }
      .tg-anim { animation: tgPulse 2s ease-in-out; }
    `;
    (document.head || document.documentElement).appendChild(s);
    this.styleEl = s;
  }

  // ── Messages ─────────────────────────────────────────────────────────────
  listenMessages() {
    chrome.runtime.onMessage.addListener((msg) => {
      if (msg.action === 'highlightsUpdated') {
        this.highlights = msg.data || {};
        this.refresh();
      } else if (msg.action === 'settingsUpdated') {
        this.settings = msg.data || this.settings;
        this.settings.enabled ? this.refresh() : this.removeAll();
      }
    });
  }

  // ── DOM Observer ─────────────────────────────────────────────────────────
  watchDOM() {
    this.observer = new MutationObserver(muts => {
      if (!this.settings.enabled) return;
      const hasNew = muts.some(m =>
        m.type === 'childList' && [...m.addedNodes].some(n =>
          n.nodeType === 1 ? n.textContent?.trim() :
          n.nodeType === 3 ? n.textContent?.trim() : false
        )
      );
      if (hasNew) {
        clearTimeout(this.debounce);
        this.debounce = setTimeout(() => this.applyAll(), 500);
      }
    });
    const root = document.body || document.documentElement;
    this.observer.observe(root, { childList: true, subtree: true });
  }

  // ── Core: collect text nodes ──────────────────────────────────────────────
  textNodes(root = document.body || document.documentElement) {
    const nodes = [];
    const SKIP  = new Set(['script','style','noscript','textarea','input','select','code','pre']);
    const walk  = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const p = n.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        if (SKIP.has(p.tagName.toLowerCase())) return NodeFilter.FILTER_REJECT;
        if (p.classList.contains('tg')) return NodeFilter.FILTER_REJECT;
        if (!n.textContent.trim()) return NodeFilter.FILTER_REJECT;
        // skip editable
        if (p.isContentEditable) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let n;
    while ((n = walk.nextNode())) nodes.push(n);
    return nodes;
  }

  // ── Apply ─────────────────────────────────────────────────────────────────
  applyAll() {
    if (!this.settings.enabled) return;
    this.removeAll();

    const nodes = this.textNodes();
    const anim  = this.settings.animationEnabled;

    for (const [, items] of Object.entries(this.highlights)) {
      for (const hl of items) {
        const flags = this.settings.caseSensitive ? 'g' : 'gi';
        let rx;
        if (hl.isRegex) {
          try { rx = new RegExp(hl.text, flags); } catch (_) { continue; }
        } else {
          const escaped = hl.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          rx = this.settings.wholeWordsOnly
            ? new RegExp(`\\b${escaped}\\b`, flags)
            : new RegExp(escaped, flags);
        }

        for (const node of nodes) {
          if (!node.parentElement || node.parentElement.classList.contains('tg')) continue;
          rx.lastIndex = 0;
          if (!rx.test(node.textContent)) continue;
          rx.lastIndex = 0;
          this.wrapNode(node, rx, hl, anim);
        }
      }
    }
  }

  wrapNode(textNode, rx, hl, anim) {
    const parent = textNode.parentElement;
    if (!parent) return;

    // Build a fragment from regex matches
    const text    = textNode.textContent;
    const frag    = document.createDocumentFragment();
    let   lastIdx = 0;
    let   match;

    rx.lastIndex = 0;
    while ((match = rx.exec(text)) !== null) {
      // text before match
      if (match.index > lastIdx) {
        frag.appendChild(document.createTextNode(text.slice(lastIdx, match.index)));
      }
      // highlight span
      const span = document.createElement('span');
      span.className = anim ? 'tg tg-anim' : 'tg';
      span.style.cssText =
        `color:${hl.color};background-color:${hl.backgroundColor};border-color:${hl.borderColor}`;
      span.setAttribute('data-tg', hl.id);
      span.title = hl.text;
      span.textContent = match[0];
      frag.appendChild(span);
      this.marked.add(span);
      lastIdx = match.index + match[0].length;
    }

    if (lastIdx === 0) return; // no match (safety)

    // remaining text
    if (lastIdx < text.length) {
      frag.appendChild(document.createTextNode(text.slice(lastIdx)));
    }

    parent.replaceChild(frag, textNode);
  }

  // ── Remove ───────────────────────────────────────────────────────────────
  removeAll() {
    for (const el of this.marked) {
      if (!el.parentNode) continue;
      el.parentNode.replaceChild(document.createTextNode(el.textContent), el);
    }
    this.marked.clear();
    try { (document.body || document.documentElement).normalize(); } catch (_) {}
  }

  refresh() { this.applyAll(); }

  destroy() {
    this.observer?.disconnect();
    this.styleEl?.remove();
    this.removeAll();
    clearTimeout(this.debounce);
  }
}

// ── Boot ──────────────────────────────────────────────────────────────────────
function boot() {
  if (window.__tg) window.__tg.destroy();
  window.__tg = new TextGlowHighlighter();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}

window.addEventListener('beforeunload', () => window.__tg?.destroy());
