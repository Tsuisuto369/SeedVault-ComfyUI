# What's new in SeedVault

## v1.4.9 (1 Dec 2026)
- **Python 3.10**: `Setup.bat` installs again with Python 3.10 (it asked for a Pillow version that needs Python 3.11 or newer). With a newer Python, nothing changes.
- **Linux and macOS**: the window version and the browser version have been tested (automated test); the README explains how to run them. Delete (Recycle Bin) and drag and drop stay Windows-only.

## v1.4.8 (1 Dec 2026)
- **English file names**: `run_fenetre.pyw` becomes `run_window.pyw`, `creer_raccourci.ps1` becomes `create_shortcut.ps1` and `requirements-fenetre.txt` becomes `requirements-window.txt`. If you update by copying over, you can delete the three old files.
- **Launcher messages** (`Setup.bat`, `SeedVault.bat`, `SeedVault_Website.bat`, `Shortcut.bat`) in English and French.
- **Desktop shortcut**: if it says "SeedVault folder not found", run `SeedVault.bat` once: it repairs itself.

## v1.4.7 (30 Nov 2026)
- **Language on first launch**: SeedVault opens in French on a French Windows, in English otherwise. An existing install keeps its language, and the FR / EN button works as before.

## v1.4.6 (30 Nov 2026)
- **Security**: SeedVault now only accepts requests from its own page. A page opened on another port of your PC can no longer display your images.
- Malformed requests are cleanly refused, without ever changing `config.json` or showing a technical error.

## v1.4.5 (30 Nov 2026)
- **Home**: the four tiles are half as tall (four on one line on a large screen), with darker colours so the white text is easy to read. They all show the title, then the figure, then the detail.
- **Collection** on Home: the folder name instead of the full path, which was cut off.
- **Output and LoRA toolbars**: the search box shows "Search…" and can shrink, so everything fits on one line.
- **Screen readers**: filmstrip thumbnails now announce their image's name.

## v1.4.4 (30 Nov 2026)
- **Embeddings tab**: it only shows in the sidebar and in Ctrl+K when SV finds at least one embedding.

## v1.4.3 (30 Nov 2026)
- **Settings → Library**: folders are now split into two blocks. "ComfyUI folders" (output, LoRAs, checkpoints, embeddings) and "SeedVault storage, outside ComfyUI" (Collection, Civitai examples, Reserve), with a tip: put the second block on another drive to free up space. Clearer explanation for each folder.

## v1.4.2 (30 Nov 2026)
- **Fetch**: the Fetch button (and "Refresh all") now also searches "Perso" LoRAs again. A LoRA looked up before being posted on Civitai finally gets its info. The automatic Fetch still skips them.

## v1.4.1 (23 Nov 2026)
- **Floating sidebar**: rounded and detached from the window edges, with the active page in solid violet. Every item is kept.
- **Home**: the four figures (Output, Collection, Models, Space used) become big colourful tiles, with the same info.
- **Other pages**: rounder image tiles and model cards, active chips and tabs in solid violet, the image info panel as a floating card, rounder buttons and dialogs.
- **Output**: the "Kept" chip is removed (that is what the Collection page is for).

## v1.4.0 (23 Nov 2026)
- **New "Black & violet" design**: a near-black background and a livelier violet instead of the purplish greys. The Nord, Midnight and Dracula themes are darker too.
- **New logo**: a seed sprouting inside an open vault dial, in the sidebar, the window tab and the shortcut icon.
- **Font**: Bahnschrift (shipped with Windows, nothing to download) for the app name, titles, tabs and buttons; Segoe UI for the rest.
- **Icons** on the Cancel, Save, Analyse, Show, Test, Browse and Replay-the-tour buttons, and on the guided tour's buttons.
- **Empty screen** with the logo, thinner progress bar.
- **Rounder corners** (images, cards, dialogs, buttons), a pill-shaped search bar, and images and cards that lift gently on hover.
- **Model cards without a preview**: a colour of their own for each name, instead of a uniform violet.
- **Privacy**: the window no longer suggests (or keeps) previously typed entries in search and text fields.

