// T-01 §1.5, §3 et §4 : gardes côté client.
// Le runtime et l'atelier importent Firebase et d3 depuis le CDN : on extrait donc la portion de source
// concernée, puis on exécute le prédicat extrait sur des données génériques (contrôle comportemental).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';
import { TYPES } from '../functions/src/enquetes/domain.mjs';

const source = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const compact = text => text.replace(/\s+/gu, '');
function slice(text, start, end) {
  const from = text.indexOf(start);
  assert.notEqual(from, -1, `Repère introuvable : ${start}`);
  const to = text.indexOf(end, from + start.length);
  assert.notEqual(to, -1, `Fin introuvable : ${end}`);
  return text.slice(from, to);
}

test('T-01 §3.1 runtime subscribes shared zones to every requested type except notes, from activeTypes', async () => {
  const attach = compact(slice(await source('js/enquetes-runtime.js'), 'const attach=', 'const activateUser='));
  assert.doesNotMatch(attach, /\bTYPES\b/u, 'attach doit utiliser activeTypes, jamais TYPES');
  const shared = attach.match(/for\(constzoneofsession\.role==='mj'\?\['commun','mj'\]:\['commun'\]\)\{?for\(const(\w+)ofactiveTypes\.filter\(([^]*?)\)\)\{?subscribe\(zone,\1,token\)/u);
  assert.ok(shared, 'boucle des zones partagées attendue : for (const type of activeTypes.filter(...)) subscribe(zone, type, token)');
  const keep = new Function(`return (${shared[2]});`)();
  assert.deepEqual(TYPES.filter(keep), TYPES.filter(t => t !== 'notes'), 'seules les notes restent exclues des zones partagées');
  assert.deepEqual(['enquetes', 'documents', 'liens', 'evenements'].filter(keep), ['enquetes', 'documents', 'liens', 'evenements']);
  // Le bloc PNJ qui suit est conservé, et les zones personnelles restent abonnées à tous les types demandés.
  assert.match(attach, /if\(subscribePnjs\)\{/u);
  assert.match(attach, /for\(const(\w+)ofactiveTypes\)subscribe\(`user:\$\{session\.uid\}`,\1,token\)/u);
});

test('T-01 §3.1 the light PNJ bridge still does not request dispositions', async () => {
  const { BRIDGE_TYPES } = await import('../js/pnj-enquetes-bridge.js');
  assert.equal(BRIDGE_TYPES.includes('dispositions'), false);
});

test('T-03 §3.2 showGraph routes seed and save through resolveBoardDisposition : chosen disposition, id/zone/baseRevision from that record', async () => {
  const text = await source('js/enquetes-workspace.js');
  const graph = compact(slice(text, 'async function showGraph(', 'async function exportSpace('));
  assert.match(graph, /resolveBoardDisposition\(/u, 'showGraph résout la disposition active via resolveBoardDisposition');
  assert.match(graph, /client\.save\(/u, 'toute sauvegarde passe par client.save, sans contourner le client');
  assert.doesNotMatch(graph, /zone\s*:\s*`user:\$\{state\.session\.uid\}`/u,
    'showGraph ne force plus la zone personnelle : la zone vient de la disposition choisie');
  const { resolveBoardDisposition } = await import('../js/enquetes-board-model.js');
  const records = [
    { id: 'shared', type: 'dispositions', enquete: 'e', zone: 'commun', revision: 4 },
    { id: 'gmview', type: 'dispositions', enquete: 'e', zone: 'mj', revision: 2 },
    { id: 'other', type: 'dispositions', enquete: 'e', zone: 'user:b', revision: 3 },
    { id: 'elsewhere', type: 'dispositions', enquete: 'e2', zone: 'user:a', revision: 5 },
    { id: 'note', type: 'notes', enquete: 'e', zone: 'user:a', revision: 1 },
    { id: 'mine', type: 'dispositions', enquete: 'e', zone: 'user:a', revision: 7 },
  ];
  const base = { enquete: { id: 'e', zone: 'commun' }, records };
  // Défaut T-03 sur une enquête commun : « Tableau du groupe » (record commun, zone commun).
  const def = resolveBoardDisposition({ ...base, session: { uid: 'a', role: 'joueur' } });
  assert.equal(def.active.key, 'groupe');
  assert.equal(def.active.record?.id, 'shared');
  assert.equal(def.active.zone, 'commun');
  // « Ma vue perso » : seed/save sur la disposition de la session, zone user:<uid>.
  const perso = resolveBoardDisposition({ ...base, session: { uid: 'a', role: 'joueur' }, preferredKey: 'perso' });
  assert.equal(perso.active.key, 'perso');
  assert.equal(perso.active.record?.id, 'mine');
  assert.equal(perso.active.zone, 'user:a');
  // Un joueur ne voit jamais la couche mj ; sans disposition personnelle, aucune disposition partagée n'est reprise.
  assert.ok(!def.options.some(o => o.zone === 'mj' || o.label === 'Vue MJ'));
  const noMine = resolveBoardDisposition({ ...base, session: { uid: 'a', role: 'joueur' }, records: records.filter(v => v.id !== 'mine'), preferredKey: 'perso' });
  assert.equal(noMine.active.key, 'perso');
  assert.equal(noMine.active.record, null);
  assert.equal(noMine.active.zone, 'user:a');
});

test('T-01 §4.1 the local d3 entry exports zoom, zoomIdentity, zoomTransform and forceCollide', async () => {
  const entry = compact(await source('tools/lib/enquetes-d3-entry.mjs'));
  const names = [...entry.matchAll(/export\{([^}]*)\}from['"]d3['"]/gu)].flatMap(m => m[1].split(',').filter(Boolean));
  for (const name of ['select', 'forceSimulation', 'forceLink', 'forceManyBody', 'forceCenter', 'drag', 'zoom', 'zoomIdentity', 'zoomTransform', 'forceCollide']) {
    assert.ok(names.includes(name), `export manquant : ${name}`);
  }
});

test('T-01 §4.2 the regenerated vendor bundle provides the zoom and collision helpers', async () => {
  const d3 = await import('../js/vendor/enquetes-d3.js');
  assert.equal(typeof d3.zoom, 'function');
  assert.equal(typeof d3.zoomTransform, 'function');
  assert.equal(typeof d3.forceCollide, 'function');
  assert.equal(d3.zoomIdentity?.k, 1);
  assert.equal(typeof d3.select, 'function');
});

test('T-01 §1.5 the browser domain copy exposes the same frame colors', async () => {
  const browser = await import('../js/data/enquetes-domain.js');
  assert.deepEqual(browser.BOARD_FRAME_COLORS && [...browser.BOARD_FRAME_COLORS], ['gold', 'blood', 'allie', 'neutre', 'mentor', 'rival']);
});
