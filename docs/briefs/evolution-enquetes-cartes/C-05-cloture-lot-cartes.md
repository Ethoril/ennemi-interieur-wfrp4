# C-05 — Clôture du Lot 2 : recette cartes, déploiement Firebase & version mineure

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) (§ 6 et § 7) et [`README.md`](README.md). Ce brief valide l’ensemble du Lot 2 (`C-01a` à `C-04`), déploie Functions, règles et index Firestore, puis aligne la version de publication vers la **prochaine version mineure libre** (`v2.X.0`).

| | |
|---|---|
| Objectif | Valider l’ensemble du chantier Cartes & Épingles, déployer règles/index/functions, vérifier les index `READY` et bumper vers la prochaine mineure libre (`v2.X.0`) |
| Fichiers | `firestore.indexes.json`, `js/layout.js`, `sw.js`, `app/index.html`, `CHANGELOG.md`, tests de version (`tools/fiche-bureau-release.test.mjs`, `tools/m3-04-release.test.mjs`, `tools/m4-05-brouillons.test.mjs`, `tools/m5-03-release.test.mjs`, `tools/m6-03-release.test.mjs`, `tools/m7-01-release.test.mjs`, `tools/m7-02-release.test.mjs`) |
| Serveur / Règles | Déploiement `functions,firestore:rules,firestore:indexes` |
| Dépend de | [`C-01a`](C-01a-modele-service-regles-map-pins.md) à [`C-04`](C-04-navigation-bidirectionnelle.md) |

---

## À faire

### 1. Audit transversal du Lot 2
1. Vérifier que tous les nouveaux modules et feuilles (`js/data/map-pins-domain.js`, `js/data/map-pins-repository.js`, `js/map-pins.js`, `css/map-pins.css`) figurent dans `ASSETS_LOCAUX` de `sw.js`.
2. Vérifier que `node tools/sync-map-pins-domain.mjs --check` passe, que `functions/src/maps/domain.mjs` n’a aucun `import`, et que la vérification figure dans `npm run check` (`package.json`) **et** dans `.github/workflows/validate.yml`.
3. Vérifier sous émulateurs (`node tools/map-pins-emulator.mjs` et `npm run test:enquetes:emulator`) :
   - isolation stricte `public` / `commun` / `mj` et rejet de toute cible `user:*` ;
   - rétrogradation (`mj`) et suppression automatique (`trash`, passage en `user:*`, `purgePublicContent`) des épingles ;
   - absence de toute donnée personnelle (e-mail/nom d’auteur) dans les documents `map_pins`.
4. Vérifier que les deux thèmes (sombre et `[data-theme="parchment"]` avec spécificité maîtrisée) et la CSP de `carte.html` et `app/index.html` ne produisent aucune erreur ni couleur littérale dans les fichiers `.js`.

### 2. Alignement de version (prochaine mineure libre `v2.X.0`)
Lire la version courante dans `js/layout.js` et prendre la **prochaine version mineure libre** (`v2.X.0`, sans jamais reculer le numéro quel que soit l’ordre d’exécution des lots 2 et 3) :
1. Mettre à jour `APP_VERSION = 'v2.X.0'` dans `js/layout.js`, `sw.js` et `app/index.html`.
2. Ajouter l’entrée datée `## [2.X.0] - <YYYY-MM-DD>` dans `CHANGELOG.md` (Cartes — épingles PNJ/Enquêtes/Lieux, couches filtrables, pose/drag & drop, liens bidirectionnels avec PNJs, Enquêtes et app mobile).
3. Mettre à jour les assertions de version dans les 7 tests de livraison (`tools/fiche-bureau-release.test.mjs`, `tools/m3-04-release.test.mjs`, `tools/m4-05-brouillons.test.mjs`, `tools/m5-03-release.test.mjs`, `tools/m6-03-release.test.mjs`, `tools/m7-01-release.test.mjs`, `tools/m7-02-release.test.mjs`).

### 3. Recette locale complète (fixtures)
Sur `node tools/dev-server.mjs` :
- `tools/fixtures/carte-qa.html` (`?map=empire`, `?map=vieux-monde`, `?map=middenheim`, `?role=anonyme|joueur|mj`, `?theme=dark|parchment`, bureau + largeur 375 px dans les outils du navigateur) : couches, popups, pose/drag/édition/suppression, outil Règle + export PNG, repères Middenheim ;
- `tools/fixtures/enquetes-qa.html` (sombre + `?theme=parchment`, bureau + `?layout=mobile`) : badges de localisations et liens carte ;
- `carte.html` et `app/index.html` : contrôle de mise en page (bouton de thème + 375 px) et 0 violation CSP.

### 4. Déploiement Firebase & contrôle en production (uniquement sur validation du MJ)
1. **Déployer règles, index et Cloud Functions avant de publier les pages statiques** :
   ```powershell
   node node_modules/firebase-tools/lib/bin/firebase.js deploy --project campagne-wrpg --only functions,firestore:rules,firestore:indexes --non-interactive
   ```
2. **Attendre que les deux nouveaux index composites `map_pins` soient à l’état `READY`** dans la console Firebase avant de publier ou tester en production (l’émulateur local ne garantit pas l’existence des index composites).
3. Publier ensuite sur `master` (`git push`).
4. **Vérification contrôlée en production (`ethoril.github.io`)** :
   - anonyme sur `carte.html` et `pnjs.html` : 0 requête refusée en console ;
   - joueur connecté sur `carte.html`, `enquetes.html` et `app/#/pnjs/<id>` : voit `public + commun`, peut épingler en `commun`, et les épingles réapparaissent automatiquement après une cascade de maintenance ;
   - MJ : voit `public + commun + mj`, masquer un PNJ ou une pièce rétrograde immédiatement l’épingle.
   - **Plan de retour arrière** : `git revert` des pages statiques si régression front (les règles/fonctions `map_pins` restent isolées et inoffensives).

---

## Tests & contrôles finaux

- [ ] `npm run check` vert.
- [ ] `npm run lint` vert.
- [ ] `node tools/map-pins-emulator.mjs` vert.
- [ ] `npm run test:enquetes:emulator` vert.
- [ ] `git log -1 --format='%an <%ae> | %cn <%ce>'` égal à `Ethoril <ethoril@users.noreply.github.com> | Ethoril <ethoril@users.noreply.github.com>`.

---

## Commit

```text
release: v2.X.0 - cartes interactives et épingles PNJ et enquêtes
```
