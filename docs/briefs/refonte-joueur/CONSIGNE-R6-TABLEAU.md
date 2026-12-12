# Consigne R-6 — Tableau (refonte Enquête joueur)

## But
Appliquer l'écran 6 de la maquette à la barre et aux textes du tableau, sans toucher au moteur de dessin.

## À lire
- `docs/briefs/refonte-joueur/REFONTE-ENQUETE-JOUEUR.md` (écran 6), `PLAN-REFONTE-JOUEUR.md`, `PASSATION-REFONTE-JOUEUR.md` (point 3).
- `js/enquetes-board.js` (barre, textes, `onQuickNote`), dans `js/enquetes-workspace.js` les appels `createEnqueteBoard`, `openAddSheet`, `openNoteComposer`, `openLinkComposer`.
- Tests existants `tools/enquetes-ui-board.test.mjs`, `tools/enquetes-ui-r3-enquete.test.mjs` (style à suivre).

## Comportement attendu
- Bandeau « Tableau du groupe : tout le monde voit le même » quand la vue active est la vue commune (zone `commun`) ; rien de tel sur une vue perso.
- Bouton « ＋ Ajouter au tableau » à la place de « ＋ Note » : il ouvre la feuille `openAddSheet` (mêmes trois choix) ; une note écrite depuis là est placée à la position choisie (comme `onQuickNote` aujourd'hui) et reste privée par défaut sur une vue perso (`visibilite:'moi'`).
- Aide « Touche une carte pour l'ouvrir. Appui long pour la déplacer. » (mobile) ; garder une aide équivalente au clavier/souris sur ordinateur si elle existe déjà.
- Titre des cadres au coin haut gauche (CSS seulement).
- Sur l'onglet Tableau, un seul bouton principal : la barre « ＋ Ajouter à cette enquête » et le bouton du tableau ne doivent pas coexister comme deux boutons principaux.

## Méthode
1. Écrire d'abord `tools/enquetes-ui-r6-tableau.test.mjs` couvrant chaque point (sauf le CSS) ; voir le rouge.
2. Coder. Adapter les tests qui cherchent « ＋ Note » en gardant l'intention ; commenter chaque adaptation.
3. Casser une fois l'effet testé, voir le rouge, remettre.

## Fichiers modifiables (liste fermée)
js/enquetes-board.js, js/enquetes-workspace.js (appel du tableau seulement), css/enquetes-board.css ou css/enquetes-workspace.css, tools/enquetes-ui-r6-tableau.test.mjs (nouveau), tests existants qui citent « ＋ Note ».

## Interdits
Pas de commit, pas de `git stash`, pas de `git add`. Ni serveur ni règles Firestore. Never change a business rule to pass a test ; n'affaiblis jamais un test existant.

## Commande de fin
`npm run test:enquetes && npm run lint && npm run check` (si `node_modules` manque dans ton worktree, crée une jonction vers celui du dépôt principal : `cmd /c mklink /J node_modules "E:\Projet Warhammer Ennemi Intérieur\ennemi-interieur-wfrp4\node_modules"`, et ne l'ajoute jamais à git).

## Rapport (moins de 25 lignes, en français)
Résultat des trois commandes, fichiers modifiés, ce que la mutation a montré, points non faits ou douteux, chemin du worktree.
