# Briefs d’évolution — Tableau d’enquêtes, PNJs, Cartes & Handouts

Suite de **21 briefs ordonnés** (après revue croisée du 2026-12-08 et découpage des lots volumineux), répartis en **3 lots**, pour faire évoluer les modules Enquêtes, PNJs et Cartes à partir de la version actuelle **`v2.46.0`** (`6905e8b`). Le volet PNJ du Lot 1 (`T-04`, `T-05a/b/c`) est déjà livré en `v2.45.0`. La première version de ce plan avait été écrite sur `v2.44.4` (`9a73960`).

> **Lire avant toute intervention :**
> 1. [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) — **prime sur tout brief** (architecture, interdits, règle d’échappement `esc()`, thème sombre + parchemin, identité Git, messages de commit en français § 10, confidentialité § 8).
> 2. Ce fichier (principes transversaux, carte des lots, règles CSP, Firebase et recette).
> 3. Le brief du jour (`T-00` … `H-04`) et les fichiers de code qu’il cite.

> **Ordre des lots et exécution :**
> - **Exécution strictement en série au sein d’un lot** : `sw.js`, `package.json` et `css/theme-parchment.css` sont modifiés par la plupart des briefs.
> - **Ordre flexible entre Lot 2 et Lot 3** : le Lot 3 (`H-01` → `H-04`) ne dépend que de `T-00` et (pour le seul volet Tableau de `H-03`) de `T-02b`. Il est donc possible d’exécuter `Lot 1 → Lot 2 → Lot 3` ou `Lot 1 → Lot 3 → Lot 2` (voire `T-00` + `H-01`..`H-03` hors Tableau indépendamment).
> - **Versions** : la version actuelle est **`v2.46.0`** (`js/layout.js`, `sw.js`, `app/index.html`, `CHANGELOG.md`). Chaque brief de clôture incrémente vers la **prochaine mineure libre** afin de ne jamais faire reculer le numéro quel que soit l’ordre choisi. Si les lots restants sont faits dans l’ordre Lot 1 → Lot 2 → Lot 3, les cibles sont : `T-06` → **`v2.47.0`** (Tableau de liège seul), `C-05` → **`v2.48.0`**, `H-04` → **`v2.49.0`**. Si l’ordre change ou si une autre livraison s’intercale, relire `js/layout.js` et prendre la prochaine mineure libre (chaque brief de clôture le rappelle).

---

## 1. Carte des 3 lots

### Lot 1 — Tableau de liège d’Enquêtes & Enrichissement `pnjs.html` (`T-00` → `T-06`)
Assainissement de la fixture QA, refonte du graphe d’enquête minimal (`js/enquetes-workspace.js`, `showGraph`) en **Tableau de liège interactif** partagé entre joueurs et MJ avec cadres nommés et fils rouges sémantiques, et intégration des améliorations de confort et d’analyse réseau sur `pnjs.html` (cette dernière partie, `T-04` et `T-05a/b/c`, est **déjà livrée en `v2.45.0`**).

