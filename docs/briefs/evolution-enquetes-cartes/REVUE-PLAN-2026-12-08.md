# Revue du plan « Tableau d’enquêtes, PNJs, Cartes & Handouts » — 2026-12-08

Relecture indépendante, en lecture seule, du `README.md` et des 15 briefs (`T-01` à `T-06`, `C-01` à `C-05`, `H-01` à `H-04`), confrontés au code de `master` (`9a73960`, `v2.44.4`).

## Verdict global

**Prêt après corrections.** Le plan est sérieux. La plupart des chemins, fonctions et lignes cités existent. Les pièges majeurs sont bien vus : cascade qui déplace la disposition entière, `purgePublicContent` non gardé, CSP mobile.
Il reste 7 points bloquants. Ils touchent surtout `T-01`/`T-02` (cascade et cycle de rendu du tableau) et le Lot 2 (fuite d’épingles, client mobile, recettes impossibles en local). Le Lot 3 est le plus proche d’être prêt.

---

## Points bloquants

### 1. T-01 — Les règles de cascade des dispositions partagées sont ambiguës : risque de fuite et de collision de clé unique

- **Preuve.**
  - Le serveur accepte une disposition `mj` sur une enquête `commun` : `functions/src/enquetes/service.mjs:74` ne rejette que si la zone calculée est moins restrictive (`functions/src/enquetes/domain.mjs:21-26`).
  - La boucle générique utilise `desiredZone` pour le retour (`service.mjs:192`).
  - Le brief dit seulement que la disposition « suit le sort de son enquête » (T-01 § 2.5) et indexe la clé unique sur la zone courante : `digest(['disposition', zone, enquete])` (T-01 § 2.3).
- **Scénario A (fuite).** Le MJ a une « Vue MJ » (zone `mj`) sur une enquête secrète, puis il publie l’enquête. Si la disposition `mj` « suit » l’enquête, elle passe en `commun`. Ses titres de cadres et ses positions deviennent lisibles par les joueurs.
- **Scénario B (blocage).** Une enquête `commun` a un « Tableau du groupe ». Elle repasse en `mj` alors qu’une « Vue MJ » existe déjà. Le tableau du groupe passe en `mj` et prend la même clé `digest(['disposition','mj',E])` que la Vue MJ : la clé est écrasée ou la cascade échoue.
- **Correction proposée.** Écrire une table de décision exacte dans T-01 § 2.5 :
  - une disposition `mj` ne change jamais de zone ; elle va seulement à la corbeille avec son enquête ;
  - une disposition `commun` passe en `mj` quand l’enquête quitte `commun`, en gardant `desiredZone: 'commun'`. Elle revient en `commun` quand l’enquête revient. Elle va à la corbeille avec l’enquête.
  - La clé unique se calcule sur le rôle (`desiredZone`), pas sur la zone courante : `digest(['disposition', desiredZone, enquete])`.
  - Ajouter les tests des scénarios A et B.

### 2. T-01 → T-02 — L’état intermédiaire après T-01 écrase le tableau du groupe

- **Preuve.**
  - T-01 § 3 abonne le client aux dispositions `commun` et `mj` (`js/enquetes-runtime.js:62`).
  - Le graphe actuel prend la première disposition trouvée, sans regarder sa zone : `state.records.find(v=>v.type==='dispositions'&&v.enquete===r.id)` (`js/enquetes-workspace.js:554`). Il l’enregistre ensuite avec `id: layout?.id` (`:560`).
  - Le serveur garde la zone de l’objet existant et ignore la zone demandée : `zone=old?.zone||c.zone` (`service.mjs:53`).
- **Effet.** Le bouton « Enregistrer ma disposition » peut écraser le tableau `commun` avec la vue personnelle. Il peut aussi échouer en `permission-denied` si des notes privées sont placées.
- **Correction proposée.** Dans T-01, filtrer `v.zone === 'user:' + state.session.uid` à la ligne 554 et ajouter `js/enquetes-workspace.js` à la liste des fichiers. Autre solution : déplacer T-01 § 3 (abonnement aux dispositions partagées) dans T-03.

