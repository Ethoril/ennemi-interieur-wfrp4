# T-02b — Moteur SVG du Tableau de liège, mise à jour sur place et intégration workspace

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) et [`README.md`](README.md). Ce brief remplace le graphe basique actuel (`showGraph` dans `js/enquetes-workspace.js`) par le moteur SVG interactif du Tableau de liège basé sur [`T-02a`](T-02a-modele-tableau-liege.md), utilisable sur bureau et mobile dans les deux thèmes, en respectant la CSP stricte de `app/index.html`.

| | |
|---|---|
| Objectif | Construire le moteur SVG du Tableau de liège, le brancher sur `js/enquetes-workspace.js` avec mise à jour sur place (`graph.update`) sans perte de zoom ni de drag, et styliser les deux thèmes |
| Fichiers | **nouveaux** `js/enquetes-board.js`, `tools/enquetes-ui-board.test.mjs` ; modifiés `js/enquetes-workspace.js`, `js/enquetes-runtime.js` *(signal de purge seulement)*, `css/enquetes-workspace.css`, `css/theme-parchment.css`, `sw.js`, `tools/enquetes-workspace.test.mjs`, `tools/enquetes-ui-dossier.test.mjs` *(test du graphe, des portraits et de la couverture ajoutés par `20f3cea`)*, `tools/lib/enquetes-test-dom.mjs` *(si extension minime requise)*, `tools/fixtures/enquetes-qa-data.js` |
| Serveur / Règles | Non |
| Dépend de | [`T-00`](T-00-nettoyage-fixture-qa.md), [`T-02a`](T-02a-modele-tableau-liege.md) |

---

## État de départ : le graphe réécrit par le commit `20f3cea`

Le commit `20f3cea` (livré en `v2.45.1`/`v2.46.0`) a déjà réécrit `showGraph` (`js/enquetes-workspace.js:570-603`). Le graphe actuel affiche :
- les portraits des PNJ dans des cercles (`<clipPath>` + `<image>`), avec les initiales en repli (`pnjInitials`, ligne 12) ;
- une illustration de couverture sur la carte du dossier (table `DOSSIER_COVERS` et fonction `dossierCoverUrl`, lignes 7-11) ;
- des classes `.enq-graph-node*`, `.enq-graph-ring`, `.enq-graph-initials` et `.enq-graph-label` dans `css/enquetes-workspace.css` (lignes 212-243 environ).

Le portrait est chargé par `resolvePnjPortraitUrl(pnj, viewToken, onUrl, { bucket, isAlive })` (`js/enquetes-workspace.js:36-48`) : `client.objectUrl({ id: 'pnj:' + pnj.id, path: pnj.imagePath })`, avec repli sur `pnj.imageUrl` (`https://`) **hors** mobile. Ce comportement (requête `objectUrl`, repli `imageUrl` hors mobile seulement, initiales sinon) doit être conservé. Seul change le porteur : la requête passe par le cache unique de portraits (§ 2.1), sans la garde de jeton de rendu.

Ce qui change pour ce brief :
- **Ne pas recréer** un second chargeur de portraits avec `client.blob`. Le cache de portraits reprend la requête et le repli de `resolvePnjPortraitUrl` (même appel `client.objectUrl`, même garde mobile) ; `pnjInitials` est réutilisé tel quel.
- Le moteur SVG remplace le rendu de `showGraph` : les styles `.enq-graph-node*` devenus inutiles sont **remplacés** par les classes `.enq-board-*` (ou retirés), pas laissés en code mort. `.enq-workspace .enq-graph-dialog` (`css/enquetes-workspace.css:507`) et `.enq-graph` restent utilisés.
- Les appels `graph.stop()` du code actuel (`release()` ligne 35, fermeture du dialogue mobile ligne 380) sont alignés sur le `graph.destroy()` du moteur (§ 2.1). Ne pas laisser les deux noms coexister.
- La table titre → illustration `DOSSIER_COVERS` ne doit **pas** être reprise dans le moteur (§ 1.1, carte « Enquête »).

---

## À faire

