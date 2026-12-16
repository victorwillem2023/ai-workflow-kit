// Self-contained Shadow DOM overlay widget for the live UI loop (served at /__kit/overlay.js).
// Zero external dependencies; completely isolated from the host app's styles.
// Exports overlayScript() returning browser JS text.

const OVERLAY_CSS = `
:host { all: initial; font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif; font-size: 13px; color: #e8ecf1; }
* { box-sizing: border-box; }
.pill {
  position: fixed; right: 16px; bottom: 16px; z-index: 2147483646;
  display: inline-flex; align-items: center; gap: 8px;
  padding: 8px 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.16);
  background: rgba(18, 22, 29, 0.92); color: #f1f5f9; cursor: pointer;
  box-shadow: 0 8px 24px rgba(0,0,0,0.35); backdrop-filter: blur(8px);
  font-weight: 600; font-size: 12px; letter-spacing: 0.01em;
}
.pill:hover { background: rgba(28, 34, 44, 0.96); }
.dot { width: 8px; height: 8px; border-radius: 50%; background: #22c55e; flex: 0 0 auto; }
.dot.off { background: #ef4444; }
.dot.work { background: #f59e0b; }
.badge { background: #3b82f6; color: #fff; border-radius: 999px; padding: 1px 7px; font-size: 11px; }
.panel {
  position: fixed; right: 16px; bottom: 60px; z-index: 2147483646;
  width: 360px; max-width: calc(100vw - 32px); max-height: min(76vh, 640px);
  display: none; flex-direction: column;
  background: rgba(16, 20, 27, 0.96); color: #e8ecf1;
  border: 1px solid rgba(255,255,255,0.14); border-radius: 12px;
  box-shadow: 0 16px 40px rgba(0,0,0,0.48); backdrop-filter: blur(12px); overflow: hidden;
}
.panel.open { display: flex; }
.hdr { display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; border-bottom: 1px solid rgba(255,255,255,0.09); }
.title { font-weight: 700; font-size: 13px; display: flex; align-items: center; gap: 7px; }
.branch { font-size: 11px; color: #94a3b8; font-weight: 500; }
.hdr-acts { display: flex; gap: 6px; }
button {
  font: inherit; color: inherit; background: rgba(255,255,255,0.08);
  border: 1px solid rgba(255,255,255,0.12); border-radius: 6px;
  padding: 5px 9px; cursor: pointer; font-size: 12px;
}
button:hover:not(:disabled) { background: rgba(255,255,255,0.15); }
button:disabled { opacity: 0.45; cursor: not-allowed; }
button.primary { background: #2563eb; border-color: #3b82f6; color: #fff; font-weight: 600; }
button.primary:hover:not(:disabled) { background: #1d4ed8; }
button.active { background: #d97706; border-color: #f59e0b; color: #fff; }
button.danger { background: rgba(239,68,68,0.18); border-color: rgba(239,68,68,0.4); color: #fca5a5; }
.warn { background: rgba(245,158,11,0.16); color: #fde68a; padding: 7px 12px; font-size: 11px; border-bottom: 1px solid rgba(245,158,11,0.28); }
.body { padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; }
.chip {
  display: flex; align-items: center; justify-content: space-between; gap: 6px;
  background: rgba(59,130,246,0.16); border: 1px solid rgba(59,130,246,0.35);
  border-radius: 6px; padding: 5px 8px; font-size: 11px; color: #bfdbfe;
}
.chip code { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
textarea {
  width: 100%; min-height: 68px; max-height: 150px; resize: vertical;
  background: rgba(255,255,255,0.06); color: #f8fafc;
  border: 1px solid rgba(255,255,255,0.14); border-radius: 8px;
  padding: 8px 9px; font: inherit; line-height: 1.4;
}
textarea:focus { outline: none; border-color: #60a5fa; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.hint { font-size: 11px; color: #94a3b8; }
.err { font-size: 11px; color: #fca5a5; }
.queue { flex: 1 1 auto; overflow-y: auto; border-top: 1px solid rgba(255,255,255,0.09); padding: 8px 12px 12px; display: flex; flex-direction: column; gap: 7px; }
.empty { color: #64748b; font-size: 12px; text-align: center; padding: 14px 4px; }
.item { background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); border-radius: 8px; padding: 8px 9px; display: flex; flex-direction: column; gap: 5px; }
.item-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.id { font-weight: 700; font-size: 11px; color: #94a3b8; }
.st { font-size: 10px; font-weight: 700; text-transform: uppercase; padding: 2px 6px; border-radius: 999px; letter-spacing: 0.03em; }
.st-pending { background: rgba(148,163,184,0.2); color: #cbd5e1; }
.st-working { background: rgba(245,158,11,0.24); color: #fcd34d; }
.st-done { background: rgba(34,197,94,0.22); color: #86efac; }
.st-needs-card { background: rgba(239,68,68,0.22); color: #fca5a5; }
.st-reverted { background: rgba(100,116,139,0.22); color: #94a3b8; text-decoration: line-through; }
.prompt { font-size: 12px; color: #f1f5f9; white-space: pre-wrap; word-break: break-word; }
.meta { font-size: 11px; color: #94a3b8; display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; }
.hl {
  position: fixed; pointer-events: none; z-index: 2147483645; display: none;
  border: 2px solid #f59e0b; background: rgba(245,158,11,0.14); border-radius: 3px;
}
`;

