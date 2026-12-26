/* Popup rincian titik peta — satu tata letak untuk semua peta MATA (Sistem, Kinerja, Lisdes, Profil).
   mapPop({ accent, img, kicker, title, sub, status:{label,color}, rows:[{k, v, unit, raw, color, hi, wrap}], note, action })
   kicker/sub/note/action/raw-v diterima sebagai HTML yang sudah di-escape oleh pemanggil; title, k, v (non-raw), unit di-escape di sini. */
const mpEsc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function mapPop(o) {
  const row = r => `<div class="mpop-row${r.hi ? ' hi' : ''}"><dt>${mpEsc(r.k)}</dt><dd${r.wrap ? ' class="wrap"' : ''}${r.color ? ` style="--val:${r.color}"` : ''}>${r.raw ? r.v : mpEsc(r.v)}${r.unit ? `<small>${mpEsc(r.unit)}</small>` : ''}</dd></div>`;
  const rows = (o.rows || []).filter(Boolean);
  return `<div class="mpop${o.img ? ' has-img' : ''}" style="--acc:${o.accent || 'var(--primary)'}">${o.img ? `<img src="${mpEsc(o.img)}" alt="" loading="lazy" onerror="this.parentNode.classList.remove('has-img');this.remove()">` : ''}
    <div class="mpop-head">${o.kicker ? `<span class="mpop-kicker">${o.kicker}</span>` : ''}<b class="mpop-title">${mpEsc(o.title)}</b>${o.sub ? `<span class="mpop-sub">${o.sub}</span>` : ''}</div>
    ${o.status ? `<span class="mpop-status" style="--sc:${o.status.color || 'var(--acc)'}"><i></i>${mpEsc(o.status.label)}</span>` : ''}
    ${rows.length ? `<dl class="mpop-rows">${rows.map(row).join('')}</dl>` : ''}
    ${o.note ? `<p class="mpop-note">${o.note}</p>` : ''}
    ${o.action ? `<div class="mpop-foot">${o.action}</div>` : ''}</div>`;
}
/* HP: jarak geser-otomatis lebih kecil agar popup selebar peta tetap masuk utuh */
const MPOP_OPT = { maxWidth: 340, minWidth: 248, className: 'mpop-popup', autoPanPadding: (window.matchMedia && window.matchMedia('(max-width: 640px)').matches) ? [6, 6] : [28, 28] };
/* Nilai pecahan "a / b" dengan pemisah halus */
const mpPair = (a, b) => `${a}<span class="sep">/</span>${b}`;