### 1. Moteur graphique SVG (`js/enquetes-board.js`)
Exporter `createEnqueteBoard({ container, documentRef, enquete, records, pnjs, linksIndex, client, readFiles, resolvePortrait, portraitCache, initialsOf, layout, d3Api, onOpenObject, onStatus, onError })` (`resolvePortrait` = `resolvePnjPortraitUrl` et `initialsOf` = `pnjInitials` de `js/enquetes-workspace.js`, injectés pour que le moteur n’importe rien du workspace) :
1. **Rendu 100 % SVG natif sans `style=` ni `foreignObject`** (compatibilité CSP `app/index.html` et rendu uniforme sous zoom Safari/Firefox/Chrome) :
   - Fond discret quadrillé/liège via `<pattern>` SVG et jetons CSS (`--enq-board-bg`, `--enq-board-grid`).
   - **Cartes typées** :
     - **Pièce (`documents`)** : fiche parchemin (`--enq-paper` / `--enq-ink`), bande supérieure `PIÈCE N° N · catégorie`, titre multi-lignes (`wrapSvgText` 2 lignes max), miniature image chargée paresseusement en réutilisant le cache **`readFiles(doc)`** déjà présent dans `js/enquetes-workspace.js` (ne pas multiplier les appels `client.read('files', id)` !) puis `client.objectUrl(file, { thumbnail: true })` (avec libération de **toutes** les URL blob dans `destroy()` et lors du retrait d’une pièce), badge `Secret MJ` ou `Personnel` si applicable.
     - **PNJ (`pnjs`)** : médaillon circulaire avec `<clipPath>` + portrait, anneau coloré par statut, nom centré et pastille de rôle (`Suspect` mis en valeur via `--enq-suspect`).
       - **CRITIQUE — CSP mobile (`app/index.html`) et chemins relatifs** : `app/index.html` impose `img-src 'self' data: blob:;` et vit sous `/app/`. Résoudre l’illustration par défaut via `new URL('../img/pnj-default-medaillon.webp', import.meta.url).href` (jamais `'img/pnj-default-medaillon.webp'` en relatif brut). Pour les portraits Storage (`pnj.imagePath`), passer **uniquement par le cache de portraits `portraitCache`** décrit ci-dessous, qui appelle `client.objectUrl({ id: 'pnj:' + pnj.id, path: pnj.imagePath })` comme `resolvePnjPortraitUrl` (`js/enquetes-workspace.js:36-48` ; les règles Storage `portraits/` autorisent les PNJ publics), et non un nouvel appel `client.blob`. `resolvePortrait` ne sert plus qu’au repli hors mobile (`imageUrl`), avec la même garde ; en repli (ou en cas d’absence), afficher les initiales (`initialsOf`) ou l’illustration par défaut locale — **jamais** d’URL distante `https://` sous `layout === 'mobile'` (`resolvePnjPortraitUrl` ne propose le repli `imageUrl` que hors mobile : ne pas affaiblir cette garde).
       - **CRITIQUE — Portraits conservés d’un rendu à l’autre (pas de retéléchargement à chaque instantané Firestore)** : garder **un seul cache d’URL `blob:` par `imagePath`** (`Map<imagePath, { url, handle, pending }>`), **créé et tenu par le workspace** (`js/enquetes-workspace.js`) et **injecté** dans le moteur (`portraitCache`) comme dans `renderCast`. Le tableau et la liste « Personnages » partagent donc la même entrée : passer d’un onglet à l’autre ne relance aucune requête. Le cache **survit à `board.update()`** et à `board.destroy()`.
         - **Le cache ne dépend pas du jeton de rendu.** Ne pas passer par la garde de jeton de `resolvePnjPortraitUrl` (`js/enquetes-workspace.js:40`, jeton changé à chaque `renderDetail`, `:276`) : sinon une mise à jour reçue pendant le chargement fait abandonner la demande, qui reste « en cours » pour toujours et le portrait reste aux initiales (`:43`, `:45`). La demande du cache va à son terme quel que soit le nombre de rendus intermédiaires ; à la réponse, le cache enregistre l’URL puis met à jour les images **actuellement affichées** pour cet `imagePath`. Pour cela, chaque rendu **inscrit** ses éléments image auprès du cache (`portraitCache.attach(imagePath, element)`, registre par `imagePath` vidé à chaque rendu) : pas de recherche par attribut dans le DOM, que le faux DOM des tests (`tools/lib/enquetes-test-dom.mjs:18`) ne sait pas faire.
         - Une URL déjà obtenue pour un `imagePath` est réutilisée telle quelle : aucun nouvel appel à `resolvePortrait` / `client.objectUrl` tant que l’`imagePath` du PNJ est inchangé.
         - Une demande déjà en cours pour un `imagePath` n’est pas relancée (une seule requête par `imagePath`).
         - Si l’`imagePath` d’un PNJ change, ou si le PNJ quitte le tableau : relâcher le `handle` de l’ancienne entrée, puis demander la nouvelle.
         - Une demande en échec n’est pas mise en cache comme réussie : comme aujourd’hui (`js/enquetes-workspace.js:43`), repli sur `pnj.imageUrl` **hors mobile seulement**, sinon les initiales restent affichées, et la requête peut être relancée à la prochaine mise à jour de ce PNJ, sans boucle.
         - Le cache est vidé (tous les `handle` relâchés, entrées supprimées) à `unmount()` du workspace, à la perte de session **et à chaque `stopData()`** (`js/enquetes-runtime.js:45`), qui révoque déjà toutes les URL `blob:` : passage en maintenance (`attach()`, `:93`, déclenché par chaque cascade, `functions/src/enquetes/service.mjs:392`), `refreshSession` (`:43`) et `retry` (`:106`). Sans cette purge, le cache garderait une URL morte qu’il ne redemanderait jamais. **Signal à suivre :** le workspace ne voit pas `stopData()`, et comparer l’objet `session` ne marche pas (le mode `?updates` en crée un nouveau chaque seconde, `tools/fixtures/enquetes-qa.js:60`, ce qui viderait le cache en boucle). Ajouter dans `js/enquetes-runtime.js` un compteur `dataEpoch`, incrémenté **uniquement** par `stopData()` et transmis avec la session ; le workspace purge le cache quand ce compteur change, et seulement alors. `board.destroy()` relâche les miniatures du moteur, **pas** les portraits du cache.
       - Le même retéléchargement existe dans la liste « Personnages » du dossier (`renderCast`, `js/enquetes-workspace.js:405`, reconstruite à chaque `renderDetail()`) : faire passer aussi `renderCast` par **ce même cache** (le seul, tenu par le workspace), sans changer son rendu.
         - **CRITIQUE — Tenir ces handles hors du tableau `handles`.** `release()` (`js/enquetes-workspace.js:35`) vide `handles` à **chaque** `renderDetail()`. Si les handles du cache de `renderCast` y étaient rangés, leurs URL `blob:` seraient révoquées à chaque mise à jour alors que le cache continue de les réutiliser : images cassées. Ranger ces handles dans une collection **propre au cache** que seuls `unmount()`, la perte de session, un changement d’`imagePath` ou le départ du PNJ relâchent. `release()` ne doit pas y toucher.
     - **Note privée (`notes`)** : aspect feuillet/post-it (`--enq-board-note-bg`, `--enq-board-note-ink`), légère rotation visuelle CSS désactivée sous `prefers-reduced-motion`, titre/extrait.
     - **Enquête (`enquetes`)** : carte dossier avec cachet de cire miniature selon `etat`, et initiales (`initialsOf`) en repli.
       - **Illustration de couverture** : le rattachement actuel par titre (`DOSSIER_COVERS` / `dossierCoverUrl`, `js/enquetes-workspace.js:7-11`) est fragile (renommer le dossier fait disparaître l’image) et code en dur le nom d’un dossier du scénario (`00-CONVENTIONS.md` § 8). Voir [`T-00`](T-00-nettoyage-fixture-qa.md) § 4. Le moteur ne lit **aucune** table titre → image : soit [`T-00`](T-00-nettoyage-fixture-qa.md) a déjà retiré cette table et le moteur n’affiche pas de couverture, soit une donnée stockée choisie par le MJ la fournit (par exemple un champ de couverture ou un fichier joint), ce qui demande un brief serveur à part. Tant que cette décision n’est pas prise, la carte dossier garde le cachet de cire seul.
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
   - `board.update({ enquete, records, pnjs, linksIndex })` rafraîchit les données temps réel **sur le même `<svg>`** sans perdre ni les positions non enregistrées, ni le niveau de zoom/pan courant, ni la sélection ou le focus clavier, **ni les portraits déjà chargés** (cache par `imagePath`, § 1.1 : aucun nouvel appel `client.objectUrl` pour un portrait dont l’`imagePath` n’a pas changé, et aucune image qui clignote).
   - `board.destroy()` libère les écouteurs clavier/resize, quitte le plein écran si actif et révoque toutes les URL `blob:` des miniatures du moteur. Les portraits appartiennent au cache du workspace et sont relâchés à son `unmount()` (§ 2.1).

