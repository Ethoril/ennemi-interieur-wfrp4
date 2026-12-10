# T-00 — Assainissement de la fixture QA Enquêtes (`enquetes-qa-data.js`)

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) (§ 8) et [`README.md`](README.md). Ce court brief nettoie les noms de personnages, de lieux et d’intrigues issus du scénario dans `tools/fixtures/enquetes-qa-data.js` avant d’enrichir la fixture dans les lots suivants, afin qu’aucun brief ultérieur ne propage de données réelles de campagne dans ce dépôt public.

| | |
|---|---|
| Objectif | Remplacer tous les noms propres et éléments d’intrigue de la campagne dans `tools/fixtures/enquetes-qa-data.js` par des exemples 100 % génériques |
| Fichiers | `tools/fixtures/enquetes-qa-data.js` ; les 5 tests qui citent ses libellés (`tools/enquetes-ui-dossier.test.mjs`, `tools/enquetes-ui-mobile.test.mjs`, `tools/enquetes-ui-quick-note.test.mjs`, `tools/enquetes-ui-rail.test.mjs`, `tools/enquetes-ui-recette.test.mjs`) ; et, pour le nom codé en dur par le commit `20f3cea` : `js/enquetes-workspace.js`, l’image ajoutée dans `img/`, `sw.js`, `tools/enquetes-ui-dossier.test.mjs`, et les 5 maquettes `docs/briefs/enquetes-ui/maquettes/0{1,2,3,4,6}-*.html` (le même nom y figure en texte) |
| Serveur / Règles | Non |
| Dépend de | — |

---

## À faire

1. Inspecter `tools/fixtures/enquetes-qa-data.js` et remplacer chaque nom de faction, de personnage, de ville ou d’événement tiré du scénario publié (ex. noms propres et lieux de la campagne) par des libellés génériques et neutres (ex. *« Affaire du Quai »*, *« Héritage contesté »*, *« Sous les voûtes du port »*, *« Marchand suspect »*, *« Conseiller municipal »*, *« Veille de la foire »*).
2. Conserver exactement la même structure d’identifiants (`affaire`, `heritage`, `egouts`, `secret`, `lettre`, `registre`, `plan`, `temoin`, `hypothese`, `nonclassee`, `marchand`, `conseiller`, `evenement`, `filature`, `a1`, `a2`, `l1`…`l6`, `appui`) et les mêmes combinaisons de zones/états afin de préserver la couverture QA existante.
3. **Adapter les tests qui assertent les anciens libellés.** Ils sont connus, ne pas les rechercher au hasard. Les renvois ci-dessous sont des fichier:ligne (le dépôt est public : ne pas recopier les libellés dans ce brief ni dans les messages de commit). Le libellé à remplacer est le titre ou le nom de la fixture correspondante dans `tools/fixtures/enquetes-qa-data.js` (lignes 3-5, 8, 11, 16 et 21-22 environ) :

   | Test | Lignes concernées | Ce qui est cité |
   |---|---|---|
   | `tools/enquetes-ui-dossier.test.mjs` | `:13` | titre d’un dossier (clic sur le bouton du dossier) |
   | `tools/enquetes-ui-mobile.test.mjs` | `:7` | titre du dossier principal |
   | `tools/enquetes-ui-quick-note.test.mjs` | `:18` | nom d’un PNJ (clic dans le dialogue de liaison) |
   | `tools/enquetes-ui-rail.test.mjs` | `:7` à `:13` | titres de deux dossiers (filtres par état, retour à la liste) et titre d’une note du carnet |
   | `tools/enquetes-ui-recette.test.mjs` | `:76` et `:77` | texte saisi dans la recherche mobile et valeur restaurée ensuite |

   Chaque test doit citer le même libellé générique que la fixture (idéalement via une constante exportée par la fixture plutôt qu’une chaîne recopiée). Relancer `node --test` sur ces 5 fichiers, puis `npm run test:enquetes`.

