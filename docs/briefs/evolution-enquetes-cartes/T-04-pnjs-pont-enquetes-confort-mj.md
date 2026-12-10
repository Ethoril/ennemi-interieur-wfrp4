# T-04 — `pnjs.html` : pont Enquêtes en direct, repère « Secret MJ » et notes privées MJ dans le panneau

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) et [`README.md`](README.md). Ce brief apporte à `pnjs.html` le véritable lien avec Enquêtes V2 (remplaçant le stub mort `readLinkedIndices`) et aligne le confort MJ du bureau sur ce que propose déjà le mobile (`js/mobile/views/pnj-detail.js`).

| | |
|---|---|
| Objectif | Afficher les enquêtes et pièces liées dans la fiche PNJ, filtrer le graphe PNJ par enquête, signaler les PNJ masqués aux joueurs et consulter les notes privées MJ dans le panneau latéral |
| Fichiers | **nouveaux** `js/pnj-enquetes-bridge.js`, `tools/pnj-enquetes-bridge.test.mjs` ; modifiés `pnjs.html`, `js/pnjs.js`, `js/enquetes-runtime.js`, `css/base.css`, `css/components.css`, `css/theme-parchment.css`, `sw.js`, `package.json` |
| Serveur / Règles | Non |
| Dépend de | [`T-01`](T-01-socle-serveur-et-vendor.md) *(peut aussi être exécuté sans le Tableau de liège pour la partie confort MJ + pont lecture seule)* |

---

## Contexte vérifié dans le dépôt

- Dans `js/pnjs.js`, `readLinkedIndices(pnjId)` retourne systématiquement `Promise.resolve([])` depuis la migration Enquêtes V2, et `openPanel` n’affiche qu’un lien générique `enquetes.html?id=${encodeURIComponent(d.id)}`.
- Sur mobile, `js/mobile/views/pnj-detail.js` affiche déjà `'Masqué aux joueurs'` en session MJ, alors que le graphe bureau (`buildGraph`) et son panneau latéral (`openPanel`) n’ont aucun indicateur visuel pour `visibleJoueurs === false`.
- `bureauData.pnjs` (`js/bureau-data.js`) permet déjà au MJ de lire et écouter les notes privées (`pnjs_prives/{id}`) via `subscribePrivate` ; aujourd’hui il faut ouvrir la modale `✏ Modifier` pour les lire.

---

## À faire

### 1. Pont PNJ ↔ Enquêtes (`js/pnj-enquetes-bridge.js`) & mode léger (`js/enquetes-runtime.js`)
1. **Fonctions pures de projection (testables sans DOM ni Firebase)** :
   - `enquetesForPnj(pnjId, records)` : retourne `{ enquetes: [{ record, role, throughDocument }], documents: [{ record, role }] }` à partir des enregistrements déjà filtrés par `enquetes-runtime` :
     - liens directs `liens` entre `pnjId` et une `enquetes` ou un `documents` (avec `lien.role`) ;
     - implication indirecte via un `evenements` (`event.pnjs.includes(pnjId)`) ou une pièce liée au PNJ dont le dossier est autorisé ;
     - dédupliqué par `record.id`, trié par titre.
   - `pnjIdsForEnquete(enqueteId, records)` : retourne un `Set` de tous les `pnjId` liés directement à `enqueteId`, présents dans ses `evenements`, ou liés à l’une des pièces de cette enquête.
   - `availableEnquetesList(records)` : retourne les enquêtes autorisées triées (non archivées d’abord, puis archivées).
2. **Client paresseux authentifié en mode léger (`createPnjEnquetesBridge({ onChange, onError })`)** :
   - **CRITIQUE — Mode léger sur `js/enquetes-runtime.js`** : par défaut, `createEnqueteClient()` ouvre ~15-22 souscriptions Firestore (dont une **seconde écoute complète** de la collection `pnjs`, déjà écoutée par `js/pnjs.js`) et appelle `enableIndexedDbPersistence(db)` / `terminate(db)` + `location.reload()` sur le `db` déjà actif dans `pnjs.html`. Ajouter à `createEnqueteClient` des options rétrocompatibles `{ enablePersistence = true, subscribePnjs = true, types = TYPES }` (défauts inchangés pour `enquetes.html` et `app/`).
   - Le pont `pnj-enquetes-bridge.js` ne charge `import('./enquetes-runtime.js')` **que lorsque l’utilisateur est authentifié** (et le ferme immédiatement à la déconnexion / `pagehide`), en passant `{ enablePersistence: false, subscribePnjs: false, types: ['enquetes', 'documents', 'liens', 'evenements'] }`. Aucun appel callable ni écoute Firestore pour un visiteur anonyme, aucune double écoute `pnjs` et aucun effet de bord sur la persistance Firestore de `pnjs.html` !
   - Protège contre les sessions inactives ou anciens membres (`!session?.active || session.role === 'ancien'` → aucune fuite de dossiers de campagne).

### 2. Intégration dans `pnjs.html` et `js/pnjs.js`
1. **Affichage des enquêtes et pièces liées dans `openPanel`** :
   - Remplacer la section statique actuelle « Documents et enquêtes » par la liste des dossiers et pièces renvoyés par `enquetesForPnj(d.id, bridgeRecords)` :
     - chaque entrée est un lien cliquable `enquetes.html?id=${esc(item.record.id)}` portant le titre échappé (`esc()`), le type (`Dossier` / `Pièce`), l’état de l’enquête, le rôle (`Suspect`, `Témoin`… si renseigné), et un badge `Secret MJ` si `zone === 'mj'` ;
     - conserver en bas le lien *« Ouvrir le carnet d’enquêtes »* (`enquetes.html?id=${encodeURIComponent(d.id)}`) ;
     - si l’utilisateur n’est pas connecté, afficher un message discret *« Connectez-vous pour afficher les dossiers d’enquête liés. »* sans erreur console.