## v1.3.3 (23 Nov 2026)
- **Search by seed**: type a seed in the image search bar.
- **Similar images**: in an image's details, "Same seed", "Same prompt", "Same model" and "Same LoRA" buttons filter the grid. A chip lets you remove the filter.
- **Copy settings**: one click copies the image's model, LoRAs with their weights, seed, steps, CFG and sampler.
- **Security**: your Civitai key now only goes to Civitai (even if a download is redirected elsewhere). A download only accepts real model files (`.safetensors`, `.ckpt`, `.pt`…, no `.zip` or `.exe`). Malformed or oversized requests are cleanly refused, and isolated pages (Origin "null") are refused. SeedVault no longer downloads images from an address on your local network.
- **Damaged data files**: if `modeles.json`, `favoris.json` or another file in `data` is unreadable, SV keeps a copy (`.corrompu-<date>`) before starting empty, instead of overwriting your trigger words and favourites.
- **Very large (64-bit) seeds**: shown and copied exactly instead of being rounded.
- **A model with the same name but a different size** no longer takes over the sheet of an old, vanished model by mistake.

## v1.3.1 (20 Nov 2026)
- **Several trigger words for your LoRAs**: in the details panel, **Edit** opens a text box, **one line = one button** (e.g. the trigger alone, then the full block), like Civitai LoRAs. Ctrl+Enter saves.
- **"Illustrious" base for LoRAs trained on Civitai with WAI or Illustrious**: the file only gives a Civitai ID for the base model (`civitai:827184@2883731`); SV now recognises it instead of showing "sdxl_base_v1-0".
- **Negative prompt that also contained the positive one** (images made with a ControlNet): fixed, each prompt now shows only its own text.

