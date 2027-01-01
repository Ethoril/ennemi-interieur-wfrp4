// sw.js, en tête. Doit rester identique à APP_VERSION de js/layout.js :
// la CI le vérifie (.github/workflows/validate.yml).
const APP_VERSION = 'v2.48.17';
const CACHE_NAME  = 'wfrp-cache-' + APP_VERSION;

// Réserve d'images de l'app (js/data/image-disk-cache.js) : elle survit aux changements de version.
const IMAGE_CACHE_NAME = 'wfrp-images-v1';

const ASSETS_LOCAUX = [
  './',
  './index.html',
  './groupe.html',
  './videos.html',
  './tableau.html',
  './regles.html',
  './cartes.html',
  './carte.html',
  './pnjs.html',
  './enquetes.html',
  './carnaval.html',
  './doodle.html',
  './fiche.html',
  './css/fiche-bureau.css',
  './js/fiche-bureau/app.js',
  './js/fiche-bureau/model.js',
  './js/fiche-bureau/session.js',
  './js/fiche-bureau/specialty-html.js',
  './css/equipment.css',
  './js/equipment/view.js',
  './js/equipment/memo.js',
  './js/fiche/equipment.js',
  './js/data/equipment-catalog.json',
  './docs/memo-armures.pdf',
  './offline.html',
  './css/base.css',
  './css/components.css',
  './css/theme-parchment.css',
  './css/accueil.css',
  './css/fiche.css',
  './css/doodle.css',
  './css/carnaval.css',
  './js/auth.js',
  './js/app-check.js',
  './js/bureau-data.js',
  './js/bureau-view-lifecycle.js',
  './js/calendar.js',
  './js/carnaval.js',
  './js/carnaval-model.js',
  './js/middenheim-map.js',
  './js/data/carnaval-repository.js',
  './js/data/firebase-clients.js',
  './js/data/firebase-errors.js',
  './js/data/firebase-normalizers.js',
  './js/data/image-disk-cache.js',
  './js/data/image-thumbnail.js',
  './js/data/images-repository.js',
  './js/data/indices-repository.js',
  './js/data/pnjs-repository.js',
  './js/data/relations-repository.js',
  './js/data/repository-utils.js',
  './js/doodle.js',
  './js/enquetes.js',
  './js/enquetes-workspace.js',
  './js/enquetes-view-model.js',
  './js/enquetes-libelles.js',
  './js/enquetes-board-model.js',
  './js/enquetes-board.js',
  './js/enquetes-menu.js',
  './js/vendor/enquetes-d3.js',
  './js/vendor/enquetes-zip.js',
  './js/enquetes-workspace-bureau.js',
  './js/data/enquetes-domain.js',
  './js/data/enquetes-export.js',
  './js/enquetes-runtime.js',
  './js/enquetes-upload-limits.js',
  './css/enquetes-workspace.css',
  './js/firebase-config.js',
  './js/firebase-init.js',
  './js/layout.js',
  './js/pwa-entry.js',
  './js/load-generation.js',
  './js/main.js',
  './js/modal-origin.js',
  './js/maps.js',
  './js/pnjs.js',
  './js/contributions/client-core.js',
  './js/contributions/editor.js',
  './js/contributions/firebase-client.js',
  './js/contributions/managed-commands.js',
  './js/catalogue/referentiels-ui.js',
  './js/catalogue/referentiel-public.json',
  './js/catalogue/talents-sheet-snapshot.json',
  './js/catalogue/talent-source.js',
  './js/catalogue/impact-report.js',
  './js/catalogue/skill-migration.js',
  './js/catalogue/skill-resolver.js',
  './js/catalogue/skill-forms.js',
  './js/catalogue/talent-resolver.js',
  './js/referentiels.js',
  './js/fiche/career-model.js',
  './js/fiche/basic-skills.js',
  './js/fiche/skill-names.js',
  './js/fiche/xp.js',
  './js/fiche/v5.js',
  './js/fiche/outil-mj.js',
  './js/fiche/suivi-mj.js',
  './js/data/creature-keywords.js',
  './js/data/mots-cles-types.js',
  './js/data/montures-fiches.js',
  './js/data/donnees-communes.js',
  './js/fiche/derived.js',
  './js/fiche/export-import.js',
  './js/fiche/career-display.js',
  './js/fiche/published-catalogue-engine.js',
  './js/fiche/career-viewer.js',
  './js/fiche/commands.js',
  './js/data/fiche-catalog.json',
  './js/fiche-controller.js',
  './js/fiche-draft-store.js',
  './js/fiche-repository.js',
  './js/fiche-schema.js',
  './js/fiche-session-view.js',
  './referentiels.html',
  './css/referentiels.css',
  './css/career-viewer.css',
  './js/pnj-live-images.js',
  './js/pnj-graph-display.js',
  './js/pnj-graph-layout.js',
  './js/pnj-link-curves.js',
  './js/data/pnj-positions-repository.js',
  './js/pnj-groups.js',
  './js/pnj-group-picker.js',
  './js/pnj-notes-template.js',
  './js/pnj-enquetes-bridge.js',
  './js/pnj-graph-hulls.js',
  './js/pnj-graph-analysis.js',
  './js/protected-images.js',
  './js/protected-image-scope.js',
  './js/storage-reference.js',
  './js/protected-upload.js',
  './js/protected-upload-id.js',
  './js/protected-upload-journal.js',
  './js/protected-upload-recovery.js',
  './js/image-lifecycle.js',
  './js/pnj-integrity.js',
  './js/seal.js',
  './js/private-notes.js',
  './js/sheets.js',
  './js/ui-confirm.js',
  './js/utils.js',
  './js/visibility.js',
  // La ville dessinée (en réserve) et les images de l'accueil ne sont pas préchargées : l'app n'en a pas besoin.
  './js/accueil/ciel.js',
  './js/accueil/illustrations.js',
  './js/accueil/index.js',
  './js/accueil/lunes.js',
  './js/accueil/ville-peinte.js',
  './js/data/careers.json',
  './js/data/skills.json',
  './img/Bhelgi.webp',
  './img/Caelel.webp',
  './img/Elysia.webp',
  './img/Hellaya.webp',
  './img/Wren.webp',
  './img/pnj-default.webp',
  './img/pnj-default-medaillon.webp',
  './img/silhouettes/bhelgi.webp',
  './img/silhouettes/caelel.webp',
  './img/silhouettes/elysia.webp',
  './img/silhouettes/hellaya.webp',
  './img/silhouettes/wren.webp',
  './img/thumb-empire.webp',
  './img/thumb-vieux-monde.webp',
  './img/thumb-middenheim.webp',
  './favicon.svg',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './app/index.html',
  './css/fonts.css',
  './fonts/cinzel-latin.woff2',
  './fonts/crimson-text-latin-400.woff2',
  './fonts/crimson-text-latin-600.woff2',
  './fonts/crimson-text-latin-400-italic.woff2',
  './css/mobile-app.css',
  './css/mobile-fiche.css',
  './js/mobile/admin-route-controller.js',
  './js/mobile/app.js',
  './js/mobile/navigation-layout.js',
  './js/mobile/views/fiche-access.js',
  './js/mobile/views/fiche-detail.js',
  './js/mobile/views/fiche-principal.js',
  './js/mobile/views/fiche-aptitudes.js',
  './js/mobile/views/fiche-purchase-sheet.js',
  './js/mobile/views/fiche-carriere.js',
  './js/mobile/views/fiche-career-change.js',
  './js/mobile/views/fiche-spell-learn.js',
  './js/mobile/views/fiche-skill-learn.js',
  './js/mobile/views/fiche-specialty.js',
  './js/mobile/views/fiche-journal.js',
  './js/mobile/views/fiche-cancel-sheet.js',
  './js/mobile/views/fiche-resource-sheet.js',
  './js/mobile/views/fiche-pin-skill.js',
  './js/mobile/views/fiche-conflicts.js',
  './js/mobile/fiche-autosave.js',
  './js/mobile/views/fiche-transfer.js',
  './js/mobile/fiche-runtime.js',
  './js/mobile/fiche-catalogue.js',
  './js/mobile/fiche-aptitudes-model.js',
  './js/mobile/fiche-career-model.js',
  './js/mobile/fiche-model.js',
  './js/mobile/fiche-purchase.js',
  './js/mobile/fiche-skill-learn-model.js',
  './js/mobile/contribution-runtime.js',
  './js/mobile/drafts-store.js',
  './js/mobile/enquete-admin-list-model.js',
  './js/mobile/enquete-detail-model.js',
  './js/mobile/enquete-list-model.js',
  './js/mobile/enquetes-drafts-store.js',
  './js/mobile/enquetes-warm.js',
  './js/mobile/lifecycle.js',
  './js/mobile/mj-composition.js',
  './js/mobile/mj-pnjs-view.js',
  './js/mobile/mj-runtime.js',
  './js/mobile/pnj-detail-model.js',
  './js/mobile/pnj-list-model.js',
  './js/mobile/public-composition.js',
  './js/mobile/public-runtime.js',
  './js/mobile/router.js',
  './js/mobile/session.js',
  './js/mobile/stockage-secours.js',
  './js/mobile/store.js',
  './js/mobile/ui.js',
  './js/mobile/mise-a-jour.js',
  './js/mobile/pwa.js',
  './js/mobile/pwa-banner.js',
  './js/mobile/components/bottom-sheet.js',
  './js/mobile/components/sheet-physics.js',
  './js/mobile/components/filter-sheet.js',
  './js/mobile/components/indice-image.js',
  './js/mobile/components/pnj-picker.js',
  './js/mobile/components/pnj-relations-editor.js',
  './js/mobile/components/portrait-editor.js',
  './js/mobile/components/portrait.js',
  './js/mobile/views/enquete-detail.js',
  './js/mobile/views/enquete-edit.js',
  './js/mobile/views/enquetes-list.js',
  './js/mobile/views/enquetes-mj-list.js',
  './js/mobile/views/pnj-detail.js',
  './js/mobile/views/pnj-edit.js',
  './js/mobile/views/pnjs-list.js',
  // Ne pas cacher tout le dossier tiles/ ou les données Firebase.
];

