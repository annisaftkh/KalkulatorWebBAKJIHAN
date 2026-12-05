'use strict';
const EPS = 1e-9;
const DEFAULT = {
  produk: [
    { nama: 'Tahu isi sayur', harga: 5000, tepung: 0.06, batas: 20, r2: 0.03 },
    { nama: 'Bakwan', harga: 5000, tepung: 0.10, batas: 10, r2: 0.04 },
    { nama: 'Molen pisang', harga: 5000, tepung: 0.09, batas: 9, r2: 0.05 },
    { nama: 'Molen cokelat', harga: 5000, tepung: 0.09, batas: 9, r2: 0.06 }
  ],
  tepung: 5
};

/* ---------- Solver simpleks (maksimum, semua kendala ≤, b ≥ 0) ---------- */
function simpleks(c, A, b) {
  const n = c.length, m = A.length, W = n + m;
  const T = A.map((row, i) => [...row, ...Array.from({ length: m }, (_, k) => (k === i ? 1 : 0)), b[i]]);
  const cj = [...c, ...Array(m).fill(0)];
  const basis = Array.from({ length: m }, (_, i) => n + i);
  const iterasi = [];
  const hitung = () => {
    const zj = Array(W + 1).fill(0);
    for (let j = 0; j <= W; j++) for (let i = 0; i < m; i++) zj[j] += cj[basis[i]] * T[i][j];
    return { zj, cz: cj.map((v, j) => v - zj[j]), Z: zj[W] };
  };
  for (let guard = 0; guard < 500; guard++) {
    const { cz, Z } = hitung();
    let e = -1, best = EPS;
    for (let j = 0; j < W; j++) if (cz[j] > best + EPS) { best = cz[j]; e = j; }
    if (e < 0) {
      const x = Array(n).fill(0), s = Array(m).fill(0);
      basis.forEach((bj, i) => { if (bj < n) x[bj] = T[i][W]; else s[bj - n] = T[i][W]; });
      return { status: 'optimal', x, slack: s, Z, harga: cz.slice(n, W).map(v => Math.max(0, -v)), T, basis, cz, iterasi };
    }
    let l = -1, minR = Infinity;
    for (let i = 0; i < m; i++) if (T[i][e] > EPS) { const r = T[i][W] / T[i][e]; if (r < minR - EPS) { minR = r; l = i; } }
    if (l < 0) return { status: 'unbounded' };
    iterasi.push({ masuk: e, keluar: basis[l], Z: Z + best * minR });
    const p = T[l][e];
    T[l] = T[l].map(v => v / p);
    for (let i = 0; i < m; i++) if (i !== l) { const f = T[i][e]; if (Math.abs(f) > 0) T[i] = T[i].map((v, k) => v - f * T[l][k]); }
    basis[l] = e;
  }
  return { status: 'gagal' };
}

/* ---------- Pembentukan model dari formulir ---------- */
function bangunModel(d) {
  const n = d.produk.length, A = [], b = [], label = [], satuan = [];
  A.push(d.produk.map(p => p.tepung)); b.push(d.tepung); label.push('Tepung'); satuan.push('kg');
  d.produk.forEach((p, i) => {
    if (p.batas !== null) { A.push(d.produk.map((_, k) => (k === i ? 1 : 0))); b.push(p.batas); label.push('Batas ' + p.nama); satuan.push('paket'); }
  });
  if (d.r2 && d.r2.tersedia !== null) { A.push(d.produk.map(p => p.r2)); b.push(d.r2.tersedia); label.push(d.r2.nama); satuan.push(''); }
  return { c: d.produk.map(p => p.harga), A, b, label, satuan, n };
}

/* ---------- Tampilan ---------- */
const rp = v => 'Rp' + Math.round(v).toLocaleString('id-ID');
const num = (v, k = 2) => (Math.abs(v) < 1e-7 ? 0 : v).toLocaleString('id-ID', { maximumFractionDigits: k });
const sub = i => 'x' + String.fromCharCode(8320 + i + 1);
const $ = id => document.getElementById(id);