4. **Nom de faction codé en dur par le commit `20f3cea`** (`00-CONVENTIONS.md` § 8, aucun nom du scénario dans le code, les tests ni les noms de fichiers). Ce nom est le titre d’un dossier du scénario, utilisé pour afficher une illustration de couverture sur la carte du dossier dans le graphe. Il apparaît à 5 endroits, à désigner et corriger sans le recopier :
   - `js/enquetes-workspace.js:7-11` : table `DOSSIER_COVERS` (deux variantes du titre associées à une image) ; `js/enquetes-workspace.js:11` : `dossierCoverUrl`, qui compare `fold(record.titre)` à cette table ; utilisée en `js/enquetes-workspace.js:595` dans `showGraph` ;
   - l’image ajoutée dans `img/` par `20f3cea` : son **nom de fichier** contient le nom de la faction ;
   - `sw.js:168` : entrée de précache qui reprend ce nom de fichier ;
   - `tools/enquetes-ui-dossier.test.mjs:50-55` : le test, dont le **titre** cite la faction et dont le chemin de fichier cite le nom de l’image ;
   - `docs/briefs/enquetes-ui/maquettes/01-bureau-dossier.html`, `02-bureau-piece.html`, `03-mobile-liste.html`, `04-mobile-dossier.html` et `06-mobile-note-rapide.html` : le nom y figure en texte (8 occurrences au total ; `05-mobile-piece.html` n’en contient pas). Même fuite au sens de `00-CONVENTIONS.md` § 8.

   À faire :
   1. **Image : supprimer (décision du MJ du 10/12/2026).** Son seul usage est la table `DOSSIER_COVERS`, retirée à l’étape 2. `git rm` de l’image dans `img/` **et** retrait de l’entrée `sw.js:168`. Pas de renommage ni de rattachement par donnée stockée.
   2. Supprimer la table titre → image (`DOSSIER_COVERS`) et le rattachement par titre : ils codent un nom du scénario et font disparaître l’image dès qu’on renomme le dossier. Si `fold` n’est plus utilisé par `dossierCoverUrl`, il reste utilisé ailleurs dans `js/enquetes-workspace.js:253` (garder l’import). Dans `showGraph`, retirer l’appel de couverture (ligne 595). Le repli du graphe actuel est un disque de couleur `--enq-wax` avec les initiales (`js/enquetes-workspace.js:576` et `:585`) ; il n’y a pas de cachet de cire dessiné (la carte « Enquête » de [`T-02b`](T-02b-moteur-svg-tableau-liege.md) en crée un).
   3. Retirer le test `tools/enquetes-ui-dossier.test.mjs:50-55` (il vérifie que l’image existe et qu’elle est précachée, or elle est supprimée). Le test de portrait PNJ du même fichier (`renderCast`, portrait chargé depuis `imagePath`) ne change pas.
   4. **Rattachement futur de l’illustration (hors de ce brief)** : si le MJ veut garder une illustration de dossier, elle doit venir d’une **donnée stockée choisie par le MJ** (par exemple un champ de couverture ou un fichier joint dans Storage), pas du titre. Cela touche le domaine et le serveur : à traiter dans un brief séparé. [`T-02b`](T-02b-moteur-svg-tableau-liege.md) (carte « Enquête ») n’affiche aucune couverture en attendant.
   5. `tools/fixtures/contributions-qa.js:17` (facultatif) : cette ligne contient le nom d’une fête du scénario dans le champ `source` ; la neutraliser de la même façon (et mettre à jour le test éventuel qui l’assert).
   6. **Maquettes** : dans les 5 fichiers `docs/briefs/enquetes-ui/maquettes/` ci-dessus, remplacer le nom de la faction par le libellé générique choisi pour le dossier correspondant dans la fixture (même libellé que dans les tests). Ne changer rien d’autre dans ces fichiers.

   Le fichier image garde l’ancien nom dans l’historique Git, et le dépôt est probablement déjà public (`origin/master` = `6905e8b`) : la réécriture de l’historique reste une décision du MJ, voir la note ci-dessous.

> **Note historique Git** : ce brief nettoie l’état courant du dépôt. L’éventuelle réécriture de l’historique antérieur reste une décision explicite du MJ (`00-CONVENTIONS.md` § 8 et § 10) et ne doit **jamais** être tentée dans ce brief.

---

## Recette

- [ ] Aucun nom de PNJ, de faction, de lieu ou d’intrigue de la campagne ne subsiste dans `tools/fixtures/enquetes-qa-data.js`.
- [ ] Les 5 tests listés au § 3 passent avec les libellés génériques.
- [ ] Le nom de faction de `20f3cea` ne subsiste ni dans `js/enquetes-workspace.js`, ni dans un nom de fichier de `img/`, ni dans `sw.js`, ni dans `tools/enquetes-ui-dossier.test.mjs`, ni dans les 5 maquettes `docs/briefs/enquetes-ui/maquettes/`. Contrôle : chercher dans tout le dépôt (y compris `docs/`), hors `.git`, le nom de la faction et celui de l’ancien fichier image ; zéro résultat.
- [ ] `npm run check`, `npm run lint` et `npm run test:enquetes` verts.
- [ ] `http://localhost:8000/tools/fixtures/enquetes-qa.html` s’affiche normalement (sombre + `?theme=parchment`, bureau + `?layout=mobile`), console vierge.

---

## Commit

```text
chore(enquetes): anonymiser la fixture de recette locale
```
