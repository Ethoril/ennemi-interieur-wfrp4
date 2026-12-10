# Revue du plan « Tableau d’enquêtes, PNJs, Cartes & Handouts » — mise à jour du 2026-12-10

Relecture indépendante, en lecture seule. Base relue : `master` = `6905e8b` (`v2.46.0`). Elle est comparée à la revue du 08/12, faite sur `9a73960` (`v2.44.4`). Commits relus : `275f9a5` (briefs consolidés), puis `4414e7c` à `6905e8b`.

Ces fichiers n’ont pas changé depuis `9a73960` : `functions/`, `firestore.rules`, `storage.rules`, `firestore.indexes.json`, `.github/`, `tools/fixtures/`, `js/data/`, `js/mobile/`, `js/maps.js`, `carte.html`, `enquetes.html`, `css/fonts.css`. Les renvois de l’ancienne revue vers ces fichiers restent exacts. Les renvois vers `js/enquetes-workspace.js`, `js/enquetes-runtime.js`, `js/pnjs.js` et `css/theme-parchment.css` ont bougé : ils sont corrigés ci-dessous.

> Ce rapport ne cite volontairement aucun nom du scénario (`00-CONVENTIONS.md` § 8). Les passages concernés sont désignés par fichier et ligne.

---

## Verdict global

**Plan prêt pour la suite, après quelques corrections de briefs.** Les 7 points bloquants du 08/12 sont tous traités dans les briefs consolidés. T-04 et T-05a/b/c sont livrés et publiés en `v2.45.0`.
Les évolutions récentes n’ajoutent aucun point bloquant de sécurité : règles, CSP et échappement sont corrects. Il reste deux problèmes de confidentialité (§ 8) : la fixture n’est toujours pas nettoyée (T-00 pas exécuté), et le commit `20f3cea` a codé en dur le nom d’une faction du scénario. T-01, T-02b, T-06 et le README sont à ajuster avant exécution.

---

## Suivi de la revue du 08/12

### Points bloquants

| Point | Statut | Preuve actuelle |
|---|---|---|
| B1 — Cascade des dispositions partagées (fuite, collision de clé) | **Résolu dans le brief.** Code pas encore modifié (T-01 non livré). | T-01 § 2.3 (clé sur `desiredZone`, l. 43-49), § 2.5 (table de décision, l. 52-65), tests A et B (l. 98-99). Code inchangé : `functions/src/enquetes/service.mjs:61` (dispositions limitées à `user:*`), boucle générique `:188-195`, `desiredZone` posé en `:109`. Petit trou restant : voir N6. |
| B2 — `showGraph` écrase le tableau du groupe | **Résolu dans le brief, mais l’extrait de code est périmé.** Aucun risque aujourd’hui. | T-01 § 3.2 (l. 72-76). Le code a renommé la variable : `layoutRecord` en `js/enquetes-workspace.js:579`, réutilisée en `:602` (bouton « Enregistrer ma disposition »). L’extrait du brief (`const layout = …`) casserait `:602`. Aujourd’hui le client ne s’abonne pas aux dispositions `commun`/`mj` (`js/enquetes-runtime.js:63` exclut `dispositions`) : l’écrasement est impossible. Voir N2. |
| B3 — Le rendu détruit le tableau à chaque instantané Firestore | **Résolu dans le brief.** Toujours vrai dans le code, et aggravé par `20f3cea`. | T-02b § 1.4 (l. 38-40), § 2.1 (l. 43-48), test de stabilité (l. 73). Code : signature globale `js/enquetes-workspace.js:121` → `renderDetail()` `:274-277` → `release()` `:35` → `graph.stop()`. Onglet graphe `:367`, dialogue mobile `:379-381`. Voir N3. |
| B4 — Épingles dont la cible passe en `user:*` | **Résolu dans les briefs.** | C-01a § 2.1 (refus de toute cible `user:*`, quelle que soit la zone, l. 59). C-01b § 1 (suppression des épingles, l. 20), test l. 43. Action « Masquer chez son auteur » toujours en `js/enquetes-workspace.js:349`, garde serveur `service.mjs:137`. |
| B5 — Client mobile sans authentification pour `commun` | **Résolu dans le brief.** | C-04 § 3.1 (l. 34-39) : `public` par `mobile-public`, `commun` par l’app par défaut chargée paresseusement, `mj` par `mobile-mj`. Code inchangé : `js/data/firebase-clients.js:300` (`createPublicMobileClient`), `:327` (`createMjMobileClient`) ; imports `js/mobile/fiche-runtime.js:2`, `js/mobile/mj-runtime.js:12`. |
| B6 — Recettes navigateur impossibles en local | **Résolu dans les briefs.** Une suite à donner pour T-04/T-05 (N4). | README § 2 « Tests et recette » (l. 89-94), fixture `carte-qa.html` en C-02a § 3, recettes T-04/T-05 séparées entre local et production. Toujours vrai dans le code : App Check réservé à la production (`js/app-check.js:3-8`), aucun `connectFirestoreEmulator` dans `js/`, paramètres `?role=`, `?theme=`, `?layout=` lus seulement par `tools/fixtures/enquetes-qa.js:6`, `:41-42`. |
| B7 — Outil de synchronisation et test d’index | **Résolu dans les briefs.** | C-01a § 1.1 (domaine sans `import`, l. 17-18), piège l. 85 (l’émulateur n’impose pas les index), C-05 § 4.2 (état `READY` en console). L’outil copie toujours octet pour octet : `tools/sync-enquetes-domain.mjs:5-8`. |

