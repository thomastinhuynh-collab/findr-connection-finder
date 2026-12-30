# Photos de la proposition

- [x] Retirer « Voir la vente » du volet ; ouvrir le carrousel depuis la photo, sans galerie supplémentaire dans la conversation.
- [x] Vérifier navigation entre trois photos, zoom, déplacement, pincement et fermeture à 394, 938 et 1280 px avec une proposition simulée ; 15 tests réussis.

# Détails de la proposition dans le volet

- [x] Afficher dans le volet déroulant les photos ouvrables en grand, le message du findr, le poids du colis et le mode de livraison quand il est connu.
- [x] Vérifié avec ta conversation à 394 px : proposition, message, poids et livraison affichés, visionneuse ouverte et refermée, 24 tests réussis, compilation OK.

# Volet unique dans la conversation

- [x] Regrouper proposition et suivi dans un volet replié à toutes les largeurs, sans déroulant imbriqué.
- [x] Vérifié avec le compte de Thomas à 1280, 394 et 320 px : ouverture/fermeture uniques, proposition et prix, lien officiel, suivi sans événement, saisie et navbar accessibles ; 29 tests réussis et compilation OK.

# Navigation depuis la messagerie

- [x] Garder la conversation sous la barre de navigation, y compris pendant la saisie.
- [x] Vérifier liste, conversation, saisie, vente, recherche et retour accueil à 394, 938 et 1280 px avec données fictives ; clavier simulé, 11 tests réussis, compilation OK. Session réelle non vérifiée : maintenance Lovable Cloud.

# Accès au compte sur tablette

- [x] Afficher le menu du compte dans la barre du haut de 641 à 1023 px, et sur l’accueil de 641 à 767 px.
- [x] Vérifier l’ouverture de Mes gains, Favoris et Paramètres avec une session de test à 641 px, le menu à 768, 938 et 1023 px, et l’accueil à 641 et 767 px ; 7 tests réussis, compilation OK.

# Mon espace compact sur ordinateur

- [x] Profil compact, état à jour discret, ventes repliables et recherches sur deux colonnes à toutes les largeurs.
- [x] Vérifié connecté à 394, 938 et 1280 px : deux colonnes sans débordement, modification du profil, ventes repliables et ouverture des recherches ; 26 tests réussis, compilation OK.

# Conversation plus lisible

- [x] Alléger l’en-tête, les suggestions et la saisie sans changer les règles des ventes.
- [x] Conversation connectée vérifiée à 320, 394 et 1280 px : saisie visible, aucun débordement, détails ouvrables et refermables sans envoi ; 24 tests réussis, compilation OK.

# Mon espace compact sur téléphone

- [x] Condenser le profil, le bloc à jour et les ventes en cours sans supprimer les détails.
- [x] Afficher les recherches sur deux colonnes : vérifié connecté à 320, 394 et 430 px, ainsi que le maintien des lignes sur ordinateur à 768 et 1280 px ; détails, modification du profil et action de recherche ouvrables sans écriture.
- [x] 42 tests concernés réussis ; compilation sans erreur et aucune erreur à l’écran.

# Saisie visible dans la conversation

- [x] Corriger l’adaptation au clavier mobile et vérifier ouverture, saisie et fermeture sans écriture réelle (320, 390 et 430 px ; clavier simulé).
- [x] Reprendre le cas Android signalé : redimensionnement temporaire de la page et suivi pendant toute la saisie ; 14 tests et simulations connectées à 320/390/430 px réussis, confirmation sur appareil réel encore nécessaire.
- [x] Publier la correction : le site publié servi le script de conversation avec l'adaptation clavier Android ; confirmation de Thomas sur son téléphone encore attendue.

- [x] Recomposer les volets et le plein écran, limiter les cartes et préserver le défilement des messages.
- [x] Vérifier les six formats avec historique, vente, suivi, photos et avertissement sans écriture réelle.
- [x] Tests et compilation ; compte rendu des résultats et limites.

# Masquage personnel des échanges

- [x] Table privée et fonction de masquage, interdite pendant une vente en cours.
- [x] Réapparition, compteurs et indicateur de suppression sans toucher aux échanges de l'autre personne.
- [x] Tests SQL fictifs annulés, compilation et tests du site, sans vérification écran.

# Contrôle des numéros de suivi

# Notifications de messages et email regroupé

