# C-01a — Socle `map_pins` : domaine autonome, callable, règles Firestore, index & CI

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) (§ 3, § 8 et § 9) et [`README.md`](README.md). Ce brief crée le domaine partagé autonome `map_pins`, la fonction callable `executeMapPinCommand`, les règles/index Firestore et le contrôle CI. Les cascades depuis Enquêtes et PNJs sont livrées juste après dans [`C-01b`](C-01b-cascades-map-pins.md).

| | |
|---|---|
| Objectif | Créer le domaine autonome `map_pins`, le service serveur `executeMapPinCommand`, les règles Firestore, les index composites et la synchronisation contrôlée en CI |
| Fichiers | **nouveaux** `functions/src/maps/domain.mjs`, `functions/src/maps/service.mjs`, `functions/src/maps/handler.mjs`, `js/data/map-pins-domain.js` *(généré)*, `tools/sync-map-pins-domain.mjs`, `functions/test/map-pins-service.test.mjs`, `tools/map-pins-emulator.mjs`, `tools/map-pins-rules.test.mjs` ; modifiés `functions/src/index.js`, `firestore.rules`, `firestore.indexes.json`, `package.json`, `.github/workflows/validate.yml`, `sw.js` |
| Serveur / Règles | Oui (`functions/src/maps/`, `firestore.rules`, `firestore.indexes.json`) |
| Dépend de | [`T-06`](T-06-cloture-lot-tableau.md) |

---

## À faire

### 1. Domaine autonome partagé (`functions/src/maps/domain.mjs` + synchronisation client + CI)
1. Créer `functions/src/maps/domain.mjs` **strictement autonome (zéro instruction `import`)** :
   - *Pourquoi* : `tools/sync-map-pins-domain.mjs` copie le fichier octet pour octet vers `js/data/map-pins-domain.js` sans réécrire les chemins. Tout `import` relatif vers `../enquetes/domain.mjs` casserait dans le navigateur ! Définir localement `validId(value)` et `MapPinError` dans ce fichier.
   - **`MAP_BOUNDS`** aligné exactement sur `js/maps.js` et `js/middenheim-map.js` :
     ```js
     export const MAP_BOUNDS = Object.freeze({
       empire: { label: "Carte de l'Empire", width: 8192, height: 8192 },
       'vieux-monde': { label: 'Carte du Vieux Monde', width: 8192, height: 7181 },
       middenheim: { label: 'Middenheim', width: 2000, height: 1340 },
     });
     ```
   - **`PIN_TARGET_TYPES`** = `Object.freeze(['pnj', 'enquete', 'document', 'evenement', 'lieu'])`.
   - **`PIN_ICONS`** = `Object.freeze(['pin', 'pnj', 'enquete', 'document', 'danger', 'taverne', 'temple', 'fort', 'port', 'secret'])`.
   - **`PIN_ZONES`** = `Object.freeze(['public', 'commun', 'mj'])`.
   - **`normalizeMapPinInput(input)`** :
     - vérifie `mapId` ∈ `Object.keys(MAP_BOUNDS)`, `x` fini dans `[0, MAP_BOUNDS[mapId].width]`, `y` fini dans `[0, MAP_BOUNDS[mapId].height]` ;
     - `targetType` ∈ `PIN_TARGET_TYPES` ; si `targetType === 'lieu'`, `targetId` doit être `null` ; sinon `validId(targetId)` obligatoire ;
     - `label` : chaîne trimée non vide, max 120 caractères ;
     - `note` : chaîne trimée, max 500 caractères (défaut `''`) ;
     - `icon` ∈ `PIN_ICONS` (défaut selon `targetType` ou `'pin'`) ;
     - `zone` ∈ `PIN_ZONES` ;
     - **règle d’audience non négociable** : si `targetType` ∈ `['enquete', 'document', 'evenement']` → `zone` **ne peut jamais être `'public'`** (`'commun'` ou `'mj'` uniquement) ;
     - aucune clé inattendue tolérée.
2. Créer `tools/sync-map-pins-domain.mjs` (modèle de `tools/sync-enquetes-domain.mjs`) pour générer `js/data/map-pins-domain.js` et vérifier `--check`.
3. Ajouter `node tools/sync-map-pins-domain.mjs --check` dans :
   - `package.json` (`check`) ;
   - `.github/workflows/validate.yml` (la CI ne lance pas `npm run check`, il faut donc y ajouter explicitement cette étape de vérification).
4. Ajouter `'./js/data/map-pins-domain.js'` dans `ASSETS_LOCAUX` de `sw.js`.