const ASSETS_CDN = [
  'https://cdn.jsdelivr.net/npm/cropperjs@1.6.2/dist/cropper.esm.js',
  'https://cdn.jsdelivr.net/npm/cropperjs@1.6.2/dist/cropper.min.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const aTelecharger = await reprendreInchanges(cache);
    // Ressources locales : l'échec doit faire échouer l'installation.
    // cache: 'reload' contourne le cache HTTP (10 min sur GitHub Pages) : sans lui, une
    // version publiée juste après une visite précachait les anciens fichiers.
    await cache.addAll(aTelecharger.map(url => new Request(url, { cache: 'reload' })));
    // CDN : une panne ne doit pas empêcher l'installation du worker.
    await Promise.allSettled(ASSETS_CDN.map(u => reprendreOuAjouter(cache, u)));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map(async key => {
      if (key === IMAGE_CACHE_NAME) return false;
      if (key !== CACHE_NAME) return caches.delete(key);
      // Une version antérieure a pu mettre en cache une URL protégée ou opaque.
      // Le worker mis à jour purge aussi son cache courant, même sans bump.
      const cache = await caches.open(key);
      const requests = await cache.keys();
      await Promise.all(requests.map(async request => {
        const response = await cache.match(request);
        if (isProtectedNetworkRequest(request.url) || isStorageBlobRequest(request.url) || response?.type === 'opaque') {
          return cache.delete(request);
        }
        return false;
      }));
      return true;
    }));
    await self.clients.claim();
  })());
});