| Brief | Objet | Serveur / Règles | Dépend de | Commit (français) |
|---|---|---|---|---|
| [T-00](T-00-nettoyage-fixture-qa.md) | Remplacement des noms et éléments de scénario dans `tools/fixtures/enquetes-qa-data.js`, dans les 5 tests qui les citent et dans le code ajouté par `20f3cea` (table titre → illustration, image, `sw.js`) et dans 5 maquettes `docs/briefs/enquetes-ui/maquettes/` par des données génériques (suppression de l’image, décidée le 10/12/2026) | Non | — | `chore(enquetes): anonymiser la fixture de recette locale` |
| [T-01](T-01-socle-serveur-et-vendor.md) | Dispositions partagées (`commun`/`mj`), table de décision cascade, clé unique sur `desiredZone`, garde `showGraph` & `d3.zoom` | Functions (`domain.mjs`, `service.mjs`) | — | `feat(enquetes): autoriser les dispositions partagées, cadres et zoom d3` |
| [T-02a](T-02a-modele-tableau-liege.md) | Modèle pur du Tableau de liège (`buildBoardModel`, `computeAutoLayout` sans chevauchement de boîtes, `computeFitTransform`) | Non | T-01 | `feat(enquetes): ajouter le modèle pur et la mise en page du tableau de liège` |
| [T-02b](T-02b-moteur-svg-tableau-liege.md) | Moteur SVG du Tableau de liège (cartes, miniatures via cache `readFiles`, portraits PNJ conservés d’un rendu à l’autre par un cache unique par `imagePath`, même requête et même garde mobile que `resolvePnjPortraitUrl`, zoom/pan, plein écran, mise à jour sur place `graph.update`) | Non | T-00, T-02a | `feat(enquetes): remplacer le graphe minimal par le tableau de liège SVG` |
| [T-03](T-03-partage-cadres-actions.md) | Mode Tableau du groupe vs Vue perso/MJ, conflits `aborted`/`already-exists`, Cadres nommés, post-it & mode « Relier deux cartes » | Non | T-01, T-02b | `feat(enquetes): ajouter le tableau de groupe, les cadres nommés et les actions rapides` |
| [T-04](T-04-pnjs-pont-enquetes-confort-mj.md) | **Livré (`v2.45.0`, commits `4414e7c` et `c9197ab`).** Sur `pnjs.html` : mode léger `enquetes-runtime`, dossiers/pièces liées + filtre par enquête, pastille « Secret MJ » et notes privées MJ repliées | Non | T-01 *(non nécessaire en pratique : livré sans T-01)* | `feat(pnjs): relier les enquêtes dans la fiche et ajouter les repères et notes MJ` |
| [T-05a](T-05a-pnjs-enveloppes-controles.md) | **Livré (`v2.45.0`, `5df24f5`).** Sur `pnjs.html` : enveloppes de groupes/lieux (bouton « Enveloppes »), contrôles `+ − Recentrer` et centrage sur recherche | Non | T-04 | `feat(pnjs): ajouter les enveloppes de clusters et les contrôles de zoom` |
| [T-05b](T-05b-pnjs-filtres-reseau-chemin.md) | **Livré (`v2.45.0`, `e398927` et `c9197ab`).** Sur `pnjs.html` : filtre par types de relations, voisinage 1er/2e degré et plus court chemin BFS | Non | T-05a | `feat(pnjs): ajouter les filtres de liens, le voisinage 2 degrés et le plus court chemin` |
| [T-05c](T-05c-pnjs-liaison-rapide.md) | **Livré (`v2.45.0`, `38cd9f0` ; retouches CSS `3c8d823` en `v2.45.1`).** Sur `pnjs.html` : recherche de cible dans le formulaire de relation et mode « ⇢ Relier » en 2 clics côté Admin | Non | T-05b | `feat(pnjs): ajouter la recherche de cible et la liaison rapide sur le graphe` |
| [T-06](T-06-cloture-lot-tableau.md) | Clôture du Tableau de liège : recette locale + contrôle post-déploiement, déploiement Functions, bump en **`v2.47.0`** (le `CHANGELOG` n’annonce que le tableau, le volet PNJ est déjà en `[2.45.0]`) | Déploiement `functions` | T-00 à T-03 | `release: v2.47.0 - tableau de liège d'enquêtes collaboratif` (adapter au numéro réel, voir `T-06` § 2) |

#### Vérifications en production à faire tout de suite (`T-04` et `T-05a/b/c`)

Ces fonctions sont **déjà en ligne** depuis `v2.45.0`. Leurs vérifications en production, prévues d’abord « après `T-06` », ne doivent plus attendre : à faire maintenant, sur `pnjs.html` (App Check actif sur `ethoril.github.io`), en **anonyme** puis en **MJ**, thèmes sombre et parchemin, largeur 375 px :
- badges « Secret MJ » (graphe, fiche, tableau) et notes privées MJ repliées par défaut (MJ seulement, aucune donnée pour l’anonyme) ;
- dossiers et pièces liés dans la fiche, filtre par enquête (T-04) ;
- bouton « Enveloppes », boutons `+ − Recentrer`, centrage sur recherche (T-05a) ;
- filtre par types de relations, voisinage 1er/2e degré, plus court chemin (T-05b) ;
- recherche de cible dans le formulaire de relation et liaison en 2 clics côté Admin (T-05c) ;
- console vierge, aucune violation CSP.

En cas d’anomalie critique : `git revert` du ou des commits concernés. Ces vérifications ne figurent plus dans `T-06`.

### Lot 2 — Cartes géographiques interactives & Épingles PNJ / Enquêtes (`C-01a` → `C-05`)
Connexion des cartes Leaflet (`carte.html` : Empire, Vieux Monde, Middenheim) aux données de campagne via des **épingles stratifiées par audience** (`public`, `commun`, `mj`), éditables sur carte et reliées dans les deux sens avec `pnjs.html`, `enquetes.html` et l’app mobile `app/`.