### 2. Branchement & mise à jour sur place dans `js/enquetes-workspace.js`
1. **CRITIQUE — Ne pas détruire le tableau à chaque instantané Firestore** :
   - Aujourd’hui, `render()` (signature globale de tous les `records` et des `pnjs`, `js/enquetes-workspace.js:121`) appelle `renderDetail()` (`:274-277`) → `release()` (`:35`) → `graph?.stop()`, ce qui reconstruirait entièrement le tableau à chaque mise à jour d’un autre joueur (perte du zoom, des déplacements non enregistrés, du mode « Relier » et du focus clavier). Depuis `20f3cea`, chaque reconstruction **relance aussi le téléchargement de chaque portrait PNJ** (`resolvePnjPortraitUrl` → `client.objectUrl` → `getBlob`, `js/enquetes-runtime.js:140-146`) : trafic Storage répété pendant une séance et images qui clignotent.
   - Suivre l’identifiant du dossier monté sur le tableau (`graphDossierId`). Dans `render()`, si `graph` est déjà monté pour le **même dossier** (`!editor && section !== 'trash' && selected === graphDossierId` sur bureau onglet `graph`, ou lorsque le `<dialog class="enq-graph-dialog">` mobile est ouvert sur ce dossier) et que l’enquête courante existe toujours :
     - mettre à jour `detailSignature` ;
     - appeler **`graph.update({ enquete: current(), records: state.records, pnjs: state.pnjs, linksIndex })`** au lieu de rappeler `renderDetail()` !
   - Si l’enquête disparaît, si l’utilisateur change d’onglet/dossier, entre dans l’éditeur ou se déconnecte, détruire proprement `graph?.destroy?.()` dans `release()` (ligne 35), `graphDialog` (`close`, ligne 380) et `unmount()` (ligne 627) : ces endroits appellent aujourd’hui `graph.stop()`, à remplacer par `destroy()`.
