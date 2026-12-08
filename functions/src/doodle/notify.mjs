// Notification du calendrier (doodle/current) : logique pure, sans Firebase.
// Le mail part du serveur ; le navigateur ne peut plus écrire dans `mail`.

export const NOTIFY_WINDOW_MS = 10 * 60 * 1000;
export const MAX_PENDING = 30;
export const CALENDAR_URL = 'https://campagne-wrpg.firebaseapp.com/doodle.html';

const sameVotes = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Noms présents après la mise à jour dont la réponse est nouvelle ou différente. */
export function changedNames(before, after) {
    const old = (before && typeof before.responses === 'object' && before.responses) || {};
    const next = (after && typeof after.responses === 'object' && after.responses) || {};
    return Object.keys(next).filter(name => !Object.hasOwn(old, name) || !sameVotes(old[name], next[name]));
}

function mergeNames(...lists) {
    const out = [];
    for (const name of lists.flat()) {
        if (typeof name === 'string' && !out.includes(name)) out.push(name);
    }
    return out.slice(0, MAX_PENDING);
}

/**
 * Décide d'envoyer ou de mettre en attente.
 * throttle : { lastSentAt: millisecondes | null, pending: [noms] } (absent = vide).
 * Retour : null si rien à faire, sinon { send, names, throttle }.
 */
export function planNotification({ throttle, names, now }) {
    if (!names || names.length === 0) return null;
    const lastSentAt = typeof throttle?.lastSentAt === 'number' ? throttle.lastSentAt : null;
    const pending = Array.isArray(throttle?.pending) ? throttle.pending : [];
    if (lastSentAt !== null && now - lastSentAt < NOTIFY_WINDOW_MS) {
        return { send: false, names: [], throttle: { lastSentAt, pending: mergeNames(pending, names) } };
    }
    return { send: true, names: mergeNames(pending, names), throttle: { lastSentAt: now, pending: [] } };
}

/**
 * Relève planifiée : envoie l'attente si la fenêtre de 10 min est écoulée.
 * Retour : null si rien à faire, sinon { names, throttle }.
 */
export function planFlush({ throttle, now }) {
    const pending = Array.isArray(throttle?.pending) ? throttle.pending : [];
    if (pending.length === 0) return null;
    const lastSentAt = typeof throttle?.lastSentAt === 'number' ? throttle.lastSentAt : null;
    if (lastSentAt !== null && now - lastSentAt < NOTIFY_WINDOW_MS) return null;
    return { names: mergeNames(pending), throttle: { lastSentAt: now, pending: [] } };
}

export function escapeHtml(value) {
    return String(value).replace(/[&<>"']/gu, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

const plain = value => String(value).replace(/[\x00-\x1f\x7f]/gu, ' ');

/**
 * Traite un changement de doodle/current dans une transaction :
 * met à jour mail_throttle/doodle et crée au plus un document `mail`.
 * deps : { db (Admin SDK), to, now() }.
 */
export async function notifyDoodleChange({ before, after }, { db, to, now }) {
    const names = changedNames(before, after);
    if (names.length === 0) return { sent: false, names: [] };
    const throttleRef = db.collection('mail_throttle').doc('doodle');
    return db.runTransaction(async tx => {
        const snap = await tx.get(throttleRef);
        const plan = planNotification({ throttle: snap.exists ? snap.data() : null, names, now: now() });
        tx.set(throttleRef, plan.throttle);
        if (plan.send) tx.create(db.collection('mail').doc(), buildMail(plan.names, to));
        return { sent: plan.send, names: plan.send ? plan.names : plan.throttle.pending };
    });
}

/** Relève planifiée des votes en attente ; n'écrit rien s'il n'y a rien à envoyer. */
export async function flushDoodleVotes({ db, to, now }) {
    const throttleRef = db.collection('mail_throttle').doc('doodle');
    return db.runTransaction(async tx => {
        const snap = await tx.get(throttleRef);
        const plan = planFlush({ throttle: snap.exists ? snap.data() : null, now: now() });
        if (!plan) return { sent: false, names: [] };
        tx.set(throttleRef, plan.throttle);
        tx.create(db.collection('mail').doc(), buildMail(plan.names, to));
        return { sent: true, names: plan.names };
    });
}

/** Mail au format de l'extension Trigger Email. */
export function buildMail(names, to) {
    const subject = `[Calendrier] Disponibilités mises à jour par ${names.map(plain).join(', ')}`.slice(0, 200);
    const list = names.map(name => `<strong>${escapeHtml(name)}</strong>`).join(', ');
    const phrase = names.length > 1
        ? `Les joueurs ${list} viennent de mettre à jour leurs disponibilités`
        : `Le joueur ${list} vient de mettre à jour ses disponibilités`;
    const html = `
        <p>Salut David,</p>
        <p>${phrase} pour le Doodle de session.</p>
        <p><a href="${CALENDAR_URL}" target="_blank">Consulter le calendrier</a></p>
    `;
    return { to, message: { subject, html } };
}
