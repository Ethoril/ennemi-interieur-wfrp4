# T-01 — Socle serveur : dispositions partagées, cadres nommés (`frames`), cascade sûre & `d3.zoom`

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) et [`README.md`](README.md). Ce brief pose le contrat de données, la sécurité serveur, l’abonnement temps réel client (avec garde sur l’ancien graphe) et le bundle `d3`. Aucun changement d’interface visuelle dans ce commit.

| | |
|---|---|
| Objectif | Autoriser les dispositions partagées (`commun`/`mj`), valider les cadres (`frames`), sécuriser la cascade par table de décision, protéger `showGraph` et ajouter `d3.zoom` au bundle local |
| Fichiers | `functions/src/enquetes/domain.mjs`, `js/data/enquetes-domain.js` *(généré)*, `functions/src/enquetes/service.mjs`, `js/enquetes-runtime.js`, `js/enquetes-workspace.js`, `tools/lib/enquetes-d3-entry.mjs`, `js/vendor/enquetes-d3.js` & `js/vendor/enquetes-LICENSES.txt` *(générés)*, `functions/test/enquetes-service.test.mjs`, `tools/enquetes-services-emulator.test.mjs`, `tools/enquetes-rules.test.mjs` |
| Serveur / Règles | Oui (`functions/src/enquetes/`) ; `firestore.rules` n’a pas à changer (`enq_commun/data/{kind}` et `enq_mj/data/{kind}` y sont déjà lisibles aux lignes 689-690) |
| Dépend de | — |

---

## À faire

### 1. Domaine partagé (`functions/src/enquetes/domain.mjs`)
1. Étendre `extras.dispositions` dans `normalizeRecord` de `['enquete','positions']` à `['enquete','positions','frames']` (`frames` reste facultatif pour conserver la compatibilité avec les dispositions existantes).
2. Définir une constante fermée des couleurs sémantiques autorisées pour les cadres :
   ```js
   export const BOARD_FRAME_COLORS = Object.freeze(['gold', 'blood', 'allie', 'neutre', 'mentor', 'rival']);
   ```
3. Dans `normalizeRecord('dispositions', input)`, si `'frames' in input` :
   - exiger un tableau d’au plus `30` éléments ;
   - chaque élément doit être un objet non nul limité aux clés `['id', 'title', 'x', 'y', 'width', 'height', 'color']` ;
   - `validId(frame.id)` et unicité des `id` dans le tableau ;
   - `title` : `text(frame.title, 80, false)` (trimé, chaîne vide autorisée mais bornée à 80 caractères) ;
   - `x`, `y` : nombres finis dans `[-100000, 100000]` ;
   - `width`, `height` : nombres finis dans `[120, 20000]` ;
   - `color` : doit appartenir à `BOARD_FRAME_COLORS` (défaut `'gold'` si omis).
4. Conserver `references('dispositions', value)` inchangé (`[value.enquete, ...Object.keys(value.positions || {})]`) pour que toutes les cibles référencées dans `positions` continuent d’être vérifiées par `endpoint()` et `restrictiveZone()`.
5. Exécuter `node tools/sync-enquetes-domain.mjs` pour mettre à jour `js/data/enquetes-domain.js` à l’identique.

### 2. Service serveur & cascade (`functions/src/enquetes/service.mjs`)
1. **Audiences autorisées pour `dispositions`** (`saveEnqueteCommand`) :
   - Remplacer la garde `['notes','dispositions']` afin que seul `notes` reste strictement limité à `user:${user.uid}`, et que `dispositions` accepte :
     - `user:${user.uid}` (disposition personnelle) ;
     - `commun` (tableau partagé du groupe, si l’enquête parente est `commun` et l’utilisateur est membre) ;
     - `mj` (tableau MJ, si `user.gm`, autorisé sur une enquête `commun` ou `mj`).
2. **Édition collaborative sur `commun`** :
   - Pour `c.type === 'dispositions' && zone === 'commun'`, autoriser la modification par **tout membre de la campagne** (`member(user, access)`), pas uniquement par `old.authorUid`.
   - Conserver le contrôle de version optimiste (`(old?.revision || 0) === c.baseRevision` → erreur `'aborted'`) pour éviter l’écrasement silencieux entre deux joueurs.
   - Conserver la règle stricte existante pour `mj` (MJ uniquement) et `user:*` (propriétaire uniquement).
3. **Unicité par rôle (`desiredZone`) et par enquête (`enq_unique`)** :
   - Pour `c.type === 'dispositions' && !zone.startsWith('user:')`, calculer la clé unique sur le **rôle** (`const roleZone = old?.desiredZone || zone`), et **non** sur la zone courante : `digest(['disposition', roleZone, body.enquete])` dans `enq_unique/${key}`.
     - *Pourquoi* : si une enquête `commun` ayant déjà un « Tableau du groupe » (`desiredZone: 'commun'`) ET une « Vue MJ » (`desiredZone: 'mj'`) repasse temporairement en `mj`, les deux dispositions coexistent sans collision de clé unique !
   - **Interdire le changement de `body.enquete` sur mise à jour (`old`)** : si `old` existe et `c.type === 'dispositions'`, relire l’ancien corps et exiger `oldBody.enquete === body.enquete` pour ne jamais laisser une clé `enq_unique` orpheline.
   - **Libérer `enq_unique` sur corbeille et purge** :
     - lorsqu’une disposition partagée passe à `state === 'trash'` dans `runEnqueteCascade` ou est purgée dans `finishPurgeJob`, supprimer `enq_unique/${digest(['disposition', old.desiredZone || old.zone, body.enquete])}` afin qu’une recréation ultérieure ne soit jamais bloquée en `already-exists` ;
     - lors d’une simple rétrogradation/réouverture (`commun` ↔ `mj`, état restant `active`), **conserver** la clé basée sur `desiredZone` telle quelle.