2. Passer `readFiles` (le cache de `js/enquetes-workspace.js`, lignes 395-400), `resolvePnjPortraitUrl` (`resolvePortrait`, repli hors mobile seulement), le cache unique de portraits (`portraitCache`) et `pnjInitials` (`initialsOf`) à `createEnqueteBoard`.
3. En mode bureau (`dossierTab === 'graph'`) et mobile (`graphDialog(r)`), donner à `.enq-graph` une hauteur confortable.
4. Mettre à jour `tools/enquetes-workspace.test.mjs` si ses sélecteurs testaient l’ancien bouton ou SVG brut du graphe, et adapter `tools/enquetes-ui-dossier.test.mjs` : son test de portrait dans la liste des personnages (`renderCast`) doit rester vert, et son test de la couverture de dossier (lignes 50-55) est retiré par `T-00` (image supprimée) : ne pas le recréer.

### 3. CSS (spécificité parchemin maîtrisée) & précache
1. Définir les jetons `--enq-board-*` sur `.enq-workspace` (et non sur `:root`) dans `css/enquetes-workspace.css`, et leurs surcharges thème clair sur `[data-theme="parchment"] .enq-workspace` dans `css/theme-parchment.css` (même schéma que le sélecteur `[data-theme="parchment"] .enq-workspace` de `css/theme-parchment.css:555` afin que l’ordre de chargement ne fasse jamais perdre le thème parchemin). Vérifier le contraste ≥ 4,5:1.
2. Ajouter `'./js/enquetes-board.js'` dans `ASSETS_LOCAUX` de `sw.js`.
3. Enrichir `tools/fixtures/enquetes-qa-data.js` (après nettoyage `T-00`) uniquement avec des données génériques si besoin pour couvrir toutes les combinaisons de cartes/relations. **Donner à un PNJ de la fixture un `imagePath` local générique** : aujourd’hui aucun PNJ n’en a, donc le chemin portrait n’est jamais exercé. La fixture lit ce chemin par `fetch(f.path)` (`tools/fixtures/enquetes-qa.js:34`) depuis la page `tools/fixtures/` : utiliser `../../img/pnj-default.webp` (image générique déjà dans le dépôt). Ne pas utiliser les silhouettes nommées de `img/`.

