// ============================================
// BLOG — orden por fecha, filtro por ciudad y estado de cada fecha
// Cada evento está una sola vez en blog.html, como <article> de la cuadrícula
// (curados y los de scripts/eventos.mjs). Aquí se ordenan, se esconden los
// terminados, se reparte quién es destacado y se arman con ellos "Lo último"
// y "Próximas fechas". Sin JS se ve la cuadrícula en el orden del HTML.
// Antes de eso se pide /eventos.json y se dibujan las tarjetas automáticas que falten (y se
// quitan las que ya no estén): el HTML del último build puede ir por detrás del cron de 3 h.
// ============================================
import { compararEventos } from './orden-eventos.mjs';
import { article, valid } from './evento.mjs';

async function sincronizar() {
  const grid = document.querySelector('.blog-events .blog-grid');
  if (!grid) return;
  let data;
  try {
    const r = await fetch('/eventos.json', { cache: 'no-cache', signal: AbortSignal.timeout(4000) });
    if (!r.ok) return;
    data = await r.json();
  } catch { return; } // sin red o sin eventos.json: queda lo que trae el HTML
  if (!Array.isArray(data.eventos)) return;

  const nuevos = data.eventos.filter((e) => valid(e) && !e.curado).slice(0, Number(data.grid) || 9);
  const urls = new Set(nuevos.map((e) => e.url));
  const link = (post) => post.querySelector('.blog-post__title a')?.href;
  const presentes = new Set();
  grid.querySelectorAll('.blog-post').forEach((post) => {
    const href = link(post);
    if (post.hasAttribute('data-auto') && !urls.has(href)) post.remove();
    else presentes.add(href);
  });
  const faltan = nuevos.filter((e) => !presentes.has(new URL(e.url).href));
  if (!faltan.length) return;
  grid.insertAdjacentHTML('beforeend', faltan.map(article).join('\n'));
  document.dispatchEvent(new Event('blog:tarjetas')); // cover.js pinta las portadas nuevas
}
await sincronizar();

(() => {
  const grid = document.querySelector('.blog-events .blog-grid');
  if (!grid) return;

  const DAY = 864e5;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const at = (iso) => new Date(`${iso}T00:00:00`);

  // Estado de una fecha: Hoy, Mañana, Faltan N días, En curso o Terminó
  function statusOf(date, end) {
    const days = Math.round((at(date) - today) / DAY);
    if (days > 1) return `Faltan ${days} días`;
    if (days === 1) return 'Mañana';
    if (at(end) < today) return 'Terminó';
    return date === end ? 'Hoy' : 'En curso';
  }

  // Lo terminado no se muestra: la página es de lo que viene
  const events = [...grid.querySelectorAll('.blog-post')].map((post) => {
    const { date } = post.dataset;
    const end = post.dataset.end || date;
    return { post, date, end, status: date ? statusOf(date, end) : null };
  });
  events.filter((e) => e.status === 'Terminó').forEach((e) => e.post.remove());

  // El mismo orden que scripts/eventos.mjs (orden-eventos.mjs); sort es estable: los
  // "por confirmar" quedan en el orden del HTML.
  const iso = today.toLocaleDateString('en-CA');
  const cuando = (e) => ({ inicio: e.date, fin: e.end });
  const ranked = events
    .filter((e) => e.status !== 'Terminó')
    .sort((a, b) => compararEventos(cuando(a), cuando(b), iso));
  ranked.forEach((e) => grid.appendChild(e.post));

  // Fecha legible de cada tarjeta ("Bogotá · 9–17 ene 2027"), antes de sumarle el chip de estado
  ranked.forEach((e) => {
    e.when = e.post.querySelector('.blog-meta span:not(.blog-chip)')?.textContent ?? '';
    if (!e.status) return;
    const chip = document.createElement('span');
    chip.className = 'blog-chip blog-chip--state';
    chip.textContent = e.status;
    e.post.querySelector('.blog-meta .blog-chip')?.after(chip);
  });

  // Filtro por ciudad: aplica a los eventos y a las guías. Los tres primeros eventos
  // visibles son destacados y el primero, el principal.
  const guides = [...document.querySelectorAll('.blog-guides .blog-post')];
  let city = 'Todas';
  function render() {
    let shown = 0;
    ranked.forEach(({ post }) => {
      const visible = city === 'Todas' || post.dataset.city === city;
      post.hidden = !visible;
      post.classList.toggle('is-hero', visible && shown < 3);
      post.classList.toggle('is-main', visible && shown === 0);
      if (visible) shown += 1;
    });
    guides.forEach((post) => { post.hidden = city !== 'Todas' && post.dataset.city !== city; });
    widenOrphan(ranked.map((e) => e.post), 1);
    widenOrphan(guides, 0);
  }

  // Sin huecos en la cuadrícula de dos columnas: si la última tarjeta queda sola en su fila,
  // la ocupa entera (is-wide). skip: tarjetas de arriba que ya van a todo el ancho (la principal).
  function widenOrphan(posts, skip) {
    const visible = posts.filter((post) => !post.hidden);
    posts.forEach((post) => post.classList.remove('is-wide'));
    if ((visible.length - skip) % 2 === 1) visible.at(-1).classList.add('is-wide');
  }

  const filter = document.querySelector('.blog-filter');
  if (filter) {
    const cities = new Set([...ranked.map((e) => e.post), ...guides].map((post) => post.dataset.city));
    ['Todas', ...cities].forEach((name) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = name;
      button.setAttribute('aria-pressed', String(name === city));
      button.addEventListener('click', () => {
        city = name;
        filter.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
        render();
      });
      filter.appendChild(button);
    });
    filter.hidden = false;
  }
  render();

  const titleLink = (e) => e.post.querySelector('.blog-post__title a');

  // Próximas fechas: los cinco primeros, de todas las ciudades
  const rank = document.querySelector('.blog-rank');
  if (rank && ranked.length) {
    ranked.slice(0, 5).forEach((e) => {
      const item = document.createElement('li');
      const n = document.createElement('span');
      n.className = 'blog-rank__n';
      n.setAttribute('aria-hidden', 'true');
      const body = document.createElement('div');
      const link = titleLink(e);
      body.append(link ? link.cloneNode(true) : e.post.querySelector('.blog-post__title').textContent);
      const small = document.createElement('small');
      small.textContent = e.status ? `${e.when} · ${e.status}` : e.when;
      body.append(small);
      item.append(n, body);
      rank.append(item);
    });
    rank.closest('.blog-side').hidden = false;
  }

  // Lo último: los próximos eventos con fecha; la segunda copia hace el bucle de la cinta
  const track = document.querySelector('.blog-ticker__track');
  const dated = ranked.filter((e) => e.date).slice(0, 8);
  if (track && dated.length) {
    const set = document.createElement('div');
    set.className = 'blog-ticker__set';
    dated.forEach((e) => {
      const span = document.createElement('span');
      span.textContent = `${e.post.querySelector('.blog-post__title').textContent.trim()} · ${e.when}`;
      set.append(span);
    });
    const copy = set.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    track.append(set, copy);
    track.closest('.blog-ticker').hidden = false;
  }
})();
