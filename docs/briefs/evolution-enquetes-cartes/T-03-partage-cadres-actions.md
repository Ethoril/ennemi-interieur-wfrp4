# T-03 — Tableau partagé de groupe, cadres nommés (`frames`) et actions rapides sur le mur

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) et [`README.md`](README.md). Ce brief branche le mode collaboratif côté client sur le contrat livré en [`T-01`](T-01-socle-serveur-et-vendor.md) et ajoute les cadres/zones nommés façon Miro ainsi que la création directe de notes et de liens depuis le Tableau de liège.

| | |
|---|---|
| Objectif | Permettre de basculer entre le Tableau du groupe et sa vue personnelle, gérer des cadres nommés persistés, résoudre les conflits collaboratifs, et créer notes ou liaisons directement depuis le mur |
| Fichiers | `js/enquetes-board-model.js`, `js/enquetes-board.js`, `js/enquetes-workspace.js`, `css/enquetes-workspace.css`, `css/theme-parchment.css`, `tools/enquetes-ui-board.test.mjs`, `tools/fixtures/enquetes-qa-data.js`, `tools/fixtures/enquetes-qa.js` |
| Serveur / Règles | Non |
| Dépend de | [`T-01`](T-01-socle-serveur-et-vendor.md), [`T-02b`](T-02b-moteur-svg-tableau-liege.md) |

---

## À faire

### 1. Sélecteur de disposition : Tableau du groupe / Ma vue perso / Vue MJ
Dans `js/enquetes-board-model.js`, `js/enquetes-board.js` et `js/enquetes-workspace.js` :
1. **Résolution de la disposition active (`resolveBoardDisposition`)** :
   - Si l’enquête est en zone `commun`, proposer deux onglets/boutons dans la barre du tableau :
     - **« Tableau du groupe »** (défaut sur une enquête `commun` ; lit/écrit la `dispositions` de `zone === 'commun'` et `enquete === r.id`) ;
     - **« Ma vue perso »** (lit/écrit la `dispositions` de `zone === 'user:' + uid` et `enquete === r.id`).
   - Si l’enquête est en zone `mj` (MJ uniquement) : proposer **« Vue MJ »** (`zone === 'mj'`) et **« Ma vue perso »** (le MJ peut aussi basculer sur « Vue MJ » depuis une enquête `commun` s’il dispose de sa couche secrète, sans jamais l’exposer aux joueurs).
   - Si l’enquête est personnelle (`user:*`) : uniquement « Ma vue perso ».
2. **Garde anti-fuite & nettoyage des positions périmées (`sanitizeBoardPositions`)** :
   - Avant **tout** `client.save({ type: 'dispositions', ... })` — dans **toutes** les zones (`commun`, `mj`, `user:*`) — filtrer `positions` via `sanitizeBoardPositions(...)` (`T-02a`) pour retirer tout ID absent de l’instantané actif (ex. PNJ purgé) **et** tout ID incompatible avec la zone cible (`user:*`/`mj` exclus de `commun`, `user:*` exclu de `mj`).
   - Étendre aussi `editableBody(r)` dans `js/enquetes-workspace.js` pour inclure `'frames'` dans les champs de `dispositions` (`['enquete', 'positions', 'frames']`).
   - Afficher un bandeau discret sous la barre d’outils quand « Tableau du groupe » est actif et que des notes privées sont visibles localement : *« Vos notes personnelles restent visibles uniquement pour vous et ne sont pas enregistrées sur le tableau du groupe. »*
3. **Sauvegarde et conflits collaboratifs (`aborted` ET `already-exists`)** :
   - Bouton principal **« Enregistrer la disposition »** (avec indicateur d’état *« Modifications non enregistrées »* dès qu’une carte ou un cadre bouge).
   - Traiter **les deux cas de conflit serveur** :
     - `error.code?.includes('aborted')` (modification concurrente sur une disposition existante) ;
     - `error.code?.includes('already-exists')` (course à la création simultanée du premier tableau partagé par deux joueurs).
   - Dans les deux cas, afficher un message clair avec deux choix : **« Recharger la disposition du groupe »** (adopte l’ID et la révision reçus en temps réel) ou **« Réappliquer mes déplacements par-dessus »** (fusionne les coordonnées et cadres modifiés localement sur la dernière révision du tableau partagé existant).

### 2. Cadres / Zones nommés (Frames façon Miro)
1. **Couche SVG arrière-plan (`<g class="enq-board-frames">`)** placée sous les liens et les nœuds :
   - Chaque cadre `{ id, title, x, y, width, height, color }` est dessiné comme un rectangle arrondi translucide avec bordure colorée selon la classe `.enq-board-frame--<color>` (`gold`, `blood`, `allie`, `neutre`, `mentor`, `rival`), un bandeau titre cliquable en haut et une poignée de redimensionnement en bas à droite.
