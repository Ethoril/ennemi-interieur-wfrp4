// Réserve d'images sur l'appareil, gardée entre deux ouvertures (choix de David, 28/12/2026).
// Une image redevenue secrète est effacée au prochain chargement en ligne (`retain`), les images d'un
// compte à sa déconnexion (`clearPrivateImages`). Le stockage du navigateur peut rester muet (Brave
// Android, 23/12/2026) : il n'est jamais attendu sans limite, et le réseau prend le relais.
export const IMAGE_CACHE_NAME = 'wfrp-images-v1';
export const PUBLIC_SCOPE = 'public';
export const enqueteScope = uid => `enq-${uid}`;
// Domaine réservé qui n'existe pas : aucune requête réelle ne peut correspondre à une entrée.
const BASE = 'https://images.invalid/';
// Vignettes et images entières ont chacune leur plafond : l'une n'évince pas l'autre.
const MAX_ENTRIES = 250;
const MAX_THUMBNAILS = 400;
const THUMBNAIL_SUFFIX = '@vignette';
export const thumbnailKey = path => path + THUMBNAIL_SUFFIX;
const isThumbnail = url => url.endsWith(THUMBNAIL_SUFFIX);
const MAX_BYTES = 4 * 1024 * 1024;
const READ_DELAY_MS = 500;
const CLEAR_DELAY_MS = 2000;

// Change à chaque effacement : un téléchargement commencé avant ne doit plus rien écrire.
let epoch = 0;

const defaultCaches = () => { try { return globalThis.caches ?? null; } catch { return null; } };
const delay = ms => new Promise(resolve => { globalThis.setTimeout(resolve, ms); });
const scopeOf = url => decodeURIComponent(url.slice(BASE.length).split('/')[0]);

async function removeEntries(storage, shouldRemove) {
    const cache = await storage.open(IMAGE_CACHE_NAME);
    for (const request of await cache.keys()) {
        if (shouldRemove(request.url)) await cache.delete(request);
    }
}

// Efface les images liées à un compte. `keepScope` épargne le compte encore connecté.
export async function clearPrivateImages({ cachesRef = defaultCaches(), keepScope = null } = {}) {
    if (!cachesRef) return;
    epoch += 1;
    const work = removeEntries(cachesRef, url => ![PUBLIC_SCOPE, keepScope].includes(scopeOf(url))).catch(() => {});
    await Promise.race([work, delay(CLEAR_DELAY_MS)]);
}

export function createImageDiskCache({ scope, cachesRef = defaultCaches(), readDelayMs = READ_DELAY_MS } = {}) {
    if (typeof scope !== 'string' || !scope) throw new TypeError('scope requis');
    const prefix = `${BASE}${encodeURIComponent(scope)}/`;
    let silent = false;

    async function read(path) {
        try {
            const cache = await cachesRef.open(IMAGE_CACHE_NAME);
            const response = await cache.match(prefix + path);
            return response ? await response.blob() : null;
        } catch { return null; }
    }

    async function write(path, blob, startedAt) {
        if (!blob?.type?.startsWith('image/') || blob.size > MAX_BYTES) return;
        try {
            const cache = await cachesRef.open(IMAGE_CACHE_NAME);
            if (startedAt !== epoch) return;
            await cache.put(prefix + path, new globalThis.Response(blob, { headers: { 'content-type': blob.type } }));
            if (startedAt !== epoch) { await cache.delete(prefix + path); return; }
            const thumbnail = isThumbnail(path);
            const keys = (await cache.keys()).filter(request => isThumbnail(request.url) === thumbnail);
            const limit = thumbnail ? MAX_THUMBNAILS : MAX_ENTRIES;
            for (const old of keys.slice(0, Math.max(0, keys.length - limit))) await cache.delete(old);
        } catch { /* Stockage plein ou refusé : l'image reste affichée depuis le réseau. */ }
    }

    async function load(path, fetchBlob, { shouldStore = () => true } = {}) {
        if (!cachesRef || silent) return fetchBlob();
        const startedAt = epoch;
        const reading = read(path);
        let timedOut = false;
        const cached = await Promise.race([reading, delay(readDelayMs).then(() => { timedOut = true; return null; })]);
        if (cached) return cached;
        const download = async () => {
            const blob = await fetchBlob();
            if (shouldStore(blob)) void write(path, blob, startedAt);
            return blob;
        };
        if (!timedOut) return download();
        silent = true;
        const lateHit = reading.then(blob => { silent = false; return blob ?? new Promise(() => {}); });
        const network = download().catch(async error => {
            const late = await Promise.race([reading, delay(readDelayMs)]);
            if (late) return late;
            throw error;
        });
        return Promise.race([network, lateHit]);
    }

    // Ne garde que les chemins autorisés de ce périmètre, une fois la liste confirmée par le serveur.
    async function retain(isAllowed) {
        if (!cachesRef) return;
        try {
            await removeEntries(cachesRef, url => {
                if (!url.startsWith(prefix)) return false;
                const path = url.slice(prefix.length);
                return !isAllowed(isThumbnail(path) ? path.slice(0, -THUMBNAIL_SUFFIX.length) : path);
            });
        } catch { /* Nouvel essai à la prochaine liste reçue. */ }
    }

    return Object.freeze({ load, retain });
}
