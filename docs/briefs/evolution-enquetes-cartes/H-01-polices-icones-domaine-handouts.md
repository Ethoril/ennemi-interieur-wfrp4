# H-01 — Polices OFL auto-hébergées, pictogrammes SVG & schéma de gabarits `documents`

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) et [`README.md`](README.md). Ce brief prépare les ressources typographiques compatibles avec la CSP stricte mobile (`app/index.html`), crée les pictogrammes vectoriels de catégories, et ajoute les champs facultatifs `gabarit`, `tampon` et `signature` sur les documents côté domaine.

| | |
|---|---|
| Objectif | Auto-héberger les polices de handouts, fournir les icônes SVG de catégories et étendre rétrocompatibilitairement le schéma `documents` |
| Fichiers | **nouveaux** `fonts/im-fell-english-latin-400.woff2`, `fonts/im-fell-english-latin-400-italic.woff2`, `fonts/unifraktur-maguntia-latin.woff2`, `fonts/caveat-latin.woff2`, `fonts/OFL-IMFellEnglish.txt`, `fonts/OFL-UnifrakturMaguntia.txt`, `fonts/OFL-Caveat.txt`, `js/enquetes-icons.js`, `tools/enquetes-handout-domain.test.mjs` ; modifiés `css/fonts.css`, `enquetes.html`, `tools/fixtures/enquetes-qa.html`, `functions/src/enquetes/domain.mjs`, `js/data/enquetes-domain.js` *(généré)*, `functions/test/enquetes-service.test.mjs`, `tools/l4-00-sceau-polices.test.mjs`, `sw.js`, `package.json` |
| Serveur / Règles | Oui (`functions/src/enquetes/domain.mjs`) |
| Dépend de | [`T-00`](T-00-nettoyage-fixture-qa.md) *(ou [`T-06`](T-06-cloture-lot-tableau.md) si exécuté après le Lot 1)* |

---

## À faire

### 1. Polices auto-hébergées (`fonts/` + `css/fonts.css` + `enquetes.html` + `enquetes-qa.html`)
La CSP stricte de `app/index.html` interdit Google Fonts (`font-src` hérite de `'self'`). Toute police de handout doit donc vivre localement en `.woff2` :
1. Récupérer les fichiers `.woff2` déjà sous-ensemblés (ex. via Google Fonts ou les paquets Fontsource `@fontsource/im-fell-english`, `@fontsource/unifrakturmaguntia`, `@fontsource/caveat` — aucun outil de sous-ensemble à ajouter aux `devDependencies` du dépôt) et leurs licences SIL OFL 1.1 dans `fonts/` :
   - `fonts/im-fell-english-latin-400.woff2` + `fonts/im-fell-english-latin-400-italic.woff2` + `fonts/OFL-IMFellEnglish.txt` (*IM Fell English*, imprimerie ancienne) ;
   - `fonts/unifraktur-maguntia-latin.woff2` + `fonts/OFL-UnifrakturMaguntia.txt` (*UnifrakturMaguntia*, titres gothiques pour gazettes et édits) ;
   - `fonts/caveat-latin.woff2` + `fonts/OFL-Caveat.txt` (*Caveat*, manuscrite lisible pour lettres et carnets).
   - Vérifier que chaque fichier commence par l’en-tête binaire `wOF2`, mesurer et documenter le poids total ajouté (viser ~150 Ko ; jusqu’à ~220 Ko acceptable si `latin-ext` est requis pour couvrir `œ`/`Œ`).
2. Déclarer les 4 `@font-face` dans `css/fonts.css` (avec `font-display: swap;` et le `unicode-range` latin étendu déjà utilisé pour `Cinzel` et `Crimson Text`).
3. Dans `enquetes.html` et `tools/fixtures/enquetes-qa.html` :
   - charger `<link rel="stylesheet" href="css/fonts.css">` (`../../css/fonts.css` dans la fixture) avant `css/base.css` ;
   - **retirer** les balises `<link>` Google Fonts (`fonts.googleapis.com` / `fonts.gstatic.com`) afin d’éviter toute double déclaration `@font-face` pour `Cinzel` et `Crimson Text` et de rendre les pages 100 % auto-hébergées et hors-ligne. *(Note : dans `css/fonts.css`, `Crimson Text` 600 sert déjà volontairement les textes en 700 sans gras synthétique, comme sur `app/index.html`.)*
4. Ajouter les 4 `.woff2` et `'./js/enquetes-icons.js'` dans `ASSETS_LOCAUX` de `sw.js`.
5. **Test existant `tools/l4-00-sceau-polices.test.mjs`** : mettre à jour le test des polices auto-hébergées (qui vérifie par `assert.deepEqual` la liste exacte des fichiers de `css/fonts.css` et le nombre de `font-display: swap;`) pour inclure les nouvelles polices, leurs licences `OFL-*.txt` et leur présence dans `sw.js`.

