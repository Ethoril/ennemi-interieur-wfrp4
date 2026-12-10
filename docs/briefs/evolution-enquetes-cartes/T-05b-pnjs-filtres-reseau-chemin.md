# T-05b — `pnjs.html` : filtres par type de lien, voisinage 1er/2e degré & plus court chemin

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) et [`README.md`](README.md). Ce brief ajoute les outils d’analyse réseau dans `pnjs.html` : filtrage par type de relation, exploration du voisinage à 1 ou 2 degrés et recherche du plus court chemin entre deux personnages.

| | |
|---|---|
| Objectif | Ajouter le module pur d’analyse de graphe PNJ, le tiroir de filtres de types de relations, la bascule 1er/2e degré et le plus court chemin dans le panneau latéral |
| Fichiers | **nouveaux** `js/pnj-graph-analysis.js`, `tools/pnj-graph-analysis.test.mjs` ; modifiés `pnjs.html`, `js/pnjs.js`, `css/base.css`, `css/components.css`, `css/theme-parchment.css`, `sw.js`, `package.json` |
| Serveur / Règles | Non |
| Dépend de | [`T-05a`](T-05a-pnjs-enveloppes-controles.md) |

---

## À faire

### 1. Module pur d’analyse réseau (`js/pnj-graph-analysis.js`, sans DOM)
Exporter les fonctions pures suivantes (sans muter les objets liens D3 ; toujours extraire les extrémités avec `link.source?.id ?? link.source` et `link.target?.id ?? link.target`) :
1. `collectRelationTypes(links)` : retourne la liste triée sans doublon des types normalisés présents dans les relations visibles.
2. `isRelationTypeActive(link, hiddenTypes)` : indique si le type du lien est actif.
3. `neighborhoodNetwork(startId, links, depth = 1)` (`depth` ∈ `1 | 2`) : calcule `{ nodeIds: Set<string>, linkIds: Set<string> }` atteignables en 1 ou 2 sauts depuis `startId` en ne traversant que les liens passés en argument.
4. `shortestPathBetween(fromId, toId, links)` : BFS non orienté sur les liens actifs ; retourne `{ nodeIds: string[], linkIds: string[], hops: number }` ou `null` si aucun chemin n’existe.

### 2. Intégration dans `pnjs.html` et `js/pnjs.js`
1. **Tiroir de filtres par type de relation** :
   - Ajouter un tiroir `<details id="pnj-rel-filter-drawer" class="pnj-group-filter-drawer" hidden>` dans `.pnj-filters` permettant de cocher/décocher les types de relations présents (avec compteur des types masqués).
   - Mettre à jour `updateVisibility()`, `clearFilters()`, `updateFilterBadge()` et `curveIsVisible(link)` pour masquer (`opacity: 0.04` / `pointer-events: none` / `tabindex="-1"`) les relations dont le type est filtré.
2. **Voisinage 1er/2e degré et plus court chemin dans `openPanel` + `highlightConnected`** :
   - Étendre `highlightConnected(id, depth = state.networkDepth)` pour exploiter `neighborhoodNetwork(id, visibleLinks, state.networkDepth)`.
   - Dans la section `Relations` du panneau latéral (`openPanel`), ajouter :
     - un sélecteur segmenté **« Réseau : 1er degré | 2e degré »** (`aria-pressed`) ;
     - un contrôle compact **« Relier jusqu’à… »** (champ recherche + sélection d’un second PNJ) qui appelle `shortestPathBetween(d.id, targetId, visibleLinks)`, affiche la chaîne des maillons cliquables dans le panneau (ex. `PNJ A → (Allié) → PNJ B → (Rival) → PNJ C`, ou *« Aucun lien visible entre ces personnages »*), et surligne exclusivement ce chemin sur le graphe (avec bouton « Réinitialiser le chemin »).

### 3. CSS, précache et tests
1. Ajouter les styles `.pnj-network-tools`, `.pnj-path-result`, `.pnj-node--path-active` dans `css/base.css` / `css/components.css` et les adapter dans `css/theme-parchment.css`.
2. Ajouter `'./js/pnj-graph-analysis.js'` dans `ASSETS_LOCAUX` de `sw.js`.
3. Créer `tools/pnj-graph-analysis.test.mjs` et l’ajouter à `npm run check` dans `package.json`.

---

## Pièges à éviter

- **Respecter la délégation d’événements sur `#pnj-detail-content`** et protéger les contrôles ouverts via `_panelRewrite` / `focusKey` pour que l’arrivée d’une mise à jour temps réel ne réinitialise pas la recherche de chemin.
- **Toujours ignorer les liens filtrés ou dont un bout est caché** lors du calcul du voisinage ou du plus court chemin pour ne jamais révéler indirectement un PNJ masqué ou une relation filtrée.

---

## Tests

Dans `tools/pnj-graph-analysis.test.mjs` :
- `collectRelationTypes`, `isRelationTypeActive`, `neighborhoodNetwork` (profondeur 1 et 2 sur graphe avec cycle et liens au format objets D3 `{ source: { id }, target: { id } }`), `shortestPathBetween` (lien direct, 2+ sauts, graphe déconnecté → `null`, `fromId === toId`, exclusion des liens filtrés).

---

## Recette

- [ ] `npm run check`, `npm run lint` verts.
- [ ] **En local (`node tools/dev-server.mjs`)** : vérification du tiroir de filtres sur `pnjs.html` dans les deux thèmes (bouton de thème) et à 375 px.
- [ ] **Vérification contrôlée en production (à faire maintenant, déjà livré en `v2.45.0` : voir [`README.md`](README.md) § 1, « Vérifications en production à faire tout de suite »)** : filtrer un type de relation, basculer `1er degré` ↔ `2e degré`, rechercher un plus court chemin entre deux PNJ dans les deux thèmes.

---

## Commit

```text
feat(pnjs): ajouter les filtres de liens, le voisinage 2 degrés et le plus court chemin
```