---

## Pièges à éviter

- **Zéro attribut `style="..."` en JS** : utiliser `el.setAttribute('class', ...)` / `transform` pour le SVG, et les propriétés CSSOM autorisées pour les contrôles HTML.
- **Zéro fuite mémoire `blob:`** : chaque miniature document chargée en `blob:` est révoquée à `destroy()` et lors du retrait d’un nœud ; chaque portrait PNJ est révoqué par le cache du workspace (`unmount()`, perte de session, changement d’`imagePath` ou départ du PNJ).
- **Zéro retéléchargement inutile** : ne jamais relancer `resolvePortrait` / `client.objectUrl` pour un portrait dont l’`imagePath` n’a pas changé. Ne pas vider le cache dans `update()`.
- **Compatibilité `tools/lib/enquetes-test-dom.mjs`** : le faux DOM est minimaliste (`classList` n’a que `.add()`, pas de `remove`/`toggle` ni de `defaultView`). N’étendre `enquetes-test-dom.mjs` qu’à la marge sans casser aucun test existant.

---

## Tests

Dans `tools/enquetes-ui-board.test.mjs` :
- Rendu `createEnqueteBoard` sur faux DOM : cartes typées, arêtes sémantiques, absence totale d’attribut `style`, résolution locale de l’image PNJ par défaut et aucune URL distante `https://` en `layout: 'mobile'`.
- Appel de `destroy()` : libération effective de tous les handles `objectUrl` des miniatures du moteur ; les handles `pnj:<id>` du cache de portraits ne sont **pas** relâchés (ils le sont à `unmount()` du workspace).
- **Client factice des tests de portraits** : il compte ses appels `objectUrl`, mémorise les `release`, et rend **une URL `blob:` différente à chaque appel** (`blob:test-1`, `blob:test-2`…). Ne pas réutiliser tel quel le client de `tools/lib/enquetes-ui-fixture.mjs:19`, qui rend toujours `'blob:qa'` : avec lui, « href identique » passerait d’office et « href change » serait impossible.
- **Test des portraits conservés (critère d’acceptation, sans réseau)** : avec ce client factice. Monter le workspace sur un dossier, onglet Tableau, avec un PNJ qui a un `imagePath`. Attendre le chargement, puis émettre 3 fois `onChange` avec une modification distante qui ne touche pas ce PNJ (nouvelle pièce, révision d’une autre note). Vérifier que :
  - `objectUrl` a été appelé **exactement 1 fois** pour `{ id: 'pnj:<id>', path: <imagePath> }` (pas 4), y compris si l’on est passé d’abord par l’onglet Dossier (cache unique) ;
  - l’attribut `href` de l’`<image>` du PNJ est **identique** avant et après (même `blob:`) et le `<svg>` est le même objet (`===`) ;
  - aucun `release` d’un handle `pnj:<id>` n’a eu lieu pendant ces mises à jour (les miniatures des pièces, rangées dans `handles`, `js/enquetes-workspace.js:393`, sont libérées à chaque `renderDetail` : ne pas les compter) ;
  - après `unmount()`, le handle `pnj:<id>` est relâché **exactement une fois**.
