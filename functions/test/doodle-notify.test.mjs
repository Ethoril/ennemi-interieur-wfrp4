import test from 'node:test';
import assert from 'node:assert/strict';
import { changedNames, planNotification, buildMail, notifyDoodleChange, flushDoodleVotes, NOTIFY_WINDOW_MS, MAX_PENDING } from '../src/doodle/notify.mjs';

test('changedNames : nouveau votant et réponse modifiée', () => {
    const before = { responses: { Anna: [true, false], Bruno: [false] } };
    const after = { responses: { Anna: [true, true], Bruno: [false], Clara: [true] } };
    assert.deepEqual(changedNames(before, after), ['Anna', 'Clara']);
});

test('changedNames : aucun changement de réponse (dates, clôture) ne donne rien', () => {
    const before = { dates: ['a'], responses: { Anna: [true] } };
    const after = { dates: ['a', 'b'], closed: true, responses: { Anna: [true] } };
    assert.deepEqual(changedNames(before, after), []);
    assert.deepEqual(changedNames({}, {}), []);
    assert.deepEqual(changedNames(undefined, { responses: { Anna: [] } }), ['Anna']);
});

test('planNotification : rien à faire sans nom', () => {
    assert.equal(planNotification({ throttle: null, names: [], now: 1 }), null);
});

test('planNotification : premier vote envoyé tout de suite', () => {
    const plan = planNotification({ throttle: null, names: ['Anna'], now: 1000 });
    assert.deepEqual(plan, { send: true, names: ['Anna'], throttle: { lastSentAt: 1000, pending: [] } });
});

test('planNotification : dans la fenêtre de 10 min, mise en attente sans doublon', () => {
    const throttle = { lastSentAt: 1000, pending: ['Anna'] };
    const plan = planNotification({ throttle, names: ['Anna', 'Bruno'], now: 1000 + NOTIFY_WINDOW_MS - 1 });
    assert.equal(plan.send, false);
    assert.deepEqual(plan.throttle, { lastSentAt: 1000, pending: ['Anna', 'Bruno'] });
});

test('planNotification : hors fenêtre, envoi de l’attente plus les nouveaux, puis vidage', () => {
    const plan = planNotification({ throttle: { lastSentAt: 1000, pending: ['Anna'] }, names: ['Bruno'], now: 1000 + NOTIFY_WINDOW_MS });
    assert.deepEqual(plan, { send: true, names: ['Anna', 'Bruno'], throttle: { lastSentAt: 1000 + NOTIFY_WINDOW_MS, pending: [] } });
});

test('planNotification : attente bornée à 30 noms', () => {
    const pending = Array.from({ length: MAX_PENDING }, (_, i) => `n${i}`);
    const plan = planNotification({ throttle: { lastSentAt: 0, pending }, names: ['extra'], now: 1 });
    assert.equal(plan.throttle.pending.length, MAX_PENDING);
    assert.ok(!plan.throttle.pending.includes('extra'));
});

test('buildMail : noms échappés en HTML, sujet sans caractère de contrôle', () => {
    const mail = buildMail(['<img src=x onerror=alert(1)>', 'A&B\r\nBcc: x'], 'mj@example.test');
    assert.equal(mail.to, 'mj@example.test');
    assert.ok(!mail.message.html.includes('<img'));
    assert.ok(mail.message.html.includes('&lt;img src=x onerror=alert(1)&gt;'));
    assert.ok(mail.message.html.includes('A&amp;B'));
    assert.ok(!/[\r\n]/u.test(mail.message.subject));
    assert.ok(mail.message.subject.startsWith('[Calendrier] Disponibilités mises à jour par '));
    assert.ok(mail.message.html.includes('https://campagne-wrpg.firebaseapp.com/doodle.html'));
});

function fakeDb(initialThrottle) {
    const store = { throttle: initialThrottle, mails: [] };
    const db = {
        collection: name => ({ doc: id => ({ name, id }) }),
        runTransaction: async fn => fn({
            get: async () => ({ exists: store.throttle != null, data: () => store.throttle }),
            set: (ref, data) => { store.throttle = data; },
            create: (ref, data) => { assert.equal(ref.name, 'mail'); store.mails.push(data); },
        }),
    };
    return { db, store };
}

test('notifyDoodleChange : un seul mail pour deux votes rapprochés', async () => {
    const { db, store } = fakeDb(null);
    let clock = 0;
    const deps = { db, to: 'mj@example.test', now: () => clock };
    await notifyDoodleChange({ before: { responses: {} }, after: { responses: { Anna: [true] } } }, deps);
    clock = 60 * 1000;
    await notifyDoodleChange({ before: { responses: { Anna: [true] } }, after: { responses: { Anna: [true], Bruno: [false] } } }, deps);
    assert.equal(store.mails.length, 1);
    assert.deepEqual(store.throttle.pending, ['Bruno']);
    clock = NOTIFY_WINDOW_MS + 1;
    await notifyDoodleChange({ before: { responses: { Anna: [true] } }, after: { responses: { Anna: [false] } } }, deps);
    assert.equal(store.mails.length, 2);
    assert.ok(store.mails[1].message.html.includes('Bruno') && store.mails[1].message.html.includes('Anna'));
    assert.deepEqual(store.throttle.pending, []);
});

test('flushDoodleVotes : rien en attente, aucune écriture', async () => {
    for (const initial of [null, { lastSentAt: 0, pending: [] }]) {
        const { db, store } = fakeDb(initial);
        const r = await flushDoodleVotes({ db, to: 'x', now: () => NOTIFY_WINDOW_MS * 5 });
        assert.equal(r.sent, false);
        assert.equal(store.throttle, initial);
        assert.equal(store.mails.length, 0);
    }
});

test('flushDoodleVotes : attente de moins de 10 min, aucune écriture', async () => {
    const initial = { lastSentAt: 1000, pending: ['Anna'] };
    const { db, store } = fakeDb(initial);
    const r = await flushDoodleVotes({ db, to: 'x', now: () => 1000 + NOTIFY_WINDOW_MS - 1 });
    assert.equal(r.sent, false);
    assert.equal(store.throttle, initial);
    assert.equal(store.mails.length, 0);
});

test('flushDoodleVotes : attente de plus de 10 min, un mail échappé et attente vidée', async () => {
    const { db, store } = fakeDb({ lastSentAt: 1000, pending: ['Anna', '<b>Bruno</b>'] });
    const now = 1000 + NOTIFY_WINDOW_MS;
    const r = await flushDoodleVotes({ db, to: 'mj@example.test', now: () => now });
    assert.equal(r.sent, true);
    assert.equal(store.mails.length, 1);
    assert.equal(store.mails[0].to, 'mj@example.test');
    assert.ok(store.mails[0].message.html.includes('Anna') && store.mails[0].message.html.includes('&lt;b&gt;Bruno&lt;/b&gt;'));
    assert.deepEqual(store.throttle, { lastSentAt: now, pending: [] });
});

test('notifyDoodleChange : aucun changement de réponse, aucune écriture', async () => {
    const { db, store } = fakeDb(null);
    const r = await notifyDoodleChange({ before: { responses: { A: [1] } }, after: { responses: { A: [1] }, closed: true } }, { db, to: 'x', now: () => 0 });
    assert.equal(r.sent, false);
    assert.equal(store.throttle, null);
    assert.equal(store.mails.length, 0);
});
