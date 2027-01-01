## [2.48.17] - 2027-01-01

### Sécurité
- Graphe des PNJ : seuls les joueurs de la campagne et le MJ, connectés avec leur compte, peuvent déplacer les personnages et courber les liens. Un visiteur peut toujours le regarder.
- Un visiteur qui essaie est invité à se connecter, et la page Personnages affiche maintenant « Connexion » ou « Déconnexion » pour tout le monde.
- Le sondage du calendrier reste ouvert sans compte.
- Cache de l’application actualisé.

## [2.48.16] - 2026-12-31

### Application
- L’application s’ouvre avec les fichiers déjà présents sur l’appareil quand ils sont identiques à ceux du site : elle ne redemande que ceux qui ont changé, à chaque ouverture comme après une mise à jour.
- Juste après une mise à jour, l’application ne peut plus garder l’ancien code en mémoire : le navigateur vérifie chaque fichier avant de le réutiliser.
- Cache de l’application actualisé.

## [2.48.15] - 2026-12-31

### Site
- Nouvel accueil : au défilement, on passe de la comète au-dessus d'une ville peinte au calendrier et à ses deux lunes, au groupe, aux rubriques, puis à Morrslieb.
- Les cinq personnages y sont en pied, à l'échelle de leur taille ; un clic ouvre leur fiche.
- Le thème parchemin a sa propre version, avec la ville en gravure.
- L'accueil ne télécharge plus de bibliothèque 3D, et l'application ne la garde plus sur le téléphone.
- Cache de l'application actualisé.

## [2.48.14] - 2026-12-31

### Application
- L’application se met à jour seule : quand on y revient, elle se recharge aussitôt si une nouvelle version est en ligne, puis se remet sur le même écran et à la même hauteur.
- Si une saisie est en cours ou si l’écran a déjà été touché, elle ne coupe rien : le bandeau « Mise à jour disponible » apparaît aussitôt, et son bouton recharge tout de suite. Le bouton de Réglages reste.
- Une mise à jour ne télécharge plus que les fichiers qui ont changé, au lieu de tout le site.
- Cache de l’application actualisé.

## [2.48.13] - 2026-12-28

### Enquêtes
- Application : l’onglet Enquêtes s’affiche bien plus vite. Ses données se chargent dès l’ouverture de l’application et restent prêtes quand on change d’onglet ou qu’on ouvre une enquête.
- L’accès au groupe est vérifié pendant l’affichage au lieu de le bloquer, une fois le compte déjà venu sur l’appareil.
- Rouvrir un document ne redemande plus la liste de ses photos si rien n’a changé.
- Pendant le chargement, l’écran indique « Chargement… » au lieu de « Aucun résultat ».
- Cache de l’application actualisé.

## [2.48.12] - 2026-12-28

### Application
- Liste des PNJ : les portraits s’affichent bien plus vite. L’appareil garde une petite vignette de chacun au lieu de relire l’image entière.
- Un fondu très court accompagne le changement d’onglet, sauf si le téléphone demande moins d’animations.
- Cache de l’application actualisé.

## [2.48.11] - 2026-12-28

### Application
- Les portraits et les photos des Enquêtes déjà vus restent sur l’appareil, même après fermeture : ils ne sont plus retéléchargés à chaque affichage. Une image redevenue secrète est effacée à la prochaine ouverture avec du réseau ; les images d’un compte sont effacées à sa déconnexion.
- Cache de l’application actualisé.

## [2.48.10] - 2026-12-23

### Corrigé
- Application : le mode de secours se lance aussi tout seul quand les données n'arrivent pas dans les 15 secondes parce que le stockage du navigateur est bloqué. Il n'y a plus de bouton à presser dans ce cas.

## [2.48.9] - 2026-12-23

### Corrigé
- Application : elle ne reste plus figée sur « Chargement… » ou « Vérification de la session… » quand le stockage du navigateur ne répond plus. Après 8 secondes, elle se recharge une fois en mode de secours et l'explique dans un bandeau. Rien n'est effacé ; une reconnexion peut être demandée.

## [2.48.8] - 2026-12-23

### Application
- Nouvelle icône : un marteau doré frappé d’un éclair.
- Cache de l’application actualisé.

## [2.48.7] - 2026-12-23

### Application
- Le nom affiché sous l’icône de l’application installée devient « JDR ».

### Enquêtes
- Sur l’accueil, « Mes notes » est un bouton plein.
- Dans une de tes notes, un bouton la fait passer de « moi seul » à « tout le groupe » (« Montrer au groupe ») et inversement (« Garder pour moi seul »), avec ses liens ; l’ancienne version part à la corbeille.
- Une note pour le groupe écrite depuis un document est enfin acceptée : elle est reliée au document par une relation.
- Cache de l’application actualisé.

## [2.48.6] - 2026-12-18

### Fiches (sorts)
- 49 sorts de Reikland Miscellanea (Haies, Sorcellerie, huit Vents) ajoutés au catalogue, proposés selon le Talent de Domaine du personnage.
- Les 8 sorts Slann portent « Domaine de Haute Magie », comme les autres sorts de Haute Magie : leur coût en XP se compte avec eux.
- Cache de l’application actualisé.

## [2.48.5] - 2026-12-13

### Enquêtes (notes)
- Le sélecteur « Audience », grisé et inutile dans l’éditeur d’une note, est remplacé par le bouton « Partager une copie au groupe » (aussi dans le menu ⋯ de la note) : on choisit l’enquête à laquelle rattacher la copie, qui devient un document du groupe ; la note reste privée.
- Cache de l’application actualisé.

## [2.48.4] - 2026-12-13

### Application (mises à jour)
- Une mise à jour publiée juste après une visite ne reste plus bloquée sur l’ancienne version : le worker télécharge ses fichiers sans passer par le cache du navigateur.
- Cache de l’application actualisé.

## [2.48.3] - 2026-12-13

### Enquêtes (photos)
- Les envois de photos et de fichiers ne sont plus refusés par le stockage (règle corrigée).
- Après l’ajout d’une photo, l’éditeur se ferme bien et ouvre le document créé (il restait ouvert et un second « Enregistrer » tombait en conflit).
- Le message « Réorganisation des accès en cours » disparaît à la fin du partage, même éditeur ouvert.
- Cache de l’application actualisé.

## [2.48.2] - 2026-12-12

### Enquêtes (photos)
- « Ajouter une photo » propose enfin un champ pour choisir la photo, envoyée dès la création du document.
- Une photo de téléphone de plus de 10 Mo n'est plus refusée : la limite porte sur la version réduite (original jusqu'à 50 Mo).
- Le téléphone propose l'appareil photo dans les champs de fichier.
- Cache de l'application actualisé.

## [2.48.1] - 2026-12-12

### Enquêtes (téléphone)
- Le menu ⋯ de l'accueil reste entier à l'écran (il débordait à gauche).
- L'onglet « Enquêtes » de la barre du bas ramène toujours à l'accueil Enquêtes, même depuis « Mes notes » ou une enquête ouverte.
- Bouton visible « ＋ Nouvelle enquête » sur l'accueil pour le MJ (l'entrée du menu ⋯ reste).
- Cache de l'application actualisé.

## [2.48.0] - 2026-12-12

### Enquêtes (côté joueur)
- **Vocabulaire simple** : les mêmes mots partout (« enquête », « document », « personne », « note »), un seul bouton principal par écran.
- **« Mes enquêtes »** : la liste montre pour chaque enquête ce qu'elle contient et ce qui est nouveau depuis ta dernière visite ; « Mes notes » rassemble ce que toi seul vois.
- **Une enquête** : tout ce que le groupe a trouvé sur une seule liste, triable (Tout, Documents, Notes, Personnes), avec « ＋ Ajouter à cette enquête » qui propose « Écrire une note », « Ajouter une photo » ou « Relier deux éléments ».
- **« Écrire une note »** : on choisit « Tout le groupe » ou « Moi seul » et de quoi elle parle. Depuis « Mes notes » ou une vue perso, elle reste privée par défaut. Le brouillon reste sur l'appareil, même sans réseau.
- **« Relier »** : une seule boîte en trois étapes (Ceci, Avec, Comment ?) : « Va avec », « Confirme » ou « Contredit ». Deux cartes qui ne peuvent pas être reliées sont refusées sans rien créer.
- **Tableau** : bandeau « Tableau du groupe : tout le monde voit le même », bouton « ＋ Ajouter au tableau » et aide « Touche une carte pour l'ouvrir. Appui long pour la déplacer. ».
- Corrections : focus clavier rendu correctement après fermeture d'une boîte, titres des cartes lisibles en thème sombre.
- Cache de l'application actualisé.

## [2.47.0] - 2026-12-12

### Enquêtes
- **Tableau de liège collaboratif** : l'onglet « Tableau des liens » devient un tableau où pièces, PNJ et notes se posent comme des cartes reliées par des fils (Appuie, Contredit, Complète, Renvoie à). Un joueur voit par défaut le **Tableau du groupe**, partagé avec toute la table, et peut basculer vers **Ma vue perso**. Si deux personnes déplacent le tableau en même temps, il propose « Voir sa version » ou « Garder mes déplacements ». Changer de vue avec des modifications non enregistrées demande confirmation.
- **Cadres nommés** : regrouper des cartes dans un cadre titré et coloré (30 au plus), qui les entraîne quand on le déplace ; création, renommage et redimensionnement sur ordinateur, affichage seul sur téléphone.
- **Miniatures et portraits** : les pièces affichent leur miniature et les PNJ leur portrait, conservés sans clignotement pendant les mises à jour en temps réel.
- **Actions rapides** : « ＋ Post-it » crée une note au centre de la vue (visible du groupe sur le Tableau du groupe, privée sur Ma vue perso) ; « Relier deux cartes » relie deux cartes en deux clics, avec l'audience la plus restrictive des deux.
- **Plein écran et clavier** : zoom, Recentrer, Réorganiser auto, plein écran, déplacement des cartes et des cadres aux flèches, Entrée pour ouvrir, Échap pour quitter.
- Cache de l'application actualisé.

## [2.46.0] - 2026-12-09

### Nouveautés & Corrections (Carnaval · MJ)
- **Agenda par personnage (`carnaval.html`)** : bascule autonome `Tous / Public / Privé MJ` avec compteurs dynamiques (indépendante des cases de la barre d’outils), bloc dédié **« Lieux habituels / Permanents »** (`day: null`), compteurs public/privé dans chaque jour et bouton `Tout déplier / Tout replier`.
- **Ponts de navigation & lisibilité** : accès direct `Voir son agenda (8 jours)` depuis le tiroir `#character-drawer` (avec gestion propre du focus) et `Agenda 8 jours →` depuis `#next-encounter` ; résumé de suivi, alerte de chevauchements du PNJ, badge de rôle `Participant`, descriptions et notes MJ condensées avec déploiement à la demande.
- **Modèle (`js/carnaval-model.js`)** : correction du classement des `rendezvous` (plus affichés comme `Programme`), prise en charge des rendez-vous jalons sans heure de fin (`end: null`) dans `locateCharacter`, support des pistes permanentes `day: null` dans `validateLocationData` et `locateCharacter`, et bornage de la fin par défaut dans `openEvent` après 29 h.
- Cache de l’application actualisé.

## [2.45.1] - 2026-12-08

### Corrections
- **Enquêtes (bureau & mobile)** : style `.enq-button enq-button--primary` rétabli sur les boutons « Relier » des dialogues de liaison (évite le rendu natif gris non stylé).
- **Contributions & PNJs (bureau)** : styles `.m-button`, `.m-button-primary` et `.m-button-danger` ajoutés dans `css/components.css` et `css/theme-parchment.css` (boutons « Se connecter pour contribuer », actions de dialogue et fiches PNJ) ; masquage hors connexion des boutons secondaires de création/édition de relation sur `pnjs.html` pour éviter les doublons côte à côte.
- **Navigation mobile (parchemin)** : fond bordeaux opaque rétabli sur le tiroir burger sous 1600 px pour préserver le contraste des liens.
- **Enquêtes (Tableau des liens & Personnages)** : illustration intégrée pour le cœur du dossier concerné et affichage des portraits des personnages reliés (Storage et repli bureau) dans le graphe et la liste des personnages.
- Cache de l’application actualisé.

## [2.45.0] - 2026-12-08

### Nouveautés (PNJs)
- **Pont Enquêtes en direct (`pnjs.html`)** : la fiche d’un personnage affiche les dossiers d’enquête et pièces liées auxquels l’utilisateur a accès, avec filtre par enquête dans la barre d’outils (chargé paresseusement après connexion, sans double écoute `pnjs` ni modification de la persistance Firestore).
- **Confort MJ** : pastilles et icône discrète « Secret MJ » sur le graphe, la fiche et le tableau pour les personnages masqués aux joueurs ; panneau replié « Notes privées MJ » dans la fiche avec raccourci direct vers l’édition des notes.
- **Graphe PNJ — lisibilité et navigation** : enveloppes visuelles de groupes et de lieux (bouton « Enveloppes »), barre flottante `＋` / `−` / `⌖ Recentrer` et cadrage automatique sur les résultats de recherche.
- **Graphe PNJ — analyse réseau et saisie** : tiroir de filtrage par type de lien, bascule de voisinage `1er degré` / `2e degré`, recherche de plus court chemin « Relier jusqu’à… », filtre texte de cible dans le formulaire de relation et mode Admin `⇢ Relier` en 2 clics sur le graphe.
- Cache de l’application actualisé.

## [2.44.4] - 2026-12-08

### Sécurité
- **Calendrier** : la notification par e-mail après un vote est désormais envoyée par le serveur (au plus un e-mail toutes les 10 minutes, regroupant les votants ; une relève toutes les 15 minutes envoie les votes restés en attente). La collection `mail` n’accepte plus aucune écriture depuis le navigateur.
- Cache de l’application actualisé.

## [2.44.3] - 2026-11-21

### Corrections
- **Choix du compte Google** : la connexion propose toujours la liste des comptes, au lieu de reprendre d’office un compte déjà ouvert (téléphones à plusieurs comptes).
- **Appli mobile, Réglages** : l’adresse du compte connecté est affichée ; un compte sans accès est invité à se déconnecter puis à choisir le compte relié à la campagne.
- Cache de l’application actualisé.

## [2.44.2] - 2026-11-21

### Corrections
- **Connexion unique** : une seule connexion Google pour tout le site, mobile compris (MJ, fiches, enquêtes, contributions). Les Réglages mobiles ne proposent plus qu’un bouton et indiquent le rôle détecté (MJ, joueur ou sans accès).
- **Session conservée** : fermer ou recharger l’application mobile ne déconnecte plus le compte. Les MJ déjà connectés sur mobile doivent se reconnecter une fois.
- **Vérification des droits** : droits de campagne et session Enquêtes gardés en cache quelques minutes, avec un message de chargement, un message d’erreur et un bouton Réessayer.
- Cache de l’application actualisé.

## [2.44.1] - 2026-11-21

### Corrections
- **Contributions joueurs (mobile et bureau)** : création et modification des PNJs et de leurs liaisons entre PNJs pleinement opérationnelles sur l’application mobile (boutons dédiés sur la liste et la fiche PNJ, listes déroulantes Statut / État vital, champ Groupes multilignes, édition sans faux conflit et corbeille accessible depuis la liste).
- **Appli mobile, Réglages** : connexion joueur (fiches, enquêtes, contributions) et connexion MJ proposées par deux boutons distincts, avec déconnexion unifiée.
- **Modales de contribution mobile** : styles CSS effectivement appliqués en thèmes sombre et parchemin.
- Cache de l’application actualisé.

