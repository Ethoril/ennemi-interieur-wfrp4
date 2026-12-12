# Consigne R-5 — « Relier » (refonte Enquête joueur)

## But
Remplacer l'intérieur de `openLinkEditor` et `openLinkComposer` (js/enquetes-workspace.js et, si l'appel vient de là, js/enquetes-board.js) par une seule boîte `enq-link-composer` conforme à l'écran 5 de la maquette.

## À lire
- `docs/briefs/refonte-joueur/REFONTE-ENQUETE-JOUEUR.md` (écran 5), `PLAN-REFONTE-JOUEUR.md`, `PASSATION-REFONTE-JOUEUR.md` (point 2 de « Reste à faire »).
- `js/enquetes-workspace.js` (`openLinkEditor`, `openLinkComposer`, `openNoteComposer` comme modèle de boîte), `js/enquetes-libelles.js`, les tests `tools/enquetes-ui-*.test.mjs` et les tests tableau qui citent « T-03 §3 », « revue 2 », « revue 3 ».

## Comportement attendu
- « 1 · Ceci » : élément de départ, bouton « Changer ».
- « 2 · Avec » : recherche + liste ; mêmes compatibilités que l'actuel `openLinkEditor`, plus document + document.
- « 3 · Comment ? (facultatif) » : Va avec (défaut) / Confirme / Contredit. Phrase résumé « « A » va avec « B » » (le verbe suit le choix).
- Bouton « Relier ces deux éléments » inactif tant que B n'est pas choisi.
- Enregistrement : deux documents → relation (`Va avec` = `Complète`, `Confirme` = `Appuie`, `Contredit` = `Contredit`), zone `mostRestrictiveZone`. Sinon lien simple (`addLink`), zone donnée par le tableau ou la plus restrictive ; si le choix est Confirme ou Contredit, le lien simple porte ce mot en rôle.
- Paires impossibles (personne+personne, note+note, enquête+enquête) : message « Ces deux cartes ne peuvent pas être reliées directement. », rien n'est créé.
- Accessibilité : boîte modale avec titre, focus rendu à l'élément d'origine (`restoreFocus`), tout texte venu des données passe par `esc()`.

## Méthode
1. Écrire d'abord `tools/enquetes-ui-r5-relier.test.mjs` (même style que `tools/enquetes-ui-r3-enquete.test.mjs`) couvrant chaque point ci-dessus ; le lancer, voir le rouge.
2. Coder. Adapter les tests tableau « T-03 §3 », « revue 2 », « revue 3 » en gardant l'intention (relation sémantique pour deux documents, audience restrictive, rien créé pour une paire impossible) ; commenter chaque adaptation dans le test.
3. Casser volontairement l'effet testé une fois (ex. lien créé pour une paire impossible), voir le test rougir, remettre.

## Fichiers modifiables (liste fermée)
js/enquetes-workspace.js, js/enquetes-board.js, js/enquetes-libelles.js, css/ des enquêtes si un style manque (dire lequel), tools/enquetes-ui-r5-relier.test.mjs (nouveau), les tests tableau cités, package.json seulement pour ajouter le nouveau test à `test:enquetes` si la liste y est explicite.

## Interdits
Pas de commit, pas de `git stash`, pas de `git add`. Ne touche ni aux règles Firestore ni au serveur. Never change a business rule to pass a test ; n'affaiblis jamais un test existant.

## Commande de fin
`npm run test:enquetes && npm run lint && npm run check`

## Rapport (moins de 25 lignes, en français)
Résultat des trois commandes (nombre de tests), fichiers modifiés, ce que la mutation a montré, points non faits ou douteux.
