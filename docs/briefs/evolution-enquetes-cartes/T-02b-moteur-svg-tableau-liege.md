# T-02b — Moteur SVG du Tableau de liège, mise à jour sur place et intégration workspace

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) et [`README.md`](README.md). Ce brief remplace le graphe basique actuel (`showGraph` dans `js/enquetes-workspace.js`) par le moteur SVG interactif du Tableau de liège basé sur [`T-02a`](T-02a-modele-tableau-liege.md), utilisable sur bureau et mobile dans les deux thèmes, en respectant la CSP stricte de `app/index.html`.

| | |
|---|---|
| Objectif | Construire le moteur SVG du Tableau de liège, le brancher sur `js/enquetes-workspace.js` avec mise à jour sur place (`graph.update`) sans perte de zoom ni de drag, et styliser les deux thèmes |
| Fichiers | **nouveaux** `js/enquetes-board.js`, `tools/enquetes-ui-board.test.mjs` ; modifiés `js/enquetes-workspace.js`, `css/enquetes-workspace.css`, `css/theme-parchment.css`, `sw.js`, `tools/enquetes-workspace.test.mjs`, `tools/lib/enquetes-test-dom.mjs` *(si extension minime requise)*, `tools/fixtures/enquetes-qa-data.js` |
| Serveur / Règles | Non |
| Dépend de | [`T-00`](T-00-nettoyage-fixture-qa.md), [`T-02a`](T-02a-modele-tableau-liege.md) |

---

## À faire

### 1. Moteur graphique SVG (`js/enquetes-board.js`)
Exporter `createEnqueteBoard({ container, documentRef, enquete, records, pnjs, linksIndex, client, readFiles, layout, d3Api, onOpenObject, onStatus, onError })` :
1. **Rendu 100 % SVG natif sans `style=` ni `foreignObject`** (compatibilité CSP `app/index.html` et rendu uniforme sous zoom Safari/Firefox/Chrome) :
   - Fond discret quadrillé/liège via `<pattern>` SVG et jetons CSS (`--enq-board-bg`, `--enq-board-grid`).
   - **Cartes typées** :
     - **Pièce (`documents`)** : fiche parchemin (`--enq-paper` / `--enq-ink`), bande supérieure `PIÈCE N° N · catégorie`, titre multi-lignes (`wrapSvgText` 2 lignes max), miniature image chargée paresseusement en réutilisant le cache **`readFiles(doc)`** déjà présent dans `js/enquetes-workspace.js` (ne pas multiplier les appels `client.read('files', id)` !) puis `client.objectUrl(file, { thumbnail: true })` (avec libération de **toutes** les URL blob dans `destroy()` et lors du retrait d’une pièce), badge `Secret MJ` ou `Personnel` si applicable.
     - **PNJ (`pnjs`)** : médaillon circulaire avec `<clipPath>` + portrait, anneau coloré par statut, nom centré et pastille de rôle (`Suspect` mis en valeur via `--enq-suspect`).
       - **CRITIQUE — CSP mobile (`app/index.html`) et chemins relatifs** : `app/index.html` impose `img-src 'self' data: blob:;` et vit sous `/app/`. Résoudre l’illustration par défaut via `new URL('../img/pnj-default-medaillon.webp', import.meta.url).href` (jamais `'img/pnj-default-medaillon.webp'` en relatif brut). Pour les portraits Storage (`pnj.imagePath`), charger le `blob:` via `client.blob({ path: pnj.imagePath })` + `URL.createObjectURL` (les règles Storage `portraits/` autorisent les PNJ publics) et révoquer toutes ces URL dans `destroy()` ; en repli (ou en cas d’absence), afficher les initiales ou l’illustration par défaut locale — **jamais** d’URL distante `https://` sous `layout === 'mobile'`.
     - **Note privée (`notes`)** : aspect feuillet/post-it (`--enq-board-note-bg`, `--enq-board-note-ink`), légère rotation visuelle CSS désactivée sous `prefers-reduced-motion`, titre/extrait.
     - **Enquête (`enquetes`)** : carte dossier avec cachet de cire miniature selon `etat`.
   - **Fils rouges & relations** :
     - `<defs>` contenant les `<marker>` flèches colorés par classes CSS (`.enq-board-edge--supports`, `--opposes`, `--completes`, `--references`, `--link`, `--private`).
     - Arêtes cliquables/survolables ; étiquette de nature/rôle centrée sur un petit cartouche `<rect>` lisible.