function isiFormulir(d) {
  $('baris-produk').innerHTML = d.produk.map((p, i) => `<tr>
    <td>${sub(i)}</td>
    <td><input data-f="nama" value="${p.nama}" aria-label="Nama produk ${i + 1}"></td>
    <td><input data-f="harga" type="number" min="0" step="any" value="${p.harga}" aria-label="Harga produk ${i + 1}"></td>
    <td><input data-f="tepung" type="number" min="0" step="any" value="${p.tepung}" aria-label="Tepung per paket produk ${i + 1}"></td>
    <td><input data-f="batas" type="number" min="0" step="any" value="${p.batas ?? ''}" aria-label="Batas produksi produk ${i + 1}"></td>
    <td><input data-f="r2" type="number" min="0" step="any" value="${p.r2 ?? ''}" aria-label="Sumber daya tambahan produk ${i + 1}"></td></tr>`).join('');
  $('tepung').value = d.tepung; $('r2-tersedia').value = ''; $('nama-r2').value = 'Gas (kg)';
}

function bacaFormulir() {
  const rows = [...$('baris-produk').rows];
  const val = (r, f) => { const v = r.querySelector(`[data-f="${f}"]`).value.trim(); return v === '' ? null : Number(v); };
  const produk = rows.map((r, i) => ({
    nama: r.querySelector('[data-f="nama"]').value.trim() || 'Produk ' + (i + 1),
    harga: val(r, 'harga'), tepung: val(r, 'tepung'), batas: val(r, 'batas'), r2: val(r, 'r2')
  }));
  const tepung = $('tepung').value.trim() === '' ? null : Number($('tepung').value);
  const r2t = $('r2-tersedia').value.trim();
  const r2 = r2t === '' ? null : { nama: $('nama-r2').value.trim() || 'Sumber daya tambahan', tersedia: Number(r2t) };
  if (tepung === null || !(tepung >= 0)) throw new Error('Isi tepung tersedia dengan angka ≥ 0.');
  produk.forEach(p => {
    if (p.harga === null || !(p.harga >= 0)) throw new Error(`Harga "${p.nama}" harus berupa angka ≥ 0.`);
    if (p.tepung === null || !(p.tepung >= 0)) throw new Error(`Tepung per paket "${p.nama}" harus berupa angka ≥ 0.`);
    if (p.batas !== null && !(p.batas >= 0)) throw new Error(`Batas produksi "${p.nama}" harus ≥ 0 atau dikosongkan.`);
  });
  if (r2) {
    if (!(r2.tersedia >= 0)) throw new Error('Ketersediaan sumber daya tambahan harus ≥ 0.');
    produk.forEach(p => { if (p.r2 === null || !(p.r2 >= 0)) throw new Error(`Isi pemakaian ${r2.nama} untuk "${p.nama}" (angka ≥ 0).`); });
  }
  return { produk, tepung, r2 };
}

function tabel(el, head, rows, opt = {}) {
  el.innerHTML = '<thead><tr>' + head.map((h, i) => `<th class="${i && !opt.left ? 'num' : ''}">${h}</th>`).join('') + '</tr></thead><tbody>' +
    rows.map(r => `<tr class="${r.hl ? 'hl' : ''}">` + r.c.map((v, i) => `<td class="${i && !opt.left ? 'num' : ''}">${v}</td>`).join('') + '</tr>').join('') + '</tbody>';
}

