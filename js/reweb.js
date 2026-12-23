/* ReWeb — reads data/*.json and renders each page.
   Every field has a fallback, so a missing or empty value never breaks a page. */
(() => {
  'use strict';

  // ---------- helpers ----------
  const $ = (s, r = document) => r.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const arr = v => Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim()) : (typeof v === 'string' && v.trim() ? [v.trim()] : []);
  const HEX = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i;
  const normHex = v => {
    if (typeof v !== 'string' || !HEX.test(v.trim())) return null;
    let h = v.trim().replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    return '#' + h.toUpperCase();
  };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const lum = h => { const [r, g, b] = rgb(h).map(c => { c /= 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
  const dist = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  const safeUrl = u => (typeof u === 'string' && /^https?:\/\//i.test(u.trim())) ? u.trim() : '';
  const slug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const params = new URLSearchParams(location.search);

  async function loadJSON(path, fallback) {
    try {
      const r = await fetch(path, { cache: 'no-cache' });
      if (!r.ok) throw new Error(r.status);
      return await r.json();
    } catch (e) {
      console.warn('[ReWeb] could not load', path, e);
      return fallback;
    }
  }

  function normBrand(b, i) {
    b = (b && typeof b === 'object') ? b : {};
    const name = (typeof b.name === 'string' && b.name.trim()) || 'Untitled site';
    const palette = arr(b.palette).map(normHex).filter(Boolean);
    return {
      id: (typeof b.id === 'string' && b.id.trim()) || slug(name) || 'site-' + (i + 1),
      name,
      url: safeUrl(b.url),
      industry: (typeof b.industry === 'string' && b.industry.trim()) || 'Uncategorized',
      year: Number.isFinite(+b.year) && +b.year > 0 ? String(b.year) : '',
      addedAt: typeof b.addedAt === 'string' ? b.addedAt : '',
      audience: (typeof b.audience === 'string' && b.audience.trim()) || '',
      palette: palette.length ? palette : ['#EDEBE6', '#022016'],
      fonts: arr(b.fonts),
      styles: arr(b.styles),
      platforms: arr(b.platforms).length ? arr(b.platforms) : ['Web'],
      effects: arr(b.effects),
      liked: (typeof b.liked === 'string' && b.liked.trim()) || '',
      note: (typeof b.note === 'string' && b.note.trim()) || ''
    };
  }
  function normAsset(a, i) {
    a = (a && typeof a === 'object') ? a : {};
    const name = (typeof a.name === 'string' && a.name.trim()) || 'Untitled asset';
    return {
      id: (typeof a.id === 'string' && a.id) || slug(name) || 'asset-' + (i + 1),
      name,
      type: (typeof a.type === 'string' && a.type.trim()) || 'Other',
      license: (typeof a.license === 'string' && a.license.trim()) || 'Check license',
      url: safeUrl(a.url),
      goodFor: arr(a.goodFor)
    };
  }

  // brand preview drawn from its own palette (no screenshots on a public site)
  function preview(b) {
    const p = b.palette, bg = p[0];
    const ink = p.slice(1).reduce((best, c) => contrast(c, bg) > contrast(best, bg) ? c : best, p[1] || '#022016');
    const sat = h => { const [r, g, b] = rgb(h).map(x => x / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx * (1 - Math.abs(mx + mn - 1) * .3); };
    const rest = p.filter(c => c !== bg && c !== ink);
    const vivid = rest.slice().sort((a, b) => sat(b) - sat(a))[0];
    const acc = vivid && sat(vivid) > .25 ? vivid : (rest[0] || ink);
    return `<div class="shot" style="background:${bg}">
      <i style="left:0;top:0;width:100%;height:8%;background:${ink};opacity:.9"></i>
      <i style="left:8%;top:20%;width:48%;height:8%;background:${ink}"></i>
      <i style="left:8%;top:33%;width:34%;height:5%;background:${ink};opacity:.45"></i>
      <i style="left:8%;top:48%;width:84%;height:40%;background:${acc}"></i></div>
      <div class="phone" style="background:${bg}">
      <i style="left:16%;top:14%;width:56%;height:6%;background:${ink}"></i>
      <i style="left:12%;top:30%;width:76%;height:38%;background:${acc}"></i></div>`;
  }
  function card(b) {
    const meta = [b.industry, b.year].filter(Boolean).join(' / ');
    const visit = b.url ? `<a class="visit" href="${esc(b.url)}" target="_blank" rel="noopener">Visit site ↗</a>` : '';
    return `<article class="card">
      <div class="pv">${preview(b)}
        <div class="hover" aria-hidden="true"><div class="sw">${b.palette.slice(0, 5).map(c => `<span style="background:${c}"></span>`).join('')}</div>
        <div class="ft">${esc(b.fonts.join(', ') || 'Font not recorded')}</div></div></div>
      ${visit}
      <h3><a href="brand.html?id=${encodeURIComponent(b.id)}">${esc(b.name)}</a></h3>
      <span class="mono">${esc(meta)}</span></article>`;
  }

  // ---------- prompt bag (one viewer's browser only) ----------
  const BAG = 'reweb.bag';
  const bagGet = () => { try { const v = JSON.parse(localStorage.getItem(BAG) || '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; } catch { return []; } };
  const bagSet = ids => { try { localStorage.setItem(BAG, JSON.stringify([...new Set(ids)])); } catch { /* storage unavailable */ } navCount(); };
  function navCount() { const el = $('[data-bag-count]'); if (!el) return; const n = bagGet().length; el.textContent = n; el.toggleAttribute('data-zero', n === 0); const a = el.closest('a'); if (a) a.setAttribute('aria-label', `Prompt bag, ${n} site${n === 1 ? '' : 's'}`); }

  let toastT;
  function toast(msg) {
    let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1600);
  }
  async function copy(text, msg) {
    try { await navigator.clipboard.writeText(text); toast(msg); }
    catch { toast('Copy blocked — select the text and copy it'); }
  }

  const SPROUT_SMALL = `<svg viewBox="0 0 160 170" aria-hidden="true"><defs><radialGradient id="cl2" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#FBF7F1"/><stop offset=".55" stop-color="#E9DFD3"/><stop offset="1" stop-color="#CDBBA6"/></radialGradient></defs>
    <ellipse cx="80" cy="160" rx="54" ry="7" fill="#022016" opacity=".08"/>
    <path d="M80 44c0-14 4-24 10-30" stroke="#7E9472" stroke-width="5" stroke-linecap="round" fill="none"/>
    <path d="M90 16c10-10 26-8 30 2-10 8-24 8-30-2z" fill="#93A57F"/><path d="M88 20c-10-10-24-8-28 2 10 8 22 7 28-2z" fill="#A7B48A"/>
    <ellipse cx="80" cy="102" rx="56" ry="58" fill="url(#cl2)"/>
    <ellipse cx="64" cy="98" rx="4" ry="5.5" fill="#022016"/><ellipse cx="96" cy="98" rx="4" ry="5.5" fill="#022016"/>
    <path d="M73 116q7-5 14 0" stroke="#022016" stroke-width="3" stroke-linecap="round" fill="none"/></svg>`;

  // ---------- pages ----------
  async function home() {
    const raw = await loadJSON('data/brands.json', []);
    const brands = (Array.isArray(raw) ? raw : []).map(normBrand);
    document.querySelectorAll('[data-stat]').forEach(s => s.textContent = `${brands.length} site${brands.length === 1 ? '' : 's'} collected`);
    const newest = [...brands].sort((a, b) => (b.addedAt || '').localeCompare(a.addedAt || ''));
    const counts = {}; brands.forEach(b => counts[b.industry] = (counts[b.industry] || 0) + 1);
    const tabs = $('[data-tabs]'), grid = $('[data-grid]');
    let active = 'All';
    const draw = () => {
      tabs.innerHTML = [['All', brands.length], ...Object.entries(counts)].map(([k, n]) =>
        `<button class="tab" role="tab" aria-selected="${k === active}" data-k="${esc(k)}">${esc(k)}<sup>${n}</sup></button>`).join('');
      const list = (active === 'All' ? newest : newest.filter(b => b.industry === active)).slice(0, 12);
      grid.innerHTML = list.length ? list.map(card).join('') + (active === 'All' && brands.length > 12 ? '' : '') : '<p class="mono">No sites yet. Add one to data/brands.json.</p>';
    };
    tabs.addEventListener('click', e => { const t = e.target.closest('.tab'); if (t) { active = t.dataset.k; draw(); } });
    draw();
  }

  function searchForm() {
    const f = $('[data-search]'); if (!f) return;
    let mode = 'brand';
    f.querySelectorAll('.mode button').forEach(b => b.addEventListener('click', () => {
      mode = b.dataset.mode; f.querySelectorAll('.mode button').forEach(x => x.setAttribute('aria-pressed', x === b));
      f.q.placeholder = mode === 'color' ? 'Type a hex code, like F6E016' : 'Brand name or hex code';
    }));
    f.addEventListener('submit', e => {
      e.preventDefault();
      const q = f.q.value.trim();
      location.href = 'explore.html' + (q ? `?q=${encodeURIComponent(q)}&mode=${mode}` : '');
    });
  }

  async function explore() {
    const [raw, tax] = await Promise.all([loadJSON('data/brands.json', []), loadJSON('data/taxonomy.json', {})]);
    const brands = (Array.isArray(raw) ? raw : []).map(normBrand);
    const groups = [
      ['Industry', 'industry', arr(tax.industries)],
      ['Style', 'styles', arr(tax.styles)],
      ['Platform', 'platforms', arr(tax.platforms)]
    ].map(([label, key, base]) => {
      const vals = new Set(base); brands.forEach(b => [].concat(b[key]).forEach(v => vals.add(v)));
      return { label, key, vals: [...vals] };
    });
    const sel = Object.fromEntries(groups.map(g => [g.key, new Set()]));
    const q = (params.get('q') || '').trim(), qHex = normHex(q);
    const qMode = params.get('mode') === 'color' || (qHex && params.get('mode') !== 'brand') ? 'color' : 'brand';
    const has = (b, key, v) => [].concat(b[key]).includes(v);
    const matchQ = b => !q ? true : (qMode === 'color' && qHex ? b.palette.some(c => dist(c, qHex) < 48)
      : (b.name.toLowerCase().includes(q.toLowerCase()) || (qHex && b.palette.some(c => dist(c, qHex) < 48))));
    const results = () => brands.filter(b => matchQ(b) && groups.every(g => !sel[g.key].size || [...sel[g.key]].some(v => has(b, g.key, v))));
    const facets = $('[data-facets]'), bar = $('[data-resultbar]'), grid = $('[data-grid]'), stat = $('[data-stat]');
    if (stat) stat.textContent = `${brands.length} sites collected`;
    const plus = '<svg class="pl" viewBox="0 0 14 14"><path d="M7 2v10M2 7h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
    const check = '<svg class="ck" viewBox="0 0 14 14"><path d="M2.5 7.5l3 3 6-7" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const chev = '<svg class="chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
    facets.innerHTML = groups.map(g => `<div class="dd"><button class="dd-btn" type="button" aria-expanded="false" aria-haspopup="true" data-dd="${esc(g.key)}">${esc(g.label)}<span class="cnt" data-cnt></span>${chev}</button>
      <div class="dd-menu" role="group" aria-label="${esc(g.label)}"><div class="pills">${g.vals.map(v => {
      const n = brands.filter(b => has(b, g.key, v)).length;
      return `<button class="pill" type="button" aria-pressed="false" data-g="${esc(g.key)}" data-v="${esc(v)}" ${n ? '' : 'disabled'}><span class="ic">${plus}${check}</span>${esc(v)}<span class="n">${n}</span></button>`;
    }).join('')}</div><div class="foot2"><span class="mono">${esc(g.label)}</span><button class="textbtn" type="button" data-reset="${esc(g.key)}">Reset</button></div></div></div>`).join('');
    const closeAll = except => facets.querySelectorAll('.dd').forEach(d => { if (d === except) return; d.querySelector('.dd-btn').setAttribute('aria-expanded', 'false'); d.querySelector('.dd-menu').classList.remove('open'); });
    const syncCounts = () => facets.querySelectorAll('.dd').forEach(d => { const k = d.querySelector('.dd-btn').dataset.dd, n = sel[k].size; d.querySelector('.dd-btn').classList.toggle('on', n > 0); d.querySelector('[data-cnt]').textContent = n || ''; });
    facets.addEventListener('click', e => {
      const t = e.target.closest('.dd-btn'); if (!t) return;
      const d = t.closest('.dd'), open = t.getAttribute('aria-expanded') !== 'true';
      closeAll(d); t.setAttribute('aria-expanded', open); d.querySelector('.dd-menu').classList.toggle('open', open);
    });
    facets.addEventListener('click', e => { const r = e.target.closest('[data-reset]'); if (!r) return; sel[r.dataset.reset].clear(); r.closest('.dd-menu').querySelectorAll('.pill').forEach(p => p.setAttribute('aria-pressed', 'false')); syncCounts(); draw(); });
    document.addEventListener('click', e => { if (!e.target.closest('.dd')) closeAll(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });
    const ft = $('[data-filter-toggle]');
    if (ft) ft.addEventListener('click', () => { const on = ft.getAttribute('aria-expanded') !== 'true'; ft.setAttribute('aria-expanded', on); facets.hidden = !on; });
    const draw = () => {
      const list = results();
      const chosen = groups.flatMap(g => [...sel[g.key]]);
      const what = [q && `“${q}”`, ...chosen.map(c => `“${c}”`)].filter(Boolean).join(' + ');
      bar.innerHTML = `<span class="mono">${list.length} site${list.length === 1 ? '' : 's'}${what ? ' match ' + esc(what) : ''}</span>` + (what ? '<button class="textbtn" data-clear>Clear filters</button>' : '');
      grid.innerHTML = list.length ? `<div class="grid">${list.map(card).join('')}</div>` :
        `<div class="empty">${SPROUT_SMALL}<div><h2>No sites match ${esc(what || 'this')} yet.</h2><p>Try searching a color instead, or add a site to data/brands.json.</p><button class="textbtn" data-clear>Browse all sites</button></div></div>`;
    };
    facets.addEventListener('click', e => {
      const p = e.target.closest('.pill'); if (!p || p.disabled) return;
      const s = sel[p.dataset.g], v = p.dataset.v;
      s.has(v) ? s.delete(v) : s.add(v);
      p.setAttribute('aria-pressed', s.has(v));
      p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop');
      syncCounts(); draw();
    });
    document.addEventListener('click', e => {
      if (!e.target.closest('[data-clear]')) return;
      Object.values(sel).forEach(s => s.clear());
      facets.querySelectorAll('.pill').forEach(p => p.setAttribute('aria-pressed', 'false')); syncCounts();
      if (q) { history.replaceState(null, '', 'explore.html'); location.reload(); } else draw();
    });
    draw();
  }

  async function brand() {
    const raw = await loadJSON('data/brands.json', []);
    const brands = (Array.isArray(raw) ? raw : []).map(normBrand);
    const id = params.get('id');
    const b = brands.find(x => x.id === id);
    const main = $('[data-detail]');
    if (!b) {
      main.innerHTML = `<div class="empty">${SPROUT_SMALL}<div><h2>We couldn't find that site.</h2><p>It may have been renamed or removed from data/brands.json.</p><a class="textbtn" href="explore.html">Browse all sites</a></div></div>`;
      return;
    }
    document.title = `${b.name} — ReWeb`;
    const row = (label, body) => `<div class="row"><h2>${label}</h2>${body}</div>`;
    const list = (a, none) => `<p>${esc(a.length ? a.join(', ') : none)}</p>`;
    main.innerHTML = `<div class="detail"><div class="pv">${preview(b)}</div><div>
      <h1>${esc(b.name)}</h1><span class="mono">${esc([b.industry, b.year, b.url && b.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')].filter(Boolean).join(' / '))}</span>
      <p class="liked ${b.liked ? '' : 'empty-note'}">${esc(b.liked || 'Nothing written yet. Add 2–4 lines of your own notes in data/brands.json → "liked".')}</p>
      ${row('Palette', `<div class="swatches">${b.palette.map(c => `<button class="swatch" data-hex="${c}" title="Copy ${c}"><span style="background:${c}"></span>${c.slice(1)}</button>`).join('')}</div>`)}
      ${row('Typography', list(b.fonts, 'Not recorded'))}
      ${row('Audience', `<p>${esc(b.audience || 'Not recorded')}</p>`)}
      ${row('Style', list(b.styles, 'Not tagged'))}
      ${row('Effects', list(b.effects, 'Not recorded'))}
      ${b.note ? row('Source', `<p class="mono">${esc(b.note)}</p>`) : ''}
      <div class="btns">${b.url ? `<a class="btn dark" href="${esc(b.url)}" target="_blank" rel="noopener">Visit site ↗</a>` : ''}<button class="btn" data-add>${bagGet().includes(b.id) ? 'In prompt bag' : 'Add to prompt bag'}</button></div></div></div>`;
    main.addEventListener('click', e => {
      const s = e.target.closest('.swatch'); if (s) copy(s.dataset.hex, `Copied ${s.dataset.hex}`);
      const a = e.target.closest('[data-add]'); if (a) { bagSet([...bagGet(), b.id]); a.textContent = 'In prompt bag'; toast(`Added ${b.name}`); }
    });
  }

  async function colors() {
    const raw = await loadJSON('data/brands.json', []);
    const brands = (Array.isArray(raw) ? raw : []).map(normBrand);
    const all = [...new Set(brands.flatMap(b => b.palette))].sort((a, b) => lum(b) - lum(a));
    const stat = $('[data-stat]'); if (stat) stat.textContent = `${all.length} colors from ${brands.length} sites`;
    let pick = normHex(params.get('hex') || '') || all.find(c => c === '#F6E016') || all[0];
    const wall = $('[data-wall]'), out = $('[data-close]');
    const draw = () => {
      wall.innerHTML = all.map(c => `<button class="dot" aria-pressed="${c === pick}" data-hex="${c}"><span style="background:${c}"></span>${c.slice(1)}</button>`).join('');
      if (!pick) { out.innerHTML = '<p class="mono">No colors yet.</p>'; return; }
      const near = brands.filter(b => b.palette.some(c => dist(c, pick) < 48));
      out.innerHTML = `<div class="subhead"><h2>Sites close to ${pick.slice(1)}</h2><span class="mono">${near.length} site${near.length === 1 ? '' : 's'}</span><button class="textbtn" data-copy>Copy ${pick}</button></div>
        <div class="grid">${near.map(card).join('')}</div>`;
    };
    wall.addEventListener('click', e => { const d = e.target.closest('.dot'); if (d) { pick = d.dataset.hex; history.replaceState(null, '', '?hex=' + pick.slice(1)); draw(); } });
    out.addEventListener('click', e => { if (e.target.closest('[data-copy]')) copy(pick, `Copied ${pick}`); });
    draw();
  }

  function normPoster(p, i) {
    p = (p && typeof p === 'object') ? p : {};
    const title = (typeof p.title === 'string' && p.title.trim()) || 'Untitled poster';
    const img = typeof p.image === 'string' && /^assets\/[\w\-\/.]+\.(jpe?g|png|webp)$/i.test(p.image) ? p.image : '';
    return { id: (typeof p.id === 'string' && p.id) || slug(title) || 'poster-' + (i + 1), title, image: img,
      palette: arr(p.palette).map(normHex).filter(Boolean), styles: arr(p.styles), theme: (typeof p.theme === 'string' && p.theme) || '' };
  }

  async function assets() {
    const [raw, tax, rawP] = await Promise.all([loadJSON('data/assets.json', []), loadJSON('data/taxonomy.json', {}), loadJSON('data/posters.json', [])]);
    const items = (Array.isArray(raw) ? raw : []).map(normAsset);
    const posters = (Array.isArray(rawP) ? rawP : []).map(normPoster);
    const types = [...new Set([...arr(tax.assetTypes), ...items.map(a => a.type)])];
    const stat = $('[data-stat]'); if (stat) stat.textContent = `${items.length} sources, ${posters.length} posters`;
    let active = 'All';
    const tabs = $('[data-tabs]'), body = $('[data-rows]'), table = $('[data-table]'), gal = $('[data-posters]');
    const draw = () => {
      tabs.innerHTML = [['All', items.length + posters.length], ...types.map(t => [t, items.filter(a => a.type === t).length]), ['Posters', posters.length]].map(([k, n]) =>
        `<button class="tab" role="tab" aria-selected="${k === active}" data-k="${esc(k)}">${esc(k)}<sup>${n}</sup></button>`).join('');
      const showTable = active !== 'Posters', showPosters = active === 'All' || active === 'Posters';
      table.hidden = !showTable;
      const list = active === 'All' ? items : items.filter(a => a.type === active);
      body.innerHTML = list.length ? list.map(a => `<tr><td>${esc(a.name)}</td><td class="mono">${esc(a.type)}</td><td class="mono">${esc(a.license)}</td>
        <td>${esc(a.goodFor.join('、') || '—')}</td><td>${a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">Open ↗</a>` : ''}</td></tr>`).join('')
        : '<tr><td colspan="5" class="mono">Nothing in this group yet.</td></tr>';
      gal.innerHTML = !showPosters ? '' : (posters.length ? `<div class="posters">${posters.map(p => `<figure class="poster" style="margin:0">
        <a href="${esc(p.image || '#')}" target="_blank" rel="noopener"><div class="img">${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy">` : ''}</div>
        <h3>${esc(p.title)}</h3></a><span class="mono">${esc([p.theme, ...p.styles].filter(Boolean).join(' / '))}</span>
        <div class="dots">${p.palette.map(c => `<span style="background:${c}" title="${c}"></span>`).join('')}</div></figure>`).join('')}</div>` : '<p class="mono">No posters yet.</p>');
    };
    tabs.addEventListener('click', e => { const t = e.target.closest('.tab'); if (t) { active = t.dataset.k; draw(); } });
    draw();
  }

  async function basket() {
    const raw = await loadJSON('data/brands.json', []);
    const brands = (Array.isArray(raw) ? raw : []).map(normBrand);
    const list = $('[data-items]'), prompt = $('[data-prompt]'), stat = $('[data-stat]');
    const draw = () => {
      const ids = bagGet(); const picked = ids.map(id => brands.find(b => b.id === id)).filter(Boolean);
      if (picked.length !== ids.length) bagSet(picked.map(b => b.id));
      if (stat) stat.textContent = `${picked.length} site${picked.length === 1 ? '' : 's'}`;
      list.innerHTML = picked.length ? picked.map(b => `<div class="item"><div class="pv">${preview(b)}</div><div class="t"><a href="brand.html?id=${encodeURIComponent(b.id)}" style="font-weight:500;text-decoration:none">${esc(b.name)}</a><br><span class="mono">${esc([b.industry, b.year].filter(Boolean).join(' / '))}</span></div><button class="textbtn" data-rm="${esc(b.id)}">Remove</button></div>`).join('')
        : `<div class="empty" style="padding:0">${SPROUT_SMALL}<div><p>Your bag is empty. Open a site and choose “Add to prompt bag”.</p><a class="textbtn" href="explore.html">Browse sites</a></div></div>`;
      prompt.textContent = picked.length ? `參考以下 ${picked.length} 個網站幫我做網站：\n` + picked.map((b, i) =>
        `${i + 1}. ${b.name}（${b.industry}）配色 ${b.palette.join('、')}；字體 ${b.fonts.join('、') || '未記錄'}；風格 ${b.styles.join('、') || '未標記'}`).join('\n') +
        '\n請先給我設計計畫：配色來源、最多兩款字體、版面、主角時刻，我確認後再寫程式。' : '加入網站後，這裡會自動組成提示詞。';
    };
    list.addEventListener('click', e => { const r = e.target.closest('[data-rm]'); if (r) { bagSet(bagGet().filter(x => x !== r.dataset.rm)); draw(); } });
    $('[data-copy]').addEventListener('click', () => copy(prompt.textContent, 'Prompt copied'));
    $('[data-clear]').addEventListener('click', () => { bagSet([]); draw(); });
    draw();
  }

  // Floating preview window. A work's `preview` lists panes: images, web or pdf.
  const IMG = /^assets\/[\w\-\/.]+\.(jpe?g|png|webp)$/i;
  const PDF = /^assets\/[\w\-\/.]+\.pdf$/i;
  const PANE_LABEL = { about: 'About', images: 'Pictures', web: 'Live site', pdf: 'PDF' };
  function normPane(p) {
    p = (p && typeof p === 'object') ? p : {};
    const label = (typeof p.label === 'string' && p.label.trim()) || PANE_LABEL[p.type];
    if (p.type === 'images') { const src = arr(p.src).filter(s => IMG.test(s)); return src.length ? { type: 'images', label, src } : null; }
    if (p.type === 'web') { const url = safeUrl(p.url); return url ? { type: 'web', label, url, phone: p.phone === true } : null; }
    if (p.type === 'pdf') { const url = typeof p.src === 'string' && PDF.test(p.src) ? p.src : safeUrl(p.src); return url ? { type: 'pdf', label, url } : null; }
    return null;
  }
  function aboutPane(w) {
    const facts = [['When', w.period || w.year], ['Role', w.role], ['Skills', w.tags.join(', ')]].filter(f => f[1]);
    return `<div class="pvw-about"><p class="lead">${esc(w.summary)}</p>
      <dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      ${w.notes.length ? `<div class="notes">${w.notes.map(n => `<section><h3>${esc(n.title)}</h3><p>${esc(n.text)}</p></section>`).join('')}</div>` : ''}
      ${w.links.length > 1 ? `<div class="btns">${w.links.slice(1).map(l => `<a class="btn" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join('')}</div>` : ''}</div>`;
  }
  function openPreview(w) {
    const d = document.createElement('dialog');
    d.className = 'pvw'; d.setAttribute('aria-label', `Preview of ${w.title}`);
    d.innerHTML = `<div class="pvw-top"><h2>${esc(w.title)}</h2><button class="ico" data-close aria-label="Close preview"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <div class="pvw-body" tabindex="0"></div>
      <div class="pvw-foot">${w.preview.length > 1 ? `<div class="pvw-tabs">${w.preview.map((p, i) => `<button data-pane="${i}">${esc(p.label)}</button>`).join('')}</div>` : ''}<a class="btn dark" target="_blank" rel="noopener"></a></div>`;
    const body = $('.pvw-body', d), open = $('.pvw-foot .btn', d);
    const show = i => {
      const p = w.preview[i], link = p.type === 'images' || p.type === 'about' ? w.links[0] : { label: p.type === 'pdf' ? 'Open PDF' : 'Open in new tab', url: p.url };
      d.querySelectorAll('[data-pane]').forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
      body.innerHTML = p.type === 'about' ? aboutPane(w) : p.type === 'images'
        ? `<div class="pvw-pics${p.src.length === 1 ? ' one' : ''}">${p.src.map((s, n) => `<img src="${esc(s)}" alt="${esc(w.title)}, picture ${n + 1} of ${p.src.length}">`).join('')}</div>`
        : `<iframe class="${p.phone ? 'pvw-phone' : ''}" src="${esc(p.url)}" title="${esc(`${w.title}: ${p.label}`)}"></iframe>`;
      body.scrollTo(0, 0);
      open.hidden = !link; if (link) { open.href = link.url; open.textContent = link.label + ' ↗'; }
    };
    d.addEventListener('click', e => {
      if (e.target === d || e.target.closest('[data-close]')) return d.close();
      const t = e.target.closest('[data-pane]'); if (t) show(+t.dataset.pane);
    });
    d.addEventListener('close', () => { d.remove(); document.documentElement.classList.remove('pvw-on'); });
    document.body.append(d); show(0); document.documentElement.classList.add('pvw-on'); d.showModal();
  }

  async function portfolio() {
    const raw = await loadJSON('data/works.json', []);
    const works = (Array.isArray(raw) ? raw : []).map(w => {
      w = (w && typeof w === 'object') ? w : {};
      const pal = arr(w.palette).map(normHex).filter(Boolean);
      const links = (Array.isArray(w.links) ? w.links : []).map(l => ({ label: (l && typeof l.label === 'string' && l.label) || 'Open', url: safeUrl(l && l.url) })).filter(l => l.url);
      return { title: (typeof w.title === 'string' && w.title.trim()) || 'Untitled work', subtitle: typeof w.subtitle === 'string' ? w.subtitle : '',
        type: typeof w.type === 'string' ? w.type : '', status: w.status === 'In progress' ? 'In progress' : 'Live',
        year: Number.isFinite(+w.year) && +w.year > 0 ? String(w.year) : '', role: typeof w.role === 'string' ? w.role : '',
        summary: typeof w.summary === 'string' ? w.summary : '', tags: arr(w.tags), links,
        image: typeof w.image === 'string' && IMG.test(w.image) ? w.image : '', fit: w.fit === 'contain' ? 'contain' : 'cover',
        bg: normHex(w.bg) || '#EDEBE6', palette: pal.length ? pal : ['#EDEBE6', '#022016'],
        featured: w.featured === true, group: typeof w.group === 'string' ? w.group : '', period: typeof w.period === 'string' ? w.period : '',
        notes: (Array.isArray(w.notes) ? w.notes : []).filter(n => n && typeof n.title === 'string' && typeof n.text === 'string'),
        preview: (Array.isArray(w.preview) ? w.preview : []).map(normPane).filter(Boolean) };
    });
    works.forEach(w => { if (!w.preview.length && w.image) w.preview = [{ type: 'images', label: PANE_LABEL.images, src: [w.image] }]; if (w.summary) w.preview.unshift({ type: 'about', label: PANE_LABEL.about }); });
    const picked = works.filter(w => w.featured), more = works.filter(w => !w.featured && w.status === 'Live'), wip = works.filter(w => !w.featured && w.status !== 'Live');
    const stat = $('[data-stat]'); if (stat) stat.textContent = `${picked.length} selected, ${more.length + wip.length} more`;
    const cover = w => w.image ? `<div class="cover" style="background:${w.bg}"><img src="${esc(w.image)}" alt="${esc(w.title)}" loading="lazy" style="width:100%;height:100%;object-fit:${w.fit}"></div>`
      : (() => { const p = w.palette, bg = p[0], ink = p.slice(1).reduce((b, c) => contrast(c, bg) > contrast(b, bg) ? c : b, p[1] || '#022016'), acc = p[2] || ink, acc2 = p[3] || acc;
        return `<div class="cover" style="background:${bg}"><i style="left:8%;top:14%;width:40%;height:9%;background:${ink}"></i><i style="left:8%;top:28%;width:26%;height:5%;background:${ink};opacity:.45"></i>
        <i style="left:8%;top:44%;width:52%;height:42%;background:${acc}"></i><i style="right:8%;top:20%;width:24%;height:66%;background:${acc2};border-radius:12px"></i></div>`; })();
    const opener = w => w.preview.length ? `<button class="peek" data-peek="${works.indexOf(w)}" aria-label="Preview ${esc(w.title)}">${cover(w)}<span class="peek-tag">Preview</span></button>` : cover(w);
    const card = w => `<article class="pick" data-peek="${works.indexOf(w)}" data-group="${esc(w.group)}">${opener(w)}
      <span class="mono">${esc([w.type, w.period || w.year, w.status === 'In progress' ? 'In progress' : ''].filter(Boolean).join(' / '))}</span><h2>${esc(w.title)}</h2><p>${esc(w.subtitle)}</p></article>`;
    const tile = w => `<figure class="wip"${w.preview.length ? ` data-peek="${works.indexOf(w)}"` : ''}>${opener(w)}<figcaption><h3>${esc(w.title)}</h3><span class="mono">${esc([w.type, w.status === 'Live' ? w.year : 'In progress'].filter(Boolean).join(' / '))}</span></figcaption></figure>`;
    const block = (name, list) => list.length ? `<div class="subhead"><h2>${name}</h2><span class="mono">${list.length}</span></div><div class="wips">${list.map(tile).join('')}</div>` : '';
    const groups = [...new Set(picked.map(w => w.group).filter(Boolean))];
    const box = $('[data-works]');
    box.innerHTML = (groups.length > 1 ? `<div class="picktabs" role="group" aria-label="Filter selected works">${['', ...groups].map(g => `<button data-pick="${esc(g)}" aria-pressed="${g === ''}">${esc(g || 'All')} <span>${g ? picked.filter(w => w.group === g).length : picked.length}</span></button>`).join('')}</div>` : '') +
      (picked.length ? `<div class="picks">${picked.map(card).join('')}</div>` : '') + block('More works', more) + block('In progress', wip) ||
      `<div class="empty">${SPROUT_SMALL}<div><h2>Nothing here yet.</h2><p>Add a project to data/works.json.</p></div></div>`;
    box.addEventListener('click', e => {
      const t = e.target.closest('[data-pick]');
      if (t) {
        box.querySelectorAll('[data-pick]').forEach(b => b.setAttribute('aria-pressed', String(b === t)));
        box.querySelectorAll('.pick').forEach(c => { c.hidden = !!t.dataset.pick && c.dataset.group !== t.dataset.pick; });
        return;
      }
      const b = e.target.closest('[data-peek]'), w = b && works[+b.dataset.peek]; if (w && w.preview.length) openPreview(w);
    });
  }

  // ---------- boot ----------
  navCount();
  searchForm();
  const pages = { home, explore, brand, colors, assets, basket, portfolio };
  const run = pages[document.body.dataset.page];
  if (run) run().catch(e => console.error('[ReWeb]', e));
})();
