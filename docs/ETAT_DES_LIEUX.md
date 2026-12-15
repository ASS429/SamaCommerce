# SamaCommerce — état des lieux

*Dernière mise à jour : 14 décembre 2026 (écran d'entrée, navigation et écran Vendre, voir 3.12 à 3.14).*

Ce document dit **où en est la plateforme**, **ce qui reste à faire** et **comment
l'exploiter au quotidien**. Il est fait pour être relu dans trois mois, quand le
détail des décisions se sera effacé.

---

## 1. Où tourne la plateforme

| Élément | Adresse |
|---|---|
| Application web (PWA) | https://samacommerce-web.onrender.com |
| API | https://samacommerce-api-production-18ae26f8.up.railway.app (Railway, Amsterdam, toujours allumée, depuis le 03/12/2026) ; secours : https://samacommerce-api.onrender.com |
| Micro-service IA | Railway, service `samacommerce-ia` (Amsterdam, toujours allumé) depuis le 03/12/2026, joint par l'API sur le réseau privé `http://samacommerce-ia.railway.internal:8001` ; ancienne copie Render (https://samacommerce-ia.onrender.com) plus appelée |
| Base de données | Railway, service `Postgres` (PostgreSQL 18, Amsterdam, même centre que l'API) depuis le 03/12/2026 ; ancienne base Supabase (`eu-west-1`, Irlande) gardée intacte en secours |
| Code source | https://github.com/ASS429/SamaCommerce (**public**) |

Hébergement **Render, plan gratuit** — c'est la contrainte qui explique la
plupart des choix d'exploitation ci-dessous.

---

## 2. État vérifié en production

| Contrôle | Résultat |
|---|---|
| Base de données | Répond en ~195 ms |
| Cloisonnement des données | Vérifié : chaque commerçant ne voit que sa boutique |
| Inscription | Ouverte, boutique créée automatiquement |
| Politique de mot de passe | Refuse les mots de passe déjà compromis |
| Mot de passe oublié | Envoi réel par e-mail (Resend), mais seulement à l'adresse du titulaire tant que le domaine n'est pas vérifié (3.1). Dépannage : Admin › Commerçants › fiche › « Nouveau mot de passe » ; le commerçant le change ensuite dans Paramètres › Sécurité |
| Administration | Fermée — les identifiants publics ne fonctionnent plus |
| Sauvegarde | Quotidienne, chiffrée, **restauration testée** |
| IA | Modèles entraînés servis (`methode: "modele"`) |
| Abonnements et administration | En ligne depuis le 02/10/2026 (09h19 UTC) : migration appliquée, 34 contrôles verts en production, parcours « Mon plan » vérifié dans un navigateur (voir 3.6) |
| Dettes techniques soldées | En ligne depuis le 02/10/2026 (14h30 UTC) : 23 contrôles verts en production, parcours dans un navigateur (ordinateur, téléphone, compte de démonstration) sans erreur (voir 3.7) |
| Assistant vocal (wolof, français) | En ligne depuis le 03/10/2026 (01h12 UTC), réservé aux abonnés : 26 contrôles verts en production sur 27 (le rouge concerne la remise à zéro de la démonstration, voir 3.8), parcours dans un navigateur sans erreur ; essai réel sur téléphone à faire par le propriétaire |
| Phase de test | Depuis le 03/12/2026 : 90 jours d'essai Entreprise pour chaque nouveau compte, assistant vocal compris ; la démonstration affiche le même essai (voir 3.9) |
| Fluidité | Lot du 03/12/2026 : écrans servis en ~0,5 s au lieu de 1,0 à 1,6 s, base à ~65 ms |
| Tests | PHPUnit 194/194 · Vitest 193/193 · pytest 16/16 (03/12/2026) |
| Code en français | API, base de données et IA depuis le 29/09/2026 ; site depuis le 30/09/2026 ; finitions et retrait des passerelles de transition le 01/10/2026 (détail : [`GLOSSAIRE_NOMMAGE.md`](GLOSSAIRE_NOMMAGE.md), section 12) |

---

## 3. Ce qui reste à faire

### 3.1 — Domaine e-mail *(bloquant dès le 5ᵉ utilisateur)*

Tant qu'aucun domaine n'est vérifié chez Resend, **seule l'adresse du
propriétaire reçoit les codes de réinitialisation**. Les autres commerçants
doivent appeler pour récupérer leur compte.

Marche à suivre : acquérir un nom de domaine → Resend → **Domains** → ajouter les
trois enregistrements DNS chez le registraire. Environ une heure.

*02/10/2026 : toujours aucun nom de domaine. En attendant, les rappels
d'échéance des abonnements et les codes de vérification en deux étapes ne
parviennent qu'à l'adresse du titulaire du compte Resend.*

### 3.2 — Mentions légales *(avant toute ouverture large)*

La plateforme collecte des noms, numéros de téléphone et photos de clients. La
**Commission de Protection des Données Personnelles** encadre ce traitement au
Sénégal. C'est aussi une question qu'un jury de mémoire posera.

### 3.3 — Alertes par e-mail *(30 minutes)*

`SENTRY_LARAVEL_DSN` n'est pas renseigné. Les erreurs sont journalisées, mais
personne n'est prévenu. Un bandeau d'erreur est resté affiché plusieurs jours
sans que rien ne le signale — c'est exactement ce que cette alerte évite.

### 3.4 — Application mobile React Native *(décision à prendre)*

`apps/mobile` s'arrête à la connexion et à un tableau de bord (chiffres du jour,
stock). Jusqu'en septembre 2026, ce prototype appelait des adresses qui n'ont
jamais existé dans l'API : il ne pouvait pas se connecter. Il est désormais
branché sur le vrai contrat. C'est la seule phase du projet initial jamais
menée à bout.

**À arbitrer honnêtement** : le web est déjà une PWA installable qui fonctionne
hors ligne. Pour un commerçant, la différence sera mince. La vraie raison de le
faire est **académique** — si le sujet de mémoire annonce une application native,
il faut la livrer.

### 3.5 — Défauts trouvés pendant la francisation

Antérieurs à la traduction, repérés en la vérifiant, et corrigés à part (un
envoi = un changement), puis **mis en ligne le 01/10/2026 (11h08 UTC) et
vérifiés en production** :

- **Double facteur : le code de connexion n'était jamais envoyé**, et l'option
  s'activait d'un clic. Un compte qui l'activait ne pouvait plus se connecter
  depuis un nouvel appareil. Corrigé : le code part par e-mail, et l'option ne
  s'active qu'après la saisie d'un code reçu. Les activations d'avant la
  correction (aucune n'a jamais fonctionné) sont remises à zéro.
  ⚠️ Tant que le domaine e-mail n'est pas vérifié (3.1), seule l'adresse du
  titulaire du compte Resend reçoit les codes : pour les autres, l'activation
  est refusée avec un message clair — plus personne n'est enfermé dehors.
- **`GET /commandes` ne renvoyait jamais le nom du fournisseur** (`withCount`
  écrasait les colonnes demandées) : « Sans fournisseur » partout. Corrigé.
- **Un employé sans droits « clients » ni « rapports » recevait des refus 403**
  à chaque écran (recherche globale, cloche, accueil). Corrigé.
- **Une vente reçue puis mise à la corbeille, qu'un téléphone renvoyait**
  (accusé de réception perdu), heurtait l'index unique au lieu d'être reconnue
  comme doublon : elle restait « en attente » pour toujours sur ce téléphone,
  et la cause n'était écrite nulle part. Corrigé (trouvé le 30/09 au soir, en
  vérifiant la mise en ligne du site) ; les refus de synchronisation sont
  désormais journalisés.
- **L'interrupteur « Authentification 2FA » du panneau d'administration ne
  protégeait rien** : il enregistrait un réglage que la connexion ne lit
  jamais. Remplacé (décision du 30/09/2026) par la vraie vérification en deux
  étapes du compte. `admin@samacommerce.sn` n'étant pas une vraie boîte, les
  codes de l'administrateur partent à l'adresse `EMAIL_ADMIN`, **à saisir dans
  Render** (jamais dans le dépôt public). L'ancien réglage reste lisible par
  l'ancienne version du site, et disparaît à l'étape 5.
- Au passage : l'e-mail de réinitialisation annonçait un code valable 1 heure
  pour 30 minutes réelles, et « mot de passe oublié » affichait « Code envoyé »
  même quand l'e-mail n'était pas parti. Corrigés.

### 3.6 — Abonnements et panneau d'administration *(en ligne depuis le 02/10/2026)*

Refonte décidée le 01/10/2026, d'après les maquettes validées dans Claude Design :

- **Quatre plans** (Gratuit, Essentiel 2 500 F, Pro 5 000 F, Entreprise sur devis),
  réglables depuis l'administration sans redéployer. Essai Pro de 30 jours à
  l'inscription ; délai de grâce de 7 jours, puis retour au Gratuit **sans perte
  de données** (seuls les ajouts au-delà des limites sont refusés, réponse 402).
- **Paiement manuel vérifié** : le commerçant paie par Wave ou Orange Money puis
  déclare la référence ; rien ne s'active avant la validation de
  l'administrateur, qui doit cocher « J'ai retrouvé ce paiement ». Montant
  attendu calculé par le serveur, référence unique par moyen, reçus `SC-0001`.
- **Panneau d'administration réécrit** (six vues : tableau de bord, paiements à
  vérifier, commerçants, plans et tarifs, finances, paramètres), sur téléphone
  comme sur ordinateur. Au passage : bloquer un compte ferme maintenant ses
  sessions ouvertes (avant : 7 jours d'accès restant), un retrait ou un
  transfert ne peut plus dépasser le solde du compte, la recherche retrouve un
  commerçant par sa référence de paiement, et la liste des appareils connectés
  permet de déconnecter les autres.
- **Migration des comptes** éprouvée sur PostgreSQL 17 le 02/10 : un Premium
  validé et en cours devient une période Pro payée jusqu'à son échéance ; une
  demande jamais validée ou un Premium expiré repasse au Gratuit ; chacun reçoit
  l'essai Pro de 30 jours.

**Mise en ligne du 02/10/2026** : sauvegarde chiffrée lancée à la main juste
avant (réussie), puis fusion dans `main` (903b04e) ; Render a appliqué la
migration au démarrage. Vérifié en production : routes nouvelles présentes et
protégées, anciennes routes retirées, plans et prix servis, compte de
démonstration en essai Pro jusqu'au 1er novembre, déclaration refusée tant
qu'aucun numéro n'est saisi, CORS, site et panneau livrés. Seul le panneau
d'administration lui-même reste à regarder par l'administrateur (il demande
ses identifiants et le code de vérification en deux étapes).
L'adresse de santé renvoie désormais le commit en ligne (`commit`, fourni par
Render) : c'est le repère à vérifier après chaque mise en ligne.

