/* CemalCemil — fungsi bersama: data, database (Supabase), keranjang, favorit, ulasan. */
(() => {
const cfg = window.CC_CONFIG || {};
const BASE = (cfg.SUPABASE_URL || '').replace(/\/+$/, '');
const KEY = cfg.SUPABASE_ANON_KEY || '';
const CC = window.CC = { configured: !!(BASE && KEY), online: false, dbError: false };
const CACHE = 'cc-db-cache';
// Kunci baru (sb_publishable_...) hanya dikirim di header apikey; kunci lama (eyJ...) juga di Authorization.
const AUTH = KEY.startsWith('eyJ') ? { Authorization: 'Bearer ' + KEY } : {};

/* ---------- helper ---------- */
const $ = CC.$ = (s, r = document) => r.querySelector(s);
const $$ = CC.$$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = CC.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
CC.rp = n => 'Rp' + Number(n).toLocaleString('id-ID');
CC.store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
CC.toast = m => { const t = $('#toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2400); };
CC.wa = t => { let d = String(t).replace(/\D/g, ''); if (!d.startsWith('62')) d = '62' + d.replace(/^0/, ''); return 'https://wa.me/' + d; };
CC.maps = u => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(u.n + ' ' + u.addr + ' Medan');
const prices = u => u.menu.flatMap(g => g.i.map(x => x[1])).filter(p => p != null);
CC.minP = u => { const p = prices(u); return p.length ? Math.min(...p) : null; };
CC.maxP = u => { const p = prices(u); return p.length ? Math.max(...p) : null; };
CC.priceTxt = p => p == null ? 'Tanya harga' : CC.rp(p);
CC.stars = n => !n ? '<span class="small">Belum dinilai tim</span>' : `<span class="stars" aria-label="${n} dari 5 bintang">${'★'.repeat(n)}<span class="off">${'★'.repeat(5 - n)}</span></span>`;
CC.katLabel = k => k === 'makanan' ? 'Makanan' : 'Minuman';
CC.param = k => new URLSearchParams(location.search).get(k);

/* ---------- jam buka (WIB) ---------- */
const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
CC.now = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { d: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), h: +p.hour + +p.minute / 60 };
};
const hhmm = CC.hhmm = h => String(Math.floor(h)).padStart(2, '0') + '.' + String(Math.round(h % 1 * 60)).padStart(2, '0');
CC.isOpen = u => { if (!u.o) return false; const t = CC.now(); return u.days.includes(t.d) && t.h >= u.o[0] && t.h < u.o[1]; };
CC.nextOpen = u => { // {dd: hari dari sekarang, h: jam}
  if (!u.o) return null;
  const t = CC.now();
  for (let i = 0; i < 8; i++) { const d = (t.d + i) % 7; if (u.days.includes(d) && (i > 0 || t.h < u.o[0])) return { dd: i, d, h: u.o[0] }; }
  return null;
};
const whenTxt = n => n.dd === 0 ? 'hari ini ' + hhmm(n.h) : n.dd === 1 ? 'besok ' + hhmm(n.h) : DAYS[n.d] + ' ' + hhmm(n.h);
CC.statusOf = u => {
  if (CC.isOpen(u)) return { on: true, txt: 'Buka · tutup ' + hhmm(u.o[1]) };
  if (!u.o) return { on: false, unk: true, txt: 'Jam buka belum dicatat' };
  const n = CC.nextOpen(u); return { on: false, txt: n ? 'Tutup · buka ' + whenTxt(n) : 'Tutup' };
};
CC.soonest = U => { const ns = U.map(CC.nextOpen).filter(Boolean).sort((a, b) => a.dd - b.dd || a.h - b.h); return ns[0] ? whenTxt(ns[0]) : ''; };

/* ---------- ilustrasi ---------- */
const ART = {
  bowl: `<path d="M60 70h80a40 30 0 0 1-80 0z" fill="#fff"/><path d="M60 70h80" stroke="#e8d5c4" stroke-width="4"/><circle cx="85" cy="66" r="12" fill="#8d4b2a"/><circle cx="108" cy="62" r="13" fill="#a65a33"/><circle cx="126" cy="68" r="9" fill="#7a3d20"/><path d="M90 44q-8-10 0-20M110 40q-8-10 0-20" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".8"/>`,
  skewer: `<g stroke="#b8865a" stroke-width="4" stroke-linecap="round"><path d="M60 100l40-80M90 100l30-80M120 100l20-80"/></g><g fill="#7a3d20"><circle cx="80" cy="60" r="9"/><circle cx="88" cy="44" r="9"/><circle cx="72" cy="76" r="9"/></g><g fill="#e8b46a"><rect x="98" y="38" width="20" height="16" rx="4"/><rect x="92" y="56" width="20" height="16" rx="4"/></g><g fill="#a65a33"><circle cx="132" cy="50" r="9"/><circle cx="128" cy="68" r="9"/></g>`,
  cireng: `<g fill="#fffaf0" stroke="#e6c98d" stroke-width="3"><path d="M50 90q20-50 40 0z"/><path d="M85 92q22-56 44 0z"/><path d="M122 90q20-50 40 0z"/></g><circle cx="107" cy="80" r="5" fill="#F7B801"/><circle cx="70" cy="80" r="4" fill="#D62828"/>`,
  noodle: `<path d="M55 72h90a45 30 0 0 1-90 0z" fill="#fff"/><path d="M68 72q8-14 16 0t16 0t16 0t16 0" stroke="#f2b84b" stroke-width="5" fill="none"/><path d="M120 20l-30 56M132 22l-34 54" stroke="#5a2a1c" stroke-width="4" stroke-linecap="round"/><circle cx="76" cy="66" r="7" fill="#fff8d0" stroke="#f2b84b" stroke-width="3"/>`,
  matcha: `<path d="M72 36h56l-8 70H80z" fill="#fff" opacity=".9"/><path d="M75 56h50l-6 50H81z" fill="#7cb342"/><path d="M73 40h54v14H73z" fill="#f4f8e8"/><rect x="104" y="12" width="7" height="40" rx="3" fill="#2D5016" transform="rotate(10 107 32)"/>`,
  tea: `<path d="M74 30h52l-7 76H81z" fill="#fff" opacity=".9"/><path d="M76 48h48l-6 58H82z" fill="#e8873a"/><g fill="#3b1f12"><circle cx="90" cy="96" r="5"/><circle cx="102" cy="99" r="5"/><circle cx="112" cy="94" r="5"/><circle cx="96" cy="88" r="5"/></g><rect x="104" y="8" width="8" height="44" rx="3" fill="#D62828" transform="rotate(8 108 30)"/>`
};
CC.art = u => `<svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="200" height="120" fill="${esc(u.bg || '#ffd9a8')}"/><circle cx="170" cy="18" r="40" fill="#fff" opacity=".35"/><circle cx="20" cy="110" r="30" fill="#fff" opacity=".3"/><ellipse cx="100" cy="108" rx="60" ry="7" fill="#000" opacity=".08"/>${ART[u.art] || ART.bowl}</svg>`;
// Cadangan sementara: kalau foto 6 UMKM pertama belum ditaruh di assets/umkm/, ambil dari website lama. Hapus baris ini kalau fotonya sudah ada.
const OLD = 'https://cemalcemilkelompok1usu.vercel.app/assets/';
const BACKUP = { 'bakso-lava.jpg': 'bakso-lava.jpg', 'ayyubi.jpg': 'batagor.jpg', 'cerita-cireng.jpg': 'ceritacireng.jpg', 'mie-balap-alfath.jpg': 'alfath.jpg', 'matchaboy.jpg': 'matchaboy.jpg', 'es-teh-jumbo.jpg': 'estehjumbo.jpeg' };
CC.altSrc = src => { const b = BACKUP[String(src).split('/').pop()]; return b ? OLD + b : ''; };
CC.photo = u => {
  if (!u.img) return CC.art(u);
  const b = BACKUP[u.img.split('/').pop()];
  return CC.art(u) + `<img src="${esc(u.img)}" alt="Foto ${esc(u.n)}" loading="lazy"${b ? ` data-alt="${OLD + b}"` : ''} onerror="if(this.dataset.alt){this.src=this.dataset.alt;this.dataset.alt=''}else{this.remove()}">`;
};
const HEART = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.2 0 3.6 1.2 5.2 3 1.6-1.8 3-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z"/></svg>';

/* ---------- database (Supabase REST) ---------- */
async function api(path, opts = {}) {
  const r = await fetch(BASE + '/rest/v1/' + path, { ...opts, headers: { apikey: KEY, ...AUTH, 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  const t = await r.text();
  if (!r.ok) throw new Error(t || r.statusText);
  return t ? JSON.parse(t) : null;
}
function fromDb(us, ms) {
  return us.map(r => {
    const groups = [];
    ms.filter(m => m.umkm_id === r.id).forEach(m => {
      let g = groups.find(x => x.s === (m.seri || ''));
      if (!g) groups.push(g = { s: m.seri || '', i: [] });
      g.i.push([m.nama, m.harga, m.satuan || '']);
    });
    return { id: r.id, n: r.nama, k: r.kategori, tag: r.tagline || '', addr: r.alamat || '', tel: r.telepon || '', ig: r.instagram || '', r: r.rating || null, gal: r.galeri || [], info: r.keterangan || [],
      jam: r.jam_teks || '', days: r.hari || [0, 1, 2, 3, 4, 5, 6], o: r.jam_buka != null && r.jam_tutup != null ? [+r.jam_buka, +r.jam_tutup] : null, img: r.foto || '', art: r.ilustrasi, bg: r.warna, menu: groups };
  }).filter(u => u.menu.length);
}
CC.ready = (async () => {
  await null; // tunggu sampai seluruh core.js selesai dibaca
  let U = window.CC_DATA || [];
  if (CC.configured) {
    const pre = document.createElement('link'); pre.rel = 'preconnect'; pre.href = BASE; document.head.appendChild(pre);
    const fetchDb = async () => {
      const [us, ms] = await Promise.all([api('umkm?select=*&aktif=eq.true&order=urutan'), api('menu_items?select=*&order=umkm_id,urutan')]);
      CC.store.set(CACHE, { t: Date.now(), base: BASE, us, ms });
      return fromDb(us, ms);
    };
    const c = CC.store.get(CACHE, null);
    if (c && c.base === BASE && Date.now() - c.t < 10 * 60 * 1000 && fromDb(c.us, c.ms).length) {
      // data dari kunjungan sebelumnya (maks 10 menit): halaman langsung tampil, lalu diperbarui diam-diam
      U = fromDb(c.us, c.ms); CC.online = true;
      fetchDb().catch(() => {});
    } else {
      try { const got = await fetchDb(); if (got.length) U = got; CC.online = true; }
      catch (e) { CC.dbError = true; console.warn('Database tidak bisa dihubungi, memakai data cadangan.', e); }
    }
  }
  const ALL = U.flatMap(u => u.menu.flatMap(g => g.i.map(x => ({ id: u.id + '|' + g.s + '|' + x[0], u, n: x[0], p: x[1], unit: x[2] || '', g: g.s }))));
  const byId = Object.fromEntries(ALL.map(x => [x.id, x]));
  Object.assign(CC, { U, ALL, byId });
  dbNotice(); renderCart();
  return { U, ALL, byId };
})();
function dbNotice() {
  const el = $('#dbStatus'); if (!el) return;
  el.textContent = CC.online ? 'Data dan ulasan tersimpan di database CemalCemil.'
    : CC.dbError ? 'Database sedang tidak bisa dihubungi. Menampilkan data cadangan; ulasan baru hanya tersimpan di perangkat ini.'
    : 'Mode demo: database belum dihubungkan, ulasan hanya tersimpan di perangkat ini.';
}

/* ---------- ulasan ---------- */
const LRV = 'cc-reviews', TOK = 'cc-review-tokens';
let rvPromise = null; // satu kali ambil ulasan per halaman
CC.refreshReviews = () => { rvPromise = null; };
const norm = r => ({ id: String(r.id), u: r.umkm_id, name: r.nama, rasa: r.rasa, harga: r.harga, layan: r.pelayanan, text: r.komentar || '', t: new Date(r.created_at).getTime() });
CC.getReviews = async uid => {
  await CC.ready;
  if (CC.online) {
    if (!rvPromise) rvPromise = api('ulasan?select=id,umkm_id,nama,rasa,harga,pelayanan,komentar,created_at&order=created_at.desc&limit=1000').then(rows => rows.map(norm)).catch(e => { console.warn(e); rvPromise = null; return []; });
    const all = await rvPromise;
    return uid ? all.filter(r => r.u === uid) : all;
  }
  return CC.store.get(LRV, []).filter(r => !uid || r.u === uid).sort((a, b) => b.t - a.t);
};
CC.addReview = async d => {
  const tk = CC.store.get(TOK, {});
  if (CC.online) {
    const res = await api('rpc/tambah_ulasan', { method: 'POST', body: JSON.stringify({ p_umkm_id: d.u, p_nama: d.name, p_rasa: d.rasa, p_harga: d.harga, p_pelayanan: d.layan, p_komentar: d.text }) });
    tk[res.id] = res.token; rvPromise = null;
  } else {
    const l = CC.store.get(LRV, []), id = 'l' + Date.now();
    l.push({ ...d, id, t: Date.now() }); CC.store.set(LRV, l); tk[id] = 'local';
  }
  CC.store.set(TOK, tk);
};
CC.canDelete = id => !!CC.store.get(TOK, {})[id];
CC.deleteReview = async id => {
  const tk = CC.store.get(TOK, {});
  if (tk[id] === 'local') CC.store.set(LRV, CC.store.get(LRV, []).filter(r => r.id !== id));
  else if (CC.online) { const ok = await api('rpc/hapus_ulasan', { method: 'POST', body: JSON.stringify({ p_id: id, p_token: tk[id] }) }); if (!ok) throw new Error('gagal'); }
  delete tk[id]; CC.store.set(TOK, tk); rvPromise = null;
};
CC.rvStats = rs => { const m = {}; rs.forEach(r => { const s = m[r.u] ||= { n: 0, sum: 0, rasa: 0, harga: 0, layan: 0 }; s.n++; s.sum += (r.rasa + r.harga + r.layan) / 3; s.rasa += r.rasa; s.harga += r.harga; s.layan += r.layan; }); for (const k in m) { const s = m[k]; s.avg = s.sum / s.n; } return m; };
CC.reviewItem = (r, showUmkm = true) => {
  const u = CC.U.find(x => x.id === r.u);
  return `<article class="review"><div class="rh"><b>${esc(r.name)}</b><span class="small">${new Date(r.t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span></div>
  ${showUmkm && u ? `<a class="small" href="umkm.html#${esc(u.id)}">${esc(u.n)}</a>` : ''}
  <div class="tags"><span>Rasa ${r.rasa}/5</span><span>Harga ${r.harga}/5</span><span>Pelayanan ${r.layan}/5</span></div>
  ${r.text ? `<p>${esc(r.text)}</p>` : ''}
  ${CC.canDelete(r.id) ? `<button class="linkbtn" data-delrv="${esc(r.id)}">Hapus ulasanku</button>` : ''}</article>`;
};
CC.mountReviewForm = (el, { fixed, onDone }) => {
  const RT = [['rasa', 'Rasa'], ['harga', 'Harga'], ['layan', 'Pelayanan']], draft = { rasa: 0, harga: 0, layan: 0 };
  const saved = CC.store.get('cc-name', '');
  el.innerHTML = `<form class="box" novalidate><h3>Tulis ulasanmu</h3>
    <div class="field"><label for="rvName">Nama</label><input type="text" id="rvName" maxlength="40" placeholder="Nama atau inisial" value="${esc(saved)}" autocomplete="name"></div>
    ${fixed ? '' : `<div class="field"><label for="rvUmkm">UMKM yang kamu ulas</label><select id="rvUmkm"><option value="">Pilih UMKM</option>${CC.U.map(u => `<option value="${esc(u.id)}">${esc(u.n)}</option>`).join('')}</select></div>`}
    <div class="rates"></div>
    <div class="field"><label for="rvText">Komentar <span class="small">(boleh dikosongkan)</span></label><textarea id="rvText" maxlength="300" placeholder="Gimana rasanya? Worth it?"></textarea><span class="small" data-count>0 / 300</span></div>
    <p class="err" role="alert"></p>
    <button class="btn" type="submit">Kirim ulasan</button></form>`;
  const f = $('form', el), rates = $('.rates', f);
  const draw = () => rates.innerHTML = RT.map(([k, l]) => `<div class="rate"><span style="font-weight:600;font-size:14px">${l}</span><span class="st" role="radiogroup" aria-label="Nilai ${l}">${[1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" aria-checked="${draft[k] === n}" aria-label="${l} ${n} bintang" class="${draft[k] >= n ? 'on' : ''}" data-k="${k}" data-n="${n}">★</button>`).join('')}</span></div>`).join('');
  draw();
  rates.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; draft[b.dataset.k] = +b.dataset.n; draw(); $(`[data-k="${b.dataset.k}"][data-n="${b.dataset.n}"]`, f).focus(); });
  $('#rvText', f).addEventListener('input', e => $('[data-count]', f).textContent = e.target.value.length + ' / 300');
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const name = $('#rvName', f).value.trim(), u = fixed || $('#rvUmkm', f).value, err = $('.err', f), btn = $('button[type=submit]', f);
    err.textContent = !name ? 'Isi namamu dulu.' : !u ? 'Pilih UMKM yang kamu ulas.' : (!draft.rasa || !draft.harga || !draft.layan) ? 'Beri bintang untuk rasa, harga, dan pelayanan.' : '';
    if (err.textContent) return;
    btn.disabled = true; btn.textContent = 'Mengirim…';
    try {
      await CC.addReview({ u, name, rasa: draft.rasa, harga: draft.harga, layan: draft.layan, text: $('#rvText', f).value.trim() });
      CC.store.set('cc-name', name);
      Object.assign(draft, { rasa: 0, harga: 0, layan: 0 }); $('#rvText', f).value = ''; $('[data-count]', f).textContent = '0 / 300'; if (!fixed) $('#rvUmkm', f).value = ''; draw();
      CC.toast('Terima kasih! Ulasanmu sudah tampil.'); onDone && onDone();
    } catch (x) { err.textContent = 'Ulasan gagal terkirim. Periksa koneksi lalu coba lagi.'; console.warn(x); }
    btn.disabled = false; btn.textContent = 'Kirim ulasan';
  });
};
CC.summaryBars = (st, link = true) => CC.U.map(u => { const s = st[u.id]; return `<div class="bar">${link ? `<a href="umkm.html#${esc(u.id)}">${esc(u.n)}</a>` : `<span>${esc(u.n)}</span>`}<i><b style="width:${s ? s.avg / 5 * 100 : 0}%"></b></i><span>${s ? s.avg.toFixed(1) + ' (' + s.n + ')' : '–'}</span></div>`; }).join('');

/* ---------- foto usulan ---------- */
CC.shrinkImage = async (file, max = 1280) => {
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(file); });
  const r = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * r); c.height = Math.round(img.naturalHeight * r);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
  return await new Promise(ok => c.toBlob(ok, 'image/jpeg', .82));
};
CC.uploadFoto = async blob => {
  const name = 'usulan/' + new Date().toISOString().slice(0, 10) + '-' + Math.random().toString(36).slice(2, 10) + '.jpg';
  const r = await fetch(BASE + '/storage/v1/object/usulan-foto/' + name, { method: 'POST', headers: { apikey: KEY, ...AUTH, 'Content-Type': 'image/jpeg', 'x-upsert': 'false' }, body: blob });
  if (!r.ok) throw new Error(await r.text());
  return name; // disimpan sebagai path; foto bisa dilihat tim di Supabase → Storage → usulan-foto
};

/* ---------- usulan UMKM ---------- */
CC.addUsulan = async d => {
  await CC.ready;
  if (CC.online) { await api('usulan_umkm', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(d) }); return 'db'; }
  const l = CC.store.get('cc-usulan', []); l.push({ ...d, t: Date.now() }); CC.store.set('cc-usulan', l); return 'local';
};

/* ---------- favorit ---------- */
CC.favs = new Set(CC.store.get('cc-fav', []));
CC.toggleFav = id => {
  CC.favs.has(id) ? CC.favs.delete(id) : CC.favs.add(id);
  CC.store.set('cc-fav', [...CC.favs]);
  $$(`[data-fav="${id}"]`).forEach(b => { b.setAttribute('aria-pressed', CC.favs.has(id)); if (b.dataset.label) b.textContent = CC.favs.has(id) ? 'Tersimpan di favorit' : 'Simpan ke favorit'; });
  CC.toast(CC.favs.has(id) ? 'Disimpan ke favorit' : 'Dihapus dari favorit');
  document.dispatchEvent(new Event('cc:fav'));
};

/* ---------- kartu ---------- */
CC.card = (u, st = {}, extra = '') => {
  const s = CC.statusOf(u), r = st[u.id];
  return `<article class="card"><a class="pic" href="umkm.html#${esc(u.id)}" tabindex="-1" aria-hidden="true">${CC.photo(u)}<span class="status ${s.on ? 'on' : ''}">${s.txt}</span></a>
  <button class="fav" data-fav="${esc(u.id)}" aria-pressed="${CC.favs.has(u.id)}" aria-label="Simpan ${esc(u.n)} ke favorit">${HEART}</button>
  <div class="body"><span class="small">${CC.katLabel(u.k)} · ${esc(u.tag)}</span><h3><a href="umkm.html#${esc(u.id)}">${esc(u.n)}</a></h3>
  <div class="meta">${CC.stars(u.r)}${r ? `<span>${r.avg.toFixed(1)} · ${r.n} ulasan</span>` : '<span>Belum ada ulasan</span>'}</div>
  <div class="meta"><span>${esc(u.addr)}</span></div>
  <div class="foot"><span>${CC.minP(u) == null ? '<span class="price">Tanya harga</span>' : `mulai <span class="price">${CC.rp(CC.minP(u))}</span>`}${extra ? `<br><span class="small">${extra}</span>` : ''}</span><a class="btn sm" href="umkm.html#${esc(u.id)}">Lihat menu</a></div></div></article>`;
};

/* ---------- keranjang ---------- */
let cart = CC.store.get('cc-cart', {});
const saveCart = () => { CC.store.set('cc-cart', cart); renderCart(); };
CC.addCart = id => { if (!CC.byId[id]) return; if (CC.byId[id].p == null) return CC.toast('Harga belum tercatat. Tanyakan langsung ke penjual.'); cart[id] = (cart[id] || 0) + 1; saveCart(); CC.toast(CC.byId[id].n + ' masuk keranjang'); };
function renderCart() {
  if (!CC.byId) return;
  for (const k in cart) if (!CC.byId[k]) delete cart[k];
  const ids = Object.keys(cart), n = ids.reduce((a, k) => a + cart[k], 0), tot = ids.reduce((a, k) => a + cart[k] * CC.byId[k].p, 0);
  $$('[data-cart-count]').forEach(b => b.textContent = n);
  const body = $('#cartBody'), foot = $('#cartFoot'); if (!body) return;
  if (!ids.length) {
    body.innerHTML = `<div class="empty"><h3>Keranjang masih kosong</h3><p>Tekan tombol + di menu mana pun untuk menghitung jajanmu.</p><a class="btn sm" href="jelajah.html">Jelajah menu</a></div>`;
    foot.innerHTML = ''; return;
  }
  const people = Math.max(1, Math.min(50, +CC.store.get('cc-ppl', 1) || 1));
  body.innerHTML = CC.U.map(u => ({ u, ks: ids.filter(k => CC.byId[k].u === u) })).filter(g => g.ks.length).map(({ u, ks }) => {
    const sub = ks.reduce((a, k) => a + cart[k] * CC.byId[k].p, 0);
    const msg = 'Halo ' + u.n + ', saya mau pesan:\n' + ks.map(k => `${cart[k]}x ${CC.byId[k].n}`).join('\n') + '\nTotal kira-kira ' + CC.rp(sub) + '. Terima kasih!';
    return `<div class="cgrp"><div class="rate"><h3 style="font-size:17px">${esc(u.n)}</h3><span class="price">${CC.rp(sub)}</span></div>
    ${ks.map(k => `<div class="ci"><span>${esc(CC.byId[k].n)}<br><span class="small">${CC.rp(CC.byId[k].p)}${CC.byId[k].unit ? ' / ' + esc(CC.byId[k].unit) : ''}</span></span><span class="qty"><button data-dec="${esc(k)}" aria-label="Kurangi ${esc(CC.byId[k].n)}">−</button><b>${cart[k]}</b><button data-inc="${esc(k)}" aria-label="Tambah ${esc(CC.byId[k].n)}">+</button></span></div>`).join('')}
    ${u.tel ? `<a class="btn ghost sm" href="${CC.wa(u.tel)}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">Pesan lewat WhatsApp</a>` : `<span class="small">Belum ada nomor WhatsApp. Pesan langsung di tempat.</span>`}</div>`;
  }).join('');
  foot.innerHTML = `<div class="total"><span>Total</span><span>${CC.rp(tot)}</span></div>
    <div class="rate"><span style="font-weight:600;font-size:14px">Patungan berapa orang?</span><span class="qty"><button data-ppl="-1" aria-label="Kurangi orang">−</button><b id="ppl">${people}</b><button data-ppl="1" aria-label="Tambah orang">+</button></span></div>
    ${people > 1 ? `<div class="rate"><span>Per orang</span><b class="price">${CC.rp(Math.ceil(tot / people / 500) * 500)}</b></div>` : ''}
    <div class="acts"><button class="btn" data-copycart>Salin rincian</button><button class="btn ghost" data-clearcart>Kosongkan</button></div>`;
}
function cartText() {
  const ids = Object.keys(cart), tot = ids.reduce((a, k) => a + cart[k] * CC.byId[k].p, 0), p = Math.max(1, +CC.store.get('cc-ppl', 1) || 1);
  return 'Jajan CemalCemil\n' + ids.map(k => `${cart[k]}x ${CC.byId[k].n} (${CC.byId[k].u.n}) ${CC.rp(cart[k] * CC.byId[k].p)}`).join('\n') + `\nTotal ${CC.rp(tot)}` + (p > 1 ? `\nPatungan ${p} orang: ${CC.rp(Math.ceil(tot / p / 500) * 500)}/orang` : '');
}
let lastFocus = null;
CC.setDrawer = o => {
  const d = $('#drawer'); if (!d) return;
  if (o) lastFocus = document.activeElement;
  d.classList.toggle('open', o); $('#shade').classList.toggle('open', o); d.setAttribute('aria-hidden', !o);
  if (o) setTimeout(() => $('#closeCart').focus(), 50); else if (lastFocus) lastFocus.focus();
};

/* ---------- event global ---------- */
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-add],[data-fav],[data-inc],[data-dec],[data-delrv],[data-open-cart],[data-close-cart],[data-copycart],[data-clearcart],[data-ppl]');
  if (!t) return;
  const d = t.dataset;
  if (d.add !== undefined) { await CC.ready; CC.addCart(d.add); }
  else if (d.fav !== undefined) CC.toggleFav(d.fav);
  else if (d.inc !== undefined) { cart[d.inc]++; saveCart(); }
  else if (d.dec !== undefined) { if (--cart[d.dec] <= 0) delete cart[d.dec]; saveCart(); }
  else if (d.ppl !== undefined) { CC.store.set('cc-ppl', Math.max(1, Math.min(50, (+CC.store.get('cc-ppl', 1) || 1) + +d.ppl))); renderCart(); }
  else if (d.openCart !== undefined) CC.setDrawer(true);
  else if (d.closeCart !== undefined) CC.setDrawer(false);
  else if (d.copycart !== undefined) navigator.clipboard.writeText(cartText()).then(() => CC.toast('Rincian disalin. Tinggal tempel di grup.')).catch(() => CC.toast('Tidak bisa menyalin di sini.'));
  else if (d.clearcart !== undefined) { if (t.dataset.sure) { cart = {}; saveCart(); } else { t.dataset.sure = 1; t.textContent = 'Yakin? Tekan lagi'; } }
  else if (d.delrv !== undefined) {
    if (!t.dataset.sure) { t.dataset.sure = 1; t.textContent = 'Yakin hapus? Tekan lagi'; t.classList.add('warn'); return; }
    try { await CC.deleteReview(d.delrv); CC.toast('Ulasan dihapus.'); document.dispatchEvent(new Event('cc:reviews')); }
    catch (x) { CC.toast('Ulasan gagal dihapus. Coba lagi.'); }
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') CC.setDrawer(false); });
document.addEventListener('submit', e => { // pencarian di header/hero
  const f = e.target.closest('[data-search]'); if (!f) return;
  try { sessionStorage.setItem('cc-q', f.q.value); } catch (x) {}
});
document.addEventListener('click', e => { const a = e.target.closest('[data-q]'); if (a) try { sessionStorage.setItem('cc-q', a.dataset.q); } catch (x) {} });
})();
