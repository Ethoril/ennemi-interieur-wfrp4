# C-01b — Cascades de visibilité et de purge des épingles (`map_pins`)

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) et [`README.md`](README.md). Ce brief complète [`C-01a`](C-01a-modele-service-regles-map-pins.md) en garantissant qu’aucune épingle géographique ne fuite ni ne reste orpheline lorsqu’un PNJ ou un objet d’Enquêtes change d’audience (`mj`, `user:*`), passe en corbeille ou est purgé.

| | |
|---|---|
| Objectif | Synchroniser automatiquement les `map_pins` lors des cascades Enquêtes (`mj`, `user:*`, `trash`) et des mutations/purges PNJs (`visibleJoueurs`, `trash`, `purgePublicContent`) |
| Fichiers | `functions/src/enquetes/service.mjs`, `functions/src/contributions/handler.mjs`, `functions/src/contributions/service.mjs`, `functions/src/index.js` *(si filet déclencheur)*, `firestore.rules` *(si fermeture écriture directe `visibleJoueurs`)*, `functions/test/map-pins-service.test.mjs`, `tools/map-pins-rules.test.mjs` |
| Serveur / Règles | Oui (`functions/src/enquetes/`, `functions/src/contributions/`, éventuellement `firestore.rules`) |
| Dépend de | [`C-01a`](C-01a-modele-service-regles-map-pins.md) |

---

## À faire

### 1. Cascade depuis Enquêtes (`runEnqueteCascade`, dans `functions/src/enquetes/service.mjs`)
- Intégrer la mise à jour / suppression des `map_pins` dans le **plan persistant de cascade** (`jobRef.collection('items')` ou étape idempotente exécutée impérativement **avant** de relâcher `enqMaintenance`), afin qu’une reprise après crash ne rouvre jamais `enqOpen()` tant que des épingles n’ont pas été traitées :
  - rechercher tous les `map_pins` dont `targetId` figure dans `targets` (`enquetes`, `documents`, `evenements`, `pnjs`) ;
  - si la cible passe en **`state === 'trash'`** → **supprimer** le `map_pins` correspondant ;
  - **CRITIQUE — si la cible passe en zone personnelle (`target.zone.startsWith('user:')`, ex. action MJ « Masquer chez son auteur »)** → **supprimer** le `map_pins` correspondant (sinon une épingle `commun` laisserait fuiter libellé, note et position d’une pièce redevenue personnelle !) ;
  - si la cible passe en **`zone === 'mj'`** (tout en restant `active`) → rétrograder ses `map_pins` de `'public'` / `'commun'` vers `'mj'` (avec incrément de `revision`).

### 2. Cascade depuis PNJs (`guardPnjVisibility`, `functions/src/contributions/handler.mjs` & `service.mjs`)
1. **Masquage (`mutateMjContent` avec `visibleJoueurs: false`)** : passer tous les `map_pins` de `(targetType: 'pnj', targetId: id)` de `'public'` / `'commun'` vers `'mj'` (`revision++`).
2. **Mise en corbeille (`trashPublicContent`)** : passer les `map_pins` du PNJ en `'mj'` (`revision++`).
3. **CRITIQUE — Purge définitive (`purgePublicContent`)** :
   - Aujourd’hui `functions/src/contributions/handler.mjs` n’enveloppe **pas** `purgePublicContent` dans `guardPnjVisibility` (contrairement à `mutateMjContent`, `trashPublicContent` et `restorePublicContent`).
   - Envelopper `purgePublicContent` (ou exécuter un nettoyage dédié des `map_pins` de `(targetType: 'pnj', targetId: id)`) afin qu’aucune épingle ne reste orpheline après purge définitive d’un PNJ.
4. **Court-circuit `!access.enqEnabled` dans `guardPnjVisibility`** :
   - Aujourd’hui `guardPnjVisibility` retourne directement `legacyMutation(...)` si `!access.enqEnabled`. Veiller à ce que la rétrogradation/suppression des `map_pins` d’un PNJ s’exécute **même lorsque `enqEnabled` est faux** (les épingles `public` d’un PNJ doivent toujours suivre `visibleJoueurs`).
5. **Filet sur la branche d’écriture directe `visibleJoueurs` (`firestore.rules:424`)** :
   - Lorsque `!enqEnabled`, `firestore.rules` laisse encore une branche d’écriture directe MJ sur `visibleJoueurs` pour un PNJ non géré (qui contournerait les callables).
   - Au choix (privilégier la première option, plus simple) :
     - fermer cette branche d’écriture directe de `visibleJoueurs` dans `firestore.rules` (toutes les mutations PNJ passent déjà par les callables dans le code courant), **ou**
     - ajouter un déclencheur filet `onDocumentWritten({ document: 'pnjs/{id}', region: 'europe-west9' }, ...)` (noter la région `europe-west9` de la base Firestore, comme `notifyDoodleVote` dans `functions/src/index.js`) qui rétrograde/supprime les `map_pins` si `visibleJoueurs !== true` ou si le document est supprimé.

---

## Tests

Dans `functions/test/map-pins-service.test.mjs` et `tools/map-pins-rules.test.mjs` :
- Passage en `mj` d’une enquête / pièce / événement → rétrogradation de ses `map_pins` en `mj` avant levée de `enqMaintenance` (tester aussi une reprise idempotente de job).
- **Passage d’une pièce `commun` vers `user:<authorUid>` (« Masquer chez son auteur »)** → suppression immédiate de ses `map_pins` (aucune fuite `commun` ni `mj`).
- Mise en corbeille (`trash`) d’un document/enquête → suppression des `map_pins`.
- Masquage (`visibleJoueurs: false`), mise en corbeille (`trashPublicContent`) et **purge définitive (`purgePublicContent`)** d’un PNJ → rétrogradation en `mj` puis suppression définitive des `map_pins`, y compris lorsque `enqEnabled` est `false`.

---

## Recette

- [ ] `npm run check`, `npm run lint` verts.
- [ ] `npm --prefix functions test` vert.
- [ ] `npm run test:enquetes:emulator` et `node tools/map-pins-emulator.mjs` verts.

---

## Commit

```text
feat(cartes): ajouter les cascades de visibilité et de purge des épingles
```