2. **Filtre par enquête dans la barre d’outils (`pnjs.html` + `js/pnjs.js`)** :
   - Ajouter un `<select id="filter-enquete" hidden aria-label="Filtrer par enquête">` dans `.pnj-filters` (`pnjs.html`).
   - Le remplir dynamiquement dès que le pont dispose d’au moins une enquête (`Toutes les enquêtes` + options `enquetes`), et le masquer à la déconnexion.
   - Intégrer ce filtre dans `isVisible(d)`, `clearFilters()` et `updateFilterBadge()`.
3. **Repère visuel « Masqué aux joueurs » (MJ uniquement)** :
   - Dans `buildGraph()`, pour tout nœud où `state.isAdmin && !visiblePourJoueurs(d)` :
     - ajouter la classe `pnj-node--hidden-mj` sur le `<g class="pnj-node">` (contour en tirets discrets + opacité modulable par CSS, jamais de couleur littérale en JS) ;
     - ajouter un petit badge SVG « Secret MJ / œil barré » en haut à gauche du médaillon (`x = -MARK_OFFSET, y = -MARK_OFFSET`, pour ne pas chevaucher le sceau de statut en bas à droite ni la porte de Morr en haut à droite) ;
     - compléter `nodeAriaLabel(d)` avec `, masqué aux joueurs`.
   - Dans `openPanel` (à côté de `.pnj-badges`) et dans `renderTable` : afficher une pastille `Secret MJ` quand `state.isAdmin && !visiblePourJoueurs(d)`.
4. **Lecture des notes privées MJ dans le panneau latéral (`openPanel`)** :
   - Uniquement quand `state.isAdmin` est vrai :
     - insérer un bloc `<details class="pnj-private-panel">` dans `.pnj-dossier-body` (**fermé par défaut** afin d’éviter toute lecture involontaire si le MJ partage son écran !) ;
     - charger les notes privées du PNJ via `bureauData.pnjs` (`subscribePrivate`, avec garde de génération `panelIsCurrent()` et gestion du repli `legacyNote(d)` si le doc privé n’a pas encore été migré) ;
     - afficher le texte échappé (`esc(notes).replace(/\n/g, '<br>')`) et un bouton **« ✏ Modifier les notes »** qui appelle `openPnjModal(d.id)` puis place le focus dans `#f-notes-privees`.
   - S’assurer que `resetPnjView()` et `handleAuth(null, false)` vident immédiatement tout contenu privé affiché et ferment le pont.

### 3. CSS, précache et tests
1. Déclarer les classes `.pnj-node--hidden-mj`, `.pnj-secret-badge`, `.pnj-private-panel`, `.pnj-enquetes-list` et le style du `<select id="filter-enquete">` dans `css/base.css` / `css/components.css` et les surcharger proprement dans `css/theme-parchment.css` (aucune couleur littérale en JS).
2. Ajouter `'./js/pnj-enquetes-bridge.js'` dans `ASSETS_LOCAUX` de `sw.js`.
3. Créer `tools/pnj-enquetes-bridge.test.mjs` et l’ajouter au script `check` dans `package.json`.

---

## Pièges à éviter

- **Strictement aucun secret côté joueur** : si `state.isAdmin` passe de `true` à `false` (déconnexion), tout badge MJ, filtre d’enquêtes `mj` et bloc `.pnj-private-panel` doit disparaître immédiatement.
- **Rendu asynchrone protégé** : dans `openPanel`, les appels réseau (notes privées / pont) doivent vérifier `panelIsCurrent()` avant de toucher le DOM, et préserver le `focusKey` si le panneau est déjà ouvert.
- **Échappement systématique** : titres d’enquêtes, rôles de liens, notes privées MJ passent obligatoirement par `esc()` ou `textContent`.

---

## Tests

Dans `tools/pnj-enquetes-bridge.test.mjs` :
- `enquetesForPnj` : liens directs vers enquête et vers document, lien indirect par événement, déduplication, tri, respect du rôle.
- `pnjIdsForEnquete` : inclut les PNJ liés directement, ceux d’un événement de l’enquête, et ceux d’une pièce rattachée à l’enquête ; exclut ceux d’une autre affaire.
- Vérification d’absence d’appel runtime si non connecté, de nettoyage d’état à la fermeture, et de transmission des options légères (`enablePersistence: false`, `subscribePnjs: false`, `types: ['enquetes', 'documents', 'liens', 'evenements']`) au client Enquêtes.

---

## Recette

- [ ] `npm run check`, `npm run lint` verts.
- [ ] **En local (`node tools/dev-server.mjs`) sur `pnjs.html`** (bouton de thème sombre/parchemin + émulation 375 px dans les outils du navigateur) : la barre de filtres ne déborde pas, le filtre enquête est masqué en anonyme et aucun bloc privé n’apparaît (les erreurs réseau Firestore dues à App Check sur `localhost` sont attendues — aucune erreur JS de code ne doit apparaître).
- [ ] **Vérification contrôlée en production (à faire maintenant, déjà livré en `v2.45.0` : voir [`README.md`](README.md) § 1, « Vérifications en production à faire tout de suite »)** : en session MJ, vérifier les badges « Secret MJ » (graphe, fiche, tableau), le bloc « Notes privées MJ » replié par défaut ouvrant `#f-notes-privees`, et la liste cliquable des enquêtes/pièces liées vers `enquetes.html?id=...`.

---

## Commit

```text
feat(pnjs): relier les enquêtes dans la fiche et ajouter les repères et notes MJ
```
