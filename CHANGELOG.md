# Nouveautés de SeedVault

## v1.4.9 (1er déc. 2026)
- **Python 3.10** : `Setup.bat` s'installe de nouveau avec Python 3.10 (il demandait une version de Pillow réservée à Python 3.11 et plus). Avec un Python plus récent, rien ne change.
- **Linux et macOS** : la version fenêtre et la version navigateur ont été testées (test automatique) ; le README explique comment les lancer. Supprimer (Corbeille) et le glisser-déposer restent réservés à Windows.

## v1.4.8 (1er déc. 2026)
- **Fichiers en anglais** : `run_fenetre.pyw` devient `run_window.pyw`, `creer_raccourci.ps1` devient `create_shortcut.ps1` et `requirements-fenetre.txt` devient `requirements-window.txt`. Si tu mets à jour en copiant par-dessus, tu peux supprimer les trois anciens fichiers.
- **Messages des lanceurs** (`Setup.bat`, `SeedVault.bat`, `SeedVault_Website.bat`, `Shortcut.bat`) en anglais et en français.
- **Raccourci du Bureau** : s'il affiche « Dossier SeedVault introuvable », lance une fois `SeedVault.bat` : il se répare tout seul.

## v1.4.7 (30 nov. 2026)
- **Langue au premier lancement** : SeedVault s'ouvre en français sur un Windows en français, en anglais sinon. Une installation existante garde sa langue, et le bouton FR / EN marche comme avant.

## v1.4.6 (30 nov. 2026)
- **Sécurité** : SeedVault n'accepte plus que les demandes de sa propre page. Une page ouverte sur un autre port de ton PC ne peut plus afficher tes images.
- Les demandes mal formées sont refusées proprement, sans jamais modifier `config.json` ni afficher d'erreur technique.

## v1.4.5 (30 nov. 2026)
- **Accueil** : les quatre tuiles sont deux fois moins hautes (quatre sur une ligne en grand écran), avec des couleurs plus foncées pour que le texte blanc se lise bien. Toutes affichent le titre, puis le chiffre, puis le détail.
- **Collection** sur l'Accueil : le nom du dossier au lieu du chemin complet, qui était coupé.
- **Barres d'Output et des LoRAs** : la recherche affiche « Chercher… » et peut rétrécir, pour que tout tienne sur une ligne.
- **Lecteurs d'écran** : les miniatures de la pellicule annoncent le nom de leur image.

## v1.4.4 (30 nov. 2026)
- **Onglet Embeddings** : il ne s'affiche dans la barre latérale et dans Ctrl+K que si SV trouve au moins un embedding.

## v1.4.3 (30 nov. 2026)
- **Réglages → Bibliothèque** : les dossiers sont rangés en deux blocs. « Dossiers de ComfyUI » (output, LoRAs, checkpoints, embeddings) et « Stockage de SeedVault, hors de ComfyUI » (Collection, Exemples Civitai, Réserve), avec un conseil : mettre ce second bloc sur un autre disque pour libérer de la place. Explications de chaque dossier plus claires.

## v1.4.2 (30 nov. 2026)
- **Fetch** : le bouton Fetch (et « Tout rafraîchir ») recherche aussi à nouveau les LoRAs « Perso ». Une LoRA cherchée avant d'être postée sur Civitai récupère enfin ses infos. Le Fetch automatique, lui, continue de les sauter.

