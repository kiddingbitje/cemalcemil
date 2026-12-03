/* CemalCemil — skrip per halaman. Halaman ditentukan oleh <body data-page="...">. */
(() => {
const { $, $$, esc, rp } = CC;
const page = document.body.dataset.page;

/* ================= BERANDA ================= */
async function home({ U, ALL }) {
  const open = U.filter(CC.isOpen), ps = ALL.map(x => x.p).filter(p => p != null);
  $('#stats').innerHTML = [[U.length, 'UMKM lokal'], [ALL.length, 'Pilihan menu'], [Math.round(Math.min(...ps) / 1000) + 'rb–' + Math.round(Math.max(...ps) / 1000) + 'rb', 'Kisaran harga'], [open.length + ' / ' + U.length, 'Lagi buka sekarang']]
    .map(s => `<div class="stat"><b>${s[0]}</b><span>${s[1]}</span></div>`).join('');
  $('#liveDot').classList.toggle('off', !open.length);
  $('#liveText').textContent = open.length ? `${open.length} dari ${U.length} UMKM lagi buka sekarang` : `Semua UMKM tutup. Buka lagi ${CC.soonest(U)}`;
  for (const k of ['makanan', 'minuman']) $(`[data-count="${k}"]`).textContent = `${U.filter(u => u.k === k).length} UMKM · ${ALL.filter(x => x.u.k === k).length} menu`;
  $('[data-count="buka"]').textContent = open.length ? `${open.length} UMKM buka sekarang` : 'Semua sedang tutup';
  const draw = async (rs = null) => {
    if (!rs) { draw([]); rs = await CC.getReviews(); }
    const st = CC.rvStats(rs), first = !rs.length && !draw.done; draw.done = true;
    if (first && CC.online) { /* tampilkan kartu dulu, ulasan menyusul */ }
    $('#openGrid').innerHTML = open.length ? open.slice(0, 3).map(u => CC.card(u, st)).join('')
      : `<div class="empty" style="grid-column:1/-1"><h3>Semua UMKM sedang tutup</h3><p>Paling cepat buka lagi ${CC.soonest(U)}. Sambil menunggu, lihat menu dan siapkan pesananmu.</p><a class="btn sm" href="jelajah.html">Lihat semua UMKM</a></div>`;
    $('#topGrid').innerHTML = [...U].sort((a, b) => b.r - a.r || (st[b.id]?.avg || 0) - (st[a.id]?.avg || 0)).slice(0, 3).map(u => CC.card(u, st)).join('');
    if (first && CC.online) { $('#latest').innerHTML = '<p class="loading">Memuat ulasan…</p>'; return; }
    $('#latest').innerHTML = rs.length ? rs.slice(0, 3).map(r => CC.reviewItem(r)).join('')
      : `<div class="empty" style="grid-column:1/-1"><h3>Belum ada ulasan</h3><p>Jadi yang pertama memberi ulasan untuk UMKM di sekitar USU.</p><a class="btn sm" href="ulasan.html">Tulis ulasan</a></div>`;
  };
  draw(); document.addEventListener('cc:reviews', () => draw());
}

/* ================= JELAJAH ================= */
async function jelajah({ U, ALL }) {
  const S = { q: '', kat: 'semua', open: false, fav: false, budget: 25000, sort: 'rek', view: 'umkm' };
  let q = CC.param('q'); try { q = q || sessionStorage.getItem('cc-q'); sessionStorage.removeItem('cc-q'); } catch (e) {}
  if (q) S.q = q;
  const applyHash = () => {
    const h = location.hash.slice(1);
    if (h === 'makanan' || h === 'minuman') S.kat = h;
    if (h === 'buka') S.open = true;
    if (h === 'favorit') S.fav = true;
    if (h === 'menu') S.view = 'menu';
    if (h === 'hemat') { S.budget = 10000; S.view = 'menu'; S.sort = 'murah'; }
  };
  const kat = CC.param('kategori'); if (kat === 'makanan' || kat === 'minuman') S.kat = kat;
  applyHash();
  let st = {};
  const sync = () => {
    $('#q').value = S.q; $('#sort').value = S.sort; $('#budget').value = S.budget;
    $$('[data-kat]').forEach(b => b.setAttribute('aria-pressed', b.dataset.kat === S.kat));
    $('#fOpen').setAttribute('aria-pressed', S.open); $('#fFav').setAttribute('aria-pressed', S.fav);
    $('#vUmkm').setAttribute('aria-pressed', S.view === 'umkm'); $('#vMenu').setAttribute('aria-pressed', S.view === 'menu');
    $('#budgetOut').textContent = S.budget >= 25000 ? 'Bebas' : '≤ ' + rp(S.budget);
  };
  const isFiltered = () => S.q || S.kat !== 'semua' || S.open || S.fav || S.budget < 25000;
  function render() {
    sync();
    const qq = S.q.trim().toLowerCase();
    const items = ALL.filter(x => (S.kat === 'semua' || x.u.k === S.kat) && (!S.open || CC.isOpen(x.u)) && (!S.fav || CC.favs.has(x.u.id)) && (x.p == null ? S.budget >= 25000 : x.p <= S.budget)
      && (!qq || (x.n + ' ' + x.u.n + ' ' + x.g + ' ' + x.u.tag).toLowerCase().includes(qq)));
    const el = $('#results'); $('#reset').classList.toggle('hidden', !isFiltered());
    if (!items.length) {
      $('#resultInfo').textContent = 'Tidak ada hasil';
      el.innerHTML = `<div class="empty"><h3>Belum ada yang cocok</h3><p>${S.fav && !CC.favs.size ? 'Kamu belum punya favorit. Tekan ikon hati di kartu UMKM untuk menyimpannya.' : S.open ? 'Mungkin UMKM-nya sedang tutup. Coba matikan filter “Lagi buka”.' : 'Coba kata kunci lain atau naikkan budget.'}</p><button class="btn sm" data-reset>Hapus semua filter</button></div>`;
      return;
    }
    if (S.view === 'umkm') {
      const us = U.map(u => ({ u, its: items.filter(x => x.u === u) })).filter(o => o.its.length);
      const so = { rek: (a, b) => b.u.r - a.u.r || CC.isOpen(b.u) - CC.isOpen(a.u), murah: (a, b) => Math.min(...a.its.map(x => x.p ?? 1e9)) - Math.min(...b.its.map(x => x.p ?? 1e9)), mahal: (a, b) => Math.max(...b.its.map(x => x.p ?? -1)) - Math.max(...a.its.map(x => x.p ?? -1)), az: (a, b) => a.u.n.localeCompare(b.u.n) };
      us.sort(so[S.sort]);
      $('#resultInfo').textContent = `${us.length} UMKM · ${items.length} menu`;
      el.innerHTML = `<div class="grid">${us.map(({ u, its }) => CC.card(u, st, isFiltered() ? `${its.length} menu cocok` : `${its.length} menu`)).join('')}</div>`;
    } else {
      const so = { rek: (a, b) => b.u.r - a.u.r || a.p - b.p, murah: (a, b) => a.p - b.p, mahal: (a, b) => b.p - a.p, az: (a, b) => a.n.localeCompare(b.n) };
      items.sort(so[S.sort]);
      $('#resultInfo').textContent = `${items.length} menu`;
      el.innerHTML = `<div class="list">${items.map(x => `<div class="row"><div class="mini">${CC.art(x.u)}</div><div><h3>${esc(x.n)}</h3><a class="from" href="umkm.html#${esc(x.u.id)}">${esc(x.u.n)}${x.g ? ' · ' + esc(x.g) : ''}</a></div><span class="price">${CC.priceTxt(x.p)}${x.unit && x.p != null ? ' <span class="small">/ ' + esc(x.unit) + '</span>' : ''}</span>${x.p == null ? '<span></span>' : `<button class="add" data-add="${esc(x.id)}" aria-label="Tambah ${esc(x.n)} ke keranjang">+</button>`}</div>`).join('')}</div>`;
    }
  }
  const reset = () => { Object.assign(S, { q: '', kat: 'semua', open: false, fav: false, budget: 25000 }); render(); };
  $('#q').addEventListener('input', e => { S.q = e.target.value; render(); });
  $('#searchForm').addEventListener('submit', e => e.preventDefault());
  $('#sort').addEventListener('change', e => { S.sort = e.target.value; render(); });
  $('#budget').addEventListener('input', e => { S.budget = +e.target.value; render(); });
  $$('[data-kat]').forEach(b => b.addEventListener('click', () => { S.kat = b.dataset.kat; render(); }));
  $('#fOpen').addEventListener('click', () => { S.open = !S.open; render(); });
  $('#fFav').addEventListener('click', () => { S.fav = !S.fav; render(); });
  $('#vUmkm').addEventListener('click', () => { S.view = 'umkm'; render(); });
  $('#vMenu').addEventListener('click', () => { S.view = 'menu'; render(); });
  document.addEventListener('click', e => { if (e.target.closest('[data-reset]')) reset(); });
  $('#reset').addEventListener('click', reset);
  window.addEventListener('hashchange', () => { applyHash(); render(); });
  document.addEventListener('cc:fav', () => S.fav && render());
  render();
  st = CC.rvStats(await CC.getReviews()); render();
}

/* ================= DETAIL UMKM ================= */
async function umkm({ U }) {
  const root = $('#umkmRoot'); let drawRvRef = null;
  async function render() {
    const id = location.hash.slice(1) || CC.param('id');
    const u = U.find(x => x.id === id);
    if (!u) {
      document.title = 'UMKM tidak ditemukan — CemalCemil';
      root.innerHTML = `<div class="band"><div class="wrap"><div class="empty"><h3>UMKM tidak ditemukan</h3><p>Mungkin tautannya salah atau UMKM ini sudah tidak terdaftar.</p><a class="btn sm" href="jelajah.html">Lihat semua UMKM</a></div></div></div>`;
      return;
    }
    document.title = u.n + ' — CemalCemil';
    const s = CC.statusOf(u), cnt = u.menu.reduce((a, g) => a + g.i.length, 0);
    const others = [...U.filter(x => x !== u && x.k === u.k), ...U.filter(x => x !== u && x.k !== u.k)].slice(0, 3);
    root.innerHTML = `
    <section class="band tight"><div class="wrap">
      <nav class="crumbs" aria-label="Lokasi halaman"><a href="index.html">Beranda</a><span>›</span><a href="jelajah.html">Jelajah</a><span>›</span><a href="jelajah.html#${u.k}">${CC.katLabel(u.k)}</a><span>›</span><span aria-current="page">${esc(u.n)}</span></nav>
      <div class="dgrid">
        <div class="phwrap"><button class="ph" data-zoom="0" aria-label="Perbesar foto ${esc(u.n)}">${CC.photo(u)}</button>${u.gal && u.gal.length ? `<div class="thumbs">${u.gal.map((g, i) => `<button data-zoom="${i + 1}" aria-label="Foto ${i + 2} ${esc(u.n)}"><img src="${esc(g)}" alt="" loading="lazy" onerror="this.parentNode.remove()"></button>`).join('')}</div>` : ''}</div>
        <div class="box info">
          <div class="acts" style="justify-content:space-between;align-items:center"><span class="pill ${s.on ? 'on' : ''}">${s.txt}</span><span class="small">${CC.katLabel(u.k)} · ${esc(u.tag)}</span></div>
          <h1 style="font-size:clamp(30px,4vw,44px)">${esc(u.n)}</h1>
          <div class="meta" style="font-size:14px">${CC.stars(u.r)}${u.r ? '<span>rating tim CemalCemil</span>' : ''}<span id="rvMini"></span></div>
          <dl>
            <div><dt>Alamat</dt><dd>${esc(u.addr)}</dd></div>
            <div><dt>Jam buka</dt><dd>${esc(u.jam || 'Belum dicatat, tanyakan ke penjual')}</dd></div>
            ${u.tel ? `<div><dt>WhatsApp</dt><dd>${esc(u.tel)}</dd></div>` : ''}
            ${u.ig ? `<div><dt>Instagram</dt><dd>@${esc(u.ig)}</dd></div>` : ''}
            <div><dt>Harga</dt><dd>${CC.minP(u) == null ? 'Belum tercatat, tanyakan ke penjual' : CC.minP(u) === CC.maxP(u) ? rp(CC.minP(u)) : rp(CC.minP(u)) + ' – ' + rp(CC.maxP(u))}</dd></div>
            ${u.info && u.info.length ? `<div><dt>Info</dt><dd class="tags">${u.info.map(t => `<span>${esc(t)}</span>`).join('')}</dd></div>` : ''}
          </dl>
          <div class="acts">
            <a class="btn sm" href="${CC.maps(u)}" target="_blank" rel="noopener">Petunjuk arah</a>
            ${u.tel ? `<a class="btn ghost sm" href="${CC.wa(u.tel)}" target="_blank" rel="noopener">Chat WhatsApp</a>` : ''}
            ${u.ig ? `<a class="btn ghost sm" href="https://instagram.com/${encodeURIComponent(u.ig)}" target="_blank" rel="noopener">Instagram</a>` : ''}
            <button class="btn ghost sm" data-fav="${esc(u.id)}" data-label="1" aria-pressed="${CC.favs.has(u.id)}">${CC.favs.has(u.id) ? 'Tersimpan di favorit' : 'Simpan ke favorit'}</button>
            <button class="btn ghost sm" id="shareBtn">Salin tautan</button>
          </div>
        </div>
      </div>
    </div></section>
    <section class="band soft" id="menu"><div class="wrap">
      <div class="head"><div><h2>Daftar menu</h2><p class="sub">${cnt} menu. Tekan + untuk memasukkan ke keranjang dan menghitung total.</p></div>
        <input type="search" id="menuQ" placeholder="Cari di menu ${esc(u.n)}" aria-label="Cari menu" style="max-width:320px"></div>
      ${u.menu.length > 1 ? `<div class="seri" style="margin-bottom:16px">${u.menu.map((g, i) => `<a href="#seri-${i}" data-jump="seri-${i}">${esc(g.s || 'Menu')}</a>`).join('')}</div>` : ''}
      <div class="menu-cols" id="menuList">${u.menu.map((g, i) => `<div class="grp" id="seri-${i}"><h3>${esc(g.s || 'Menu')}</h3>${g.i.map(x => `<div class="mi" data-name="${esc(x[0].toLowerCase())}"><span>${esc(x[0])}</span><span class="price">${CC.priceTxt(x[1])}${x[2] && x[1] != null ? ' <span class="small">/ ' + esc(x[2]) + '</span>' : ''}</span>${x[1] == null ? '<span></span>' : `<button class="add" data-add="${esc(u.id + '|' + g.s + '|' + x[0])}" aria-label="Tambah ${esc(x[0])} ke keranjang">+</button>`}</div>`).join('')}</div>`).join('')}</div>
      <p class="empty hidden" id="menuEmpty">Menu tidak ditemukan.</p>
      <p class="small" style="margin-top:8px">Harga bisa berubah sewaktu-waktu. Pastikan lagi ke penjual sebelum memesan.</p>
    </div></section>
    <section class="band" id="ulasan"><div class="wrap">
      <div class="head"><div><h2>Ulasan ${esc(u.n)}</h2><p class="sub" id="rvSub">Memuat ulasan…</p></div></div>
      <div class="rv"><div id="rvForm"></div><div style="display:grid;gap:12px"><div class="box" id="rvScore"></div><div class="list" id="rvList"></div></div></div>
    </div></section>
    <section class="band soft"><div class="wrap"><div class="head"><h2>Coba juga</h2><a class="more" href="jelajah.html">Semua UMKM →</a></div><div class="grid" id="others"></div></div></section>`;
    $('#menuQ').addEventListener('input', e => {
      const q = e.target.value.trim().toLowerCase(); let any = false;
      $$('.grp').forEach(g => { let v = 0; $$('.mi', g).forEach(m => { const ok = !q || m.dataset.name.includes(q); m.classList.toggle('hidden', !ok); v += ok; }); g.classList.toggle('hidden', !v); any ||= !!v; });
      $('#menuEmpty').classList.toggle('hidden', any);
    });
    $$('[data-jump]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); document.getElementById(a.dataset.jump).scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
    $$('[data-zoom]', root).forEach(b => b.addEventListener('click', () => {
      const srcs = [u.img, ...(u.gal || [])].filter(Boolean); let i = +b.dataset.zoom;
      if (!srcs.length) return;
      let d = $('#lightbox');
      if (!d) { d = document.createElement('dialog'); d.id = 'lightbox'; d.className = 'lightbox'; document.body.appendChild(d); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-lbclose]')) d.close(); }); }
      const draw = () => { d.innerHTML = `<figure><img src="${esc(srcs[i])}" alt="Foto ${esc(u.n)}" data-alt="${esc(CC.altSrc(srcs[i]))}" onerror="if(this.dataset.alt){this.src=this.dataset.alt;this.dataset.alt=''}"><figcaption>${esc(u.n)} · ${i + 1} / ${srcs.length}</figcaption></figure><button class="x lbx" data-lbclose aria-label="Tutup">×</button>${srcs.length > 1 ? '<button class="lbn prev" aria-label="Foto sebelumnya">‹</button><button class="lbn next" aria-label="Foto berikutnya">›</button>' : ''}`;
        d.querySelector('.prev')?.addEventListener('click', () => { i = (i + srcs.length - 1) % srcs.length; draw(); });
        d.querySelector('.next')?.addEventListener('click', () => { i = (i + 1) % srcs.length; draw(); }); };
      draw(); d.showModal();
    }));
    $('#shareBtn').addEventListener('click', () => navigator.clipboard.writeText(location.href).then(() => CC.toast('Tautan disalin.')).catch(() => CC.toast('Tidak bisa menyalin di sini.')));
    CC.mountReviewForm($('#rvForm'), { fixed: u.id, onDone: () => document.dispatchEvent(new Event('cc:reviews')) });
    const drawRv = async () => {
      const rs = await CC.getReviews(u.id), stAll = CC.rvStats(await CC.getReviews()), s2 = CC.rvStats(rs)[u.id];
      $('#rvMini').textContent = s2 ? `${s2.avg.toFixed(1)} dari ${s2.n} ulasan` : 'Belum ada ulasan';
      $('#rvSub').textContent = s2 ? `${s2.n} ulasan dari pengunjung` : 'Belum ada ulasan. Jadilah yang pertama!';
      $('#rvScore').innerHTML = s2 ? `<div class="score"><b>${s2.avg.toFixed(1)}</b><div>${CC.stars(Math.round(s2.avg))}<div class="small">rata-rata dari ${s2.n} ulasan</div></div></div>
        <div class="sum">${[['Rasa', s2.rasa], ['Harga', s2.harga], ['Pelayanan', s2.layan]].map(([l, v]) => `<div class="bar"><span>${l}</span><i><b style="width:${v / s2.n / 5 * 100}%"></b></i><span>${(v / s2.n).toFixed(1)}</span></div>`).join('')}</div>`
        : `<p class="small">Skor rasa, harga, dan pelayanan akan muncul setelah ada ulasan.</p>`;
      $('#rvList').innerHTML = rs.map(r => CC.reviewItem(r, false)).join('');
      $('#others').innerHTML = others.map(x => CC.card(x, stAll)).join('');
    };
    drawRvRef = drawRv; drawRv();
    window.scrollTo(0, 0);
  }
  document.addEventListener('cc:reviews', () => drawRvRef && drawRvRef());
  window.addEventListener('hashchange', render);
  render();
}

/* ================= ACAK ================= */
function acak({ ALL }) {
  const S = { k: 'semua', open: false };
  const out = () => $('#rBudgetOut').textContent = '≤ ' + rp(+$('#rBudget').value);
  $('#rBudget').addEventListener('input', out); out();
  $$('[data-rk]').forEach(b => b.addEventListener('click', () => { S.k = b.dataset.rk; $$('[data-rk]').forEach(x => x.setAttribute('aria-pressed', x === b)); }));
  $('#rOpen').addEventListener('click', e => { S.open = !S.open; e.currentTarget.setAttribute('aria-pressed', S.open); });
  const show = x => `<div><div class="mini">${CC.art(x.u)}</div><p class="small">${esc(x.u.n)}</p><div class="big">${esc(x.n)}</div><p class="price" style="font-size:20px;margin:.4em 0 1em">${rp(x.p)}${x.unit ? ' / ' + esc(x.unit) : ''}</p>`;
  $('#rollBtn').addEventListener('click', () => {
    const pool = ALL.filter(x => (S.k === 'semua' || x.u.k === S.k) && (!S.open || CC.isOpen(x.u)) && x.p != null && x.p <= +$('#rBudget').value), box = $('#rollBox'), btn = $('#rollBtn');
    if (!pool.length) { box.innerHTML = `<div><div class="big" style="font-size:28px">Belum ada yang pas</div><p class="sub">${S.open ? 'Mungkin semua UMKM sedang tutup. Matikan “Yang lagi buka”.' : 'Naikkan budget-nya sedikit.'}</p></div>`; return; }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const done = () => { btn.disabled = false; btn.textContent = 'Acak lagi'; box.innerHTML = show(pick) + `<div class="acts" style="justify-content:center"><button class="btn" data-add="${esc(pick.id)}">Masukkan keranjang</button><a class="btn ghost" href="umkm.html#${esc(pick.u.id)}">Lihat UMKM</a></div></div>`; };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
    btn.disabled = true; let i = 0;
    const t = setInterval(() => { box.innerHTML = show(pool[Math.floor(Math.random() * pool.length)]) + '</div>'; if (++i > 12) { clearInterval(t); done(); } }, 70);
  });
}

/* ================= ULASAN ================= */
async function ulasan({ U }) {
  const sel = $('#rvFilter');
  sel.innerHTML = '<option value="">Semua UMKM</option>' + U.map(u => `<option value="${esc(u.id)}">${esc(u.n)}</option>`).join('');
  if (U.some(u => u.id === location.hash.slice(1))) sel.value = location.hash.slice(1);
  CC.mountReviewForm($('#rvForm'), { onDone: () => document.dispatchEvent(new Event('cc:reviews')) });
  let rs = [];
  const drawList = () => {
    const f = sel.value, so = $('#rvSort').value;
    const l = rs.filter(r => !f || r.u === f).sort(so === 'baru' ? (a, b) => b.t - a.t : so === 'tinggi' ? (a, b) => (b.rasa + b.harga + b.layan) - (a.rasa + a.harga + a.layan) : (a, b) => (a.rasa + a.harga + a.layan) - (b.rasa + b.harga + b.layan));
    $('#rvCount').textContent = l.length + ' ulasan';
    $('#rvList').innerHTML = l.length ? l.map(r => CC.reviewItem(r)).join('') : `<div class="empty"><h3>Belum ada ulasan${f ? ' untuk UMKM ini' : ''}</h3><p>Ulasanmu membantu teman lain memilih tempat makan.</p></div>`;
  };
  const load = async () => {
    rs = await CC.getReviews();
    const st = CC.rvStats(rs), all = rs.length ? rs.reduce((a, r) => a + (r.rasa + r.harga + r.layan) / 3, 0) / rs.length : 0;
    $('#rvScore').innerHTML = rs.length ? `<div class="score"><b>${all.toFixed(1)}</b><div>${CC.stars(Math.round(all))}<div class="small">rata-rata dari ${rs.length} ulasan</div></div></div>` : '<p class="small">Belum ada ulasan. Skor akan muncul setelah ulasan pertama masuk.</p>';
    $('#rvSum').innerHTML = CC.summaryBars(st);
    drawList();
  };
  sel.addEventListener('change', drawList); $('#rvSort').addEventListener('change', drawList);
  document.addEventListener('cc:reviews', load);
  load();
}

/* ================= TENTANG ================= */
function tentang() {
  const f = $('#usulForm'), pick = $('#u6'), list = $('#photoList'), photos = [];
  const drawPhotos = () => {
    list.innerHTML = photos.map((p, i) => `<figure><img src="${p.url}" alt="Foto usulan ${i + 1}"><button type="button" data-rm="${i}" aria-label="Hapus foto ${i + 1}">×</button><figcaption>${Math.round(p.blob.size / 1024)} KB</figcaption></figure>`).join('');
    $('.pick', f).classList.toggle('hidden', photos.length >= 3);
  };
  pick.addEventListener('change', async () => {
    const err = $('.err', f); err.textContent = '';
    for (const file of [...pick.files]) {
      if (photos.length >= 3) { err.textContent = 'Maksimal 3 foto.'; break; }
      if (!file.type.startsWith('image/')) { err.textContent = 'File harus berupa gambar.'; continue; }
      try { const blob = await CC.shrinkImage(file); photos.push({ blob, url: URL.createObjectURL(blob) }); }
      catch (e) { err.textContent = 'Foto tidak bisa dibaca. Coba foto lain (JPG atau PNG).'; }
    }
    pick.value = ''; drawPhotos();
  });
  list.addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; URL.revokeObjectURL(photos[+b.dataset.rm].url); photos.splice(+b.dataset.rm, 1); drawPhotos(); });
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const v = k => f.elements[k].value.trim(), err = $('.err', f), btn = $('button[type=submit]', f);
    err.textContent = !v('nama_umkm') ? 'Isi nama UMKM.' : !v('lokasi') ? 'Isi lokasinya supaya kami bisa mengecek.' : '';
    if (err.textContent) return;
    btn.disabled = true; btn.textContent = 'Mengirim…';
    try {
      const foto = [];
      if (CC.online) for (let i = 0; i < photos.length; i++) { btn.textContent = `Mengunggah foto ${i + 1} dari ${photos.length}…`; foto.push(await CC.uploadFoto(photos[i].blob)); }
      btn.textContent = 'Mengirim…';
      const where = await CC.addUsulan({ nama_umkm: v('nama_umkm'), lokasi: v('lokasi'), jam_buka: v('jam_buka'), menu: v('menu'), kontak: v('kontak'), foto });
      f.reset(); photos.splice(0).forEach(p => URL.revokeObjectURL(p.url)); drawPhotos(); $('#usulDone').classList.remove('hidden');
      $('#usulDone').textContent = where === 'db' ? 'Terima kasih! Usulanmu sudah masuk dan akan dicek Kelompok 1.' : 'Terima kasih! (Mode demo: database belum terhubung, jadi usulan hanya tersimpan di perangkat ini dan foto tidak diunggah.)';
    } catch (x) { err.textContent = 'Usulan gagal terkirim. Coba lagi sebentar.'; }
    btn.disabled = false; btn.textContent = 'Kirim usulan';
  });
}

const PAGES = { home, jelajah, umkm, acak, ulasan, tentang };
CC.ready.then(d => PAGES[page] && PAGES[page](d));
})();
