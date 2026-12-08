import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, addDoc, collection, setLogLevel } from 'firebase/firestore';

const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host || !/^(localhost|127\.0\.0\.1):\d+$/u.test(host)) throw new Error('Ce test exige un émulateur Firestore local.');
const [hostname, port] = host.split(':');
setLogLevel('silent');
const env = await initializeTestEnvironment({ projectId: 'demo-carnaval', firestore: {
    host: hostname, port: Number(port), rules: await readFile(new URL('../firestore.rules', import.meta.url), 'utf8'),
} });
const gm = env.authenticatedContext('gm-test', { email: 'ethoril@gmail.com', email_verified: true }).firestore();
const guest = env.unauthenticatedContext().firestore();
const validMail = { to: 'ethoril@gmail.com', message: { subject: 'x', html: '<p>x</p>' } };

try {
    await test('mail : aucune création depuis le navigateur, même au bon format', async () => {
        for (const db of [guest, gm]) {
            await assertFails(addDoc(collection(db, 'mail'), validMail));
            await assertFails(getDoc(doc(db, 'mail', 'x')));
        }
    });
    await test('mail_throttle : inaccessible au navigateur', async () => {
        for (const db of [guest, gm]) {
            await assertFails(setDoc(doc(db, 'mail_throttle', 'doodle'), { lastSentAt: 0, pending: [] }));
            await assertFails(getDoc(doc(db, 'mail_throttle', 'doodle')));
        }
    });
    await test('doodle/current : le vote anonyme reste accepté', async () => {
        await env.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(), 'doodle', 'current'), { dates: ['2026-12-12'], responses: {} }));
        await assertSucceeds(setDoc(doc(guest, 'doodle', 'current'), { responses: { Anna: [true] } }, { merge: true }));
    });
} finally {
    await env.cleanup();
}
