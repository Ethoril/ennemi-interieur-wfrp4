# T-05a — `pnjs.html` : enveloppes de groupes/lieux, contrôles de zoom & centrage sur recherche

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) et [`README.md`](README.md). Ce brief ajoute les améliorations de lisibilité spatiale sur le graphe de `pnjs.html` : enveloppes visuelles de clusters (bouton « Enveloppes »), contrôles flottants `+ − Recentrer` et cadrage automatique sur la recherche.

| | |
|---|---|
| Objectif | Ajouter les enveloppes visuelles de groupes/lieux, les boutons de zoom/recentrage et le cadrage sur recherche dans `pnjs.html` |
| Fichiers | **nouveaux** `js/pnj-graph-hulls.js`, `tools/pnj-graph-hulls.test.mjs` ; modifiés `pnjs.html`, `js/pnjs.js`, `css/base.css`, `css/components.css`, `css/theme-parchment.css`, `sw.js`, `package.json` |
| Serveur / Règles | Non |
| Dépend de | [`T-04`](T-04-pnjs-pont-enquetes-confort-mj.md) *(peut aussi être exécuté isolément sur `pnjs.html`)* |

---

## À faire

### 1. Enveloppes visuelles de groupes et de lieux (`js/pnj-graph-hulls.js`, pur sans DOM)
1. Exporter `computeClusterHulls(nodes, dim, { margin = 64, colorIndexFor = () => 0 } = {})` :
   - Actif pour `dim === 'groupe'` (regroupe par chaque groupe de `pnjGroups(node)`) et `dim === 'lieu'` (regroupe par `node.lieu.trim()`). Ignore les valeurs vides et les clusters de moins de `2` nœuds visibles ayant des coordonnées finies.
   - Pour `2` nœuds : génère un chemin SVG `<path>` en capsule arrondie (stade) autour des deux points dilatés de `margin`.
   - Pour `≥ 3` nœuds : calcule l’enveloppe convexe (algorithme *Monotone Chain* en JS pur, sans dépendance externe), dilate chaque sommet vers l’extérieur depuis le centroïde de `margin` px et génère une courbe fermée lissée (Catmull-Rom / quadratique lissée ou polygone à coins arrondis).
   - Retourne `[{ key, label, path, labelX, labelY, colorVar }]` où `colorVar` pointe vers `var(--dim-${i % 10})` (aucune couleur littérale !).
2. **Intégration dans `pnjs.html` & `js/pnjs.js`** :
   - Ajouter un bouton toggle **« Enveloppes »** (`id="pnj-hulls-toggle"`, `aria-pressed="false"`) dans `.colorby-group` (`pnjs.html`). *(Ne pas le nommer « Cadres » afin d’éviter toute confusion avec les cadres nommés du Tableau de liège `T-03`.)*
   - Quand il est activé et `state.colorBy === 'statut'`, basculer automatiquement sur `'groupe'` (ou `'lieu'`) pour que les enveloppes aient un sens immédiat.
   - Dessiner les enveloppes dans un calque `<g class="pnj-hulls" aria-hidden="true">` inséré en **premier enfant** du `<g>` principal de `buildGraph()` (sous les liens et les nœuds), avec mise à jour à chaque `tick` de simulation, lors des drags et lors des changements de filtre (`updateVisibility()`).

### 2. Contrôles de zoom sur le graphe & centrage sur recherche
1. **Barre flottante dans `#pnj-graph` (`pnjs.html`)** :
   - À côté de `#pnj-fullscreen-toggle`, ajouter trois boutons accessibles :
     - **`＋`** (`id="pnj-zoom-in"`, `aria-label="Zoomer sur le graphe"`) ;
     - **`−`** (`id="pnj-zoom-out"`, `aria-label="Dézoomer sur le graphe"`) ;
     - **`⌖ Recentrer`** (`id="pnj-fit-btn"`, `aria-label="Recentrer tout le graphe"`), qui appelle `fitGraphView()` déjà présent dans `js/pnjs.js`.
   - Zoom centré doux via `state.svgSel.transition().duration(...).call(state.zoom.scaleBy, factor)` (durée `0` si `prefers-reduced-motion: reduce`).
2. **Centrage automatique sur la recherche (`#pnj-search`)** :
   - Sur appui `Entrée` dans `#pnj-search` (ou lorsque la recherche texte passe à 1..4 résultats visibles), cadrer la vue sur la boîte englobante des nœuds correspondants (ou centrer sur l’unique résultat via `revealGraphNode`).

### 3. CSS, précache et tests
1. Ajouter les styles `.pnj-hull`, `.pnj-hull-label`, `.pnj-graph-controls` dans `css/base.css` / `css/components.css` et les adapter dans `css/theme-parchment.css` (aucune couleur littérale en JS).
2. Ajouter `'./js/pnj-graph-hulls.js'` dans `ASSETS_LOCAUX` de `sw.js`.
3. Créer `tools/pnj-graph-hulls.test.mjs` et l’ajouter à `npm run check` dans `package.json`.

---

## Tests

Dans `tools/pnj-graph-hulls.test.mjs` :
- 0 cluster si 1 seul nœud ; capsule valide pour 2 nœuds ; enveloppe convexe englobant tous les points pour ≥ 3 nœuds (y compris points colinéaires) ; multi-groupes sur un même PNJ ; exclusion des nœuds sans coordonnées finies ; aucune couleur littérale retournée.

---

## Recette

- [ ] `npm run check`, `npm run lint` verts.
- [ ] **En local (`node tools/dev-server.mjs`) sur `pnjs.html`** (bouton de thème sombre/parchemin + largeur 375 px dans les outils du navigateur) : vérifier le placement sans chevauchement du bouton « Enveloppes » et de la barre `+ − Recentrer` à côté de `#pnj-fullscreen-toggle`.
- [ ] **Vérification contrôlée en production (à faire maintenant, déjà livré en `v2.45.0` : voir [`README.md`](README.md) § 1, « Vérifications en production à faire tout de suite »)** : activer « Enveloppes » en mode Groupe et Lieu, déplacer un PNJ (l’enveloppe suit en direct), tester `+`, `−`, `Recentrer` et le centrage par recherche dans les deux thèmes.

---

## Commit

```text
feat(pnjs): ajouter les enveloppes de clusters et les contrôles de zoom
```