// Les blobs Storage ne doivent jamais entrer dans Cache Storage.
function isStorageBlobRequest(value) {
  try {
    const hostname = new URL(value).hostname;
    return hostname === 'storage.googleapis.com'
      || hostname === 'firebasestorage.googleapis.com'
      || hostname.endsWith('.firebasestorage.app');
  } catch { return false; }
}

function isProtectedNetworkRequest(value) {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return true;
    const hostname = url.hostname.toLowerCase();
    return hostname === 'firestore.googleapis.com'
      || hostname === 'identitytoolkit.googleapis.com'
      || hostname === 'securetoken.googleapis.com'
      || hostname === 'firebaseappcheck.googleapis.com'
      || hostname === 'firebasestorage.googleapis.com'
      || hostname === 'storage.googleapis.com'
      || hostname.endsWith('.firebasestorage.app')
      || hostname.endsWith('.firebaseio.com')
      || hostname.endsWith('.firebasedatabase.app')
      || hostname.endsWith('.cloudfunctions.net')
      || (hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/'))
      || (hostname === 'www.gstatic.com' && url.pathname.startsWith('/recaptcha/'))
      || (hostname === 'www.google.com' && url.pathname.startsWith('/recaptcha/'))
      || hostname === 'recaptcha.google.com'
      || hostname === 'docs.google.com';
  } catch { return true; }
}

function isCacheableResponse(response, value) {
  return response?.ok === true
    && response.type !== 'opaque'
    && !isProtectedNetworkRequest(value);
}