- **Test de la mise à jour pendant le chargement** : client factice dont `objectUrl` ne répond qu’à la demande du test. Monter le workspace sur l’onglet Tableau, émettre 2 `onChange` **avant** de résoudre la demande du portrait, puis la résoudre. Vérifier que `objectUrl` a été appelé exactement 1 fois pour ce PNJ et que l’`<image>` du tableau porte bien l’URL `blob:` obtenue (pas les initiales). Même vérification sur l’onglet Dossier, où `renderCast` affiche un `<img>` (`js/enquetes-workspace.js:404-405`).
- **Test de la purge** : portrait chargé, puis maintenance activée (`stopData()`) puis levée ; même test avec `refreshSession` et avec `retry`. Et inversement : 3 émissions `?updates` sans `stopData()` (nouvel objet `session`, même `dataEpoch`) ne purgent rien.
  - Pour la maintenance : Vérifier que le handle a été relâché une fois et qu’un **nouvel** appel `objectUrl` a lieu à la reprise, avec une nouvelle URL affichée.
- **Test du changement de portrait** : si l’`imagePath` du PNJ change dans un `onChange`, `objectUrl` est appelé une fois de plus (nouveau chemin), l’ancien handle est relâché une fois, et le `href` change.
- **Test de la liste des personnages** : même scénario sur l’onglet « Dossier » (`renderCast`) : trois mises à jour distantes (chacune rappelle `renderDetail()`, donc `release()`) ne provoquent aucun nouvel appel `objectUrl` pour le portrait déjà chargé, **aucun `release` d’un handle `pnj:<id>` pendant ces mises à jour** (compter les révocations de ces handles seulement : les miniatures de pièces sont libérées à chaque `renderDetail`, ce que vérifie déjà `tools/enquetes-ui-dossier.test.mjs:13`), l’`href` de l’image est identique avant et après, et le handle est relâché **exactement une fois** à `unmount()`.
- **Mobile** : en `layout: 'mobile'`, un PNJ avec seulement `imageUrl` en `https://` n’affiche aucune `<image>` distante (initiales ou illustration locale).
- **Test de stabilité au rafraîchissement (`render()` → `graph.update()`)** : monter le workspace sur un dossier dans l’onglet Tableau, mémoriser la référence de l’élément `<svg>` et l’état de zoom/position locale, émettre un `onChange` avec une modification distante, et vérifier que **le `<svg>` est strictement le même objet (`===`)** et que le zoom + les positions locales non enregistrées sont conservés.

---

## Recette

- [ ] `npm run check`, `npm run lint`, `npm run test:enquetes` verts.
- [ ] `http://localhost:8000/tools/fixtures/enquetes-qa.html` → onglet « Tableau des liens » : cartes documents (avec miniature SVG), médaillon PNJ, post-it note, fil vert `Appuie` avec flèche et libellé.
- [ ] Portraits PNJ (recette locale, sans second onglet : la fixture ne synchronise pas deux onglets) : ouvrir `http://localhost:8000/tools/fixtures/enquetes-qa.html?updates`. Ce mode (`tools/fixtures/enquetes-qa.js:56-63`) émet un instantané simulé toutes les secondes. Le PNJ de la fixture doit porter un `imagePath` local générique (voir § 3.3). Sur les onglets Tableau puis Dossier, aucune image ne clignote et l’onglet Réseau des outils du navigateur montre **une seule** requête pour ce portrait, malgré les émissions successives.
- [ ] Zoom à la molette / boutons `+ −`, Recentrer, Plein écran, glisser-déposer sans dérive des autres cartes.
- [ ] Thème sombre ET `?theme=parchment`, plus `?layout=mobile` (largeur 375 px) : zéro débordement, console vierge.

---

## Commit

```text
feat(enquetes): remplacer le graphe minimal par le tableau de liège SVG
```