## [2.44.0] - 2026-11-21

- **Carnaval de Middenheim**. La vue PNJ affiche les lieux à l’heure choisie, les itinéraires sur huit jours et les pistes des trois premiers jours. Le MJ peut enregistrer un déplacement pour un créneau.
- Cache de l’application actualisé.

## [2.43.4] - 2026-11-21

- **Carnaval de Middenheim**. Le panneau des PNJ affiche la fiche du tome, avec son résumé et les informations de scénario réservées au MJ.
- Cache de l’application actualisé.

## [2.43.3] - 2026-11-20

### Corrections
- **Appli mobile, PNJs** : connecté en MJ, l’onglet PNJs liste tous les personnages, y compris ceux masqués aux joueurs (signalés « Masqué aux joueurs »), et leur fiche s’ouvre ; à la déconnexion, seuls les PNJs connus des joueurs restent.
- Cache de l’application actualisé.

## [2.43.2] - 2026-11-18

- **Carnaval de Middenheim**. Les cartes de l’agenda MJ affichent une description de chaque événement du programme, avec les présences et les références de pages.
- Cache de l’application actualisé.

## [2.43.1] - 2026-11-18

### Corrections
- **Thèmes** : les contrôles natifs (champs, listes, barres de défilement) suivent le thème, sombre par défaut et clair en parchemin ; les fiches papier des enquêtes restent claires.
- **Barre de défilement dorée** des tableaux de fiche désormais visible aussi sous Firefox.
- **Tables de critiques** : l’ouverture et la fermeture s’animent sur la hauteur réelle, sans le temps mort de la fermeture.
- **Saisie** : Entrée ne valide plus un mot en cours de composition (claviers Android, IME) dans les spécialités et le choix de groupe de PNJ.
- Erreur de nettoyage d’image : la cause d’origine est conservée.
- Cache de l’application actualisé.

## [2.43.0] - 2026-11-17

### Personnages
- **Spécialités visibles** : sur mobile comme sur le bureau, une compétence à spécialité (Discrétion, Art, Divertissement, Chevaucher, Métier, Langue…) affiche ses spécialités connues en boutons ; un clic suffit. Un champ « Nouvelle spécialité » permet d'en saisir une autre, acceptée par le serveur ; « au choix » reste refusé.
- **Mots-clés** : la liste des mots-clés et de leurs types (Haine, Animosité, Préjugé, Sans peur) est désormais générée par l'outil MJ, qui reste la seule source ; le test de cohérence ne dépend plus du dépôt de l'outil.
- Cache de l’application actualisé.

## [2.42.1] - 2026-11-17

### Corrections
- **Compétences « (au choix) »** : une compétence de carrière dont le libellé est « Discrétion (au choix) », « Art (au choix) », etc. n'est plus créée telle quelle dans la fiche. La ligne de base du bureau porte désormais le choix de spécialité, et la cible d'achat comme le serveur refusent un libellé « au choix » sans spécialité choisie.
- Cache de l’application actualisé.

## [2.42.0] - 2026-11-16

- Carnaval : suivi de cour réservé au MJ. Détenteurs de voix (libellé, poids, camp, personnages rattachés) avec bandeau des totaux par camp et changement de camp daté d'après l'horloge ; pour chaque personnage, rencontre datée, attitude envers les PJ, note de suivi et présentations possibles ; filtres « rencontré » et « camp » dans la vue PNJ. Rien n'est écrit dans les fiches PNJ.
- Carnaval : scènes ajoutées de type « rendez-vous », avec badge et filtre, et lieux libres réutilisables.
- Carnaval : messages d'enregistrement visibles dans les dialogues, saisie du panneau conservée lors d'une mise à jour venue d'une autre session, accessibilité au clavier et au toucher améliorée.
- Fiches PNJ : bouton d'insertion d'un gabarit de rubriques dans les notes privées MJ.
- Règles d'accès : champs facultatifs du suivi, toujours réservés au MJ.
- Cache de l’application actualisé.

## [2.41.0] - 2026-11-16

- Fiches : nouveau champ « Monture » (carte au bureau à côté des familiers, avec un nom facultatif et un retrait). Le joueur la choisit parmi la liste des montures du bestiaire de l’outil MJ, que le MJ peut corriger par le même écran ; le mobile n’en affiche qu’une ligne de résumé. Une espèce disparue de la liste reste visible (« monture inconnue ») et ne s’efface que par un choix explicite.

## [2.40.1] - 2026-11-09

- Fiches : choix de libellés de carrière féminins, sans modification des données de carrière utilisées par les règles. Les formes non renseignées conservent le libellé du catalogue.
- Cache de l’application actualisé.

## [2.40.0] - 2026-11-07

- Fiches : l’outil MJ peut réécrire en fin de séance les valeurs durables de la fiche (Destin, Fortune, Péché, Corruption, Base des caractéristiques, Prière, talents et objets retirés ou rendus), par une commande réservée au MJ, avec détection des conflits et annulation.
- Fiches : nouvelle section « Suivi du MJ » en lecture seule (pénitences, séquelles, cicatrices, maladies, mutations).
- Catalogue des objets regénéré (Barrakul).
- Cache de l’application actualisé.

## [2.39.2] - 2026-11-05

- Fiches : ajout du mot-clé Barrakul depuis les Aides de jeu.
- Cache de l’application actualisé.

## [2.39.1] - 2026-11-05

- Fiches : actualisation des sorts, miracles, armes et mots-clés depuis les Aides de jeu. Les fiches enregistrées sont conservées.
- Cache de l’application actualisé.

## [2.39.0] - 2026-11-04

- Fiches V5 : la Chance devient la Fortune (les points déjà enregistrés sont repris), la Résilience et la Détermination disparaissent.
- Fiches : saisie du Péché, des familiers (homoncule ou animal, type, Vent ou espèce, Destin sacrifié) et des mots-clés (Haine, Animosité, Préjugé, Sans peur) avec les cibles de l’outil MJ.
- Fiches : une espèce inconnue est signalée au lieu de calculer un Mouvement et des Blessures au hasard.
- Ancienne fiche retirée : seule la nouvelle fiche reste. Cache de l’application actualisé.

## [2.38.3] - 2026-10-27

- Application mobile : « Rechercher une mise à jour » attend la fin du téléchargement au lieu de répondre « Aucune mise à jour » trop tôt.
- Application mobile : une mise à jour est recherchée quand l’application revient au premier plan (au plus toutes les 5 minutes), sans devoir la fermer complètement.

## [2.38.2] - 2026-10-27

- Fiches : calculs V5 des espèces et actualisation des anciens boucliers, y compris les profils fusionnés ; catalogue et historique des mots clés conservés.
- Cache de l’application actualisé. Les fiches existantes restent inchangées sans action du MJ.

## [2.38.1] - 2026-10-27

- Fiches : catalogue des armes, armures et mots clés aligné sur les Aides de jeu, y compris les PA des boucliers et les états infligés.
- Équipement existant : anciennes définitions conservées lorsque leur version est connue ; comparaison du profil avant actualisation, avec correspondances explicites et signalement des objets à vérifier.
- Cache de l’application actualisé. Les fiches ne sont pas modifiées automatiquement.

## [2.38.0] - 2026-10-21

- Boutons : ils s’enfoncent légèrement dès qu’on appuie, et les effets de survol ne restent plus « collés » sur téléphone.
- En-tête mobile : le bouton de thème ne sort plus de l’écran, et le menu comme le thème offrent une zone de toucher de 44 px.
- Fenêtres vidéo et PNJ : elles s’ouvrent depuis l’élément touché, sans rebond, et la fenêtre vidéo se referme vers lui.
- Volet bas de l’application mobile : un geste rapide vers le bas suffit à le fermer, il résiste quand on le tire vers le haut, et on peut le rattraper pendant qu’il se ferme.
- Titres plus serrés en grande taille ; pulsations de la carte d’indice et de Morrslieb limitées à quelques battements.
- Accessibilité : barre de navigation opaque si l’appareil demande moins de transparence, bordure franche en contraste élevé. Cache actualisé pour l’application installée.

## [2.37.6] - 2026-10-18

- Sorts et miracles : fiches alignés sur les Aides de jeu mises à jour (V5), dont le sort Tempête et le test d’Attaque Rapide.
- Talents : 8 descriptions actualisées (Acrobaties équestres, Attirant, Bénédiction de Lileath, Effraction, Ferveur ardente, Petit, Résistance, Saut carpé). Cache actualisé pour l’application installée.

## [2.37.5] - 2026-10-09

- Talents : descriptions reprises de l’onglet Talents des Aides de jeu, désormais toutes compatibles V5 (19 talents modifiés, dont Garde royal, Retranchement, Grande taille, Danse des épées).
- Un « = » placé en tête de cellule dans le tableau n’apparaît plus au début de la description. Cache actualisé pour l’application installée.

## [2.37.4] - 2026-10-08

- Navigation mobile : barre ancrée au bas de la fenêtre et espace de contenu réservé selon sa hauteur réelle, zone système comprise.
- La navigation générale reste disponible pendant le chargement d’une fiche ; les onglets la remplacent seulement une fois prêts.
- Raccordement d’une ancienne coque HTML encore ouverte pendant une mise à jour. Recette étendue au démarrage réel, aux changements d’écran et au chargement retardé d’une fiche.
- Cache actualisé pour l’application installée.

## [2.37.3] - 2026-10-08

- Défilement mobile : navigation et onglets de fiche placés hors du contenu défilant, avec une hauteur adaptée au bandeau de mise à jour, à la rotation et au texte agrandi.
- Les libellés destinés aux lecteurs d’écran restent dans la zone défilante ; ils ne provoquent plus de débordement de la page.
- Navigation générale contenue en largeur avec du texte à 200 %. Cache actualisé pour l’application installée.

## [2.37.2] - 2026-10-08

- Réglages mobiles : état « Recherche en cours… » dès l’appui sur la recherche de mise à jour, bouton désactivé pendant l’attente et résultat visible à la fin, y compris en cas d’échec réseau.
- Indicateur accessible aux lecteurs d’écran et cache actualisé pour l’application installée.

## [2.37.1] - 2026-10-08

- Fiche mobile : la réserve de défilement suit la hauteur réelle des onglets, zone système comprise, pour afficher entièrement la dernière compétence même avec du texte agrandi ou après une rotation.
- Cache actualisé pour l’application installée.

## [2.37.0] - 2026-10-08

- Armes et boucliers, armures : deux cartouches sur la fiche bureau et onglet Équipement sur mobile ; 205 profils et 55 mots clés issus des aides de jeu, plus huit munitions standard du livre de base.
- Formule et valeur des dégâts et portées dépendant du Bonus de Force ; silhouette avec PA par zone, détail des couches comptées et ignorées, bouclier conditionnel séparé.
- Silhouette illustrée propre à chacun des cinq PJ, en pied et détourée ; tracé générique conservé pour les autres fiches.
- Gestion réservée au MJ : personnalisation à partir d’une base, paramètres des mots clés du référentiel et modèles réutilisables privés. Copies propres à chaque fiche et actualisation explicite depuis le catalogue.
- Type d’objet (arme, bouclier, munition) choisissable par le MJ ; mots clés retirés du référentiel conservés sur l’objet et signalés « hors référentiel ».
- Sauvegarde par commandes serveur avec contrôle de révision et reprise sans doublon ; export et import de l’équipement, y compris depuis l’ancienne fiche.
- Mémo du cumul accessible sur la fiche et en PDF ; effets, talents et pénalités rappelés séparément. Douze portées complétées avec références ; portée du globe de vent empoisonné skaven signalée à confirmer.
- Site, fonction de commande des fiches et règles Firestore à publier ensemble pour activer cette version ; cache préparé.

## [2.36.1] - 2026-10-07

- Corrections MJ des talents : comptage et retrait cohérents des acquisitions regroupées par alias, notamment « Vision sacrée » et « Visions sacrées » ; spécialités distinctes préservées.
- Retour visible après l’ajout d’une correction et lien vers le journal pour saisir le motif et enregistrer le lot ; acquisitions conservées et XP inchangées.
- Tests de régression sur le retrait du doublon, le remplacement du brouillon et l’enregistrement, sur ordinateur et mobile dans les deux thèmes ; cache actualisé.

## [2.36.0] - 2026-10-07

- Référentiel du Drive : descriptions et plafonds des 206 talents, 136 carrières et 558 rangs ; noms français et options entre crochets.
- Achats de talents à 100 XP par prise en carrière, 200 XP hors carrière ; plafonds revérifiés côté serveur et choix épuisés retirés.
- Alias historiques explicites, conservation des acquisitions et XP anciens, avertissement au MJ pour les bonus ; calcul existant de Dur à cuire conservé.
- Magie des Arcanes des Elfes : huit Vents distincts et Qhaysh séparé ; sorts renommés reconnus, sorts retirés conservés sur les fiches et exclus des achats.
- Ajout des Carrières aux aides de jeu, affichage de secours et cartes sans délai cumulatif ; Mots clés limités au nom et à l’effet.
- Ancienne fiche corrigée pour la race et les spécialités ; volet mobile explicite sur les prises actuelles et après achat, puces fiables lors des mises à jour.
- Marqueurs de spécialité reconnus depuis le Drive, alias historique de Béni par Isha, sorts connus reconnus sous leur ancien nom ; annulations créant ou aggravant un dépassement de plafond refusées.
- Cache actualisé ; livraison coordonnée du site et de la fonction requise à cause de la nouvelle version du catalogue de talents.

## [2.35.0] - 2026-10-06

### Documents et enquêtes
- Bureau organisé en trois colonnes : dossiers, pièces du dossier et carnet privé.
- Pièces numérotées sur fiches de parchemin, personnages et chronologie structurés, tableau des liens directement accessible.
- Visionneuse avec épingles numérotées et mode annotation explicite, navigation dans le dossier et fiche de pièce séparée.
- Écrans mobiles distincts, onglets de dossier et menus accessibles au clavier.
- Note rapide privée dans le carnet ou la feuille mobile, brouillons conservés en cas d’erreur ou hors connexion.
- Thèmes sombre et parchemin, focus et mouvement réduit vérifiés ; aucun changement de services, de schéma ou de données.
- Correctifs de recette : lecture mobile et curseur préservés lors des mises à jour, cibles valides de note rapide, boutons lisibles sur papier, audience des épingles, titres structurés, menus et historique accessibles, zoom conservé et miniatures mises en cache.

## [2.34.0] - 2026-10-06

- Remplacement de l’espace Enquêtes par les documents, dossiers d’enquête et carnet personnel partagés entre bureau et mobile.
- Liens PNJ, pièces dans plusieurs affaires, relations, chronologie, graphe personnel, annotations d’images et export ZIP.
- Audiences séparées, conflits de révision, brouillons, fichiers versionnés, corbeille et cascades reprenables.
- Import rejouable des anciens indices, sauvegarde protégée et activation unique.

## [2.33.0] - 2026-10-06