## v1.3 (18 Nov 2026)
- **Output and Collection split**: the Images page becomes **Output** (the images in ComfyUI's folder), and a new **Collection** entry shows your kept images, each with its own count in the sidebar.
- A kept image still in output shows in both places (Kept badge in Output).
- Each page keeps **its own search and filters**: switching no longer mixes them.
- In the Collection, the bin, Del and right-click **remove from the Collection** (the copy goes to the Recycle Bin, the image stays in output if it's there). The folder button opens the Collection folder.
- **Home**: clickable Output and Collection figures; "Latest generations" only shows output. SeedVault still opens on Home.
- Ctrl+K offers Output and Collection.

## v1.2.2 (18 Nov 2026)
- **"Illustrious" base for your LoRAs trained on Civitai**: when the file only says "sdxl", SV reads the LoRA's name (`my-style-illustrious-epoch-08` → Illustrious). It compares whole words: "ponytail" doesn't become Pony.
- **Damaged image** (cut or corrupted file): its tile shows "Unreadable image" instead of an error, and SV no longer tries to read it on every display. Same in the filmstrip and on Home.
- Small server-side safeguards: a malformed request can no longer erase a trigger word or cause an error.

## v1.2.1 (18 Nov 2026)
- **Manual trigger word for your LoRAs**: in the page of a LoRA that isn't on Civitai, **Add** (or **Edit**) next to "Trigger words". It shows on the card, in the model page and under the images, and a Civitai Fetch doesn't erase it. Empty: SV goes back to the one it finds in the file.
- **"Personal" badge** instead of "Not found on Civitai" (grey, no longer pink): a LoRA trained on Civitai but not published can't be found there, that's normal.
- **Training tags removed** from the model page.

## v1.2 (16 Nov 2026)
- **Choose a model's preview**: in a model's page, **My images** tab, open an image and click **Model preview**. It becomes the card's thumbnail. Handy for your own LoRAs, which have no image on Civitai.
- A chosen preview stays: "Get the info" from Civitai no longer replaces it.
- **LoRAs you trained yourself**: SV finds their **trigger word** on its own (the training folder name, e.g. `10_my_character` → `my_character`) and their **base model** ("Illustrious" instead of "sdxl_base_v1-0" when trained on WAI, Illustrious, NoobAI or Pony). They show on the card, in the model page and in the base model filter.

## v1.1.1 (11 Nov 2026)
- **Reserve folder that wasn't saved**: this happens when the update is unzipped while SeedVault is running. The new page then talks to the old version, still running in the background, which doesn't know that setting. SeedVault now detects it and shows "Restart SeedVault" with what to do.

## v1.1 (11 Nov 2026)
- **Model Reserve**: store the LoRAs and checkpoints you don't use on your other drive to free up space, without deleting them. Right-click a model → **Store in the Reserve**, or from its sheet, or for a whole selection.
- ComfyUI no longer sees stored models; SeedVault does: **Stored** badge, with their sheet, star, examples and the images made with them.
- **Bring back…** puts a model back into ComfyUI and always asks where (its original folder is suggested).
- Between two drives, SV copies the file, checks the copy, and only then deletes the original. A bar shows the progress, with **Cancel**. If ComfyUI is using the model, if space is short or if another file already has that name, nothing is touched.
- **Filters ▾**: "In the Reserve" (with the space they take) and "Hide stored models". Home shows the Reserve's space separately.
- Unplugged drive: stored models stay visible, marked "Reserve not found".
- The Reserve folder can be changed in **Settings → Library**. Embeddings don't go there.

## v1.0.1 (10 Nov 2026)
- **Model thumbnails**: after "Fetch info" (or a download), the card's thumbnail was sometimes missing even though the examples showed in the model sheet. SV now downloads the preview without the API key (Civitai images are public), tries several examples and the original size if needed, and no longer saves an error page in place of an image.
- If the preview really can't be downloaded, the card still shows the first example image, loaded straight from Civitai like in the sheet. A thumbnail that fails to load falls back to the initials.

## v1.0 (10 Nov 2026)
- **A desktop shortcut that no longer breaks**: it goes through a small fixed launcher kept in Windows' `%LOCALAPPDATA%\SeedVault` folder. SeedVault writes its folder there each time it starts, so the shortcut (and the taskbar pin) keeps working if you rename or move the folder; if the folder was renamed, the launcher finds it on its own next to the old one or on the Desktop. Run **Shortcut.bat** one last time to get it.
- **No more grey help bubbles** when hovering buttons, tiles and names.

## v0.9.8.2 (10 Nov 2026)
- **Updated tour**: it also covers Rows / Columns, Compare (C key), the model filters, the sidebar Updates and the NSFW switch.
- The tour can also be replayed from **Settings → General → Replay the tour**.

## v0.9.8.1 (10 Nov 2026)
- Small tiles: the buttons (star, Keep, bin) no longer overlap the checkbox. On a narrow tile they stack on the right edge and the info shrinks to the model name; on a very small tile only the checkbox and smaller buttons remain.

## v0.9.8 (10 Nov 2026)
- **NSFW switch** in the sidebar, under Shortcuts. On: everything shows normally. Off: **every** image is blurred (grid, Home, image viewer, filmstrip, Compare, Ctrl+K, Civitai previews and examples), with no sorting or detection. SV remembers your choice. Also in Ctrl+K.
- Image viewer: there is now a gap between the model and the first LoRA.

## v0.9.7.1 (10 Nov 2026)
- **Updates** moves into the sidebar, above What's new, with the count in green and ↻ to check Civitai. A click opens the section that has updates, filtered; the filter shows as a chip with its cross.

## v0.9.7 (10 Nov 2026)
- **Compare two images**: **Compare** button (or the **C** key) in the image viewer, then pick the other image in the filmstrip. Or select two images and click Compare. Both images side by side, then a settings table: differences are highlighted (model, LoRAs and weights, seed, steps, CFG, sampler, size), and in the prompts, the tags unique to each image stand out in purple. "Swap" flips the sides.
- **Finishing touches**: the image opens with a small animation, tiles shimmer softly while their thumbnail loads, and the sidebar can be collapsed by hand (‹ arrow next to the logo). SV remembers it.

## v0.9.6.1 (10 Nov 2026)
- Lighter models bar: **Never used** and **Base** move into a **Filters ▾** menu. When one is active, it shows as a chip with its cross. **Updates** always stays visible.

## v0.9.6 (10 Nov 2026)
- **Detailed space used**: on Home, the breakdown by category ("Checkpoints 12 GB · LoRAs 3 GB"). In the models List view, a **Size** column, and **Sort: Size** to see the biggest first.
- **Never used**: a new chip for LoRAs, checkpoints and embeddings. It shows the models none of your images used, with the space they take ("Never used · 1.2 GB").
- **Delete a downloaded Civitai example** from the sheet: "Delete the file" sends it to the Recycle Bin. SV also recognises an example that's already downloaded as soon as it's shown.

## v0.9.5.1 (10 Nov 2026)
- The **Size** slider goes much lower: in rows, from about 90 px high (around twenty images per line on a large screen) to 320 px.

## v0.9.5 (10 Nov 2026)
- **Grid in rows by default**: every image on a line has the same height, the line fills the width, and the order reads left to right like a book. No image is cropped, each keeps its ratio.
- A **Rows / Columns** button next to the Size slider, to switch back to the column mosaic whenever you like. SV remembers your choice.

## v0.9.4 (10 Nov 2026)
- **The launchers are renamed**: `SeedVault.bat` (the window, formerly LANCER_FENETRE), `SeedVault_Website.bat` (browser, formerly LANCER), `Setup.bat` (formerly INSTALLER) and `Shortcut.bat` (formerly CREER_RACCOURCI).
- **First-use tour**: a short walkthrough with bubbles on the real buttons, including a check of your folders and the Civitai key. It opens once; replay it from Shortcuts or Ctrl+K (“Replay the tour”).
- Fix: **deleting an image no longer rearranges the grid**. Only the images in its column move up one place; Keep or favourite no longer moves anything.

## v0.9.3 (10 Nov 2026)
- **Home** ("Overview"), the new opening page: new images since yesterday, figures (images, kept, models, space used), latest generations, new models and **available updates** with an "Update" button.
- **Search everything with Ctrl+K**, from anywhere: images, models (name or trigger word), sections, tools and settings. Arrows ↑ ↓ then Enter.
- **Glass windows and menus**: Settings, What's new, Shortcuts, Download, Duplicates, confirmations, right-click, chips and themes become translucent, with the app blurred behind. Input fields stay dark to remain readable.
- A sheet opened from Home goes back there when closed.

## v0.9.2 (10 Nov 2026)
- **Models page** (LoRAs, checkpoints, embeddings), redone:
  - **chips**: All, one button per subfolder (Person, Style…), Favourites, Updates (with ↻ to check), then Base and Sort in small lists;
  - **new cards**: base and badges at the top, then the name, the **main trigger word** and the folder;
  - **Cards / List** button: List is a compact table (name, base, trigger word, folder, image count, status). SV remembers your choice. Checkbox, box selection, right click and Del work in List too.
- **Compact trigger words** in the sheet: each trigger word shows its keyword, with "+5" if it has more tags. **Hover** shows the details (outfit…), click copies the whole entry. Past 12, a search box filters them.
- Image viewer: the pointer stays a normal arrow (no more magnifier); zooming is still done with the wheel.

## v0.9.1.1 (10 Nov 2026)
- A LoRA's or checkpoint's sheet: the same **back button** at the top left as for an image (the panel's cross is gone).
- Civitai examples: the sheet fits the screen, no extra scrollbar. Scrollbars only show when hovering the area that scrolls.
- A folded prompt no longer lets the start of the next line peek out.
- **Drag to ComfyUI** redone: in the SeedVault window, Windows now drags the real file, as from Explorer.

## v0.9.1 (10 Nov 2026)
- **New image viewer**:
  - top bar: back, file name and info, zoom, Show in folder, Keep, Favourite, Delete;
  - the image large, with a glow of its own colour behind it;
  - **zoom** with the mouse wheel (towards the pointer), with − / + or by double-clicking. Drag the image to move around, and **0** or Esc to go back to the whole image;
  - translucent **Generation info** panel, folded with › or the **I** key. SV remembers it;
  - **filmstrip** of images at the bottom, with ‹ › arrows to scroll it (the wheel works too).
- A model sheet's **Civitai examples** in the same style: image with a shadow, translucent panel, filmstrip with arrows. The sheet's title is no longer cut off by the buttons.
- **Scrollbars** thin and dark everywhere, brighter on hover. A long prompt shows folded with **Show all**, instead of having its own scrollbar.

## v0.9.0.1 (10 Nov 2026)
- **New Images page**:
  - **column mosaic**, every image at its true ratio;
  - images **grouped by day** (Today, Yesterday, then the date), with the image count;
  - **filter chips**: All, Favourites, Kept, Model, LoRA, and Folder if you have subfolders. Model, LoRA and Folder open a small list; a chip's cross removes its filter;
  - large search box, which also searches file, model and LoRA names;
  - **Size** slider on the right;
  - on hover: LoRA weights ("alice 0.8") and "Seed · steps · CFG".
- The theme menu opens inside the sidebar, above Settings.
- What's new, Shortcuts and every confirmation window: **the background no longer scrolls**, and a **cross** closes the window.

## v0.9.0 (9 Nov 2026)
- **New "Studio" design**: a sidebar with the sections, a **Tools** group (Download, Duplicates, Clean up, Refresh), then at the bottom **What's new**, **Shortcuts**, **Settings**, the **theme** and the **language**.
- **English**: the FR / EN button at the bottom of the sidebar switches the whole interface, What's new included.
- **True-ratio grid**: every image keeps its proportions (portrait, landscape, square) and rows fill the width. A slider sets the thumbnail size, and SV remembers it.
- **Hover an image** to see its model, LoRAs, seed, steps and CFG, with three buttons: favourite, Keep, Delete.
- **Checkbox** on images and model cards: select without Ctrl or Shift.
- **Right click** an image or a card: Open, Show in folder, Copy prompt, Favourite, Keep, Select, Delete. On a selection: the selection's actions.
- **Del** on the hovered image or card deletes it (after confirmation), even with nothing selected.
- **Show in folder** opens Explorer with the file already selected (image viewer, model sheet, right-click menu).
- **Drag the image** from the viewer into ComfyUI or a folder.
- **Shortcuts**: Ctrl+K jumps to search, "?" lists every shortcut.
- The theme is picked with the palette icon at the bottom of the sidebar: the Interface tab of Settings is gone. Duplicates moves to the sidebar.
- Narrow window (under 1180 px): the sidebar keeps only its icons.

## v0.8.6 (9 Nov 2026)
- Fix: examples from the creator's gallery now have **their prompts and settings**. Civitai only sends them when explicitly asked. Click **↻ Refresh info** in the model sheet, or **Fetch → Refresh everything**, to get them.
- Each example shows **where it comes from** ("Version example" or "Creator's gallery") and its position (4 / 26), with a **View on Civitai** link to its page.

## v0.8.5 (9 Nov 2026)
- **Security**: only the SeedVault page can give orders to the server. A website open in your browser can no longer quietly delete, download or change settings through SeedVault, nor read your data by pretending to be your PC.
- Fix: Civitai examples no longer show up twice (Civitai gave the same image two different addresses).

## v0.8.4 (9 Nov 2026)
- Fix: **full examples finally arrive**. The creator's gallery was requested with your API key, and Civitai refused depending on its permissions. SV now asks without the key, since it's a public page.
- If the gallery can't be read, SV says so in the Examples tab instead of silently keeping the first 10. The reason is also written to `data\fenetre.log`.

## v0.8.3 (9 Nov 2026)
- Fix: if an older SeedVault is still running in the background, the window no longer silently connects to it. It explains how to close it. That's what caused "Not found" on "Ignore this version", and examples capped at 10.
- Model sheet: the Civitai section at the bottom is replaced by two icons at the top, **Open the Civitai page** and **Refresh info**. The big button stays for a model with no info yet.
- The "This model" resource links to Civitai again.

## v0.8.2 (9 Nov 2026)
- **All Civitai examples**: SV now gets the creator's whole gallery for the installed version (up to 60 images), not just the first 10. For models that already have a sheet, click **Fetch**: if everything already has info, SV offers to refresh it all.
- **Folded trigger words** in a LoRA sheet: the first 4, then "Show the N others".
- **Ignore an update**: a button in the sheet. The badge goes away, and only an even newer version will be flagged.
- In an example's resources, the sheet's own model is marked **This model**, without a second Civitai link.
- Fix: **Shift+click** works after a box selection.
- Model sheet easier to read in a window (under 1600 px wide).

## v0.8.0 (9 Nov 2026)
- **What's new**: this window opens once for each new version. The **What's new** button in the sidebar reopens it, with the full history.
- **Themes**: Violet, Nord, Midnight and Dracula.
- **Duplicates** (models toolbar): models present twice, with the space to recover, Open folder and Delete.

## v0.7.1 (9 Nov 2026)
- Fix: on a card with two badges (base + "Update" or "No info"), the "N images" pill no longer stretches.
- Downloads: a cross to remove a finished line, and **Retry** on a failed or cancelled download.

## v0.7.0 (9 Nov 2026)
- **Settings** (sidebar): Civitai API key with a Test button, site choice (civitai.com or civitai.red), automatic Fetch, and every folder with a Browse button. No more editing `config.json` by hand.
- **Model updates**: the ↻ button next to "Updates" asks Civitai whether a newer version exists, for the same base model. Those models get a green badge and a filter. In the sheet, "Download the update" downloads the new version, verifies it, then sends the old one to the Recycle Bin. The star moves to the new one.
- **Download** (sidebar): paste Civitai addresses, SV suggests the right folder (Person / Style, checkpoints / diffusion_models), downloads, checks the hash and creates the sheet right away.
- **Memory of deleted LoRAs**: their trigger words still show on images made with them.

## v0.6.2 (9 Nov 2026)
- **An image's trigger words**: at the top, only the ones really in the prompt. For a LoRA with variants (outfits), SV keeps the best match.
- If one of the image's LoRAs has none of its trigger words in the prompt, SV points it out.
- Under each LoRA, the trigger words are replaced by a "N trigger words: see the sheet" link: no more duplicates.

## v0.6.1 (9 Nov 2026)
- New models show up faster: SV checks the folders every 3 s, and a model appears as soon as Windows has finished copying it, instead of waiting one more round.

## v0.6.0 (9 Nov 2026)
- **Automatic new models**: a LoRA, checkpoint or embedding added to `models` shows up by itself once copied, and goes through the Civitai Fetch automatically. A message says what was found.
- **Badges** on model cards: "No info" (never fetched) and "Not found on Civitai".
- **Trigger words at the top** of an image's viewer, above the positive prompt, with "Copy all".
- **Copy icon** on trigger words.
- **Download the original** of a Civitai example, stored in the examples folder (one subfolder per model).
- **Clean up** shows the full list of sheets that will be removed.

## v0.5.0 (9 Nov 2026)
- **Keep**: the box button in the viewer copies the image to the Collection (one subfolder per month). It stays in SeedVault even if you delete it from `output`. **Kept** filter in the images toolbar.
- **Delete** an image or a model: trash button or the **Del** key. The file goes to the Windows Recycle Bin, after confirmation. A model goes with its side files (`.metadata.json`, preview).
- **Multiple selection**: hold the mouse button and drag a box. Ctrl+click, Shift+click and Ctrl+A work too, and Esc clears it. A bar then offers Keep, Favourites, Fetch and Delete.
- **Clean up** (sidebar): removes from `data` the thumbnails, sheets and favourites of files deleted from Explorer. A summary shows first.
- A model moved to another subfolder keeps its sheet and its star.

## v0.4.5 (8 Nov 2026)
- Fix: the open window and the pinned shortcut share the same Windows ID, so the taskbar shows a single SeedVault icon.

## v0.4.2 (8 Nov 2026)
- New logo: a seed with a lock.
- The logo shows in the app, on the splash screen, on the window and in the taskbar.
- `CREER_RACCOURCI.bat` creates a desktop shortcut with the icon.

## v0.4.1 (8 Nov 2026)
- The app is now called **SeedVault** (formerly Galerie).
- A button opens each section's folder in Windows Explorer.

## v0.4.0 (8 Nov 2026)
- **Civitai Fetch**: gets a model's info (trigger words, tags, examples, preview), one at a time or for a whole section.
- **Resources used** in Civitai examples: checkpoint and LoRAs, with a Civitai link and an "Installed" mark.
- **Video** previews and examples.
- **Favourites** for images (F key) and models, with a filter.
- New images in `output` show up by themselves.

## v0.3.0 (8 Nov 2026)
- New design: vertical bar on the left, portrait tiles.
- Prompts and parameters copied in one click.
- **Civitai examples** in a model sheet: parameters, prompts and thumbnails.

## v0.2.0 (7 Nov 2026)
- **LoRAs**, **Checkpoints** and **Embeddings** tabs, with previews and trigger words.
- Import of LoRA Manager sheets.
- Prompt search, filters by model and by LoRA.

## v0.1.1 (7 Nov 2026)
- Reads A1111, Forge and Civitai images.

## v0.1.0 (7 Nov 2026)
- First version: grid of the `output` images and a viewer with the generation info.
