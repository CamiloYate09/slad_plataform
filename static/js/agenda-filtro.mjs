// Qué entra en la agenda: eventos de una ciudad que no han terminado y empiezan antes de que
// cierre el periodo. El orden es el mismo del blog (orden-eventos.mjs).
import { compararEventos } from './orden-eventos.mjs';
import { valid } from './evento.mjs';

export function sumarDias(iso, dias) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

// Devuelve los que empiezan de hoy en adelante y, aparte, los que ya empezaron y siguen.
// eventos: lo de eventos.json (se valida). aMano: los curados de blog.html (propios).
export function agendaDe(eventos, ciudad, hoy, dias, aMano = []) {
  const fin = sumarDias(hoy, dias - 1); // el periodo incluye hoy
  // `curado`: ya está a mano. Solo se omite si ese de verdad está en la lista
  const repetido = (e) => e.curado && aMano.some((m) => m.ciudad === e.ciudad && m.inicio <= e.fin && m.fin >= e.inicio);
  const vigentes = [...aMano, ...eventos.filter((e) => valid(e) && !repetido(e))]
    .filter((e) => e.ciudad === ciudad && e.fin >= hoy && e.inicio <= fin)
    .sort((a, b) => compararEventos(a, b, hoy));
  return {
    proximos: vigentes.filter((e) => e.inicio >= hoy),
    enCurso: vigentes.filter((e) => e.inicio < hoy),
  };
}