function tampilkan(d, model, res) {
  const names = d.produk.map(p => p.nama), n = model.n, m = model.A.length;
  const total = res.x.reduce((a, v) => a + v, 0);
  $('out-z').textContent = rp(res.Z); $('out-total').textContent = num(total); $('out-iter').textContent = res.iterasi.length;

  tabel($('tabel-solusi'), ['Variabel', 'Produk', 'Produksi (paket)', 'Batas', 'Pendapatan'],
    res.x.map((v, i) => ({ c: [sub(i), names[i], num(v), d.produk[i].batas === null ? '–' : num(d.produk[i].batas), rp(v * d.produk[i].harga)] }))
      .concat([{ hl: true, c: ['Z', 'Total', num(total), '', rp(res.Z)] }]));

  tabel($('tabel-kendala'), ['Kendala', 'Tersedia', 'Terpakai', 'Slack (sisa)', 'Status', 'Harga bayangan'],
    model.A.map((row, k) => {
      const pakai = row.reduce((a, v, j) => a + v * res.x[j], 0), aktif = res.slack[k] < 1e-7;
      return { c: [model.label[k], num(model.b[k]) + ' ' + model.satuan[k], num(pakai, 3), num(res.slack[k], 3),
        `<span class="tag ${aktif ? 'aktif' : 'longgar'}">${aktif ? 'Aktif' : 'Tidak aktif'}</span>`, rp(res.harga[k])] };
    }));

  const nm = j => (j < n ? sub(j) : 'S' + String.fromCharCode(8320 + j - n + 1));
  tabel($('tabel-iterasi'), ['Iterasi', 'Variabel masuk', 'Variabel keluar', 'Z (Rp)'],
    [{ c: ['Awal', '–', '–', '0'] }].concat(res.iterasi.map((t, i) => ({ c: [i + 1, nm(t.masuk), nm(t.keluar), Math.round(t.Z).toLocaleString('id-ID')] }))));

  const head = ['Basis', ...Array.from({ length: n + m }, (_, j) => nm(j)), 'RHS'];
  const body = res.T.map((row, i) => ({ c: [nm(res.basis[i]), ...row.map(v => num(v, 3))] }));
  body.push({ hl: true, c: ['Cj−Zj', ...res.cz.map(v => num(v, 1)), ''] });
  tabel($('tabel-akhir'), head, body);
  gambar(names, res.x, d.produk.map(p => p.batas));
}

function gambar(names, x, batas) {
  const cv = $('grafik'), dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = 260;
  cv.width = W * dpr; cv.height = H * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, W, H);
  const max = Math.max(1, ...x, ...batas.map(v => v ?? 0)) * 1.15, base = H - 40, top = 28, bw = Math.min(70, W / names.length / 2.4);
  g.font = '13px Calibri, Arial, sans-serif'; g.textAlign = 'center';
  g.fillStyle = '#17305c'; g.fillText('Produksi optimal (batang) dan batas produksi (garis putus-putus)', W / 2, 14);
  names.forEach((nm, i) => {
    const cx = (i + 0.5) * W / names.length, h = (x[i] / max) * (base - top);
    g.fillStyle = '#2f5fb3'; g.fillRect(cx - bw / 2, base - h, bw, h);
    g.fillStyle = '#1b2a41'; g.fillText(num(x[i]), cx, base - h - 6); g.fillText(nm, cx, base + 20);
    if (batas[i] !== null) {
      const y = base - (batas[i] / max) * (base - top);
      g.strokeStyle = '#d99a00'; g.lineWidth = 2; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(cx - bw, y); g.lineTo(cx + bw, y); g.stroke(); g.setLineDash([]);
    }
  });
  g.strokeStyle = '#6b7a90'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, base); g.lineTo(W, base); g.stroke();
}

function hitung() {
  const pesan = $('pesan'); pesan.textContent = '';
  try {
    const d = bacaFormulir(), model = bangunModel(d), res = simpleks(model.c, model.A, model.b);
    if (res.status === 'unbounded') throw new Error('Solusi tidak terbatas: beri batas produksi atau tepung agar model punya maksimum.');
    if (res.status !== 'optimal') throw new Error('Perhitungan tidak selesai. Periksa kembali data masukan.');
    $('hasil').classList.remove('hidden'); tampilkan(d, model, res);
    $('hasil').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) { pesan.textContent = e.message; }
}

if (typeof document !== 'undefined') {
  isiFormulir(DEFAULT);
  $('btn-hitung').addEventListener('click', hitung);
  $('btn-reset').addEventListener('click', () => { isiFormulir(DEFAULT); $('pesan').textContent = ''; $('hasil').classList.add('hidden'); });
  window.addEventListener('resize', () => { if (!$('hasil').classList.contains('hidden')) hitung(); });
}
if (typeof module !== 'undefined') module.exports = { simpleks, bangunModel, DEFAULT };
