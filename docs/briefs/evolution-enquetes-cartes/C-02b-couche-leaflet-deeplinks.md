# C-02b — Couche d’épingles Leaflet, popups, deep-links & routage `evenements`

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) et [`README.md`](README.md). Ce brief construit la couche visuelle d’épingles filtrables sur les 3 cartes Leaflet (`empire`, `vieux-monde`, `middenheim`), la branche dans `js/maps.js` sans perturber l’outil Règle ni les repères Middenheim, et ajoute le routage des deep-links (y compris `evenements` dans `js/enquetes-workspace.js`).

| | |
|---|---|
| Objectif | Afficher les épingles `map_pins` filtrables sur les 3 cartes Leaflet avec popups sûrs, cohabitation Règle/Middenheim, deep-links `?map=&pin=` et thèmes sombre/parchemin |
| Fichiers | **nouveaux** `js/map-pins.js`, `css/map-pins.css`, `tools/map-pins-ui.test.mjs` ; modifiés `carte.html`, `js/maps.js`, `js/enquetes-workspace.js`, `css/theme-parchment.css`, `tools/fixtures/carte-qa.html`, `tools/fixtures/carte-qa.js`, `sw.js`, `package.json` |
| Serveur / Règles | Non |
| Dépend de | [`C-02a`](C-02a-csp-depot-fixture-cartes.md) |

---

## À faire

### 1. Couche d’épingles Leaflet (`js/map-pins.js`) & branchement dans `js/maps.js`
1. **Fonctions pures de géométrie et de filtrage** (exportées par `js/map-pins.js`, testables sans Leaflet) :
   - `pinToLatLng(pin, refZoom = 32)` → `[pin.y / refZoom, pin.x / refZoom]` (identique aux `L.circleMarker` de `js/maps.js`).
   - `latLngToPinCoords(latlng, mapId, refZoom = 32)` → `{ x, y }` borné à `MAP_BOUNDS[mapId]`.
   - `filterVisiblePins(pins, { layers, search })` : filtre par calque (`pnj`, `enquete` qui regroupe `enquete | document | evenement`, `lieu`, `mj`) et recherche texte sans accent.
2. **Branchement explicite dans `js/maps.js`** :
   - `js/maps.js` s’exécute aujourd’hui au niveau du module sans rien exporter. Le faire importer `mountMapPins` depuis `./map-pins.js` (dans la branche `if (config)`) en lui passant un objet de contexte explicite : `{ map, mapId, config, bounds, refZoom: REF_ZOOM, placeLayerGroup, onMeasureModeChange, deactivateMeasure, repository }`.
   - Placer les repères statiques `L.circleMarker` (avec `bindTooltip`) de `MIDDENHEIM_MAP.places` dans un `L.layerGroup()` dédié (`placeLayerGroup`) afin qu’ils puissent être cochés/décochés comme le calque *« Repères de la cité »* dans le panneau de couches, sans modifier leur comportement existant.
   - **CRITIQUE — Cohabitation avec la Règle** : exposer un abonnement `onMeasureModeChange(listener)` dans `js/maps.js` appelé lors de `startDrawing()` (`true`) et `stopDrawing()` / `deactivateMeasure()` (`false`). Quand le tracé Règle est actif, désactiver l’interactivité des épingles (`pointer-events: none` sur le conteneur/marqueurs d’épingles) pour qu’aucun clic de mesure ne soit intercepté par une épingle ! Rétablir dès la sortie du tracé.
3. **Panneau de couches, marqueurs & popups accessibles** :
   - Ajouter un panneau de couches compact et repliable dans `carte.html` (classe `.map-pins-ui`, positionné en CSS sans jamais chevaucher `#map-back`, `#map-title`, `#measure-btn` ni `#measure-panel`, y compris en 375 px).
   - Construire chaque icône `L.divIcon` avec classes sémantiques `.map-pin`, `.map-pin--<targetType>`, `.map-pin--mj` et texte/SVG échappés (`esc()`), **zéro couleur littérale en JS**.
   - Construire le contenu de chaque popup par **DOM pur** (`createElement` + `textContent`, passé à `bindPopup(element)`) :
     - titre, badge de type (`PNJ`, `Enquête`, `Pièce`, `Événement`, `Lieu`) et badge `Secret MJ` si `zone === 'mj'` ;
     - `note` si renseignée ;
     - lien d’ouverture directe :
       - `pnj` → `pnjs.html?id=${encodeURIComponent(pin.targetId)}` (« Ouvrir la fiche PNJ ») ;
       - `enquete` / `document` / `evenement` → `enquetes.html?id=${encodeURIComponent(pin.targetId)}` (« Ouvrir dans Enquêtes »).
