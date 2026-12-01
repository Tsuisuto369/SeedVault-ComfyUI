# SeedVault

*English: see [GUIDE.md](GUIDE.md).*

Galerie privée et locale des images générées par ComfyUI, avec une bibliothèque des modèles (LoRAs, checkpoints, embeddings) et Civitai en option.
SeedVault tourne **uniquement sur ton PC**. Il lit tes dossiers `output` et `models` sans les modifier, et n'y écrit que sur ton action : **Garder** (copie vers la Collection), **Supprimer** (toujours vers la Corbeille Windows, après confirmation), **Télécharger**, mise à jour d'un modèle et **Réserve**. Rien n'est envoyé ailleurs, sauf à Civitai, pour les infos et les images d'exemple de tes modèles (aussi automatiquement quand tu ajoutes un nouveau modèle ; à couper avec `"auto_fetch": false` dans `config.json`). Pas de télémétrie, pas de compte.
Le serveur n'écoute que sur ce PC (127.0.0.1), et il n'obéit qu'à sa propre page : un autre site ouvert dans le navigateur ne peut rien lui demander.

## Prérequis

- Windows 10 / 11
- [Python 3.10 ou plus récent](https://www.python.org/downloads/) (coche « Add Python to PATH » à l'installation)
- ComfyUI (SeedVault lit ses dossiers, il ne le lance pas)

## Installation (une seule fois)

1. Double-clic sur **Setup.bat**. Il crée le dossier `venv`, puis installe Pillow et pywebview.
2. Lance SeedVault, puis ouvre **Réglages** (barre de gauche) → *Bibliothèque* pour indiquer tes dossiers avec **Parcourir** :
   - **Dossiers de ComfyUI** : `output` et les dossiers des LoRAs, des checkpoints et des embeddings ;
   - **Stockage de SeedVault** (facultatif) : la Collection, les exemples Civitai téléchargés et la Réserve. Mets-les de préférence sur un autre disque, pour libérer de la place sur celui de ComfyUI. Ils restent vides tant que tu n'as pas choisi de dossier : rien n'est créé sur ton disque avant.

   Les réglages sont enregistrés dans `config.json` (voir `config.example.json`).

## Lancement

- **SeedVault.bat** ouvre SeedVault dans sa propre fenêtre.
- **SeedVault_Website.bat** est la version navigateur de secours (http://127.0.0.1:8766).
- **Shortcut.bat** crée un raccourci **SeedVault** sur le Bureau, avec le logo. Tu peux ensuite l'épingler à la barre des tâches (clic droit → Épingler à la barre des tâches). Il passe par un petit lanceur fixe (dans `%LOCALAPPDATA%\SeedVault`) : il marche encore si tu renommes ou déplaces le dossier, pas besoin de le refaire après une mise à jour.

## Mise à jour

**Ferme SeedVault d'abord** (la fenêtre et, si elle est ouverte, la fenêtre noire de SeedVault_Website.bat) : sinon l'ancienne version continue de tourner et SV affiche « Redémarre SeedVault ». Copie ensuite **tout le contenu** de la nouvelle version **par-dessus** ton dossier SeedVault, et accepte « Remplacer ». Ne copie pas seulement le sous-dossier `galerie/`.
Tes dossiers `venv` et `data` et ton `config.json` (avec ta clé Civitai) ne sont pas remplacés : tu gardes tes réglages, tes fiches et tes favoris. Pas besoin de relancer Setup.bat, sauf si une version l'indique.

## Tuto

Au premier lancement, une petite visite montre l'essentiel, bulle par bulle, et vérifie tes dossiers. **Passer le tuto** ou Échap l'arrête. Pour le revoir : **Réglages** → Général → « Revoir le tuto », bouton **Raccourcis** → « Revoir le tuto de première utilisation », ou Ctrl+K → « Revoir le tuto ».

## Accueil et recherche partout

- SeedVault s'ouvre sur l'**Accueil** (« Vue d'ensemble ») : nouvelles images depuis hier, chiffres (images, gardées, modèles, place occupée), dernières générations, nouveaux modèles et mises à jour disponibles. « Mettre à jour » télécharge la nouvelle version, comme dans la fiche.
- **Ctrl+K**, de n'importe où, ouvre la recherche partout : une image (prompt, nom, modèle, LoRA), un modèle (nom ou trigger word), une section, un outil ou un réglage. ↑ ↓ pour choisir, Entrée pour ouvrir, Échap pour fermer.

## La barre latérale

- En haut, les sections : **Accueil**, **Output** (les images de ComfyUI), **Collection** (tes images gardées), **LoRAs** et **Checkpoints**. L'onglet **Embeddings** s'ajoute seulement si SV trouve au moins un embedding.
- **Outils** : Télécharger, Doublons, Nettoyer, Actualiser.
- En bas : **Mises à jour** (le nombre en vert ; le ↻ vérifie sur Civitai), **Nouveautés**, **Raccourcis**, l'interrupteur **NSFW** (éteint : toutes les images sont floutées), puis **Réglages**, le **thème** (icône palette) et la **langue** (FR / EN).
- Fenêtre étroite (moins de 1180 px) : la barre ne garde que les icônes. Le survol d'une icône affiche son nom.

## Langue

Au tout premier lancement, SeedVault prend la langue de Windows (français sur un Windows en français, anglais sinon). Ensuite, le bouton **FR / EN**, tout en bas de la barre, passe toute l'interface en anglais (ou la remet en français), Nouveautés comprises. La page se recharge. Les prompts, noms de fichiers et trigger words ne sont jamais traduits. Quelques rares messages qui viennent du serveur peuvent rester en français.

## Grille des images

- Output et Collection ont la même grille, chacune avec sa propre recherche et ses propres filtres.
- Les images sont **groupées par jour** (Aujourd'hui, Hier, puis la date), et chaque image garde son vrai format (portrait, paysage, carré).
- **Pastilles de filtres** : Tout (retire tous les filtres), Favoris, Modèle, LoRA, et Dossier si tu as des sous-dossiers. Modèle, LoRA et Dossier ouvrent une liste (avec un champ pour filtrer quand elle est longue). La croix d'une pastille retire son filtre.
- La **recherche** cherche dans les prompts, les noms de fichiers, de modèles et de LoRAs, et retrouve une image par son **seed**. Sépare plusieurs mots par des virgules.
- **Rangées / Colonnes** : en rangées (par défaut), les images d'une ligne ont la même hauteur et se lisent de gauche à droite ; en colonnes, c'est une mosaïque à la Pinterest. Aucune image n'est coupée dans les deux cas.
- Le curseur **Taille** règle la hauteur des rangées (ou la largeur des colonnes). SV s'en souvient.
- **Au survol** d'une image : son modèle, ses LoRAs, seed, steps et CFG, avec trois boutons en haut à droite : **favori**, **Garder**, **Supprimer**.
- **Clic droit** sur une image : Ouvrir, Voir dans le dossier, Copier le prompt, Favori, Garder, Sélectionner, Supprimer. Sur une image d'une sélection, le menu agit sur toute la sélection. Les cartes de modèles ont aussi leur menu (Ouvrir la fiche, Voir dans le dossier, Ouvrir sur Civitai, Rafraîchir les infos, Favori, Sélectionner, Supprimer).
- **Voir dans le dossier** ouvre l'explorateur avec le fichier déjà sélectionné. Le bouton existe aussi en haut de la vue détaillée et de la fiche d'un modèle.
- **Glisser l'image** de la vue détaillée vers ComfyUI pour recharger son workflow, ou vers un dossier pour la copier.

## Page des modèles

- **Pastilles** : Tout, un bouton par sous-dossier (Person, Style…), Favoris, **Filtres ▾** (Jamais utilisés, modèle de base) et Tri. Un filtre du menu actif s'affiche en pastille avec sa croix.
- **Cartes** : base, badges (Mise à jour, Pas d'infos, Perso), nom, trigger word principal et dossier.
- **Jamais utilisés** : la pastille montre les modèles qui n'ont servi à aucune de tes images, et la place qu'ils prennent. Pratique pour faire le ménage.
- **Réserve** : voir la section « Réserve de modèles ».
- **Liste** (bouton Cartes / Liste) : un tableau compact avec le nom, la base, le trigger word, le dossier, la taille, le nombre d'images et l'état. **Tri : Taille** met les plus gros en premier. SV se souvient de ton choix.
- Dans la fiche, chaque **trigger word** montre son mot-clé (« +5 » s'il a d'autres tags). Survole-le pour voir le détail, clique pour copier l'entrée entière. Au-delà de 12, un champ permet de les filtrer.

## Vue d'une image

- Clic sur une image : elle s'ouvre en grand. En haut : retour, nom, zoom, Voir dans le dossier, Garder, Favori, Supprimer.
- **Zoom** : molette de la souris (vers le pointeur), boutons − / +, ou double-clic. Glisse l'image pour te déplacer. Clic sur le pourcentage, touche **0** ou **Échap** : retour à l'image entière.
- Le panneau **Infos de génération** se replie avec › ou la touche **I**, et se rouvre avec le bouton « Infos ». SV s'en souvient.
- La **pellicule** en bas montre les images voisines. Clic pour y aller ; les flèches ‹ › (ou la molette) la font défiler.
- À 100 %, glisser l'image l'envoie vers ComfyUI ou un dossier. Zoomée, glisser sert à se déplacer.
- **Images similaires** : les boutons « Même seed », « Même prompt », « Même modèle » et « Même LoRA » filtrent la grille. La pastille du filtre, avec sa croix, le retire.
- **Copier la config** : un clic copie le modèle, les LoRAs avec leurs poids, le seed, les steps, le CFG et le sampler.

## Comparer deux images

Dans la vue d'une image : **Comparer** (ou **C**), puis clique l'autre image dans la pellicule. Ou sélectionne deux images dans la grille et clique sur **Comparer** dans la barre du bas. Les réglages qui diffèrent sont surlignés, et dans les prompts, les tags propres à chaque image ressortent en violet. Clic sur une des deux images : elle s'ouvre en grand.

## Raccourcis clavier

Le bouton **Raccourcis** ou la touche **?** affiche la liste. Les principaux : **Ctrl+K** va à la recherche, **Suppr** supprime la sélection ou, sans sélection, l'image ou la carte sous la souris, **F** met en favori l'image ouverte, **← →** passent d'une image à l'autre, **Échap** ferme ou désélectionne.

## Sections

- **Output** et **Collection** : grilles des images.
  - Recherche et filtres : voir « Grille des images » plus haut.
  - Clic sur une image : vue détaillée. En haut, au-dessus du prompt, les trigger words **présents dans le prompt**, avec la bonne variante pour une LoRA de personnage à plusieurs tenues. Si une LoRA n'a aucun de ses trigger words dans le prompt, SV le signale. Tous les trigger words d'une LoRA sont dans sa fiche (lien « N trigger words » sous la LoRA). Un clic sur un prompt le copie en entier, un clic sur une puce de paramètre (seed, CFG…) copie sa valeur. Les trigger words sont affichés sous chaque LoRA, et un clic sur une LoRA ou sur le modèle ouvre sa fiche.
- **LoRAs / Checkpoints / Embeddings** : des cartes avec aperçu. Clic sur une carte : sa fiche.
  - Pour tes propres LoRAs (absentes de Civitai) : **Ajouter** / **Modifier** à côté de « Trigger words » (une ligne = un bouton), et **Aperçu du modèle** dans « Mes images » pour choisir la vignette.
  - Trigger words : un clic en copie un, « Tout copier » les copie tous.
  - Tags, lien Civitai.
  - **Exemples Civitai** : les images d'exemple du créateur avec leurs paramètres et leurs prompts, à copier d'un clic. Les flèches ← → passent d'un exemple à l'autre. Il faut internet. **Télécharger l'original** enregistre l'image complète dans `<dossier d'exemples>\<nom du modèle>\`. Pour en supprimer une : « Supprimer le fichier », sous l'exemple (Corbeille Windows).
  - **Mes images** : toutes tes images générées avec ce modèle.

Le bouton **Voir dossier** (l'icône de dossier, dans chaque barre) ouvre le dossier dans l'explorateur Windows : le sous-dossier choisi dans le filtre, ou le dossier entier. Pour les checkpoints, il ouvre `checkpoints` et `diffusion_models`.

**Les nouvelles images apparaissent toutes seules**, quelques secondes après leur génération. Le bouton **Actualiser** relit aussi les dossiers des modèles.

## Collection : garder les bonnes images

Le bouton **Garder** (la boîte, en haut de la vue détaillée) copie l'image d'origine, métadonnées comprises, dans `<dossier Collection>\<année-mois>\`. Tu peux ensuite la supprimer de `output` : elle reste dans SeedVault, avec son étoile.
- La page **Collection** (barre latérale) n'affiche que tes images gardées. Une image gardée encore présente dans output apparaît aux deux endroits, avec un petit badge en forme de boîte dans Output.
- Dans la Collection, la corbeille, Suppr et le clic droit **retirent de la Collection** : la copie part à la Corbeille, l'image reste dans output si elle y est.
- Cliquer de nouveau sur la boîte retire aussi l'image de la Collection.
- Si aucun dossier de Collection n'est choisi (Réglages → Bibliothèque), ou si son disque est absent, le bouton est désactivé et le reste fonctionne normalement.

## Supprimer

- **Une image** : la corbeille de la vue détaillée, celle qui apparaît au survol d'une tuile, le clic droit → Supprimer, ou la touche **Suppr** (dans la vue détaillée, ou sur la tuile sous la souris). Elle part dans la Corbeille Windows, puis SeedVault passe à l'image suivante. Si l'image était gardée, sa copie dans la Collection reste.
- **Un modèle** : la corbeille de sa fiche. Ses fichiers annexes (`.metadata.json`, aperçu) partent avec lui, et sa fiche SeedVault est retirée. Son nom et ses trigger words restent en mémoire : les images faites avec cette LoRA continuent de les afficher.
- Un fichier encore utilisé par ComfyUI ne peut pas être supprimé : ferme ComfyUI ou change de modèle, puis réessaie.
- Un fichier trop gros pour la Corbeille (un checkpoint de plusieurs Go) : Windows demande s'il faut le supprimer définitivement. Tu peux refuser.

## Sélection multiple

- **La case à cocher** en haut à gauche de chaque tuile (au survol) sélectionne sans Ctrl ni Maj. Elle existe aussi sur les cartes de LoRAs, checkpoints et embeddings, en haut à droite.
- **Reste appuyé et glisse** sur la grille pour tracer un rectangle. Toutes les tuiles touchées sont sélectionnées, et la page défile toute seule près des bords.
- **Ctrl+clic** ajoute ou retire une tuile, **Maj+clic** sélectionne une plage (depuis la dernière tuile cliquée, ou la première du rectangle), **Ctrl+A** tout ce qui est affiché. Tant qu'il y a une sélection, un simple clic ajoute ou retire aussi.
- **Échap** désélectionne tout.
- La barre du bas propose **Garder**, **Favoris** et **Supprimer** pour les images, **Favoris**, **Fetch** et **Supprimer** pour les modèles.

## Nettoyer

Le bouton **Nettoyer**, dans la barre de gauche, sert après avoir supprimé des fichiers depuis l'explorateur. Il retire de `data` les miniatures, fiches, aperçus et favoris qui ne correspondent plus à rien, après t'avoir montré un résumé.
Il ne touche jamais à `output`, `models` ni à la Collection. Si un dossier est introuvable, par exemple un disque débranché, ses données sont gardées par prudence.

## Thèmes

L'icône **palette**, en bas de la barre latérale, à côté de Réglages : Noir & violet, Nord, Midnight ou Dracula. Le thème s'applique et s'enregistre d'un clic. Les thèmes sont tous sombres.

## Doublons

Le bouton **Doublons** de la barre latérale (partie Outils) cherche, dans les LoRAs, les checkpoints et les embeddings :
- les fichiers identiques, même sous un autre nom ou dans un autre dossier ;
- les modèles installés deux fois sous la même version Civitai.

Pour chaque groupe, SV affiche la place à récupérer et suggère le fichier à garder, celui qui a le plus d'images. **Voir dossier** et **Supprimer** (Corbeille) sont sur chaque ligne. Seuls les fichiers de même taille sont comparés : c'est rapide.

## Nouveautés

À chaque nouvelle version, une fenêtre montre ce qui a changé, **une seule fois**. Le bouton **Nouveautés** de la barre de gauche la rouvre, avec tout l'historique.

## Favoris

Pour mettre une image en favori : l'étoile dans la vue détaillée, ou la touche **F**. Pour un modèle : l'étoile de sa fiche.
Le bouton **Favoris** de chaque barre n'affiche que les favoris.

## Réserve de modèles

Pour libérer de la place sur le SSD sans rien supprimer : les LoRAs et checkpoints que tu n'utilises pas vont dans la **Réserve**, un dossier hors de ComfyUI (à choisir dans Réglages → Bibliothèque, par exemple sur ton disque dur).
- **Ranger** : clic droit sur un modèle → « Ranger dans la Réserve », ou le bouton de la section Réserve de sa fiche, ou « Ranger » dans la barre d'une sélection. Astuce : Filtres ▾ → Jamais utilisés, Ctrl+A, Ranger.
- Un modèle rangé n'apparaît plus dans ComfyUI. Dans SeedVault, il garde sa fiche, son étoile, ses exemples et ses images, avec le badge **Rangé**.
- **Ressortir…** le remet dans un dossier de ComfyUI : SV demande toujours où, en proposant son dossier d'origine.
- Entre deux disques, le fichier est copié, la copie est vérifiée, et seulement ensuite l'original est supprimé. Un gros checkpoint prend un moment : une barre montre la progression, en bas à droite, avec Annuler.
- Rien n'est touché si ComfyUI utilise le modèle (change de modèle ou ferme ComfyUI, puis réessaie), s'il manque de la place, ou si un autre fichier porte déjà ce nom à l'arrivée.
- Filtres ▾ → **En réserve** les montre seuls, **Masquer les modèles rangés** les cache.
- Si le disque de la Réserve est débranché, ses modèles restent visibles avec « Réserve introuvable » : rebranche-le pour les ressortir.
- Les embeddings ne vont pas dans la Réserve (ils sont petits).

## Réglages

Le bouton **Réglages**, dans la barre de gauche, a deux onglets :
- **Général** :
  - la clé API Civitai, avec **Tester** pour la vérifier. Crée-la sur Civitai avec seulement **Read** sur *Profile & Settings* et *Models* : SV n'a besoin que de lire. Elle est gardée dans `config.json` entre les mises à jour, et **Afficher** permet de la revoir ;
  - le **site Civitai** : `civitai.com` (tout public) ou `civitai.red` (tout le catalogue, NSFW compris). SV l'utilise pour le Fetch, les liens, les mises à jour et les téléchargements ;
  - le Fetch automatique.
- **Bibliothèque** : tous les dossiers, avec **Parcourir**, en deux blocs. **Dossiers de ComfyUI** : output, LoRAs, checkpoints (et diffusion_models), embeddings. **Stockage de SeedVault, hors de ComfyUI** : Collection, Exemples Civitai et Réserve, à mettre de préférence sur un autre disque. La Réserve doit être en dehors des dossiers de ComfyUI.

Tout est enregistré dans `config.json` et appliqué tout de suite, sans relancer SV.

## Télécharger un modèle

Le bouton **Télécharger**, dans la barre de gauche, sert à installer un modèle depuis Civitai :
1. Colle une ou plusieurs adresses Civitai, une par ligne, puis clique sur **Analyser**.
2. SV affiche le nom, la version, la taille et le **dossier proposé**. Une LoRA de personnage va dans `Person`, une LoRA de style dans `Style`, un modèle Anima dans `diffusion_models`, un Illustrious dans `checkpoints`. Tu peux changer le dossier proposé.
3. Clique sur **Télécharger**. La progression s'affiche, l'empreinte du fichier est vérifiée, et la fiche (trigger words, aperçu, exemples) est créée tout de suite.

Un modèle déjà installé n'est pas retéléchargé. La croix retire une ligne terminée, et **Réessayer** relance un téléchargement en échec. Tu peux fermer la fenêtre de téléchargement : les téléchargements continuent, et le pourcentage s'affiche sous le bouton. Civitai demande souvent une clé API pour télécharger : ajoute-la dans les Réglages.

## Mises à jour des modèles

- Dans la barre des LoRAs, des checkpoints ou des embeddings, le petit bouton **↻** à côté de **Mises à jour** demande à Civitai si une version plus récente existe, pour le même modèle de base (une version Pony d'une LoRA Illustrious ne compte pas).
- Les modèles concernés ont un badge vert **Mise à jour**, et le bouton **Mises à jour** n'affiche qu'eux.
- Dans la fiche, **Télécharger la mise à jour** télécharge la nouvelle version dans le même dossier et la vérifie. L'ancienne part ensuite à la Corbeille, après confirmation. L'étoile passe à la nouvelle version.
- **Ignorer cette version**, dans la fiche, retire le badge. Seule une version encore plus récente sera signalée.

## Fetch Civitai

- **Automatique** : quand tu ajoutes un modèle dans tes dossiers `models`, SeedVault attend la fin de la copie, l'affiche, puis cherche ses infos sur Civitai, un modèle après l'autre. Un message te dit ce qui a été trouvé. Ça marche aussi pour un modèle ajouté pendant que SeedVault était fermé. Pour couper le Fetch automatique, ajoute `"auto_fetch": false` dans `config.json` : les nouveaux modèles apparaîtront quand même, simplement sans infos.
- Les cartes affichent **Pas d'infos** (jamais passé par le Fetch) ou **Perso** (absent de Civitai, par exemple une LoRA que tu as entraînée toi-même). Le Fetch automatique saute les modèles « Perso » ; le bouton Fetch les cherche à nouveau, au cas où ils auraient été publiés depuis.

- Dans la fiche d'un modèle, **Récupérer depuis Civitai** (ou l'icône **Rafraîchir les infos**, en haut de la fiche, pour un modèle qui en a déjà) cherche ce fichier sur Civitai. À ne pas confondre avec **Télécharger la mise à jour**, qui installe une nouvelle version du modèle. SeedVault calcule l'empreinte du fichier, ce qui prend quelques secondes par Go, puis récupère les trigger words, les tags, les exemples et l'aperçu.
- **Fetch**, dans la barre des LoRAs, des checkpoints ou des embeddings, le fait pour tous les modèles de la section qui n'ont pas encore d'infos complètes. Si tous en ont, il propose de **tout rafraîchir** : exemples complets et infos à jour.
- Les exemples sont ceux de toute la galerie du créateur pour la version installée, jusqu'à 60. Chacun indique s'il vient de la fiche de la version ou de la galerie, avec un lien **Voir sur Civitai**. Certains n'ont pas de prompt : le créateur ne l'a pas publié.
- Il faut internet. Si Civitai refuse certains contenus, crée une clé API sur Civitai (Paramètres du compte → API Keys) et colle-la dans **Réglages**. Un modèle NSFW peut être introuvable si le site choisi est `civitai.com` : passe sur `civitai.red`.

## LoRA Manager

Au démarrage, SeedVault **copie** les fichiers `nom.metadata.json` de LoRA Manager et leur aperçu (`nom.webp`, `.png`, `.jpg` ou `.mp4`) dans son dossier `data`.
Ensuite, tu peux supprimer ces fichiers de tes dossiers `models` : SeedVault garde les infos. Ne supprime **jamais** les `.safetensors`.

## Dossier data

| Élément | Peut-on le supprimer ? |
|---|---|
| `data/thumbs/` | Oui, les miniatures sont recréées. Le bouton **Nettoyer** retire celles des images supprimées. |
| `data/modeles.json` et `data/previews/` | **Non**, si tu as supprimé les fichiers de LoRA Manager : ce sont les seules copies des trigger words et des aperçus. Garde-les dans tes sauvegardes. |
| `data/favoris.json` | **Non** : ce sont tes favoris. |
| `data/civitai_cache.json` | Oui, il est recréé au besoin. |
| `data/etat.json` | Oui : la liste des modèles déjà vus et les derniers dossiers de téléchargement. |
| `data/registre.json` | Mieux vaut le garder : les trigger words des LoRAs supprimées, pour les images faites avec. |
| `data/interface.json` | Oui : thème, langue et dernière version vue (Nouveautés). |
| `data/webview/`, `data/fenetre.log` | Oui. |

Pour le dépannage : `venv\Scripts\python.exe run_window.pyw --debug`

Si SeedVault annonce qu'**une ancienne version tourne encore en arrière-plan** : ferme la console de `SeedVault_Website.bat`, ou termine les processus `pythonw.exe` / `python.exe` de SeedVault dans le Gestionnaire des tâches (Ctrl+Maj+Échap), puis relance.

## Crédits

- Inspiré de [ComfyUI-Lora-Manager](https://github.com/willmiao/ComfyUI-Lora-Manager) (SeedVault sait importer ses fichiers `.metadata.json`).
- [pywebview](https://pywebview.flowrl.com/) pour la fenêtre, [Pillow](https://python-pillow.org/) pour les miniatures.
- Développé avec l'aide d'une IA (Claude). Le code a été relu, audité côté sécurité et testé sur de fausses données avant publication.
- Les infos et images des modèles viennent de [Civitai](https://civitai.com). SeedVault n'est affilié ni à Civitai, ni à ComfyUI, ni à LoRA Manager.

## Licence

Copyright (C) 2026 Tsuisuto. Publié sous la [licence publique générale GNU v3.0](LICENSE) (GPL-3.0).

Tu peux utiliser, étudier, modifier et partager SeedVault. Si tu distribues une version modifiée, elle doit rester libre et ouverte, sous la même licence (GPL-3.0), avec son code source et une mention du projet d'origine.

Fourni **tel quel**, sans aucune garantie. Tu es responsable des images, vidéos et modèles que tu utilises avec.
