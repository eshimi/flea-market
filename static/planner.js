// 滞在日程プランナー：?pref=13&from=YYYY-MM-DD&to=YYYY-MM-DD を読み、/planner-data.json のカードを日別に並べる
(() => {
  const cfgEl = document.getElementById('pl-cfg');
  if (!cfgEl) return;
  const cfg = JSON.parse(cfgEl.textContent);
  const out = document.getElementById('pl-out');
  const f = { pref: document.getElementById('pl-pref'), from: document.getElementById('pl-from'), to: document.getElementById('pl-to') };
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  const add = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let data = null;
  const render = () => {
    const pref = f.pref.value; const from = f.from.value; const to = f.to.value;
    if (!ISO.test(from) || !ISO.test(to) || to < from) { out.innerHTML = `<p class="empty">${esc(cfg.t.bad)}</p>`; return; }
    const span = Math.round((new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 86400000) + 1;
    if (span > cfg.max) { out.innerHTML = `<p class="empty">${esc(cfg.t.over)}</p>`; return; }
    const by = new Map();
    for (const [d, p, h] of data.items) if (d >= from && d <= to && (pref === 'all' || p === pref)) { if (!by.has(d)) by.set(d, []); by.get(d).push(h); }
    const total = [...by.values()].reduce((a, v) => a + v.length, 0);
    const sum = cfg.lang === 'ja' ? `${span}日間で${total}件の開催があります。` : `${total} event${total === 1 ? '' : 's'} over ${span} day${span === 1 ? '' : 's'}.`;
    const range = cfg.t.range.replace('{a}', data.today).replace('{b}', data.last);
    let html = `<p class="pl-sum"><b>${esc(sum)}</b> <small>${esc(range)}</small></p>`;
    for (let d = from; d <= to; d = add(d, 1)) {
      const items = by.get(d) || [];
      const label = data.days[d] || d;
      html += `<section class="pl-day" id="d-${d}"><h2 class="sec-h">${esc(label)}<small> ${items.length ? items.length + (cfg.lang === 'ja' ? '件' : '') : ''}</small></h2>${items.length ? `<div class="ev-list">${items.join('\n')}</div>` : `<p class="empty">${esc(cfg.t.none)}</p>`}</section>`;
    }
    out.innerHTML = html;
    document.dispatchEvent(new CustomEvent('pl-rendered'));
  };
  const push = () => {
    try { history.replaceState(null, '', `?pref=${encodeURIComponent(f.pref.value)}&from=${f.from.value}&to=${f.to.value}`); } catch { /* 履歴を触れない環境ではそのまま */ }
  };
  const q = new URLSearchParams(location.search);
  if (q.get('pref') && [...f.pref.options].some((o) => o.value === q.get('pref'))) f.pref.value = q.get('pref');
  if (ISO.test(q.get('from') || '')) f.from.value = q.get('from');
  if (ISO.test(q.get('to') || '')) f.to.value = q.get('to');
  f.from.addEventListener('change', () => { if (f.to.value < f.from.value) f.to.value = f.from.value; });
  document.getElementById('pl-form').addEventListener('submit', (e) => { e.preventDefault(); push(); if (data) render(); });
  out.innerHTML = `<p class="empty">${esc(cfg.t.loading)}</p>`;
  fetch(cfg.data).then((r) => r.json()).then((j) => { data = j; render(); }).catch(() => { out.innerHTML = `<p class="empty">${esc(cfg.t.failed)}</p>`; });
})();
