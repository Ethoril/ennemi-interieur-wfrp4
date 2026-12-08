# C-02a — CSP `carte.html`, dépôt `map_pins` injectable & fixture QA locale `carte-qa.html`

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) et [`README.md`](README.md). Ce brief ouvre la CSP de `carte.html` pour Firebase/App Check, crée le dépôt temps réel injectable `js/data/map-pins-repository.js` (avec reprise automatique après maintenance Enquêtes), et pose la fixture locale `tools/fixtures/carte-qa.html` permettant de tester visuellement les cartes hors production malgré App Check.

| | |
|---|---|
| Objectif | Mettre à jour la CSP de `carte.html`, créer le dépôt `map_pins` injectable avec gestion `enq_control/public` et fournir une fixture locale testable sur `localhost` |
| Fichiers | **nouveaux** `js/data/map-pins-repository.js`, `tools/fixtures/carte-qa.html`, `tools/fixtures/carte-qa.js`, `tools/map-pins-repository.test.mjs` ; modifiés `carte.html`, `sw.js`, `package.json` |
| Serveur / Règles | Non |
| Dépend de | [`C-01b`](C-01b-cascades-map-pins.md) |

---

## À faire

### 1. CSP complète sur `carte.html`
Mettre à jour la balise `<meta http-equiv="Content-Security-Policy">` de `carte.html` en s’alignant sur la CSP éprouvée d’`enquetes.html` **tout en conservant** `https://unpkg.com` pour Leaflet :
- `script-src` : ajouter `https://www.gstatic.com`, `https://apis.google.com`, `https://www.google.com`, `https://www.gstatic.com/recaptcha/`, `https://*.firebaseapp.com` (en gardant `https://unpkg.com`) ;
- **`frame-src` (OBLIGATOIRE — actuellement absente de `carte.html`, hérite de `'self'`)** : ajouter `frame-src https://*.firebaseapp.com https://*.google.com https://accounts.google.com https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/` (sans quoi la connexion Google et reCAPTCHA Enterprise App Check échouent) ;
- `img-src` : ajouter `https://firebasestorage.googleapis.com`, `https://*.firebasestorage.app`, `https://*.googleusercontent.com` ;
- `connect-src` : ajouter `https://*.googleapis.com` (couvre Firestore et `content-firebaseappcheck.googleapis.com`), `https://*.firebasestorage.app`, `https://*.firebaseapp.com`, `https://europe-west1-campagne-wrpg.cloudfunctions.net`, `https://apis.google.com`, `https://www.gstatic.com`, `https://www.google.com/recaptcha/`.

### 2. Dépôt client injectable (`js/data/map-pins-repository.js`)
1. **Aligner l’injection sur la convention du projet (`js/data/pnjs-repository.js`)** :
   - Exporter `createMapPinsRepository({ sdk, client, controlClient = client })` (avec un adaptateur bureau par défaut `createBureauMapPinsClient(...)` chargé uniquement pour `carte.html` / bureau afin que les vues mobiles de `C-04` puissent injecter leurs propres clients isolés sans coupler `pnj-detail.js` à `firebase-init.js`).
   - Exposer aussi les aides pures d’URL et de libellés : `mapPinUrl({ mapId, pinId, prefix = '' })`, `locateOnMapUrl({ targetType, targetId, mapId = 'empire', prefix = '' })`, et `MAP_LABELS` (issus de `MAP_BOUNDS` de `js/data/map-pins-domain.js`).
2. **Souscriptions par zone & reprise automatique après maintenance (`enq_control/public`)** :
   - **CRITIQUE** : `firestore.rules` conditionne la lecture `zone == 'commun'` à `enqOpen()`, qui devient faux le temps de toute cascade (`enqMaintenance != null`). Un `onSnapshot` rejeté en `permission-denied` **ne se relance pas tout seul** : les épingles `commun` disparaîtraient jusqu’au rechargement de la page !
   - À l’image de `js/enquetes-runtime.js`, écouter `doc(db, 'enq_control/public')` dès qu’un utilisateur est authentifié :
     - quand `maintenance === true` ou `active === false`, détacher proprement l’écoute `commun` (sans erreur bruitée en console) et conserver le dernier état ou afficher un statut discret ;
     - dès que `maintenance` repasse à `false` et `active === true`, ré-attacher automatiquement l’écoute `commun`.
   - Sur `subscribeMap({ mapId, isMember, isAdmin, onChange, onError })` :
     - toujours : `where('mapId', '==', mapId), where('zone', '==', 'public')` ;
     - si membre actif et `!maintenance` : `where('mapId', '==', mapId), where('zone', '==', 'commun')` ;
     - si MJ (`isAdmin`) : `where('mapId', '==', mapId), where('zone', '==', 'mj')`.
   - Exposer `subscribePinsForTarget({ targetType, targetId, isMember, isAdmin, onChange, onError })` avec la même logique de reprise `enq_control/public`, ainsi que `savePin(cmd)` / `deletePin(cmd)` via `httpsCallable(functions, 'executeMapPinCommand')`.
   - À la déconnexion (`!user`), révoquer immédiatement les listeners `commun`, `mj` et `enq_control/public` et purger toute épingle non publique de la mémoire.

### 3. Fixture QA locale (`tools/fixtures/carte-qa.html` & `carte-qa.js`)
App Check bloquant Firestore sur `localhost`, créer une fixture légère autonome (modèle de `tools/fixtures/enquetes-qa.html`) pour permettre la recette visuelle locale de `C-02b` et `C-03` :
- Charge Leaflet, `css/base.css`, `css/components.css`, `css/theme-parchment.css` (et `css/map-pins.css` dès `C-02b`).
- Lit `?map=empire|vieux-monde|middenheim`, `?role=anonyme|joueur|mj`, `?theme=dark|parchment`, `?pin=...` et `?pinTargetType=...&pinTargetId=...`.
- Injecte un faux dépôt `map-pins-repository` en mémoire pré-rempli d’épingles **100 % fictives et génériques** (ex. « Quai du Nord », « Marchand suspect », « Affaire du Quai », « Cachette secrète MJ » — aucune donnée de la campagne !) avec simulation de sauvegarde, suppression, conflit `aborted` et bascule de maintenance.

### 4. Précache & tests
1. Ajouter `'./js/data/map-pins-repository.js'` dans `ASSETS_LOCAUX` de `sw.js`.
2. Créer `tools/map-pins-repository.test.mjs` et l’ajouter à `npm run check` dans `package.json`.

---

## Tests

Dans `tools/map-pins-repository.test.mjs` :
- Isolation des requêtes : anonyme → `public` seul ; membre → `public + commun` ; MJ → `public + commun + mj` ; déconnexion → désinscription et purge immédiate des épingles protégées.
- **Reprise après maintenance** : simuler un passage de `enq_control/public` à `{ active: true, maintenance: true }` puis `{ active: true, maintenance: false }` → l’écoute `commun` se détache proprement puis se ré-attache automatiquement sans fuite de listener.
- `mapPinUrl` et `locateOnMapUrl` pour bureau (`prefix: ''`) et mobile (`prefix: '../'`).

---

## Recette

- [ ] `npm run check`, `npm run lint` verts.
- [ ] `http://localhost:8000/tools/fixtures/carte-qa.html` se charge sans erreur console (sombre + `?theme=parchment`, `?map=empire`, `?map=vieux-monde`, `?map=middenheim`).

---

## Commit

```text
feat(cartes): ajouter la CSP Firebase, le dépôt d'épingles injectable et la fixture QA
```