4. **Routage des `evenements` dans `js/enquetes-workspace.js`** :
   - Dans `renderDetail()` de `js/enquetes-workspace.js`, si l’objet sélectionné est de type `'evenements'` (`r.type === 'evenements'`) et que son enquête parente `r.enquete` existe, afficher le dossier parent (`renderDossier`) en basculant sur sa chronologie (onglet `'timeline'` sur mobile) et en mettant en évidence l’événement ciblé (au lieu de tomber dans le repli brut).
5. **Deep-link `?map=<mapId>&pin=<pinId>`** :
   - Dès que l’épingle correspondante arrive du snapshot, centrer la carte dessus (`map.setView(latLng, Math.max(map.getZoom(), 3))`), ouvrir son popup et appliquer brièvement `.map-pin--highlight` (désactivée sous `prefers-reduced-motion`). Si introuvable après le premier chargement complet, afficher un statut discret (« Épingle introuvable ou accès requis »).
6. **Connexion optionnelle dans le panneau de couches** :
   - Si non connecté, afficher un bouton discret *« 🔑 Connexion groupe »* (`loginWithGoogle()`) indiquant que les épingles d’enquête nécessitent la connexion membre. Une fois connecté, afficher le rôle (`Joueur` / `MJ`) et la déconnexion.

### 2. CSS (spécificité parchemin maîtrisée), fixture & précache
1. Créer `css/map-pins.css` : poser les jetons `--map-pin-*` sur `.map-pins-ui` / `.leaflet-container` (et non sur `:root` seul) et leurs surcharges thème clair sur `[data-theme="parchment"] .map-pins-ui` et `[data-theme="parchment"] .leaflet-container` (ou dans `css/theme-parchment.css` avec spécificité supérieure), en rendant également lisibles les contrôles existants de `carte.html` (`#map-back`, `#measure-panel`, popups Leaflet) en thème parchemin.
2. Charger `css/map-pins.css` dans `carte.html` et `tools/fixtures/carte-qa.html` et brancher `mountMapPins` dans `tools/fixtures/carte-qa.js`.
3. Ajouter `'./css/map-pins.css'` et `'./js/map-pins.js'` dans `ASSETS_LOCAUX` de `sw.js`.
4. Créer `tools/map-pins-ui.test.mjs` et l’ajouter à `npm run check` dans `package.json`.

---

## Pièges à éviter

- **Ne jamais casser `createRouteImage` (`js/maps.js`)** : la capture PNG de l’outil Règle lit les tuiles `<img>` dans `.leaflet-tile-pane` ; les marqueurs `divIcon` vivent dans `.leaflet-marker-pane` et ne doivent perturber ni les tuiles ni les clics de mesure.
- **`map=middenheim`** : `#measure-btn` reste masqué sur Middenheim (`L.imageOverlay`), mais les épingles `map_pins` fonctionnent sur **les 3 cartes** (`empire`, `vieux-monde`, `middenheim`).
- **Zéro fuite XSS** : DOM pur dans `bindPopup(el)` et `esc()` systématique dans `L.divIcon({ html })`.

---

## Tests

Dans `tools/map-pins-ui.test.mjs` (et `tools/enquetes-workspace.test.mjs` pour le routage `evenements`) :
- `pinToLatLng` et `latLngToPinCoords` (bornage `middenheim` 2000×1340, `vieux-monde` 8192×7181, `empire` 8192×8192).
- `filterVisiblePins` (calques PNJ / Enquêtes / Lieux / Secret MJ + recherche sans accent).
- Résolution du deep-link `?pin=`.
- Ouverture d’un `id` pointant vers un `evenements` dans `enquetes-workspace.js` → ouvre le dossier parent et met en évidence l’événement.

---

## Recette

- [ ] `npm run check`, `npm run lint` verts.
- [ ] **En local sur `tools/fixtures/carte-qa.html`** (`?map=empire`, `?map=vieux-monde`, `?map=middenheim`, `?role=anonyme|joueur|mj`, `?theme=dark|parchment`, bureau + 375 px dans les outils du navigateur) :
  - Panneau de couches repliable sans chevauchement avec `#map-back` et `#measure-btn`.
  - Deep-link `?pin=` centre et ouvre le popup.
  - Outil Règle utilisable sans interception des clics par les épingles ; export PNG toujours fonctionnel ; repères Middenheim (`L.circleMarker`) filtrables.
  - Console navigateur vierge (0 erreur CSP).

---

## Commit

```text
feat(cartes): afficher les épingles filtrables, les popups et les liens profonds
```