**Fait par l'administrateur le 02/10/2026** : numéros de paiement et nom du
bénéficiaire saisis dans *Paramètres* (ils ne sont **jamais** écrits dans le
code). Les rappels d'échéance par e-mail dépendent du domaine Resend (3.1).

À savoir : les photos de reçu jointes par les commerçants sont stockées en base
(compressées, 150 Ko au plus). Le test de contrat (`ContratFrancaisTest`)
suppose SQLite : sur PostgreSQL, les identifiants diffèrent (séquences non
remises à zéro) ; tout le reste de la suite passe sur PostgreSQL.

---

### 3.7 — Dettes techniques soldées *(en ligne depuis le 02/10/2026)*

Les trois dettes de la section 4 qui touchaient au code sont réglées, avec
d'autres défauts trouvés en chemin :

- **Les quatre écrans qui téléchargeaient tout l'historique des ventes**
  reçoivent désormais du serveur ce qu'ils affichent : Crédits
  (`/ventes?moyen=credit`), Inventaire (`/ventes/quantites-par-produit`),
  Chiffres (`/statistiques/indicateurs`), Retours
  (`/retours/ventes-retournables`, chargé à l'ouverture de la fenêtre). Le
  serveur refait **exactement** les calculs du navigateur, retours compris
  (ventes négatives) : les tests comparent chaque réponse au calcul d'avant.
- **Le compte de démonstration repart à neuf chaque jour** : le premier appel
  de `/api/sante` de la journée (contrôle de santé de Render, ou réveil par
  cron-job.org à 7h) le remet dans son état d'origine, après la réponse, en une
  seule transaction, et ferme ses sessions (40 accumulées le 02/10). Seul ce
  compte est touché ; le verrou du jour est dans le cache en base, il survit
  donc aux redémarrages.
- **Confidentialité** : un visiteur de la démonstration voyait, à l'étape
  « Payer », le vrai numéro Wave et le nom du bénéficiaire, et pouvait déclarer
  de faux paiements dans la file de l'administrateur. Désormais, aucun numéro
  n'est envoyé au compte de démonstration, les boutons de paiement y sont
  désactivés, et une déclaration y est refusée (403).
- **Cloisonnement sûr sous Octane, Swoole ou FrankenPHP** : la boutique active
  et les caches des plans et réglages vivent dans le conteneur de
  l'application, remis à zéro au début de chaque requête
  (`OublierBoutiquePrecedente`). Un test vérifie qu'une boutique ne survit pas
  à la requête suivante.
- **« Quitter » ferme aussi la session sur le serveur** (avant : seulement dans
  le navigateur, le jeton restait valable 7 jours). La liste des appareils
  connectés n'affiche plus les sessions expirées.
- **« Mon plan » sur ordinateur** : offres sur trois colonnes, paiement sur deux
  avec le récapitulatif à droite (maquettes ajoutées au canevas Claude Design,
  version 5). Le téléphone garde sa présentation.
- **Divers** : la case « Abonnement » de l'accueil dit le plan (« Essai Pro ») ;
  l'empreinte CSP du script anti-flash se calcule sur les fins de ligne que lit
  le navigateur (un `index.html` extrait en CRLF sous Windows bloquait le
  script en local) ; les derniers noms anglais arrivés avec les abonnements
  sont traduits (`plan-cta` → `plan-bouton`, `plan-chip` → `plan-pastille`,
  `adm-compte-2fa` → `adm-compte-double-facteur`, `$mrr` → `$revenuMensuel`).

Tests : PHPUnit 134/134, Vitest 157/157 (dont 8 sur l'empreinte CSP).

**Mise en ligne du 02/10/2026** : sauvegarde chiffrée lancée à la main juste
avant (réussie, 206 Ko), puis fusion dans `main` (0ae75d5), en ligne à 14h30
UTC. Vérifié en production : nouvelles adresses protégées et justes, compte de
démonstration sans numéro de paiement et déclaration refusée (403), jeton
inutilisable après « Quitter », remise à zéro de la démonstration faite au
premier contrôle de santé (40 sessions fermées), site et styles traduits
livrés ; puis parcours dans un navigateur sur le site en ligne, sur ordinateur
et sur téléphone, sans erreur.

**Défaut trouvé pendant cette vérification, puis corrigé** : toutes les ventes de
la démonstration étaient datées du jour de la remise à zéro. `cree_le` n'est
pas remplissable, et `Vente::create` l'ignorait sans rien dire (défaut d'origine
de l'amorceur, devenu visible chaque jour avec la remise à zéro). L'amorceur
date désormais ses ventes sur les 30 derniers jours ; effet à la remise à zéro
suivante.

### 3.8 — Assistant vocal en wolof et en français *(en ligne depuis le 03/10/2026)*

Le commerçant **maintient le micro vert, comme pour un vocal WhatsApp**, et
pose sa question en wolof ou en français. L'assistant répond par écrit puis à
voix haute, dans une discussion présentée comme celle de WhatsApp. Il
**consulte** (ventes du jour, stock d'un produit, produits bientôt finis, dette
d'un client) ou **guide** : il ouvre la page où agir et entoure le bouton à
toucher. **Il n'enregistre rien lui-même.**

- **Chaîne** (choisie après les essais du 1er et du 2 octobre, voir le dossier
  de tests `test-vocal`) : oreille Soynade (`oolel-speech-v1`) pour le wolof,
  Gemini pour le français ; cerveau Gemini, qui lit le wolof directement et
  appelle des outils en lecture seule ; voix Oolel-Voices, demandée à part
  pour que la réponse écrite n'attende pas. Les nombres sont écrits en lettres
  avant la voix (« 2 000 » était lu « deux zéro »).
- **Qui l'a** : les abonnés dont le plan inclut la fonctionnalité « Assistant
  vocal » (cochée pour Essentiel, Pro et Entreprise, réglable dans l'écran
  Plans de l'administration) — période payée, offerte ou en délai de grâce ;
  **pas pendant l'essai gratuit**. L'employé profite du plan de son patron et
  ne lit que ce que ses droits lui ouvrent. Le compte de démonstration ne l'a
  jamais. Sans `CLE_API_SOYNADE` et `CLE_API_GEMINI`, personne ne l'a.
- **Garde-fous** : 40 questions par jour et par commerçant ; message de
  30 secondes au plus ; aucun son conservé (la table `questions_assistant`
  garde le texte, les outils appelés et la durée de chaque étape) ; un nom de
  client ou de produit inconnu n'est jamais inventé (l'assistant propose les
  noms proches et demande) ; la langue est demandée au tout premier appui (un
  message wolof écouté « en français » donnait du charabia).
- **Code** : `app/Services/AssistantVocal/`, `ControleurAssistantVocal`
  (`GET /assistant-vocal/etat`, `POST /assistant-vocal/questions`,
  `POST /assistant-vocal/questions/{id}/voix`) ; côté site
  `composants/BoutonVocal.tsx`, `DiscussionAssistant.tsx`, `AssistantVocal.tsx`
  (chargé seulement pour ceux qui y ont droit), `outils/enregistreurVocal.ts`
  (WAV 16 kHz fabriqué dans le navigateur).
- **Tests** : PHPUnit 183/183, Vitest 192/192 ; essais réels avec les clés
  (Soynade transcrit parfaitement l'enregistrement fait par le navigateur) et
  parcours dans un navigateur (téléphone, ordinateur, thème sombre).

**Risques acceptés pour l'instant** (Gemini reste sur l'offre **gratuite** :
Google refuse les cartes prépayées, seules disponibles) :

- le quota gratuit de Google est **partagé par tous les commerçants** et s'est
  épuisé le 02/10 après quelques dizaines d'appels : l'assistant répondra
  alors « ne répond pas pour le moment » ;
- sur l'offre gratuite, Google peut utiliser les questions (noms de clients,
  montants) pour améliorer ses produits : à dire dans les mentions légales
  (voir 3.2) ;
- Soynade reste payant : ≈ 13 à 21 F par question ;
- l'API n'a que 4 processus Apache, et une question en occupe un 5 à 60
  secondes : à surveiller au-delà de quelques utilisateurs simultanés.

**À valider** : trois phrases en wolof écrites sans locuteur natif
(« Dégguma bu baax. Mën nga ko waxaat ? », « Bësal fii », « Tey ñaata laa
jaay ? »).

**Mise en ligne du 03/10/2026** : sauvegarde chiffrée lancée à la main juste
avant (réussie), puis `main` avancé de `18cddc9` à `834b16d` ; en ligne à
01h12 UTC, six minutes après l'envoi. Les clés Soynade et Gemini ont été
posées par le propriétaire dans Render. Vérifié en production : les quatre
adresses neuves refusent un appel sans jeton (401), CORS accepte l'envoi
depuis le site, le compte de démonstration n'a ni le micro ni le droit de
poser une question (403), la migration a coché l'assistant dans Essentiel,
Pro et Entreprise (pas dans Gratuit), le site ne télécharge le code de
l'assistant que pour ceux qui y ont droit, « Mon plan » le présente ; parcours
dans un navigateur sur téléphone et ordinateur, sans erreur.

**Remise à zéro de la démonstration coupée ce jour-là** : elle se lance après
le premier appel de `/api/sante` de la journée, mais le verrou du jour est
posé AVANT le travail. Le premier appel du 03/10 (01h11, ancienne version) l'a
lancée, et le remplacement du conteneur par la mise en ligne l'a coupée : le
verrou bloque la journée. Sans gravité (la démonstration fonctionne avec les
ventes de la veille) ; à revérifier le 04/10. À corriger : ne poser le verrou
du jour qu'après la réussite (avec un verrou court « en cours »), et ne pas
mettre en ligne juste après le premier appel de la journée.

**Premier essai du propriétaire, le 03/10 au matin** : l'assistant fonctionne
(« pour une V1 c'est parfait »), mais il est **lent** : le cerveau Gemini 3.8 de
l'offre gratuite met 24 à 45 secondes. Le propriétaire a placé
`gemini-3.5-flash-lite` en tête de `MODELES_GEMINI` dans Render (1,6 à 3,5 s,
bons outils, wolof un peu moins naturel). Les autres pistes sont rangées pour
la V2 (cerveau en un seul appel, modèle selon la langue, transcription affichée
dès l'oreille, Gemini payant).

**V1.1, le même jour** — défauts vus sur ses captures, corrigés : l'assistant
annonçait « le bouton qui clignote » sur des pages où rien n'est entouré
(chaque page dit désormais ce qu'on y fait, et l'outil précise s'il y a un
bouton entouré : « + Nouvelle » des commandes, « + Ajouter » des
fournisseurs et « 🔒 Clôturer la journée » de la caisse le sont devenus) ; il
répondait parfois en français en mode wolof (la langue est rappelée à la fin
des consignes et sous chaque question) ; il inventait la couleur des boutons ;
« acheter un produit » ouvrait la vente au lieu des commandes ; il tutoyait en
français. Rejoué sur les questions du propriétaire avec Flash-Lite : réponses
dans la bonne langue, bons boutons, 1,5 à 2,8 s.

**Défaut ancien corrigé dans la foulée** : le bouton « Essayer sans compte »
de l'écran de connexion avait gardé son texte blanc, dessiné pour l'ancien fond
violet ; posé sur la carte claire, il était illisible. Il devient une pastille
teintée (titre 15:1, sous-titre 4,9:1, lisible aussi en thème sombre).

### 3.9 — Phase de test avec de vrais commerçants *(en ligne depuis le 03/12/2026)*

But : confier l'application à des commerçants pour recueillir les données du
mémoire.

**Gratuit trois mois, tout compris.** Une migration règle l'essai à 90 jours
sur le plan Entreprise ; l'assistant vocal, d'habitude réservé aux abonnés,
est ouvert pendant l'essai (la démonstration publique reste sans assistant).
L'écran d'inscription l'annonce. Les comptes déjà inscrits en profitent aussi
à partir du 03/12, sauf ceux qui paient déjà.
**À la fin de la phase de test** : remettre la durée et le plan d'essai voulus
dans Admin › Paramètres, et retirer la ligne « Phase de test » de l'écran de
connexion (`sections/Connexion.tsx`).

**Fluidité.** Connexions persistantes à la base (`DB_PERSISTANTE`), limiteur
de débit en mémoire APCu (`CACHE_LIMITER=apc`), routes et événements mis en
cache, appels parallèles vers l'IA, mesure `Server-Timing` sur chaque
réponse, moins de fichiers pré-téléchargés par le site (1,6 Mo au lieu de 3).
Retour arrière sans redéploiement : `DB_PERSISTANTE=false` et retirer
`CACHE_LIMITER` dans Render.

**Essai complet de l'application** (petit téléphone 360 px, téléphone
390 px, tablette, ordinateur, thème sombre, hors ligne, processeur ralenti).
Défauts trouvés et corrigés : carte d'inscription coupée sur petit écran ;
champs sans étiquette (le remplissage automatique ne marchait pas) ; badge
« Gratuit » affiché à un commerçant en essai Entreprise ; choix du client
impossible depuis la fenêtre de crédit ; client gardé d'une vente à l'autre ;
**ventes en double** quand le réseau coupait au milieu d'un panier ; graphique
des rapports sans remplissage ; tutoiement ; nombres mal écrits dans
l'écran de réapprovisionnement ; contrastes insuffisants en thème sombre ;
barre de défilement qui clignotait sur ordinateur ; animation de fond
continue sur téléphone ; logos absents hors ligne ; verrou de la remise à
zéro de la démonstration posé avant la réussite (corrigé : posé après) ;
confirmations de l'admin cachées derrière la fiche du commerçant sur
téléphone ; titre et description des réglages collés.

**Ajouté pour les vrais utilisateurs** : « Nouveau mot de passe » dans la
fiche d'un commerçant (admin), et « Changer mon mot de passe » dans les
paramètres. Avant, un commerçant qui oubliait son mot de passe restait
dehors (3.1), et personne ne pouvait changer le sien une fois connecté.

**Mises en ligne du 03/12/2026** : sauvegarde manuelle chiffrée (réussie)
puis `9365ee4` à 01h08 UTC (migration de l'essai, fluidité, corrections),
puis `4ccee19` à 01h30 (mots de passe, admin mobile). Vérifié en
production : commit annoncé par `/api/sante`, démonstration en essai
Entreprise jusqu'au 03/03/2027, assistant refusé à la démonstration (403),
site avec les nouveaux textes et les logos pré-téléchargés.

### 3.10 — API sur Railway *(en ligne depuis le 03/12/2026)*

Pourquoi : le plan gratuit de Render endort l'API (réveil de 30 s constaté
le 03/12 à 10h50 malgré cron-job.org), lui donne 0,1 processeur et un quota
de 750 h partagé. Railway (plan Hobby de l'utilisateur, déjà payé pour ses
autres projets) la garde toujours allumée, pour environ 1 $ par mois
(62 Mo de mémoire en moyenne, 195 Mo au plus).

- Projet Railway `fearless-fulfillment`, service `samacommerce-api`, région
  Amsterdam, dossier `apps/api`, contrôle de santé `/api/sante`, redéploiement
  seulement si `apps/api/**` change. Le service `samacommerce-web` de ce
  projet a été supprimé (le site reste sur Render) ; `samacommerce-ia` sert
  depuis à l'IA (voir plus bas).
- Le site (toujours sur Render, gratuit) appelle Railway : `VITE_URL_API`
  dans `render.yaml`. L'API Render reste en secours sur la même base pour
  les téléphones dont le service worker n'a pas encore pris la nouvelle
  version. **À suspendre vers le 17/12/2026**, pas avant.
- **Piège corrigé (`ccb6378`)** : derrière le relais de Railway, Apache avec
  KeepAlive immobilisait ses 4 processus 5 s par connexion → requêtes en
  attente 4 à 30 s (médiane 9,6 s dans le navigateur). `KeepAlive Off` →
  médiane 0,5-0,6 s. Les journaux HTTP de Railway (`railway logs --http`)
  séparent le temps « amont » (notre conteneur) du réseau : c'est ce qui a
  tranché.
- Mesuré depuis le Sénégal : à connexion réutilisée, Railway et Render
  répondent pareil (~0,35 s) ; la toute première connexion est plus lente sur
  Railway (relais à Paris, contre un relais Cloudflare à Dakar pour Render).
  Le temps restant vient surtout des allers-retours vers la base (~55 ms par
  requête SQL).
- La tâche cron-job.org appelle désormais
  `https://samacommerce-api-production-18ae26f8.up.railway.app/api/sante`
  (vérifié le 03/12 à 12h40 dans les journaux HTTP de Railway) : elle
  déclenche chaque matin la remise à zéro de la démo et les rappels
  d'abonnement.

**La base a suivi le même jour (12h30 UTC).** Supabase (Irlande) coûtait
~55 ms par requête SQL ; la base Railway (service `Postgres`, PostgreSQL 18,
Amsterdam, réseau privé `postgres.railway.internal`) en coûte 1 à 2. Mesuré :
travail du serveur 20-60 ms par appel au lieu de 350-960 ms ; dans le
navigateur, médiane 0,2 s (10 % les plus lentes : 0,34 s) au lieu de 0,5-0,6 s
(1,6 s).

- Copie faite par un service Railway temporaire (`postgres:18`) : `pg_dump`
  du schéma `public` (sans propriétaires ni droits), import avec
  `ON_ERROR_STOP`, puis comparaison des 36 tables : mêmes nombres de lignes.
  Piège : modifier la commande de démarrage d'un service relance déjà un
  déploiement ; ne pas en demander un second (la copie a tourné deux fois,
  la seconde s'est arrêtée sans rien écrire).
- Variables de l'API : `DB_URL=${{Postgres.DATABASE_URL}}` ; l'ancienne
  adresse reste dans `DB_URL_SUPABASE` pour revenir en arrière (remettre sa
  valeur dans `DB_URL`).
- L'adresse publique (`DATABASE_PUBLIC_URL`, proxy TCP) sert à la
  sauvegarde quotidienne : `sauvegarde-base.yml` installe désormais
  `pg_dump` 18 (le 17 refuse un serveur 18) ; le secret garde son nom
  historique `SUPABASE_DB_URL`.
- L'API Render est **suspendue** depuis le 03/12/2026 (~13h15 UTC, page
  « Service Suspended » vérifiée) : elle écrivait encore dans Supabase. Le
  service reste décrit dans `render.yaml` ; le réactiver pointerait de
  nouveau vers Supabase (sa variable `DB_URL` n'a pas changé). Le secret de
  sauvegarde a été changé par l'utilisateur et la sauvegarde de contrôle a
  réussi (run 47111666581).

**L'IA a suivi le même jour (~14h UTC).** Sur Render, elle dormait : l'API
partait le plus souvent sur son calcul de secours. Elle tourne maintenant sur
Railway (service `samacommerce-ia`, dossier `services/ia`, Amsterdam,
redéploiement seulement si `services/ia/**` change), et l'API la joint par le
réseau privé : `URL_SERVICE_IA=http://samacommerce-ia.railway.internal:8001`.
Mesuré : sonde de `/api/sante` 7 à 25 ms ; ce jour-là, les prévisions de la
démo sortaient du modèle (`methode: modele`). Depuis 3.11 (`7bb3fda`, le même
soir), le modèle ne répond plus que dans sa plage d'entraînement : la démo
affiche « Estimation », ce qui est voulu.

- Piège : `uvicorn --host ::` n'écoute qu'en IPv6 (asyncio), alors que le
  contrôle de santé de Railway arrive en IPv4 : déploiement refusé. Le réseau
  privé de cet environnement passe aussi en IPv4, donc `0.0.0.0` suffit.
- L'ancienne IA Render n'est plus appelée par personne (l'API Render est
  suspendue) ; elle peut être suspendue à son tour.
- **Vers le 17/12/2026** : supprimer l'ancienne base Supabase (après une
  dernière sauvegarde), puis la variable `DB_URL_SUPABASE` de l'API Railway.

### 3.11 — Prévision de la demande : le modèle reste dans sa plage *(03/12/2026)*

Le modèle de demande prédisait ~4,4 ventes/jour pour un produit sans vente,
créé la veille, ou vendu à 200/jour : les arbres n'extrapolent pas hors des
données apprises. Et l'API envoyait toujours 30 jours, complétés par des zéros
avant la création du produit et comptant la journée en cours, inachevée : la
méthode simple promise pour les produits sans historique ne servait jamais.

- `services/ia` : le modèle ne sert que si chacune de ses 5 variables reste
  dans la plage vue à l'entraînement (`modeles/domaine_demande.json`, écrit
  désormais par `entrainer_demande.py` à côté du modèle) ; sinon, moyenne
  pondérée. `nb_jours` y vaut toujours 14 : un historique plus court en sort.
- `ControleurIa::reappro` : série du jour de création du produit (ou J-30)
  jusqu'à la veille.
- Conséquence assumée : avec les données synthétiques, la plage est étroite
  (moyenne sur 14 jours de 3,7 à 6,7) ; la démo (~1 vente/jour/produit) et la
  plupart des produits réels affichent « Estimation » jusqu'au réentraînement
  sur données réelles.
- L'amorceur de la démo date ses produits de J-31, sinon leur mois de ventes
  serait invisible pour la prévision.

### 3.12 — Nouvel écran d'entrée *(14/12/2026)*

Connexion et inscription sont deux cartes qu'on échange du doigt devant une
boutique de quartier en 3D, dont l'enseigne porte le nom que le commerçant est
en train de taper. L'inscription pose une question par carte : nom, e-mail, mot
de passe. Le détail du parti pris est dans `DESIGN.md` et dans
`.impeccable/surfaces/apps-web-src-sections-connexion-tsx.md`.

- **Identifiant.** E-mail proposé d'abord ; le numéro reste à un toucher, et
  l'appareil retient le dernier choix. Un numéro s'écrit comme on veut
  (« 77 123 45 67 », « +221… ») : le site le ramène à ses 9 chiffres avant l'envoi (`outils/identifiant.ts`, même règle que `App\Support\Telephone`).
  À la connexion, l'écriture brute est essayée en second, pour les comptes
  créés avant avec des espaces.
- **Défauts anciens corrigés au passage.** Sans réseau, l'écran annonçait
  « Identifiants incorrects ». Un code de réinitialisation que le serveur
  n'avait pas pu envoyer était quand même demandé.
- **Polices servies par notre site.** La feuille de Google bloquait le premier
  affichage : 11 s mesurées le 14/12 sur un réseau lent.
- **Images, pas moteur 3D.** La scène est calculée dans Blender
  (`apps/web/illustrations/boutique.py`, environ 20 minutes sur ce poste) et
  livrée en images de 32 à 70 Ko. three.js est retiré du projet.
- **Limite connue.** Un compte créé avec un numéro ne peut pas recevoir de code
  par e-mail : en cas d'oubli, c'est l'administrateur qui change le mot de
  passe (panneau d'administration, voir 3.9). L'écran le dit au lieu de faire
  attendre un code. Un compte par e-mail n'a cet avantage qu'une fois le
  domaine d'envoi vérifié (3.1).
- **Revenir en arrière.** L'ancien design complet est sous l'étiquette Git
  `design-v1-2026-12-14` ; copie hors dépôt et 120 captures dans
  `_sauvegardes/design-2026-12-14`, avec la marche à suivre.

### 3.13 — Navigation sur téléphone et images des sections *(14/12/2026)*

- **« Retour » du téléphone.** L'application n'inscrivait rien dans
  l'historique : sur Android, « Retour » la FERMAIT, même au milieu d'une vente.
  Il ramène maintenant à l'accueil (`outils/useEcran.ts`) et ferme d'abord la
  fenêtre ouverte. Deux niveaux seulement, accueil puis section.
- **Le panier survit** à un changement d'écran (`sections/Vente.tsx`). Il était
  perdu dès qu'on quittait Vendre, même par la flèche. En mémoire seulement :
  fermer l'application ou changer de compte repart à vide.
- **Glisser vers la droite** ramène aussi à l'accueil (`outils/useGlisserRetour.ts`).
  Les bandes qui défilent de côté et la case en cours de saisie gardent leur geste.
- **Barre du bas** (`composants/NavigationBas.tsx`) : pilule qui grandit en menu.
  Stock y remplace Paramètres, qui reste dans « Plus » et sur la photo de
  l'accueil.
- **Une image par section** (`composants/IconeSection.tsx`). Clients et Paramètres
  partageaient la même silhouette, Inventaire et Commandes le même bloc-notes, et
  Vendre, Crédits, Chiffres et Catégories changeaient d'image d'un écran à l'autre.
- **Accueil** : le bandeau défile avec la page au lieu d'occuper 210 px ; le montant
  encaissé, affiché deux fois, ne l'est plus qu'une ; le guide fermé reste fermé.
- **Tablette debout** : l'application occupe la largeur (860 px au lieu de 480).

### 3.14 — Écran Vendre *(15/12/2026)*

- **Double vente corrigée.** Pendant l'envoi, « Espèces », « Wave »… restaient
  touchables, et chaque toucher tirait un nouvel identifiant : sur un réseau lent,
  deux touchers enregistraient DEUX ventes (prouvé par un test avant correction).
  Un seul envoi à la fois désormais, et la feuille ne se ferme pas pendant l'envoi.
- **Barre du panier** fixe dès le premier article : nombre d'articles, total,
  ENCAISSER. Le panier s'ouvre en feuille montante ; « Retour » la ferme.
- **Le produit montre ce qu'on a pris** (pastille violette) et porte un « − ».
  Le stock ne s'affiche plus que s'il en reste 5 ou moins (« reste 3 », « Fini »).
  Trois colonnes à partir de 360 px.
- **Vente faite** : montant, « Vendu », reçu, et les billets que le client peut
  tendre (aux couleurs des billets CFA) : un toucher donne la monnaie à rendre
  (`outils/monnaie.ts`). Rien à fermer : le produit suivant efface tout.
- **Recherche et scanner** sur la même ligne que les rayons, toujours visibles.
  Un produit introuvable s'ajoute d'ici, avec le nom déjà tapé.
- **Recherche « en bas de l'écran »** (idée de la capture) : écartée, le bas porte
  déjà la barre du panier, le micro et la barre de navigation.
- Le panier prévient quand on dépasse le stock (« Il en reste seulement 3 ») ;
  la jauge de marge ne s'affiche plus que pour un prix à discuter ou en danger.

### 3.15 — Tous les autres écrans *(15/12/2026)*

**En production le 15/12/2026 vers 3h UTC** (00941e6, puis 5b4eccb pour les chiffres coupés à 320 px), après une sauvegarde manuelle de la base. Vérifié en production avec le bouton démo seulement, sans rien enregistrer : 16 écrans sur 320, 390 et 1440 px, feuilles sous Chromium et WebKit, déconnexion à la fin.

Même façon de faire partout : formulaires en feuille montante (champs de 52px,
texte de 17px), fiches qu'on touche pour les modifier, « Supprimer » rangé dans la
feuille, icônes Lucide à la place des emojis-boutons, image de la section pour les
écrans vides. Base commune dans `apps/web/src/ecrans.css` ; 97 sélecteurs CSS morts
retirés de `theme.css`. Vérifié sur 320×568, 360×640, 390×844 (clair et sombre),
820×1180, 844×390 et 1440×900, avec axe (aucune faute) et sous WebKit.

Défauts trouvés en chemin, tous corrigés :

- **Stock « + » écrasait les ventes.** Le bouton envoyait le TOTAL : une vente faite
  entre-temps sur un autre téléphone était effacée. Il envoie maintenant un écart
  (`POST /api/produits/{id}/ajuster`, verrou de ligne, plancher 0, test
  `AjustementStockTest`), groupé sur 600 ms, et revient en arrière avec un message
  si le réseau manque. La fiche produit n'envoie le stock que s'il a changé.
- **Commande reçue deux fois = stock doublé**, et un produit au kilo recevait des
  grammes : « 25 kg » ajoutait 25 g. Corrigé côté serveur (`ReceptionCommandeTest`).
- **Valeur du stock ×1000** pour les produits au kilo (Stock, Inventaire, et leurs
  exports Excel et PDF).
- **Actions muettes en cas de panne** : « Il a payé » (Crédits), fermer la caisse,
  retirer un vendeur, changer de boutique ne disaient rien si le réseau tombait.
  Chacune dit maintenant ce qui n'a PAS été fait.
- **Doubles envois** possibles sur Crédits, Retours, Commandes reçues, Boutiques et
  le produit ajouté depuis Vendre : un seul envoi à la fois.
- **Livraisons** : l'étape avançait à l'écran avant la réponse du serveur.
- **Chiffres** affichait le code brut du moyen de paiement dans l'historique.
- **Catégories** : un toucher sur la tuile pouvait basculer « prix à discuter ».
- **Accueil sur ordinateur** : les alertes de stock s'affichaient deux fois.
- **Classe partagée par erreur** : la carte de clôture de Caisse portait le même nom
  que les lignes de l'animation de fin de journée et l'aurait cassée.
- **320 px** : le nom du produit se cassait lettre par lettre à côté des boutons de
  stock, et le badge du plan écrasait le numéro dans Paramètres.

---

## 4. Dette technique connue

**Le plan gratuit Render** *(réglé le 03/12/2026)*. Les services s'endormaient
après 15 minutes, avec 30 à 50 secondes de réveil. L'API, la base et l'IA
sont passées sur Railway (plan Hobby, toujours allumées) ; seul le site,
statique, reste sur Render, où il ne s'endort pas (voir 3.10).

---

## 5. Exploitation au quotidien

### Tâches automatiques (GitHub Actions)

| Tâche (fichier) | Rythme | Rôle |
|---|---|---|
| **Sauvegarde base** (`sauvegarde-base.yml`) | Chaque nuit, 02h17 UTC | Export chiffré, contrôlé, conservé 90 jours |
| **Intégration continue** (`integration-continue.yml`) | À chaque envoi sur `main` | Tests API + site + IA, analyse du code, construction |
| **Vérifier la restauration** (`verifier-restauration.yml`) | Le 1er de chaque trimestre, ou à la main | Restaure la dernière sauvegarde dans une base PostgreSQL 18 jetable et compare chaque table à l'archive |

Jusqu'au 30/09/2026, ces fichiers s'appelaient `backup.yml`, `keepalive.yml` et
`ci.yml` : GitHub range leurs anciennes exécutions sous ces noms.

**Réveil de l'API : sur cron-job.org depuis le 01/10/2026** (toutes les 10 min,
de 7h à 21h, heure de Dakar ; réglages dans `DEPLOIEMENT.md`, section 7). La
tâche GitHub qui le faisait (`garder-api-eveillee.yml`) ne tournait que 2 à 4
fois par jour au lieu de 84 : GitHub retarde ou saute les planifications
fréquentes. Elle a été retirée.

### Variables à connaître

Sur **Render** (service API) : `ADMIN_PASSWORD`, `RESEND_API_KEY`,
`URL_SERVICE_IA`, `SANCTUM_EXPIRATION` (30 jours), `SENTRY_LARAVEL_DSN` (vide).

Sur **GitHub** (secrets) : `SUPABASE_DB_URL`, `BACKUP_PASSPHRASE`.

> ⚠️ **`BACKUP_PASSPHRASE` doit être conservée ailleurs que sur GitHub.** Sans
> elle, aucune sauvegarde n'est récupérable — y compris par vous.

### Restaurer la base

Procédure complète dans [`RESTAURATION_BASE.md`](RESTAURATION_BASE.md).
À tester **une fois par trimestre** : une sauvegarde jamais restaurée n'est pas
une sauvegarde. C'est automatique depuis le 03/12/2026 (`verifier-restauration.yml`).

---

## 6. Pièges d'exploitation à ne pas réapprendre

**Render bloque les ports SMTP sortants** (25, 465, 587). Une configuration SMTP
parfaitement correcte échoue en production alors qu'elle marche en local. D'où
l'usage de l'**API HTTP** de Resend, sur le port 443.

**`pg_dump` d'Ubuntu est un aiguilleur.** Installer `postgresql-client-17` ne
suffit pas : il faut appeler `/usr/lib/postgresql/17/bin/pg_dump` explicitement,
sinon c'est la version 16 qui répond et l'export échoue.

**Render inscrit le NOM d'un service lié**, pas son adresse. `URL_SERVICE_IA`
contenait `samacommerce-ia` au lieu de `https://samacommerce-ia.onrender.com`.

**`/api/sante` sert de sonde de diagnostic.** La latence dit tout :
**0 ms** = aucun appel tenté (URL vide) · **~2 ms** = échec DNS (adresse
invalide) · **~40 ms** = tout va bien.

**L'empreinte du paquet JavaScript du site diffère toujours de la construction
locale**, car `VITE_URL_API` est injectée à la construction sur Render. Pour
vérifier un déploiement, comparer le **CSS** ou chercher une chaîne du nouveau code.

**Deux fichiers du site ne se renomment jamais** : `sw.js` et
`manifest.webmanifest`. Un téléphone qui a installé l'application interroge
`/sw.js` pour se mettre à jour ; renommé, ce fichier répondrait 404 et le
téléphone resterait bloqué sur l'ancienne version.

**Un nom de classe enregistré en base ne se renomme pas sans migration.**
Les jetons de connexion gardent le nom de classe de leur propriétaire : en
retirant l'alias `App\Models\User`, une session ouverte avant aurait fini en
erreur 500 à chaque appel (pas en simple déconnexion). Une migration a réécrit
les jetons au nom français dans le même envoi.

**On ne change jamais le chemin de santé dans le déploiement qui le crée.**
Le réglage de Render peut s'appliquer au conteneur encore en service, qui ne
connaît pas la nouvelle adresse : il serait jugé en panne. `/api/sante` a donc
été créé par un envoi, et n'est devenu le chemin de santé qu'à l'envoi suivant.

---

## 7. Leçons de méthode

Trois fausses pistes ont été suivies avant de trouver le vrai défaut d'un
bandeau d'erreur affiché en permanence : la politique de sécurité du navigateur,
puis le poids des photos, puis la mise en veille de l'hébergeur. La capture
d'écran de l'utilisateur a tranché en une seconde.

1. **Demander une capture tôt.** Elle a résolu ce que quatre séries de tests
   n'avaient pas résolu.
2. **« Erreur affichée » n'est pas « requête en échec ».** Si les données sont
   visibles, le défaut est dans l'affichage, pas dans le réseau.
3. **Devant une lenteur, mesurer le TEMPS de réponse**, pas seulement le code de
   statut.
4. **Un état vide ne doit jamais mentir.** « Aucun produit » face à une base
   injoignable a fait croire à une perte de données. Chaque écran distingue
   désormais « c'est vide » de « je n'ai pas pu lire ».