4. **Visibilité manuelle (`startCascade`)** :
   - Laisser l’interdiction de changer manuellement la visibilité d’une `dispositions` via `action: 'visibility'`. Une disposition partagée suit exclusivement la table de décision ci-dessous.
5. **CRITIQUE — Table de décision exacte de cascade pour `dispositions` (`runEnqueteCascade`)** :
   - Ignorer `r.type === 'dispositions'` dans la boucle générique de `runEnqueteCascade` (sinon un seul document masqué ferait basculer ou supprimer toute la disposition `commun`).
   - Traiter ensuite toutes les `dispositions` partagées actives (`!r.zone.startsWith('user:')`, c.-à-d. `commun` et `mj`) selon la table de décision suivante (avec `roleZone = r.desiredZone || r.zone`) :

| Rôle (`desiredZone`) | Événement sur l’enquête parente (`body.enquete`) | Sort de la disposition | Filtrage de `body.positions` |
|---|---|---|---|
| `mj` | Passe en `trash` | Passe en `trash` + supprime sa clé `enq_unique` | — |
| `mj` | Passe `mj` → `commun`, `commun` → `mj`, ou passe en `user:*` (renvoi à l’auteur par appel direct, `service.mjs:137`) | **Reste en `mj`** (ne passe **jamais** en `commun` ni en `user:*` — anti-fuite ; la Vue MJ ne suit pas l’enquête) | Retire les clés dont la cible dans `targets` passe en `trash` ou `user:*` |
| `commun` | Passe en `trash` | Passe en `trash` + supprime sa clé `enq_unique` | — |
| `commun` | Quitte `commun` : `commun` → `mj`, ou `commun` → `user:*` (le serveur laisse le MJ renvoyer une enquête vers son auteur par appel direct, `service.mjs:137` ; l’interface ne le propose pas) | Passe en `zone: 'mj'` (jamais en `user:*`) en **conservant `desiredZone: 'commun'`** (clé `enq_unique` conservée) | Retire les clés dont la cible passe en `trash` ou `user:*` |
| `commun` | Revient en `commun` (`mj` ou `user:*` → `commun`, alors que `r.zone === 'mj'` et `r.desiredZone === 'commun'`) | Revient en `zone: 'commun'` | Filtre les clés pour ne garder que les cibles actives en zone `commun` (recalcule `refs`) |
| `commun` ou `mj` | Enquête inchangée, mais une ou plusieurs cibles dans `positions` changent | **Reste active dans sa zone** (`frames` intactes) | Pour `commun` : retire toute clé qui n’est plus `zone === 'commun' && state === 'active'`. Pour `mj` : retire toute clé qui passe à `state === 'trash'` ou `zone.startsWith('user:')`. Recalcule `refs` et `revision++`. |

   - Lors d’un `save`, la garde `restrictiveZone` continue d’empêcher qu’un objet `mj` ou `user:*` soit référencé depuis une disposition `commun`.

### 3. Abonnement temps réel client & garde sur l’ancien graphe (`js/enquetes-runtime.js`, `js/enquetes-workspace.js`)
1. Dans `js/enquetes-runtime.js` (fonction `attach`, ligne 63), autoriser la souscription aux `dispositions` sur `commun` (et `mj` en session MJ). Le code actuel exclut `notes` **et** `dispositions` : `activeTypes.filter(t=>!['notes','dispositions'].includes(t))`. Le code cible n’exclut plus que `notes` :
   ```js
   for (const type of activeTypes.filter(t => t !== 'notes')) subscribe(zone, type, token);
   ```
   - Utiliser `activeTypes` (défini ligne 41 : les types demandés par l’option `types`, filtrés par `TYPES`) et **jamais** `TYPES` directement. Sinon le mode léger du pont PNJ (`BRIDGE_TYPES` dans `js/pnj-enquetes-bridge.js:4`, livré par T-04) s’abonnerait à tous les types sur `pnjs.html`.
   - Garder tel quel le bloc `if (subscribePnjs) { … }` qui suit (lignes 64-67).
   - Le mode léger ne demande pas `dispositions` : `pnjs.html` ne s’abonne donc toujours pas aux dispositions.