### Points importants non bloquants

| Point | Statut | Preuve actuelle |
|---|---|---|
| I1 — Positions périmées | Résolu (briefs) | Table de T-01 (l. 59, 61, 63). `sanitizeBoardPositions` en T-02a § 1.4 (l. 37-40), utilisée par T-02b (l. 37) et T-03 § 1.2 (l. 25). Code serveur inchangé : `service.mjs:29`, `:33`, `:188`. |
| I2 — Course `already-exists` et `frames` dans `editableBody` | Résolu (brief) | T-03 § 1.2-1.3 (l. 26, 31-33). `editableBody` est maintenant en `js/enquetes-workspace.js:453-457` (dispositions en `:455`). |
| I3 — Écoutes `commun` coupées par la maintenance | Résolu (briefs) | C-02a § 2.2 (l. 27-31), C-04 l. 18 et 38. Règles inchangées : `firestore.rules:672` (`enqOpen`), `:688` (`enq_control/public`). Modèle de reprise : `js/enquetes-runtime.js:87-94` (avant : 82-89). Verrou serveur : `service.mjs:154`, `:392`. |
| I4 — Sélecteur de cibles sur `carte.html` | Résolu (brief). Le « mode léger » existe maintenant. | C-03 § 2.1 (l. 30), validation des paramètres URL § 2.2 (l. 41-42). Mode léger livré par T-04 : `js/enquetes-runtime.js:40-41`, `:64`, `:80-85` ; `js/pnj-enquetes-bridge.js:4` (`BRIDGE_TYPES`), `:266-269`. |
| I5 — PNJ masqué par écriture directe | Résolu (brief). La règle reste ouverte, c’est normal (C-01b à faire). | C-01b § 2.5 (l. 31-35). `firestore.rules:424` inchangé. |
| I6 — Zone `commun` et champs stockés | Résolu (brief) | C-01a § 2.1 : schéma fermé sans e-mail (l. 49), `enqEnabled && !enqMaintenance` (l. 54). |
| I7 — Abonnements recréés à chaque rendu | Résolu (brief) | C-04 § 2.1 (l. 25-26). La signature de rendu est en `js/enquetes-workspace.js:121` (avant : 102). |
| I8 — Miniatures et portraits | Résolu (brief), **à ajuster** | T-02b l. 21 (cache `readFiles`) et l. 23 (`client.blob`). `readFiles` est en `js/enquetes-workspace.js:395-400` (avant : 376-381). `20f3cea` a ajouté `resolvePnjPortraitUrl` (`:36-48`) : T-02b doit la réutiliser. |
| I9 — Ordre des lots et numéros de version | Résolu | README l. 11-13. T-06, C-05 et H-04 visent la « prochaine mineure libre ». Seul l’exemple de T-06 (l. 23) est périmé. |
| I10 — Messages de commit en anglais | Résolu | Les 21 messages sont en français. Les commits livrés `4414e7c`, `5df24f5`, `e398927`, `38cd9f0` reprennent exactement ces messages. Identité `Ethoril <ethoril@users.noreply.github.com>` correcte sur les 10 commits relus. |
| I11 — Confidentialité de la fixture | **Toujours ouvert dans le code.** Brief T-00 créé, pas exécuté. | `tools/fixtures/enquetes-qa-data.js:3-5`, `:8`, `:11`, `:16`, `:21-22` : noms de PNJ, de faction, de ville et de fête du scénario, et des éléments d’intrigue. Tests qui citent ces libellés : `tools/enquetes-ui-dossier.test.mjs:13`, `tools/enquetes-ui-mobile.test.mjs:7`, `tools/enquetes-ui-quick-note.test.mjs:18`, `tools/enquetes-ui-rail.test.mjs:7-13`, `tools/enquetes-ui-recette.test.mjs:76-77`. La phrase de contrôle de H-01 est devenue neutre (l. 54). Nouveau cas : N1. |
| I12 — Lots trop gros | Résolu | Découpage en T-02a/b, T-05a/b/c, C-01a/b, C-02a/b. |
| I13 — Numéros de ligne périmés | Résolu pour le Lot 3. Un renvoi périmé ailleurs. | H-02 et H-03 citent des fonctions. Positions actuelles : `renderPiece` `js/enquetes-workspace.js:290`, `renderPieces` `:382-390`, `editableBody` `:453`, `openEditor` `:462`, sauvegarde auto des notes `:524` et `:535`. Ailleurs : `buildGraph` `js/pnjs.js:1763-2040`, `nodeAriaLabel` `:240`, `createRouteImage` `js/maps.js:310` (inchangé), règles `:663-672` et `:689-690` (exactes). **Périmé :** T-02b l. 54 cite `theme-parchment.css:449` ; le sélecteur `[data-theme="parchment"] .enq-workspace` est maintenant en `css/theme-parchment.css:555`. |
| I14 — Fichiers et tests mal déclarés | Résolu | T-02b liste ses tests (l. 8). H-01 inscrit son test dans `package.json` (l. 56). C-01a ajoute l’étape CI (l. 40-42). La CI (`.github/workflows/validate.yml`) ne lance toujours pas `npm run check`. |
| I15 — Hypothèses de C-02 sur `js/maps.js` | Résolu | C-02b § 1.2 (l. 21-24). C-02a § 2.1 (`{ sdk, client }`, l. 24-25). Code inchangé : `js/maps.js:84-91` (`circleMarker` et `bindTooltip`), `startDrawing` `:138`, `stopDrawing` `:149`, `deactivateMeasure` `:160` ; `js/data/pnjs-repository.js:274`. |
| I16 — Jetons CSS des nouvelles feuilles | Résolu | README l. 72, T-02b § 3.1, H-02 § 2.1, C-02b § 2.1. Ordre de chargement inchangé : `app/index.html:16` puis `:21`. |
| I17 — Polices | Résolu, sauf l’accès réseau | H-01 l. 26 reprend la note de `css/fonts.css:25-27` : la face 600 sert le 700, sans faux gras. Plus d’outil de sous-ensemble (l. 18). Poids documenté (l. 22). Récupérer les `.woff2` demande toujours un accès réseau. |
| I18 — Critères flous | Résolu | T-02a l. 34 et 52 (aucune boîte qui se recouvre). H-04 § 1.1 (test de contraste automatisé). Bouton « Enveloppes » (T-05a l. 23, livré en `pnjs.html:65`). |

