# C-03 — Pose, déplacement et édition d’épingles sur `carte.html`

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) et [`README.md`](README.md). Ce brief ajoute l’édition interactive des épingles (`executeMapPinCommand`) directement sur la carte pour les membres autorisés et le MJ.

| | |
|---|---|
| Objectif | Permettre de poser une épingle au clic ou au clavier, de choisir une cible PNJ/Enquête/Document/Événement ou un lieu libre, de déplacer par glisser-déposer, de modifier et de supprimer |
| Fichiers | `carte.html`, `js/map-pins.js`, `js/maps.js`, `css/map-pins.css`, `tools/fixtures/carte-qa.html`, `tools/fixtures/carte-qa.js`, `tools/map-pins-ui.test.mjs` |
| Serveur / Règles | Non (utilise `executeMapPinCommand` créé en [`C-01a`](C-01a-modele-service-regles-map-pins.md)) |
| Dépend de | [`C-02b`](C-02b-couche-leaflet-deeplinks.md) |

---

## À faire

### 1. Mode « 📍 Épingler » sur `carte.html`
1. Ajouter dans `carte.html` un bouton `#pin-mode-btn` (`hidden` par défaut tant que l’utilisateur n’est ni MJ ni membre actif de la campagne).
2. **Exclusion mutuelle avec l’outil Règle (`📐 Règle`)** :
   - Activer « 📍 Épingler » désactive proprement le mode Règle s’il était actif (`deactivateMeasure()`) ; inversement, activer « 📐 Règle » quitte le mode Épingler.
3. Quand le mode Épingler est actif :
   - Curseur `crosshair` sur le conteneur carte (`.pin-mode-active`).
   - Message d’aide accessible (`role="status"`) : *« Cliquez sur la carte pour poser une épingle, ou utilisez Épingler au centre. Échap pour annuler. »*
   - Un clic sur la carte convertit `[latlng.lat, latlng.lng]` en pixels `{ x, y }` via `latLngToPinCoords(...)` et ouvre le dialogue de création.
   - Touche `Échap` quitte le mode Épingler.

### 2. Dialogue accessible de création / modification d’épingle (`<dialog id="pin-editor-dialog">`)
1. Construire un `<dialog>` natif dans `carte.html` (fermeture sur `Échap`, retour du focus au déclencheur) :
   - **Type de cible** (`<select>`) : `pnj`, `enquete`, `document`, `evenement`, `lieu`.
   - **Sélecteur de cible dynamique avec recherche instantanée** (masqué si `lieu`) :
     - **CRITIQUE — Mode léger obligatoire** : pour charger à la demande la liste des objets Enquêtes autorisés (`enq_commun`, + `enq_mj` si MJ — jamais les objets `user:*`), réutiliser le **mode léger** de [`T-04`](T-04-pnjs-pont-enquetes-confort-mj.md) (`createEnqueteClient({ enablePersistence: false, subscribePnjs: false, types: ['enquetes', 'documents', 'evenements'] })` ou `js/pnj-enquetes-bridge.js`) afin de ne jamais activer IndexedDB ni déclencher `terminate`/`location.reload()` en session MJ sur `carte.html` ;
     - charger les PNJs visibles via le dépôt PNJ injecté / bureau ;
     - proposer uniquement les entités lisibles et non personnelles (`!zone.startsWith('user:')`), avec un champ filtre texte (`stripAccents`) ;
     - pré-remplir automatiquement le champ **Libellé** si celui-ci est vide lors du choix d’une cible.
   - **Libellé** (obligatoire, ≤ 120 car.), **Note courte** (textarea, ≤ 500 car.).
   - **Icône** (boutons radio / grille d’icônes parmi `PIN_ICONS`).
   - **Visibilité (`zone`)** :
     - si `targetType` ∈ `['enquete', 'document', 'evenement']` → `'commun'` (ou `'mj'` si MJ) — jamais `'public'` ;
     - si `targetType === 'pnj'` et PNJ caché → `'mj'` verrouillé ;
     - si `targetType === 'pnj'` public ou `'lieu'` → `'commun'` pour membre ; `'public'`, `'commun'` ou `'mj'` pour MJ.
   - **Boutons** : *Enregistrer*, *Annuler*, et *(en édition)* *Supprimer* (protégé par `confirmAction` de `js/ui-confirm.js`).
