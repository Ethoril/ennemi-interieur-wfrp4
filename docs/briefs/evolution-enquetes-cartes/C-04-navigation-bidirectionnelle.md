# C-04 — Navigation bidirectionnelle : Cartes ↔ PNJs & Enquêtes (bureau et mobile)

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) et [`README.md`](README.md). Ce brief boucle l’intégration transversale : voir directement sur les fiches PNJ, les dossiers d’enquête, les pièces et la chronologie où chaque élément est épinglé sur les cartes, et ouvrir/localiser d’un clic depuis le bureau comme depuis l’app mobile.

| | |
|---|---|
| Objectif | Afficher les localisations épinglées dans `pnjs.html`, `enquetes.html` et `app/`, et ajouter les actions « Voir sur la carte » et « Localiser sur une carte » sans recréer les abonnements à chaque rendu ni casser l’auth mobile |
| Fichiers | `js/data/map-pins-repository.js`, `js/pnjs.js`, `js/enquetes-runtime.js`, `js/enquetes-workspace.js`, `js/mobile/app.js`, `js/mobile/views/pnj-detail.js`, `js/mobile/pnj-detail-model.js` *(si projection pure)*, `css/components.css`, `css/enquetes-workspace.css`, `css/mobile-app.css`, `tools/map-pins-ui.test.mjs` |
| Serveur / Règles | Non (utilise l’index `(targetType, targetId, zone)` posé en [`C-01a`](C-01a-modele-service-regles-map-pins.md)) |
| Dépend de | [`C-02b`](C-02b-couche-leaflet-deeplinks.md), [`C-03`](C-03-edition-epingles-carte.md) |

---

## À faire

### 1. Intégration dans `pnjs.html` (`js/pnjs.js`)
1. Dans `openPanel(d)` (en gardant l’abonnement indexé par `d.id`, sans le recréer lors des réécritures temps réel sur le même PNJ) :
   - S’abonner aux épingles du PNJ courant (`targetType: 'pnj', targetId: d.id`) via `map-pins-repository.js` avec garde de génération (`panelIsCurrent()`), reprise automatique `enq_control/public` et nettoyage dans `closePanel()` / `pagehide`.
   - Dans les métadonnées (`Lieu`) ou une ligne dédiée **« Localisations »** :
     - afficher un lien pilule **« 🗺 <label> · <Nom carte> »** pointant vers `mapPinUrl({ mapId, pinId })` pour chaque épingle trouvée (avec badge `Secret MJ` si `pin.zone === 'mj'`) ;
     - si connecté membre/MJ, ajouter un lien/menu discret **« ＋ Localiser sur une carte »** pointant vers `locateOnMapUrl({ targetType: 'pnj', targetId: d.id, mapId })` (choix parmi les 3 cartes).

### 2. Intégration dans `enquetes.html` et Enquêtes mobile (`js/enquetes-runtime.js`, `js/enquetes-workspace.js`)
1. **Abonnements hors rendu & client partagé** :
   - Exposer `subscribeMapPins({ targetType, targetId, onChange, onError })` directement sur le client retourné par `js/enquetes-runtime.js` (afin que `js/enquetes-workspace.js` n’importe jamais `js/firebase-init.js` directement et reste 100 % injectable dans les tests et fixtures QA).
   - **CRITIQUE — Ne pas recréer l’abonnement dans `renderDossier` / `renderPiece`** : ces fonctions sont rappelées à chaque `render()` ! Gérer l’abonnement `map_pins` **hors du rendu**, indexé par l’identifiant d’objet/jeu d’identifiants ouvert (`dossier` + ses `evenements`, ou `piece`), avec réutilisation si la clé n’a pas changé et nettoyage strict lors d’un changement de cible, de déconnexion ou d’`unmount()`.
2. **Dossier ouvert (`renderDossier`)** :
   - Afficher les badges de localisations liées au dossier (et aux événements de sa chronologie) sous forme de liens `<a>` cliquables vers `mapPinUrl({ mapId, pinId, prefix: layout === 'mobile' ? '../' : '' })`.
   - Dans `objectActions(r)` (menu `⋯` du dossier et d’une pièce) : si l’utilisateur est membre actif (hors objet `user:*`, qui ne peut pas être épinglé), ajouter **« Localiser sur une carte »** (choix de carte *Empire / Vieux Monde / Middenheim*).
3. **Pièce ouverte (`renderPiece`)** :
   - Afficher les badges de localisations épinglées dans la section méta/liens de `.enq-piece-sheet`.

