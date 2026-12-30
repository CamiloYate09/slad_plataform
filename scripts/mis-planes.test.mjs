// node scripts/mis-planes.test.mjs
import assert from 'node:assert/strict';
import { alternar, ics, leerPlanes } from '../static/js/mis-planes.mjs';

const HOY = '2026-12-30';
const e = { url: 'https://example.com/x', nombre: 'Rock, pop; y más', inicio: '2027-01-05', fin: '2027-01-06', ciudad: 'Bogotá', fuente: 'Oficial' };

// marcar y desmarcar; queda ordenado por fecha
let planes = alternar(alternar([], e), { ...e, url: 'https://example.com/antes', inicio: HOY, fin: HOY });
assert.deepEqual(planes.map((p) => p.inicio), [HOY, '2027-01-05']);
assert.equal(alternar(planes, e).length, 1);

// lo guardado: sobrevive, olvida lo terminado y descarta lo que no es un plan
assert.equal(leerPlanes(JSON.stringify(planes), HOY).length, 2);
assert.equal(leerPlanes(JSON.stringify(planes), '2027-01-01').length, 1);
for (const malo of [null, 'no es json', '{}', JSON.stringify([null, { ...e, url: 'javascript:alert(1)' }, { ...e, fin: 'x' }])]) {
  assert.deepEqual(leerPlanes(malo, HOY), []);
}

const cal = ics(e, HOY, new Date('2026-12-30T12:00:00.000Z'));
assert.match(cal, /\r\nDTSTAMP:20261230T120000Z\r\n/);
assert.match(cal, /\r\nDTSTART;VALUE=DATE:20270105\r\nDTEND;VALUE=DATE:20270107\r\n/);
assert.match(cal, /\r\nSUMMARY:Rock\\, pop\\; y más\r\n/);
assert.ok(cal.split('\r\n').every((l) => Buffer.byteLength(l) <= 75), 'líneas dobladas');
// un salto de línea en el nombre no puede crear propiedades
assert.doesNotMatch(ics({ ...e, nombre: 'a\r\nATTENDEE:x' }, HOY), /\r\nATTENDEE/);
// temporada larga ya empezada: un solo día, hoy
assert.match(ics({ ...e, inicio: '2026-12-01', fin: '2027-03-01' }, HOY), /DTSTART;VALUE=DATE:20261230\r\nDTEND;VALUE=DATE:20261231/);
console.log('mis-planes: ok');
