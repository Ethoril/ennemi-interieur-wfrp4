# Refonte de l'outil Enquête côté joueur — inventaire, maquette et consignes pour T-01 / T-03

Rédigé le 12/12/2026, à partir de la v2.46.0 (dossier `E:\Projet Warhammer Ennemi Intérieur\ennemi-interieur-wfrp4`).
Aucun code de production modifié. Rien poussé ni publié.

Maquette (6 écrans téléphone, cliquables) : https://claude.ai/artifact/CgN8JZeu3G4k6DP3TzzYnh

---

## 1. Ce que le joueur a devant lui aujourd'hui

Sources lues : `enquetes.html`, `js/enquetes-workspace.js` (tous les libellés extraits), `js/enquetes-menu.js`,
les captures de recette `docs/briefs/enquetes-ui/recette/*.png` et le brief `E-06-note-rapide.md`.

**Écrans** : liste (onglets Dossiers / Pièces / Carnet, recherche, filtres Ouvertes / En pause / Résolues / Archivées,
liste déroulante « Toutes les enquêtes ») → dossier (onglets Pièces / PNJ / Chronologie / Mes notes sur mobile ;
Dossier / Tableau des liens sur ordinateur) → pièce (fichiers, transcription, annotations, « Liée à ») → éditeurs.
Plus une colonne « Mon carnet » sur ordinateur et un bouton flottant « ✎ Note rapide » sur mobile.

**Actions, regroupées par intention** (libellés exacts du code) :

| Intention du joueur | Libellés différents aujourd'hui |
|---|---|
| Écrire quelque chose | Note rapide · Noter · Nouvelle note · Noter dans mon carnet · Annoter · Ajouter une note |
| Relier deux choses | Relier un objet · + Relier · Relier · Ajouter une relation · Ajouter un lien · Relier à ce dossier |
| Ajouter un document | Ajouter une pièce · Verser une pièce · Verser une pièce ou une photo · Nouveau document · Ajouter des fichiers |
| Montrer au groupe | Publier dans le groupe · Partager une copie · Publier |
| Ranger / gérer | Ordonner les pièces · Enregistrer ma disposition · Exporter · Exporter cet espace · Voir l'historique · Mettre en corbeille · Corbeille |

Menus « ⋯ » : un par dossier, pièce, annotation, lien, relation, événement et note. La capture de recette
`05-mobile-piece-actions.png` en montre **6 sur un seul écran**, plus 5 boutons d'action en bas.

## 2. Ce qui crée la confusion

1. **Un même geste porte jusqu'à six noms.** Le joueur ne peut pas deviner que « Noter », « Note rapide » et
   « Nouvelle note » font presque la même chose, ni en quoi « + Relier » diffère d'« Ajouter une relation ».
2. **La note rapide est privée sans que ce soit évident.** Elle va dans « mon carnet » (zone `user:`), le groupe ne la
   voit pas. Le joueur croit partager un indice ; les autres ne voient rien. Les puces « Relier à » pré-cochées
   ressemblent à des étiquettes, pas à des choix.
3. **Trop de boutons au même niveau.** Aucun bouton ne domine : le joueur ne sait pas par où commencer.
4. **Vocabulaire de greffier.** Pièce, verser, dossier, non classées, audience, disposition, contribution.
5. **Deux vues qui se recouvrent.** Pièces / Carnet / Mes notes / Non classées montrent en partie les mêmes notes.
6. **Le bureau et le mobile n'ont pas les mêmes onglets ni les mêmes libellés** (« Noter » sur mobile,
   « Noter dans mon carnet » sur ordinateur, « Tableau des liens » en onglet d'un côté et dans un menu de l'autre).

## 3. La proposition (maquette)

Cinq règles :
1. **Un seul bouton d'action par écran : « ＋ Ajouter ».** Il ouvre trois choix expliqués : Écrire une note,
   Ajouter une photo, Relier deux éléments.
2. **Chaque bouton dit ce qu'il fera** : « Enregistrer et montrer au groupe », « Relier ces deux éléments ».
   Une phrase de résumé avant de valider (« Lettre au sceau noir *va avec* Le conseiller »).