| Brief | Objet | Serveur / Règles | Dépend de | Commit (français) |
|---|---|---|---|---|
| [C-01a](C-01a-modele-service-regles-map-pins.md) | Domaine autonome `map_pins` (sans import), sync + CI `validate.yml`, callable `executeMapPinCommand`, règles Firestore et index | Functions + Firestore rules/indexes + CI | T-06 | `feat(cartes): ajouter le domaine map_pins, le service callable et les règles Firestore` |
| [C-01b](C-01b-cascades-map-pins.md) | Cascades de visibilité `map_pins` depuis Enquêtes (`mj`, `user:*`, `trash`) et PNJs (`visibleJoueurs`, `trash`, `purgePublicContent`, filet direct) | Functions (`enquetes`, `contributions`) | C-01a | `feat(cartes): ajouter les cascades de visibilité et de purge des épingles` |
| [C-02a](C-02a-csp-depot-fixture-cartes.md) | CSP complète sur `carte.html` (dont `frame-src`), dépôt injectable `{ sdk, client }` avec reprise `enq_control/public` et fixture `carte-qa.html` | Non | C-01b | `feat(cartes): ajouter la CSP Firebase, le dépôt d'épingles injectable et la fixture QA` |
| [C-02b](C-02b-couche-leaflet-deeplinks.md) | Couche Leaflet filtrable, cohabitation Règle & Middenheim, popups sûrs, deep-link `?pin=`, routage `evenements` et CSS 2 thèmes | Non | C-02a | `feat(cartes): afficher les épingles filtrables, les popups et les liens profonds` |
| [C-03](C-03-edition-epingles-carte.md) | Pose au clic/clavier, sélecteur de cible en mode léger, glisser-déposer, modification & suppression sur `carte.html` | Non | C-02b | `feat(cartes): permettre la pose, le déplacement et l'édition des épingles` |
| [C-04](C-04-navigation-bidirectionnelle.md) | Liens « Voir sur la carte » et « Localiser sur une carte » depuis `pnjs.html`, `enquetes.html` et `app/` mobile (3 zones clients) | Non | C-02b, C-03 | `feat(cartes): ajouter la navigation bidirectionnelle avec les PNJs et les enquêtes` |
| [C-05](C-05-cloture-lot-cartes.md) | Clôture Lot 2 : recette fixtures + émulateurs, déploiement Firebase + vérif index `READY`, bump vers la prochaine mineure libre (`v2.48.0` si `T-06` a été publié en `v2.47.0` avant) | Déploiement `functions,firestore:rules,firestore:indexes` | C-01a à C-04 | `release: v2.X.0 - cartes interactives et épingles PNJ et enquêtes` |

### Lot 3 — Habillages « Handout Warhammer » & Pictogrammes (`H-01` → `H-04`)
Mise en scène immersive des pièces d’enquête textuelles (5 gabarits visuels + tampons + signature + bascule « Texte brut ») et pictogrammes SVG vectoriels de catégories, compatibles avec la CSP stricte mobile.

| Brief | Objet | Serveur / Règles | Dépend de | Commit (français) |
|---|---|---|---|---|
| [H-01](H-01-polices-icones-domaine-handouts.md) | Polices OFL auto-hébergées (`fonts/`), icônes SVG `js/enquetes-icons.js`, champs facultatifs `gabarit`/`tampon`/`signature` sur `documents` | Functions (`domain.mjs`) | T-00 *(ou T-06)* | `feat(enquetes): ajouter les polices locales, pictogrammes SVG et gabarits de documents` |
| [H-02](H-02-moteur-rendu-handouts.md) | Moteur de rendu des 5 gabarits (`parchemin`, `lettre`, `gazette`, `edit`, `carnet`), tampons, signature et bascule « Texte brut » | Non | H-01 | `feat(enquetes): afficher les gabarits handouts Warhammer sur les pièces texte` |
| [H-03](H-03-editeur-apercu-integration-mur.md) | Sélecteur avec aperçu en direct dans l’éditeur, pictogrammes et indices visuels sur les fiches dossier et *(si Lot 1 livré)* le Tableau de liège | Non | H-02 *(et T-02b si présent)* | `feat(enquetes): ajouter l'aperçu handout en direct et les repères sur le dossier` |
| [H-04](H-04-cloture-lot-handouts.md) | Clôture Lot 3 : test automatisé de contraste WCAG AA, recette 2 thèmes + 375 px + CSP mobile, déploiement Functions, bump mineur libre (`v2.49.0` si `T-06` puis `C-05` ont été publiés avant, sinon la prochaine libre) | Déploiement `functions` | H-01 à H-03 | `release: v2.X.0 - habillages handouts Warhammer et pictogrammes d'enquêtes` |

---

## 2. Contraintes transversales et pièges connus

