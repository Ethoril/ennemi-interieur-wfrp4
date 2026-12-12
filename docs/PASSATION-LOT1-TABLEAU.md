# Passation — Lot 1 « Tableau de liège » (T-00 → T-03)

Mise à jour : 12/12/2026, vers 15 h (Paris). Rien n'est poussé ni fusionné dans `master`.

## Branches (chacune part de la précédente)

| Lot | Branche (worktree `../ennemi-interieur-wfrp4-…`) | Commit | Vérification |
|---|---|---|---|
| T-00 fixture anonymisée | `glm/t00-fixture-qa` (`glm-t00`) | `19ee433` | Sonnet : conforme |
| T-01 socle serveur | `pro/t01-socle-serveur` (`pro-t01`) | `d4d9b4d` | Opus : conforme après 1 correction |
| T-02a modèle du tableau | `glm/t02a-modele-tableau` (`glm-t02a`) | `30e274f` | Sonnet : conforme, rouge vu sur A-D, 53/53 |
| T-02b moteur SVG | `pro/t02b-moteur-svg` (`pro-t02b`) | `0e372b5` | Codex a écrit, Sonnet a relu ; test de purge par `dataEpoch` ajouté (rouge vu) ; `npm run check` vert |
| T-03 groupe, cadres, actions | `glm/t03-partage-cadres-actions` (`glm-t03`) | `4d6cc7c` + cette passation | Mistral (3 passes), Sonnet a relu deux fois ; dernier écart (fusion des cadres après conflit) corrigé par Claude, rouge vu ; 192/192 enquêtes, `npm run check` vert |

`glm/t03-partage-cadres-actions` contient donc tout le lot. Le worktree `glm-t03` n'a pas de `functions/node_modules` : pour `npm run check`, relier temporairement celui de `pro-t02b` (jonction), puis la retirer.

## Choix faits pendant T-03
- Vue par défaut d'un joueur sur une enquête commune : « Tableau du groupe » (brief). Les deux tests T-01 qui figeaient la vue perso ont été déplacés vers ce comportement, intention gardée.
- Deux documents ne se relient que par une relation (Appuie, Contredit, Complète, Renvoie à) : le serveur refuse le lien simple `documents:documents`. Le § 3 du brief T-03 parle encore de « lien simple » : à corriger dans le brief.
- Cadres : titre borné à 80 caractères, 30 cadres au plus (bornes du serveur).

## Reste à faire
1. Recette navigateur de T-02b et T-03 (listes « Recette » des briefs), sur la fixture `tools/fixtures/enquetes-qa.html`.
2. Mineurs non traités, relevés en relecture : changer de vue avec des modifications non enregistrées les perd sans avertissement ; après un second conflit, seul un message d'erreur s'affiche ; un post-it dont la carte arrive après coup n'entre pas dans les déplacements à réappliquer ; la fusion après conflit peut dépasser 30 cadres.
3. T-06 clôture du lot, puis fusion dans `master` et push : feu vert de David requis.
4. En attente de David (hors lot) : noms du scénario restants (maquettes 01-06, `pnjs.html`, `fiche-catalog.json`, `tools/l4-02-mobile-pnj.test.mjs`) ; clé d'unicité non recréée à la restauration d'une disposition (T-01).

## Outils
- Compte Team déconnecté (« login reached its time limit ») ; Codex sans crédits depuis le 12/12 vers 14 h 30. Les relectures passent par des sous-agents Sonnet de l'app.
- Mistral pour T-03 : plafond affiché 4,5 + 19,2 + 7,0 USD (coût réel ≈ 1/7).

## Reprise
`git -C "E:\Projet Warhammer Ennemi Intérieur\ennemi-interieur-wfrp4-glm-t03" log --oneline -6`, puis reprendre au point 1.
