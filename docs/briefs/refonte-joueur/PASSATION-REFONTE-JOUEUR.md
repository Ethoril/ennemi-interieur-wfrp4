# Passation — refonte de l'outil Enquête côté joueur

Mise à jour : 12/12/2026 au soir (Paris). Rien n'est poussé ni fusionné.
Branche : `claude/project-thread-6ndnhd` (part de `master` v2.47.0). Plan et décisions : `PLAN-REFONTE-JOUEUR.md` (même dossier).
Accord écrit de David pour toute la chaîne R-1 → R-7 ; fusion et push : feu vert de David après recette.

## Fait (tests d'acceptation écrits avant le code, rouge vu, puis mutation vérifiée)

| Lot | Commit | Test d'acceptation |
|---|---|---|
| R-1 vocabulaire | `a124039` | `tools/enquetes-ui-vocabulaire.test.mjs` (analyse syntaxique de tous les libellés + tous les écrans joueur/MJ, mobile/bureau) |
| R-2 « Mes enquêtes » | `2afc2f5` | `tools/enquetes-ui-r2-liste.test.mjs` |
| R-3 + R-4 une enquête, « ＋ Ajouter », « Écrire une note » (faits ensemble, très liés) | `b201b5f` | `tools/enquetes-ui-r3-enquete.test.mjs`, `tools/enquetes-ui-quick-note.test.mjs` (réécrit pour le compositeur, mêmes garanties) |

`npm run test:enquetes` 231/231, `npm run lint` et `npm run check` verts au commit `b201b5f`.
Les anciens tests qui cherchaient des libellés ou des écrans disparus ont été adaptés, intention gardée (chaque adaptation est commentée dans le test).

Points de code utiles :
- `js/enquetes-view-model.js` : `sorteDe` (une note du groupe = document `contribution` sans fichier), `resumeEnquete`, `countNouveautes`.
- `js/enquetes-workspace.js` : `renderList` (R-2), `renderDossier` / `renderItems` / `itemCard` / `openAddSheet` (R-3), `openNoteComposer` (R-4, seul chemin d'écriture d'une note, aussi appelé par le tableau), `restoreFocus` (retrouve un bouton redessiné par son libellé).
- Visites retenues en local : clé `wfrp-enq-vu:<uid>:<id enquête>`.

## Reste à faire

1. **Relecture indépendante de R-1 → R-4** par un sous-agent Sonnet (`verifier`, contexte neuf, worktree) : code et fidélité à la maquette ; ne jamais affaiblir un test.
2. **R-5 Relier** (maquette écran 5) — remplacer l'intérieur de `openLinkEditor` et `openLinkComposer` par une seule boîte `enq-link-composer` :
   « 1 · Ceci » (élément de départ, bouton « Changer »), « 2 · Avec » (recherche + liste, compatibilités de `openLinkEditor`, plus document+document),
   « 3 · Comment ? (facultatif) » Va avec (défaut) / Confirme / Contredit, phrase résumé « « A » va avec « B » », bouton « Relier ces deux éléments » inactif tant que B n'est pas choisi.
   Enregistrement : deux documents → relation (`Va avec` = `Complète`, `Confirme` = `Appuie`, `Contredit` = `Contredit`), zone `mostRestrictiveZone` ;
   sinon lien simple (`addLink`), zone donnée par le tableau ou la plus restrictive. Paires impossibles (personne+personne, note+note, enquête+enquête) : message « Ces deux cartes ne peuvent pas être reliées directement. », rien n'est créé.
   Les tests tableau « T-03 §3 », « revue 2 » et « revue 3 » vérifient l'ancienne liste à 4 natures : les adapter (intention : relation sémantique pour deux documents, audience restrictive, rien créé pour une paire impossible).
   Question ouverte pour David (voir plus bas) : Confirme / Contredit entre un document et une personne.
3. **R-6 Tableau** (écran 6) : bandeau « Tableau du groupe : tout le monde voit le même », bouton « ＋ Ajouter au tableau » à la place de « ＋ Note » (ouvre `openAddSheet` ou directement le compositeur à la position choisie), aide « Touche une carte pour l'ouvrir. Appui long pour la déplacer. », titre des cadres au coin haut gauche. Fichier `js/enquetes-board.js` (barre et textes seulement).
4. **R-7 Ordinateur, recette, clôture** : vérifier la colonne de gauche et la colonne « Mes notes » sur ordinateur (même vocabulaire, un seul bouton principal par colonne) ; recette dans le navigateur intégré avec la fixture `tools/fixtures/enquetes-qa.html` (joueur et MJ, sombre et parchemin, 375 px et bureau) ; vérifier que `js/enquetes-libelles.js` n'a pas besoin d'entrer dans la liste du service worker (`sw.js`) ; relecture Sonnet finale ; version (`node tools/bump-version.mjs` si présent, sinon comme v2.47.0) et notes de version.