### 3. T-02 — Le cycle de rendu détruit le tableau à chaque mise à jour Firestore ; `board.update()` ne peut pas marcher tel quel

- **Preuve.**
  - `render()` compare une signature de **tous** les enregistrements, puis appelle `renderDetail()` (`js/enquetes-workspace.js:102`).
  - `renderDetail()` appelle `release()` et vide le détail (`:258`). `release()` arrête le graphe (`:29`). L’onglet graphe remonte un nouveau graphe (`:348`).
- **Effet.** Avec T-01, chaque enregistrement d’un autre joueur recrée le tableau. Le zoom, les déplacements non enregistrés, le mode « Relier » et le focus clavier sont perdus. Toute modification d’un objet commun a le même effet. Les critères T-02 § 2.4 (« sans perdre la position ni le zoom ») et T-03 § 1.3 (conflit avec réapplication) ne peuvent pas être tenus.
- **Correction proposée.**
  - Dans T-02 § 3, préciser ce qui se passe quand le tableau du même dossier est déjà monté (onglet `graph` sur bureau ou dialogue mobile) : `render()` appelle `graph.update(...)` au lieu de reconstruire le détail.
  - Ajouter un test sur faux DOM : après un `onChange`, le `<svg>` est le même objet et la transformation de zoom est conservée.

### 4. C-01 — Les cascades d’épingles oublient le passage d’une cible en zone personnelle (`user:*`)

- **Preuve.**
  - Le MJ peut renvoyer une pièce `commun` chez son auteur (`service.mjs:137`, action « Masquer chez son auteur » dans `js/enquetes-workspace.js:330`).
  - C-01 § 4.1 ne traite que deux cas : la corbeille (`trash`) et le passage en `mj`.
- **Effet.** Une épingle `commun` reste lisible par tous les membres (libellé, note, position) alors que la pièce est redevenue personnelle. C’est une fuite.
- **Correction proposée.**
  - Supprimer (ou passer en `mj`) les épingles dont la cible passe en `user:*`.
  - À la création, refuser toute cible `user:*`, quelle que soit la zone de l’épingle. Aujourd’hui le brief ne refuse que le cas `commun`.
  - Ajouter le test correspondant.

### 5. C-04 — Hypothèse fausse sur le client Firebase mobile pour les épingles `commun`

- **Preuve.**
  - `createPublicMobileClient` ne crée aucune authentification (`js/data/firebase-clients.js:300-325`).
  - Le joueur est connecté sur l’app Firebase par défaut (`js/enquetes-runtime.js:1`, v2.44.2 « connexion unique »).
  - `js/mobile/mj-runtime.js:10-12` et `js/mobile/fiche-runtime.js:2` importent déjà `js/firebase-init.js`.
- **Effet.** Avec le client `mobile-public` proposé en C-04 § 4.1, la règle `enqMember()` refusera toujours la zone `commun`. Un joueur ne verra que les épingles `public`.
- **Correction proposée.**
  - Réserver `mobile-public` à la zone `public`.
  - Pour `commun`, injecter un service adossé à l’app par défaut, chargé paresseusement comme `enquetes-runtime.js`. Pour `mj`, injecter le client MJ.
  - Corriger la phrase sur « l’isolation stricte » et ajouter un test d’injection.

### 6. T-04, T-05, T-06, C-02 à C-05 — Recettes navigateur non exécutables en local

- **Preuve.**
  - App Check n’est actif que sur `ethoril.github.io`, sans jeton de debug (`js/app-check.js:3-8`). Le README le dit lui-même (§ 2, « App Check bloque Firestore hors production »).
  - Aucune connexion aux émulateurs dans `js/` (aucun `connectFirestoreEmulator`).
  - Seule `tools/fixtures/enquetes-qa.html` permet de tester les enquêtes. Il n’existe aucune fixture pour `pnjs.html` ni pour `carte.html`.
  - Les paramètres `?theme=` et `?layout=mobile` ne sont lus que par la fixture (`tools/fixtures/enquetes-qa.js:41-42`). Ils n’existent ni dans `pnjs.html`, ni dans `carte.html`, ni dans `app/`.
