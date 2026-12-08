# T-00 — Assainissement de la fixture QA Enquêtes (`enquetes-qa-data.js`)

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) (§ 8) et [`README.md`](README.md). Ce court brief nettoie les noms de personnages, de lieux et d’intrigues issus du scénario dans `tools/fixtures/enquetes-qa-data.js` avant d’enrichir la fixture dans les lots suivants, afin qu’aucun brief ultérieur ne propage de données réelles de campagne dans ce dépôt public.

| | |
|---|---|
| Objectif | Remplacer tous les noms propres et éléments d’intrigue de la campagne dans `tools/fixtures/enquetes-qa-data.js` par des exemples 100 % génériques |
| Fichiers | `tools/fixtures/enquetes-qa-data.js`, tests existants référençant ces libellés si besoin (`tools/enquetes-ui-recette.test.mjs`, etc.) |
| Serveur / Règles | Non |
| Dépend de | — |

---

## À faire

1. Inspecter `tools/fixtures/enquetes-qa-data.js` et remplacer chaque nom de faction, de personnage, de ville ou d’événement tiré du scénario publié (ex. noms propres et lieux de la campagne) par des libellés génériques et neutres (ex. *« Affaire du Quai »*, *« Héritage contesté »*, *« Sous les voûtes du port »*, *« Marchand suspect »*, *« Conseiller municipal »*, *« Veille de la foire »*).
2. Conserver exactement la même structure d’identifiants (`affaire`, `heritage`, `egouts`, `secret`, `lettre`, `registre`, `plan`, `temoin`, `hypothese`, `nonclassee`, `marchand`, `conseiller`, `evenement`, `filature`, `a1`, `a2`, `l1`…`l6`, `appui`) et les mêmes combinaisons de zones/états afin de préserver la couverture QA existante.
3. Vérifier si un test dans `tools/` asserte l’un des anciens libellés texte ; le cas échéant, mettre à jour ses assertions en cohérence avec les nouveaux libellés génériques.

> **Note historique Git** : ce brief nettoie l’état courant du dépôt. L’éventuelle réécriture de l’historique antérieur reste une décision explicite du MJ (`00-CONVENTIONS.md` § 8 et § 10) et ne doit **jamais** être tentée dans ce brief.

---

## Recette

- [ ] Aucun nom de PNJ, de faction, de lieu ou d’intrigue de la campagne ne subsiste dans `tools/fixtures/enquetes-qa-data.js`.
- [ ] `npm run check`, `npm run lint` et `npm run test:enquetes` verts.
- [ ] `http://localhost:8000/tools/fixtures/enquetes-qa.html` s’affiche normalement (sombre + `?theme=parchment`, bureau + `?layout=mobile`), console vierge.

---

## Commit

```text
chore(enquetes): anonymiser la fixture de recette locale
```