- [x] Notifications atomiques, colonnes privées et protection des messages.
- [x] Email regroupé, préférence Mon compte et textes FR/EN.
- [x] Tâche protégée toutes les 5 minutes, laissée inactive pour éviter tout envoi réel.
- [x] Tests fictifs annulés et tests du site, sans vérification écran ni email réel.
- [ ] Activation réelle : attend l'accord de Thomas ; tâche en pause et envoi serveur désactivé.

- [x] Validation partagée, unicité et colonnes de reconnaissance sans modifier les lignes existantes.
- [x] Reconnaissance 17TRACK, revérifications et alertes avec versements protégés.
- [x] Affichage FR/EN et annulation à 7 jours pour un suivi non confirmé.
- [x] Tests et refus serveur vérifiés sans modifier de transaction réelle ; formulaire testé avec données simulées dans le navigateur.
- [ ] Reconnaissance réelle d'un nouveau colis et alertes après 72 h : nécessite une nouvelle expédition réelle ; aucun numéro réel enregistré pour tester.

# Liens de transaction

- [x] Relier les emails et notifications de transaction à leur réservation.
- [x] Conserver la page demandée pendant la connexion, Google et la confirmation d’email.
- [x] Tester les règles de destination et les parcours sans session sur ordinateur et navigateur mobile intégré simulé.
- [ ] Vérification réelle Google, clic de confirmation d’email et application de messagerie native : nécessite une connexion Google interactive et un appareil avec client mail ; les retours de session et le navigateur intégré simulé sont vérifiés.
- [x] Vérifier à l’écran /admin/tarifs-port (non-admin) — fait FR/EN ; bouton litiges vérifié par Thomas

# Signalement de messages et avertissement avant l'envoi