## v1.4.1 (23 nov. 2026)
- **Barre latérale flottante** : arrondie, détachée des bords de la fenêtre, avec la page active en violet plein. Tous les éléments sont conservés.
- **Accueil** : les quatre chiffres (Output, Collection, Modèles, Place occupée) deviennent de grosses tuiles colorées, avec les mêmes infos.
- **Autres pages** : images et cartes de modèles plus arrondies, pastilles et onglets actifs en violet plein, panneau d'infos d'une image en carte flottante, boutons et fenêtres plus arrondis.
- **Output** : la pastille « Gardées » est retirée (c'est le rôle de la page Collection).

## v1.4.0 (23 nov. 2026)
- **Nouveau design « Noir & violet »** : fond presque noir, violet plus vif, à la place des gris violacés. Les thèmes Nord, Midnight et Dracula sont aussi plus sombres.
- **Nouveau logo** : une graine qui germe dans un cadran de coffre-fort ouvert, dans la barre latérale, l'onglet de la fenêtre et l'icône du raccourci.
- **Police** : Bahnschrift (fournie avec Windows, rien à télécharger) pour le nom de l'app, les titres, les onglets et les boutons ; Segoe UI pour le reste.
- **Icônes** sur les boutons Annuler, Enregistrer, Analyser, Afficher, Tester, Parcourir, Revoir le tuto et ceux de la visite guidée.
- **Écran vide** avec le logo, barre de progression plus fine.
- **Coins plus arrondis** (images, cartes, fenêtres, boutons), barre de recherche en pastille, images et cartes qui se soulèvent doucement au survol.
- **Cartes de modèles sans aperçu** : une couleur propre à chaque nom, à la place du violet uniforme.
- **Vie privée** : la fenêtre ne propose plus (et ne garde plus) les anciennes saisies dans les champs de recherche et de texte.

## v1.3.3 (23 nov. 2026)
- **Recherche par seed** : tape un seed dans la barre de recherche des images.
- **Images similaires** : dans la fiche d'une image, des boutons « Même seed », « Même prompt », « Même modèle » et « Même LoRA » filtrent la grille. Une pastille permet de retirer le filtre.
- **Copier la config** : un clic copie le modèle, les LoRAs avec leurs poids, le seed, les steps, le CFG et le sampler de l'image.
- **Sécurité** : ta clé Civitai ne part plus que vers Civitai (même si un téléchargement est redirigé ailleurs). Un téléchargement n'accepte plus que de vrais fichiers de modèle (`.safetensors`, `.ckpt`, `.pt`…, pas de `.zip` ni `.exe`). Les requêtes mal formées ou trop grandes sont refusées proprement, et les pages isolées (Origin « null ») sont refusées. SeedVault ne télécharge plus d'image depuis une adresse de ton réseau local.
- **Fichiers de données abîmés** : si `modeles.json`, `favoris.json` ou un autre fichier de `data` est illisible, SV en garde une copie (`.corrompu-<date>`) avant de repartir à vide, au lieu d'écraser tes trigger words et tes favoris.
- **Seeds très grands** (64 bits) : affichés et copiés exacts, au lieu d'être arrondis.
- **Modèle de même nom mais d'une autre taille** : il ne reprend plus par erreur la fiche d'un ancien modèle disparu.

## v1.3.1 (20 nov. 2026)
- **Plusieurs trigger words pour tes LoRAs** : dans la fiche, **Modifier** ouvre une zone de texte, **une ligne = un bouton** (par exemple le trigger seul, puis le bloc complet), comme pour les LoRAs de Civitai. Ctrl+Entrée enregistre.
- **Base « Illustrious » pour les LoRAs entraînées sur Civitai avec WAI ou Illustrious** : le fichier ne donne qu'un identifiant Civitai du modèle de base (`civitai:827184@2883731`), SV le reconnaît maintenant au lieu d'afficher « sdxl_base_v1-0 ».
- **Prompt négatif qui contenait aussi le positif** (images faites avec un ControlNet) : corrigé, chaque prompt n'affiche plus que son propre texte.

## v1.3 (18 nov. 2026)
- **Output et Collection séparées** : la page Images devient **Output** (les images du dossier de ComfyUI), et une nouvelle entrée **Collection** affiche tes images gardées, chacune avec son compteur dans la barre latérale.
- Une image gardée encore présente dans output apparaît aux deux endroits (badge Gardée dans Output).
- Chaque page garde **sa propre recherche et ses propres filtres** : passer de l'une à l'autre ne les mélange plus.
- Dans la Collection, la corbeille, Suppr et le clic droit **retirent de la Collection** (la copie part dans la Corbeille, l'image reste dans output si elle y est). Le bouton dossier ouvre le dossier de la Collection.
- **Accueil** : les chiffres Output et Collection, cliquables ; « Dernières générations » ne montre que output. SeedVault s'ouvre toujours sur l'Accueil.
- Ctrl+K propose Output et Collection.

## v1.2.2 (18 nov. 2026)
- **Base « Illustrious » pour tes LoRAs entraînées sur Civitai** : quand le fichier dit seulement « sdxl », SV lit le nom de la LoRA (`mon-style-illustrious-epoch-08` → Illustrious). Il compare des mots entiers : « ponytail » ne devient pas Pony.
- **Image abîmée** (fichier coupé ou corrompu) : sa tuile affiche « Image illisible » au lieu d'une erreur, et SV ne réessaie plus de la lire à chaque affichage. Pareil dans la pellicule et sur l'Accueil.
- Petites protections côté serveur : une demande mal formée ne peut plus effacer un trigger word, ni provoquer d'erreur.

## v1.2.1 (18 nov. 2026)
- **Trigger word à la main pour tes LoRAs** : dans la fiche d'une LoRA qui n'est pas sur Civitai, **Ajouter** (ou **Modifier**) à côté de « Trigger words ». Il s'affiche sur la carte, dans la fiche et sous les images, et un Fetch Civitai ne l'efface pas. Vide : SV reprend celui qu'il trouve dans le fichier.
- **Badge « Perso »** au lieu de « Introuvable sur Civitai » (en gris, plus en rose) : une LoRA entraînée sur Civitai mais pas publiée n'y est pas trouvable, c'est normal.
- **Tags d'entraînement retirés** de la fiche.

## v1.2 (16 nov. 2026)
- **Choisir l'aperçu d'un modèle** : dans la fiche d'un modèle, onglet **Mes images**, ouvre une image puis clique sur **Aperçu du modèle**. Elle devient la vignette de la carte. Pratique pour tes propres LoRAs, qui n'ont pas d'image sur Civitai.
- Un aperçu choisi reste : « Chercher les infos » sur Civitai ne le remplace plus.
- **Tes LoRAs entraînées chez toi** : SV trouve tout seul leur **trigger word** (le nom du dossier d'entraînement, par exemple `10_mon_perso` → `mon_perso`) et leur **modèle de base** (« Illustrious » au lieu de « sdxl_base_v1-0 » quand elles ont été entraînées sur WAI, Illustrious, NoobAI ou Pony). Ils s'affichent sur la carte, dans la fiche et dans le filtre des modèles de base.

## v1.1.1 (11 nov. 2026)
- **Dossier de la Réserve qui ne s'enregistrait pas** : ça arrive quand la mise à jour est dézippée pendant que SeedVault tourne. La nouvelle page parle alors à l'ancienne version, restée en arrière-plan, qui ne connaît pas ce réglage. SeedVault le détecte maintenant et affiche « Redémarre SeedVault » avec la marche à suivre.

## v1.1 (11 nov. 2026)
- **Réserve de modèles** : range les LoRAs et checkpoints que tu n'utilises pas sur ton autre disque pour libérer de la place, sans les supprimer. Clic droit sur un modèle → **Ranger dans la Réserve**, ou depuis sa fiche, ou pour toute une sélection.
- ComfyUI ne voit plus les modèles rangés ; SeedVault, si : badge **Rangé**, avec leur fiche, leur étoile, leurs exemples et les images faites avec.
- **Ressortir…** remet un modèle dans ComfyUI et demande toujours où (son dossier d'origine est proposé d'office).
- Entre deux disques, SV copie le fichier, vérifie la copie, et seulement ensuite supprime l'original. Une barre montre la progression, avec **Annuler**. Si ComfyUI utilise le modèle, s'il manque de la place ou si un autre fichier porte déjà ce nom, rien n'est touché.
- **Filtres ▾** : « En réserve » (avec la place qu'ils prennent) et « Masquer les modèles rangés ». L'Accueil distingue la place de la Réserve.
- Disque débranché : les modèles rangés restent visibles, marqués « Réserve introuvable ».
- Le dossier de la Réserve se change dans **Réglages → Bibliothèque**. Les embeddings n'y vont pas.

## v1.0.1 (10 nov. 2026)
- **Vignettes des modèles** : après « Chercher les infos » (ou un téléchargement), la vignette de la carte manquait parfois alors que les exemples s'affichaient dans la fiche. SV télécharge maintenant l'aperçu sans la clé API (les images de Civitai sont publiques), essaie plusieurs exemples et la taille d'origine si besoin, et n'enregistre plus une page d'erreur à la place d'une image.
- Si l'aperçu ne se télécharge vraiment pas, la carte montre quand même la première image d'exemple, chargée directement depuis Civitai comme dans la fiche. Une vignette qui ne se charge pas laisse place aux initiales.

## v1.0 (10 nov. 2026)
- **Raccourci du Bureau qui ne casse plus** : il passe par un petit lanceur fixe rangé dans le dossier de Windows `%LOCALAPPDATA%\SeedVault`. SeedVault y note son dossier à chaque démarrage : le raccourci (et l'épingle de la barre des tâches) marche encore si tu renommes ou déplaces le dossier, et si le dossier a changé de nom, le lanceur le retrouve tout seul à côté de l'ancien ou sur le Bureau. Relance **Shortcut.bat** une dernière fois pour en profiter.
- **Plus de bulles d'aide** grises au survol des boutons, des tuiles et des noms.

## v0.9.8.2 (10 nov. 2026)
- **Tuto à jour** : il présente aussi Rangées / Colonnes, Comparer (touche C), les filtres des modèles, les Mises à jour de la barre latérale et l'interrupteur NSFW.
- Le tuto se relance aussi depuis **Réglages → Général → Revoir le tuto**.

## v0.9.8.1 (10 nov. 2026)
- Petites tuiles : les boutons (étoile, Garder, corbeille) ne chevauchent plus la case à cocher. Sur une tuile étroite, ils passent en colonne sur le bord droit, et les infos se réduisent au nom du modèle ; sur une très petite tuile, il ne reste que la case et les boutons, en plus petit.

## v0.9.8 (10 nov. 2026)
- **Interrupteur NSFW** dans la barre latérale, sous Raccourcis. Allumé : tout s'affiche normalement. Éteint : **toutes** les images sont floutées (grille, Accueil, vue d'une image, pellicule, Comparer, Ctrl+K, aperçus et exemples Civitai), sans tri ni détection. SV se souvient de ton choix. Aussi dans Ctrl+K.
- Vue d'une image : un espace sépare maintenant le modèle de la première LoRA.

## v0.9.7.1 (10 nov. 2026)
- **Mises à jour** passe dans la barre latérale, au-dessus de Nouveautés, avec le nombre en vert et le ↻ pour vérifier sur Civitai. Un clic ouvre la section qui a des mises à jour, filtrée ; le filtre s'affiche en pastille avec sa croix.

## v0.9.7 (10 nov. 2026)
- **Comparer deux images** : bouton **Comparer** (ou touche **C**) dans la vue d'une image, puis choisis l'autre image dans la pellicule. Ou sélectionne deux images et clique sur Comparer. Les deux images côte à côte, puis un tableau des réglages : les différences sont surlignées (modèle, LoRAs et poids, seed, steps, CFG, sampler, taille), et dans les prompts, les tags propres à chaque image ressortent en violet. « Échanger » inverse les côtés.
- **Finitions** : l'image s'ouvre avec une petite animation, les tuiles brillent doucement en attendant leur miniature, et la barre latérale se réduit à la main (flèche ‹ à côté du logo). SV s'en souvient.

## v0.9.6.1 (10 nov. 2026)
- Barre des modèles allégée : **Jamais utilisés** et **Base** passent dans un menu **Filtres ▾**. Quand l'un d'eux est actif, il s'affiche en pastille avec sa croix. **Mises à jour** reste toujours visible.

## v0.9.6 (10 nov. 2026)
- **Place occupée détaillée** : sur l'Accueil, le détail par catégorie (« Checkpoints 12 Go · LoRAs 3 Go »). Dans la vue Liste des modèles, une colonne **Taille**, et le **Tri : Taille** pour voir les plus gros en premier.
- **Jamais utilisés** : nouvelle pastille dans les LoRAs, checkpoints et embeddings. Elle montre les modèles qui n'ont servi à aucune de tes images, avec la place qu'ils prennent (« Jamais utilisés · 1.2 Go »).
- **Supprimer un exemple Civitai téléchargé** depuis la fiche : « Supprimer le fichier » l'envoie à la Corbeille. SV reconnaît aussi un exemple déjà téléchargé dès qu'on l'affiche.

## v0.9.5.1 (10 nov. 2026)
- Le curseur **Taille** descend beaucoup plus bas : en rangées, d'environ 90 px de haut (une vingtaine d'images par ligne sur un grand écran) à 320 px.

## v0.9.5 (10 nov. 2026)
- **Grille en rangées par défaut** : toutes les images d'une ligne ont la même hauteur, la ligne remplit la largeur, et l'ordre se lit de gauche à droite comme un livre. Aucune image n'est coupée, chacune garde son format.
- Bouton **Rangées / Colonnes** à côté du curseur Taille, pour repasser à la mosaïque en colonnes quand tu veux. SV se souvient de ton choix.

## v0.9.4 (10 nov. 2026)
- **Les lanceurs changent de nom** : `SeedVault.bat` (la fenêtre, ex-LANCER_FENETRE), `SeedVault_Website.bat` (navigateur, ex-LANCER), `Setup.bat` (ex-INSTALLER) et `Shortcut.bat` (ex-CREER_RACCOURCI).
- **Tuto de première utilisation** : une petite visite en bulles posées sur les vrais boutons, avec la vérification de tes dossiers et la clé Civitai. Il s'ouvre une fois ; tu le revois depuis Raccourcis ou Ctrl+K (« Revoir le tuto »).
- Correctif : **supprimer une image ne réarrange plus la grille**. Seules les images de sa colonne remontent d'un cran ; Garder ou mettre en favori ne déplace plus rien.

## v0.9.3 (10 nov. 2026)
- **Accueil** (« Vue d'ensemble »), la nouvelle page d'ouverture : nouvelles images depuis hier, chiffres (images, gardées, modèles, place occupée), dernières générations, nouveaux modèles et **mises à jour disponibles** avec un bouton « Mettre à jour ».
- **Chercher partout avec Ctrl+K**, depuis n'importe où : images, modèles (nom ou trigger word), sections, outils et réglages. Flèches ↑ ↓ puis Entrée.
- **Fenêtres et menus en verre** : Réglages, Nouveautés, Raccourcis, Télécharger, Doublons, confirmations, clic droit, pastilles et thèmes deviennent translucides, avec l'appli floutée derrière. Les champs à remplir restent sombres pour rester lisibles.
- Une fiche ouverte depuis l'Accueil y revient quand on la ferme.

## v0.9.2 (10 nov. 2026)
- **Page des modèles** (LoRAs, checkpoints, embeddings), refaite :
  - **pastilles** : Tout, un bouton par sous-dossier (Person, Style…), Favoris, Mises à jour (avec ↻ pour vérifier), puis Base et Tri dans de petites listes ;
  - **nouvelles cartes** : base et badges en haut, puis le nom, le **trigger word principal** et le dossier ;
  - bouton **Cartes / Liste** : la Liste est un tableau compact (nom, base, trigger word, dossier, nombre d'images, état). SV se souvient de ton choix. La case à cocher, le rectangle, le clic droit et Suppr marchent aussi dans la Liste.
- **Trigger words compacts** dans la fiche : chaque trigger word montre son mot-clé, avec « +5 » s'il a d'autres tags. Le **survol** affiche le détail (tenue…), le clic copie l'entrée entière. Au-delà de 12, une recherche permet de filtrer.
- Vue d'une image : le curseur reste une flèche normale (plus de loupe), le zoom se fait toujours à la molette.

## v0.9.1.1 (10 nov. 2026)
- Fiche d'une LoRA ou d'un checkpoint : le même **bouton retour** en haut à gauche que pour une image (la croix du panneau disparaît).
- Exemples Civitai : la fiche tient dans l'écran, plus de barre de défilement en trop. Les barres n'apparaissent qu'au survol de la zone qui défile.
- Un prompt replié ne laisse plus dépasser le début de la ligne suivante.
- **Glisser vers ComfyUI** refait : dans la fenêtre SeedVault, c'est maintenant Windows qui fait glisser le vrai fichier, comme depuis l'explorateur.

## v0.9.1 (10 nov. 2026)
- **Nouvelle vue d'une image** :
  - barre du haut : retour, nom et infos du fichier, zoom, Voir dans le dossier, Garder, Favori, Supprimer ;
  - image en grand, avec un halo de la couleur de l'image derrière ;
  - **zoom** à la molette (vers la souris), avec − / + ou en double-cliquant. Glisse l'image pour te déplacer, et **0** ou Échap pour revenir à l'image entière ;
  - panneau **Infos de génération** translucide, qu'on replie avec › ou la touche **I**. SV s'en souvient ;
  - **pellicule** des images en bas, avec des flèches ‹ › pour la faire défiler (la molette marche aussi).
- **Exemples Civitai** d'une fiche dans le même style : image avec ombre, panneau translucide, pellicule avec flèches. Le titre de la fiche n'est plus coupé par les boutons.
- **Barres de défilement** fines et sombres partout, plus visibles au survol. Un long prompt s'affiche replié avec **Voir tout**, au lieu d'avoir sa propre barre.

## v0.9.0.1 (10 nov. 2026)
- **Nouvelle page Images** :
  - **mosaïque en colonnes**, chaque image à son vrai format ;
  - images **groupées par jour** (Aujourd'hui, Hier, puis la date), avec le nombre d'images ;
  - **pastilles de filtres** : Tout, Favoris, Gardées, Modèle, LoRA, et Dossier si tu as des sous-dossiers. Modèle, LoRA et Dossier ouvrent une petite liste ; la croix d'une pastille retire son filtre ;
  - grande recherche, qui cherche aussi dans les noms de fichiers, de modèles et de LoRAs ;
  - curseur **Taille** à droite ;
  - au survol : poids des LoRAs (« alice 0.8 ») et « Seed · steps · CFG ».
- Le menu des thèmes s'ouvre dans la barre, au-dessus de Réglages.
- Nouveautés, Raccourcis et toutes les fenêtres de confirmation : **le fond ne défile plus**, et une **croix** ferme la fenêtre.

## v0.9.0 (9 nov. 2026)
- **Nouveau design « Studio »** : barre latérale avec les sections, une partie **Outils** (Télécharger, Doublons, Nettoyer, Actualiser), puis en bas **Nouveautés**, **Raccourcis**, **Réglages**, le **thème** et la **langue**.
- **Anglais** : le bouton FR / EN en bas de la barre change la langue de toute l'interface, Nouveautés comprises.
- **Grille au vrai format** : chaque image garde ses proportions (portrait, paysage, carré) et les rangées remplissent la largeur. Un curseur règle la taille des miniatures, SV s'en souvient.
- **Au survol d'une image** : modèle, LoRAs, seed, steps et CFG, avec trois boutons : favori, Garder, Supprimer.
- **Case à cocher** sur les images et les cartes de modèles : sélection sans Ctrl ni Maj.
- **Clic droit** sur une image ou une carte : Ouvrir, Voir dans le dossier, Copier le prompt, Favori, Garder, Sélectionner, Supprimer. Sur une sélection : les actions de la sélection.
- **Suppr** sur l'image ou la carte survolée la supprime (après confirmation), même sans sélection.
- **Voir dans le dossier** : ouvre l'explorateur avec le fichier déjà sélectionné (vue détaillée, fiche d'un modèle, clic droit).
- **Glisser l'image** de la vue détaillée vers ComfyUI ou un dossier.
- **Raccourcis** : Ctrl+K va à la recherche, « ? » affiche tous les raccourcis.
- Le thème se choisit avec l'icône palette en bas de la barre : l'onglet Interface des Réglages disparaît. Doublons passe dans la barre latérale.
- Fenêtre étroite (moins de 1180 px) : la barre latérale ne garde que les icônes.

## v0.8.6 (9 nov. 2026)
- Correctif : les exemples de la galerie du créateur ont maintenant **leurs prompts et leurs réglages**. Civitai ne les envoie que si on les demande explicitement. Clique sur **↻ Rafraîchir les infos** dans la fiche, ou sur **Fetch → Tout rafraîchir**, pour les récupérer.
- Chaque exemple indique **d'où il vient** (« Exemple de la version » ou « Galerie du créateur ») et sa position (4 / 26), avec un lien **Voir sur Civitai** vers sa page.

## v0.8.5 (9 nov. 2026)
- **Sécurité** : seule la page de SeedVault peut donner des ordres au serveur. Un site ouvert dans ton navigateur ne peut plus, en douce, supprimer, télécharger ou changer des réglages via SeedVault, ni lire tes données en se faisant passer pour ton PC.
- Correctif : les exemples Civitai n'apparaissent plus en double (une même image avait deux adresses différentes selon Civitai).

## v0.8.4 (9 nov. 2026)
- Correctif : **les exemples complets arrivent enfin**. La galerie du créateur était demandée avec ta clé API, et Civitai refusait selon ses permissions. SV la demande maintenant sans clé, car c'est une page publique.
- Si la galerie ne peut pas être lue, SV le dit dans l'onglet Exemples au lieu de garder les 10 premiers en silence. La raison est aussi notée dans `data\fenetre.log`.

## v0.8.3 (9 nov. 2026)
- Correctif : si une ancienne version de SeedVault tourne encore en arrière-plan, la fenêtre ne s'y branche plus en silence. Elle explique comment la fermer. C'est ce qui donnait « Introuvable » sur « Ignorer cette version », et les exemples limités à 10.
- Fiche d'un modèle : la section Civitai du bas est remplacée par deux icônes en haut, **Ouvrir la page Civitai** et **Rafraîchir les infos**. Le grand bouton reste pour un modèle qui n'a pas encore d'infos.
- La ressource « Ce modèle » renvoie de nouveau vers Civitai.

## v0.8.2 (9 nov. 2026)
- **Tous les exemples Civitai** : SV récupère maintenant toute la galerie du créateur pour la version installée (jusqu'à 60 images), pas seulement les 10 premières. Pour tes modèles déjà fichés, clique sur **Fetch** : si tout a déjà ses infos, SV propose de tout rafraîchir.
- **Trigger words repliés** dans la fiche d'une LoRA : les 4 premiers, puis « Voir les N autres ».
- **Ignorer une mise à jour** : bouton dans la fiche. Le badge disparaît, et seule une version encore plus récente sera signalée.
- Dans les ressources d'un exemple, le modèle de la fiche est marqué **Ce modèle**, sans second lien vers Civitai.
- Correctif : **Maj+clic** marche après une sélection au rectangle.
- Fiche d'un modèle plus lisible en fenêtre (moins de 1600 px de large).

## v0.8.0 (9 nov. 2026)
- **Nouveautés** : cette fenêtre s'ouvre une fois à chaque nouvelle version. Le bouton **Nouveautés** de la barre de gauche la rouvre, avec tout l'historique.
- **Thèmes** : Violet, Nord, Midnight et Dracula (Réglages → Interface).
- **Doublons** (barre des modèles) : les modèles présents deux fois, avec la place à récupérer, Voir dossier et Supprimer.

## v0.7.1 (9 nov. 2026)
- Correctif : sur une carte avec deux badges (base + « Mise à jour » ou « Pas d'infos »), la pastille « N images » ne s'étire plus.
- Téléchargements : une croix pour retirer une ligne terminée, et **Réessayer** sur un téléchargement en échec ou annulé.

## v0.7.0 (9 nov. 2026)
- **Réglages** (barre de gauche) : clé API Civitai avec un bouton Tester, choix du site (civitai.com ou civitai.red), Fetch automatique, et tous les dossiers avec un bouton Parcourir. Plus besoin de modifier `config.json` à la main.
- **Mises à jour des modèles** : le bouton ↻ à côté de « Mises à jour » demande à Civitai s'il existe une version plus récente, pour le même modèle de base. Ces modèles ont un badge vert et un filtre. Dans la fiche, « Télécharger la mise à jour » télécharge la nouvelle version, la vérifie, puis envoie l'ancienne à la Corbeille. L'étoile passe à la nouvelle.
- **Télécharger** (barre de gauche) : colle des adresses Civitai, SV propose le bon dossier (Person / Style, checkpoints / diffusion_models), télécharge, vérifie l'empreinte et crée la fiche tout de suite.
- **Mémoire des LoRAs supprimées** : leurs trigger words restent affichés sur les images faites avec.

## v0.6.2 (9 nov. 2026)
- **Trigger words d'une image** : en haut, seulement ceux qui sont vraiment dans le prompt. Pour une LoRA à variantes (tenues), SV garde celle qui correspond le mieux.
- Si une LoRA de l'image n'a aucun de ses trigger words dans le prompt, SV le signale.
- Sous chaque LoRA, les trigger words sont remplacés par un lien « N trigger words : voir la fiche » : plus de doublon.

## v0.6.1 (9 nov. 2026)
- Les nouveaux modèles apparaissent plus vite : SV vérifie les dossiers toutes les 3 s, et un modèle s'affiche dès que Windows a fini de le copier, au lieu d'attendre un tour de plus.

## v0.6.0 (9 nov. 2026)
- **Nouveaux modèles automatiques** : une LoRA, un checkpoint ou un embedding ajouté dans `models` apparaît tout seul, une fois sa copie terminée, et passe automatiquement par le Fetch Civitai. Un message dit ce qui a été trouvé. Pour couper le Fetch automatique : `"auto_fetch": false` dans `config.json`.
- **Badges** sur les cartes de modèles : « Pas d'infos » (jamais passé par le Fetch) et « Introuvable sur Civitai ».
- **Trigger words en haut** de la vue détaillée d'une image, au-dessus du prompt positif, avec « Tout copier ».
- **Icône de copie** sur les trigger words.
- **Télécharger l'original** d'un exemple Civitai, rangé dans le dossier des exemples (un sous-dossier par modèle).
- **Nettoyer** affiche la liste complète des fiches qui seront retirées.

## v0.5.0 (9 nov. 2026)
- **Garder** : le bouton en forme de boîte, dans la vue détaillée, copie l'image dans la Collection (un sous-dossier par mois). Elle reste dans SeedVault même si tu la supprimes de `output`. Filtre **Gardées** dans la barre des images.
- **Supprimer** une image ou un modèle : bouton corbeille ou touche **Suppr**. Le fichier part dans la Corbeille Windows, après confirmation. Un modèle part avec ses fichiers annexes (`.metadata.json`, aperçu).
- **Sélection multiple** : reste appuyé et glisse pour tracer un rectangle. Tu peux aussi faire Ctrl+clic, Maj+clic ou Ctrl+A, et Échap pour tout désélectionner. Une barre propose alors Garder, Favoris, Fetch et Supprimer.
- **Nettoyer** (barre de gauche) : retire de `data` les miniatures, les fiches et les favoris de fichiers supprimés depuis l'explorateur. Un résumé s'affiche avant.
- Un modèle déplacé dans un autre sous-dossier garde sa fiche et son étoile.

## v0.4.5 (8 nov. 2026)
- Correctif : la fenêtre ouverte et le raccourci épinglé partagent le même identifiant Windows. La barre des tâches affiche une seule icône SeedVault.

## v0.4.2 (8 nov. 2026)
- Nouveau logo : une graine avec une serrure.
- Le logo apparaît dans l'appli, sur l'écran de démarrage, sur la fenêtre et dans la barre des tâches.
- `CREER_RACCOURCI.bat` crée un raccourci sur le Bureau, avec l'icône.

## v0.4.1 (8 nov. 2026)
- L'appli s'appelle désormais **SeedVault** (ex-Galerie).
- Bouton pour ouvrir le dossier de chaque section dans l'explorateur Windows.

## v0.4.0 (8 nov. 2026)
- **Fetch Civitai** : récupère les infos d'un modèle (trigger words, tags, exemples, aperçu), seul ou pour toute une section.
- **Ressources utilisées** dans les exemples Civitai : checkpoint et LoRAs, avec un lien vers Civitai et la mention « Installé ».
- Aperçus et exemples **vidéo**.
- **Favoris** pour les images (touche F) et les modèles, avec un filtre.
- Les nouvelles images de `output` apparaissent toutes seules.

## v0.3.0 (8 nov. 2026)
- Nouveau design : barre verticale à gauche, tuiles au format portrait.
- Prompts et paramètres copiables d'un clic.
- **Exemples Civitai** dans la fiche d'un modèle : paramètres, prompts et miniatures.

## v0.2.0 (7 nov. 2026)
- Onglets **LoRAs**, **Checkpoints** et **Embeddings**, avec aperçus et trigger words.
- Import des fiches de LoRA Manager.
- Recherche dans les prompts, filtres par modèle et par LoRA.

## v0.1.1 (7 nov. 2026)
- Lecture des images A1111, Forge et Civitai.

## v0.1.0 (7 nov. 2026)
- Première version : grille des images de `output` et vue détaillée avec les infos de génération.
