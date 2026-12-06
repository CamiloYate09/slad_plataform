// El orden del blog, en un solo sitio: lo comparten scripts/eventos.mjs (Node, al publicar) y
// static/js/blog.js (navegador). Primero lo que está por venir (del más cercano al más lejano),
// después lo que ya empezó y sigue en curso (lo que termina antes, primero) y al final lo que
// no tiene fecha ("por confirmar"), que conserva su orden. Una obra que lleva semanas en
// cartelera no le quita el primer lugar a un concierto de la próxima semana.
//
// Evento: { inicio, fin, nombre? } con fechas AAAA-MM-DD; `hoy` también.
export function compararEventos(a, b, hoy) {
  const grupo = (e) => (!e.inicio ? 2 : e.inicio < hoy ? 1 : 0);
  return grupo(a) - grupo(b)
    || (grupo(a) === 1 ? a.fin.localeCompare(b.fin) : grupo(a) === 0 ? a.inicio.localeCompare(b.inicio) : 0)
    || (a.nombre ?? '').localeCompare(b.nombre ?? '');
}