self.addEventListener('fetch', event => {

  // Les données Firebase, Auth, Storage, App Check et les blobs restent hors Cache Storage.
  if (event.request.method !== 'GET'
      || isStorageBlobRequest(event.request.url)
      || isProtectedNetworkRequest(event.request.url)) {
    return;
  }

  const url = new URL(event.request.url);
  const acceptHeader = event.request.headers.get('accept');
  const isSameOrigin = url.origin === self.location.origin;
  // La mise à jour automatique lit ici la version en ligne : une copie la tromperait hors connexion.
  if (isSameOrigin && url.pathname.endsWith('/sw.js')) return;

  // Détection des fichiers de code locaux (HTML, CSS, JS) qui changent à chaque mise à jour
  const isCodeAsset = isSameOrigin && (
    event.request.mode === 'navigate' ||
    (acceptHeader && acceptHeader.includes('text/html')) ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.js')
  );

  const navigation = event.request.mode === 'navigate';
  const chemin = isSameOrigin ? cheminPrecache(url) : null;
  const verifiees = navigation || !chemin ? null : empreintesVerifiees;

  if (isCodeAsset) {
    // Stratégie Network First avec contournement du cache HTTP du navigateur pour garantir la fraîcheur.
    // Une copie dont le contenu est exactement celui du site évite seulement de le redemander.
    const demander = () => fetch(new Request(event.request, { cache: 'no-cache' }));
    const reseau = verifiees
      ? copieVerifiee(chemin, verifiees).then(copie => copie || demander())
      : demander();
    if (navigation) {
      empreintesVerifiees = chemin === './app/index.html' ? verifierEmpreintes(chemin, reseau.then(page => page.clone())) : null;
      if (empreintesVerifiees) event.waitUntil(empreintesVerifiees);
    }
    event.respondWith(
      reseau
        .then(response => {
          if (!copiesServies.has(response) && isCacheableResponse(response, event.request.url)) {
            const resClone = response.clone();
            return caches.open(CACHE_NAME)
              .then(cache => cache.put(event.request, resClone))
              .catch(() => {})
              .then(() => response);
          }
          return response;
        })
        .catch(async () => {
          const enCache = await caches.match(event.request);
          if (enCache) return enCache;
          if (event.request.mode === 'navigate') {
            // Les URL a parametres (fiche.html?char=, carte.html?map=) ne
            // correspondent pas a la page pre-cachee : ignorer la query string
            // avant de conclure a l'absence de cache.
            const coque = url.pathname.endsWith('/app/')
              ? await caches.match(new URL('./app/index.html', self.location.href).href)
              : await caches.match(event.request, { ignoreSearch: true });
            if (coque) return coque;
            return (await caches.match('./offline.html'))
              || new Response('Hors ligne', { status: 503, statusText: 'Hors ligne' });
          }
          return new Response('', { status: 504, statusText: 'Hors ligne' });
        })
        .then(response => navigation ? response : aRedemander(response))
    );
  } else {
    // Stratégie Stale-While-Revalidate pour les autres ressources (images, CDNs, etc.)
    const demande = verifiees
      ? copieVerifiee(chemin, verifiees).then(copie => copie || fetch(event.request))
      : fetch(event.request);
    const updatePromise = demande
      .then(async response => {
        if (!copiesServies.has(response) && isCacheableResponse(response, event.request.url)) {
          try {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(event.request, response.clone());
          } catch { /* Le réseau reste utilisable si le cache est plein. */ }
        }
        return response;
      })
      .catch(() => new Response('', { status: 504, statusText: 'Hors ligne' }));
    event.waitUntil(updatePromise.catch(() => {}));
    event.respondWith(
      caches.match(event.request)
        .catch(() => null)
        .then(cachedResponse => cachedResponse || updatePromise)
    );
  }
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (event.data?.type === 'GET_VERSION' && event.ports?.[0]) {
    event.ports[0].postMessage({ version: APP_VERSION, cacheName: CACHE_NAME });
  }
});

