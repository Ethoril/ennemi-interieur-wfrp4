# H-04 — Clôture du Lot 3 : contraste WCAG AA automatisé, recette CSP mobile, déploiement & version mineure

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) (§ 6 et § 7) et [`README.md`](README.md). Ce brief vérifie l’accessibilité (avec un test automatisé des ratios de contraste WCAG AA), la CSP mobile, le précache des polices/styles/modules, déploie les Cloud Functions, et aligne la version de publication vers la **prochaine version mineure libre** (`v2.X.0`).

| | |
|---|---|
| Objectif | Valider l’ensemble du Lot 3 (Handouts Warhammer & Pictogrammes), prouver objectivement les contrastes WCAG AA, contrôler CSP/précache et bumper vers la prochaine mineure libre (`v2.X.0`) |
| Fichiers | **nouveau** `tools/enquetes-ui-handout-contrast.test.mjs` ; modifiés `css/enquetes-handouts.css` / `css/theme-parchment.css` *(ajustements de contraste éventuels)*, `js/layout.js`, `sw.js`, `app/index.html`, `CHANGELOG.md`, tests de version (`tools/fiche-bureau-release.test.mjs`, `tools/m3-04-release.test.mjs`, `tools/m4-05-brouillons.test.mjs`, `tools/m5-03-release.test.mjs`, `tools/m6-03-release.test.mjs`, `tools/m7-01-release.test.mjs`, `tools/m7-02-release.test.mjs`) |
| Serveur / Règles | Déploiement `functions` (pour `domain.mjs` mis à jour en `H-01`) |
| Dépend de | [`H-01`](H-01-polices-icones-domaine-handouts.md), [`H-02`](H-02-moteur-rendu-handouts.md), [`H-03`](H-03-editeur-apercu-integration-mur.md) |

---

## À faire

### 1. Audit transversal & test automatisé de contraste WCAG AA (`tools/enquetes-ui-handout-contrast.test.mjs`)
1. Créer `tools/enquetes-ui-handout-contrast.test.mjs` (inclus automatiquement par `tools/enquetes-ui-*.test.mjs`) qui lit les jetons hexadécimaux `--handout-*` dans `css/enquetes-handouts.css` et `css/theme-parchment.css`, calcule les luminances relatives WCAG 2.1 et vérifie automatiquement pour **chacun des 5 gabarits** (`parchemin`, `lettre`, `gazette`, `edit`, `carnet`) et leurs tampons, dans **les deux thèmes** (`dark` et `parchment`) :
   - ratio de contraste ≥ **4,5:1** pour le texte courant ;
   - ratio de contraste ≥ **3,0:1** pour les grands titres et cachets.
   Ajuster les jetons `--handout-*` si un couple passe sous le seuil.
2. Vérifier que tous les nouveaux assets (`fonts/*.woff2`, `css/enquetes-handouts.css`, `js/enquetes-icons.js`, `js/enquetes-handout.js`) figurent dans `ASSETS_LOCAUX` de `sw.js`.
3. Vérifier `node tools/sync-enquetes-domain.mjs --check`, `tools/l4-00-sceau-polices.test.mjs` et l’absence totale de `style="..."` ou d’appel externe Google Fonts dans `app/index.html`, `enquetes.html`, `tools/fixtures/enquetes-qa.html` et `js/enquetes-*`.

### 2. Alignement de version (prochaine mineure libre `v2.X.0`)
Lire la version courante dans `js/layout.js` et prendre la **prochaine version mineure libre** (`v2.X.0`, sans jamais reculer le numéro quel que soit l’ordre d’exécution des lots) :
1. Mettre à jour `APP_VERSION = 'v2.X.0'` dans `js/layout.js`, `sw.js` et `app/index.html`.
2. Ajouter l’entrée datée `## [2.X.0] - <YYYY-MM-DD>` dans `CHANGELOG.md` (Enquêtes — 5 habillages Handout Warhammer pour les pièces texte, tampons, signature, aperçu en direct, bascule Texte brut, pictogrammes vectoriels de catégories).
3. Mettre à jour les assertions de version dans les 7 tests de livraison (`tools/fiche-bureau-release.test.mjs`, `tools/m3-04-release.test.mjs`, `tools/m4-05-brouillons.test.mjs`, `tools/m5-03-release.test.mjs`, `tools/m6-03-release.test.mjs`, `tools/m7-01-release.test.mjs`, `tools/m7-02-release.test.mjs`).

### 3. Recette locale (fixture)
Sur `node tools/dev-server.mjs` :
- `tools/fixtures/enquetes-qa.html` (les 5 gabarits + bascule « Texte brut », sombre + `?theme=parchment`, bureau + `?layout=mobile` à 375 px) : vérifier polices, diacritiques (`œ`, `Œ`, `« »`, `äöüß`), colonnes `gazette`, console vierge et 0 requête vers `fonts.googleapis` / `fonts.gstatic`.
- `enquetes.html` et `app/index.html` (bouton de thème + largeur 375 px dans les outils du navigateur) : 0 violation CSP, 0 requête Google Fonts.

### 4. Déploiement Firebase & contrôle en production (uniquement sur validation du MJ)
1. **Déployer les Cloud Functions en premier** (le serveur accepte alors `gabarit`, `tampon` et `signature` sur `documents`) :
   ```powershell
   node node_modules/firebase-tools/lib/bin/firebase.js deploy --project campagne-wrpg --only functions --non-interactive
   ```
2. Publier ensuite sur `master` (`git push`).
3. **Vérification contrôlée en production (`ethoril.github.io`)** : créer/modifier une pièce de test sur bureau (`enquetes.html`) et mobile (`app/#/enquetes`), basculer « Texte brut », vérifier les deux thèmes et l’absence de violation CSP.
   - **Plan de retour arrière** : `git revert` des commits front (les 3 champs facultatifs dans `domain.mjs` sont 100 % rétrocompatibles).

---

## Tests & contrôles finaux

- [ ] `npm run check` vert (incluant `tools/enquetes-handout-domain.test.mjs` et `tools/enquetes-ui-handout-contrast.test.mjs`).
- [ ] `npm run lint` vert.
- [ ] `npm run test:enquetes` vert.
- [ ] `npm run test:enquetes:emulator` vert.
- [ ] `git log -1 --format='%an <%ae> | %cn <%ce>'` égal à `Ethoril <ethoril@users.noreply.github.com> | Ethoril <ethoril@users.noreply.github.com>`.

---

## Commit

```text
release: v2.X.0 - habillages handouts Warhammer et pictogrammes d'enquêtes
```
