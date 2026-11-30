"use strict";
/* SeedVault — traduction de l'interface (v0.9).
   Le français est la langue du code : chaque texte affiché est cherché ici tel quel
   (EXACT), sinon reconnu par un motif (RULES). Un texte sans traduction reste en
   français : rien ne casse. Les contenus de l'utilisateur (prompts, noms de fichiers,
   trigger words, notes Civitai) ne sont jamais traduits. */
(function () {
  const LANG = document.documentElement.lang === "en" ? "en" : "fr";
  window.LANG = LANG;
  window.t = (s) => s;
  if (LANG !== "en") return;

  const EXACT = {
    // barre latérale
    "Sections": "Sections", "Taille": "Size", "Recherche": "Search", "Aujourd'hui": "Today", "Hier": "Yesterday",
    "Chercher une image, un modèle, une LoRA…": "Search an image, a model, a LoRA…", "Retirer ce filtre": "Remove this filter",
    "Filtrer…": "Filter…", "LoRA": "LoRA",
    "Retour à la grille (Échap)": "Back to the grid (Esc)", "Dézoomer (−)": "Zoom out (−)",
    "Revenir à l'image entière (0)": "Back to the whole image (0)", "Zoomer (+), ou molette de la souris": "Zoom in (+), or the mouse wheel",
    "Image précédente (←)": "Previous image (←)", "Image suivante (→)": "Next image (→)", "Infos de génération": "Generation info",
    "Replier le panneau (I)": "Fold the panel (I)", "Afficher les infos de génération (I)": "Show the generation info (I)",
    "Infos": "Info", "Faire défiler": "Scroll", "Voir tout": "Show all", "Modèle et LoRAs": "Model and LoRAs", "Zoom": "Zoom",
    "Molette, + −": "Wheel, + −", "Zoomer, dézoomer (glisser pour se déplacer)": "Zoom in and out (drag to move around)",
    "Revenir à l'image entière": "Back to the whole image", "Afficher ou replier les infos": "Show or fold the info",
    "Informations": "Information", "LoRAs": "LoRAs",
    "Nom ou trigger word": "Name or trigger word", "Chercher un modèle": "Search a model", "Cartes": "Cards", "Liste": "List",
    "Affichage": "View", "Nombre d'images": "Image count", "Date d'ajout": "Date added", "Images": "Images", "État": "Status",
    "À jour": "Up to date", "Filtrer les trigger words": "Filter the trigger words", "Clic : copier. Survol : le détail.": "Click: copy. Hover: the details.",
    "Retour (Échap)": "Back (Esc)",
    "Aide": "Help",
    "Tuto de première utilisation": "First-use tour",
    "La petite visite de l'appli, bulle par bulle.": "The short walkthrough of the app, bubble by bubble.",
    "Filtres des modèles": "Model filters",
    "Jamais utilisés (les modèles qui n'ont servi à aucune image, avec la place qu'ils prennent) et le modèle de base.": "Never used (models no image used, with the space they take) and the base model.",
    "Rangées ou colonnes": "Rows or columns",
    "Deux façons d'afficher la grille, sans jamais couper une image. Le curseur Taille, juste à côté, règle la grandeur des miniatures.": "Two ways to show the grid, never cropping an image. The Size slider right next to it sets how big the thumbnails are.",
    "Clic sur une image : elle s'ouvre en grand. Molette pour zoomer, ← → pour passer à la suivante, I pour replier les infos, C pour la comparer avec une autre, et glisse-la vers ComfyUI pour recharger son workflow.": "Click an image to open it large. Wheel to zoom, ← → for the next one, I to fold the info, C to compare it with another, and drag it into ComfyUI to reload its workflow.",
    "Mises à jour": "Updates",
    "Le nombre en vert : les modèles qui ont une nouvelle version sur Civitai. Clic pour les voir ; le ↻ vérifie à nouveau.": "The green number: models with a new version on Civitai. Click to see them; ↻ checks again.",
    "NSFW": "NSFW",
    "Éteint, toutes les images de l'appli sont floutées : pratique pour la montrer à quelqu'un. Rallume-le pour tout revoir.": "When off, every image in the app is blurred: handy for showing it to someone. Turn it back on to see everything.", "NSFW affiché : cliquer pour tout flouter": "NSFW shown: click to blur everything",
    "Tout est flouté : cliquer pour afficher": "Everything is blurred: click to show", "NSFW : afficher ou flouter tout": "NSFW: show or blur everything",
    "Comparer": "Compare",
    "Comparer avec une autre image (C)": "Compare with another image (C)",
    "Comparer avec une autre image": "Compare with another image",
    "Comparer ces deux images": "Compare these two images",
    "Comparer les deux": "Compare the two",
    "Échanger": "Swap",
    "Échanger les deux côtés": "Swap the two sides",
    "Choisis l'autre image dans la pellicule en bas": "Pick the other image in the filmstrip below",
    "Aucune différence de réglages": "No difference in settings",
    "Notes et étiquettes": "Notes and labels",
    "Retirer l'étiquette": "Remove the label",
    "+ étiquette": "+ label",
    "Ajouter une étiquette : à refaire, bon réglage…": "Add a label: redo, good settings…",
    "Une note sur cette image…": "A note about this image…",
    "Réduire la barre latérale": "Collapse the sidebar",
    "Agrandir la barre latérale": "Expand the sidebar", "Filtres": "Filters", "Ménage": "Clean-up", "Modèle de base": "Base model", "Jamais utilisés": "Never used", "Supprimer le fichier": "Delete the file",
    "Afficher seulement les modèles qui n'ont servi à aucune de tes images": "Show only the models none of your images used",
    "Supprimer cet exemple téléchargé ?": "Delete this downloaded example?", "Exemple téléchargé supprimé": "Downloaded example deleted",
    "Le fichier part dans la Corbeille Windows. L'exemple reste visible dans la fiche.": "The file goes to the Windows Recycle Bin. The example stays visible in the sheet.", "Rangées": "Rows", "Colonnes": "Columns",
    "Bienvenue dans SeedVault": "Welcome to SeedVault",
    "Ta galerie privée pour les images de ComfyUI et tes modèles. Ce petit tour prend une minute, et tu peux le passer à tout moment.": "Your private gallery for your ComfyUI images and your models. This quick tour takes a minute, and you can skip it at any time.",
    "Tes dossiers": "Your folders",
    "SeedVault lit tes images et tes modèles sans jamais les modifier. Vérifie que ce sont les bons dossiers :": "SeedVault reads your images and models without ever changing them. Check that these are the right folders:",
    "Changer les dossiers": "Change the folders",
    "Clé Civitai (facultative)": "Civitai key (optional)",
    "Le Fetch des infos marche sans clé. Elle sert surtout à télécharger des modèles depuis Civitai. Tu peux l'ajouter maintenant ou plus tard, dans Réglages → Général.": "Fetching info works without a key. It's mainly used to download models from Civitai. You can add it now or later, in Settings → General.",
    "Ajouter ma clé": "Add my key",
    "La vue d'ensemble : tes dernières images, tes nouveaux modèles et les mises à jour disponibles.": "The overview: your latest images, your new models and the available updates.",
    "Toutes tes générations, groupées par jour, chacune à son vrai format.": "All your generations, grouped by day, each at its true ratio.",
    "Filtres": "Filters",
    "Favoris, Gardées, par modèle ou par LoRA. La croix d'une pastille retire son filtre, « Tout » les retire tous.": "Favourites, Kept, by model or by LoRA. A chip's cross removes its filter, “All” removes them all.",
    "Une image": "An image",
    "Au survol : ses infos, l'étoile, Garder et la corbeille. La case en haut à gauche sélectionne sans Ctrl. Clic droit : toutes les actions. Suppr : supprime l'image survolée.": "On hover: its info, the star, Keep and the bin. The box at the top left selects without Ctrl. Right click: every action. Del: deletes the hovered image.",
    "La vue d'une image": "The image viewer",
    "Clic sur une image : elle s'ouvre en grand. Molette pour zoomer, ← → pour passer à la suivante, I pour replier les infos, et glisse-la vers ComfyUI pour recharger son workflow.": "Click an image to open it large. Wheel to zoom, ← → for the next one, I to fold the info, and drag it into ComfyUI to reload its workflow.",
    "Tes modèles": "Your models",
    "LoRAs, checkpoints (et embeddings si tu en as), en cartes ou en liste. Clic sur une carte : sa fiche, avec les trigger words à copier et les exemples Civitai.": "LoRAs, checkpoints (and embeddings if you have any), as cards or a list. Click a card for its sheet, with trigger words to copy and Civitai examples.",
    "Fetch Civitai": "Civitai Fetch",
    "Récupère les infos de tes modèles : trigger words, exemples, aperçu. Les nouveaux modèles y passent tout seuls.": "Gets your models' info: trigger words, examples, preview. New models go through it automatically.",
    "Télécharger un modèle depuis une adresse Civitai, trouver les doublons, nettoyer les données de SeedVault, tout relire.": "Download a model from a Civitai address, find duplicates, clean up SeedVault's data, re-read everything.",
    "Réglages, thème, langue": "Settings, theme, language",
    "Tes dossiers et ta clé Civitai, les couleurs de l'appli (icône palette), et le français ou l'anglais (FR / EN).": "Your folders and Civitai key, the app's colours (palette icon), and French or English (FR / EN).",
    "Ctrl+K cherche partout : images, modèles, réglages. « ? » montre tous les raccourcis. Ce tuto se relance depuis là, ou depuis Réglages.": "Ctrl+K searches everything: images, models, settings. “?” shows every shortcut. This tour can be replayed from there, or from Settings.",
    "C'est parti !": "Let's go!",
    "Bonne exploration. Toutes les nouveautés de chaque version s'affichent aussi dans « Nouveautés ».": "Enjoy exploring. Each version's changes also show up in “What's new”.",
    "Passer le tuto": "Skip the tour",
    "Précédent": "Previous",
    "Suivant": "Next",
    "Terminer": "Finish",
    "Images (output de ComfyUI)": "Images (ComfyUI output)",
    "Collection (images gardées)": "Collection (kept images)",
    "Pas encore choisi": "Not chosen yet",
    "Revoir le tuto": "Replay the tour",
    "Revoir le tuto de première utilisation": "Replay the first-use tour", "Accueil": "Home", "Aucun": "None", "Vue d'ensemble": "Overview", "Chercher partout…": "Search everything…", "Chercher…": "Search…",
    "Chercher partout": "Search everything", "Chercher une image, un modèle, un réglage…": "Search an image, a model, a setting…",
    "Dernières générations": "Latest generations", "Tout voir": "See all", "Nouveaux modèles": "New models", "Bibliothèque": "Library",
    "Mises à jour disponibles": "Available updates", "Gardées": "Kept", "Place occupée": "Space used", "output + Collection": "output + Collection",
    "LoRAs, checkpoints, embeddings": "LoRAs, checkpoints, embeddings", "dossier models": "models folder", "dans la Collection": "in the Collection",
    "Ajouté aujourd'hui": "Added today", "Ajouté hier": "Added yesterday", "Cette semaine": "This week", "Aucun modèle pour l'instant.": "No models yet.",
    "Modèles": "Models", "Actions": "Actions", "Rien trouvé.": "Nothing found.", "choisir": "choose", "ouvrir": "open", "Entrée": "Enter",
    "Télécharger un modèle": "Download a model", "Changer de thème": "Change theme", "Changer de langue (FR / EN)": "Change language (FR / EN)",
    "Réglage : clé API Civitai": "Setting: Civitai API key", "Réglage : site Civitai (.com / .red)": "Setting: Civitai site (.com / .red)",
    "Réglage : Fetch automatique": "Setting: automatic Fetch", "Réglage : dossier output": "Setting: output folder",
    "Réglage : dossier de la Collection": "Setting: Collection folder", "Réglage : dossier des exemples": "Setting: examples folder",
    "Réglage : dossiers des LoRAs, checkpoints, embeddings": "Setting: LoRA, checkpoint, embedding folders",
    "Chercher partout (images, modèles, réglages)": "Search everything (images, models, settings)", "Outils": "Tools", "Télécharger": "Download", "Doublons": "Duplicates",
    "Nettoyer": "Clean up", "Actualiser": "Refresh", "Nouveautés": "What's new", "Raccourcis": "Shortcuts",
    "Réglages": "Settings", "Thème": "Theme", "Langue : passer en anglais": "Language: switch to French",
    "Télécharger un modèle depuis une URL Civitai": "Download a model from a Civitai URL",
    "Doublons : trouver les modèles présents deux fois": "Duplicates: find models that are there twice",
    "Nettoyer : supprimer de data les miniatures, fiches et favoris de fichiers qui n'existent plus":
      "Clean up: remove from data the thumbnails, model sheets and favourites of files that no longer exist",
    "Relire les images et les modèles": "Re-read images and models",
    "Nouveautés des dernières versions": "What's new in recent versions",
    "Raccourcis clavier (?)": "Keyboard shortcuts (?)",
    // barres d'outils
    "Chercher dans les prompts : ouro kronii, foot focus": "Search prompts: ouro kronii, foot focus",
    "Chercher un nom ou un trigger word": "Search a name or a trigger word",
    "Sous-dossier": "Subfolder", "Modèle": "Model", "Modèle de base": "Base model", "Tri": "Sort",
    "Favoris": "Favourites", "Gardées": "Kept", "Voir dossier": "Open folder", "Voir le dossier": "Open folder",
    "Afficher seulement les favoris": "Show favourites only",
    "Afficher seulement les images gardées dans la Collection": "Show only images kept in the Collection",
    "Afficher seulement les modèles qui ont une mise à jour": "Show only models with an update",
    "Ouvrir le dossier dans l'explorateur Windows": "Open the folder in Windows Explorer",
    "Voir dossier : ouvrir le dossier dans l'explorateur Windows": "Open folder in Windows Explorer",
    "Vérifier sur Civitai s'il existe des versions plus récentes": "Check Civitai for newer versions",
    "Chercher sur Civitai les infos des modèles qui n'en ont pas": "Look up on Civitai the models that have no info yet",
    "Taille des miniatures": "Thumbnail size", "Tri : nom": "Sort: name", "Tri : nb d'images": "Sort: image count",
    "Tri : date d'ajout": "Sort: date added", "Mises à jour": "Updates", "Tous les modèles": "All models",
    "Toutes les LoRAs": "All LoRAs", "Toutes les bases": "All base models", "Racine": "Root",
    // tuiles et menu du clic droit
    "Sélectionner": "Select", "Désélectionner": "Deselect", "Ajouter aux favoris": "Add to favourites",
    "Retirer des favoris": "Remove from favourites", "Ajouter aux favoris (F)": "Add to favourites (F)",
    "Retirer des favoris (F)": "Remove from favourites (F)",
    "Garder : copier dans la Collection": "Keep: copy to the Collection",
    "Gardée : retirer de la Collection": "Kept: remove from the Collection",
    "Seulement dans la Collection": "Only in the Collection", "Supprimer (Suppr)": "Delete (Del)",
    "Ouvrir": "Open", "Voir dans le dossier": "Show in folder", "Copier le prompt": "Copy prompt",
    "Garder dans la Collection": "Keep in the Collection", "Retirer de la Collection": "Remove from the Collection",
    "Supprimer": "Delete", "Ouvrir la fiche": "Open model sheet", "Ouvrir sur Civitai": "Open on Civitai",
    "Rafraîchir les infos Civitai": "Refresh Civitai info", "Garder la sélection": "Keep the selection",
    "Favoris : ajouter ou retirer": "Favourites: add or remove", "Fetch Civitai": "Civitai Fetch",
    "Supprimer la sélection": "Delete the selection", "Gardée dans la Collection": "Kept in the Collection",
    "Introuvable sur Civitai": "Not found on Civitai", "Perso": "Personal",
    "Output : les images de ComfyUI": "Output: your ComfyUI images", "Collection : les images gardées": "Collection: your kept images",
    "images de ComfyUI": "ComfyUI images", "images gardées": "kept images", "Output et Collection": "Output and Collection",
    "Output : toutes tes générations, groupées par jour, chacune à son vrai format. Collection, juste en dessous : les images que tu as gardées.":
      "Output: all your generations, grouped by day, each at its true ratio. Collection, just below: the images you kept.",
    "La copie de la Collection part dans la Corbeille Windows (Suppr)": "The Collection copy goes to the Windows Recycle Bin (Del)", "Image illisible": "Unreadable image", "Modifier": "Edit", "Ajouter": "Add", "Enregistrer": "Save", "Annuler": "Cancel",
    "Ton trigger word": "Your trigger word", "Trigger word enregistré": "Trigger word saved", "Trigger word retiré": "Trigger word removed",
    "Copié tel quel. Vide : SV reprend celui qu'il trouve dans le fichier, s'il y en a un.": "Copied as is. Empty: SV goes back to the one it finds in the file, if any.",
    "Un trigger par ligne (ex. le trigger seul, puis le bloc complet)": "One trigger per line (e.g. the trigger alone, then the full block)",
    "Une ligne = un bouton, copié tel quel. Ctrl+Entrée : enregistrer. Vide : SV reprend celui qu'il trouve dans le fichier, s'il y en a un.": "One line = one button, copied as is. Ctrl+Enter: save. Empty: SV goes back to the one it finds in the file, if any.",
    "Pas sur Civitai : normal pour une LoRA que tu as entraînée sans la publier. Sinon, modèle retiré ou privé.": "Not on Civitai: normal for a LoRA you trained without publishing it. Otherwise, the model was removed or is private.", "Pas d'infos": "No info", "Mise à jour": "Update",
    "Ce fichier est inconnu de Civitai : modèle retiré, privé ou modifié": "Civitai doesn't know this file: model removed, private or modified",
    "Pas encore passé par le Fetch Civitai": "Not looked up on Civitai yet",
    // raccourcis
    "Raccourcis clavier": "Keyboard shortcuts", "Partout": "Anywhere", "Grille": "Grid", "Image ouverte": "Open image",
    "Aller à la recherche": "Go to search", "Afficher les raccourcis": "Show shortcuts",
    "Échap": "Esc", "Fermer, ou tout désélectionner": "Close, or clear the selection",
    "Clic gauche maintenu": "Hold left click", "Sélectionner au rectangle": "Drag a selection box",
    "Case à cocher": "Checkbox", "Sélectionner sans Ctrl ni Maj": "Select without Ctrl or Shift",
    "Ctrl + clic": "Ctrl + click", "Ajouter ou retirer de la sélection": "Add to or remove from the selection",
    "Maj + clic": "Shift + click", "Sélectionner toute la plage": "Select the whole range",
    "Tout sélectionner": "Select all", "Suppr": "Del",
    "Supprimer la sélection, sinon la tuile survolée": "Delete the selection, or the hovered tile",
    "Clic droit": "Right click", "Menu de la tuile": "Tile menu", "Image précédente / suivante": "Previous / next image",
    "Favori": "Favourite", "Glisser l'image": "Drag the image", "Vers ComfyUI ou un dossier": "Into ComfyUI or a folder",
    // fenêtres
    "OK": "OK", "Annuler": "Cancel", "Fermer": "Close", "Compris": "Got it", "Enregistrer": "Save",
    "Enregistrement…": "Saving…", "Fermer (Échap)": "Close (Esc)",
    "Fermer (Échap) : les téléchargements continuent": "Close (Esc): downloads keep running",
    "Tout désélectionner (Échap)": "Clear selection (Esc)", "Tout": "All",
    "Tout sélectionner (Ctrl+A)": "Select all (Ctrl+A)", "Garder": "Keep", "Fetch": "Fetch",
    "Copier dans la Collection": "Copy to the Collection",
    "Ajouter aux favoris (ou retirer, si toutes y sont déjà)": "Add to favourites (or remove, if all already are)",
    "Chercher les infos de ces modèles sur Civitai": "Look up these models on Civitai",
    "Envoyer à la Corbeille Windows (Suppr)": "Send to the Windows Recycle Bin (Del)",
    "Nouveautés de SeedVault": "What's new in SeedVault",
    // vue détaillée d'une image
    "Précédente (←)": "Previous (←)", "Suivante (→)": "Next (→)",
    "Supprimer (Suppr) : envoyer à la Corbeille Windows": "Delete (Del): send to the Windows Recycle Bin",
    "Prompt positif": "Positive prompt", "Prompt négatif": "Negative prompt", "Génération": "Generation",
    "Ressources utilisées": "Resources used", "Paramètres": "Parameters", "Fichier": "File", "Modèles": "Models",
    "Tout copier": "Copy all",
    "Copier la config": "Copy settings", "Config": "Settings", "Images similaires": "Similar images",
    "Même prompt": "Same prompt", "Même modèle": "Same model", "Cliquer pour copier": "Click to copy", "Clique sur un trigger word pour le copier.": "Click a trigger word to copy it.",
    "Pas d'informations de génération dans ce fichier.": "No generation info in this file.",
    "Ressource inconnue": "Unknown resource", "Ce modèle": "This model", "Gardée": "Kept",
    "Gardée dans la Collection : cliquer pour l'en retirer": "Kept in the Collection: click to remove it",
    "Seulement dans la Collection : cliquer pour l'en retirer": "Only in the Collection: click to remove it",
    "Retirer de la Collection (Suppr) : c'est la dernière copie de cette image": "Remove from the Collection (Del): this is the last copy of this image",
    "Ouvrir la fiche de ce modèle": "Open this model's sheet", "Afficher": "Show", "Masquer": "Hide", "Replier": "Show less",
    "Taille": "Size", "Dossier": "Folder", "Nom": "Name", "Source": "Source", "Version": "Version", "Inconnu": "Unknown",
    "Ajouté le": "Added on", "Créateur": "Creator", "Base": "Base", "Tags": "Tags", "Notes": "Notes",
    "Détecteur": "Detector", "Prompt": "Prompt", "Original": "Original",
    // fiche d'un modèle
    "Exemples Civitai": "Civitai examples", "Mes images": "My images", "Ouvrir la page Civitai": "Open the Civitai page",
    "Rafraîchir les infos depuis Civitai": "Refresh info from Civitai",
    "Supprimer ce modèle (Corbeille Windows)": "Delete this model (Windows Recycle Bin)",
    "Pas d'exemples Civitai pour ce modèle. Ils arriveront avec le Fetch Civitai.": "No Civitai examples for this model yet. They'll come with the Civitai Fetch.",
    "Aucune de tes images n'utilise ce modèle pour l'instant.": "None of your images use this model yet.",
    "Exemple de la version": "Version example", "Galerie du créateur": "Creator's gallery",
    "Exemple précédent (←)": "Previous example (←)", "Exemple suivant (→)": "Next example (→)",
    "Le créateur n'a pas publié les paramètres de cette image.": "The creator didn't publish this image's parameters.",
    "Image Civitai indisponible. Vérifie la connexion internet.": "Civitai image unavailable. Check your internet connection.",
    "Télécharger l'original": "Download the original", "Original téléchargé": "Original downloaded",
    "Télécharger la vidéo d'origine": "Download the original video", "Trigger word": "Trigger word", "Trigger words": "Trigger words",
    "Aucun trigger word connu pour cette LoRA.": "No known trigger word for this LoRA.",
    "Tags d'entraînement": "Training tags", "Tags Civitai": "Civitai tags",
    "Lus dans le fichier : ce sont les tags les plus fréquents de l'entraînement, pas forcément le trigger officiel.":
      "Read from the file: these are the most frequent training tags, not necessarily the official trigger.",
    "Voir sur Civitai ↗": "View on Civitai ↗", "Récupérer depuis Civitai": "Get from Civitai",
    "Réessayer sur Civitai": "Retry on Civitai", "Réessayer": "Retry", "Lecture des infos sur Civitai…": "Reading info from Civitai…",
    "Lecture des informations…": "Reading info…", "Préparation": "Preparing", "Terminé": "Done",
    "SeedVault calcule l'empreinte du fichier puis la cherche sur Civitai. Compte quelques secondes par Go.":
      "SeedVault computes the file's hash, then looks it up on Civitai. Allow a few seconds per GB.",
    "Ce fichier est introuvable sur Civitai : modèle retiré, privé ou modifié après téléchargement.":
      "This file can't be found on Civitai: model removed, private, or modified after download.",
    "Mise à jour disponible": "Update available", "Mettre à jour": "Update", "Télécharger la mise à jour": "Download the update",
    "Ignorer cette version": "Ignore this version", "Mise à jour ignorée": "Update ignored",
    "Ne plus la signaler. Une version encore plus récente sera signalée.": "Stop flagging it. An even newer version will still be flagged.",
    "La nouvelle version est vérifiée, puis l'ancienne part à la Corbeille. Son étoile et ses trigger words sont gardés.":
      "The new version is verified, then the old one goes to the Recycle Bin. Its star and trigger words are kept.",
    "Nouvelle version": "New version", "Tout rafraîchir depuis Civitai ?": "Refresh everything from Civitai?",
    "Aucun modèle à chercher": "No model to look up", "Fetch terminé": "Fetch finished",
    "Tous tes modèles sont à jour": "All your models are up to date",
    "Aucun modèle lié à Civitai à vérifier : lance d'abord un Fetch.": "No Civitai-linked model to check: run a Fetch first.",
    "Civitai injoignable : les noms s'afficheront quand la connexion reviendra.": "Civitai unreachable: names will show once the connection is back.",
    // messages de la grille
    "Aucune image en favori.": "No favourite images.", "Ouvre une image et clique sur l'étoile, ou appuie sur F.": "Open an image and click the star, or press F.",
    "Aucune image gardée pour l'instant.": "No kept images yet.",
    "Ouvre une image et clique sur « Garder » : elle est copiée dans la Collection et reste même si tu la supprimes de output.":
      "Open an image and click “Keep”: it's copied to the Collection and stays even if you delete it from output.",
    "Aucune image ne correspond.": "No image matches.", "Aucune image pour l'instant.": "No images yet.",
    "Retire un filtre ou change ta recherche.": "Remove a filter or change your search.",
    "Les générations de ComfyUI apparaîtront ici.": "Your ComfyUI generations will show up here.",
    "Le dossier des images est introuvable.": "The images folder can't be found.",
    "Aucun modèle ne correspond.": "No model matches.", "Dossier introuvable pour l'instant.": "Folder not found for now.",
    "SeedVault n'a pas pu charger les données.": "SeedVault couldn't load its data.",
    // suppressions, Collection
    "Supprimer cette image ?": "Delete this image?", "Supprimer ce modèle ?": "Delete this model?",
    "Cette image est gardée : sa copie dans la Collection reste.": "This image is kept: its copy in the Collection stays.",
    "Retirer de la Collection ?": "Remove from the Collection?", "Retirée de la Collection": "Removed from the Collection",
    "La copie de la Collection part dans la Corbeille Windows.": "The Collection copy goes to the Windows Recycle Bin.",
    "L'image reste dans output.": "The image stays in output.",
    "Cette image n'est plus dans output : c'est sa dernière copie.": "This image is no longer in output: this is its last copy.",
    "Ces images ne sont plus dans output : c'est leur dernière copie.": "These images are no longer in output: this is their last copy.",
    "Ces images ne sont que dans la Collection : ouvre-les pour les en retirer.": "These images are only in the Collection: open them to remove them.",
    "Ces images sont déjà dans la Collection": "These images are already in the Collection",
    "Aperçu du modèle": "Model preview", "Utiliser cette image comme aperçu du modèle": "Use this image as the model preview",
    "Aperçu du modèle changé": "Model preview changed", "Seule une image peut servir d'aperçu": "Only an image can be used as a preview",
    "Déjà dans la Collection": "Already in the Collection", "Image gardée dans la Collection": "Image kept in the Collection",
    "Image supprimée": "Image deleted", "Modèle supprimé": "Model deleted", "Annulé": "Cancelled",
    "Sa fiche SeedVault (trigger words, aperçu) est retirée de data.": "Its SeedVault sheet (trigger words, preview) is removed from data.",
    "Leurs fiches SeedVault (trigger words, aperçus) sont retirées de data.": "Their SeedVault sheets (trigger words, previews) are removed from data.",
    "Leurs fichiers annexes (.metadata.json, aperçus) partent avec eux.": "Their side files (.metadata.json, previews) go with them.",
    "Fichier très gros : si la Corbeille est trop petite, Windows proposera de le supprimer définitivement.":
      "Very large file: if the Recycle Bin is too small, Windows will offer to delete it permanently.",
    // Nettoyer
    "Miniatures d'images supprimées": "Thumbnails of deleted images", "Fiches de modèles supprimés": "Sheets of deleted models",
    "Aperçus sans modèle": "Previews without a model", "Favoris vers des fichiers disparus": "Favourites pointing to missing files",
    "Fichiers temporaires": "Temporary files", "Rien à nettoyer": "Nothing to clean up",
    "Fiches qui seront retirées (vérifie qu'aucun de ces fichiers n'existe encore) :": "Sheets that will be removed (check that none of these files still exist):",
    "Seules les données de SeedVault (dossier data) sont touchées : jamais output, models ni la Collection.":
      "Only SeedVault's own data (the data folder) is touched: never output, models or the Collection.",
    "Dossiers relus": "Folders re-read", "Dossier ouvert": "Folder opened",
    // Réglages
    "Général": "General", "Bibliothèque": "Library", "Clé API": "API key", "Colle ta clé API Civitai": "Paste your Civitai API key",
    "Tester": "Test", "Test en cours…": "Testing…", "Site Civitai": "Civitai site",
    "civitai.com : contenu tout public seulement": "civitai.com: safe-for-work content only",
    "civitai.red : tout le catalogue, NSFW compris": "civitai.red: the whole catalogue, NSFW included",
    "Utilisé pour le Fetch, les exemples, les liens, les mises à jour et les téléchargements. Un modèle NSFW peut être introuvable sur civitai.com.":
      "Used for Fetch, examples, links, updates and downloads. An NSFW model may not be found on civitai.com.",
    "Facultative pour le Fetch, souvent nécessaire pour télécharger. À créer sur Civitai : Paramètres du compte → API Keys.":
      "Optional for Fetch, often needed to download. Create one on Civitai: Account settings → API Keys.",
    "Fetch automatique": "Automatic Fetch",
    "Chercher tout seul les infos des nouveaux modèles ajoutés dans models": "Look up new models added to models automatically",
    "Images": "Images", "Dossier output": "Output folder", "Collection": "Collection",
    "Le dossier où ComfyUI enregistre tes générations.": "The folder where ComfyUI saves your generations.",
    "Exemples": "Examples",
    // v1.4.3 — Bibliothèque en deux blocs
    "Dossiers de ComfyUI": "ComfyUI folders",
    "SeedVault les lit. Il n'y déplace rien sans ton accord.": "SeedVault reads them. It never moves anything there without your OK.",
    "Stockage de SeedVault, hors de ComfyUI": "SeedVault storage, outside ComfyUI",
    "Mets ces dossiers sur un autre disque (un HDD par exemple) : ça libère de la place sur le disque de ComfyUI.":
      "Put these folders on another drive (an HDD, for example): it frees up space on ComfyUI's drive.",
    "Les images que tu gardes : « Garder » les copie ici depuis output.": "The images you keep: “Keep” copies them here from output.",
    "Les originaux des exemples Civitai que tu télécharges.": "The originals of the Civitai examples you download.",
    "Les LoRAs et checkpoints que tu n'utilises plus : « Ranger » les déplace ici, ComfyUI ne les voit plus, « Ressortir » les remet. Le dossier est créé au premier rangement.":
      "The LoRAs and checkpoints you no longer use: “Store” moves them here, ComfyUI no longer sees them, “Bring back” puts them back. The folder is created the first time you store something.",
    "Checkpoints (et diffusion_models)": "Checkpoints (and diffusion_models)", "+ Ajouter un dossier": "+ Add a folder",
    "Retirer ce dossier": "Remove this folder", "Parcourir": "Browse",
    "Les changements de dossiers sont appliqués tout de suite : SV relit tout après l'enregistrement. Les modèles d'un nouveau dossier ne passent pas par le Fetch automatique.":
      "Folder changes apply right away: SV re-reads everything after saving. Models in a new folder don't go through the automatic Fetch.",
    "Réglages enregistrés": "Settings saved", "Réglages enregistrés, dossiers relus": "Settings saved, folders re-read",
    // téléchargements
    "Télécharger depuis Civitai": "Download from Civitai", "Analyser": "Analyse", "Analyse…": "Analysing…",
    "Téléchargements": "Downloads", "Effacer les terminés": "Clear finished", "En attente": "Waiting",
    "Téléchargement": "Downloading", "Création de la fiche": "Creating the sheet", "Installé": "Installed",
    "Déjà installé": "Already installed", "Déjà téléchargé": "Already downloaded", "Téléchargement lancé": "Download started",
    "Colle au moins une adresse Civitai.": "Paste at least one Civitai address.", "Retirer de la liste": "Remove from the list",
    "Relance l'analyse de l'adresse : SV a été redémarré depuis.": "Analyse the address again: SV has restarted since.",
    "Colle une ou plusieurs adresses de modèles Civitai, une par ligne. Exemple :": "Paste one or more Civitai model addresses, one per line. Example:",
    // doublons
    "SV cherche les fichiers identiques (même empreinte) et les modèles présents deux fois sous la même version Civitai, dans les LoRAs, les checkpoints et les embeddings. Seuls les fichiers de même taille sont comparés : c'est rapide, sauf pour de gros checkpoints jamais passés par le Fetch.":
      "SV looks for identical files (same hash) and models present twice under the same Civitai version, across LoRAs, checkpoints and embeddings. Only files of the same size are compared: it's fast, except for big checkpoints that never went through Fetch.",
    "Relancer l'analyse": "Analyse again", "Aucun doublon : chaque modèle n'est présent qu'une fois.": "No duplicates: every model is there only once.",
    "Suggestion : garder celui-ci (le plus utilisé)": "Suggestion: keep this one (the most used)", "aucune image": "no images",
    "★ favori": "★ favourite", "Analyse des doublons terminée": "Duplicate analysis finished",
    "Fichiers identiques": "Identical files", "Même version Civitai": "Same Civitai version",

    // v1.1 — Réserve de modèles
    "Réserve introuvable": "Reserve not found", "Rangé": "Stored", "En réserve": "In the Reserve",
    "Sans les rangés": "Without stored models", "Réserve": "Reserve", "Masquer les modèles rangés": "Hide stored models",
    "Ranger dans la Réserve": "Store in the Reserve", "Ressortir…": "Bring back…", "Ranger": "Store", "Ressortir": "Bring back",
    "Ranger dans la Réserve (hors de ComfyUI)": "Store in the Reserve (outside ComfyUI)",
    "Remettre dans un dossier de ComfyUI": "Put back into a ComfyUI folder",
    "Déjà dans la Réserve": "Already in the Reserve", "Pas dans la Réserve": "Not in the Reserve",
    "Aucun dossier de Réserve : indique-le dans Réglages → Bibliothèque.": "No Reserve folder: set it in Settings → Library.",
    "Ranger ce modèle ?": "Store this model?", "Ressortir ce modèle ?": "Bring this model back?",
    "Le dossier d'origine de chacun": "Each one's original folder", "Où les remettre ?": "Where should they go?", "Où le remettre ?": "Where should it go?",
    "Réserve introuvable : rebranche le disque de la Réserve.": "Reserve not found: plug the Reserve drive back in.",
    "Aucun dossier de ComfyUI pour ce type de modèle : vérifie les Réglages.": "No ComfyUI folder for this kind of model: check the Settings.",
    "ComfyUI ne les verra plus. Leurs fiches, leurs étoiles et leurs images restent dans SeedVault ; tu les ressors quand tu veux.":
      "ComfyUI won't see them any more. Their sheets, stars and images stay in SeedVault; bring them back whenever you like.",
    "ComfyUI ne le verra plus. Sa fiche, son étoile et ses images restent dans SeedVault ; tu le ressors quand tu veux.":
      "ComfyUI won't see it any more. Its sheet, star and images stay in SeedVault; bring it back whenever you like.",
    "Copie vers un autre disque : ça peut prendre un moment. L'original n'est supprimé qu'une fois la copie vérifiée.":
      "Copying to another drive can take a while. The original is only deleted once the copy has been checked.",
    "Réserve introuvable : le disque est débranché. Rebranche-le pour ressortir ce modèle.":
      "Reserve not found: the drive is unplugged. Plug it back in to bring this model back.",
    "Tu ne t'en sers pas en ce moment ? Range-le sur ton autre disque : il libère de la place et reste ici, prêt à ressortir.":
      "Not using it right now? Store it on your other drive: it frees up space and stays here, ready to come back.",
    "Ranger": "Store", "Rangement": "Storing", "Sortie": "Bringing back",
    "Modèle rangé": "Model stored", "Modèle ressorti": "Model brought back",
    "Réserve de modèles": "Model Reserve", "Réserve (modèles rangés)": "Reserve (stored models)",
    "Clic droit sur un LoRA ou un checkpoint → « Ranger dans la Réserve » : il part sur ton autre disque et libère de la place. ComfyUI ne le voit plus, SeedVault si (badge « Rangé »). « Ressortir… » le remet où tu veux.":
      "Right-click a LoRA or checkpoint → \"Store in the Reserve\": it moves to your other drive and frees up space. ComfyUI no longer sees it, SeedVault does (\"Stored\" badge). \"Bring back…\" puts it wherever you want.",
    "Jamais utilisés (les modèles qui n'ont servi à aucune image, avec la place qu'ils prennent), En réserve, et le modèle de base.":
      "Never used (models no image used, with the space they take), In the Reserve, and the base model.",
    "SeedVault lit tes images et tes modèles sans rien modifier tout seul. Vérifie que ce sont les bons dossiers :":
      "SeedVault reads your images and models without changing anything on its own. Check these are the right folders:",
    "Un autre fichier du même nom existe déjà à l'arrivée : rien n'a été touché.": "Another file with the same name is already there: nothing was touched.",
    "La copie ne correspond pas à l'original (empreinte différente) : rien n'a été supprimé.": "The copy doesn't match the original (different hash): nothing was deleted.",
    "Copie incomplète : rien n'a été supprimé.": "Incomplete copy: nothing was deleted.",
    "Dossier d'arrivée hors des dossiers de ComfyUI.": "Destination is outside the ComfyUI folders.",
    "Modèle introuvable : il a été déplacé ou supprimé entre-temps.": "Model not found: it was moved or deleted in the meantime.",
    "La Réserve doit être en dehors des dossiers de modèles de ComfyUI (sinon ComfyUI verrait encore les modèles rangés).":
      "The Reserve must be outside the ComfyUI model folders (otherwise ComfyUI would still see stored models).",
    "Réserve introuvable : rebranche le disque.": "Reserve not found: plug the drive back in.",
    "Rangement ou sortie en cours.": "Already being stored or brought back.",
    "Redémarre SeedVault": "Restart SeedVault",
    "Ferme toutes les fenêtres de SeedVault, ainsi que la fenêtre noire de SeedVault_Website.bat si elle est ouverte, puis relance SeedVault.":
      "Close every SeedVault window, and the black SeedVault_Website.bat window if it's open, then start SeedVault again.",
    "Fichier utilisé par un autre programme : ferme ComfyUI ou change de modèle, puis réessaie.":
      "File in use by another program: close ComfyUI or switch models, then try again.",
  };

  const RULES = [
    // v1.1 — Réserve
    [/^La v(\S+) est installée, mais l'ancienne v(\S+) tourne encore en arrière-plan : les nouveautés ne marchent pas \(certains réglages ne s'enregistrent pas\)\.$/,
      "v$1 is installed, but the old v$2 is still running in the background: new features don't work (some settings aren't saved)."],
    [/^En réserve · (\d+) modèles? · (.+)$/, (m, n, b) => `In the Reserve · ${n} model${n > 1 ? "s" : ""} · ${b}`],
    [/^Ranger (\d+) modèles \?$/, "Store $1 models?"],
    [/^Ressortir (\d+) modèles \?$/, "Bring $1 models back?"],
    [/^((?:\d+ modèles (?:rangés|ressortis)|Modèle rangé|Modèle ressorti|Annulé)(?: · |$))+$/,
      (m) => m.split(" · ").map((p) => p.replace(/^(\d+) modèles rangés$/, "$1 models stored").replace(/^(\d+) modèles ressortis$/, "$1 models brought back")
        .replace(/^Modèle rangé$/, "Model stored").replace(/^Modèle ressorti$/, "Model brought back").replace(/^Annulé$/, "Cancelled")).join(" · ")],
    [/^(.+) · (?:ils partent|il part) dans la Réserve : (.+)$/, "$1 · moving to the Reserve: $2"],
    [/^Rangé dans la Réserve(?: le (.+?))?(?: · venait de (.+?))?\. ComfyUI ne le voit pas\.$/,
      (m, d, f) => `Stored in the Reserve${d ? ` on ${d}` : ""}${f ? ` · came from ${f}` : ""}. ComfyUI doesn't see it.`],
    [/^Il venait de : (.+)$/, "It came from: $1"],
    [/^\+(\d+) en attente$/, "+$1 waiting"],
    [/^(\d+) modèles? sur un disque débranché : ignorés?\.$/, (m, n) => `${n} model${n > 1 ? "s" : ""} on an unplugged drive: skipped.`],
    [/^(.+) : les embeddings ne vont pas dans la Réserve\.$/, "$1: embeddings don't go in the Reserve."],
    [/^(.+) : Réserve introuvable, rebranche le disque\.$/, "$1: Reserve not found, plug the drive back in."],
    [/^(.+) : dossier d'arrivée refusé\.$/, "$1: destination refused."],
    [/^Disque de la Réserve introuvable \((.+)\)\.$/, "Reserve drive not found ($1)."],
    [/^Pas assez de place sur le disque d'arrivée : (.+) libres, (.+) nécessaires\.$/, "Not enough space on the destination drive: $1 free, $2 needed."],
    [/^Opération impossible : (.+)$/, "Operation failed: $1"],
    [/^Dossier d'arrivée impossible à créer : (.+)$/, "Couldn't create the destination folder: $1"],
    [/^Déjà dans la Réserve \(ressors-le depuis sa fiche\) : (.+)$/, "Already in the Reserve (bring it back from its sheet): $1"],
    [/^(\d+) différences? surlignées?$/, (m, n) => `${n} difference${n > 1 ? "s" : ""} highlighted`],
    [/^Filtres · (\d+)$/, "Filters · $1"],
    [/^Jamais utilisés · (\d+) modèles? · (.+)$/, (m, n, b) => `Never used · ${n} model${n > 1 ? "s" : ""} · ${b}`],
    [/^Jamais utilisés · (.+)$/, "Never used · $1"],
    [/^(\d+) nouvelles? images? depuis hier · (\d+) mises? à jour de modèles disponibles?$/, (m, a, b) => `${a} new image${a > 1 ? "s" : ""} since yesterday · ${b} model update${b > 1 ? "s" : ""} available`],
    [/^Nouvelle version : (.+)$/, "New version: $1"],
    [/^Ajouté le (.+)$/, "Added on $1"],
    [/^dans (.+)$/, "in $1"],
    [/^Voir les (\d+) mises à jour$/, "See the $1 updates"],
    [/^(Modèle|LoRA|Dossier|Base|Tri) : (.+)$/, (m, a, b) => `${{ Modèle: "Model", LoRA: "LoRA", Dossier: "Folder", Base: "Base", Tri: "Sort" }[a]}: ${{ Racine: "Root", Nom: "Name", "Nombre d'images": "Image count", "Date d'ajout": "Date added", Taille: "Size" }[b] || b}`],
    [/^(\d+) images?$/, (m, n) => `${n} image${n > 1 ? "s" : ""}`],
    [/^(\d+) modèles?$/, (m, n) => `${n} model${n > 1 ? "s" : ""}`],
    [/^(\d+) images? sélectionnées?$/, (m, n) => `${n} image${n > 1 ? "s" : ""} selected`],
    [/^(\d+) modèles? sélectionnés?$/, (m, n) => `${n} model${n > 1 ? "s" : ""} selected`],
    [/^(\d+) sélectionnés$/, "$1 selected"],
    [/^Tous les dossiers \((\d+)\)$/, "All folders ($1)"],
    [/^Racine \((\d+)\)$/, "Root ($1)"],
    [/^Supprimer (\d+) images \?$/, "Delete $1 images?"],
    [/^Supprimer (\d+) modèles \?$/, "Delete $1 models?"],
    [/^Retirer (\d+) images de la Collection \?$/, "Remove $1 images from the Collection?"],
    [/^(.+) · (?:elles partent|elle part|ils partent|il part) dans la Corbeille Windows\.$/, "$1 · sent to the Windows Recycle Bin."],
    [/^(\d+) images? gardées? : la copie dans la Collection reste\.$/, "$1 kept: the Collection copy stays."],
    [/^(\d+) images? seulement dans la Collection : non touchées?\.$/, "$1 only in the Collection: left untouched."],
    [/^(\d+) images? gardées?$/, (m, n) => `${n} image${n > 1 ? "s" : ""} kept`],
    [/^(\d+) images supprimées · (.+)$/, "$1 images deleted · $2"],
    [/^Image supprimée · (.+)$/, "Image deleted · $1"],
    [/^(\d+) modèles supprimés · (.+)$/, "$1 models deleted · $2"],
    [/^Modèle supprimé · (.+)$/, "Model deleted · $1"],
    [/^(\d+) images retirées de la Collection$/, "$1 images removed from the Collection"],
    [/^(\d+) dossiers ouverts$/, "$1 folders opened"],
    [/^(\d+) nouvelles? images?$/, (m, n) => `${n} new image${n > 1 ? "s" : ""}`],
    [/^(\d+) nouveaux? modèles?( : recherche des infos sur Civitai…)?$/, (m, n, s) => `${n} new model${n > 1 ? "s" : ""}${s ? ": looking them up on Civitai…" : ""}`],
    [/^(\d+) fiches? LoRA Manager importée\(s\)$/, "$1 LoRA Manager sheet(s) imported"],
    [/^(\d+) (\S+) n'(?:a|ont) pas pu être traités?$/, "$1 $2 could not be processed"],
    [/^et (\d+) autres?$/, "and $1 more"],
    [/^Voir les (\d+) autres$/, "Show the $1 others"],
    [/^(\d+) trigger words? : voir la fiche$/, (m, n) => `${n} trigger word${n > 1 ? "s" : ""}: see the sheet`],
    [/^(.+) : aucun de ses trigger words dans le prompt$/, "$1: none of its trigger words in the prompt"],
    [/^(\d+) Ajoutés? aux favoris$|^Ajouté aux favoris$/, (m, n) => (n ? `${n} added to favourites` : "Added to favourites")],
    [/^(\d+) Retirés? des favoris$|^Retiré des favoris$/, (m, n) => (n ? `${n} removed from favourites` : "Removed from favourites")],
    [/^(\d+) mises? à jour disponibles?$/, (m, n) => `${n} update${n > 1 ? "s" : ""} available`],
    [/^Mises à jour · (\d+)$/, "Updates · $1"],
    [/^Vérification :? ?(\d+)\/(\d+)$/, "Checking $1/$2"],
    [/^Vérification interrompue : (.+)$/, "Check interrupted: $1"],
    [/^(\d+) modèles? mis à jour$/, (m, n) => `${n} model${n > 1 ? "s" : ""} updated`],
    [/^(\d+) introuvables? sur Civitai$/, "$1 not found on Civitai"],
    [/^En cours : (.+)$/, "In progress: $1"],
    [/^Fetch interrompu : (.+)$/, "Fetch interrupted: $1"],
    [/^Nouveau modèle : (.+), infos récupérées$/, "New model: $1, info retrieved"],
    [/^Nouveau modèle : (.+), introuvable sur Civitai$/, "New model: $1, not found on Civitai"],
    [/^Nouvelle version sur Civitai : (.*)$/, "New version on Civitai: $1"],
    [/^Mettre à jour (.+) \?$/, "Update $1?"],
    [/^Ensuite, l'ancienne version \((.+)\) part dans la Corbeille Windows\.$/, "Then the old version ($1) goes to the Windows Recycle Bin."],
    [/^Téléchargé dans (.+), puis vérifié\.$/, "Downloaded to $1, then verified."],
    [/^Téléchargé : (.+)$/, "Downloaded: $1"],
    [/^Déjà installé : (.+)$/, "Already installed: $1"],
    [/^Échec : (.+)$/, "Failed: $1"],
    [/^(\d+) téléchargements lancés$/, "$1 downloads started"],
    [/^Version Civitai (\d+)$/, "Civitai version $1"],
    [/^Copier : (.+)$/, "Copy: $1"],
    [/^(.+) copié$/, "$1 copied"],
    [/^Même seed \((.+)\)$/, "Same seed ($1)"],
    [/^Même LoRA : (.+)$/, "Same LoRA: $1"],
    [/^Exemple (\d+)$/, "Example $1"],
    [/^Enregistré : (.+)$/, "Saved: $1"],
    [/^Déjà enregistré : (.+)$/, "Already saved: $1"],
    [/^Lecture impossible : (.+)$/, "Can't read: $1"],
    [/^Garder : copier dans la Collection \((.+)\)$/, "Keep: copy to the Collection ($1)"],
    [/^Garder impossible\. (.+)$/, "Can't keep. $1"],
    [/^Image complète, avec les métadonnées laissées par Civitai, dans (.+)\.$/, "Full image, with the metadata Civitai left in it, saved to $1."],
    [/^LoRA supprimée · (\d+) trigger words? gardés? en mémoire$/, "LoRA deleted · $1 trigger word(s) remembered"],
    [/^Avec (?:ses fichiers annexes|son fichier annexe) : (.+)\.$/, "With its side file(s): $1."],
    [/^(\d+) images? n'(?:a|ont) plus de copie dans output : c'est la dernière\.$/, "$1 no longer in output: this is the last copy."],
    [/^Nettoyer : (.+) à libérer$/, "Clean up: $1 to free"],
    [/^Nettoyé : (\d+) éléments?, (.+) libérés$/, "Cleaned: $1 item(s), $2 freed"],
    [/^Vider aussi le cache des noms Civitai \((\d+) entrées?, (.+)\)\. Il se reconstruit tout seul\.$/, (m, n, b) => `Also empty the Civitai name cache (${n} entr${n > 1 ? "ies" : "y"}, ${b === "vide" ? "empty" : b}). It rebuilds itself.`],
    [/^Calcul des empreintes : (\d+)\/(\d+)(.*)$/, "Computing hashes: $1/$2$3"],
    [/^(\d+) groupes? de doublons · (.+) à récupérer en ne gardant qu'un fichier par groupe\.$/, "$1 duplicate group(s) · $2 to recover by keeping one file per group."],
    [/^(.+) · (.+) en trop$/, (m, a, b) => `${EXACT[a] || a} · ${b} extra`],
    [/^(\d+) modèles? · compte environ une seconde par modèle\. Les empreintes déjà calculées sont réutilisées\.$/, "$1 model(s) · allow about one second per model. Hashes already computed are reused."],
    [/^Nouveautés de la v(.+)$/, "What's new in v$1"],
    [/^Aucun dossier de (.+) n'est indiqué\.$/, "No $1 folder is set."],
    [/^Aucun fichier dans le dossier des (.+)\.$/, "No files in the $1 folder."],
    [/^Le dossier des (.+) est introuvable\.$/, "The $1 folder can't be found."],
    [/^Seulement les exemples de la version : la galerie du créateur n'a pas pu être lue sur Civitai \((.+)\)\. Réessaie avec ↻ Rafraîchir les infos\.$/,
      "Version examples only: the creator's gallery couldn't be read on Civitai ($1). Try again with ↻ Refresh info."],
    [/^Dossier (.+)$/, "Folder $1"],
  ];

  // Contenus de l'utilisateur ou de Civitai : jamais traduits
  const SKIP = "script, style, textarea, code, .md, .prompt, .trig, .tile-meta, .shade, .title, .kv-v, [translate=\"no\"]";
  const ATTRS = ["title", "placeholder", "aria-label"];

  function tr(s) {
    const k = s.trim();
    if (!k || !/[A-Za-zÀ-ÿ]/.test(k)) return null;
    let v = EXACT[k];
    if (v === undefined) {
      for (const [re, rp] of RULES) {
        if (re.test(k)) { v = k.replace(re, rp); break; }
      }
    }
    if (v === undefined || v === k) return null;
    return s.replace(k, v);
  }
  window.t = (s) => tr(s) ?? s;

  const skipped = (node) => {
    const e = node.nodeType === 1 ? node : node.parentElement;
    return !e || !!e.closest(SKIP);
  };
  function doText(n) {
    if (skipped(n)) return;
    const v = tr(n.nodeValue);
    if (v !== null && v !== n.nodeValue) n.nodeValue = v;
  }
  function doAttrs(e) {
    for (const a of ATTRS) {
      const old = e.getAttribute(a);
      if (!old) continue;
      const v = tr(old);
      if (v !== null && v !== old) e.setAttribute(a, v);
    }
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1 || skipped(root)) return;
    doAttrs(root);
    for (const e of root.querySelectorAll("[title], [placeholder], [aria-label]")) if (!skipped(e)) doAttrs(e);
    const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = it.nextNode(); n; n = it.nextNode()) doText(n);
  }
  new MutationObserver((recs) => {
    for (const r of recs) {
      if (r.type === "childList") for (const n of r.addedNodes) walk(n);
      else if (r.type === "characterData") doText(r.target);
      else if (r.type === "attributes" && !skipped(r.target)) doAttrs(r.target);
    }
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true,
    attributes: true, attributeFilter: ATTRS });
  document.addEventListener("DOMContentLoaded", () => walk(document.body));
  if (document.body) walk(document.body);
})();
