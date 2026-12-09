import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let user = null;
let animals = [];
let sales = [];
let filter = 'activo';
const picked = { front: null, left: null, right: null };
const urlCache = new Map();

/* ---------- utilidades ---------- */
function msg(text, err = false) {
  $('msg').innerHTML = text ? `<div class="msg ${err ? 'err' : ''}">${esc(text)}</div>` : '';
  if (text && !err) setTimeout(() => ($('msg').innerHTML = ''), 4000);
}

async function resizeImage(file, max = 1280, quality = 0.82) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob(res, 'image/jpeg', quality));
}

async function signedUrl(bucket, path) {
  if (!path) return null;
  const key = bucket + '/' + path;
  if (urlCache.has(key)) return urlCache.get(key);
  const { data } = await sb.storage.from(bucket).createSignedUrl(path, 3600);
  const url = data?.signedUrl ?? null;
  urlCache.set(key, url);
  return url;
}

/* ---------- autenticación ---------- */
async function showAuth(session) {
  user = session?.user ?? null;
  $('view-login').classList.toggle('hidden', !!user);
  $('view-app').classList.toggle('hidden', !user);
  $('btn-logout').classList.toggle('hidden', !user);
  if (user) await refresh();
}

$('btn-login').onclick = async () => {
  const { error } = await sb.auth.signInWithPassword({ email: $('email').value, password: $('password').value });
  if (error) msg(error.message, true);
};
$('btn-signup').onclick = async () => {
  const { error } = await sb.auth.signUp({ email: $('email').value, password: $('password').value });
  if (error) msg(error.message, true);
  else msg('Cuenta creada. Si Supabase pide confirmar el correo, revisa tu bandeja.');
};
$('btn-logout').onclick = () => sb.auth.signOut();
sb.auth.onAuthStateChange((_e, session) => showAuth(session));

/* ---------- datos ---------- */
async function refresh() {
  const [a, s] = await Promise.all([
    sb.from('animals').select('*').order('name'),
    sb.from('sales').select('*').order('sale_date', { ascending: false }),
  ]);
  if (a.error || s.error) return msg((a.error || s.error).message, true);
  animals = a.data;
  sales = s.data;
  $('n-active').textContent = animals.filter((x) => x.status === 'activo').length;
  $('n-sold').textContent = animals.filter((x) => x.status === 'vendido').length;
  renderList();
  renderSellList();
  renderSales();
}

/* ---------- pestañas ---------- */
document.querySelectorAll('nav button').forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll('nav button').forEach((x) => { x.classList.remove('active'); x.classList.add('sec'); });
    b.classList.add('active'); b.classList.remove('sec');
    ['animals', 'add', 'sell', 'sales'].forEach((t) => $('tab-' + t).classList.toggle('hidden', t !== b.dataset.tab));
  };
});

/* ---------- lista de animales ---------- */
$('search').oninput = renderList;
['activo', 'vendido'].forEach((f) => {
  $('f-' + f).onclick = () => {
    filter = f;
    $('f-activo').classList.toggle('active', f === 'activo');
    $('f-vendido').classList.toggle('active', f === 'vendido');
    renderList();
  };
});

async function renderList() {
  const q = $('search').value.trim().toLowerCase();
  const items = animals.filter((a) => a.status === filter && a.name.toLowerCase().includes(q));
  if (!items.length) { $('list').innerHTML = '<p style="color:#777">Sin animales.</p>'; return; }
  const html = await Promise.all(items.map(async (a) => {
    const [f, l, r] = await Promise.all([
      signedUrl('animal-photos', a.photo_front), signedUrl('animal-photos', a.photo_left), signedUrl('animal-photos', a.photo_right),
    ]);
    const img = (u) => (u ? `<img src="${esc(u)}" loading="lazy" data-full="${esc(u)}">` : '<img alt="">');
    return `<div class="card">
      <div class="row"><b>${esc(a.name)}</b><span class="tag ${a.status === 'vendido' ? 'v' : ''}">${a.status}</span></div>
      <div class="photos">${img(f)}${img(l)}${img(r)}</div>
      ${a.status === 'activo' ? `<button class="danger" style="margin-top:8px" data-del="${a.id}">Eliminar</button>` : ''}
    </div>`;
  }));
  $('list').innerHTML = html.join('');
  $('list').querySelectorAll('img[data-full]').forEach((i) => (i.onclick = () => openViewer(i.dataset.full)));
  $('list').querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => deleteAnimal(b.dataset.del)));
}

function openViewer(url) {
  $('viewer').querySelector('img').src = url;
  $('viewer').classList.remove('hidden');
}
$('viewer').onclick = () => $('viewer').classList.add('hidden');

async function deleteAnimal(id) {
  const a = animals.find((x) => x.id === id);
  if (!confirm(`¿Eliminar a ${a.name}? Esto borra también sus fotos.`)) return;
  const paths = [a.photo_front, a.photo_left, a.photo_right].filter(Boolean);
  if (paths.length) await sb.storage.from('animal-photos').remove(paths);
  const { error } = await sb.from('animals').delete().eq('id', id);
  if (error) return msg(error.message, true);
  await refresh();
}

/* ---------- agregar animal ---------- */
document.querySelectorAll('.pick').forEach((p) => {
  const input = p.querySelector('input');
  input.onchange = () => {
    const file = input.files[0];
    if (!file) return;
    picked[p.dataset.key] = file;
    p.querySelector('img')?.remove();
    const img = document.createElement('img');
    img.src = URL.createObjectURL(file);
    p.appendChild(img);
  };
});

