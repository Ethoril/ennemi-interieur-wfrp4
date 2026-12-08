# H-02 — Moteur de rendu des 5 gabarits « Handout Warhammer » et bascule « Texte brut »

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) et [`README.md`](README.md). Ce brief crée le moteur visuel des aides de jeu immersives dans `.enq-piece-sheet` (bureau et mobile, 2 thèmes, zéro attribut `style=`, avec bascule accessible vers la lecture standard).

| | |
|---|---|
| Objectif | Mettre en forme les pièces d’enquête textuelles selon 5 gabarits Warhammer + tampons + signature, avec option d’accessibilité « Texte brut » |
| Fichiers | **nouveaux** `js/enquetes-handout.js`, `css/enquetes-handouts.css`, `tools/enquetes-ui-handout.test.mjs` ; modifiés `enquetes.html`, `app/index.html`, `tools/fixtures/enquetes-qa.html`, `js/enquetes-workspace.js`, `css/theme-parchment.css`, `sw.js` |
| Serveur / Règles | Non |
| Dépend de | [`H-01`](H-01-polices-icones-domaine-handouts.md) |

---

## À faire

### 1. Moteur de rendu DOM pur (`js/enquetes-handout.js`)
Exporter les métadonnées lisibles et la fonction de rendu :
- `HANDOUT_TEMPLATE_LABELS` :
  - `''` → `'Document standard'`
  - `'parchemin'` → `'Parchemin ancien'`
  - `'lettre'` → `'Lettre manuscrite'`
  - `'gazette'` → `'Gazette impériale'`
  - `'edit'` → `'Édit officiel'`
  - `'carnet'` → `'Page de carnet'`
- `HANDOUT_STAMP_LABELS` :
  - `''` → `'Aucun tampon'`
  - `'sceau-cire'` → `'Sceau de cire'`
  - `'confidentiel'` → `'Confidentiel'`
  - `'brise'` → `'Sceau brisé'`
  - `'archive'` → `'Archivé'`
- `renderHandoutSheet({ documentRef, record, textView, rawMode = false })` :
  - Si `rawMode === true` ou `!record?.gabarit`, retourne simplement `textView(record?.texte || '')` sans habillage décoratif.
  - Sinon, construit un `<div class="enq-handout enq-handout--<gabarit>">` uniquement via `createElement` + `textContent` (**zéro `innerHTML`**, **zéro attribut `style=`**) :
    - **En-tête décoratif selon le gabarit** :
      - `gazette` : bandeau *provenance / catégorie* + ornement typographique / filet double (sans inventer de texte absent du document : utiliser `record.provenance`, `record.titre` ou le libellé générique `'Feuille d’avis'`) ;
      - `edit` : ornement `⚜` + mention provenance si renseignée ;
      - `lettre` : ligne de date/provenance alignée à droite si renseignée ;
      - `parchemin` / `carnet` : en-tête sobre adapté.
    - **Corps Markdown sûr** : insère `textView(record.texte || '')` à l’intérieur de `.enq-handout-body` (toutes les balises Markdown sûres `h2-h4`, `strong`, `em`, `blockquote`, `ul`, `a` restent prises en charge).
    - **Pied de pièce** :
      - `record.signature` dans `<p class="enq-handout-signature">` si non vide ;
      - `record.tampon` dans `<div class="enq-handout-stamp enq-handout-stamp--<tampon>" aria-label="Tampon : ...">` si non vide (`sceau-cire` avec cachet stylisé en CSS, ou tampon encadré légèrement incliné avec texte explicite `CONFIDENTIEL`, `SCEAU BRISÉ`, `ARCHIVÉ`).

### 2. Feuille de styles des gabarits (`css/enquetes-handouts.css` + `css/theme-parchment.css`)
1. **CRITIQUE — Ordre de chargement et spécificité parchemin** :
   - `css/enquetes-handouts.css` est chargée **après** `css/theme-parchment.css` dans `app/index.html`, `enquetes.html` et `enquetes-qa.html`.
   - Poser les jetons `--handout-*` de base (thème sombre) sur **`.enq-handout`** (ou `.enq-workspace`) — **jamais sur `:root`** avec une surcharge de même spécificité — et poser les surcharges thème clair sur **`[data-theme="parchment"] .enq-handout`** (spécificité strictement supérieure, même schéma que `[data-theme="parchment"] .enq-workspace` dans `css/theme-parchment.css`).
   - Vérifier le **contraste WCAG AA (≥ 4,5:1 texte courant, ≥ 3:1 grands titres)** entre chaque fond de gabarit et son encre dans les deux thèmes :
     - **`parchemin`** : fond parchemin chaud (`--handout-parchment-bg`), encadrement fin double filet, police `'IM Fell English', 'Crimson Text', serif`, lettrine soignée sur le premier paragraphe.
     - **`lettre`** : papier ivoire doux (`--handout-letter-bg`), police `'Caveat', 'Crimson Text', cursive`, corps confortable (`font-size: 1.25rem; line-height: 1.55`), signature alignée à droite.
     - **`gazette`** : papier journal vieilli (`--handout-gazette-bg`), filets horizontaux épais/fins, titres en `'UnifrakturMaguntia', 'Cinzel', serif`, corps en `'IM Fell English', serif`, disposition **2 colonnes sur bureau** (`@media (min-width: 900px) { column-count: 2; column-gap: 24px; column-rule: 1px solid ...; }`) et **1 colonne sur mobile** (les titres `h2/h3` font `column-span: all`).
     - **`edit`** : cadre solennel à double bordure (`--handout-edit-bg`, `--enq-wax`), titres `'UnifrakturMaguntia', 'Cinzel', serif`, corps `'IM Fell English', serif`.
     - **`carnet`** : papier ligné en pur CSS via `repeating-linear-gradient(to bottom, ...)` + filet vertical de marge gauche, police `'Caveat', cursive`, taille lisible.