2. **Interactions fluides sans physique envahissante** :
   - **Zoom / Pan** via `d3.zoom().scaleExtent([0.2, 2.5])` sur le `<svg>` (avec injection optionnelle `d3Api` et repli propre si le faux DOM des tests n’a pas `defaultView`/pointer events).
   - **Épinglage stable** : les cartes ne dérivent pas après dépôt ; le drag (`d3.drag()`) déplace uniquement la carte saisie et met à jour les arêtes reliées en temps réel (`event.sourceEvent?.stopPropagation()` pour ne pas déclencher le pan).
   - **Distinction clic vs drag** : un relâchement à `< 5 px` du point de départ sélectionne la carte et affiche une **barre d’aperçu rapide** sous le canevas (titre, extrait/rôle, bouton « Ouvrir la fiche ») ; double-clic ou touche `Entrée` ouvre l’objet (`onOpenObject`).
   - **Navigation clavier** : chaque nœud porte `tabindex="0"`, `role="button"`, `aria-label` complet ; les touches fléchées déplacent le nœud sélectionné (pas de 16 px, ou 48 px avec `Maj`) ; `Échap` désélectionne ou quitte le plein écran.
3. **Barre d’outils du tableau** :
   - **Filtres de calques** (`aria-pressed`) : *Pièces*, *PNJ*, *Mes notes*, *Relations*.
   - **Contrôles vue** : **`＋`**, **`−`**, **Recentrer**, **Réorganiser auto**, **⛶ Plein écran** (en réutilisant le mécanisme `requestFullscreen` + repli CSS isolé via `inert` éprouvé dans `js/pnj-graph-display.js`).
   - **Bouton « Enregistrer ma disposition »** : passe systématiquement les positions par `sanitizeBoardPositions(...)` (`T-02a`) avant `client.save({ type: 'dispositions', zone: 'user:' + uid, ... })` (l’aiguillage groupe/perso arrive en `T-03`).
4. **Cycle de vie strict** :
   - `board.update({ enquete, records, pnjs, linksIndex })` rafraîchit les données temps réel **sur le même `<svg>`** sans perdre ni les positions non enregistrées, ni le niveau de zoom/pan courant, ni la sélection ou le focus clavier.
   - `board.destroy()` libère les écouteurs clavier/resize, quitte le plein écran si actif et révoque **toutes** les URL `blob:` (miniatures et portraits).

### 2. Branchement & mise à jour sur place dans `js/enquetes-workspace.js`
1. **CRITIQUE — Ne pas détruire le tableau à chaque instantané Firestore** :
   - Aujourd’hui, `render()` compare une signature globale de tous les `records` puis appelle `renderDetail()` → `release()` → `graph?.stop()`, ce qui reconstruirait entièrement le tableau à chaque mise à jour d’un autre joueur (perte du zoom, des déplacements non enregistrés, du mode « Relier » et du focus clavier).
   - Suivre l’identifiant du dossier monté sur le tableau (`graphDossierId`). Dans `render()`, si `graph` est déjà monté pour le **même dossier** (`!editor && section !== 'trash' && selected === graphDossierId` sur bureau onglet `graph`, ou lorsque le `<dialog class="enq-graph-dialog">` mobile est ouvert sur ce dossier) et que l’enquête courante existe toujours :
     - mettre à jour `detailSignature` ;
     - appeler **`graph.update({ enquete: current(), records: state.records, pnjs: state.pnjs, linksIndex })`** au lieu de rappeler `renderDetail()` !
   - Si l’enquête disparaît, si l’utilisateur change d’onglet/dossier, entre dans l’éditeur ou se déconnecte, détruire proprement `graph?.destroy?.()` dans `release()`, `graphDialog` (`close`) et `unmount()`.