### 2. Service serveur (`functions/src/maps/service.mjs`, `handler.mjs`, `index.js`)
1. Exporter `executeMapPinCommand(raw, request, deps)` (enveloppé par `onCall({ enforceAppCheck: true }, ...)` dans `functions/src/index.js`) :
   - Actions : `'save'` et `'delete'`, avec `id` (`validId`), `operationId` (`validId`), `baseRevision` (entier ≥ 0).
   - Idempotence : reçu `map_pin_operations/${user.uid}_${operationId}` avec hash SHA-256 de la commande (`already-exists` si réutilisé avec une autre charge, replay si identique).
   - **Schéma fermé des champs persistés dans `map_pins/{id}`** : `id`, `mapId`, `x`, `y`, `targetType`, `targetId`, `label`, `note`, `icon`, `zone`, `authorUid`, `revision`, `createdAt`, `updatedAt`. **Ne jamais stocker d’e-mail ni de nom d’auteur** : les épingles `public` sont lisibles sans connexion.
   - Authentification et droits (alignés sur `firestore.rules`) :
     - vérifie `identity(request.auth)` + appartenance à la campagne (`member(user, access)` via `campagne/acces`) ;
     - `'public'` réservé au MJ (`user.gm`) ;
     - `'mj'` réservé au MJ ;
     - `'commun'` ouvert à tout membre (MJ compris) **uniquement lorsque l’espace Enquêtes est ouvert** (`access.enqEnabled === true && !access.enqMaintenance` — aligné exactement sur `enqOpen()` de `firestore.rules`, pour empêcher toute écriture ou incohérence pendant une cascade de maintenance) ;
     - modification/suppression d’une épingle existante autorisée à `old.authorUid` ou `user.gm` ;
     - contrôle de conflit optimiste `(old?.revision || 0) === baseRevision` → `'aborted'`.
   - **Vérification de la cible dans la transaction** :
     - si `targetType === 'pnj'` : lit `pnjs/${targetId}` → exige `exists` et `suppressionEnCours !== true`. Si `visibleJoueurs !== true`, exige `user.gm` et impose `zone === 'mj'`.
     - si `targetType` ∈ `['enquete', 'document', 'evenement']` : lit `enq_registry/${targetId}` → exige `state === 'active'`, type compatible (`enquetes`, `documents`, `evenements`), `canRead(user, target.zone, access)`, **refuse toute cible en zone personnelle (`target.zone.startsWith('user:')`) quelle que soit la zone de l’épingle (`public`, `commun` ou `mj` → `permission-denied`)**, et refuse une épingle `commun` si la cible est `mj` (`permission-denied`).

### 3. Règles & index Firestore (`firestore.rules`, `firestore.indexes.json`)
1. Dans `firestore.rules` (utiliser `enqMember()` et `enqOpen()` déjà définis dans le bloc Enquêtes V2, lignes 663-672) :
   ```text
   match /map_pins/{id} {
     allow read: if resource.data.zone == 'public'
       || (resource.data.zone == 'commun' && enqMember() && enqOpen())
       || (resource.data.zone == 'mj' && isGM());
     allow write: if false;
   }
   match /map_pin_operations/{opId} {
     allow read, write: if false;
   }
   ```
2. Dans `firestore.indexes.json`, ajouter les deux index composites nécessaires aux requêtes client de `C-02a` et `C-04` :
   - `map_pins` : `(mapId ASC, zone ASC)` ;
   - `map_pins` : `(targetType ASC, targetId ASC, zone ASC)`.

---

## Pièges à éviter

- **Zéro `import` dans `functions/src/maps/domain.mjs`** : vérifié par le chargement direct du fichier généré `js/data/map-pins-domain.js` dans Node/tests.
- **Aucune cible `user:*`** : une note ou pièce personnelle ne doit jamais pouvoir être épinglée sur une carte partagée ou MJ.
- **Aucune donnée personnelle dans `map_pins`** : pas d’`authorEmail` ni `authorName`, uniquement `authorUid`.
- **Index composites et émulateur** : l’émulateur Firestore n’impose pas les index composites ; les tests émulateur valident les règles d’accès et la forme des requêtes, tandis que l’état `READY` des index sera contrôlé en console Firebase en [`C-05`](C-05-cloture-lot-cartes.md).

---

## Tests

1. **`functions/test/map-pins-service.test.mjs`** (unitaires) :
   - Validation bornes pixels par carte (`x > 2000` rejeté sur `middenheim`, accepté sur `empire`).
   - Rejet `zone: 'public'` pour `enquete`, `document`, `evenement`.
   - Rejet d’épinglage sur une cible `user:*` **quelle que soit la zone** (`public`, `commun`, `mj`), rejet `public`/`commun` sur un PNJ `visibleJoueurs: false` ou un document `mj`.
   - Cohérence `enqEnabled` / `enqMaintenance` sur la zone `commun`, absence d’e-mail dans le document écrit, idempotence `operationId` et conflit `baseRevision` (`aborted`).
2. **`tools/map-pins-emulator.mjs` & `tools/map-pins-rules.test.mjs`** (émulateur Firestore) :
   - Visiteur non authentifié : lit `public`, refusé sur `commun` et `mj`, écriture directe refusée.
   - Joueur membre : lit `public` + `commun` (et bloqué sur `commun` quand `enqMaintenance != null`), refusé sur `mj`.
   - Ancien membre retiré de `campagne/acces` : refusé sur `commun`.
   - MJ : lit `public` + `commun` + `mj`, écriture directe toujours refusée.
   - Requêtes filtrées par `(mapId, zone)` et `(targetType, targetId, zone)`.
   - Ajouter `test:map-pins:emulator` dans `package.json` et intégrer les tests unitaires dans `npm run check`.

---

## Recette

- [ ] `node tools/sync-map-pins-domain.mjs --check` vert.
- [ ] `npm run check`, `npm run lint` verts.
- [ ] `npm --prefix functions test` vert.
- [ ] `node tools/map-pins-emulator.mjs` vert.

---

## Commit

```text
feat(cartes): ajouter le domaine map_pins, le service callable et les règles Firestore
```