### Renvois de la section « Ce qui est juste »

| Renvoi du 08/12 | État au 10/12 |
|---|---|
| `service.mjs:188-195`, `:372` ; `handler.mjs:69` | Exacts (fichiers inchangés). |
| `readLinkedIndices` en `js/pnjs.js:1920` | Déplacé en `:2224-2252`. C’est toujours un bouchon (`:2226`), toujours appelé en `:2765`. T-04 l’a laissé en place (N5). |
| CSP mobile et `img/pnj-default-medaillon.webp` | Exacts. |
| CSP de `carte.html:7` sans `frame-src` | Exact (inchangée). |
| Fonctions de `js/pnjs.js` citées par T-04/T-05 | Toutes présentes : `fitGraphView` `:2045`, `curveIsVisible` `:1650`, `updateVisibility` `:2190`, `cancelLinkedIndices` `:2254`, `openPanel` `:2531`, `highlightConnected` `:2875`. |

### Recommandations du 08/12

| Recommandation | Statut |
|---|---|
| R1 — Table de décision de T-01 et filtre de zone dans `showGraph` | Fait dans T-01. Extraits de code à mettre à jour (N2). |
| R2 — Mise à jour sur place et filtrage des positions | Fait (T-02a, T-02b, T-03). |
| R3 — C-01 : `user:*`, domaine sans import, pas de test d’index ; reprise après maintenance | Fait (C-01a, C-01b, C-02a, C-04). |
| R4 — Client mobile authentifié en C-04 | Fait. |
| R5 — Fixture `carte-qa.html` et lieu des recettes | Fait (C-02a, README § 2). |
| R6 — Fixture nettoyée, commits en français, version libre | Briefs faits. Nettoyage pas encore exécuté (T-00). |
| R7 — Découper les gros lots, citer les fonctions | Fait. |