- **Effet.** Plusieurs recettes sont impossibles en local : PNJ masqués et notes MJ (T-04), réseau PNJ (T-05), `app/#/enquetes` (T-06), pose et déplacement d’épingles (C-02/C-03), liens croisés (C-04/C-05). L’agent ne pourra pas cocher ces cases honnêtement.
- **Correction proposée.**
  - Ajouter en C-02 une fixture `tools/fixtures/carte-qa.html` avec un dépôt d’épingles factice. L’injection est déjà prévue en C-02 § 2.1.
  - Pour T-04/T-05, ajouter un faux `bureauData`, ou bien écrire clairement que ces points se vérifient en production juste après le déploiement de clôture, avec une marche de retour arrière.
  - Hors fixtures, remplacer `?theme=` et `?layout=` par « bouton de thème » et « largeur 375 px dans les outils du navigateur ».

### 7. C-01 / C-05 — L’outil de synchronisation et le contrôle des index ne marchent pas comme décrit

- **Preuve.**
  - `tools/sync-enquetes-domain.mjs` copie le fichier octet pour octet, sans réécrire les `import`. Si `functions/src/maps/domain.mjs` importe `validId` depuis `../enquetes/domain.mjs` (comme C-01 § 1 le suggère), la copie `js/data/map-pins-domain.js` aura un import cassé dans le navigateur.
  - C-01 et C-05 demandent de vérifier les index composites sous émulateur. Or l’émulateur Firestore n’exige pas d’index composites : ce test passera toujours et ne prouve rien.
- **Correction proposée.**
  - Exiger que `functions/src/maps/domain.mjs` soit autonome, sans import, avec sa propre copie de `validId`.
  - Supprimer le test d’index sous émulateur. À la place, contrôler l’état `READY` en production (C-05 § 4.2 le prévoit déjà).

---

## Points importants non bloquants

1. **T-01 / T-02 / T-03 — Positions périmées.**
   - Preuve : `endpoint()` refuse une cible illisible ou un PNJ supprimé (`service.mjs:29` et `:33`). La purge d’un PNJ passe hors cascade (`functions/src/contributions/handler.mjs:69`). Les dispositions personnelles sont exclues de la cascade (`service.mjs:188`, `!r.zone.startsWith('user:')`). Pour `mj`, T-01 § 2.5 ne retire que les cibles en corbeille, pas celles passées en `user:*`.
   - Effet : un enregistrement peut échouer pour toujours en `permission-denied`.
   - Correction : côté serveur, retirer aussi pour `mj` les cibles passées en `user:*`. Côté client (T-02 et T-03), toujours filtrer `positions` aux objets présents dans l’instantané courant avant `save`, pour **toutes** les zones.

2. **T-03 — Course à la création du tableau du groupe.**
   - Deux joueurs qui enregistrent en même temps le premier tableau reçoivent `already-exists`. T-03 § 1.3 ne traite que `aborted`.
   - Correction : traiter `already-exists` comme un conflit (recharger, puis réappliquer). Autre option : utiliser un identifiant déterministe par enquête.
   - Ajouter aussi `frames` aux champs de `dispositions` dans `editableBody` (`js/enquetes-workspace.js:435`).

3. **C-02 / C-04 — Les écoutes `commun` s’arrêtent à chaque cascade Enquêtes.**
   - La règle proposée utilise `enqOpen()`, qui exige `enqMaintenance == null` (`firestore.rules:672`). Chaque visibilité ou corbeille pose ce verrou (`service.mjs:154` et `:392`). Un `onSnapshot` refusé ne se relance pas.
   - `enquetes-runtime.js:82-89` gère ce cas avec `enq_control/public`. C-02 § 2 ne le gère pas.
   - Effet : les épingles disparaissent jusqu’au rechargement, et la console affiche des erreurs.
   - Correction : écouter `enq_control/public` (`firestore.rules:688`) pour couper puis relancer les écoutes `commun` et `mj`.