const OVERLAY_CLIENT = `(() => {
  if (window.__kitOverlayLoaded) return;
  window.__kitOverlayLoaded = true;

  const consoleErrors = [];
  const pushErr = (msg) => {
    const s = String(msg || '').slice(0, 300);
    if (!s) return;
    consoleErrors.push(s);
    if (consoleErrors.length > 10) consoleErrors.shift();
  };
  const origError = console.error;
  console.error = function (...args) {
    try { pushErr(args.map((a) => (a && a.message) || (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')); } catch {}
    return origError.apply(this, args);
  };
  window.addEventListener('error', (e) => pushErr(e.message || e.error?.message || 'Error'));
  window.addEventListener('unhandledrejection', (e) => pushErr(e.reason?.message || String(e.reason || 'Unhandled rejection')));

  const host = document.createElement('div');
  host.id = '__kit-ui-loop-host';
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = ${JSON.stringify(OVERLAY_CSS)};
  shadow.appendChild(style);

  const hl = document.createElement('div');
  hl.className = 'hl';
  shadow.appendChild(hl);

  const pill = document.createElement('button');
  pill.className = 'pill';
  pill.type = 'button';
  pill.title = 'Toggle UI Loop (Alt+Shift+P)';
  pill.innerHTML = '<span class="dot"></span><span>UI Loop</span><span class="badge" style="display:none">0</span>';
  shadow.appendChild(pill);

  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.innerHTML = [
    '<div class="hdr">',
    '  <div class="title"><span>UI Loop</span><span class="branch"></span></div>',
    '  <div class="hdr-acts">',
    '    <button type="button" class="btn-revert-last danger" disabled title="Revert latest applied prompt">Revert last</button>',
    '    <button type="button" class="btn-close" title="Close (Alt+Shift+P)">&times;</button>',
    '  </div>',
    '</div>',
    '<div class="warn" style="display:none"></div>',
    '<div class="body">',
    '  <div class="chip" style="display:none"><code></code><button type="button" class="btn-clear-pick">&times;</button></div>',
    '  <textarea placeholder="Describe a UI/UX tweak... (Ctrl+Enter to queue)"></textarea>',
    '  <div class="row">',
    '    <button type="button" class="btn-pick">Pick element</button>',
    '    <span class="hint">Alt+Shift+P</span>',
    '    <button type="button" class="btn-send primary">Queue prompt</button>',
    '  </div>',
    '  <div class="err" style="display:none"></div>',
    '</div>',
    '<div class="queue"><div class="empty">No prompts queued yet.</div></div>',
  ].join('');
  shadow.appendChild(panel);

  const mount = () => { if (!host.isConnected && document.documentElement) document.documentElement.appendChild(host); };
  mount();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });

  const $ = (sel) => shadow.querySelector(sel);
  const dot = pill.querySelector('.dot');
  const badge = pill.querySelector('.badge');
  const branchEl = $('.branch');
  const warnEl = $('.warn');
  const chipEl = $('.chip');
  const chipCode = $('.chip code');
  const textarea = $('textarea');
  const pickBtn = $('.btn-pick');
  const sendBtn = $('.btn-send');
  const revertLastBtn = $('.btn-revert-last');
  const errEl = $('.err');
  const queueEl = $('.queue');

  let picking = false;
  let picked = null;
  let state = { branch: '', onMain: false, items: [] };

  const setErr = (msg) => {
    errEl.textContent = msg || '';
    errEl.style.display = msg ? 'block' : 'none';
  };

  const toggleOpen = (force) => {
    const open = typeof force === 'boolean' ? force : !panel.classList.contains('open');
    panel.classList.toggle('open', open);
    if (open) setTimeout(() => textarea.focus(), 0);
  };

  const cssPath = (el) => {
    if (!el || el.nodeType !== 1) return '';
    if (el.id) return '#' + CSS.escape(el.id);
    const testId = el.getAttribute('data-testid');
    if (testId) return '[data-testid="' + testId.replace(/"/g, '\\\\"') + '"]';
    const parts = [];
    let cur = el;
    while (cur && cur.nodeType === 1 && parts.length < 4) {
      let part = cur.tagName.toLowerCase();
      if (cur.id) { parts.unshift('#' + CSS.escape(cur.id)); break; }
      const cls = Array.from(cur.classList || []).slice(0, 2).map((c) => '.' + CSS.escape(c)).join('');
      if (cls) part += cls;
      else if (cur.parentElement) {
        const sibs = Array.from(cur.parentElement.children).filter((s) => s.tagName === cur.tagName);
        if (sibs.length > 1) part += ':nth-of-type(' + (sibs.indexOf(cur) + 1) + ')';
      }
      parts.unshift(part);
      cur = cur.parentElement;
    }
    return parts.join(' > ');
  };

  const describeElement = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      selector: cssPath(el),
      tag: el.tagName.toLowerCase(),
      classes: Array.from(el.classList || []),
      text: (el.innerText || el.textContent || '').trim().slice(0, 80),
      html: String(el.outerHTML || '').replace(/\\s+/g, ' ').trim().slice(0, 400),
      bbox: { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) },
      styles: {
        display: cs.display, position: cs.position, color: cs.color, backgroundColor: cs.backgroundColor,
        fontSize: cs.fontSize, fontWeight: cs.fontWeight, padding: cs.padding, margin: cs.margin,
        gap: cs.gap, borderRadius: cs.borderRadius,
      },
    };
  };

  const stopPicking = () => {
    picking = false;
    pickBtn.classList.remove('active');
    pickBtn.textContent = 'Pick element';
    hl.style.display = 'none';
    document.documentElement.style.cursor = '';
  };

  const onHover = (e) => {
    if (!picking) return;
    if (e.target === host || host.contains(e.target)) { hl.style.display = 'none'; return; }
    const r = e.target.getBoundingClientRect();
    hl.style.display = 'block';
    hl.style.left = r.left + 'px';
    hl.style.top = r.top + 'px';
    hl.style.width = r.width + 'px';
    hl.style.height = r.height + 'px';
  };

  const onPickClick = (e) => {
    if (!picking) return;
    if (e.target === host || host.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    picked = describeElement(e.target);
    chipCode.textContent = picked.selector;
    chipEl.style.display = 'flex';
    stopPicking();
    toggleOpen(true);
  };

  window.addEventListener('mousemove', onHover, true);
  window.addEventListener('click', onPickClick, true);
  window.addEventListener('keydown', (e) => {
    if (e.altKey && e.shiftKey && (e.key === 'P' || e.key === 'p')) {
      e.preventDefault();
      toggleOpen();
    } else if (e.key === 'Escape' && picking) {
      e.preventDefault();
      stopPicking();
    }
  });

  pill.addEventListener('click', () => toggleOpen());
  $('.btn-close').addEventListener('click', () => toggleOpen(false));
  $('.btn-clear-pick').addEventListener('click', () => { picked = null; chipEl.style.display = 'none'; });
  pickBtn.addEventListener('click', () => {
    if (picking) { stopPicking(); return; }
    picking = true;
    pickBtn.classList.add('active');
    pickBtn.textContent = 'Click page (Esc)';
    document.documentElement.style.cursor = 'crosshair';
  });

  const render = () => {
    const items = state.items || [];
    branchEl.textContent = state.branch ? '(' + state.branch + ')' : '';
    warnEl.style.display = state.onMain ? 'block' : 'none';
    warnEl.textContent = state.onMain ? 'On main branch: edits & reverts are blocked by default. Run in a session worktree.' : '';

    const activeCount = items.filter((i) => i.status === 'pending' || i.status === 'working').length;
    const isWorking = items.some((i) => i.status === 'working');
    badge.textContent = String(activeCount);
    badge.style.display = activeCount ? 'inline-block' : 'none';
    dot.classList.toggle('work', isWorking);

    const canRevertLast = items.some((i) => i.checkpoint && (i.status === 'done' || i.status === 'working'));
    revertLastBtn.disabled = !canRevertLast || state.onMain;

    if (!items.length) {
      queueEl.innerHTML = '<div class="empty">No prompts queued yet.</div>';
      return;
    }
    queueEl.innerHTML = '';
    for (const it of [...items].reverse()) {
      const card = document.createElement('div');
      card.className = 'item';
      const top = document.createElement('div');
      top.className = 'item-top';
      const idEl = document.createElement('span');
      idEl.className = 'id';
      idEl.textContent = '#' + it.id + (it.context?.selector ? ' · ' + it.context.selector : '');
      const stEl = document.createElement('span');
      stEl.className = 'st st-' + it.status;
      stEl.textContent = it.status;
      top.append(idEl, stEl);

      const pr = document.createElement('div');
      pr.className = 'prompt';
      pr.textContent = it.prompt;
      card.append(top, pr);

      const meta = document.createElement('div');
      meta.className = 'meta';
      const info = document.createElement('span');
      if (it.status === 'needs-card' && it.reason) info.textContent = it.reason;
      else if (it.files && it.files.length) info.textContent = it.files.length + ' UI file' + (it.files.length === 1 ? '' : 's') + (it.summary ? ' · ' + it.summary : '');
      else if (it.summary) info.textContent = '0 files · ' + it.summary;
      else info.textContent = new Date(it.updatedAt || it.createdAt).toLocaleTimeString();
      meta.appendChild(info);

      if (it.checkpoint && (it.status === 'done' || it.status === 'working') && !state.onMain) {
        const rev = document.createElement('button');
        rev.type = 'button';
        rev.className = 'danger';
        rev.textContent = 'Revert to before #' + it.id;
        rev.addEventListener('click', () => doRevert(it.id));
        meta.appendChild(rev);
      }
      card.appendChild(meta);
      queueEl.appendChild(card);
    }
  };

  const fetchQueue = async () => {
    try {
      const res = await fetch('/__kit/prompts');
      if (!res.ok) return;
      state = await res.json();
      render();
    } catch {}
  };

  const submitPrompt = async () => {
    const prompt = textarea.value.trim();
    if (!prompt) return;
    setErr('');
    sendBtn.disabled = true;
    try {
      let appContext;
      if (typeof window.__kitContext === 'function') {
        try { appContext = window.__kitContext(); } catch {}
      }
      const context = {
        ...(picked || {}),
        viewport: { width: window.innerWidth, height: window.innerHeight },
        url: location.href,
        consoleErrors: consoleErrors.slice(),
        ...(appContext !== undefined ? { appContext } : {}),
      };
      const res = await fetch('/__kit/prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, context }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to queue prompt');
      textarea.value = '';
      picked = null;
      chipEl.style.display = 'none';
      await fetchQueue();
    } catch (e) {
      setErr(e.message || 'Failed to submit prompt');
    } finally {
      sendBtn.disabled = false;
    }
  };

  const doRevert = async (id) => {
    setErr('');
    try {
      const res = await fetch('/__kit/revert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(id ? { id } : {}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Revert failed');
      await fetchQueue();
    } catch (e) {
      setErr(e.message || 'Revert failed');
    }
  };

  sendBtn.addEventListener('click', submitPrompt);
  revertLastBtn.addEventListener('click', () => doRevert());
  textarea.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); submitPrompt(); }
  });

  const hotSwapCss = () => {
    const links = Array.from(document.querySelectorAll('link[rel="stylesheet"]'));
    const stamp = Date.now();
    for (const link of links) {
      const href = link.getAttribute('href');
      if (!href || /^https?:\\/\\//i.test(href) && !href.startsWith(location.origin)) continue;
      const url = new URL(href, location.href);
      url.searchParams.set('t', String(stamp));
      const next = link.cloneNode(true);
      next.setAttribute('href', url.pathname + url.search);
      next.addEventListener('load', () => { try { link.remove(); } catch {} }, { once: true });
      next.addEventListener('error', () => { try { next.remove(); } catch {} }, { once: true });
      link.after(next);
    }
  };

  const connectEvents = () => {
    const es = new EventSource('/__kit/events');
    es.addEventListener('open', () => dot.classList.remove('off'));
    es.addEventListener('error', () => dot.classList.add('off'));
    es.addEventListener('queue', (e) => {
      try { state = JSON.parse(e.data); render(); } catch {}
    });
    es.addEventListener('css', () => hotSwapCss());
  };

  fetchQueue();
  connectEvents();
})();
`;

/** Returns the self-contained browser script served at /__kit/overlay.js. */
export function overlayScript() {
  return OVERLAY_CLIENT;
}