---

## État des briefs

Version actuelle : `v2.46.0` (`js/layout.js:3`, `sw.js:3`, `app/index.html:7`, `CHANGELOG.md`). Prochaine mineure libre : **`v2.47.0`**. T-06, C-05 et H-04 disent « prochaine mineure libre » : les numéros restent cohérents quel que soit l’ordre des lots, même si une autre livraison (comme Carnaval en `v2.46.0`) s’intercale. Seul l’exemple chiffré de T-06 est à corriger.

| Brief | État | Ce qui change |
|---|---|---|
| README | À ajuster | l. 3 : la base n’est plus `v2.44.4` mais `v2.46.0`. Marquer T-04 et T-05a/b/c comme livrés (`v2.45.0`). l. 29 : T-04 a été livré sans T-01, la dépendance n’était pas nécessaire. |
| T-00 | À faire, à élargir | Fixture toujours pas nettoyée (I11). Lister nommément les 5 tests qui citent les libellés (`enquetes-ui-dossier`, `-mobile`, `-quick-note`, `-rail`, `-recette`). Ajouter le cas N1 : `js/enquetes-workspace.js:7-11`, `tools/enquetes-ui-dossier.test.mjs:50-55`, l’image ajoutée dans `img/` par `20f3cea`, `sw.js:168`. Facultatif : `tools/fixtures/contributions-qa.js:17`. |
| T-01 | À faire, **à ajuster** | § 3.1 (l. 69-70) : écrire `activeTypes.filter(t => t !== 'notes')` et non `TYPES.filter(…)` (`js/enquetes-runtime.js:63`), sinon le mode léger de T-04 est cassé. Garder le bloc `if (subscribePnjs)` (`:64-67`). § 3.2 (l. 73-74) : la variable s’appelle `layoutRecord` (`js/enquetes-workspace.js:579` et `:602`). § 2.5 : ajouter le cas d’une enquête qui passe en `user:*` (N6). Le reste est exact (`firestore.rules:689-690`, `service.mjs` inchangé). |
| T-02a | À faire | Rien à changer. Les champs `imagePath` et `imageUrl` des PNJ correspondent à ceux qu’utilise `resolvePnjPortraitUrl`. |
| T-02b | À faire, **à ajuster** | `20f3cea` a réécrit `showGraph` (`js/enquetes-workspace.js:570-603`) : portraits, initiales, couverture de dossier, classes `.enq-graph-node*` dans `css/enquetes-workspace.css`. Il faut : réutiliser `resolvePnjPortraitUrl` (`:36-48`) et `pnjInitials` (`:12`) au lieu de `client.blob` (l. 23) ; décider du sort de `DOSSIER_COVERS` (N1) ; remplacer ou retirer les styles `.enq-graph-*` ; ajouter `tools/enquetes-ui-dossier.test.mjs` aux fichiers ; aligner `graph.stop()` (appelé en `:35` et `:380`) avec le `graph.destroy()` du brief (l. 48) ; garder les URL de portraits d’un rendu à l’autre (N3) ; remplacer `theme-parchment.css:449` par `:555` ou par le nom du sélecteur (l. 54). |
| T-03 | À faire | Rien à changer. Fonctions citées présentes : `quickForm` `:142`, `openQuickSheet` `:195`, `addLink` `:539`, `openLinkEditor` `:544`. |
| T-04 | **Livré** | `4414e7c`, correctif `c9197ab`, publié en `v2.45.0` (`4a2ae8b`). Écarts : le bouchon `readLinkedIndices` reste (N5). La vérification en production prévue « après T-06 » est à faire dès maintenant (N4). |
| T-05a | **Livré** | `5df24f5`, publié en `v2.45.0`. Bouton « Enveloppes » en `pnjs.html:65`, contrôles en `:99-101`. |
| T-05b | **Livré** | `e398927` (et `c9197ab`), publié en `v2.45.0`. Tiroir en `pnjs.html:87`. |
| T-05c | **Livré** | `38cd9f0`, publié en `v2.45.0` ; retouches CSS `3c8d823` (`v2.45.1`). `#quick-link-btn` en `pnjs.html:71`. |
| T-06 | À faire, **à ajuster** | l. 23 : l’exemple doit dire `v2.46.0 → v2.47.0`. l. 28 : le CHANGELOG ne doit annoncer que le Tableau de liège ; le volet PNJ est déjà dans `[2.45.0]`. l. 34 et 44 : les contrôles de `pnjs.html` ne dépendent plus de T-06 (N4). Le déploiement des Functions reste nécessaire (pour T-01). Dépendances réelles restantes : T-00 à T-03. |
| C-01a | À faire | Rien à changer. Renvois exacts : `firestore.rules:663-672` ; `MAP_BOUNDS` conforme à `js/maps.js:13-20` et `js/middenheim-map.js:5-6`. |
| C-01b | À faire | Rien à changer. Renvois exacts : `handler.mjs:69`, `service.mjs:372`, `firestore.rules:424`, région `functions/src/index.js:93-94`. |
| C-02a | À faire | Rien à changer. CSP de `carte.html` inchangée. |
| C-02b | À faire | Rien à changer. `js/maps.js` inchangé. Les événements tombent toujours dans le cas générique de `renderDetail` (`js/enquetes-workspace.js:286`). |
| C-03 | À faire | Rien d’obligatoire. Le mode léger existe : citer `BRIDGE_TYPES` (`js/pnj-enquetes-bridge.js:4`) ou les options de `createEnqueteClient` (`js/enquetes-runtime.js:40`). |
| C-04 | À faire, léger ajustement | `openPanel` (`js/pnjs.js:2531`) contient maintenant la section des dossiers d’enquête (`:2348-2394`) et le bloc replié des notes privées MJ (`:2666`). Dire où placer « Localisations » par rapport à ces blocs. Le pont de T-04 écoute déjà `enq_control/public` par le runtime : on peut s’en servir pour la reprise après maintenance. |
| C-05 | À faire | Rien à changer. |
| H-01 | À faire | Rien à changer. Google Fonts toujours présent (`enquetes.html:12-14`, `tools/fixtures/enquetes-qa.html:5`). Demande un accès réseau pour récupérer les polices. |
| H-02 | À faire | Rien à changer. `sheet.append(textView(r.texte))` est en `js/enquetes-workspace.js:298`. |
| H-03 | À faire | Rien à changer : il cite des fonctions, toutes présentes. |
| H-04 | À faire | Rien à changer. |