4. **C-03 — Sélecteur de cibles sur `carte.html`.**
   - Charger les objets Enquêtes avec `createEnqueteClient()` par défaut active la persistance. Pour le MJ, cela peut aussi lancer `terminate` puis `location.reload()` (`enquetes-runtime.js:78-80`).
   - Correction : réutiliser le « mode léger » de T-04 (`enablePersistence: false`, `subscribePnjs: false`, `types` réduits) ou le pont `js/pnj-enquetes-bridge.js`.
   - Valider aussi `pinTargetType` et `pinTargetId` lus dans l’URL (liste fermée et `validId`) avant usage.

5. **C-01 — PNJ masqué par écriture directe.**
   - Quand `enqEnabled` est faux, la règle permet encore au MJ d’écrire `visibleJoueurs` directement sur un PNJ non géré (`firestore.rules:424`). Aucune cascade serveur ne passe alors.
   - Le code actuel passe par le callable pour les PNJ existants. La règle laisse pourtant la porte ouverte.
   - Correction : ajouter un déclencheur `onDocumentWritten('pnjs/{id}')` comme filet de sécurité, ou fermer cette branche de la règle.

6. **C-01 — Cohérence de la zone `commun` pour le MJ.**
   - Le service accepte `commun` « si `enqEnabled` ou MJ ». La règle de lecture exige `enqOpen()` pour tout le monde, MJ compris.
   - Correction : aligner les deux.
   - Lister aussi les champs stockés d’une épingle (`mapId`, `x`, `y`, `targetType`, `targetId`, `label`, `note`, `icon`, `zone`, `authorUid`, `revision`, dates). Aucun e-mail ni nom d’auteur ne doit y figurer : les épingles `public` sont lisibles sans connexion.

7. **C-04 — Abonnements recréés à chaque rendu.**
   - S’abonner dans `renderDossier` / `renderPiece` recrée l’écoute à chaque instantané, car ces fonctions sont rappelées à chaque `render()` (`js/enquetes-workspace.js:102`).
   - Correction : garder l’abonnement hors du rendu, indexé par l’identifiant ouvert.
   - Il faut aussi dire quel client Firebase le workspace utilise. Le plus simple est d’ajouter `subscribeMapPins` au client Enquêtes, plutôt que d’importer `js/firebase-init.js` dans le workspace partagé.

8. **T-02 — Miniatures.**
   - `files` ne contient que des identifiants. Connaître le type d’un fichier demande un appel `client.read('files', id)` par pièce.
   - Correction : passer au tableau le cache existant `readFiles(doc)` (`js/enquetes-workspace.js:376-381`) au lieu de multiplier les appels.
   - Pour les portraits, `client.blob({ path })` suffit : la règle Storage `portraits/` autorise les PNJ publics.

9. **Ordre des lots et numéros de version.**
   - Le README permet `Lot 1 → Lot 3 → Lot 2`. Dans ce cas, H-04 publie `v2.47.0`, puis C-05 publie `v2.46.0` : la version recule.
   - Correction : écrire « prochaine version mineure libre » dans chaque clôture, sans numéro fixe.
   - Préciser aussi que les briefs d’un lot s’exécutent strictement en série. `sw.js`, `package.json` et `css/theme-parchment.css` sont touchés par presque tous.

10. **Messages de commit en anglais.**
    - Les 15 messages fournis sont en anglais. Or `00-CONVENTIONS.md` § 10 (qui prime sur les briefs) exige le français, et l’historique récent est en français.
    - Correction : traduire les messages.

11. **Confidentialité de la fixture existante.**
    - `tools/fixtures/enquetes-qa-data.js` (lignes 3-5 et 21-22) contient déjà des noms de PNJ et des éléments d’intrigue du scénario publié. Cela contredit `00-CONVENTIONS.md` § 8.
    - T-02, T-03 et H-03 demandent d’enrichir cette fixture « compatible avec l’existant ». L’agent risque d’imiter ces noms.
    - Correction : prévoir un petit brief de nettoyage avant T-02, avec des noms génériques. Décider avec le MJ s’il faut aussi traiter l’historique.
    - Dans H-01, la phrase de contrôle des glyphes cite un lieu de la campagne : préférer une phrase neutre.

