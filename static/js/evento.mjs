// Lo que comparten scripts/eventos.mjs (Node, al publicar) y static/js/blog.js (navegador, al
// abrir la página): qué es un evento válido y cómo se dibuja su tarjeta. Una sola plantilla,
// así el HTML del build y el que se dibuja con eventos.json nunca se desfasan.
export const PREFIX = 'https://www.tuboleta.com/es/eventos/';
export const CITIES = { bogota: 'Bogotá', medellin: 'Medellín', cartagena: 'Cartagena' };
const FORMA = /^\d{4}-\d{2}-\d{2}$/;
// AAAA-MM-DD que existe en el calendario (2027-02-30 no)
export const FECHA = {
  test: (d) => {
    if (typeof d !== 'string' || !FORMA.test(d)) return false;
    const t = Date.parse(`${d}T12:00:00Z`);
    return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d;
  },
};
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Tuboleta también vende cosas que no son planes
const NO_ES_PLAN = /^(parqueadero|abonos?)\b/i;

// Las mismas reglas para lo recién leído y para lo que vuelve del eventos.json publicado
export const valid = (e) => Boolean(e) && typeof e.url === 'string' && e.url.startsWith(PREFIX)
  && FECHA.test(e.inicio) && FECHA.test(e.fin) && Object.values(CITIES).includes(e.ciudad)
  && typeof e.nombre === 'string' && e.nombre.length > 0 && e.nombre.length <= 120
  && !NO_ES_PLAN.test(e.nombre);

function cuando({ inicio, fin }) {
  const [a, b] = [inicio, fin].map((d) => new Date(`${d}T12:00:00Z`));
  const d = (x) => x.getUTCDate();
  const m = (x) => MES[x.getUTCMonth()];
  const y = (x) => x.getUTCFullYear();
  if (inicio === fin) return { meta: `${d(a)} ${m(a)} ${y(a)}`, big: d(a), mes: m(a), small: `${DIA[a.getUTCDay()]} · ${y(a)}` };
  if (m(a) === m(b) && y(a) === y(b)) return { meta: `${d(a)}–${d(b)} ${m(a)} ${y(a)}`, big: `${d(a)}–${d(b)}`, mes: m(a), small: y(a) };
  return { meta: `${d(a)} ${m(a)} – ${d(b)} ${m(b)} ${y(b)}`, big: d(a), mes: m(a), small: y(a) };
}

// data-auto marca las tarjetas que salen de eventos.json (las curadas a mano no la llevan)
export function article(e) {
  const w = cuando(e);
  const c = esc(e.ciudad);
  return `        <article class="blog-post" data-auto data-city="${c}" data-kind="evento" data-date="${e.inicio}" data-end="${e.fin}">
          <div class="blog-date" aria-hidden="true"><b>${w.big}</b><span>${w.mes}</span><small>${w.small}</small></div>
          <div class="blog-post__img">
          </div>
          <div class="blog-post__body">
            <div class="blog-meta"><span class="blog-chip">Evento</span><span>${c} · ${w.meta}</span></div>
            <h2 class="blog-post__title"><a href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${esc(e.nombre)}</a></h2>
            <p class="blog-post__text">Fechas, boletas y detalles en Tuboleta.</p>
            <dl class="blog-facts"><div><dt>Ciudad</dt><dd>${c}</dd></div><div><dt>Fuente</dt><dd>Tuboleta</dd></div></dl>
            <span class="blog-cta" aria-hidden="true">Ver en Tuboleta <i class="ri-arrow-right-line"></i></span>
          </div>
        </article>`;
}