---

## Nouveaux points

### N1 — Important (confidentialité § 8), introduit par `20f3cea`

- `js/enquetes-workspace.js:7-11` associe une illustration au titre d’un dossier, codé en dur. Ce titre est le nom d’une faction du scénario.
- Le même nom apparaît dans le nom de l’image ajoutée dans `img/`, dans `sw.js:168` et dans le test `tools/enquetes-ui-dossier.test.mjs:50-55`.
- `00-CONVENTIONS.md:208-211` interdit tout nom ou secret du scénario dans le code et les tests.
- La référence locale `origin/master` vaut `6905e8b` : c’est probablement déjà public.
- **Effet.** Un joueur qui lit le dépôt apprend qu’un dossier porte ce nom, même s’il est en zone MJ. Le rattachement par titre est aussi fragile : renommer le dossier fait disparaître l’image.
- **Correction proposée.**
  - Donner à l’image un nom neutre.
  - La rattacher par une donnée stockée (par exemple un fichier joint au dossier dans Storage, ou un champ « couverture » choisi par le MJ), et non par le titre.
  - Renommer le test.
  - Le faire dans T-00, ou au plus tard dans T-02b qui réécrit `showGraph`. Réécrire l’historique reste une décision du MJ.
- Ce n’est pas bloquant pour la sécurité technique : le même nom figure déjà dans la fixture (I11).

