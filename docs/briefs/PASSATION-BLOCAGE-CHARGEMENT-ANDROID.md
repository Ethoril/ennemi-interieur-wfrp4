# Passation — blocage « Chargement des données publiques… » sur le téléphone de David

23/12/2026, 17 h 25 (Paris). Branche `claude/project-thread-s8i699`, à jour avec master (v2.48.8 en ligne).

## Symptôme
Téléphone Android de David (compte MJ), après réinstallation de l'app (v2.48.8, nouvelle icône et nom « JDR ») :
tous les onglets restent sur « Chargement des données publiques… » ; l'onglet Fiches sur « Vérification des accès fiche… ».
Fermer/rouvrir l'app : sans effet. Le site ouvert dans Chrome du téléphone : bloqué aussi.

## Constaté
- Serveur sain : journaux Cloud Functions à 16 h 12-16 h 13 UTC, `getcampaigncapabilities` et `getenquetesession` appelées avec `auth: VALID, app: VALID` (App Check OK).
- Site en ligne sur un profil neuf (navigateur intégré, données du site effacées, sans compte, 375 px) : données publiques chargées, aucune erreur console.
- v2.48.7 et v2.48.8 ne touchent ni Firestore ni la connexion (manifeste, icônes, notes d'enquête, version).
- « Chargement… » = `js/mobile/store.js` : la phase reste `loading` tant que les écouteurs Firestore publics n'ont rien reçu ; aucun délai maximal.
- Hypothèse principale : le cache Firestore persistant du site (IndexedDB `firestore/mobile-public/...`, `persistentMultipleTabManager` dans `js/data/firebase-clients.js:225`), partagé entre l'app et Chrome, est bloqué (onglet endormi qui garde le rôle principal, ou base abîmée). Non prouvé.

## Demandé à David (en attente)
1. Fermer tous les onglets Chrome du site + l'app, rouvrir l'app seule.
2. Essayer en navigation privée (si ça marche, l'hypothèse du stockage local est confirmée).
Dernier recours, seulement avec son accord : vider les données du site (perd les modifications de fiche non envoyées).

## Piste de correctif (non commencée)
Si le stockage local est confirmé : délai maximal sur le premier instantané Firestore ; au-delà, repasser en cache mémoire (`memoryLocalCache`, déjà importé dans `js/mobile/public-runtime.js`) et afficher un message « Réessayer ». Test d'acceptation d'abord (faux SDK dont l'écouteur ne répond jamais).

---
# Suite — 23/12/2026, branche `claude/project-thread-7e2saa` (locale, rien poussé)

## Cause la plus probable
Tout IndexedDB est muet pour le site, pas seulement le cache Firestore. Reproduit dans Chrome sur PC en rendant les ouvertures muettes :
- tout IndexedDB muet : mêmes deux messages figés que la capture de David ;
- cache Firestore seul muet : l'onglet Fiches répond (« Connectez-vous… »), donc ce n'est pas son cas ;
- base de connexion seule muette : les PNJ se chargent, donc ce n'est pas son cas non plus.
Non vérifié sur le téléphone. Les appels serveur de 16 h 12-16 h 13 UTC ne prouvent pas qu'ils venaient du téléphone ; aucun appel relevé entre 16 h 14 et 16 h 22.

## Demandé à David (en attente)
Redémarrer le téléphone, puis ouvrir seulement l'app. Ne pas vider les données du site (brouillons de fiche dans localStorage).

## Correctif (commit 397a487)
`js/mobile/stockage-secours.js`, chargé avant tout module : sonde IndexedDB ; muette 8 s visibles → un rechargement avec IndexedDB masqué (repli Firebase). Données absentes après 20 s → bouton proposé.
Tests : `node --test tools/stockage-secours.test.mjs` ; `npm run check` au vert ; essais Chrome réels au vert, sans compte connecté.

## Reste
1. Traiter la relecture indépendante (lancée).
2. Connexion Google en mode de secours : jamais essayée.
3. Version (v2.48.9), push et publication : feu vert de David requis.

## Mise à jour 17 h 40
- Redémarrage du téléphone et 4G : sans effet. Bouton Google inerte, écran « Vérification de la session… » : reproduit à l'identique avec IndexedDB muet (bouton désactivé). Avec la protection, la fenêtre Google s'ouvre.
- Réseau coupé ou muet (Firestore, Google, fonctions) : écrans différents de ceux de David. Piste écartée en simulation.
- Journaux : les appels de 16 h 12-16 h 13 UTC viennent d'un Android (pas d'un PC), sans preuve que ce soit celui de David. Aucun appel relevé ensuite (vu vers 16 h 32 UTC).
- Relecture indépendante faite : seuils désormais couverts par les tests (vus rouges par mutation), accès à `indexedDB` protégé. Reste mineur : une fausse alerte est possible sur un téléphone très lent (il faut alors se reconnecter).
- Attendu de David : essai en navigation privée, et feu vert pour publier la v2.48.9.

## Mise à jour 17 h 50 — débloqué par le mode de secours
- v2.48.9 en ligne (7fd6acf). Navigateur de David : **Brave** sur Android. Navigation privée : tout marche.
- En mode de secours sur son téléphone : connexion Google et app fonctionnent. Panne du stockage local confirmée ; son origine reste inconnue.
- Le stockage n'est pas réparé. Proposé : récupérer d'abord les modifications de fiche en attente (mode de secours), puis, avec l'accord de David, vider les données du site dans Brave.
- À savoir : bandeau vu, « Mode de secours » seul (sonde muette) ou « anormalement long » + bouton (sonde saine, bases de l'app bloquées). Dans le second cas, rendre la bascule automatique.

## Mise à jour 18 h — téléphone réparé, bascule automatique prête
- David a vidé les données du site dans Brave, tout fermé et rouvert : plus de bandeau, connexion normale.
- Il avait dû appuyer sur le bouton : la sonde répondait, les bases de Firebase non. Désormais, sans PNJ reçus 15 s après le démarrage de l'app, la bascule est automatique (`signalerStockage` dans `js/mobile/ui.js`).
- La relecture a trouvé un défaut critique dans la première version (passage par « syncing » qui désarmait la garde) : corrigé, avec un test sur le vrai store.
- Limites acceptées : une fausse alerte garde le secours jusqu'à la fermeture de l'app ; une saisie en cours non enregistrée pendant ces 15 s serait perdue.
- Reste : feu vert de David, puis version v2.48.10 et publication.