2. **CRITIQUE — Éviter l’écrasement du tableau partagé avant `T-03`** : dans `showGraph(r, host)` de `js/enquetes-workspace.js`, la variable s’appelle `layoutRecord` (déclarée ligne 579, réutilisée ligne 602 par le bouton « Enregistrer ma disposition » : `id: layoutRecord?.id`, `baseRevision: layoutRecord?.revision || 0`). Ne pas la renommer. Remplacer seulement la recherche non filtrée `state.records.find(v => v.type === 'dispositions' && v.enquete === r.id)` par :
   ```js
   const layoutRecord = state.records.find(v => v.type === 'dispositions' && v.enquete === r.id && v.zone === `user:${state.session.uid}`);
   ```
   Un autre nom de variable provoquerait une `ReferenceError` au clic sur « Enregistrer ma disposition » (ligne 602). Sans le filtre de zone, dès que le client reçoit une disposition `commun` ou `mj`, ce bouton enverrait son `id` et écraserait le tableau partagé (ou échouerait en `permission-denied` en présence de notes privées).

### 4. Bundle D3 local (`tools/lib/enquetes-d3-entry.mjs`)
1. Étendre `tools/lib/enquetes-d3-entry.mjs` pour exporter également `zoom`, `zoomIdentity`, `zoomTransform` et `forceCollide` depuis `'d3'`.
2. Exécuter `npm run build:enquetes:vendor` afin de régénérer `js/vendor/enquetes-d3.js` et `js/vendor/enquetes-LICENSES.txt`.

---

## Pièges à éviter

- **Ne pas modifier `firestore.rules`** dans ce brief : `match /enq_commun/data/{kind}/{id}` et `match /enq_mj/data/{kind}/{id}` (lignes 689-690) autorisent déjà la lecture pour tous les types de `enq_commun` et `enq_mj`, et interdisent toute écriture directe.
- **Ordre lectures/écritures en transaction Firestore** dans `saveEnqueteCommand` : toute lecture `tx.get(...)` (y compris `enq_unique`, `oldBody` et `endpoint()`) doit avoir lieu avant les `tx.set(...)`.
- **Aucune donnée de scénario ni d’adresse réelle de joueur** dans les tests (`a@example.test`, `b@example.test`, titres génériques uniquement).

---

## Tests

1. **`functions/test/enquetes-service.test.mjs`** (ajouter les cas unitaires) :
   - Validation de `frames` : acceptation de cadres valides (avec trim du titre), rejet au-delà de 30 cadres, rejet d’un `id` dupliqué, d’une largeur `< 120` ou d’une couleur hors `BOARD_FRAME_COLORS`.
   - Disposition `commun` : création par un joueur A, mise à jour collaborative par un joueur B (avec bonne `baseRevision`), rejet `aborted` si `baseRevision` obsolète, rejet `already-exists` si un second ID tente de créer une 2e disposition `commun` pour la même enquête, rejet d’un changement de `body.enquete` sur une disposition existante.
   - Étanchéité : impossible de référencer un document `mj` ou une note `user:*` dans une disposition `commun` (`permission-denied`).
   - **Scénario A (anti-fuite)** : une enquête secrète (`mj`) dispose d’une « Vue MJ » (`desiredZone: 'mj'`). Lorsqu’elle est publiée en `commun`, la Vue MJ **reste strictement en `mj`** (aucune fuite de ses cadres ni positions).
   - **Scénario B (coexistence sans collision)** : une enquête `commun` possède à la fois un « Tableau du groupe » (`desiredZone: 'commun'`) et une « Vue MJ » (`desiredZone: 'mj'`). Elle repasse en `mj` puis revient en `commun` : aucune collision `enq_unique`, le Tableau du groupe revient en `commun` (nettoyé des pièces restées secrètes) tandis que la Vue MJ reste en `mj`.
   - Enquête `commun` renvoyée vers `user:*` (appel direct du MJ, action `visibility` vers l’auteur) : son « Tableau du groupe » passe en `mj` en gardant `desiredZone: 'commun'`, sans fuite ni collision `enq_unique`.
   - Cascade partielle : masquer (`visibility` → `mj`), renvoyer à son auteur (`user:*`) ou supprimer (`trash`) un document/PNJ présent dans `positions` d’une disposition `commun` ou `mj` retire uniquement sa clé, incrémente la révision et garde la disposition + ses `frames` intactes.
   - Cascade totale & libération `enq_unique` : mise en corbeille (`trash`) puis purge (`purge`) de l’enquête/disposition libère `enq_unique` et autorise une création ultérieure sans `already-exists`.
2. **`tools/enquetes-services-emulator.test.mjs` & `tools/enquetes-rules.test.mjs`** :
   - Vérifier que les membres lisent `enq_commun/data/dispositions/{id}` sous émulateur, que l’écriture directe côté client reste bloquée, et que la cascade réelle Firestore respecte la table de décision.

---

## Recette

- [ ] `node tools/sync-enquetes-domain.mjs --check` vert.
- [ ] `node tools/build-enquetes-vendor.mjs --check` vert.
- [ ] `npm run check` vert.
- [ ] `npm run lint` vert (0 erreur, 0 avertissement).
- [ ] `npm run test:enquetes` vert.
- [ ] `npm run test:enquetes:emulator` vert.

---

## Commit

```text
feat(enquetes): autoriser les dispositions partagées, cadres et zoom d3
```
