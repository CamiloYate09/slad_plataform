// Agenda de la ciudad: lista con final. Nada se carga al desplazarse; ampliar el periodo es
// una acción de la persona. Sin contadores ni orden por clics.
import { agendaDe } from './agenda-filtro.mjs';
import { CITIES } from './evento.mjs';
import { alternar, clave, ics, leerPlanes } from './mis-planes.mjs';

const PERIODOS = [14, 30];
const KEY = 'citystream-ciudad';
const KEY_PLANES = 'citystream-voy';
const HOY = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
const fecha = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const corta = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dia = (iso) => new Date(`${iso}T12:00:00Z`);

const lista = document.getElementById('agenda-lista');
const estado = document.getElementById('agenda-estado');
const cierre = document.getElementById('agenda-cierre');
const mas = document.getElementById('agenda-mas');
const filtro = document.querySelector('.blog-filter');
const seccionPlanes = document.getElementById('mis-planes');
const listaPlanes = document.getElementById('mis-planes-lista');
const avisoPlanes = document.getElementById('mis-planes-aviso');

function guardada() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

let ciudad = Object.values(CITIES).includes(guardada()) ? guardada() : CITIES.bogota;
let dias = PERIODOS[0];
let eventos = [];
let aMano = [];
let planes = [];
try { planes = leerPlanes(localStorage.getItem(KEY_PLANES), HOY); } catch { /* sin almacenamiento */ }

// Los eventos escritos a mano viven solo en blog.html. Los "por confirmar" no tienen fecha
// y no entran en una agenda.
async function leerAMano() {
  try {
    const r = await fetch('/blog.html', { cache: 'no-cache', signal: AbortSignal.timeout(8000) });
    if (!r.ok) return [];
    const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    return [...doc.querySelectorAll('article[data-kind="evento"][data-date]:not([data-auto])')].map((post) => {
      const link = post.querySelector('.blog-post__title a');
      const dato = [...post.querySelectorAll('.blog-facts dt')].find((dt) => dt.textContent === 'Fuente');
      return {
        url: link?.getAttribute('href') ?? '',
        nombre: link?.textContent.trim() ?? '',
        inicio: post.dataset.date,
        fin: post.dataset.end || post.dataset.date,
        ciudad: post.dataset.city,
        fuente: dato?.nextElementSibling.textContent ?? 'Sitio oficial',
      };
    }).filter((e) => e.nombre && e.url.startsWith('https://'));
  } catch {
    return []; // sin el blog, la agenda sale solo con eventos.json
  }
}

function el(tag, texto, clase) {
  const node = document.createElement(tag);
  if (texto) node.textContent = texto;
  if (clase) node.className = clase;
  return node;
}

function item(e, detalle) {
  const li = el('li', '', 'agenda-item');
  const a = el('a', e.nombre);
  a.href = e.url; // ya filtrada: prefijo de la fuente (valid) o https (leerAMano)
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  li.append(a, el('span', [detalle, `Fuente: ${e.fuente || 'Tuboleta'}`].filter(Boolean).join(' · ')), acciones(e));
  return li;
}

const vaA = (id) => planes.some((p) => clave(p) === id);

function acciones(e) {
  const caja = el('div', '', 'agenda-acciones');
  const voy = el('button', 'Voy', 'btn-outline-sm agenda-voy');
  voy.type = 'button';
  voy.dataset.plan = clave(e);
  voy.setAttribute('aria-label', `Voy a ${e.nombre}`);
  voy.setAttribute('aria-pressed', String(vaA(voy.dataset.plan)));
  voy.addEventListener('click', () => marcar(e, voy));
  const cal = el('button', 'Añadir al calendario', 'btn-outline-sm');
  cal.type = 'button';
  cal.setAttribute('aria-label', `Añadir al calendario: ${e.nombre}`);
  cal.addEventListener('click', () => descargar(e));
  caja.append(voy, cal);
  return caja;
}