// Reprend dans `cache` les fichiers inchangés, depuis les copies déjà sur l'appareil, et renvoie ceux qui restent à
// télécharger. GitHub Pages redate tous les fichiers à chaque publication : sans ce tri, chaque version retéléchargeait
// tout le site. Le contenu de la copie est vérifié, pas seulement son nom. Au moindre doute, on télécharge.
async function reprendreInchanges(cache) {
  try {
    const reponse = await fetch(new Request('./empreintes.json', { cache: 'reload' }));
    const { version, fichiers } = await reponse.json();
    if (version !== APP_VERSION) return ASSETS_LOCAUX;
    const anciens = await reservesDeCode();
    const repris = await Promise.all(ASSETS_LOCAUX.map(async url => {
      const copie = await copieIdentique(anciens, url, fichiers[url]);
      if (copie) await cache.put(new Request(url), copie);
      return Boolean(copie);
    }));
    return ASSETS_LOCAUX.filter((_, i) => !repris[i]);
  } catch { return ASSETS_LOCAUX; }
}

// Bibliothèques externes : leur adresse porte leur version, une copie déjà présente est encore la bonne.
async function reprendreOuAjouter(cache, url) {
  const copie = await caches.match(url);
  return copie?.ok && copie.type !== 'opaque' ? cache.put(url, copie) : cache.add(url);
}

async function reservesDeCode() {
  return Promise.all((await caches.keys()).filter(nom => nom.startsWith('wfrp-cache-')).map(nom => caches.open(nom)));
}

async function empreinteDe(reponse) {
  const condense = await self.crypto.subtle.digest('SHA-256', await reponse.arrayBuffer());
  return [...new Uint8Array(condense)].map(o => o.toString(16).padStart(2, '0')).join('').slice(0, 16);
}

async function copieIdentique(reserves, url, empreinte) {
  if (!empreinte) return null;
  for (const reserve of reserves) {
    const copie = await reserve.match(url, { ignoreVary: true });
    if (copie?.ok && await empreinteDe(copie.clone()) === empreinte) return copie;
  }
  return null;
}

// À chaque ouverture de l'app, les empreintes en ligne disent quels fichiers ont changé : seuls ceux-là sont redemandés.
// Elles ne valent que si la page reçue du réseau porte la sienne ; sinon (publication en cours, liste oubliée, lenteur),
// null : tout est redemandé au site. Perdues quand le navigateur arrête le worker, elles reviennent à l'ouverture suivante.
const DELAI_EMPREINTES_MS = 2000;
const copiesServies = new WeakSet();
let empreintesVerifiees = null;

function verifierEmpreintes(chemin, page) {
  const verification = Promise.all([
    fetch(new Request('./empreintes.json', { cache: 'no-cache' })).then(reponse => reponse.json()),
    page.then(empreinteDe),
    caches.open(CACHE_NAME),
    reservesDeCode(),
  ]).then(([{ fichiers }, empreinte, courante, reserves]) => fichiers[chemin] === empreinte ? { fichiers, courante, reserves } : null);
  // Le délai court à partir de la page : un réseau lent ne fait pas perdre la liste, une liste perdue ne bloque rien.
  const delai = page.then(() => new Promise(resolve => { self.setTimeout(resolve, DELAI_EMPREINTES_MS, null); }));
  return Promise.race([verification, delai]).catch(() => null);
}

async function copieVerifiee(chemin, verifiees) {
  try {
    const connues = await verifiees;
    if (!connues) return null;
    const empreinte = connues.fichiers[chemin];
    const copie = await copieIdentique([connues.courante], chemin, empreinte);
    if (copie) copiesServies.add(copie);
    // Prise dans la réserve d'une autre version, elle doit rejoindre celle-ci : sans cela, hors ligne, l'ancienne reviendrait.
    return copie || await copieIdentique(connues.reserves, chemin, empreinte);
  } catch { return null; }
}

// « ./js/auth.js » pour un fichier d'ASSETS_LOCAUX, null pour tout autre.
function cheminPrecache(url) {
  const racine = new URL('./', self.location.href).pathname;
  if (url.search || !url.pathname.startsWith(racine)) return null;
  const chemin = './' + url.pathname.slice(racine.length);
  const fichier = chemin.endsWith('/app/') ? chemin + 'index.html' : chemin;
  return ASSETS_LOCAUX.includes(fichier) ? fichier : null;
}

// GitHub Pages autorise le navigateur à garder un fichier 10 minutes. Sans ceci, une page rechargée reprenait l'ancien
// code en mémoire sans même consulter ce worker : nouvelle page, ancien code.
function aRedemander(reponse) {
  if (!reponse?.ok) return reponse;
  const headers = { ...Object.fromEntries(reponse.headers || []), 'cache-control': 'no-cache' };
  return new Response(reponse.body, { status: reponse.status, statusText: reponse.statusText, headers });
}
