import test from 'node:test';
import assert from 'node:assert/strict';
import { primaryStatus, resaleStatus, combinedStatus, TARGET } from './classify.mjs';

test('VIP sold out, as observed on the live page', () => {
  assert.equal(primaryStatus([{ label: TARGET, hint: 'Sold out', canSelectOne: false }]).status, 'unavailable');
});
test('one selectable VIP is sufficient', () => {
  assert.equal(primaryStatus([{ label: TARGET, hint: '', canSelectOne: true }]).status, 'available');
});
test('missing category or ambiguous state is unknown', () => {
  assert.equal(primaryStatus([]).status, 'unknown');
  assert.equal(primaryStatus([{ label: TARGET, hint: '', canSelectOne: false }]).status, 'unknown');
});
test('contradictory sold-out signal does not trigger an alert', () => {
  assert.equal(primaryStatus([{ label: TARGET, hint: 'Sold out', canSelectOne: true }]).status, 'unavailable');
});
test('generic parterre and C7 are not mistaken for VIP', () => {
  const base = { loaded: true, text: 'Biglietti da fan a fan' };
  assert.equal(resaleStatus({ ...base, offers: [{ text: 'Parterre', quantity: 1, url: 'https://www.fansale.it/test' }] }).status, 'unknown');
  assert.equal(resaleStatus({ ...base, offers: [{ text: 'Settore C7, Fila 3, Posto 20', quantity: 1, url: 'https://www.fansale.it/test' }] }).status, 'unavailable');
});
test('a single exact VIP resale offer is enough', () => {
  assert.equal(resaleStatus({ loaded: true, text: 'Biglietti da fan a fan', offers: [
    { text: TARGET, quantity: 1, url: 'https://www.fansale.it/test' },
  ] }).status, 'available');
});
test('a failed widget prevents a global sold-out report', () => {
  const resale = resaleStatus({ loaded: false });
  assert.equal(resale.status, 'unknown');
  assert.equal(combinedStatus({ status: 'unavailable' }, resale), 'unknown');
  assert.equal(combinedStatus({ status: 'available' }, resale), 'available');
});