2. Tampons : rotations douces en CSS (`transform: rotate(-7deg)`), annulées sous `@media (prefers-reduced-motion: reduce)`.
3. Charger `css/enquetes-handouts.css` dans `enquetes.html`, `app/index.html` (`../css/enquetes-handouts.css`) et `tools/fixtures/enquetes-qa.html` (`../../css/enquetes-handouts.css`) avant le rendu workspace, et ajouter `'./js/enquetes-handout.js'` et `'./css/enquetes-handouts.css'` dans `ASSETS_LOCAUX` de `sw.js`.

### 3. Intégration dans la visionneuse de pièce (`renderPiece` dans `js/enquetes-workspace.js`)
Dans `renderPiece(r, viewToken)` :
- Lire la préférence locale de lisibilité (`readRawHandoutPref()`, clé `localStorage` `'wfrp-enq-handout-raw'`, avec garde `try/catch` si stockage indisponible).
- Lorsque `r.gabarit` est renseigné (même si le document possède aussi des images ou un PDF joints, car le texte/transcription vit dans `.enq-piece-sheet`), remplacer `sheet.append(textView(r.texte))` par `sheet.append(renderHandoutSheet({ documentRef: d, record: r, textView, rawMode }))` et ajouter la classe `'enq-piece-sheet--handout'` si `!rawMode`.
- Ajouter un bouton toggle discret dans l’en-tête ou la barre d’actions de `.enq-piece-sheet` (visible uniquement quand `r.gabarit` est non vide) : **« Texte brut »** (`aria-pressed="true|false"`), qui bascule immédiatement entre le gabarit immersif et le texte standard `Crimson Text` à fort contraste.

---

## Pièges à éviter

- **CSP stricte mobile** : aucun attribut `style="..."` ni `<style>` injecté depuis `js/enquetes-handout.js` ; les réglures du carnet et les tampons sont 100 % en CSS dans `css/enquetes-handouts.css`.
- **Lisibilité de `Caveat` et `UnifrakturMaguntia`** : ne jamais utiliser `UnifrakturMaguntia` pour les longs paragraphes (uniquement les titres d’en-tête / gazette) et garder un `font-size` généreux pour `Caveat` ; la bascule **« Texte brut »** garantit l’accessibilité pour tous les joueurs.
- **Ne pas casser `tools/enquetes-ui-piece.test.mjs`** : quand `r.gabarit` est absent ou vide, `.enq-piece-sheet` conserve exactement son rendu actuel.

---

## Tests

Dans `tools/enquetes-ui-handout.test.mjs` (inclus automatiquement par `tools/enquetes-ui-*.test.mjs`) :
- Rendu de chacun des 5 gabarits (`parchemin`, `lettre`, `gazette`, `edit`, `carnet`) : classe `.enq-handout--<gabarit>`, présence de la signature et des 4 types de tampons.
- Bascule `rawMode: true` : restitue uniquement le `textView` brut sans conteneur `.enq-handout`.
- Vérification d’absence totale d’attribut `style` dans l’arbre DOM généré.
- Vérification que `renderPiece` dans `js/enquetes-workspace.js` affiche le bouton « Texte brut » uniquement pour un document ayant un `gabarit`, et persiste/bascule correctement.

---

## Recette

- [ ] `npm run check`, `npm run lint`, `npm run test:enquetes` verts.
- [ ] Sur `http://localhost:8000/tools/fixtures/enquetes-qa.html` (bureau + `?layout=mobile`, sombre + `?theme=parchment`) :
  - Inspecter une pièce avec chacun des 5 gabarits + tampons + signature, vérifier que le thème parchemin prend bien le dessus et que la `gazette` bascule de 2 colonnes à 1 colonne à 375 px.
  - Cliquer sur « Texte brut » → la transcription passe instantanément en typographie standard.

---

## Commit

```text
feat(enquetes): afficher les gabarits handouts Warhammer sur les pièces texte
```