2. **Interactions sur les cadres** :
   - Bouton **« ＋ Cadre »** dans la barre : crée un cadre au centre de la vue courante (titre par défaut `Nouvelle piste`, couleur `gold`, taille `360 × 260`) et ouvre un petit `<dialog>` natif pour choisir son titre et sa couleur (ou modifier/supprimer un cadre existant par double-clic ou touche `Entrée` sur son titre).
   - **Déplacement groupé** : glisser un cadre par son bandeau déplace avec lui toutes les cartes visibles dont le centre `(node.x, node.y)` est contenu dans le rectangle du cadre (sauf si la touche `Alt` est maintenue pendant le drag).
   - **Redimensionnement** : glisser la poignée en bas à droite ajuste `width` et `height` (bornés au minimum `120 × 120`).
   - **Clavier** : chaque cadre a un `<g role="button" tabindex="0" aria-label="Cadre : <titre>">` ; `Entrée` ouvre la modale d’édition/suppression du cadre.

### 3. Actions rapides directement sur le tableau
1. **« ＋ Post-it »** : déclenche la création rapide d’une note privée reliée à l’enquête courante (réutilise la logique `quickForm` / `openQuickSheet` ou dialogue minimal dans `enquetes-workspace.js`), et place la nouvelle note au centre de la vue à sa création.
2. **Mode « Relier deux cartes »** (`aria-pressed`) :
   - Premier clic : sélectionne la carte source A (avec indication `role="status"` : *« Sélectionnez la seconde carte à relier à <A> (Échap pour annuler) »*).
   - Second clic sur une carte B distincte :
     - Si A et B sont deux `documents` : ouvre une boîte de choix rapide permettant soit de créer une `relations` sémantique (`Appuie`, `Contredit`, `Complète`, `Renvoie à` + texte optionnel), soit un `liens` simple — dans les deux cas en calculant automatiquement l’audience la plus restrictive entre A et B (`user:*` > `mj` > `commun`) ;
     - Sinon (ex. PNJ ↔ Document, Note ↔ PNJ, etc.) : ouvre `openLinkEditor` pré-rempli entre A et B (avec calcul automatique de l’audience la plus restrictive).

---

## Pièges à éviter

- **Toujours passer `client` / callbacks dans `enquetes-workspace.js` sans contourner `save()` ni `addLink()`** : toute mutation doit conserver `operationId`, `baseRevision` et le contrôle de `zone` existants.
- **Un joueur ne doit jamais voir l’onglet « Vue MJ »**, et un document `mj` ne doit jamais être référencé dans une disposition `commun`.
- **Fixture QA (`tools/fixtures/enquetes-qa.js`)** : faire accepter les `dispositions` en `commun` dans la fixture locale (y compris simulation de conflit `aborted`/`already-exists`) et ajouter une disposition partagée d’exemple (avec 2 cadres génériques) dans `enquetes-qa-data.js`.

---

## Tests

Dans `tools/enquetes-ui-board.test.mjs` :
- `sanitizeBoardPositions` : retire les IDs périmés dans toutes les zones, ainsi que `notes` (`user:*`), documents `user:*` et objets `mj` en zone `commun`, tout en gardant les IDs `commun` et les `frames`.
- Conflits collaboratifs : simuler un rejet `aborted` et un rejet `already-exists` à la première création ; vérifier le rechargement et la réapplication des déplacements locaux sur la nouvelle révision.
- `cardsInsideFrame` : identifie correctement les nœuds dont le centre tombe dans un cadre donné et vérifie leur translation simultanée au déplacement du cadre.
- Sélecteur de vue : en mode `joueur` sur enquête `commun`, propose « Tableau du groupe » et « Ma vue perso », jamais « Vue MJ ».
- Mode « Relier deux cartes » : document + document propose la relation sémantique avec calcul d’audience restrictive ; document + PNJ ouvre le lien avec rôle.

---

## Recette

- [ ] `npm run check`, `npm run lint`, `npm run test:enquetes` verts.
- [ ] Sur `tools/fixtures/enquetes-qa.html` (`?role=joueur` et `?role=mj`, sombre et `?theme=parchment`, bureau et `?layout=mobile`) :
  - Bascule « Tableau du groupe » ↔ « Ma vue perso » sans erreur.
  - Création d’un cadre, renommage, changement de couleur, déplacement entraînant les cartes internes, redimensionnement.
  - Création d’un post-it et liaison de deux cartes depuis la barre d’outils du tableau.

---

## Commit

```text
feat(enquetes): ajouter le tableau de groupe, les cadres nommés et les actions rapides
```