### N2 — Important : extraits de code de T-01 périmés

- `js/enquetes-runtime.js:41` filtre maintenant les types (`activeTypes`), et `:63` s’en sert. L’extrait de T-01 § 3.1 utilise `TYPES`.
- `js/enquetes-workspace.js:579` et `:602` utilisent `layoutRecord`. L’extrait de T-01 § 3.2 déclare `layout`.
- **Effet.** Un agent qui recopie les extraits casse le mode léger du pont PNJ (abonnement à tous les types sur `pnjs.html`), ou provoque une `ReferenceError` au clic sur « Enregistrer ma disposition ».
- **Correction proposée.** Mettre à jour les deux extraits (voir le tableau des briefs).

### N3 — Important (performance), aggravé par `20f3cea`

- À chaque instantané Firestore, le détail est reconstruit (B3).
- Chaque reconstruction relance le téléchargement de chaque portrait PNJ : `resolvePnjPortraitUrl` → `client.objectUrl` → `getBlob` (`js/enquetes-runtime.js:140-146`). C’est vrai dans la liste des personnages (`js/enquetes-workspace.js:405`) et dans le graphe (`:596`).
- Les miniatures des pièces faisaient déjà de même (`:391-394`).
- **Effet.** Trafic Storage répété pendant une séance active, et images qui clignotent.
- **Correction proposée.** Dans T-02b, garder un cache d’URL `blob:` par `imagePath` qui survit à `update()`, et ne le vider qu’à `destroy()`.

### N4 — Important (processus) : T-04 et T-05 publiés avant la clôture du Lot 1

- T-04 et T-05a/b/c ont été publiés seuls en `v2.45.0` (`4a2ae8b`), avant T-01 et sans T-06. C’est contraire au README l. 80, qui réserve le changement de version aux briefs de clôture. Ce n’est pas grave en soi.
- Mais leurs vérifications en production étaient prévues « après T-06 » (T-04 l. 88, T-05a l. 55, T-05b l. 58, T-05c l. 48). Ces fonctions sont déjà en ligne.
- **Correction proposée.** Faire ces vérifications maintenant, en anonyme et en MJ sur `pnjs.html` : badges « Secret MJ », notes privées repliées, filtre par enquête, enveloppes, voisinage, plus court chemin, liaison en 2 clics. Les retirer de T-06.