### 2. Pictogrammes SVG vectoriels (`js/enquetes-icons.js`)
Exporter `createCategoryIcon(documentRef, kind, { size = 16, className = 'enq-cat-icon' } = {})` :
- Construit un `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">` via `documentRef.createElementNS('http://www.w3.org/2000/svg', ...)` (**zéro `innerHTML`**, **zéro couleur littérale**, uniquement `fill="none"`, `stroke="currentColor"`, `stroke-width="1.8"`, `stroke-linecap="round"`, `stroke-linejoin="round"`).
- Couvre toutes les catégories de pièces (`Lettre`, `Témoignage`, `Carte`, `Illustration`, `Rapport`, `Autre`) et les types d’entités (`enquetes`, `pnjs`, `notes`, `lieu`), avec repli propre sur une icône document par défaut.
- Si `documentRef?.createElementNS` est absent, retourne `null`.

### 3. Extension rétrocompatible du schéma `documents` (`functions/src/enquetes/domain.mjs`)
1. Définir et exporter les constantes fermées dans `functions/src/enquetes/domain.mjs` :
   ```js
   export const HANDOUT_TEMPLATES = Object.freeze(['', 'parchemin', 'lettre', 'gazette', 'edit', 'carnet']);
   export const HANDOUT_STAMPS = Object.freeze(['', 'sceau-cire', 'confidentiel', 'brise', 'archive']);
   ```
2. Étendre `extras.documents` dans `normalizeRecord` pour ajouter `'gabarit'`, `'tampon'`, `'signature'` (tous facultatifs).
3. Dans `normalizeRecord('documents', input)` :
   - valider `gabarit` dans `HANDOUT_TEMPLATES` si présent ;
   - valider `tampon` dans `HANDOUT_STAMPS` si présent ;
   - valider `signature` via `text(input.signature, 120, false)` si présent.
4. Exécuter `node tools/sync-enquetes-domain.mjs` pour mettre à jour `js/data/enquetes-domain.js`.

---

## Pièges à éviter

- **Ne jamais charger Google Fonts pour les polices de handouts dans `app/index.html`** : seules les `.woff2` locales dans `fonts/` passent la CSP mobile.
- **Vérifier concrètement le jeu de caractères latin étendu** lors de la récupération des `.woff2` : les caractères français (`é`, `è`, `ê`, `à`, `ù`, `ç`, `œ`, `Œ`, `«`, `»`) et allemands (`ä`, `ö`, `ü`, `ß`) doivent être présents dans les glyphes (vérifier visuellement sur une phrase neutre de contrôle : *« Œil d’ambre, Straße, cœur, çà et là, Übung »*).
- **Rétrocompatibilité totale** : un document existant sans `gabarit`, `tampon` ni `signature` doit rester 100 % valide à la lecture, à la modification et à la cascade.
- **Enregistrement explicite du test dans `package.json`** : `tools/enquetes-handout-domain.test.mjs` n’est **pas** couvert par le motif `tools/enquetes-ui-*.test.mjs` ! L’ajouter explicitement aux scripts `check` et `test:enquetes` de `package.json`.

---

## Tests

1. **`functions/test/enquetes-service.test.mjs`** & **`tools/enquetes-handout-domain.test.mjs`** :
   - Validation `gabarit` (`parchemin`, `lettre`, `gazette`, `edit`, `carnet`, `''`), `tampon` (`sceau-cire`, `confidentiel`, `brise`, `archive`, `''`) et `signature` (trim + borne 120 car.).
   - Rejet d’un `gabarit` ou `tampon` inconnu, rejet sur un type autre que `documents` (ex. `notes` ou `enquetes`).
   - Conservation des documents sans ces champs.
   - `createCategoryIcon` : vérification du SVG produit sur toutes les catégories, absence de couleur littérale et de `innerHTML`.
2. **`tools/l4-00-sceau-polices.test.mjs`** : vérifie que toutes les polices de `css/fonts.css` ont l’en-tête `wOF2`, leur licence `fonts/OFL-*.txt` et leur entrée dans `sw.js`.

---

## Recette

- [ ] `node tools/sync-enquetes-domain.mjs --check` vert.
- [ ] `npm run check`, `npm run lint`, `npm run test:enquetes` verts (incluant `tools/enquetes-handout-domain.test.mjs`).
- [ ] `tools/l4-00-sceau-polices.test.mjs` vert.

---

## Commit

```text
feat(enquetes): ajouter les polices locales, pictogrammes SVG et gabarits de documents
```