- **Fiche bureau** : nouvelle disposition en trois colonnes, caractéristiques avec bonus doré, liste fusionnée des compétences, talents, sorts et miracles. Le journal s’aligne sous les deux premières colonnes ; l’inspecteur reste visible au défilement.
- **Achats contextuels** : détails et achats depuis chaque caractéristique, compétence, talent, sort, miracle et puce manquante de carrière. Coût, total et XP restantes affichés avant l’achat ; commandes existantes et reprise sans double débit.
- **Suivi en séance et MJ** : points de Chance et Détermination, blessures, corruption et notes enregistrés automatiquement ; corrections groupées, gains, dépenses libres et annulations réservés au MJ.
- **Compatibilité** : ancienne fiche conservée dans le menu, retour au mobile maintenu, thèmes sombre et parchemin, lecture seule et achats désactivés hors connexion. Le mobile, le serveur et les règles partagées restent inchangés.

## [2.32.4] - 2026-10-06

- **Caractéristiques (mobile)** : sur l’onglet Principal, la ligne de bonus (« B3 ») disparaît. L’abréviation est plus grande et en clair, et le total met le bonus en valeur : pour « 34 », le « 3 » est doré et le « 4 » reste blanc. Le lecteur d’écran annonce toujours le bonus.
- **Compétences épinglées (mobile)** : l’onglet Principal affiche cinq emplacements que le joueur remplit lui-même (« Choisir une compétence »), au lieu des cinq compétences les plus hautes. Toucher une compétence épinglée permet de la changer ou de la retirer. Le choix est enregistré dans la fiche et suit le joueur d’un appareil à l’autre ; une compétence qui n’existe plus laisse simplement l’emplacement vide. Côté serveur, les fonctions de la fiche acceptent désormais ce nouveau champ : elles doivent être redéployées avec cette version.
- **« Toutes » (mobile)** : le lien « Toutes » de l’onglet Principal ouvre toujours la liste complète des compétences, même après un passage par Talents ou Sorts, une recherche ou un filtre.

## [2.32.3] - 2026-10-06

- **Listes dans les volets (mobile)** : les listes longues des volets « Apprendre un miracle », « Apprendre un sort », « Apprendre une compétence » et « Changer de carrière » étaient coupées à mi-hauteur et ne défilaient pas ; elles défilent désormais jusqu’au dernier élément.

## [2.32.2] - 2026-10-06

- **Destin et Résilience (mobile)** : sur l’onglet Principal de la fiche, « Destin » et « Résilience » passent au premier plan, chacun avec ses points (un point plein par point de valeur, plus un point vide pour en ajouter) ; Chance et Détermination restent affichées en nombres, en dessous. Toucher un point plein brûle les points jusqu’à lui, toucher le point vide en ajoute un, après une confirmation qui rappelle que brûler un point est définitif et qu’ajouter un point est normalement accordé par le MJ. Si la Chance (ou la Détermination) dépasse alors le nouveau maximum, elle y est ramenée. La modification est gardée en brouillon hors connexion et envoyée au retour du réseau ; les points sont désactivés sur une fiche en lecture seule.
- **Conflits (mobile)** : si une valeur de la fiche a changé ailleurs pendant une modification, un bandeau indique les deux versions et propose de garder la sienne ou de prendre celle du serveur.
- **Sorts** : le catalogue ne contient plus de sorts en double ; Métal changeant, Serres d’Ambre, Protection de Phâ, Filet d’Amyntok, Caresse de Laniph, Drain et Linceul d’Invisibilité peuvent de nouveau s’apprendre.

## [2.32.1] - 2026-10-06

- **Talents à choisir (mobile)** : les talents de carrière « au choix » (Savoir-vivre, Haine…) et ceux à alternatives (Sens aiguisé (Goût ou Toucher)) s’achètent désormais depuis la fiche sur téléphone. On choisit la spécialité dans le volet d’achat, ou on en saisit une autre pour les talents « au choix ». Les spécialités déjà acquises sont signalées.
- **Talents à alternatives** : choisir une option d’un talent de carrière du type « Sens aiguisé (Goût ou Toucher) » compte désormais comme talent de carrière, sur le bureau comme sur mobile : il coûte 100 XP au lieu de 200 et valide le talent du rang.
- **Sorts et miracles (mobile)** : l’onglet Sorts de la fiche s’affiche aussi quand les sections Sorts ou Prières sont activées sur le bureau, même sans en posséder. Les boutons « Apprendre un sort » et « Apprendre un miracle » ouvrent une recherche dans le catalogue (sans accents, avec des puces de type pour les sorts) ; le choix mène au volet d’achat, avec la description et le coût du palier, comme sur le bureau.
- **Nouvelles compétences (mobile)** : le bouton « Apprendre une compétence » de l’onglet Aptitudes permet d’acheter une première compétence avancée, même sans en posséder le groupe (une première Langue, par exemple). La recherche (sans accents) porte sur les compétences du référentiel publié ; les compétences de la carrière actuelle sont signalées et les groupes mènent au choix de la spécialité, ou à une saisie libre.
- **En-tête mobile** : à très grande taille de texte (200 % sur un écran de 320 px), le nom du personnage passe à la ligne au lieu d’être tronqué et le bouton ⋯ ne chevauche plus le surtitre. Les boutons Retour et ⋯ font désormais 44 px sur tous les écrans, et les titres longs passent à la ligne au lieu d’être coupés.

## [2.32.0] - 2026-10-06

- **Fiche de personnage sur téléphone** : la fiche s’ouvre désormais dans l’application, avec quatre onglets (Principal, Aptitudes, Carrière, Journal). On y consulte ses caractéristiques et ses compétences, on cherche une aptitude, on achète des avances de caractéristique, de compétence ou de talent, on prend un rang ou on change de carrière, puis on suit son expérience et ses notes dans le journal. L’export de la fiche est dans le menu ⋯. Les achats demandent d’être en ligne.
- **Nom et race** : seul le MJ peut désormais les modifier. Les champs sont grisés pour les joueurs sur la fiche du bureau, et le serveur refuse aussi la modification.
- **Fiche du bureau** : une forme de compétence regroupée dans Référentiels compte maintenant comme compétence de carrière, et l’achat n’est plus refusé pour un prix qui aurait changé.
- **Ancienne fiche** : le lien reste disponible dans le menu ⋯ pendant quelques versions, le temps de s’habituer à la nouvelle.

## [2.31.1] - 2026-10-05

### Référentiels
- Filtre par défaut « Tout sauf variantes reliées » : noms principaux et formes à organiser visibles ; variantes accessibles via les autres filtres.

## [2.31.0] - 2026-10-05

### Référentiels
- Interface repensée en trois étapes : choisir les formes, définir la compétence, vérifier et publier.
- Une sélection persistante et un seul nom principal modifiable, avec aperçu des variantes reconnues.
- Liste complète sans pagination, recherche sans accents, filtres et accès à la sélection sur mobile.
- Création explicite d’une compétence avancée lorsque les formes sont toutes absentes du catalogue, avec choix de sa caractéristique.
- Enregistrement du brouillon lors de chaque validation, annulation de la dernière modification et récupération après erreur réseau.
- Publication simplifiée : décisions explicites sur les doublons, avances de la ligne choisie proposées et bouton activé une fois les arbitrages complets.

## [2.30.1] - 2026-10-05

### Corrigé
- Référentiels : cocher une forme actualise la compétence sélectionnée sans perdre le regroupement en cours.
- « Appliquer le nom principal » relie les formes cochées au nom affiché, même si ce nom est inchangé.
- Confirmation et erreurs visibles dans le panneau de sélection ; retour explicite si le nom est déjà principal.

## [2.30.0] - 2026-10-05

- Référentiels : inventaire des formes de compétences et de leurs usages, filtres, regroupement par sélection multiple et choix explicite de la forme principale.
- Fiches, carrières et achats XP : affichage et propositions issus du référentiel publié, variantes reconnues sans doublons, calcul des tarifs aligné sur les équivalences MJ.
- Brouillon enregistré avant la prévisualisation, migration des doublons avec arbitrage des avances et conservation des identifiants et historiques.

## [2.29.3] - 2026-10-05

- **Fiches mobile** : la politique de sécurité autorise le point d’échange réellement utilisé par App Check pour vérifier l’application. Les refus de sécurité et les erreurs du service d’accès affichent désormais des messages distincts, sans annoncer systématiquement une perte de connexion.

## [2.29.2] - 2026-10-05

- **Accès mobile** : les relations publiques sont chargées avec des requêtes limitées aux deux PNJ visibles, compatibles avec les règles de sécurité renforcées. Le chargement fonctionne aussi dans la connexion publique séparée de la session MJ ; le masquage d’un PNJ ferme les anciens abonnements et retire immédiatement ses relations.

## [2.29.1] - 2026-10-05

- **Migration des fiches** : la confirmation demande l’identifiant de la fiche dans une modale intégrée à l’application, compatible avec les navigateurs intégrés qui bloquent les invites natives.

## [2.29.0] - 2026-10-05

- **Fiches et XP** : sauvegardes par commandes atomiques, fusion des champs compatibles et choix explicite en cas de conflit. Achats calculés côté serveur, reprise sans double débit, annulation contrôlée et corrections MJ motivées et historisées.
- **Rangs de carrière** : achèvement calculé automatiquement avec le seuil de 5 × le rang pour les caractéristiques et huit compétences de carrière, plus un talent du rang actuel.
- **Contributions joueurs** : création et édition des PNJ, indices et relations publics avec les comptes existants, sans accès aux secrets MJ. Historique et corbeille restaurable ; suppression joueur limitée à ses créations.
- **Référentiels MJ** : alias explicites de compétences et talents, descriptions locales prioritaires sur la base Sheets, aperçu des impacts et arbitrage des collisions avant migration des fiches.
- **Fiche mobile** : accès protégé depuis le site mobile, interface adaptée au téléphone et brouillons locaux ; validation des achats uniquement en ligne.
- **Visionneuse de carrière** : aperçu du rang suivant, choix du rang, cumul et modale de consultation de toutes les carrières, sans modification du personnage.
- **Activation** : les fiches anciennes nécessitent une migration MJ avec sauvegarde protégée avant de reprendre les écritures.

## [2.28.3] - 2026-10-04

- **Positions PNJs** : le masquage d’un personnage annule le refus transitoire de l’ancien abonnement aux positions. Un message d’erreur de lecture disparaît lorsque la synchronisation reprend, sans effacer les erreurs de sauvegarde.

## [2.28.2] - 2026-10-04

- **Synchronisation PNJs** : les changements s’affichent dès réception sans attendre les portraits. Les images inchangées restent en mémoire et les nouveaux portraits apparaissent en arrière-plan.
- **Graphe PNJs** : les modifications du nom, de la description et du portrait conservent le graphe et sa simulation. Les abonnements temps réel restent actifs après une sauvegarde MJ.

## [2.28.1] - 2026-10-04

- **Graphe PNJs** : les relations réciproques exactes restent une seule liaison, avec une flèche à chaque extrémité, un seul libellé et une seule poignée. Les relations de nature différente entre les mêmes personnages restent séparées.
- **Courbure partagée** : le réglage et le retour automatique sont enregistrés ensemble pour les deux sens. Les anciens réglages divergents conservent la dernière valeur explicite ; les modifications de relation préservent cette courbure commune.

## [2.28.0] - 2026-10-04

- **Graphe PNJs** : courbes automatiques stables qui distinguent les liaisons entre les mêmes personnages, y compris les sens réciproques. Les libellés suivent leurs tracés.
- **Graphe PNJs** : un clic sur une liaison affiche une poignée déplaçable et un curseur pour ajuster sa courbure, avec retour au mode automatique. Le tracé est enregistré et partagé entre MJ et joueurs, y compris après rechargement. Réglage accessible au clavier et dans le plein écran.
- **Accès** : les joueurs ne peuvent modifier que le tracé des relations visibles ; le contenu, les endpoints et la visibilité restent contrôlés par le MJ. Les modifications d’une relation préservent les courbes indépendantes de chaque sens.

## [2.27.0] - 2026-10-03

- **Graphe PNJs** : les déplacements sont enregistrés automatiquement et partagés en temps réel entre tous les écrans, joueurs compris. Les positions des PNJs masqués restent réservées au MJ. Le graphe conserve les positions après rechargement et changement de filtres.
- **Graphe PNJs** : bouton plein écran avec les filtres, le dossier sélectionné et les dialogues d’édition dans la même vue, avec une disposition adaptée au mobile.
- **Filtres PNJs** : groupes rangés dans un tiroir repliable avec un compteur des groupes sélectionnés.

## [2.26.0] - 2026-10-03

- **PNJs** : plusieurs groupes par personnage, ajout et retrait individuels, suggestions des groupes existants et prévention des doublons de casse, accents et espaces. Les fiches, le tableau, les filtres et les brouillons mobiles prennent en compte tous les groupes ; les anciens groupes restent compatibles.

## [2.25.3] - 2026-10-03

- **PNJs (MJ)** : la vue Tableau propose un bouton « ＋ Relation » pour chaque personnage, qui ouvre directement le formulaire de relation de sa fiche.

## [2.25.2] - 2026-10-03

- Le Carnaval utilise toute la largeur disponible, avec deux colonnes sur grand écran et une disposition adaptée aux tablettes et mobiles. Les commandes et les noms longs se répartissent sans déborder.

## [2.25.1] - 2026-10-03

- Le panneau PNJ du Carnaval reste ouvert sans bloquer le calendrier, la carte ou la navigation. La touche Tab permet de quitter la fiche ; Échap la ferme en conservant le fonctionnement des dialogues d'édition et d'association.

## [2.25.0] - 2026-10-03

### Ajouté

- **Carnaval (MJ)** : programme par jour, lieu et PNJ, heure de jeu manuelle, présences individuelles, prochaine rencontre et chronologie secrète. Fiches PNJ reliées à leurs données actuelles dans un panneau latéral.
- **Carnaval (MJ)** : adaptations du programme, annotations de scène, retour à la source, signalement des chevauchements et sauvegarde partagée avec détection des conflits.
- **Cartes** : carte publique de Middenheim, zoomable et partagée avec le Carnaval.

### Accès et données

- Le programme et le suivi du Carnaval sont réservés au MJ authentifié par les règles Firestore. Le fichier d'initialisation reste hors du dépôt public et s'importe depuis la session MJ.
- La déconnexion retire les données privées et leurs ressources ; le Carnaval n'ajoute aucun cache persistant de données MJ.

## [2.24.1] - 2026-09-28

### Corrigé

- **Application mobile (MJ)** : un lien vers une fiche ou une enquête, ouvert par un MJ déjà connecté, reste sur l'écran demandé au lieu de revenir à la liste des PNJs.
- **PNJs (bureau)** : les filtres ne sont plus recréés à chaque mise à jour des données ; la pastille en cours de sélection garde le focus.

### Accessibilité

- **PNJs (bureau, MJ)** : les fenêtres d'édition d'un personnage et de cadrage du portrait deviennent de vraies boîtes de dialogue : elles retiennent le focus, se ferment avec Échap et le rendent au bouton qui les a ouvertes.
- **Confirmations** : la fenêtre de confirmation annonce son titre et son message, sur toutes les pages qui l'utilisent.

## [2.24.0] - 2026-09-28

### Amélioré