## Questions pour David (à grouper dans une carte)

1. Une note montrée au groupe affiche « NOTE D'UN JOUEUR · TOUT LE GROUPE » : le serveur n'enregistre pas le nom de l'auteur (`authorName` absent). Afficher le prénom demande un petit changement serveur (hors périmètre « interface seule »). Recommandé : le faire dans un lot séparé après la refonte.
2. « Confirme » / « Contredit » entre un document et une personne (pas une relation au sens du serveur) : recommandé, l'enregistrer comme lien avec ce mot en rôle ; autre choix, ne proposer « Comment ? » qu'entre deux documents.

## Reprise

```
git -C "E:\Projet Warhammer Ennemi Intérieur\ennemi-interieur-wfrp4" switch claude/project-thread-6ndnhd
git -C "E:\Projet Warhammer Ennemi Intérieur\ennemi-interieur-wfrp4" log --oneline -6
npm run test:enquetes
```
Puis reprendre au point 1.

## Mise à jour du 12/12/2026, fin de soirée : chaîne R-1 → R-7 terminée

Commits : `5e3e03b` (3 défauts bloquants de la relecture R-1→R-4 : focus NodeList, note privée par défaut depuis « Mes notes » ou une vue perso, ancien brouillon), `e1cc2ef` R-5 Relier (+ `enquetes-libelles.js` au précache `sw.js`), `195873e` R-6 Tableau, `0e25c56` recette navigateur (titres de carte en thème sombre, bouton Relier collant), `54b0b35` focus dans la boîte Relier, `baebf59` version v2.48.0 et notes.
`npm run test:enquetes` 253/253, `lint` et `check` verts. Deux relectures Sonnet indépendantes : la seconde conforme, sans bloquant.
Recette faite dans le navigateur intégré (fixture `tools/fixtures/enquetes-qa.html`, joueur et MJ, sombre et parchemin, 375 px et 1280 px), sans erreur console.

Attend David : feu vert pour fusionner dans `master` et pousser (= mise en prod), et ses réponses aux deux questions (prénom de l'auteur d'une note ; Confirme/Contredit doc+personne, appliqué selon la recommandation).

Restes mineurs non faits (à juger) : « Partager une copie » encore dans le menu d'une note (vocabulaire cible « Montrer au groupe ») ; carte « Mes notes » au lieu de « Mes soupçons » du plan ; `markSeen` à chaque rendu (les « NOUVEAU » partent au premier rafraîchissement) ; `enquetes-libelles.js` n'est utilisé que pour les types ; boutons radio sans flèches ; « Ajouter une photo » depuis une vue perso du tableau ne place pas la carte ; règles CSS mortes `.enq-quick-*`.

## Mise à jour du 12/12/2026, nuit : note privée ↔ groupe, « Mes notes » plein

Branche `claude/project-thread-s8i699` (part de `master` v2.48.1). Rien n'est poussé ni fusionné.
- « Mes notes » est un bouton plein sur l'accueil (normal sur ordinateur quand une enquête est ouverte, pour garder un seul bouton principal).
- Choix de David (option 1) : bouton « Montrer au groupe » dans une note privée, « Garder pour moi seul » dans sa note de groupe. Le serveur ne change pas la visibilité d'une note : `moveNote` crée l'autre version (texte, liens et rôles repris ; vers un document, relation, car le serveur refuse le lien document–document), puis met l'ancienne à la corbeille après confirmation. Fusion avec la v2.48.5 : « Partager une copie au groupe » (copie, note intacte) reste dans le menu, à côté du nouveau bouton.
- Défaut trouvé par la relecture et corrigé au passage : « Écrire une note » pour le groupe depuis un document créait un lien document–document refusé par le serveur ; c'est maintenant une relation « Complète ».
- Tests : `tools/enquetes-ui-note-audience.test.mjs` ; `npm run test:enquetes` 271/271, `lint` et `check` verts.
- Non fait : pas de recette navigateur ; un échec au milieu du déplacement laisse deux versions (message clair, à mettre à la corbeille à la main).