- [x] Masquage administrateur sans modifier le contenu, aperçus et email regroupé protégés.
- [x] Signalements (règles, limite horaire, capture, email à l'équipe) et page /admin/signalements.
- [x] Bouton « ⋯ », fenêtre/feuille de signalement, avertissement avant l'envoi, FR/EN et tests.
- [ ] Suspension de compte : aucune action existante, bouton non affiché ; attend une décision de Thomas.

# Marque souhaitée

- [x] Ajouter une marque facultative aux recherches, sans remplir les anciennes à leur place.
- [x] Permettre la saisie et la modification, rappeler la marque renseignée dans les deux formulaires de proposition.
- [x] Compilation OK, 451 tests réussis ; publication et modification simulées, rappels vérifiés à 394 et 1280 px ; aucune recherche réelle modifiée.

# Refus d'une proposition et fourchette de prix

- [x] Notification de refus : titre de la recherche et lien vers la conversation (refus par le buyr et proposition non retenue après un paiement).
- [x] Conversation : statut « Proposition refusée » et bouton « Faire une nouvelle proposition » pour le findr, tant que la recherche est ouverte.
- [x] Prix d'une proposition limité à -20 % / +20 % du budget, côté formulaire et côté serveur.
- [x] Tests et compilation OK ; refus simulé vérifié à 394 et 1280 px, limite serveur testée puis annulée. Notification réelle d'un nouveau refus non déclenchée.

# Coordonnées d'expédition et étapes du bordereau

- [x] Téléphone et email ajoutés aux coordonnées d'expédition du findr, avec la mention « uniquement pour créer l'étiquette ».
- [x] Coordonnées transmises au buyr après paiement seulement si elles sont complètes ; sinon le buyr attend et le délai de 3 jours démarre quand elles le sont.
- [x] Étapes du bordereau côté buyr réécrites en 4 étapes, chaque information de l'expéditeur copiable.
- [x] 459 tests et compilation OK ; formulaire et étapes vérifiés à 394 et 1280 px avec des données simulées.
- [ ] Vente en cours avec Olga : le findr doit compléter son téléphone et son email ; la mise à jour côté Olga passe par la tâche horaire, non déclenchée ici.

# Coordonnées complètes avant une proposition

- [x] Proposition impossible sans coordonnées complètes : page de recherche, page de proposition (lien direct) et serveur.
- [x] Écran de bienvenue : étape 2 « Tes coordonnées d'expédition » pour « findr » et « Les deux », avec « Plus tard ».
- [x] 461 tests et compilation OK ; vérifié à 394 et 1280 px avec un profil simulé, sans rien enregistrer.

# Fiche d'une recherche achetée (vue buyr)

- [x] Règles d'avancement (`purchaseProgress`), bannière de retour de Stripe, ruban et pastille « Achetée », bloc « Ton achat », autres propositions repliées, textes FR/EN.
- [x] Tests des règles et du bloc « Ton achat » ; compilation et tests lancés. Aucune vérification à l'écran (demande de Thomas).
- [x] Titre de la fiche en Playfair 500 : appliqué à toutes les vues (réponse de Thomas).

# Carte d'identité du profil et Mon espace en deux colonnes

- [x] `RatingStars`, `ProfileIdentityCard` partagée, variante « carte » du bloc « À faire maintenant », fond crème et deux colonnes sur Mon espace et le profil public.
- [x] Tests des trois éléments ; compilation et tests lancés. Aucune vérification à l'écran (demande de Thomas).

## Avis de fin de vente (1/3 : base et serveur)
- [x] Fichiers SQL (`db/manual-migrations/01`, `02`, `03`), ouverture des avis, tâche horaire, emails, tests.
- [x] Trois fichiers SQL exécutés par Thomas, types à jour.

## Paiements Stripe exigés pour proposer
- [x] Blocage sur la page de proposition, textes FR/EN, tests
- [x] `db/manual-migrations/04_guard_proposal_stripe.sql` exécuté

## Avis (3/3 : affichage)
- [x] Page « Les avis », note sur les propositions et la fiche, réponse, signalement, tests. Aucune vérification à l'écran (demande de Thomas).
- [x] Thomas conserve les 14 avis existants et gère lui-même leur nettoyage SQL.
- [x] Thomas souhaite les notes et totaux publics, le détail réservé aux connectés.
- [x] `05_public_rating_summary.sql` préparé, non exécuté : moyenne et totaux publics, aucune lecture directe pour anon.
- [x] Carte de profil et notes de la fiche : étoiles, moyenne et N avis ; connexion au lieu du détail pour les visiteurs.
- [x] 568 tests réussis, dont SQL isolé et refus de lecture des avis pour anon ; compilation OK, relecture sans problème majeur.
- [ ] Exécution du SQL public par Thomas.

## Avis (2/3 : donner un avis)
- [x] Fenêtre, tâche « Laisser un avis », page transaction, bloc « Ton achat », liens ?avis=1, textes FR/EN.
- [x] 592 tests et compilation OK ; aucune vérification à l'écran (demande de Thomas), aucune donnée modifiée.
- [ ] Libellés des motifs de note basse proposés : à valider par Thomas.

# Audit du 28 décembre 2026
- [x] SQL 06 préparé, 40 tests SQL isolés réussis ; formulaires de réservation, livraison et litige compatibles ; aucune exécution réelle.
- [x] Destinations Stripe, événements expiration/remboursement et versements protégés, fonctions concernées déployées ; email-test retiré du code (aucune entrée de configuration). Clé de remboursement existante conservée pour les reprises anciennes.
- [x] Liste d'attente déjà fermée aux INSERT directs (migration 0001 et politiques actuelles) ; aucun INSERT front, aucun SQL 07 nécessaire. Douze select("*") remplacés et attributs des images de listes complétés.
- [x] Compilation OK, 669 tests réussis ; relecture sans problème critique ou majeur. Aucune vérification à l'écran, aucun paiement réel ni modification de données ou app_settings.
- [ ] Exécution du SQL 06 et suppression du déploiement email-test : réservées à Thomas.

# Contrôles automatiques GitHub
- [x] Ajouter le workflow push/pull request sur main avec Node 20, cache npm, lint non bloquant, tests et compilation ; YAML validé, fichier npm synchronisé et installation npm ci isolée réussie.
- [x] Lint : 157 erreurs et 59 avertissements existants, sans correction en masse ; .oj-cache exclu des contrôles. 669 tests réussis, compilation OK ; aucune vérification à l'écran ni modification de données ou app_settings. Premier lancement GitHub à confirmer après push ou pull request sur main.

# Aperçus de partage des recherches
- [x] Fonction publique en lecture seule, métadonnées échappées et refus générique hors recherches actives ; réponses HTTP sans authentification vérifiées (200 et 404).
- [x] Bouton Partager natif/copie et commentaire sitemap sans génération dynamique. Lien direct conservé : le domaine des fonctions impose text/plain et une CSP sandbox.
- [x] 688 tests réussis et compilation OK ; métadonnées parsées sans navigateur, HTTP 200/404 sans session vérifiés. Relecture : accès public confirmé contrairement à l'alerte JWT ; défaut HTML confirmé et liens vers la fonction désactivés. Aucune vérification à l'écran ni écriture de données.
- [x] Activation des aperçus : fermée par décision de Thomas du 28 décembre 2026, les aperçus restent désactivés et aucun hébergement n'est configuré.
- [x] Destination findrapp.fr : sans objet tant que les aperçus sont désactivés ; le bouton Partager utilise le site publié Lovable.

# Export et suppression de compte

- [x] Ajouter « Télécharger mes données » et « Supprimer mon compte » dans les paramètres, avec boîte de confirmation.
- [x] Règles partagées dans `supabase/functions/_shared/accountData.ts`, couvertes par `src/lib/accountData.test.ts` ; 707 tests réussis, compilation OK.
- [ ] Exécuter `db/manual-migrations/07_data_export_requests.sql` : sans cette table, l'export reste indisponible.
- [ ] Vérifier à l'écran le téléchargement et la suppression (réservé à Thomas).

# Vitesse et accessibilité

- [x] Réglages de cache par défaut : 30 s de fraîcheur, pas de rechargement au retour sur la page, une seule tentative.
- [x] Découpage du bundle : recharts, framer-motion et le client de base dans des fichiers séparés.
- [x] Zones cliquables activables au clavier : cartes de recherche, zones d'envoi de photo, étapes « Comment ça marche ».
- [x] Inventaire des images sans texte alternatif.
- [ ] Vérification à l'écran réservée à Thomas.
- [x] 714 tests réussis et compilation OK ; aucune vérification à l'écran (demande de Thomas).

# Annulations et suppression de compte

- [x] SQL 08 archivé à l’identique, non exécuté ; test de toutes les écritures de statut serveur réussi. Contrainte actuelle confirmée, tâche horaire active ; aucun journal récent consultable.
- [x] Propositions en attente et réservations liées non payées annulées au départ ; ventes payées préservées, recherches actives conservées passées à paused, notifications FR/EN aux autres membres. Fonction de suppression déployée.
- [x] 729 tests réussis, compilation OK et relecture sans constat critique ou majeur ; aucune donnée réelle ni app_settings modifiés et aucune vérification à l’écran.
- [ ] Confirmation de la finalisation des anciennes ventes bloquées : attend un journal consultable d’une prochaine exécution réelle de la tâche horaire, non déclenchée ici.

# Conseils de rédaction dans le formulaire de recherche

- [x] Bloc « Une bonne recherche » au-dessus du champ description : trois conseils courts et un exemple rédigé repliable, masqué après la première recherche publiée.
- [x] Textes en français et en anglais, aucune icône ; 4 tests dédiés, 736 tests réussis, compilation OK.

# Alertes findr : catégorie, regroupement quotidien

- [x] Colonnes facultatives `category` et `subcategory` dans `keyword_alerts`, mot-clé plus obligatoire, au moins une cible ; migration manuelle `db/manual-migrations/09_alerts_categories.sql` exécutée par Thomas.
- [x] `notify_keyword_alerts()` et `enforce_keyword_alert_limit()` reprises : toutes les conditions renseignées doivent correspondre, une notification par recherche et par utilisateur, jamais l'auteur.
- [x] Email `alert_digest` + fonction `alert-digest` (cron sécurisé), contrôlée par `app_settings.alert_digest_enabled` laissé à false.
- [x] Page des alertes : sélecteur de catégorie et sous-catégorie, aperçu « Cette alerte aurait déclenché N recherches ces 30 derniers jours ».
- [x] Lien de notification conservé sur la fiche de recherche, la garde Stripe de la proposition existing suffit.
- [x] Exécuter `db/manual-migrations/10_alerts_keyword_per_category.sql` : autorise le même mot-clé dans plusieurs catégories, refuse seulement les doublons exacts.

# Indicateurs admin

- [x] Page `/admin/indicateurs` en lecture seule, réservée aux admins, textes FR/EN, tests dédiés.
- [x] Fichier `db/manual-migrations/11_admin_kpis.sql` (`admin_kpis()`, totaux seulement).
- [ ] Exécuter `db/manual-migrations/11_admin_kpis.sql` (Thomas).