$('btn-save-animal').onclick = async () => {
  const name = $('a-name').value.trim();
  if (!name) return msg('Escribe el nombre del animal.', true);
  if (!picked.front || !picked.left || !picked.right) return msg('Faltan fotos: frente, izquierda y derecha.', true);
  const btn = $('btn-save-animal');
  btn.disabled = true; btn.textContent = 'Guardando...';
  try {
    const { data: row, error } = await sb.from('animals').insert({ name }).select().single();
    if (error) throw error;
    const paths = {};
    for (const key of ['front', 'left', 'right']) {
      const blob = await resizeImage(picked[key]);
      const path = `${user.id}/${row.id}/${key}.jpg`;
      const up = await sb.storage.from('animal-photos').upload(path, blob, { contentType: 'image/jpeg', upsert: true });
      if (up.error) throw up.error;
      paths['photo_' + key] = path;
    }
    const upd = await sb.from('animals').update(paths).eq('id', row.id);
    if (upd.error) throw upd.error;
    $('a-name').value = '';
    Object.keys(picked).forEach((k) => (picked[k] = null));
    document.querySelectorAll('.pick img').forEach((i) => i.remove());
    document.querySelectorAll('.pick input').forEach((i) => (i.value = ''));
    msg(`${name} guardado.`);
    await refresh();
  } catch (e) {
    msg('Error: ' + e.message, true);
  } finally {
    btn.disabled = false; btn.textContent = 'Guardar animal';
  }
};

/* ---------- vender ---------- */
$('s-date').value = new Date().toISOString().slice(0, 10);

function renderSellList() {
  const active = animals.filter((a) => a.status === 'activo');
  $('sell-list').innerHTML = active.length
    ? active.map((a) => `<label class="chk"><input type="checkbox" value="${a.id}"> ${esc(a.name)}</label>`).join('')
    : '<p style="color:#777">No hay animales activos.</p>';
}

async function uploadDoc(file, saleId, label) {
  if (!file) return null;
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase();
  const path = `${user.id}/${saleId}/${label}.${ext}`;
  const { error } = await sb.storage.from('sale-docs').upload(path, file, { upsert: true, contentType: file.type });
  if (error) throw error;
  return path;
}

$('btn-sell').onclick = async () => {
  const ids = [...$('sell-list').querySelectorAll('input:checked')].map((i) => i.value);
  if (!ids.length) return msg('Selecciona al menos un animal.', true);
  const guide = $('s-guide').files[0];
  const receipt = $('s-receipt').files[0];
  if (!guide || !receipt) return msg('Adjunta la guía y el recibo.', true);
  if (!confirm(`¿Registrar la venta de ${ids.length} animal(es)?`)) return;
  const btn = $('btn-sell'); btn.disabled = true; btn.textContent = 'Registrando...';
  try {
    const { data: sale, error } = await sb.from('sales').insert({
      sale_date: $('s-date').value, buyer: $('s-buyer').value.trim() || null, notes: $('s-notes').value.trim() || null,
    }).select().single();
    if (error) throw error;
    const guide_path = await uploadDoc(guide, sale.id, 'guia');
    const receipt_path = await uploadDoc(receipt, sale.id, 'recibo');
    const u1 = await sb.from('sales').update({ guide_path, receipt_path }).eq('id', sale.id);
    if (u1.error) throw u1.error;
    const u2 = await sb.from('animals').update({ status: 'vendido', sale_id: sale.id }).in('id', ids);
    if (u2.error) throw u2.error;
    ['s-buyer', 's-notes', 's-guide', 's-receipt'].forEach((i) => ($(i).value = ''));
    msg('Venta registrada.');
    await refresh();
  } catch (e) {
    msg('Error: ' + e.message, true);
  } finally {
    btn.disabled = false; btn.textContent = 'Registrar venta';
  }
};

/* ---------- historial de ventas ---------- */
async function renderSales() {
  if (!sales.length) { $('sales-list').innerHTML = '<p style="color:#777">Aún no hay ventas.</p>'; return; }
  const html = await Promise.all(sales.map(async (s) => {
    const names = animals.filter((a) => a.sale_id === s.id).map((a) => esc(a.name));
    const [g, r] = await Promise.all([signedUrl('sale-docs', s.guide_path), signedUrl('sale-docs', s.receipt_path)]);
    return `<div class="card">
      <div class="row"><b>${esc(s.sale_date)}</b><span class="tag v">${names.length} animal(es)</span></div>
      <div>${names.join(', ') || '—'}</div>
      ${s.buyer ? `<div style="color:#777">Comprador: ${esc(s.buyer)}</div>` : ''}
      ${s.notes ? `<div style="color:#777">${esc(s.notes)}</div>` : ''}
      <div class="row" style="margin-top:8px;justify-content:flex-start">
        ${g ? `<a class="btn" href="${esc(g)}" target="_blank" rel="noopener">Ver guía</a>` : ''}
        ${r ? `<a class="btn" href="${esc(r)}" target="_blank" rel="noopener">Ver recibo</a>` : ''}
      </div>
    </div>`;
  }));
  $('sales-list').innerHTML = html.join('');
}

/* ---------- arranque ---------- */
sb.auth.getSession().then(({ data }) => showAuth(data.session));