2. Passer `readFiles` (le cache de `js/enquetes-workspace.js`) à `createEnqueteBoard`.
3. En mode bureau (`dossierTab === 'graph'`) et mobile (`graphDialog(r)`), donner à `.enq-graph` une hauteur confortable.
4. Mettre à jour `tools/enquetes-workspace.test.mjs` si ses sélecteurs testaient l’ancien bouton ou SVG brut du graphe.

### 3. CSS (spécificité parchemin maîtrisée) & précache
1. Définir les jetons `--enq-board-*` sur `.enq-workspace` (et non sur `:root`) dans `css/enquetes-workspace.css`, et leurs surcharges thème clair sur `[data-theme="parchment"] .enq-workspace` dans `css/theme-parchment.css` (même schéma que `theme-parchment.css:449` afin que l’ordre de chargement ne fasse jamais perdre le thème parchemin). Vérifier le contraste ≥ 4,5:1.
2. Ajouter `'./js/enquetes-board.js'` dans `ASSETS_LOCAUX` de `sw.js`.
3. Enrichir `tools/fixtures/enquetes-qa-data.js` (après nettoyage `T-00`) uniquement avec des données génériques si besoin pour couvrir toutes les combinaisons de cartes/relations.

---

## Pièges à éviter

- **Zéro attribut `style="..."` en JS** : utiliser `el.setAttribute('class', ...)` / `transform` pour le SVG, et les propriétés CSSOM autorisées pour les contrôles HTML.
- **Zéro fuite mémoire `blob:`** : chaque miniature document et chaque portrait PNJ chargé en `blob:` doit être révoqué à `destroy()` et lors du retrait d’un nœud.
- **Compatibilité `tools/lib/enquetes-test-dom.mjs`** : le faux DOM est minimaliste (`classList` n’a que `.add()`, pas de `remove`/`toggle` ni de `defaultView`). N’étendre `enquetes-test-dom.mjs` qu’à la marge sans casser aucun test existant.

---

## Tests

Dans `tools/enquetes-ui-board.test.mjs` :
- Rendu `createEnqueteBoard` sur faux DOM : cartes typées, arêtes sémantiques, absence totale d’attribut `style`, résolution locale de l’image PNJ par défaut et aucune URL distante `https://` en `layout: 'mobile'`.
- Appel de `destroy()` : libération effective de tous les handles `objectUrl` (miniatures et portraits).
- **Test de stabilité au rafraîchissement (`render()` → `graph.update()`)** : monter le workspace sur un dossier dans l’onglet Tableau, mémoriser la référence de l’élément `<svg>` et l’état de zoom/position locale, émettre un `onChange` avec une modification distante, et vérifier que **le `<svg>` est strictement le même objet (`===`)** et que le zoom + les positions locales non enregistrées sont conservés.

---

## Recette

- [ ] `npm run check`, `npm run lint`, `npm run test:enquetes` verts.
- [ ] `http://localhost:8000/tools/fixtures/enquetes-qa.html` → onglet « Tableau des liens » : cartes documents (avec miniature SVG), médaillon PNJ, post-it note, fil vert `Appuie` avec flèche et libellé.
- [ ] Zoom à la molette / boutons `+ −`, Recentrer, Plein écran, glisser-déposer sans dérive des autres cartes.
- [ ] Thème sombre ET `?theme=parchment`, plus `?layout=mobile` (largeur 375 px) : zéro débordement, console vierge.

---

## Commit

```text
feat(enquetes): remplacer le graphe minimal par le tableau de liège SVG
```