12. **Lots trop gros pour un seul agent.**
    - T-02 : modèle, moteur SVG, zoom, clavier, plein écran, filtres, miniatures, portraits, intégration et deux thèmes. Le découper en T-02a (modèle pur et tests) et T-02b (moteur et intégration).
    - T-05 : cinq fonctions distinctes. Le découper en enveloppes et contrôles, puis filtres et chemin, puis liaison rapide.
    - C-01 : domaine, service, règles, index, deux cascades et outillage émulateur. Le découper en socle, puis cascades.
    - C-02 : CSP, authentification, dépôt, couche Leaflet, popups, lien profond et routage `evenements`.

13. **Numéros de ligne périmés dans le Lot 3.**
    - Positions réelles : `renderPiece` est en `js/enquetes-workspace.js:271-300` (H-02 dit 259-288) ; `editableBody` en `:433` (H-03 dit 422) ; `openEditor` en `:442` (H-03 dit 455) ; `renderPieces` en `:363-371` (H-03 dit 351-359) ; la sauvegarde auto des notes en `:504` et `:515` (H-03 dit 503).
    - Ces lignes bougeront de toute façon après T-02 et T-03. Citer les fonctions plutôt que les lignes.
    - Autres écarts mineurs : règles Firestore en 689-690 (T-01 dit 690-691), `enqMember`/`enqOpen` en 663-672 (C-01 dit 664-673), `buildGraph()` en `js/pnjs.js:1562-1823`, `nodeAriaLabel` en `:212`, `createRouteImage` en `js/maps.js:310-415`.

14. **Fichiers et tests mal déclarés.**
    - T-02 modifie `tools/enquetes-workspace.test.mjs` et peut-être `tools/lib/enquetes-test-dom.mjs`, sans les lister. En revanche `package.json` y est listé sans raison.
    - H-01 : `tools/enquetes-handout-domain.test.mjs` **n’est pas** couvert par `npm run check`, qui ne prend que `tools/enquetes-workspace.test.mjs tools/enquetes-ui-*.test.mjs`. Il faut l’ajouter explicitement.
    - La CI (`.github/workflows/validate.yml`) ne lance pas `npm run check`. `sync-map-pins-domain --check` n’y tournera donc pas sans ajout.

15. **Hypothèses de C-02 sur `js/maps.js` à préciser.**
    - `js/maps.js` n’exporte rien : tout le code tourne au niveau du module (`:32-463`). C-02 doit dire comment brancher `js/map-pins.js`, par exemple `maps.js` qui importe et monte la couche avec des rappels.
    - Les repères Middenheim sont des `L.circleMarker` avec infobulle (`js/maps.js:84-91`), pas des marqueurs à popup.
    - Le modèle d’injection de `js/data/pnjs-repository.js` est `{ sdk, client }` (`:274`, `:815-824`), pas `{ db, sdk }` : aligner `createMapPinsRepository`.

16. **Jetons CSS des nouvelles feuilles.**
    - Les surcharges parchemin existantes visent `[data-theme="parchment"] .enq-workspace` (`css/theme-parchment.css:449`).
    - `css/enquetes-handouts.css` (H-02) et `css/map-pins.css` (C-02) sont chargées **après** `theme-parchment.css` (`app/index.html:16` puis `:21`). Si leurs jetons sont posés sur `:root`, les surcharges `[data-theme="parchment"]` perdront, à spécificité égale.
    - Correction : imposer le même schéma de sélecteurs.

17. **H-01 — Polices.**
    - Retirer Google Fonts de `enquetes.html` supprime la graisse 700 de Crimson Text. Seules les graisses 400, 600 et 400 italique sont locales (`css/fonts.css`). Le navigateur fabriquera un faux gras.
    - Le brief suppose un accès réseau et un outil de sous-ensemble absent des `devDependencies`. Le plafond de 150 Ko pour 4 fichiers est à vérifier.