### Architecture, CSP et rendu DOM
- **Modules ES natifs uniquement** : aucun framework, aucun bundler applicatif, aucune dépendance npm chargée côté navigateur. Les seuls bundles précompilés autorisés sont `js/vendor/enquetes-d3.js` et `js/vendor/enquetes-zip.js`, générés par `npm run build:enquetes:vendor`.
- **CSP stricte de `app/index.html`** :
  - `style-src 'self'` : **aucun attribut HTML `style="..."` ni balise `<style>` injectée** dans les composants partagés entre bureau et mobile (`js/enquetes-*`, `js/pnj-*`, `js/mobile/*`). Utiliser uniquement des classes CSS, des attributs SVG (`x`, `y`, `width`, `height`, `transform`, `d`, `rx`, `class`) ou le CSSOM (`element.style.left = ...`).
  - `img-src 'self' data: blob:` : aucune URL d’image distante `https://` dans les composants visibles sous `app/` (utiliser `blob:` via Storage et `new URL('../img/...', import.meta.url).href` pour les assets locaux).
  - `font-src` hérite de `default-src 'self'` : toute police utilisée dans un composant visible sous `app/` doit être auto-hébergée en `.woff2` dans `fonts/` et déclarée dans `css/fonts.css` (avec sa licence `fonts/OFL-*.txt`).
- **Rendu sûr** : préférer `createElement` / `createElementNS` + `textContent` (comme `js/enquetes-workspace.js`). Là où du HTML assemblé est utilisé (`js/pnjs.js`, `L.divIcon`), toute donnée externe ou saisie passe impérativement par `esc()` de `js/utils.js`.

### Thèmes, spécificité CSS et jetons
- **Deux thèmes obligatoires** : sombre (`css/base.css`) et parchemin (`[data-theme="parchment"]` dans `css/theme-parchment.css`).
- **Ordre de cascade et spécificité** : les feuilles dédiées (`css/enquetes-workspace.css`, `css/enquetes-handouts.css`, `css/map-pins.css`) sont chargées **après** `css/theme-parchment.css`. Ne jamais poser de jetons sur `:root` si leurs surcharges dans `theme-parchment.css` n’ont pas une spécificité supérieure : poser les jetons sur le conteneur racine (`.enq-workspace`, `.enq-handout`, `.map-pins-ui`) et leurs surcharges parchemin sur `[data-theme="parchment"] .enq-workspace` (ou déclarer la surcharge `[data-theme="parchment"]` dans la feuille dédiée elle-même).
- **Zéro couleur littérale** (`#...`, `rgb(...)`, `rgba(...)`) dans les fichiers `.js` ou les attributs `style=`. Tout nouveau jeton `--*` doit exister dans les deux thèmes et tenir le contraste WCAG AA (≥ 4,5:1 pour le texte courant).

### Synchronisation domaine, CI, précache et versions
- **Domaines synchronisés (autonomes, sans `import`)** :
  - `functions/src/enquetes/domain.mjs` → `js/data/enquetes-domain.js` via `node tools/sync-enquetes-domain.mjs` (contrôlé par `--check` dans `npm run check` et `npm run test:enquetes`).
  - `functions/src/maps/domain.mjs` → `js/data/map-pins-domain.js` via `node tools/sync-map-pins-domain.mjs` (fichier **sans aucun `import`** ; à ajouter dès `C-01a` à `npm run check` **et** à `.github/workflows/validate.yml`).
- **Service Worker (`sw.js`)** : tout nouveau fichier `.js`, `.css` ou `.woff2` importé par le site doit être ajouté à `ASSETS_LOCAUX` dans `sw.js` **dans le brief qui le crée**. `tools/m6-02-service-worker.test.mjs` vérifie récursivement tous les imports locaux depuis `js/mobile/app.js`.
- **Bump de version** : ne rien bumper dans les briefs intermédiaires. Uniquement dans les briefs de clôture (`T-06`, `C-05`, `H-04`), incrémenter vers la **prochaine version mineure libre** (`v2.X.0` ; depuis `v2.46.0` : `v2.47.0` pour `T-06`) dans `js/layout.js`, `sw.js`, `app/index.html`, `CHANGELOG.md`, et les 7 tests de cohérence de livraison (`tools/fiche-bureau-release.test.mjs`, `tools/m3-04-release.test.mjs`, `tools/m4-05-brouillons.test.mjs`, `tools/m5-03-release.test.mjs`, `tools/m6-03-release.test.mjs`, `tools/m7-01-release.test.mjs`, `tools/m7-02-release.test.mjs`).

