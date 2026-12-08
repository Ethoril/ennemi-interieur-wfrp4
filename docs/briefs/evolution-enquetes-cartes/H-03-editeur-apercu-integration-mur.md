# H-03 — Éditeur avec aperçu en direct & reflet sur les fiches dossier et le Tableau de liège

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) et [`README.md`](README.md). Ce brief ajoute le choix du gabarit/tampon/signature dans l’éditeur de document avec prévisualisation en temps réel, et affiche les pictogrammes de catégorie ainsi que les indices visuels de gabarit dans le dossier (et sur le Tableau de liège si [`T-02b`](T-02b-moteur-svg-tableau-liege.md) est déjà livré).

| | |
|---|---|
| Objectif | Permettre au MJ et aux joueurs de choisir un gabarit Handout avec aperçu en direct lors de la rédaction, et enrichir les cartes du dossier (et du Tableau de liège si présent) avec les pictogrammes et styles de gabarit |
| Fichiers | `js/enquetes-workspace.js`, `js/enquetes-board-model.js` *(si T-02a/b livré)*, `js/enquetes-board.js` *(si T-02b livré)*, `css/enquetes-workspace.css`, `css/enquetes-handouts.css`, `css/theme-parchment.css`, `tools/enquetes-ui-handout.test.mjs`, `tools/fixtures/enquetes-qa-data.js` |
| Serveur / Règles | Non |
| Dépend de | [`H-02`](H-02-moteur-rendu-handouts.md) *(et [`T-02b`](T-02b-moteur-svg-tableau-liege.md) uniquement pour la section 3)* |

---

## À faire

### 1. Éditeur de document avec aperçu en direct (`js/enquetes-workspace.js`)
1. Dans `editableBody(r)`, étendre la liste de champs de `documents` pour inclure `'gabarit'`, `'tampon'`, `'signature'`.
2. Dans `openEditor(...)`, lorsque `type === 'documents'` :
   - initialiser par défaut `body.gabarit ||= ''`, `body.tampon ||= ''`, `body.signature ||= ''` ;
   - ajouter les trois contrôles accessibles après `provenance` :
     - `Gabarit visuel` (`<select>` depuis `HANDOUT_TEMPLATE_LABELS`) ;
     - `Tampon / sceau` (`<select>` depuis `HANDOUT_STAMP_LABELS`) ;
     - `Signature` (`<input type="text" maxlength="120">` avec placeholder *« Signature ou titre officiel (optionnel) »*) ;
   - ajouter un bloc `<details class="enq-handout-preview">` (ouvert dès qu’un gabarit non vide est choisi ou sur clic utilisateur) contenant le rendu live de `renderHandoutSheet({ documentRef: d, record: collect(), textView, rawMode: false })` ;
   - mettre à jour cet aperçu à chaque événement `input` / `change` du formulaire (sans perdre le focus ni perturber le brouillon local `client.saveDraft`).
3. Vérifier que les brouillons locaux (`saveDraft` / `readDraft`) conservent et restaurent bien `gabarit`, `tampon` et `signature`.

### 2. Pictogrammes et repères visuels dans le dossier (`renderPieces` dans `js/enquetes-workspace.js`)
Dans `renderPieces(r, viewToken)` :
- dans `.enq-slip-top`, ajouter le pictogramme SVG de catégorie renvoyé par `createCategoryIcon(d, doc.categorie)` à côté du libellé de catégorie ;
- si `doc.gabarit` est non vide, ajouter la classe `.enq-slip--handout-${doc.gabarit}` sur la fiche `.enq-slip` pour donner un repère discret dans `css/enquetes-handouts.css` (ex. filet double sur `edit`, réglure légère sur `carnet`, filet de colonne sur `gazette`, bordure cire sur `lettre` — en gardant la lisibilité du titre et de la miniature).

### 3. Reflet sur le Tableau de liège (`js/enquetes-board-model.js`, `js/enquetes-board.js` — si `T-02b` livré)
1. Dans `buildBoardModel` (`js/enquetes-board-model.js`), exposer `gabarit` et `tampon` sur les nœuds `documents`.
2. Dans `js/enquetes-board.js` :
   - insérer le pictogramme SVG `createCategoryIcon(documentRef, node.categorie)` dans l’en-tête de chaque carte `documents` du Tableau de liège ;
   - ajouter la classe `.enq-board-node--gabarit-${node.gabarit}` sur le `<g>` des cartes concernées et styliser sobrement les contours/en-têtes dans `css/enquetes-workspace.css` / `css/theme-parchment.css`.
*(Si le Lot 3 est exécuté avant le Lot 1, ignorer cette section 3 dans ce brief et l’inclure directement lors de `T-02b`.)*

### 4. Fixture de démonstration (`tools/fixtures/enquetes-qa-data.js`)
Ajouter ou enrichir dans `tools/fixtures/enquetes-qa-data.js` (déjà nettoyée en `T-00`) des pièces d’exemple 100 % génériques illustrant plusieurs gabarits (`lettre`, `gazette`, `edit`, `carnet`) afin de pouvoir contrôler toute la chaîne dans `tools/fixtures/enquetes-qa.html` (sans aucune donnée de la vraie campagne).

---

## Pièges à éviter

- **L’aperçu en direct ne doit jamais relancer de sauvegarde réseau** à chaque frappe sur un document (seul le type `'notes'` dispose de la sauvegarde automatique débouncée 700 ms dans `openEditor` — ne pas la déclencher pour `'documents'`, uniquement `persist()` du brouillon local et rafraîchissement de l’aperçu).
- **Conserver l’absence totale d’attribut `style=`** dans `.enq-handout-preview`, `.enq-slip` et `.enq-board-node`.
- **Rester compatible avec `tools/lib/enquetes-test-dom.mjs`** (`createCategoryIcon` utilise `createElementNS`).

---

## Tests

Étendre `tools/enquetes-ui-handout.test.mjs` :
- Ouverture de l’éditeur d’un document → présence des champs `Gabarit visuel`, `Tampon / sceau`, `Signature`, mise à jour de `.enq-handout-preview` au changement de gabarit et enregistrement complet dans `client.save` (avec conservation dans le brouillon local).
- Présence des pictogrammes SVG de catégorie dans `.enq-slip` (dossier) et, si `T-02b` est présent, dans les cartes `documents` du Tableau de liège (`createEnqueteBoard`).

---

## Recette

- [ ] `npm run check`, `npm run lint`, `npm run test:enquetes` verts.
- [ ] Sur `tools/fixtures/enquetes-qa.html` (sombre + `?theme=parchment`, bureau + `?layout=mobile` 375 px) :
  - Créer/modifier un document → changer le gabarit / tampon / signature → voir l’aperçu se mettre à jour en direct → enregistrer → voir la pièce mise en forme et la fiche du dossier avec pictogramme (et le Tableau de liège si livré).

---

## Commit

```text
feat(enquetes): ajouter l'aperçu handout en direct et les repères sur le dossier
```