3. **Trois sortes de choses seulement** : Documents (donnés par le MJ), Notes (écrites par nous), Personnes.
4. **Toujours dire qui verra** : « Tout le groupe » ou « Moi seul » (cadenas), choisi au moment d'écrire.
5. **Le reste dans un seul « ⋯ » en haut** : historique, exporter, corbeille, ordre, nouvelle enquête.

Écrans : 1 Mes enquêtes · 2 Une enquête (Liste / Tableau, filtres Tout / Documents / Notes / Personnes) ·
3 Ajouter · 4 Écrire une note · 5 Relier · 6 Tableau du groupe.

Vocabulaire proposé : enquête (au lieu de dossier), document (au lieu de pièce), note, personne, relier, montrer au groupe.
Les nuances de relation (Appuie, Contredit, Complète, Renvoie à) deviennent une option « Comment ? » facultative.

## 4. Consignes pour T-01 et T-03 (pour ne pas les refaire)

**T-01** : rien à changer. Le brief dit déjà « aucun changement d'interface visuelle ». Garder le serveur, les règles,
la garde `layoutRecord` et le bundle d3 tels quels : la refonte en aura besoin.

**T-03** : garder toute la logique, réduire l'interface au strict nécessaire.
- **À garder entier (c'est la valeur durable)** : `resolveBoardDisposition`, `sanitizeBoardPositions`, la gestion
  des conflits `aborted` / `already-exists`, le modèle des cadres (`frames`), `cardsInsideFrame`, le calcul de
  l'audience la plus restrictive, et leurs tests.
- **Tests sur le modèle, pas sur les libellés** : écrire les tests d'acceptation sur les fonctions pures et sur les
  appels `save` / `addLink`, pas sur des textes de boutons ni des sélecteurs CSS de la barre d'outils. Sinon la
  refonte devra réécrire les tests.
- **« ＋ Post-it »** : ne pas créer de nouvelle boîte de dialogue. Appeler une seule fonction d'ouverture de note
  (par exemple `openNoteComposer({ contexte, position })`) qui réutilise le circuit de la note rapide. La refonte
  remplacera seulement l'intérieur de cette fonction.
- **« Relier deux cartes »** : même principe, un seul point d'entrée (par exemple `openLinkComposer(a, b)`) qui
  reçoit l'audience déjà calculée. Ne pas soigner la boîte de choix : elle sera refaite (écran 5).
- **Sélecteur Groupe / Ma vue perso** : défaut « Tableau du groupe » pour les joueurs ; un simple bouton à deux
  états suffit, sans habillage.
- **Cadres** : création, renommage et redimensionnement sur ordinateur seulement. Sur téléphone, afficher les cadres
  sans outil d'édition.
- **Pas de finition visuelle** de la barre du tableau (icônes, thème parchemin des nouveaux boutons) au-delà du
  lisible : elle sera refaite.
- **Message de conflit en mots simples**, par exemple : « Quelqu'un a déplacé le tableau en même temps que toi. »
  Boutons : « Voir sa version » / « Garder mes déplacements ».

Validé par David le 12/12/2026 : ces consignes sont reportées dans le brief T-03 (§ 4 et tests), fichier modifié sur le PC, non commité.

## 5. Ce qui n'est pas fait / à vérifier

- Non vérifié : laquelle des deux interfaces les joueurs ont utilisée en séance, la page `enquetes.html`
  (affichage mobile du même code) ou l'appli `app/` (`js/mobile/views/enquete-*.js`, plus ancienne). La refonte
  devrait n'en garder qu'une.
- Non vérifié : l'état d'avancement exact de T-01, T-02 et T-03 dans git (la console de l'appareil ne démarrait pas).
- Pas de recette avec des joueurs : la maquette est à montrer à un ou deux joueurs avant tout code.

## 6. Décisions pour David

1. ~~Note visible du groupe par défaut ?~~ **Oui (David, 12/12/2026).**
2. ~~Nuances de relation ?~~ **Option facultative « Comment ? », « Va avec » par défaut (David, 12/12/2026).**
3. ~~Annotations sur image ?~~ **Joueurs aussi, rangées dans le menu ⋯ (David, 12/12/2026).**
4. ~~Reporter les consignes dans T-03 ?~~ **Oui (David, 12/12/2026), fait.**