### Données personnelles, scénario et Git
- **Dépôt public** (`../00-CONVENTIONS.md` § 8) : aucune adresse e-mail de joueur, aucun nom civil, aucun nom de PNJ réel ni secret du scénario dans le code, les tests, les fixtures ou les messages de commit. Utiliser uniquement des données fictives génériques (ex. « Affaire du Quai », « Marchand suspect », « Gazette de la Cité »).
- **Identité Git unique** : `Ethoril <ethoril@users.noreply.github.com>` (auteur et committer). Vérifier `git log -1 --format='%an <%ae> | %cn <%ce>'` après chaque commit.
- **Messages de commit en français** (`../00-CONVENTIONS.md` § 10) : utiliser les intitulés en français fournis en fin de chaque brief.
- **Ne pas pousser (`git push` / `deploy.ps1`)** entre deux briefs : attendre la clôture de lot et l’accord du MJ pour déployer Firebase puis publier sur `master`.
- **Note Windows TLS / Git** : si `git fetch` ou `git ls-remote` rencontre `SEC_E_UNTRUSTED_ROOT` avec `schannel`, passer `-c http.sslBackend=openssl`.

### Tests et recette locale vs production
- **Tests hors-ligne** : `npm run check`, `npm run lint`, `npm run test:enquetes`, et `node --test <fichier>.test.mjs`.
- **Tests émulateurs Firebase** : `npm run test:enquetes:emulator` (et `node tools/map-pins-emulator.mjs` à partir de `C-01a`). Vérifier qu’aucune variable d’environnement de production n’est définie (`GOOGLE_APPLICATION_CREDENTIALS`, `GCLOUD_PROJECT=campagne-wrpg`). Note : l’émulateur Firestore ne contrôle pas les index composites ; leur disponibilité (`READY`) se vérifie dans la console Firebase lors du déploiement.
- **Recette navigateur (limite App Check)** : App Check n’est actif que sur `ethoril.github.io`, sans jeton de debug — Firestore est donc bloqué sur `localhost` pour les pages connectées (`pnjs.html`, `enquetes.html`, `carte.html`, `app/`).
  - **En local (`node tools/dev-server.mjs`)** : tester le rendu, les interactions et la console sur les fixtures dédiées (`tools/fixtures/enquetes-qa.html` avec `?theme=dark|parchment`, `?role=mj|joueur`, `?layout=mobile`, et `tools/fixtures/carte-qa.html` à partir de `C-02a`). Pour les pages hors fixtures, basculer le thème avec le bouton de thème du site et tester la largeur 375 px via les outils de développement du navigateur (les paramètres `?theme=` / `?layout=` n’existent que sur les fixtures QA).
  - **En production** : effectuer une passe de vérification ciblée pour les scénarios authentifiés MJ/joueur (avec plan de retour arrière `git revert` prêt). Pour `pnjs.html` (`T-04` et `T-05a/b/c`, déjà publiés en `v2.45.0`), la passe est à faire **tout de suite** (§ 1, « Vérifications en production à faire tout de suite »). Pour `enquetes.html`, `carte.html` et `app/`, elle se fait après la clôture du lot concerné.

---

## 3. Prompt de démarrage pour l’assistant (machine domestique)

Pour exécuter un brief à la fois dans une nouvelle session, copier-coller le message ci-dessous en précisant le nom du brief (`T-00`, `T-01`, etc.) :

> Lis d’abord `docs/briefs/00-CONVENTIONS.md` puis `docs/briefs/evolution-enquetes-cartes/README.md`, puis implémente uniquement le brief `docs/briefs/evolution-enquetes-cartes/<NOM-DU-BRIEF>.md` dans ce dépôt statique en modules ES natifs.
> Avant de coder, vérifie les fichiers et fonctions cités dans le brief par rapport au code courant du dépôt. Respecte strictement : zéro couleur littérale en JS, zéro attribut `style="..."` dans les composants partagés (CSP stricte de `app/index.html`), échappement `esc()` ou `createElement`/`textContent`, prise en charge des deux thèmes (sombre et parchemin avec spécificité CSS maîtrisée) et du responsive 375 px, aucune donnée réelle de campagne ni d’adresse e-mail de joueur dans le code ou les tests, et mise à jour de `sw.js` (`ASSETS_LOCAUX`) sans bumper `APP_VERSION` avant le brief de clôture.
> Lance ensuite `npm run lint`, les tests unitaires ciblés, `npm run check` (et les tests émulateur si le brief touche `functions/` ou `firestore.rules`), vérifie visuellement le rendu sur les fixtures locales via `node tools/dev-server.mjs` si applicable, puis fais un seul commit avec l’identité `Ethoril <ethoril@users.noreply.github.com>` et le message en français indiqué en fin de brief — sans faire `git push`.
