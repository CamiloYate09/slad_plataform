// node scripts/agenda.test.mjs
import assert from 'node:assert/strict';
import { agendaDe, sumarDias } from '../static/js/agenda-filtro.mjs';
import { PREFIX } from '../static/js/evento.mjs';

const ev = (nombre, inicio, fin = inicio, ciudad = 'Bogotá') => ({ url: PREFIX + nombre, nombre, inicio, fin, ciudad });
const eventos = [
  ev('lejos', '2027-01-20'),
  ev('ultimo-dia', '2027-01-12'),
  ev('fuera-por-un-dia', '2027-01-13'),
  ev('manana', '2026-12-31'),
  ev('hoy', '2026-12-30'),
  ev('en-curso', '2026-12-01', '2027-02-01'),
  ev('termino', '2026-12-01', '2026-12-29'),
  ev('otra-ciudad', '2026-12-30', '2026-12-30', 'Medellín'),
  { ...ev('invalido', '2026-12-30'), url: 'https://otro.example/x' },
];
const nombres = (l) => l.map((e) => e.nombre);

assert.equal(sumarDias('2026-12-30', 13), '2027-01-12');

const dos = agendaDe(eventos, 'Bogotá', '2026-12-30', 14);
assert.deepEqual(nombres(dos.proximos), ['hoy', 'manana', 'ultimo-dia']);
assert.deepEqual(nombres(dos.enCurso), ['en-curso']);

const mes = agendaDe(eventos, 'Bogotá', '2026-12-30', 30);
assert.deepEqual(nombres(mes.proximos), ['hoy', 'manana', 'ultimo-dia', 'fuera-por-un-dia', 'lejos']);

assert.deepEqual(agendaDe(eventos, 'Cartagena', '2026-12-30', 14), { proximos: [], enCurso: [] });
const aMano = [{ url: 'https://festival.example/', nombre: 'hay-festival', inicio: '2027-01-05', fin: '2027-01-08', ciudad: 'Bogotá' }];
const conMano = agendaDe([ev('copia', '2027-01-06'), ev('otra-fecha', '2026-12-31')].map((e) => ({ ...e, curado: true })), 'Bogotá', '2026-12-30', 14, aMano);
assert.deepEqual(nombres(conMano.proximos), ['otra-fecha', 'hay-festival']);
console.log('agenda OK');