### N5 — Mineur : bouchon `readLinkedIndices` conservé

`js/pnjs.js:2224-2252` est toujours un bouchon qui renvoie `[]`, appelé en `:2765`. T-04 annonçait son remplacement. Code mort sans danger : à retirer lors d’un prochain passage.

### N6 — Mineur : cas « enquête vers `user:*` » absent de la table de T-01

Le serveur autorise le MJ à envoyer une enquête vers `user:<auteur>` par appel direct (`service.mjs:137`). L’interface ne le propose pas pour ses propres objets (`js/enquetes-workspace.js:349`). Écrire « quitte `commun` vers `mj` ou `user:*` » dans la ligne concernée de T-01 § 2.5.

### N7 — Mineur : `esc()` dans une URL

`js/pnjs.js:2369` et `:2380` mettent `esc(record.id)` dans un `href`. Ce n’est pas une faille : les identifiants sont validés et l’attribut est fermé. Mais `encodeURIComponent`, comme en `:2393`, serait plus cohérent.

### N8 — Mineur : entrée de CHANGELOG ajoutée après coup

L’entrée `[2.45.1]` de `CHANGELOG.md` décrit aussi `20f3cea`, commité après la publication de `v2.45.1`. Rien à corriger : `v2.46.0` a renouvelé le cache.

### Points vérifiés sans problème (commits `4414e7c` à `6905e8b`)

- Règles Firestore et Storage inchangées.
- Aucune CSP modifiée (`pnjs.html:7`, `carnaval.html:7`, `enquetes.html:7`, `app/index.html:8`).
- Chaque `innerHTML` ajouté dans `js/pnjs.js` et `js/carnaval.js` échappe ses données avec `esc()`. `js/enquetes-workspace.js` n’utilise pas `innerHTML`.
- Aucun attribut `style="..."` ajouté dans les composants partagés avec `app/`. En mobile, seuls des portraits `blob:` sont affichés (`js/enquetes-workspace.js:37`). L’image de couverture est locale (`new URL('../img/…', import.meta.url)`), donc autorisée par `'self'`.
- Badges « Secret MJ » et notes privées MJ réservés à `state.isAdmin`. Ils sont vidés à la déconnexion et au `pagehide`. Le pont ne lit rien pour un visiteur anonyme ou un ancien membre (`js/pnj-enquetes-bridge.js:209`).
- Carnaval : « Privé MJ » est un classement d’affichage. Les données restent dans Firestore, lisibles par le MJ seul (`firestore.rules:582-619`).
- `sw.js:125-127` et `:168` contiennent les nouveaux fichiers. La version `v2.46.0` est cohérente partout.

---

## Ce que je n’ai pas pu vérifier

- Je n’ai lancé aucun test (`npm run check`, `npm run lint`, émulateurs), pour rester en lecture seule.
- Sans accès réseau, je n’ai pas vérifié que la branche distante vaut bien `6905e8b`, ni l’état de GitHub Pages, ni la production (App Check, `enqEnabled`, index déployés).
- Je ne sais pas si les vérifications en production de T-04/T-05 ont été faites après `v2.45.0`.
- Je n’ai pas vu le rendu visuel ni les contrastes des ajouts récents (portraits dans le graphe, enveloppes, Carnaval) dans les deux thèmes.
- L’audit d’échappement et de CSP des commits récents vient d’une relecture déléguée. J’ai recontrôlé moi-même les points clés (CSP inchangées, règles Carnaval, `esc` en `js/pnjs.js:2369`, mode léger du runtime), pas chaque ligne.
- Je ne peux pas juger si le nom de faction de N1 est déjà connu des joueurs : c’est au MJ de trancher.