2. **Support validé des paramètres URL de pré-remplissage (`C-04`)** :
   - Lire `pinTargetType` et `pinTargetId` depuis `URLSearchParams(location.search)` et les **valider strictement** (`PIN_TARGET_TYPES.includes(pinTargetType)` et `validId(pinTargetId)`, ou `pinTargetType === 'lieu'`) avant tout usage — ignorer silencieusement tout paramètre invalide.
   - Si valides et utilisateur connecté membre/MJ, passer automatiquement en mode pose avec un bandeau clair *« Cliquez sur la carte pour localiser <Nom cible> »* et pré-sélectionner cette cible dans le dialogue au clic.

### 3. Déplacement par glisser-déposer & actions dans le popup
Pour chaque épingle modifiable (`isAdmin || pin.authorUid === currentUid`) :
- Dans le popup : boutons **« ✏ Modifier »**, **« ✥ Déplacer »** (active `marker.dragging.enable()` avec retour visuel et enregistrement au `dragend`), et **« 🗑 Supprimer »**.
- À la fin d’un drag (`dragend`), appeler `executeMapPinCommand({ action: 'save', ..., baseRevision })`. En cas d’erreur ou de conflit (`aborted`), replacer le marqueur à ses coordonnées précédentes et afficher l’erreur dans le statut.

### 4. Accessibilité & mobile
- Bouton **« 📍 Épingler au centre »** disponible au clavier dans le panneau de couches/mode édition pour ne pas dépendre uniquement du clic souris.
- Cibles tactiles ≥ 44 px sur mobile 375 px, dialogue utilisable sur petit écran sans débordement horizontal.

---

## Pièges à éviter

- **Ne pas autoriser les écritures directes Firestore** : tout `save` ou `delete` passe exclusivement par `executeMapPinCommand`.
- **Ne jamais proposer de cible `user:*`** dans le sélecteur d’objets Enquêtes (le serveur rejette toute cible personnelle en `permission-denied`).
- **Re-vérifier le chargement de `js/ui-confirm.js` dans `carte.html`** : compatible dans les deux thèmes.
- **Nettoyage à la déconnexion** : quitter immédiatement le mode Épingler, fermer `<dialog id="pin-editor-dialog">`, arrêter le client léger Enquêtes et vider les listes d’entités chargées.

---

## Tests

Étendre `tools/map-pins-ui.test.mjs` :
- Calcul des options d’audience autorisées selon `{ isAdmin, targetType, targetZone }` (impossible de proposer `public` pour une enquête ou un PNJ caché, exclusion de toute cible `user:*`).
- Construction du payload `executeMapPinCommand` (conservation de `baseRevision`, génération d’`operationId` unique, rollback des coordonnées simulé sur rejet `aborted`).
- Validation stricte des paramètres URL `pinTargetType` / `pinTargetId` (acceptation des valeurs valides, rejet silencieux des types inconnus ou IDs malformés).

---

## Recette

- [ ] `npm run check`, `npm run lint` verts.
- [ ] **En local sur `tools/fixtures/carte-qa.html`** (`?role=joueur` et `?role=mj`, `?theme=dark|parchment`, largeur 375 px dans les outils du navigateur) :
  - Pose d’épingle au clic + « Épingler au centre » au clavier.
  - Bascule fluide entre mode Règle et mode Épingler sans conflit de clic.
  - Déplacement drag & drop (y compris rollback sur conflit simulé), modification et suppression avec modale de confirmation.
  - Pré-remplissage via `?pinTargetType=pnj&pinTargetId=...`.

---

## Commit

```text
feat(cartes): permettre la pose, le déplacement et l'édition des épingles
```