18. **Critères flous.**
    - T-02 : « aucun chevauchement **exact** » est trop faible. Exiger « aucune boîte qui se recouvre ».
    - H-04 : aucun outil de mesure de contraste n’est indiqué. Fournir un petit script qui calcule les rapports des jetons, ou nommer l’outil du navigateur.
    - T-05 : le bouton « Cadres » porte le même nom que les cadres nommés de T-03. Le renommer, par exemple « Enveloppes ».

---

## Règles de jeu

Aucun des 15 briefs ne cite de règle de Warhammer JDR 4e (caractéristique, test, distance, dégâts…). Les termes de jeu présents (statut, rôle « Suspect », sceau, gazette, édit) sont de l’habillage. Ils n’appellent pas de référence livre et page. Rien à signaler.

## Ce qui est juste et bien vu

- Le défaut de cascade décrit en T-01 § 2.5 est réel : `service.mjs:188-195` déplace ou met à la corbeille toute la disposition `commun`.
- `readLinkedIndices` est bien un bouchon qui renvoie `[]` (`js/pnjs.js:1920`).
- `purgePublicContent` n’est pas gardé par `guardPnjVisibility` (`functions/src/contributions/handler.mjs:69`). Le court-circuit sur `!enqEnabled` est bien en `service.mjs:372`.
- La CSP mobile (`img-src 'self' data: blob:`, `style-src 'self'`, pas de `font-src`) est bien décrite. Le chemin `../img/pnj-default-medaillon.webp` existe.
- La liste des 7 tests de version est exacte. Les fonctions de `js/pnjs.js` citées par T-04/T-05 existent : `fitGraphView`, `highlightConnected`, `updateVisibility`, `curveIsVisible`, `openPanel(d, { addRelation })`, `subscribePrivate`, `cancelLinkedIndices`.
- La CSP de `carte.html` est bien insuffisante pour Firebase : pas de `frame-src`, `connect-src` limité (`carte.html:7`).

## Recommandations (par priorité)

1. Réécrire T-01 § 2.3 et § 2.5 avec la table de décision des dispositions et une clé unique basée sur `desiredZone` (bloquant 1). Ajouter le filtre de zone dans `showGraph` (bloquant 2).
2. Ajouter à T-02 la règle de rendu : mise à jour sur place du tableau, pas de reconstruction (bloquant 3). Ajouter partout le filtrage client des positions (important 1).
3. Corriger C-01 : cibles `user:*`, domaine sans import, test d’index retiré (bloquants 4 et 7). Ajouter la reprise après maintenance dans C-02 et C-04 (important 3).
4. Corriger C-04 sur le client mobile authentifié (bloquant 5).
5. Créer la fixture `carte-qa.html` et décider où se fait la recette de `pnjs.html` et `app/` : fixture ou production après déploiement (bloquant 6).
6. Nettoyer la fixture Enquêtes des noms du scénario avant T-02. Passer les messages de commit en français. Rendre la version de clôture indépendante de l’ordre des lots.
7. Découper T-02, T-05, C-01 et C-02. Remplacer les numéros de ligne du Lot 3 par des noms de fonctions.

## Ce que je n’ai pas pu vérifier

- Je n’ai lancé aucun test (`npm run check`, `npm run lint`, émulateurs), pour rester en lecture seule. Les émulateurs écrivent des journaux à la racine.
- La configuration de production : application d’App Check sur Firestore, valeur réelle de `enqEnabled`, index déjà déployés.
- Les polices (taille, licences, glyphes `œ`/`ß`), faute d’accès réseau.
- Le rendu visuel et les contrastes réels dans les deux thèmes.
- Le comportement exact de l’émulateur Firestore sur les index composites. Mon affirmation vient de la documentation connue, pas d’un essai.
- Les vérifications sur `js/pnjs.js`, `pnjs.html`, `carte.html`, `js/maps.js`, `js/mobile/*` et la CSP ont été faites par lecture ciblée (dont deux relectures déléguées). Je n’ai pas tout relu ligne à ligne.
