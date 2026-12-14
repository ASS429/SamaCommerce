---
version: 1
slug: "apps-web-src-sections-connexion-tsx"
primary_target: "apps/web/src/sections/Connexion.tsx"
related_targets: ["apps/web/src/connexion.css", "apps/web/src/composants/SceneBoutique.tsx", "apps/web/src/composants/ChampsConnexion.tsx", "apps/web/illustrations/boutique.py"]
---

# Écran d'entrée (connexion et inscription)

Portée : connexion, inscription en trois questions, mot de passe oublié, double facteur, arrivée par invitation, essai sans compte. Mode : Persuade pour la première visite, Operate pour toutes les suivantes. Utilisateur : un commerçant debout, sur un téléphone de n'importe quelle gamme, qui lit peu.

Contraintes : on comprend sans lire (une couleur et un dessin par chemin) ; jamais deux questions sur la même carte d'inscription ; e-mail d'abord, numéro à un toucher (demande de l'utilisateur, 14/12/2026) ; le bouton principal visible sans défiler dès 360×640 ; aucune promesse que le serveur n'a pas confirmée ; aucun moteur 3D téléchargé.

## Direction contract

THESIS: On n'ouvre pas un compte, on lève le rideau de sa boutique. Refuse le formulaire centré sur dégradé.

OWN-WORLD: Une boutique de quartier modélisée (auvent rayé violet et blanc, enseigne bordée d'orange, sacs de riz, bouteille de gaz, bassines), la nuit, éclairée de l'intérieur. Devant elle, deux cartes de papier à onglet : violet #7C3AED « J'ai un compte », bissap #BE185D « Je suis nouveau ».

STORY: Le rideau de fer se lève, l'enseigne souhaite la bienvenue en wolof. Le commerçant prend sa carte, répond, et entre : la scène avance jusque dans la boutique.

FIRST VIEWPORT: La marque, la boutique, la carte de connexion avec son bouton, l'onglet bissap qui dépasse.

FORM: Référence de l'utilisateur : paquet de cartes « Atelier » (Instagram, 14/12/2026). Interaction signature : le nom tapé s'écrit lettre à lettre sur l'enseigne. La carte se pousse du doigt ou se change par son onglet.
