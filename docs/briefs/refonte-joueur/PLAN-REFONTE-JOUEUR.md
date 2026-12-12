# Plan — refonte de l'outil Enquête côté joueur

Rédigé le 12/12/2026. Point de départ : `master` en v2.47.0. Branche de travail : `claude/project-thread-6ndnhd`.
Maquette validée (6 écrans) : https://claude.ai/artifact/CgN8JZeu3G4k6DP3TzzYnh — analyse : `REFONTE-ENQUETE-JOUEUR.md` (même dossier).

## Ce qu'on garde, ce qu'on change

- **Une seule interface à refaire.** L'appli mobile (`app/`, `js/mobile/app.js` ligne 516) et la page `enquetes.html`
  appellent toutes deux `createEnqueteWorkspaceView` (`js/enquetes-workspace.js`), en `layout:'mobile'` ou `'desktop'`.
  La question ouverte du § 5 de l'analyse est donc close : les joueurs ont vu ce même code.
- **Logique intouchée** : `js/data/enquetes-domain.js`, `js/enquetes-runtime.js`, `js/enquetes-board-model.js`,
  `functions/`, `firestore.rules`, `storage.rules`. Aucun changement de données ni de règles serveur.
- **Change** : `js/enquetes-workspace.js`, `js/enquetes-board.js` (barre et textes seulement), `js/enquetes-menu.js`,
  `css/enquetes-workspace.css`, un nouveau module de libellés, les tests d'interface `tools/enquetes-ui-*.test.mjs`.
- **Tests** : les tests de données (appels `save`, `addLink`, zones, brouillons) restent tels quels ; seuls les
  sélecteurs par libellé sont mis à jour (ancien libellé → nouveau, intention gardée). Les nouveaux tests
  d'acceptation sont écrits avant le code et doivent échouer sur `master`.

## Correspondances retenues (décisions de David, 12/12/2026)

| Maquette | Ce que fait le code |
|---|---|
| Note « Tout le groupe » (par défaut) | document commun d'origine `contribution`, même circuit que « Partager une copie » |
| Note « Moi seul » | note en zone `user:<uid>`, circuit actuel de la note rapide (brouillon hors ligne gardé) |
| « Elle parle de » | liens créés comme aujourd'hui par la note rapide |
| Relier, « Comment ? » Va avec | lien simple ; entre deux documents (lien simple refusé par le serveur) : voir question 1 |
| Confirme / Contredit | relation `Appuie` / `Contredit` |
| Ajouter une photo | « Verser une pièce » côté joueur (document `contribution` + fichier) |
| Annotations d'image | dans le menu ⋯ du document |
| Cadres du tableau | titre posé dans le coin en haut à gauche du cadre |

## Lots

Chaque lot : consigne en fichier, tests d'acceptation écrits d'abord (rouge vu sur `master`), code, `npm run test:enquetes`,
`npm run lint`, `npm run check` verts, `git diff --stat` limité à la liste des fichiers du lot, relecture par un sous-agent Sonnet.

| Lot | Contenu | Qui | Fichiers |
|---|---|---|---|
| R-1 Vocabulaire | Module `js/enquetes-libelles.js` : tous les textes joueur en un seul endroit (enquête, document, note, personne, relier, montrer au groupe). Test de couverture exhaustif : aucun ancien libellé (pièce, verser, dossier, carnet, note rapide, publier…) ne reste dans le rendu joueur. | Mistral | libellés, workspace, board, tests |
| R-2 Mes enquêtes | Écran 1 : En cours / Terminées, « N nouveautés », compteurs documents · notes · personnes, l'enquête perso « Mes soupçons » (ex-carnet), un seul ⋯ en haut (historique, exporter, corbeille, nouvelle enquête). | Mistral | workspace, css, tests |
| R-3 Une enquête | Écran 2 : Liste / Tableau, filtres Tout / Documents / Notes / Personnes, carte avec bandeau « auteur · qui voit », un seul bouton « ＋ Ajouter à cette enquête » ; le reste (dont annotations) dans ⋯. Le bouton flottant « Note rapide » disparaît. | Claude (Sonnet) | workspace, menu, css, tests |
| R-4 Ajouter et Écrire une note | Écrans 3 et 4 : feuille à trois choix expliqués ; note avec « Qui peut la lire ? » (groupe par défaut), « Elle parle de », bouton qui dit ce qu'il fait (« Enregistrer et montrer au groupe » / « Enregistrer pour moi seul »). Remplace l'intérieur de `openNoteComposer`. | Claude (Opus) : touche le circuit d'enregistrement | workspace, css, tests |
| R-5 Relier | Écran 5 : Ceci / Avec (recherche) / Comment ? (facultatif) et phrase résumé avant validation. Remplace l'intérieur de `openLinkComposer`. | Mistral | workspace, board, css, tests |
| R-6 Tableau | Écran 6 : bandeau « Tableau du groupe : tout le monde voit le même », « ＋ Ajouter au tableau », aide « Touche une carte… », cadres titrés au coin haut gauche. | Mistral | board, css, tests |
| R-7 Bureau et clôture | Mêmes mots et même bouton unique sur ordinateur (3 colonnes gardées) ; outils MJ dans ⋯ ; recette navigateur (375 px et bureau, joueur et MJ, sombre et parchemin) ; relecture Sonnet finale ; version et notes. | Claude | tous, CHANGELOG |

Ordre : R-1 d'abord (les autres s'appuient sur les libellés), puis R-2 → R-6 l'un après l'autre (même fichier
`enquetes-workspace.js`, donc jamais deux lots en parallèle), puis R-7.

Fusion dans `master` et push : seulement après la recette et le feu vert de David.

## Décisions de David (12/12/2026, 17 h 15)

Accord écrit pour toute la chaîne R-1 → R-7 (fusion et push toujours soumis à feu vert).
1. « Va avec » entre deux documents = relation `Complète` ; ailleurs, lien simple. Serveur inchangé.
2. Le MJ garde ses outils : mêmes mots que les joueurs, ses outils en plus dans ⋯.
3. Ordinateur : mêmes mots et même bouton unique, 3 colonnes gardées.

## Avancement

R-1, R-2 faits ; R-3 et R-4 faits ensemble (trop liés pour être séparés). Suite : `PASSATION-REFONTE-JOUEUR.md`.
