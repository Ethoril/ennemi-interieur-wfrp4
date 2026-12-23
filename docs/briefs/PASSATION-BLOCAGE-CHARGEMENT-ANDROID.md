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
