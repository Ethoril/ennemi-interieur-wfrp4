# T-06 — Clôture du Tableau de liège : recette, déploiement Cloud Functions & version `v2.47.0`

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) (§ 6 et § 7) et [`README.md`](README.md). Ce brief clôt le **Tableau de liège** (`T-00` à `T-03`) : il prépare le déploiement des Cloud Functions modifiées, puis aligne la version de publication sur **`v2.47.0`** (prochaine mineure libre après `v2.46.0`), le cache service worker et le journal des changements.
>
> Le volet PNJ du Lot 1 (`T-04`, `T-05a/b/c`) est **déjà publié en `v2.45.0`** et décrit dans `CHANGELOG.md` (`[2.45.0]`). Ce brief ne le republie pas et ne le redécrit pas. Ses vérifications en production se font avant cette clôture (voir [`README.md`](README.md) § 1, « Vérifications en production à faire tout de suite »).

| | |
|---|---|
| Objectif | Valider le Tableau de liège d’Enquêtes, préparer la publication serveur et bumper en `v2.47.0` (depuis `v2.46.0`) |
| Fichiers | `tools/fixtures/enquetes-qa-data.js`, `js/layout.js`, `sw.js`, `app/index.html`, `CHANGELOG.md`, tests de version (`tools/fiche-bureau-release.test.mjs`, `tools/m3-04-release.test.mjs`, `tools/m4-05-brouillons.test.mjs`, `tools/m5-03-release.test.mjs`, `tools/m6-03-release.test.mjs`, `tools/m7-01-release.test.mjs`, `tools/m7-02-release.test.mjs`) |
| Serveur / Règles | Déploiement `functions` (pas de changement de `firestore.rules`) |
| Dépend de | [`T-00`](T-00-nettoyage-fixture-qa.md) à [`T-03`](T-03-partage-cadres-actions.md) (`T-04` et `T-05a/b/c` sont déjà livrés en `v2.45.0`) |

---

## À faire

### 1. Audit transversal du Tableau de liège
1. Vérifier que tous les nouveaux modules (`js/enquetes-board-model.js`, `js/enquetes-board.js`, `js/pnj-enquetes-bridge.js`, `js/pnj-graph-hulls.js`, `js/pnj-graph-analysis.js`) figurent dans `ASSETS_LOCAUX` de `sw.js`.
2. Vérifier qu’aucun module partagé avec `app/index.html` (`js/enquetes-board*.js`, `js/enquetes-workspace.js`) ne génère d’attribut `style="..."` ni de `<style>` (CSP `style-src 'self'`) ni d’URL distante `https://` dans les balises `<image>`/`<img>` sous `layout === 'mobile'`.
3. Vérifier qu’aucune couleur littérale (`#...`, `rgb`, `rgba`) n’apparaît dans les nouveaux fichiers `.js`, et que tous les nouveaux jetons `--enq-board-*` (posés sur `.enq-workspace` et surchargés sur `[data-theme="parchment"] .enq-workspace`) et classes `.pnj-*` sont bien définis pour les deux thèmes.
4. Vérifier qu’aucun fichier de test ou fixture (`tools/fixtures/enquetes-qa-data.js` inclus) ne contient de nom réel du scénario ou d’adresse de joueur (`00-CONVENTIONS.md` § 8).

### 2. Alignement de version (`v2.46.0` → `v2.47.0`)
Relire la version courante dans `js/layout.js` avant de commencer : elle vaut `v2.46.0` (aussi dans `sw.js`, `app/index.html` et `CHANGELOG.md`). Si une autre livraison s’est intercalée entre-temps, prendre la prochaine mineure libre à la place de `v2.47.0` :
1. Mettre à jour `APP_VERSION = 'v2.47.0'` dans :
   - `js/layout.js`
   - `sw.js`
   - `app/index.html` (`<meta name="app-version" content="v2.47.0">`)
2. Ajouter l’entrée datée `## [2.47.0] - <YYYY-MM-DD>` en tête de `CHANGELOG.md` (en français). Elle n’annonce **que** le Tableau de liège, sous une seule rubrique « Enquêtes » : tableau collaboratif (groupe / vue perso), cadres nommés, miniatures et portraits conservés pendant les mises à jour, actions rapides (post-it, relier deux cartes), plein écran et clavier. **Ne rien dire des PNJs** : dossiers d’enquête liés, confort MJ, enveloppes, analyse réseau et liaison rapide sont déjà dans `[2.45.0]`.
3. Mettre à jour les assertions de version dans les 7 tests de cohérence de livraison (`tools/fiche-bureau-release.test.mjs`, `tools/m3-04-release.test.mjs`, `tools/m4-05-brouillons.test.mjs`, `tools/m5-03-release.test.mjs`, `tools/m6-03-release.test.mjs`, `tools/m7-01-release.test.mjs`, `tools/m7-02-release.test.mjs`).

### 3. Recette locale (fixtures + émulateurs)
Démarrer `node tools/dev-server.mjs` (`http://localhost:8000/`) et inspecter avec console navigateur ouverte (0 erreur JS, 0 violation CSP) :
- `tools/fixtures/enquetes-qa.html` (sombre + `?theme=parchment`, `?role=mj` + `?role=joueur`, bureau + `?layout=mobile` à 375 px) : Tableau de liège, miniatures, cadres nommés, bascule « Tableau du groupe » / « Ma vue perso », conservation du zoom/drag après mise à jour temps réel, post-it rapide, relier deux cartes, plein écran, clavier (Tab / Flèches / Entrée / Échap).

### 4. Ordre de mise en production & contrôle post-déploiement (uniquement sur validation du MJ)
1. **Déployer les Cloud Functions en premier** (les nouveaux clients utilisent les dispositions partagées et `frames`) :
   ```powershell
   node node_modules/firebase-tools/lib/bin/firebase.js deploy --project campagne-wrpg --only functions --non-interactive
   ```
2. Publier ensuite sur `master` (`git push`) pour mettre à jour GitHub Pages.
3. **Vérification contrôlée en production** (App Check actif sur `ethoril.github.io`) :
   - `enquetes.html` et `app/#/enquetes/<id>` (mobile) : onglet/dialogue « Tableau des liens », sauvegarde collaborative, 0 violation CSP ;
   - `pnjs.html` : **rien de nouveau à vérifier ici**. Ses contrôles (badges « Secret MJ », notes privées MJ repliées, filtre par enquête, « Enveloppes », `+ − Recentrer`, filtres de relations, voisinage, plus court chemin, liaison en 2 clics) relèvent des briefs `T-04` et `T-05a/b/c`, déjà livrés, et se vérifient dès maintenant (README § 1), pas à cette clôture.
   - **Plan de retour arrière** : en cas d’anomalie critique côté front, `git revert` des commits statiques (les Cloud Functions rétrocompatibles n’ont pas besoin d’être rétrogradées).

---

## Tests & contrôles finaux

- [ ] `npm run check` vert.
- [ ] `npm run lint` vert (0 erreur, 0 avertissement).
- [ ] `npm run test:enquetes` vert.
- [ ] `npm run test:enquetes:emulator` vert.
- [ ] `git log -1 --format='%an <%ae> | %cn <%ce>'` égal à `Ethoril <ethoril@users.noreply.github.com> | Ethoril <ethoril@users.noreply.github.com>`.

---

## Commit

```text
release: v2.47.0 - tableau de liège d'enquêtes collaboratif
```

Adapter le numéro de version au numéro réel retenu au § 2 (prochaine mineure libre) avant de valider ce message.
