# T-02a — Modèle pur et algorithme de mise en page du Tableau de liège

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) et [`README.md`](README.md). Ce brief crée uniquement la couche de projection pure sans DOM ni Firebase du Tableau de liège, avec ses tests unitaires complets. Le moteur SVG et le branchement dans `js/enquetes-workspace.js` sont livrés dans [`T-02b`](T-02b-moteur-svg-tableau-liege.md).

| | |
|---|---|
| Objectif | Construire la projection pure des nœuds/arêtes du tableau d’enquête, la disposition automatique sans chevauchement de boîtes, le calcul de recadrage et le filtrage des positions valides |
| Fichiers | **nouveaux** `js/enquetes-board-model.js`, `tools/enquetes-ui-board-model.test.mjs` ; modifié `sw.js` |
| Serveur / Règles | Non |
| Dépend de | [`T-01`](T-01-socle-serveur-et-vendor.md) |

---

## À faire

### 1. Module de projection pure (`js/enquetes-board-model.js`)
Créer un module 100 % pur (zéro accès DOM, zéro couleur littérale, aucune mutation des objets d’entrée) exportant :

1. **`buildBoardModel({ enquete, records, pnjs, linksIndex, visibleTypes })`** :
   - Collecte l’enquête racine (`enquete.id`) et toutes les entités autorisées liées (`documents`, `pnjs`, `notes`, `enquetes` liées via `linksIndex`), filtrées par `visibleTypes` (par défaut tous actifs : `documents`, `pnjs`, `notes`, `enquetes`, `relations`).
   - Enrichit chaque nœud selon son type (avec dimensions de boîte englobante explicites `width`, `height`) :
     - `enquetes` : `titre`, `etat`, `isRoot`, `zone`, dimensions carte dossier (`width: 220, height: 100`).
     - `documents` : `numero` (calculé via `dossierPieces`), `categorie`, `titre`, `excerpt` (90 car. max), `firstFileId` (premier identifiant de `files` si présent), `zone`, `origine`, dimensions fiche papier (`width: 210, height: 124` si `files?.length`, sinon `96`).
     - `pnjs` : `nom`, `role` (issu du lien `enquete ↔ pnj`), `statut`, `vivant`, `lieu`, `imagePath` (`pnj.imagePath || pnj.image?.path || null`), `imageUrl` (conservé à titre informatif bureau uniquement), `zone`, dimensions médaillon (`radius: 32`, boîte englobante `width: 150, height: 104`).
     - `notes` : `titre`, `excerpt` (100 car. max), `private: true`, dimensions post-it (`width: 185, height: 106`).
   - Construit les arêtes `edges` :
     - depuis `relations` entre deux documents visibles sur le tableau (`kind: 'relation'`, `nature`, `semantic` ∈ `'supports' | 'opposes' | 'completes' | 'references'`, `dashed: nature === 'Contredit'`, `directed: true`, `label: nature`) ;
     - depuis `liens` entre deux entités visibles sur le tableau (`kind: 'link'`, `label: lien.role || ''`, `private: lien.zone.startsWith('user:')`, `directed: false`) ;
     - attribue des voies de courbure déterministes (`lane`, `curveScale`) lorsqu’il existe plusieurs arêtes entre une même paire de nœuds (en s’inspirant de `js/pnj-link-curves.js`), et calcule le point d’ancrage au bord des cartes/cercles ainsi que la courbe quadratique `M... Q...` et son point milieu pour l’étiquette.
2. **`computeAutoLayout(nodes, edges, { width = 960, height = 640, existingPositions = null } = {})`** :
   - Disposition initiale lisible :
     - conserve les positions déjà fournies dans `existingPositions` (sauf en mode réorganisation complète) ;
     - pour les nœuds sans position : `enquete` racine au centre `(width / 2, height / 2)` ; couronne intérieure pour les pièces triées par `numero` ; couronne extérieure pour les PNJ regroupés près des pièces auxquelles ils sont liés, notes et enquêtes liées ;
     - passe anti-chevauchement itérative par séparation de boîtes englobantes (avec marge minimale ≥ 12 px) garantissant qu’en mode auto-layout **aucune paire de boîtes englobantes ne se recouvre** (intersection d’aire nulle) et qu’aucune coordonnée n’est `NaN` ou hors `[-100000, 100000]`.
3. **`computeFitTransform(nodes, frames = [], { width, height, padding = 48 } = {})`** :
   - Calcule `{ x, y, k }` borné (`0.25 ≤ k ≤ 1.4`) pour centrer l’ensemble des cartes et cadres visibles dans la zone d’affichage.
4. **`sanitizeBoardPositions(positions, activeRecords, activePnjs, { targetZone = null } = {})`** :
   - Filtre systématiquement les clés de `positions` pour **ne conserver que les identifiants présents dans l’instantané actif** (`activeRecords` + `activePnjs`), pour **toutes** les zones (`user:*`, `commun`, `mj`), afin qu’un PNJ purgé ou un document devenu inaccessible ne fasse jamais échouer une sauvegarde en `permission-denied`.
   - Si `targetZone === 'commun'`, retire en plus tout objet dont `zone !== 'commun'` (notes `user:*`, documents personnels, objets `mj`).
   - Si `targetZone === 'mj'`, retire tout objet dont `zone.startsWith('user:')`.

### 2. Précache (`sw.js`) & tests
1. Ajouter `'./js/enquetes-board-model.js'` dans `ASSETS_LOCAUX` de `sw.js`.
2. Créer `tools/enquetes-ui-board-model.test.mjs` (inclus automatiquement par le motif `tools/enquetes-ui-*.test.mjs` dans `npm run check` et `npm run test:enquetes`).

---

## Tests

Dans `tools/enquetes-ui-board-model.test.mjs` :
- `buildBoardModel` : présence de l’enquête, des pièces numérotées, des PNJ avec rôle, des notes privées, des arêtes `relations` (`Appuie`/`Contredit`/`Complète`/`Renvoie à`) et `liens`, voies de courbure multiples entre deux mêmes nœuds, filtrage par `visibleTypes`.
- `computeAutoLayout` : aucun `NaN`, **vérification stricte qu’aucune paire de boîtes englobantes `(x ± w/2, y ± h/2)` ne se recouvre** (même sur 15+ nœuds hétérogènes), conservation des positions déjà fournies dans `existingPositions`.
- `computeFitTransform` : bornes `[0.25, 1.4]` respectées sur 0 nœud, 1 nœud ou un grand tableau avec cadres.
- `sanitizeBoardPositions` : retire les IDs périmés/absents dans **toutes** les zones (`user:*`, `commun`, `mj`), retire `user:*` et `mj` en cible `commun`, et retire `user:*` en cible `mj`.

---

## Recette

- [ ] `npm run check`, `npm run lint`, `npm run test:enquetes` verts.
- [ ] Aucune couleur littérale ni accès DOM dans `js/enquetes-board-model.js`.

---

## Commit

```text
feat(enquetes): ajouter le modèle pur et la mise en page du tableau de liège
```