function marcar(e, boton) {
  const enPlanes = seccionPlanes.contains(boton);
  planes = alternar(planes, e);
  let guardado = true;
  try { localStorage.setItem(KEY_PLANES, JSON.stringify(planes)); } catch { guardado = false; }
  // Solo se cambia el estado de los botones: repintar la agenda haría perder el foco
  document.querySelectorAll('.agenda-voy').forEach((b) => b.setAttribute('aria-pressed', String(vaA(b.dataset.plan))));
  if (enPlanes) document.getElementById('mis-planes-titulo').focus(); // su fila se va a quitar
  pintarPlanes();
  avisoPlanes.textContent = guardado ? '' : 'Tu navegador no permite guardar: el plan se perderá al cerrar la página.';
}

function descargar(e) {
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(new Blob([ics(e, HOY)], { type: 'text/calendar;charset=utf-8' }));
  enlace.download = 'plan-citystream.ics';
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
}

function pintarPlanes() {
  listaPlanes.replaceChildren(...planes.map((p) => item(p, `${p.ciudad} · ${p.inicio === p.fin
    ? corta.format(dia(p.inicio))
    : `${corta.format(dia(p.inicio))} al ${corta.format(dia(p.fin))}`}`)));
  // La sección se queda si el foco está en ella, aunque ya no haya planes
  seccionPlanes.hidden = !planes.length && !seccionPlanes.contains(document.activeElement);
}

function grupo(titulo, items) {
  const section = el('section', '', 'agenda-dia');
  const ul = el('ul');
  ul.append(...items);
  section.append(el('h2', titulo), ul);
  return section;
}

function pintar() {
  const { proximos, enCurso } = agendaDe(eventos, ciudad, HOY, dias, aMano);
  const porDia = new Map();
  proximos.forEach((e) => porDia.set(e.inicio, [...(porDia.get(e.inicio) ?? []), e]));

  const grupos = [...porDia].map(([iso, del]) => grupo(
    iso === HOY ? 'Hoy' : fecha.format(dia(iso)),
    del.map((e) => item(e, e.fin === e.inicio ? '' : `hasta el ${corta.format(dia(e.fin))}`)),
  ));
  if (enCurso.length) {
    grupos.push(grupo('Siguen en cartelera', enCurso.map((e) => item(e, `hasta el ${corta.format(dia(e.fin))}`))));
  }
  lista.replaceChildren(...grupos);

  const hay = grupos.length > 0;
  estado.textContent = hay ? '' : `No hay planes en ${ciudad} en los próximos ${dias} días.`;
  cierre.textContent = hay ? `Eso es todo en ${ciudad} por los próximos ${dias} días.` : '';
  mas.hidden = dias === PERIODOS.at(-1);
}

Object.values(CITIES).forEach((nombre) => {
  const button = el('button', nombre);
  button.type = 'button';
  button.setAttribute('aria-pressed', String(nombre === ciudad));
  button.addEventListener('click', () => {
    ciudad = nombre;
    dias = PERIODOS[0];
    try { localStorage.setItem(KEY, ciudad); } catch { /* sin almacenamiento: no se recuerda */ }
    filtro.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    pintar();
  });
  filtro.append(button);
});

pintarPlanes(); // lo guardado se ve aunque la agenda no cargue

mas.textContent = `Ver ${PERIODOS.at(-1)} días`;
mas.addEventListener('click', () => {
  dias = PERIODOS.at(-1);
  pintar();
  cierre.focus(); // el botón desaparece; el foco no puede quedarse en él
});

try {
  const r = await fetch('/eventos.json', { cache: 'no-cache', signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(r.status);
  const data = await r.json();
  if (!Array.isArray(data.eventos)) throw new Error('formato');
  eventos = data.eventos;
  aMano = await leerAMano();
  filtro.hidden = false;
  pintar();
} catch {
  estado.textContent = 'No pudimos cargar la agenda. Revisa tu conexión y vuelve a intentarlo.';
}