- **PNJs, statut** : chaque portrait porte un sceau de cire dont la couleur et le glyphe (coche, croix, double trait, point d'interrogation) donnent le statut, sur le bureau comme sur mobile ; il se lit sans distinguer les couleurs.
- **PNJs, défunts** : le portrait passe en grisaille, marqué de la porte de Morr, au lieu d'une carte à demi effacée ; le nom reste lisible. Un sort inconnu se signale par un anneau pointillé.
- **PNJs, graphe (bureau)** : les personnages deviennent des médaillons, le titre compact rend au graphe la hauteur de l'écran, le réseau se recadre en entier quand la fiche s'ouvre ou se ferme, et reste lisible autour d'elle.
- **PNJs, fiche (bureau)** : la fiche s'ouvre en dossier de 420 px à droite, portrait en bandeau et relations orientées (→, ←, ↔) ; la barre d'outils et le graphe se resserrent au lieu d'être recouverts.
- **PNJs, liste mobile** : les personnages se rangent par lieu sous des en-têtes qui restent visibles au défilement ; recherche et filtres tiennent sur une ligne, et des puces rapides (Tous, Alliés, Neutres, Ennemis, Décédés) filtrent d'un geste.
- **PNJs, fiche mobile** : portrait en bandeau, statut et état vital sous le nom, relations orientées et colorées comme au bureau.

### Corrigé

- **Application mobile** : les boutons censés être masqués le sont enfin (retour sur la liste, « ⋯ » hors de l'écran Réglages, « Nouveau PNJ » chez les joueurs, boutons de la bannière d'installation).
- **Application mobile** : Cinzel et Crimson Text, désormais hébergées avec le site, remplacent Georgia.
- **Application mobile** : le titre « PNJs » n'est plus répété, l'état vital s'écrit Vivant, Décédé ou Inconnu, et les boutons restent lisibles au survol comme au focus.
- **PNJs (bureau)** : plus de séparateurs « | » orphelins ; filtres, relations et boutons prennent la police du site ; le filtre Vivant affiche Vivant, Décédé, Inconnu.
- **PNJs (bureau)** : les libellés de relation ne s'écrivent plus à l'envers ; en thème parchemin, le contour des personnages retrouve sa couleur et la légende redevient lisible.
- **PNJs (bureau)** : une fiche ouverte depuis un lien (une enquête, par exemple) ne se rouvre plus à chaque mise à jour des données.
- **PNJs (bureau, MJ)** : modifier ou supprimer une relation réciproque traite de nouveau les deux sens.
- **PNJs (mobile)** : une fiche s'ouvre toujours en haut, nom visible, même depuis une liste défilée.

### Accessibilité

- **PNJs (bureau)** : graphe et tableau se parcourent au clavier ; un double anneau montre le personnage qui a le focus, et la vue le ramène dans le cadre ; la fiche reçoit le focus, se ferme avec Échap et le rend au personnage d'origine ; Échap ne ferme que le formulaire de relation en cours.
- **PNJs (bureau)** : les boutons de vue, de couleur et de filtre annoncent leur état, la recherche est nommée et les titres de la fiche suivent la hiérarchie.
- **PNJs (mobile)** : groupe, lieu, statut et état vital des cartes sont lus ; ouvrir une fiche annonce le nom du personnage, et le retour ramène à sa carte ; le formulaire PNJ retrouve l'indicateur de focus du site.
- **Contrastes** : « Ennemi », le texte des relations et les pastilles du tableau dépassent 4,5:1 dans les deux thèmes ; les pastilles « oui » et « non » du Calendrier retrouvent un contraste suffisant.

## [2.23.1] - 2026-09-27

### Corrigé

- **Aides de Jeu & Règles** : ouvrir une table de critiques, d'incantations imparfaites ou de mutations ne coupe plus la suite de la section ; tout le contenu se lit de nouveau en faisant défiler la page.

## [2.23.0] - 2026-09-24

### Amélioré

- **Navigation entre les pages** : la barre du haut reste immobile et le contenu change en fondu, au lieu du clignotement habituel (Chrome, Edge, Safari ; les autres navigateurs naviguent comme avant).
- **Chargements** : Enquêtes, Calendrier et Aides de Jeux affichent des blocs à la forme du contenu attendu pendant la récupération des données.
- **Animations** : mouvements plus nets sur tout le site ; la fenêtre de confirmation s'ouvre et se ferme en fondu, et le menu glisse sans à-coup.
- **Réduire les animations** : le réglage du système est désormais respecté sur l'ensemble du site.

### Corrigé

- **Barre de navigation** : plus aucun lien coupé sur un écran d'ordinateur ; le menu déroulant prend le relais sous 1440 px de large.
- **Fenêtre de confirmation** : elle s'affiche de nouveau au centre de l'écran, et non plus en haut à gauche.
- **Champs de recherche** : PNJs et Enquêtes utilisent la police du site.

### Accessibilité

- **Menu** : il annonce son état ouvert ou fermé, se ferme avec Échap, et ses liens ne sont plus atteignables au clavier quand il est fermé.

## [2.22.3] - 2026-09-23

### Amélioré

- **Règle des cartes** : le clic droit termine le trajet et fige les distances sans effacer le tracé. Le chemin rouge, plus épais, reste visible jusqu'à l'action Effacer.
- **Partage du trajet** : un aperçu PNG réunit la carte, le chemin et un cartouche des distances et durées de voyage, avec téléchargement et partage natif sur les appareils tactiles compatibles.

## [2.22.2] - 2026-08-25

### Corrigé

- **Reprise de synchronisation mobile** : « Réessayer » ferme désormais proprement la connexion
  publique en échec puis utilise une session de secours en mémoire et un transport Firestore plus
  compatible avec certains réseaux Android. Les doubles touchers ne lancent qu’une seule reprise.
- **Diagnostic réseau** : les échecs réseau App Check sont classés hors ligne sans exposer leur
  détail technique ; une reprise confirmée par le serveur efface l’erreur affichée.

### Préparation

- **Correctif local** : `v2.22.2` répond au blocage persistant observé sur l’installation Android
  après la publication de `4e695f2` / `v2.22.1`. Aucune donnée ni règle Firebase n’est modifiée.

## [2.22.1] - 2026-08-25

### Corrigé

- **Statut PNJ non dupliqué** : la liste et la fiche PNJ n’affichent plus une seconde copie de
  « Synchronisé avec le serveur » au milieu de l’écran. Le statut global reste visible dans la
  barre supérieure ; les avertissements et actions propres à chaque vue sont conservés.

### Validation

- **Correctif publié** : `4e695f2` publie `v2.22.1` après validation locale et workflows GitHub
  verts. Le retour Android suivant a révélé un blocage persistant de la synchronisation publique,
  traité séparément dans `v2.22.2`.

## [2.22.0] - 2026-08-25

### Ajouté

- **Démarrage mobile de la PWA** : le manifeste conserve l’identité historique de l’application
  mais lance désormais `./app/index.html`. Une installation créée avec l’ancien démarrage racine
  rejoint également `/app/` au prochain lancement autonome, sans rediriger les onglets bureau.
- **Découverte publique** : l’accueil et la navigation bureau proposent une version mobile
  facultative de PNJs et Enquêtes, fondée sur les mêmes données Firestore.
- **Maintenance finale** : le README documente l’architecture commune, le précache, les règles de
  sécurité et la checklist d’évolution des deux interfaces.

### Validation

- **Activation publiée** : le commit `f1d0fdc` publie `v2.22.0` après 462/462 tests et deux
  workflows GitHub verts. L’installation existante ouvre désormais l’interface mobile ; le retour
  Android a ensuite révélé uniquement le doublon visuel du statut de synchronisation corrigé en
  `v2.22.1`. iOS demeure explicitement non validé.

## [2.21.8] - 2026-08-25

### Corrigé

- **Installation toujours accessible** : Réglages conserve désormais une action d’installation
  quand Chrome ne fournit pas ou ne redéclenche pas sa fenêtre native après une mise à jour. Le
  bouton natif reste prioritaire ; sinon l’interface indique le chemin manuel par le menu du
  navigateur. L’aide reste masquée lorsque l’application est déjà ouverte en mode installé.

### Validation

- **Publication cachée contrôlée** : `3386741` publie `v2.21.8` sans modifier Firebase, le manifeste
  ou le démarrage historique. L’action d’installation reste accessible et l’installation Android
  réussit ; son lancement sur le site bureau confirme que la bascule `start_url` doit être livrée
  séparément par M7-02.

## [2.21.7] - 2026-08-25

### Corrigé

- **Confidentialité du cache PWA** : les scripts reCAPTCHA servis par `www.gstatic.com` sont
  désormais traités comme des ressources Auth/App Check protégées. Ils restent servis par le
  réseau et ne peuvent plus entrer dans Cache Storage.
- **Migration du cache réel** : le nouveau cache `wfrp-cache-v2.21.7` remplace le cache
  `v2.21.6` observé sur Chrome ; l’activation supprime l’ancien cache et le test de migration
  couvre explicitement une entrée reCAPTCHA héritée.

### Validation

- **Publication cachée contrôlée** : le commit `d42e1cd` publie `v2.21.7`. GitHub Validate et Pages
  sont verts ; après activation volontaire, Chrome affiche interface et worker `v2.21.7`, avec
  122 entrées de cache, aucune ressource protégée et aucune réponse opaque. Les données Firebase,
  le manifeste, le démarrage historique et l’absence de lien public `/app/` restent inchangés.

## [2.21.6] - 2026-08-25

### Corrigé

- **Connexion MJ mobile** : la popup Google est désormais proposée dès le premier geste,
  ce qui évite les retours Firebase par redirection non récupérés sur les navigateurs mobiles.
  Les marqueurs de redirection laissés par `v2.21.5` sont consommés et nettoyés sans boucle ;
  la redirection reste uniquement disponible avec un SDK qui ne fournit pas l’API popup.
- **Messages Auth** : le parcours conserve une action « Connexion Google » claire après une
  erreur, sans demander une seconde fenêtre au premier essai.

### Validation

- **Publication cachée et recette Android** : le commit `5dc077b` publie l’interface et le worker
  `v2.21.6` sans annoncer `/app/` ni modifier le démarrage historique. Sur Android, le premier
  geste ouvre bien la fenêtre Google et le retour établit une session MJ active. Les scénarios
  d’annulation, de reprise et la matrice Android complète restent à exécuter séparément.

## [2.21.5] - 2026-08-25

### Corrigé

- **Connexion MJ mobile** : la CSP de la coque `/app/` autorise désormais l'origine exacte
  `https://apis.google.com` chargée dynamiquement par le SDK Firebase Auth pour Google Sign-In.
  Aucun élargissement de `connect-src` ou `frame-src` n'est ajouté.

### Préparation

- **Candidat local non publié** : la coque précachée, le Service Worker et les métadonnées passent
  en `v2.21.5` / `wfrp-cache-v2.21.5`. Ce correctif n'est ni poussé ni déployé ; la version
  actuellement publiée reste `v2.21.4` jusqu'à validation Auth réelle.

## [2.21.4] - 2026-08-25

### Synchronisation mobile

- **Confirmation serveur observable** : les abonnements Firestore demandent désormais les
  métadonnées afin de distinguer une lecture cache d'une confirmation serveur lorsque les données
  sont identiques. Le statut « synchronisation en attente » peut ainsi disparaître correctement.

### Préparation

- **Publication cachée** : le commit `58fe964` publie `v2.21.4` sans modifier le démarrage
  historique ni ajouter de lien public vers `/app/`. La confirmation Android indique désormais
  « Synchronisé avec le serveur » après la confirmation Firestore.

## [2.21.3] - 2026-08-25

### Accessibilité mobile

- **Titre de document contextualisé** : les écrans mobiles mettent à jour le titre du document
  selon la route (liste, détail, création, édition, réglages ou adresse inconnue), sans exposer
  d'identifiant ni de donnée Firestore.

### Préparation

- **Publication cachée** : le changement touche la coque `app/index.html` précachée et incrémente
  donc le cache. Le commit `712417f` publie `v2.21.3` sans changer le démarrage historique ni
  ajouter de lien public vers `/app/`.

## [2.21.2] - 2026-08-25

### Validation

- **Recette Android** : version témoin sans changement fonctionnel, destinée à valider de bout en
  bout le bouton corrigé du bandeau de mise à jour livré en `v2.21.1`.

## [2.21.1] - 2026-08-25

### Corrigé

- **Mise à jour Android** : le bouton du bandeau réutilise désormais la même vérification fiable
  que Réglages, respecte les brouillons en cours et ne déclenche qu’un seul rechargement.
- **Bandeau PWA** : il disparaît dès qu’aucune mise à jour n’attend ; l’installation reste proposée
  dans Réglages et aucun callback tardif ne peut réafficher le bandeau après fermeture de la page.

## [2.21.0] - 2026-08-25

### PWA — validation et clôture M6-03
- **Recette locale documentée** : le cycle d’installation volontaire, la bannière de mise à jour,
  le rechargement unique et le relancement hors ligne de `/app/` depuis le Service Worker sont
  consignés avec leurs limites de preuve.
- **Version/cache alignés** : `APP_VERSION` et `wfrp-cache-v2.21.0` remplacent la version M6-02
  afin de diffuser la coque et les contrôles PWA stabilisés.
- **Activation publique différée** : le manifeste conserve son `start_url` historique et aucune
  page bureau ne promeut `/app/` ; le déploiement `master` reste bloqué en attente d’une
  autorisation spécifique.

### Vérification
- Contrôles automatiques lint, graphe, accessibilité statique, sécurité de cache, syntaxe et
  régressions bureau/mobile exécutés localement.
- Android physique et inspection réelle de Cache Storage restent à exécuter ; iOS est explicitement
  différé. Aucun test de production, déploiement ou installation physique n’est revendiqué.

## [2.20.0] - 2026-08-25

### Mobile — clôture Enquêtes
- **Parcours joueur et MJ** : le carnet public, les fiches, les liens PNJ, la recherche, la publication, les illustrations, les brouillons, les conflits et la reprise des nettoyages sont livrés dans la coque mobile.
- **Confidentialité et résilience** : les secrets restent MJ-only, les images protégées restent hors cache applicatif, et les états d’erreur/reprise restent fail-closed sans exposer de chemin ou d’URL.
- **Clôture M5-03** : version, cache, graphe d’imports, CSP et contrôles d’absence d’activation publique sont documentés et testés ; `/app/` reste hors précache, manifeste et navigation publique jusqu’aux lots d’installation/annonce.

### Vérification
- Contrôles automatisés lint, smoke, syntaxe, graphe mobile, CSP, confidentialité, dépôts et régressions bureau/mobile exécutés localement.
- Les quatre runners de règles Firestore/Storage ont été rejoués sur les émulateurs Firebase locaux avec un code de sortie nul, sans accès à la production.
- Recette Android physique à effectuer ; recette iOS explicitement différée. Aucun test Firebase de production, déploiement ou recette physique n’est revendiqué par cette clôture.

## [2.19.0] - 2026-08-25

### Mobile — administration PNJs
- **Brouillons publics et conflits** : les champs publics sont conservés localement dans un format versionné et allowlisté, sans notes, portrait, blob, URL ni jeton ; les écritures MJ restent en ligne uniquement.
- **Résolution explicite** : les versions publiques et privées sont revalidées avant écriture ; un conflit peut être rechargé, copié ou forcé après une seconde confirmation MJ, sans recréation silencieuse d’un document supprimé.
- **Clôture M4** : statuts d’enregistrement, hors ligne, conflit et reprise sont annoncés ; l’effacement des brouillons est disponible dans les réglages.

### Vérification
- Tests comportementaux des brouillons, quotas, expiration, conflits et cycle de vie ajoutés. La recette Android est différée ; la recette iOS reste différée.

## [2.18.0] - 2026-08-25

### Mobile — consultation joueur
- **Fiche PNJ mobile** : détail public, relations visibles et indices découverts liés sont navigables depuis la liste ou une URL directe, avec états indisponible, cache et hors connexion.
- **Clôture M3** : le graphe de modules de `/app/` est vérifié statiquement ; l'application reste hors précache jusqu'à M6-02 et non annoncée jusqu'à M7.

### PWA & Cache
- **Incrémentation du cache** : passage en `wfrp-cache-v2.18.0`, sans encore précacher ni enregistrer la coque mobile.

### Vérification
- Les contrôles de version, syntaxe et imports locaux sont automatisés. La recette Android physique reste à effectuer ; la recette iOS est différée.

## [2.17.0] - 2026-08-25

### Couche de données commune
- **Dépôts partagés PNJs, relations, indices et images** : contrats publics/MJ documentés, erreurs normalisées, métadonnées temps réel, désabonnement et cycle de vie explicités.
- **Intégration bureau** : les pages PNJs et Enquêtes passent par la composition commune, avec protections de session, reprise des verrous et nettoyage des ressources.
- **Précache complet** : le graphe local requis par les deux pages est inclus dans le Service Worker.

### Vérification
- Les tests unitaires, d'intégration et de règles sont exécutables localement. La recette multi-fenêtres, réseau, bfcache et deux thèmes reste à réaliser manuellement ; aucun accès Firebase de production n'a été effectué dans ce lot.

## [2.16.0] - 2026-08-24

### Sécurité et mobile
- **App Check progressif** : le client initialise reCAPTCHA Enterprise sur l’origine de production, tandis que la callable d’upload protégé exige désormais App Check. Le développement local reste sans jeton de debug et ne peut pas utiliser accidentellement la callable de production.
- **Socle M1 déployé** : la visibilité Firestore, les règles d’intégrité, les images protégées, la fonction d’upload et App Check sont actifs sur `campagne-wrpg`. Les trois anciennes copies référencées ont été migrées puis nettoyées ; les deux portraits orphelins connus restent volontairement conservés.

### PWA & Cache
- **Précache App Check** : le module local de configuration est inclus dans le Service Worker.
- **Incrémentation du cache** : passage en `wfrp-cache-v2.16.0`.

## [2.15.0] - 2026-08-18

### Accueil
- **La date de la prochaine session s'affiche dans le hero**, juste sous le titre, visible dès l'arrivée sur la page au lieu d'être reléguée sous la ligne de flottaison.
- **Quatre cartes de navigation ajoutées** pour les pages apparues depuis : Cartes, PNJs, Enquêtes et Calendrier.
- **La scène 3D se termine sur un gros plan de Morrslieb** : en passant sous les cartes, la lune du Chaos revient et grossit jusqu'à révéler son visage démoniaque, au lieu de s'attarder sur la ville.

### Accessibilité
- **Tous les champs de formulaire ont enfin un libellé associé** (fiche, PNJs, enquêtes), y compris ceux générés à la volée — compétences, journal d'XP, sorts, prières, boutons de suppression. Un lecteur d'écran les annonce désormais correctement au lieu de « champ de saisie, vide ».
- **L'état de sauvegarde de la fiche et les erreurs de vote du Calendrier sont annoncés vocalement.**
- **Repère de contenu et lien d'évitement sur les onze pages** : au clavier, la première tabulation propose d'aller droit au contenu sans traverser les neuf entrées de la navigation. L'indicateur de focus est visible partout, dans les deux thèmes.
- **Contraste renforcé** des libellés de formulaire et des bordures de champs, dans les deux thèmes.

### Personnages
- **Espèce Nain** disponible sur la fiche (Mouvement 3), et le **rang maximum passe de 4 à 5** pour couvrir la carrière Mage (Haut Elfe).

### Interface
- **Les actions destructives passent par une modale de confirmation** thématisée, au lieu des fenêtres système : réinitialisation de fiche (nommant le personnage), suppression de PNJ, de relation, d'indice, de sondage, de la réponse d'un joueur, et remplacement de fiche à l'import. Le focus se place d'office sur « Annuler », et Échap ou un clic sur le voile annulent.

### Corrections
- **Aides de Jeux** : les en-têtes de colonnes ne disparaissent plus quand on tape dans la recherche.
- **Enquêtes** : lorsque la liste d'indices est vide, le message « Aucun indice » ne recouvre plus la page et ne bloque plus les boutons (dont la connexion).

### Performance
- **Scène 3D de l'accueil** : les positions de défilement ne sont plus recalculées à chaque événement de défilement, ce qui allège le rendu.

### PWA & Cache
- **Fonctionnement hors-ligne fiabilisé** : page de repli dédiée, pré-cache élargi (Leaflet, modale de confirmation) et cache lié à la version de l'application.
- **Incrémentation du cache** : passage en `wfrp-cache-v2.15.0`.

### Calendrier
- **Mise en forme du Calendrier sortie du JavaScript** vers la feuille de style, avec suivi du thème parchemin.

### Sous le capot
- Contrôles d'intégration continue ajoutés (syntaxe des modules, ESLint, cohérence version / cache / CHANGELOG), nettoyage de code mort et de fichiers obsolètes.

## [2.14.1] - 2026-08-17

### Performance
- **Chargement des styles accéléré** : les feuilles de style et la police étaient découvertes en cascade, chacune n'étant demandée qu'après l'analyse de la précédente — la police partait au troisième aller-retour, pendant lequel l'affichage était bloqué. Tout est désormais demandé en parallèle dès la lecture de la page. Deux feuilles vides et un fichier intermédiaire devenu inutile ont été supprimés au passage.
- **Plus de clignotement au passage en thème Parchemin** : la feuille du thème est chargée d'emblée au lieu d'être ajoutée par le script.

### Sécurité
- **Politique de sécurité resserrée page par page** : l'autorisation des scripts en ligne, qui affaiblissait la protection contre les injections, ne subsiste que sur l'accueil, où la scène 3D l'exige. Chaque page n'autorise plus que les services qu'elle utilise réellement — l'accueil, par exemple, ne fait plus aucune référence à Firebase depuis que le calendrier n'en dépend plus.

### Corrections
- **Téléchargement de l'export de fiche** durci pour Firefox, où la révocation trop rapide du lien pouvait annuler l'enregistrement du fichier.
- **Mise en cache hors ligne réparée** : la liste des ressources pré-chargées citait un fichier supprimé, ce qui faisait échouer l'installation du cache en silence.

## [2.14.0] - 2026-08-17

### Personnages
- **Export et import de la fiche** : deux boutons en bas de la fiche permettent de télécharger une sauvegarde complète au format JSON et de la restaurer. Le fichier est daté et identifié, à conserver hors du navigateur — c'est le filet de sécurité qui manquait. Réimporter écrase la fiche courante après confirmation, et l'état restauré part aussitôt vers le cloud.

### Performance
- **31 Mo d'images supprimés** : un fond décoratif de 14 Mo qui n'était référencé nulle part, et les cinq images de repli au format PNG, devenues inutiles depuis que tous les navigateurs lisent le WebP. Le dossier d'images passe de 32 Mo à moins de 1 Mo.

### PWA & Cache
- **Incrémentation du cache** : passage en `wfrp-cache-v11`.

## [2.13.4] - 2026-08-17

### Personnages — perte de données corrigée
- **Consulter une fiche ne peut plus en détruire le contenu (critique).** Le code choisissait entre la copie du cloud et celle du navigateur en comparant deux horloges différentes, celle du poste et celle du serveur. Or afficher une fiche suffisait à marquer la copie locale comme la plus récente : ouvrir une fiche pour la lire pouvait donc reverser un vieux cache par-dessus les modifications de quelqu'un d'autre. L'arbitrage repose désormais sur une information vérifiable — cette copie porte-t-elle des modifications qui n'ont pas encore été envoyées.
- **Les modifications faites juste avant de quitter la page ne sont plus perdues.** La sauvegarde vers le cloud attendait deux secondes ; fermer l'onglet, changer de page ou verrouiller son téléphone dans cet intervalle l'annulait sans rien dire. L'envoi est maintenant forcé au moment où la page disparaît, y compris sur mobile où l'ancien mécanisme ne se déclenchait pas du tout.
- **Deux modifications rapprochées ne s'écrasent plus.** Une sauvegarde demandée pendant qu'une autre était en cours était purement abandonnée ; elle est désormais mise en file et envoyée à la suite.
- **Un échec d'enregistrement est visible.** Le message « ⚠ Non enregistré » s'affiche au lieu d'un silence qui laissait croire que tout était sauvegardé.

### PWA & Cache
- **Incrémentation du cache** : passage en `wfrp-cache-v10`.

## [2.13.3] - 2026-08-17

### Sécurité
- **Règles Firebase versionnées et durcies (critique)** : les règles Firestore et Storage entrent dans le dépôt (`firestore.rules`, `storage.rules`) et sont déployées. Jusqu'ici le modèle d'autorisation n'existait que dans la console, non versionné et non relisible, tandis que tous les contrôles côté navigateur se contournaient depuis la console de développement. Désormais : les indices non découverts ne sont plus lisibles hors Maître de Jeu, la collection `mail` n'accepte que la création d'un message adressé au Maître de Jeu et de forme imposée — elle ne peut plus servir de relais —, l'écriture sur les PNJs, les relations et les indices est réservée au Maître de Jeu, et les téléversements d'images sont bornés en taille et en type.
- **Sondage de session** : un visiteur sans compte peut toujours voter et modifier sa réponse, mais il ne peut plus supprimer la réponse d'un autre joueur, remplacer les dates, clôturer le sondage ni le supprimer. Le vote reste anonyme, par choix.
- **Adresses des joueurs jamais exposées** : la table des accès aux fiches vit dans Firestore et n'est lisible que par le Maître de Jeu. Le navigateur ne la télécharge pas : ce sont les règles qui tranchent l'autorisation, côté serveur.

### Personnages
- **Accès des joueurs à leur fiche** : chaque joueur ouvre désormais sa fiche avec son compte Google. La fonctionnalité annoncée en 2.10.0 ne fonctionnait en réalité pour personne d'autre que le Maître de Jeu, la table d'autorisation étant restée vide depuis son introduction. Ajouter ou retirer un joueur se fait maintenant dans la console Firebase, sans mise en ligne.
- **Message d'attente** : « Vérification des accès… » s'affiche pendant le contrôle, au lieu du message de refus qui apparaissait à tort pendant une fraction de seconde.

### Accueil
- **Le calendrier impérial suit enfin la date du jour.** Il affichait « Hexennacht, An 2512 » depuis sa mise en ligne, sans jamais avancer d'un jour : le document de campagne dont il dépendait n'avait jamais été créé, et l'échec de lecture était silencieux. Le calendrier est désormais calculé à partir de la date réelle — l'année civile décalée de 486 ans, et le jour de l'année étiré sur les 400 jours du calendrier impérial. Les douze mois et les six jours de fête défilent donc au cours de l'année.
- **Plus aucune requête réseau depuis le calendrier** : les contrôles d'avance manuelle du Maître de Jeu, qui ne pouvaient de toute façon pas fonctionner, sont retirés. La date se rafraîchit d'elle-même au passage de minuit.

### PWA & Cache
- **Incrémentation du cache** : passage en `wfrp-cache-v9`.

## [2.13.2] - 2026-08-11

### Sécurité
- **Injection HTML sur le Calendrier (critique)** : les pseudos des votants et les libellés de dates sont désormais échappés avant affichage, dans les trois états de la page (sondage ouvert vu par le MJ, vu par un visiteur, et sondage clôturé) ainsi que dans la modale de détail des votes et dans le courriel de notification. Le vote étant anonyme, n'importe quel visiteur pouvait jusqu'ici faire exécuter du script chez tous les autres, dont le Maître de Jeu — la seule session disposant d'un accès en écriture aux fiches, aux PNJs et aux indices. Le pseudo est également borné à 40 caractères et refuse les caractères de contrôle.
- **Injection HTML sur les fiches de personnages** : échappement des libellés d'achat XP, coûts, noms de sorts, notes de carrières, résumés de prières, noms de compétences, spécialisations personnalisées et talents ajoutés à la main. Ces valeurs étant stockées dans le cloud, une fiche de joueur pouvait atteindre la session du Maître de Jeu à l'ouverture. Les listes de suggestions et les puces du panneau de carrière sont couvertes.
- **Validation du personnage demandé** : le paramètre `char` de la fiche est vérifié contre la liste des personnages connus ; une valeur inconnue redirige vers Le Groupe sans créer de sauvegarde locale parasite.
- **Règles Firebase versionnées** *(préparé, déploiement à venir)* : les règles Firestore et Storage entrent dans le dépôt sous forme de briefs, en vue de rendre les indices non découverts illisibles hors Maître de Jeu et d'empêcher la collection `mail` de servir de relais.

### Qualité
- **Documentation de correction** : ajout de `docs/briefs/` — vingt briefs de développement issus de l'audit technique de la v2.13.1, répartis en deux lots (v2.13.2 sécurité, v2.14.0 qualité), accompagnés d'un socle de contraintes communes.

### PWA & Cache
- **Incrémentation du cache** : passage en `wfrp-cache-v8` pour que les correctifs de sécurité remplacent immédiatement les fichiers stockés dans les navigateurs.

## [2.13.1] - 2026-06-11

### Accueil
- **Espace de défilement supplémentaire** : ajout de hauteur avant la vue finale, pour que les cartes de navigation soient sorties de l'écran au moment où la caméra plonge sur les toits d'Altdorf.

## [2.13.0] - 2026-06-11

### Accueil — « La Comète à deux queues »
- **Scène 3D au défilement** : l'accueil s'ouvre sur une scène en quatre chapitres qui se déroule au fil du scroll — ciel étoilé, comète à deux queues de Sigmar, Morrslieb la lune du Chaos, puis la silhouette d'Altdorf en contrebas.
- **Le visage de Morrslieb** : un visage démoniaque se révèle dans la lune en fin de défilement, clin d'œil à la Geheimnisnacht.
- **Textures entièrement procédurales** : aucune image n'est téléchargée pour la scène, tout est généré au chargement.
- **Thème sombre par défaut** : le thème sombre devient celui de tous les visiteurs, puisqu'il porte la scène. Les préférences enregistrées ont été réinitialisées une seule fois ; tout choix manuel fait ensuite avec le bouton ☀️/🌙 reste respecté.
- **Repli intégral sur le design classique** : la scène est ignorée sans WebGL, sur mobile (moins de 768 px), en thème parchemin, et pour les visiteurs préférant les animations réduites. Le site garde alors exactement son apparence précédente.
- **Ménagement des machines** : qualité réduite entre 768 et 1200 px, rendu en pause quand l'onglet est masqué, et passage à 30 images par seconde après cinq secondes sans défilement.

### Technique
- **Three.js 0.180.0** chargé par carte d'import depuis le CDN.

### PWA & Cache
- **Incrémentation du cache** : passage en `wfrp-cache-v7` avec les nouveaux fichiers de la scène.

## [2.12.0] - 2026-06-03

### Réflectorisation & Architecture ESM
- **Nettoyage de l'espace global (`window.*`)** : Suppression des assignations de variables globales dans `js/utils.js`. Les fonctions `esc`, `cap`, `stripAccents`, et `parseCSV` sont désormais importées explicitement dans les scripts sous forme de modules ES.
- **Modulisation Fiche & Cloud** : Connexion explicite en ES Modules entre `js/fiche.js` et `js/fiche-cloud.js` via imports/exports (suppression des liaisons via l'objet global `window`).
- **Allègement HTML** : Retrait de la balise script obsolète pour `js/utils.js` dans `fiche.html`, le script étant importé directement en JS.

### Authentification & Administration Centralisée
- **Création du service `js/auth.js`** : Regroupement de toute la logique de surveillance d'état d'authentification (`watchAuth`), de connexion (`loginWithGoogle`), de déconnexion (`logout`) et de vérification d'adresse administrateur.
- **Suppression de la redondance** : Remplacement des imports Firebase Auth en doublon et de la logique de connexion/déconnexion réécrite dans `pnjs.js`, `enquetes.js`, `doodle.js`, `calendar.js` et `fiche-cloud.js`.

### PWA & Cache
- **Incrémentation du cache** : Passage du cache en version `wfrp-cache-v6` pour rafraîchir immédiatement les fichiers du service worker.

## [2.11.8] - 2026-06-02

### Personnages
- **Mise en page du portrait** : Le portrait du personnage occupe désormais l'intégralité du rectangle de son conteneur (au lieu d'être rogné dans un cercle) pour éviter de couper les illustrations (chevelure, écus, équipements). Le format s'adapte aussi sur mobile sous forme de carte carrée à bords arrondis.

### PWA & Cache
- **Incrémentation du cache** : Passage du cache en version `wfrp-cache-v5` pour rafraîchir immédiatement les fichiers du service worker.

## [2.11.7] - 2026-06-02

### Personnages
- **Titre dynamique** : Le grand titre "FICHE DE PERSONNAGE" a été remplacé par le nom du personnage actif. Le titre de l'onglet du navigateur s'actualise également en direct.
- **Portraits des personnages** : Intégration d'un espace premium affichant le portrait du personnage (Bhelgi, Caelel, Elysia, Hellaya, Wren) de manière circulaire avec cadre doré et ombrage, s'adaptant automatiquement sur mobile (responsive) et s'intégrant au thème Parchemin.

### PWA & Cache
- **Incrémentation du cache** : Passage du cache en version `wfrp-cache-v4` pour rafraîchir immédiatement les fichiers du service worker.

## [2.11.6] - 2026-06-01

### Planification & Calendrier
- **Mode vertical par défaut** : La vue verticale est désormais activée par défaut pour faciliter la navigation sur de longues listes de dates.
- **Format vertical en cartes** : Refonte complète de la disposition verticale qui affiche chaque date sous forme de carte individuelle, masquant le tableau croisé volumineux par défaut.
- **Modale de détail des votes** : Ajout d'une modale interactive accessible en cliquant sur le compteur de votes d'une carte. Elle affiche les votants avec des avatars dynamiques et propose des filtres rapides (Tous/Oui/Non) ainsi que des boutons de modification/suppression directe.
- **Saisie du pseudo au-dessus** : Repositionnement ergonomique du champ de saisie du pseudo et du bouton de validation en haut à gauche (au-dessus des cartes).
- **Validation doublée** : Ajout d'un second bouton de validation du vote en bas de la liste des cartes pour un confort de vote optimal.
- **Synchronisation du pseudo** : Le pseudo saisi est conservé de manière bidirectionnelle lors de la bascule entre les formats horizontal et vertical.

### PWA & Cache
- **Incrémentation du cache** : Passage du cache en version `wfrp-cache-v3` pour rafraîchir immédiatement les fichiers du service worker.

## [2.11.5] - 2026-05-28

### Corrections
- **Fiche (Réinitialisation)** : Correction d'un bug où la réinitialisation cloud d'une fiche ne nettoyait pas le cache local, causant sa résurrection au rechargement de la page.
- **Fiche (Multi-personnages)** : Isolation du localStorage par personnage (clé dynamique incluant l'ID du personnage) pour éviter les conflits d'écrasement local lorsque plusieurs personnages sont ouverts sur le même navigateur.

## [2.11.4] - 2026-05-27

### Planification & Calendrier
- **Notification par email (MDJ)** : Écriture automatique dans la collection `mail` lors de la validation d'un vote joueur pour déclencher l'envoi d'une alerte au MDJ via l'extension Firebase Trigger Email.

## [2.11.3] - 2026-05-27

### Planification & Calendrier
- **Modification directe par les joueurs** : Ajout d'une icône crayon ✏️ cliquable par tous les joueurs à côté de leur nom pour pré-remplir le formulaire de vote avec leurs disponibilités actuelles.
- **Alerte de confirmation de modification** : Demande de confirmation `"Tu t'apprêtes à modifier les disponibilités de xxx, est-ce bien toi ?"` en cas de soumission avec un pseudo déjà existant (insensible à la casse, évite les doublons et les écrasements accidentels).

## [2.11.2] - 2026-05-27

### Planification & Calendrier
- **Refonte de l'interface MDJ (Doodle)** : Séparation claire entre l'interface de création de nouveau sondage et les contrôles de gestion du sondage actif pour éviter les confusions d'affichage.
- **Contrôles de sondage actif** : Ajout de boutons d'administration pour modifier les dates du sondage en cours, clôturer ou réouvrir les votes (avec bannière de statut dynamique et verrouillage des inputs), et supprimer le sondage actif.
- **Suppression de réponses individuelles** : Ajout d'icônes poubelles cliquables par le MDJ directement dans le tableau à côté de chaque joueur pour nettoyer ou corriger des votes.
- **Améliorations de style et lisibilité** : Élargissement de la colonne "Joueurs" à 180px, fixation d'une largeur minimale de 120px sur les colonnes de dates pour éviter les retours à la ligne intempestifs (maximum 2 lignes), et intégration d'une barre de défilement horizontale dorée visible en permanence.

## [2.11.1] - 2026-05-27

### PWA & Cache
- **Résolution des problèmes de cache persistants** : Refonte de la stratégie de fetch du Service Worker. Utilisation de la stratégie *Network First* combinée avec l'option `{ cache: 'no-cache' }` pour toutes les ressources locales de code (HTML, CSS, JS), empêchant le cache HTTP du navigateur de renvoyer des pages obsolètes.
- **Stale-While-Revalidate** : Remplacement de la stratégie *Cache First* par *Stale-While-Revalidate* pour les assets non-code (images locales, polices de caractères, CDNs), permettant leur mise à jour silencieuse en tâche de fond.
- **Enregistrement optimisé** : Enregistrement du Service Worker avec l'option `{ updateViaCache: 'none' }` dans `js/main.js` pour forcer le navigateur à vérifier les mises à jour de `sw.js` directement sur le réseau.
- **Incrémentation du cache** : Passage du cache en version `wfrp-cache-v2` pour purger automatiquement les fichiers obsolètes stockés dans le cache des navigateurs clients.

## [2.11.0] - 2026-05-27

### Planification & Calendrier
- **Sondage Doodle (Planification de sessions)** : Ajout d'une nouvelle page "Calendrier" permettant de créer des sondages de dates pour planifier les parties.
- **Vote public en temps réel** : Les joueurs peuvent indiquer leurs disponibilités de manière anonyme et en temps réel grâce à une écoute Firestore active, sans connexion Google obligatoire.
- **Panneau Admin MDJ** : Possibilité pour le MDJ (David) de lancer un nouveau sondage (saisie de dates libre séparée par des virgules) et de supprimer le sondage actif depuis son interface d'administration sécurisée.
- **Intégration et UX** : Nouvelle entrée "Calendrier" dans la barre de navigation, tableau des votes synchronisé en temps réel avec indicateur de totaux de présence et design parchemin/sombre avec styles d'interactions or.

## [2.10.0] - 2026-05-27

### Personnages
- **Fiches de Personnages Individuelles** : Les joueurs disposent désormais de leur propre fiche accessible depuis "Le Groupe", sauvegardée indépendamment sur Firebase.
- **Sécurité et Authentification** : Séparation des sauvegardes dans le cloud (Firebase Firestore) selon le nom du personnage. Accès sécurisé côté client pour le Maître de Jeu, et base préparée pour autoriser les emails des joueurs individuellement.
- **Fiche de Test** : Maintien de l'icône Parchemin dans "Le Groupe", redirigeant désormais vers la page de test `fiche.html?char=test`.

## [2.9.0] - 2026-05-26

### Améliorations Techniques & UX
- **PWA** : Ajout d'un manifeste et d'un Service Worker pour permettre l'installation de l'application et le cache hors-ligne.
- **Modules JS** : Uniformisation du JavaScript avec l'utilisation de modules ES6 (<script type="module">).
- **CSS** : Découpage du fichier monolithique style.css en fichiers séparés (ase.css, layout.css, components.css, pnjs.css) pour une meilleure maintenabilité.
- **PNJs (Graphe D3)** : Accentuation de l'effet de focus (assombrissement plus fort des nœuds non connectés au clic).
- **Animations & UX** : Ajout de micro-animations (survol des cartes, ouverture de modales en popIn).
- **Responsive** : Ajustements des conteneurs du graphe D3 et des cartes Leaflet pour une meilleure manipulation sur mobile.
## [2.8.2] - 2026-05-26

### Thème Parchemin (Clair) & Accessibilité
- **PNJs (Graphe)** : Correction du contraste des nœuds. Le fond des cadres (`.node-card`) n'est plus noir mais s'adapte au thème (blanc chaud `#faf4e8` sur parchemin) afin de rendre les noms en brun foncé parfaitement lisibles.
- **PNJs (Portrait placeholders)** : Le fond des cercles placeholders de portrait s'adapte désormais au thème (`var(--bg-surface)`) pour contraster avec les initiales.
- **PNJs (Badges et chips)** : Refonte des teintes de statut (allié, ennemi, neutre, vivant, décédé, inconnu) et de relations (mentor, rival, etc.) pour utiliser des variables CSS adaptées à fort contraste (ratio > 4.5:1 WCAG AA) sur le thème parchemin.
- **PNJs (Luminosité dynamique)** : La fonction `stringToColor` adapte automatiquement la luminosité des teintes calculées pour les relations personnalisées en fonction du thème actif.
- **PNJs (Texture)** : Application de la texture grain fin au conteneur du graphe `#pnj-graph` pour l'unifier visuellement avec le reste du site.
- **Indices & Fiches** : Amélioration du contraste des boutons danger, des chips d'indices (Page Enquêtes) et des badges de statut cloud (Page Fiche).

## [2.8.1] - 2026-05-26

### Corrections & Audit technique
- **Fiche (Race condition)** : Résolution d'une faille de chargement concurrent entre le cache local (localStorage) et Firestore. L'initialisation attend désormais le chargement complet des bases de données JSON (`careers.json` et `skills.json`) et évite d'exécuter le rendu local si les données cloud ont déjà pris le dessus, ce qui provoquait une duplication des listes de compétences/talents/XP et la corruption de la fiche.
- **PNJs (Marqueurs SVG)** : Correction de la génération des IDs des marqueurs de flèches SVG. Les couleurs de relation en HSL (générées dynamiquement) contenaient des parenthèses et virgules invalides qui cassaient les liens D3. Les identifiants sont désormais nettoyés et purement alphanumériques.
- **PNJs (Vue Tableau)** : Rafraîchissement automatique et immédiat des boutons d'édition administrative sur la vue tableau lors d'une connexion ou déconnexion.
- **Enquêtes (Race condition)** : Ajout d'une sécurité par ID de chargement unique dans `enquetes.js` pour éliminer tout conflit d'exécution en parallèle des requêtes Firestore (par exemple, lors d'un login ultra-rapide).
- **Groupe** : Suppression du sous-titre de test temporaire sous le bouton "Fiche HTML".

## [2.8.0] - 2026-05-26

### Sécurité (CSP) — Authentification Firebase
- **Fix Firebase Auth** : résolution de l'erreur `Firebase: Error (auth/internal-error)` lors de la connexion Google en autorisant les scripts `'unsafe-inline'` et les connexions/frames vers les domaines nécessaires (`https://*.firebaseapp.com`, `https://apis.google.com`, `https://accounts.google.com`, `https://www.google.com`) dans les directives `script-src`, `connect-src` et `frame-src` de la politique de sécurité du contenu (CSP) de toutes les pages.
- **Sécurisation du Carnet d'Enquêtes** : ajout de la balise meta CSP sur la page `enquetes.html` avec les mêmes règles de sécurité adaptées.

### Carnet d'Enquêtes
- **Nouvelle page d'enquêtes** (`enquetes.html` / `js/enquetes.js`) : interface interactive pour le suivi des indices découverts durant la campagne.
- **Mode Administration** : bouton d'accès admin Google avec formulaires d'ajout/édition d'indices (titre, description, illustration facultative par image, statut de découverte, liaison dynamique avec la liste des PNJs).
- **Filtrage et recherche** : recherche d'indices par mots-clés et filtres rapides (tous / découverts / secrets pour l'administrateur).

### Calendrier Impérial
- **Widget sur l'accueil** : intégration d'un widget de calendrier impérial interactif sur la page d'accueil (gérant les mois, phases de lunes et événements spéciaux de la campagne).

### Technique & Données
- **Données compétences (JSON)** : transition de `skills.js` vers un format structuré `skills.json` avec validation par l'intégration continue. Ajout de compétences et spécialités manquantes.
- **Factorisation** : centralisation des parseurs CSV et utilitaires de texte dans `js/utils.js`.
- **PNJs** : correction d'un bug de réinitialisation de couleur de la légende dans le graphe PNJ lors des changements de snapshot de couleur.

---

## [2.7.0] - 2026-05-21

### Fiche — Multi-utilisateur & Centralisation Firebase
- **Fiches multi-utilisateurs** : suppression des restrictions d'adresse email codées en dur côté client. Tout utilisateur connecté via Google dispose désormais de sa propre fiche sauvegardée dans son espace cloud Firestore (`fiches/{uid}`).
- **Centralisation technique** : regroupement de l'initialisation de Firebase et du chargement des services dans un module unique `js/firebase-init.js` partagé.
- **Robustesse DOM (PNJ)** : sécurisation du ciblage du message de chargement/erreur sur `#pnj-loading` pour éviter les crashs si le squelette HTML est modifié.

---

## [2.6.0] - 2026-05-20

### Fiche — Personnalisation par-fiche d'une carrière
- **Mode édition par rang** : bouton **✎ Personnaliser** dans le header de chaque rang du panneau de référence. Active des contrôles d'édition sans toucher à la base de données globale — utile quand le MJ accorde une modification spécifique à un joueur (échanger une compétence de carrière contre une autre, p. ex.)
- **Retirer une compétence/talent** : en mode édition, un `×` apparaît sur chaque chip pour la retirer. Les chips retirées s'affichent barrées en édition (avec un `↺` pour restaurer), et sont masquées en mode normal
- **Ajouter une compétence/talent custom** : champ avec autocomplétion (datalist) en bas de chaque liste — les ajouts s'affichent avec un ★ vert et participent à la détection « dans la carrière » pour les achats XP
- **Badge ✎ modifié** dans le header des rangs personnalisés, en mode normal — repère visuel pour ne pas oublier qu'on a divergé du livre
- **Persistance** : les overrides sont stockés dans `state.careerOverrides[careerId][rang]` (sync cloud + localStorage). Indépendants par fiche : changer la carrière courante ou réimporter la base globale les laisse intacts
- Comportement intégré aux helpers existants : `isSkillInCareer`, `isTalentInCareer`, `getCareerAllSkills`, highlighting, ghost rows — tous tiennent compte des overrides

---

## [2.5.0] - 2026-05-20

### Fiche — Base de données complète des carrières
- **132 carrières** importées depuis le Google Sheet (Livre de base, Dwarf Player Guide, High Elf Player Guide, Deft Steps, Up in Arms, Winds of Magic, Archives 1-3, Middenheim) en remplacement des 3 carrières mock initiales — couverture exhaustive du panneau de référence carrière, autocomplétion et détection « dans la carrière »
- **Script d'import** (`tools/import-careers.mjs`) qui fetche le sheet, normalise les apostrophes typographiques, regroupe les variantes et régénère `js/data/careers.js` — relancer après chaque modification du sheet pour synchroniser
- **Variantes de rang** : certains rangs ont plusieurs versions (ex: rang 2 d'Artisan a la version « Artisan » classique et « Façonneur de Pierre » du Dwarf PG). Le panneau de référence affiche un sélecteur de variante quand plusieurs sont disponibles ; le choix est persisté dans `chosenVariants` et utilisé pour la détection « dans la carrière » et le highlighting
- **Sous-carrières avec prérequis** : les 3 sous-carrières de Mage (HE) (Prêtre-Forgeron de Vaul, Tisseur de Tempêtes, Maître du Savoir de Hoeth) affichent un bandeau « Prérequis : Mage (HE) — rang 2 minimum » informatif (non bloquant — la règle de jeu se fait à l'oral)
- **Comportement généreux par défaut** : tant qu'une variante n'a pas été explicitement choisie, toutes les variantes du rang sont considérées comme « dans la carrière » pour éviter les faux négatifs pendant les achats XP

### Compétences & spécialisations ajoutées
- Nouvelles compétences : `Augure`, `Psychométrie` (Winds of Magic)
- Nouvelles spécialisations : `Voile (Skycraft)`, `Conduite (Skycutter)`, `Soins aux animaux (Roc)` (Dwarf / High Elf Player Guides)

### Technique
- Bug pré-existant corrigé : `});` orphelin dans `bindAll()` qui fermait la fonction prématurément ; les listeners `btn-add-sort` / `btn-add-priere` / `btn-add-xp(-gain)` / toggles de sections optionnelles sont maintenant bien dans le scope de la fonction
- Le rang max d'une carrière est désormais lu dynamiquement (Mage HE va jusqu'à 5, les autres restent à 4)

---

## [2.4.3] - 2026-05-06

### PNJs — Étiquette unique sur lien bidirectionnel
- **Label unique** : un lien bidirectionnel (A→B + B→A) chevauchant naturellement, seule l'étiquette du premier sens est affichée — plus de doublon de texte au milieu de la courbe

---

## [2.4.2] - 2026-05-06

### PNJs — Directionnalité des liens
- **Flèches sur les liens** : chaque lien porte un embout flèche (marqueur SVG) coloré de la même teinte que le lien, pointant vers le personnage cible
- **Liens partant/arrivant sur les bordures des cartes** : les chemins bezier sont tronqués aux bordures des cartouches (calcul de l'intersection tangente/rectangle) — plus de traits qui commencent ou finissent au centre d'une carte
- **Bidirectionnel** : nouvelle case à cocher dans le formulaire de création — si cochée, deux records Firestore sont créés (A→B et B→A) ; les deux liens reçoivent chacun une flèche et s'écartent naturellement grâce aux courbes anti-chevauchement

---

## [2.4.1] - 2026-05-06

### PNJs — Liens (suite)
- **Palette 16 couleurs** : le sélecteur de couleur du lien est remplacé par une palette de 16 teintes douces — swatches cliquables avec indicateur d'état actif
- **Liens parallèles non chevauchants** : deux liens entre les mêmes personnages courbent dans des directions opposées (courbes de Bézier avec échelle alternée ×1/−1/×2/−2…)
- **Édition de relation** : en mode admin, un bouton ✏ apparaît sur chaque relation du panneau latéral pour modifier type, label, couleur et style sans recréer la relation

---

## [2.4.0] - 2026-05-06

### PNJs — Vue graphe refonte (carte mentale)
- **Cartouches** : les nœuds circulaires sont remplacés par des cartes rectangulaires affichant portrait, nom et statut · lieu
- **Barre accent** : une barre colorée à gauche de chaque carte reflète le colorBy actif (statut, lieu ou groupe)
- **Liens en courbes** : les liens droits sont remplacés par des courbes de Bézier quadratiques
- **Labels sur les liens** : le type ou label de la relation est affiché directement sur le lien (textPath SVG)
- **Épinglage après déplacement** : glisser une carte la fixe en place (comportement carte mentale) ; au chargement initial, le layout s'auto-stabilise puis se fige
- **Trait plus épais** : stroke-width des liens passé à 3.5px (était 2px)

### PNJs — Personnalisation des liens
- **Couleur custom** : color picker dans le formulaire "Ajouter une relation" — la couleur est stockée dans Firestore et appliquée dans le graphe et les chips du panneau détail
- **Style continu / pointillé** : toggle ━━ / ╌╌ pour choisir le style du trait au moment de la création
- Compatibilité ascendante : les relations existantes sans couleur ni style continuent d'utiliser les couleurs par type (allié, ennemi, famille…)

---

## [2.3.0] - 2026-05-06

### Fiche — Journal XP repensé
- **Gains XP journalisés** : nouveau bouton "+ Gain XP" — raison + montant — les gains s'affichent en vert dans le journal
- **XP Total calculé automatiquement** : la somme des entrées de gain remplace le champ manuel
- **XP Disponible = Total gagné − Total dépensé**, tous deux issus du journal
- **Migration automatique** : les anciennes fiches avec un `xpTotal` manuel sont converties en entrée "XP initial (migré)" au premier chargement
- Raccourcis clavier dans le formulaire de gain (Entrée pour passer au champ suivant / valider)

---

## [2.2.1] - 2026-05-01

### Fix
- **Perte de données corrigée** : synchronisation cloud/local basée sur les timestamps — si les données locales sont plus récentes que le cloud (ex: modification dans la fenêtre de debounce de 2s), elles sont conservées et poussées vers le cloud plutôt qu'écrasées
- `save()` enregistre désormais `_savedAt: Date.now()` dans le localStorage pour comparaison
- `ficheLoadCloud` reçoit le timestamp Firestore (`updatedAt`) et préfère la source la plus fraîche

---

## [2.2.0] - 2026-04-30

### Fiche — Section Talents refonte
- **Talents acquis en chips cliquables** : chaque talent s'affiche comme un badge cliquable qui ouvre directement la modale de description — plus d'entrée texte ni de colonne Notes
- **Badge hors carrière** : un marqueur `!` orange signale les talents acquis hors carrière (info préservée dans le state)
- **Ajout manuel** : le bouton "+ Ajouter manuellement" insère un champ de saisie inline ; dès que le nom est confirmé, il devient un chip cliquable
- **Section "Talents achetables" supprimée** : redondante avec le panneau de référence carrière et le journal XP

---

# Changelog

Toutes les modifications notables du site sont documentées dans ce fichier.

Le format suit [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/).

---

## [2.1.2] - 2026-04-30

### Fiche de Personnage — Talents "au choix"
- **Sélecteur de spécialisation pour les talents** : quand on saisit le nom de base d'un talent qui existe en version "au choix" dans une carrière (ex: "Maître artisan"), un sélecteur de spécialisation apparaît automatiquement avec les variantes connues + "Autre (personnalisé)…"
- **Persistance `customTalents`** : une spécialisation de talent saisie manuellement est mémorisée et réapparaît dans le sélecteur aux prochains achats (sauvegardée dans le cloud)
- **Détection carrière** : `isTalentInCareer("Maître artisan (Forgeron)")` reconnaît le talent comme dans la carrière si celle-ci possède "Maître artisan (au choix)"

---

## [2.1.1] - 2026-04-30

### Fiche de Personnage — Carrières
- **Surbrillance des compétences avancées achetées** : les compétences avancées déjà achetées qui font partie de la carrière active sont maintenant surlignées comme les compétences de base
- **Panneau carrière cumulatif** : à partir du rang 2, le panneau de référence affiche tous les rangs acquis (rang 1, rang 2…) avec leurs compétences et talents respectifs, plus le rang en cours — chaque rang passé est marqué "✓ acquis"

---

## [2.1.0] - 2026-04-30

### Fiche de Personnage — Carrières & Compétences
- **Spécialisations personnalisées persistantes** : une spécialisation saisie manuellement dans le journal XP est mémorisée dans `customSpecs` et réapparaît dans le dropdown lors des prochains achats (sauvegardée dans le cloud)
- **Slots "au choix"** : les entrées carrière de type `Métier (au choix)` ou `Savoir (Région)` sont détectées automatiquement ; un tel slot est considéré rempli dès qu'une compétence du même groupe de base est achetée — plus besoin de les saisir deux fois
- **Ghost rows cliquables** : cliquer sur une compétence carrière grisée (non achetée) ouvre directement le formulaire XP pré-rempli avec le bon groupe et la spécialisation ; les slots ouverts s'affichent en ambre avec une `★`
- **Fix correspondance carrière** : `isSkillInCareer()` utilise désormais le match exact par défaut ; le match par groupe de base ne s'applique qu'aux slots ouverts (évitait de faux positifs entre, p.ex., Corps à corps Base et Corps à corps Flambard)
- **Talents "au choix"** : un talent de carrière de type `Savoir-vivre (au choix)` reconnaît tout talent du même groupe comme étant dans la carrière

---

## [2.0.0] - 2026-04-30

### Sauvegarde cloud — Fiche de Personnage
- **Firebase Auth** : bouton "Connexion Google" dans l'en-tête de la fiche ; seul `ethoril@gmail.com` est autorisé pour l'instant
- **Firestore** : la fiche est sauvegardée dans `fiches/{uid}` avec debounce 2 s après chaque modification ; rechargement automatique au login
- **Fallback localStorage** : si non connecté, la fiche continue de se sauvegarder localement ; la connexion charge le cloud par-dessus
- **Fix bug** : les avances des compétences de base ne se restoraient pas après rechargement de page (`buildBasicSkills` s'exécutait avant `load`) — corrigé en inversant l'ordre d'init

### Technique
- `exportData()` / `resetState()` / `applyData()` extraits de `save()` / `load()` pour permettre le rechargement propre depuis le cloud
- `js/fiche-cloud.js` : nouveau module ES isolé pour toute la logique Firebase de la fiche

> **Règle Firestore à ajouter manuellement** dans la console Firebase :
> ```
> match /fiches/{userId} {
>   allow read, write: if request.auth != null && request.auth.uid == userId;
> }
> ```

---

## [1.9.3] - 2026-04-29

### Fiche — Carrière & Talents
- **Highlighting** : les colonnes de caractéristiques liées à la carrière et les lignes de compétences de base concernées sont mis en évidence par une couleur de fond
- **Compétences avancées fantôme** : les compétences avancées de la carrière (rangs 1 au rang actuel) non encore achetées apparaissent en grisé dans la section avancées — non éditables tant qu'elles ne sont pas achetées via le journal XP
- **Modale talent** : cliquer sur un talent dans le panneau de carrière ouvre une modale avec sa description complète (chargée depuis le même Google Sheet que l'aide de jeu)
- **Races corrigées** : Humain.e / Elfe Sylvain.e / Haut.e Elfe / Halfelin.ne / Ogre

---

## [1.9.2] - 2026-04-29

### Fiche — Carrière
- **Autocomplétion** : le champ "Carrière actuelle" propose les carrières connues de la base de données
- **Panneau référence carrière** : quand une carrière reconnue est saisie, un panneau s'affiche avec les caractéristiques, compétences et talents disponibles pour le rang sélectionné

---

## [1.9.1] - 2026-04-29

### Correctif
- **Hotfix `window.WFRP_SKILLS`** : `const` en balise `<script>` ne s'attache pas à `window` — ajout de `window.WFRP_SKILLS`, `window.WFRP_SKILL_GROUPS_WITH_SPECS` et `window.WFRP_CAREERS` à la fin des fichiers de données pour que toutes les fonctions de `fiche.js` (autocomplete, dropdown groupe/spéc, détection carrière) fonctionnent correctement

---

## [1.9.0] - 2026-04-29

### Données & compétences
- **`skills.js` complet** : 158 entrées (44 de base + 114 avancées) issues du sheet officiel — chaque spécialisation est une entrée distincte avec `group`, `spec`, `nom`, `carac`, `basic`
- **`BASIC_SKILLS` corrigé** : 25 compétences conformes au sheet (suppression des erreurs d'édition, ajout Chevaucher/Divertissement/Orientation/Ramer/etc., Corps à corps affiché comme "Corps à corps (Base)")

### Journal XP — sélecteur à deux niveaux
- **Groupe → Spécialisation** : le formulaire d'achat propose d'abord le groupe de compétence, puis un dropdown des spécialisations connues issues de la DB
- **Option "Autre (personnalisé)…"** : permet de créer une nouvelle spécialisation non listée
- Coût distingué : compétences de base 5/10/15… XP, avancées 10/15/20… XP
- Détection "dans la carrière" mise à jour pour le nouveau sélecteur

### Compétences avancées — autocomplete
- Le champ de nom de compétence avancée supporte maintenant `<datalist>` avec les 158 compétences de la DB
- La caractéristique est **auto-remplie** quand un nom reconnu est sélectionné

---

## [1.8.0] - 2026-04-28

### Ajouté — Système d'avancement XP (fiche de personnage)
- **Base de données compétences** (`js/data/skills.js`) : 31 compétences de base + 27 avancées avec carac associée et flag spécialisation
- **Base de données carrières** (`js/data/careers.js`) : 3 carrières initiales (Agitateur, Artisan, Bourgeois) avec 4 rangs chacune — compétences et talents par rang
- **Calme & Ragot** ajoutés aux compétences de base du tableau de fiche
- **Formulaire d'achat XP transactionnel** : sélection guidée (type → cible → avances) avec calcul automatique du coût selon les règles WFRP4 (tranches 25/30/40/50/70/90 pour les caracs, 5/10/15/20/25/30 pour les compétences — ×2 hors carrière)
- **Détection automatique "dans la carrière"** : la case est pré-cochée si la compétence/carac/talent figure dans la carrière active au rang actuel
- **Application immédiate sur la fiche** : valider un achat met à jour la carac, la compétence ou le talent directement
- **Annulation avec revert** : supprimer une entrée appliquée (badge ✓) revient en arrière sur la fiche

---

## [1.7.1] - 2026-04-29

### Amélioré — Fiche de personnage
- **Fortune → Chance** (renommage)
- **Historique des carrières** : tableau d'anciennes carrières (nom, rang atteint, notes)
- **Sorts** : section optionnelle (masquée par défaut) avec nom, vent de magie, CN, portée, durée, résumé
- **Prières & Miracles** : section optionnelle avec type (Bénédiction / Miracle) et résumé
- **Journal XP** : tableau de dépenses avec type, achat, coût — XP dépensé auto-calculé depuis le journal
- **Talents** : tableaux "Acquis" et "Achetables" éditables (ajout/suppression dynamique)

---

## [1.7.0] - 2026-04-29

### Ajouté
- **Fiche de personnage HTML** (`fiche.html`) : première version interactive
  - 10 caractéristiques avec base / avances / total auto-calculé
  - Stats dérivées : Mouvement (selon race), Blessures max (FB + 2×EB + FMB), trackers éditables
  - 29 compétences de base avec valeur de caractéristique et total auto-calculés
  - Compétences avancées ajoutables dynamiquement
  - Sections Talents et Possessions
  - Sauvegarde automatique en localStorage
- **Le Groupe** : 6ème carte "Fiche HTML" pointant vers `fiche.html`

---

## [1.6.12] - 2026-04-28

### Supprimé
- **Footer** : retrait de l'attribution Vecteezy (SVG texture non utilisé)

---

## [1.6.11] - 2026-04-28

### Ajouté
- **Vidéos** : 3 nouveaux épisodes — Middenheim : La Cité du Loup Blanc (7), Les Vents de Magie (8), Les Voisins de l'Empire (9)

---

## [1.6.10] - 2026-04-28

### Corrigé
- **Le Groupe** : suppression du `max-width: 1100px` codé en dur sur `.character-grid` — la grille utilise désormais toute la largeur du conteneur (1600 px)

---

## [1.6.9] - 2026-04-28

### Modifié
- **Mise en page** : largeur maximale étendue de 1200 px à 1600 px — meilleure utilisation de l'espace sur les écrans larges, mobile inchangé

---

## [1.6.8] - 2026-04-28

### Modifié
- **Thème parchemin — fond** : suppression du SVG Vecteezy, remplacement par un dégradé CSS en trois teintes (#E9DDC3 → #E7DAC1 → #E2D7BB)

---

## [1.6.7] - 2026-04-28

### Amélioré
- **Thème parchemin — texture réelle** : remplacement de la texture CSS générée par un SVG Vecteezy (photo parchemin IA embarquée en base64) — `cover` + `fixed` pour remplir l'écran
- **Attribution** : lien Vecteezy ajouté dans le footer, affiché uniquement en thème parchemin

---

## [1.6.6] - 2026-04-28

### Corrigé
- **Navbar desktop** : `white-space: nowrap` + `flex-shrink: 0` sur le brand et les liens — "LE GROUPE" et "AIDES DE JEUX" ne se replient plus sur deux lignes
- **Navbar desktop** : padding horizontal des liens réduit (16 px → 10 px) pour laisser plus de place
- **Accueil** : `card-grid` minmax 300 px → 260 px — les 4 cartes tiennent sur une ligne dans un conteneur 1200 px

---

## [1.6.5] - 2026-04-28

### Amélioré
- **Thème parchemin — texture** : fond de page avec fibres horizontales et surfaces (cartes, panneaux, modals) avec grain fin, générés en CSS pur via filtre SVG `feTurbulence` (aucun fichier image supplémentaire)

---

## [1.6.4] - 2026-04-28

### Ajouté
- **Thème parchemin** : deuxième thème visuel clair (tons papier vieilli, bordeaux foncé) activable via un bouton ☀️/🌙 dans la navbar — persisté en localStorage sur toutes les pages

---

## [1.6.3] - 2026-04-28

### Amélioré
- **Graphe PNJs** : les nœuds affichent désormais le portrait du personnage clipé en cercle, avec un anneau coloré indiquant le statut (ou la dimension active). Fallback sur le cercle coloré pour les PNJs sans portrait. Anneau pointillé conservé pour les décédés.

---

## [1.6.2] - 2026-04-28

### Ajouté
- **Cadrage portrait** : sélecteur de rognage carré (Cropper.js) affiché au moment de l'upload — permet de choisir la zone à conserver avant sauvegarde

---

## [1.6.1] - 2026-04-28

### Corrigé
- **Portraits PNJs** : remplacement d'Uploadcare (clé invalide, images en 404) par Firebase Storage (`europe-west9`) — upload et affichage des portraits fonctionnels

---

## [1.6.0] - 2026-04-28

### Technique
- **État centralisé** : les 12 variables globales de `pnjs.js` regroupées dans un objet `state` — débogage et lisibilité améliorés
- **Fusion loadData/reloadData** : une seule fonction `loadData({ init })` remplace les deux — moins de duplication, gestion d'erreur unifiée
- **Délégation d'événements** : le panneau de détail PNJ utilise un unique listener sur le conteneur statique au lieu de rebinder 6-8 handlers à chaque ouverture
- **Module utils.js** : `esc`, `cap`, `stripAccents` extraits dans un module partagé — suppression des doublons entre `pnjs.js` et `sheets.js`
- **Recherche insensible aux accents (PNJs)** : "elysia" trouve désormais "Élysia" dans le graphe et le tableau

---

## [1.5.0] - 2026-04-27

### Ajouté
- **PNJs éditable** : les données sont désormais stockées dans Firestore (Firebase) au lieu de Google Sheets
- **Authentification Google** : bouton "Admin" en toolbar — connexion via Google OAuth (email autorisé uniquement)
- **Création / modification de PNJ** : modal complet avec nom, statut, vivant, lieu, groupe social, description, portrait (upload Uploadcare)
- **Suppression de PNJ** : cascade sur toutes les relations du personnage (batch Firestore)
- **Ajout de relation** : formulaire inline dans le panneau de détail (cible, type, label)
- **Suppression de relation** : bouton × sur chaque chip de relation (mode admin)
- **Upload portrait** : hébergement via Uploadcare (serveurs européens, GDPR), URL CDN WebP 500 px stockée dans Firestore
- **État vide** : message affiché si Firestore ne contient aucun PNJ
- Bouton ✏ dans le panneau de détail et la vue tableau (admin uniquement)

### Technique
- `js/pnjs.js` converti en module ES (`type="module"`) — D3 importé via jsDelivr ESM, Firebase v10.12.0 via gstatic CDN
- Suppression du tag `<script src="d3.v7.min.js">` dans `pnjs.html` (import géré dans le module)
- Champs Firestore en minuscules : `nom, statut, vivant, lieu, groupe, description, imageUrl`

---

## [1.4.2] - 2026-04-27

### Corrigé
- **PNJs** : ajout de `main.js` manquant sur `pnjs.html` (toolbar et header invisibles à cause du `fade-in` non déclenché)
- **PNJs** : direction des relations affichée dans le panneau de détail (`→` si le PNJ courant est source, `←` s'il est cible)

---

## [1.4.1] - 2026-04-27

### Amélioré (PNJs)
- **Toggle Graphe / Tableau** : bascule entre le réseau interactif et un tableau trié par clic sur les en-têtes
- **Couleur par** : boutons Statut / Lieu / Groupe recolorent les nœuds et animent un clustering spatial par force D3
- Recherche textuelle active dans les deux vues (graphe et tableau)
- Filtres actifs appliqués au tableau
- Compteur de résultats en vue tableau
- Descriptions tronquées dans le tableau avec texte complet au survol

---

## [1.4.0] - 2026-04-27

### Ajouté
- **Page PNJs** : réseau interactif force-directed (D3.js) des personnages non-joueurs de la campagne
- Données pilotées par deux onglets Google Sheets (`pnjs` et `relations`)
- Filtres dynamiques par Statut, Vivant, Lieu et Groupe Social
- Recherche textuelle par nom et description
- Panneau de détail latéral avec portrait, badges, description et relations cliquables
- Navigation entre fiches PNJs via les chips de relations
- Nœuds à opacité réduite pour les PNJs décédés (cercle en pointillés) ou au statut inconnu
- Légende intégrée dans le graphe

---

## [1.3.1] - 2026-04-27

### Ajouté
- **Favicon** : icône ⚜ SVG (fleur de lys dorée sur fond sombre) affichée dans l'onglet du navigateur sur toutes les pages

---

## [1.3.0] - 2026-04-27

### Ajouté
- **Page "Cartes"** : nouvelle page avec visionneuse interactive (Leaflet.js) pour deux cartes haute résolution
- **Carte de l'Empire** : 14 400×14 400 px, 1 365 tuiles WebP sur 6 niveaux de zoom
- **Carte du Vieux Monde** : 32 000×28 050 px, 1 253 tuiles WebP sur 6 niveaux de zoom
- Lien "Cartes" ajouté à la navigation sur toutes les pages

---

## [1.2.5] - 2026-04-27

### Corrigé
- **Aides de Jeux** : l'onglet "Coûts XP" localise désormais ses colonnes par nom de header — résistant aux réorganisations du Google Sheet
- **Règles** : fermeture d'un accordéon après ouverture d'une table de critique s'anime correctement (transition fluide au lieu d'un saut)

---

## [1.2.4] - 2026-04-27

### Corrigé
- **Aides de Jeux** : échappement HTML sur toutes les valeurs injectées depuis Google Sheets — une cellule contenant `<` ou `>` ne peut plus briser la mise en page
- **Accueil** : suppression du texte "(soon™ pour ça)"

---

## [1.2.3] - 2026-04-27

### Amélioré
- **Accueil** : date de la prochaine session lue dynamiquement depuis Google Sheets (onglet "date prochaine session", cellule B1) — plus besoin de modifier le code pour la mettre à jour

---

## [1.2.2] - 2026-04-27

### Amélioré
- **Le Groupe** : portraits convertis en WebP (-96% de poids, 18 MB → 774 KB) avec fallback PNG pour les navigateurs anciens
- **Le Groupe** : attribut `loading="lazy"` ajouté sur tous les portraits

---

## [1.2.1] - 2026-04-27

### Modifié
- **Technique** : navbar et footer centralisés dans `js/layout.js` (source unique pour la version, les liens de navigation et le contenu du footer)

---

## [1.2.0] - 2026-03-29

### Ajouté
- **Le Groupe** : les vignettes de personnages sont désormais cliquables et ouvrent la fiche de perso Google Sheets correspondante (nouvel onglet)

---

## [1.1.1] - 2026-02-28

### Ajouté
- **Aides de Jeux** : 2 nouveaux onglets — Armures (🛡️) et Talents (🎭)

---

## [1.1.0] - 2026-02-27

### Ajouté
- **Page "Le Groupe"** : nouvelle page avec les portraits des 5 personnages (Bhelgi, Caelel, Elysia, Hellaya, Wren) en vignettes circulaires
- Lien "Le Groupe" ajouté à la navigation sur toutes les pages

---

## [1.0.0] - 2026-02-27

### Amélioré
- **Accueil mobile** : espaces réduits pour voir les cartouches sans scroller
- **Aides de Jeux** : bouton "Ouvrir dans Google Sheets (idéal sur PC)" déplacé au-dessus des onglets
- **Magie** : fond des cartouches de sort teinté selon le Vent de Magie (Aqshy=rouge, Azyr=bleu, Chamon=or, Ghur=ambre, Ghyran=vert, Hysh=blanc, Shyish=violet, Ulgu=gris)

---

## [0.11.0] - 2026-02-27

### Ajouté
- **Tables de Mutations** dans la section Corruption : Physiques (55 entrées), Sous-tableau Tête Bestiale (10 animaux), Mentales (34 entrées)
- Colonnes par Dieu du Chaos (Universel, Khorne, Nurgle, Slaanesh, Tzeentch)
- Notes de visibilité (¹ cachable, ² démarche, ³ incachable)

---

## [0.10.0] - 2026-02-27

### Ajouté
- **Tables des Incantations Imparfaites** : 2 tables collapsibles (Mineures + Majeures, 20 entrées chacune) dans la section Magie

### Modifié
- Section "Blessures & Coups Critiques" renommée → "Santé, Critiques et Survie"

---

## [0.9.0] - 2026-02-27

### Ajouté
- **Tables des Coups Critiques** : 4 tables collapsibles (Tête, Bras, Corps, Jambe) dans la section Combat
- Section renommée "Localisation des dégâts & Tables Critiques"
- Chaque table avec 20 entrées (D100, Nom, Effet)

---

## [0.8.0] - 2026-02-27

### Corrigé
- Onglet Coûts XP : séparation en 2 tableaux distincts + correction coût "+1 Talent" manquant
- Recherche insensible aux accents (ex: "regeneration" → "régénération")
- Gestion des CSV corrompus par le format de cellules Google Sheets
- Onglets en wrap (multi-lignes) sur mobile, plus de scroll horizontal

---

## [0.7.0] - 2026-02-27

### Ajouté
- **Aides de Jeux dynamique** : remplacement de l'iframe Google Sheets par un affichage custom
- 6 onglets cliquables (Coûts XP, Magie, Miracles, Armes CàC, Armes à Distance, Mots Clés)
- Données chargées en temps réel depuis Google Sheets (API CSV)
- Cartes responsives pour chaque sort, arme, miracle
- Barre de recherche avec filtrage instantané
- Bouton "Ouvrir dans Google Sheets"
- Spinner de chargement

---

## [0.6.0] - 2026-02-26

### Modifié
- Passage complet au tutoiement sur toutes les pages (accueil, vidéos, règles, aides de jeux)
- Correction d'encodage UTF-8 sur tous les fichiers HTML

---

## [0.5.0] - 2026-02-26

### Modifié
- Titre hero : "Ennemi Intérieur" (simplifié)
- Texte d'accueil : ton informel, tutoiement, mention feuille de perso (soon™)
- Hero réduit en hauteur pour rapprocher les cartes
- Carte Vidéos : tutoiement + "..."
- Carte Règles renommée → "Règles du Jeu"

---

## [0.4.0] - 2026-02-26

### Modifié
- Onglet "Tableau" renommé en "Aides de Jeux" (navbar + page d'accueil)
- Titre et description de la page mis à jour
- Google Sheet élargi à 95% de la largeur de la page

---

## [0.3.0] - 2026-02-26

### Ajouté
- Badge de version affiché dans la navbar (en haut à droite) sur toutes les pages
- Style `.nav-version` dans le design system

---

## [1.0.0] - 2026-02-26

### Corrigé
- Miniatures YouTube : utilisation de `hqdefault.jpg` (toujours disponible) au lieu de `maxresdefault.jpg`

### Ajouté
- Script de déploiement `deploy.ps1`

---

## [0.1.0] - 2026-02-26

### Ajouté
- **Page d'accueil** : hero section + 3 cartes de navigation
- **Page Vidéos** : galerie de 6 vidéos YouTube avec modal lightbox
- **Page Tableau** : intégration Google Sheets en lecture seule
- **Page Règles** : 5 sections en accordéon (Combat, Critiques, Magie, Peur, Corruption)
- **Design system** : thème dark fantasy (Cinzel + Crimson Text, palette or/bordeaux/noir)
- **Anti-indexation** : `robots.txt` + meta `noindex, nofollow` sur chaque page
- **Navigation** : navbar responsive avec burger menu mobile
- **Animations** : scroll reveal, hover effects, transitions fluides