### 3. Intégration dans la fiche PNJ mobile (`js/mobile/app.js` & `js/mobile/views/pnj-detail.js`)
1. **CRITIQUE — Répartition exacte des 3 zones clients dans `app/` mobile** :
   - `createPublicMobileClient` (`mobile-public`) **n’a pas d’authentification** (`js/data/firebase-clients.js`) : les règles Firestore `enqMember()` rejetteraient systématiquement toute requête `zone == 'commun'` lancée depuis `mobile-public`.
   - Dans `js/mobile/app.js`, assembler un petit service `subscribePnjMapPins({ pnjId, onChange, onError })` injecté dans `createPnjDetailView(...)` selon les 3 zones réelles de l’architecture mobile :
     - **`public`** : écouté via le client `mobile-public` (disponible même hors connexion / visiteur anonyme) ;
     - **`commun`** : chargé **paresseusement** via l’app Firebase par défaut authentifiée (`js/firebase-init.js`, déjà partagée en connexion unique depuis v2.44.2 par `enquetes-runtime.js`, `fiche-runtime.js` et `mj-runtime.js`), uniquement lorsqu’un utilisateur membre est connecté et que `enq_control/public` indique `active && !maintenance` ;
     - **`mj`** : écouté exclusivement via le client mémoire `mobile-mj` (`mjSession`) lorsque la session MJ est active (zéro persistance disque pour les épingles secrètes MJ).
2. Dans `js/mobile/views/pnj-detail.js` :
   - Afficher la section/les liens « Voir sur la carte » à partir de ce service injecté (avec `prefix: '../'` pour pointer vers `../carte.html?map=...&pin=...`), en respectant la CSP stricte de `app/index.html` (zéro attribut `style=`, `createElement` + `textContent`).
   - Nettoyer l’abonnement dans `unmount()` (et vérifier que tout module local importé depuis `js/mobile/app.js` figure dans `ASSETS_LOCAUX` de `sw.js`, vérifié par `tools/m6-02-service-worker.test.mjs`).

---

## Pièges à éviter

- **Chemins relatifs dans `app/`** : `app/index.html` vit sous `/app/` ; toujours utiliser `prefix: '../'` sous `layout === 'mobile'` et dans `js/mobile/`.
- **Visiteur anonyme sur `pnjs.html` et `app/`** : n’écouter **que** `where('zone', '==', 'public')` (zéro requête `commun`/`mj` et zéro erreur de permission console).
- **Stabilité du panneau `openPanel` (`js/pnjs.js`)** : ne pas faire sauter le focus ni réinitialiser un formulaire de relation ouvert à l’arrivée asynchrone des épingles.
- **Ne pas proposer « Localiser sur une carte » pour un document `user:*` ou une `notes`** : le serveur interdit d’épingler toute cible personnelle (`C-01a`).

---

## Tests

Étendre `tools/map-pins-ui.test.mjs` (et ajouter un test d’injection mobile) :
- Test d’injection sur `createPnjDetailView` : vérifie la délégation vers le service injecté (zones `public` / `commun` / `mj`), le rendu sans attribut `style`, les liens `../carte.html?map=...&pin=...` et la désinscription à `unmount()`.
- Test dans `enquetes-workspace` sur faux DOM (bureau et mobile) : présence des liens carte sans attribut `style`, absence d’action « Localiser » sur un objet `user:*`, et vérification qu’un second `render()` sur le même dossier **ne recrée pas** l’abonnement `subscribeMapPins`.

---

## Recette

- [ ] `npm run check`, `npm run lint` verts.
- [ ] **En local sur `tools/fixtures/enquetes-qa.html`** (bureau + `?layout=mobile`, sombre + `?theme=parchment`) : badges de localisations visibles sur dossier, pièce et chronologie, console vierge.
- [ ] **Vérification contrôlée en production (après clôture [`C-05`](C-05-cloture-lot-cartes.md))** :
  - Aller-retour `pnjs.html` ↔ `carte.html` (anonyme, joueur, MJ).
  - Aller-retour `enquetes.html` et `app/#/pnjs/<id>` / `app/#/enquetes/<id>` ↔ `carte.html` (en vérifiant que le joueur mobile connecté voit bien ses épingles `public + commun`, et que le MJ voit `public + commun + mj`).
  - Thème sombre + parchemin (via bouton de thème), largeur 375 px dans les outils du navigateur, console vierge.

---

## Commit

```text
feat(cartes): ajouter la navigation bidirectionnelle avec les PNJs et les enquêtes
```
