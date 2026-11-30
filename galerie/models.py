"""Bibliothèque des modèles : LoRAs, checkpoints (+ diffusion_models), embeddings.

Les dossiers models de ComfyUI sont lus en lecture seule : SeedVault n'y touche
que sur demande (Supprimer, Télécharger, et depuis la v1.1 Ranger / Ressortir).
Réserve (v1.1) : un dossier hors de ComfyUI (par défaut sur le HDD) où l'on
range les LoRAs et checkpoints peu utilisés. ComfyUI ne les voit plus ; SV, si.
Leurs clés ont « @reserve » comme nom de racine.
Sources d'information, par ordre de priorité :
  1. Fetch Civitai (empreinte SHA256 -> API Civitai)
  2. Fiches de LoRA Manager (« nom.metadata.json » + aperçu image ou vidéo),
     COPIÉES dans data/ : on peut ensuite supprimer ces fichiers.
  3. En-tête du .safetensors (tags d'entraînement)
Données de SeedVault :
    data/modeles.json   infos utiles par modèle
    data/previews/      aperçus (images ou vidéos)
"""
import hashlib
import json
import os
import posixpath
import re
import shutil
import struct
import threading
import time
import types
import urllib.parse
from collections import Counter, defaultdict

from . import civitai
from .comfy_meta import safe_number
from .config import load_json

MODEL_EXT = {".safetensors", ".ckpt", ".pt", ".pth", ".bin", ".gguf", ".sft"}
PREVIEW_EXT = (".webp", ".png", ".jpg", ".jpeg", ".gif",
               ".preview.webp", ".preview.png", ".preview.jpg", ".preview.jpeg",
               ".mp4", ".webm", ".preview.mp4", ".preview.webm")
VIDEO_EXT = (".mp4", ".webm")
ANNEX_SUFFIXES = {".metadata.json", ".civitai.info"} | set(PREVIEW_EXT)
SKIP_DIRS = {"recipes"}         # recettes LoRA Manager : des images, pas des modèles
CATEGORIES = ("loras", "checkpoints", "embeddings")
RESERVE = "@reserve"                            # nom de racine des modèles rangés (v1.1)
RESERVE_CATS = ("loras", "checkpoints")         # pas d'embeddings dans la Réserve
# v2 : exemples Civitai. v3 : aperçus vidéo, ressources des exemples, favori LoRA Manager.
# v4 : réimport voulu en v0.8.0 (le niveau NSFW qu'il ajoutait a été retiré en v0.8.1).
SCHEMA = 4


def _stem(name):
    base = posixpath.basename(name.replace("\\", "/"))
    root, ext = os.path.splitext(base)
    return root if ext.lower() in MODEL_EXT else base


def read_safetensors_header(path):
    """Métadonnées de l'en-tête d'un .safetensors (sans lire les poids)."""
    try:
        with open(path, "rb") as f:
            n = struct.unpack("<Q", f.read(8))[0]
            if n <= 0 or n > 10_000_000:        # un vrai en-tête fait quelques Ko à quelques Mo
                return {}
            header = json.loads(f.read(n))
        return header.get("__metadata__") or {}
    except Exception:  # noqa: BLE001
        return {}


def header_info(meta, filename=None):
    """Infos utiles de l'en-tête : tags d'entraînement (kohya), base, trigger.
    v1.2.2 : `filename` sert de secours pour la famille de base (LoRAs Civitai)."""
    out = {}
    freq = meta.get("ss_tag_frequency")
    if isinstance(freq, str):
        try:
            freq = json.loads(freq)
        except ValueError:
            freq = None
    if isinstance(freq, dict):
        total = Counter()
        for tags in freq.values():
            if isinstance(tags, dict):
                for tag, n in tags.items():
                    if isinstance(n, (int, float)):
                        total[tag.strip()] += n
        out["training_tags"] = [t for t, _ in total.most_common(30) if t]
    trig = meta.get("modelspec.trigger_phrase")
    if trig:
        out["trained_words"] = [trig]
    else:
        guessed = _trigger_from_dirs(meta, freq if isinstance(freq, dict) else None)
        if guessed:
            out["trained_words"] = guessed
    base = meta.get("ss_base_model_version") or meta.get("modelspec.architecture")
    if base:
        out["base_model"] = _family_base(base, meta.get("ss_sd_model_name"),
                                         (meta.get("ss_output_name"), meta.get("modelspec.title"), filename))
    title = meta.get("modelspec.title") or meta.get("ss_output_name")
    if title:
        out["model_name"] = title
    return out


# v1.2 : trigger et famille de base déduits de l'en-tête kohya, pour les LoRAs
# entraînées chez soi (pas sur Civitai).
_GENERIC_DIRS = {"img", "image", "images", "train", "training", "dataset", "data", "pics"}
_FAMILIES = (("noob", "NoobAI"), ("illustrious", "Illustrious"), ("wai", "Illustrious"),
             ("ilxl", "Illustrious"), ("pony", "Pony"))
# v1.3.1 : identifiants Civitai (modèle ou version) des bases d'entraînement connues.
_CIVITAI_IDS = {"827184": "Illustrious",   # WAI-NSFW-illustrious-SDXL (toutes versions)
                "2883731": "Illustrious",  # WAI v17
                "795765": "Illustrious",   # Illustrious-XL
                "889818": "Illustrious"}   # Illustrious-XL v0.1 (base par défaut du trainer)
_NAME_FAMILIES = {"illustrious": "Illustrious", "illustriousxl": "Illustrious", "ilxl": "Illustrious",
                  "noob": "NoobAI", "noobai": "NoobAI", "noobaixl": "NoobAI", "pony": "Pony", "ponyxl": "Pony"}


def _json_field(meta, name):
    v = meta.get(name)
    if isinstance(v, str):
        try:
            v = json.loads(v)
        except ValueError:
            return None
    return v


def _trigger_from_dirs(meta, freq):
    """Trigger d'une LoRA kohya : le nom du dossier d'images « N_trigger »
    (convention kohya, celle d'entrainer.sh). Gardé seulement s'il figure dans
    les légendes de ce dossier, quand kohya les a relevées."""
    dirs = []
    dd = _json_field(meta, "ss_dataset_dirs")
    if isinstance(dd, dict):
        dirs += list(dd)
    ds = _json_field(meta, "ss_datasets")
    if isinstance(ds, list):
        for d in ds:
            for sub in (d or {}).get("subsets") or []:
                img = (sub or {}).get("image_dir")
                if img:
                    dirs.append(posixpath.basename(str(img).replace("\\", "/").rstrip("/")))
    out = []
    for d in dirs:
        m = re.match(r"^\d+_(.+)$", d)
        name = (m.group(1) if m else "").strip()
        if not name or name.lower() in _GENERIC_DIRS or name in out:
            continue
        tags = (freq or {}).get(d)
        if isinstance(tags, dict) and tags:
            if name.lower() not in {str(t).strip().lower() for t in tags}:
                continue
        out.append(name)
    return out[:3]


def _family_base(base, model_name, fallbacks=()):
    """« sdxl_base_v1-0 » écrit par kohya pour tout SDXL : on affiche la famille
    du modèle d'entraînement (Illustrious, NoobAI, Pony) quand son nom la donne.
    v1.2.2 : sinon (entraînement Civitai), le nom de la LoRA elle-même
    (ss_output_name, modelspec.title, nom du fichier), ex. « x-illustrious-epoch-08 »."""
    low = str(base).lower()
    if "sdxl" not in low and not low.startswith("stable-diffusion-xl"):
        return base
    name = posixpath.basename(str(model_name or "").replace("\\", "/")).lower()
    for word, family in _FAMILIES:
        if word in name:
            return family
    # v1.3.1 : LoRA entraînée sur Civitai -> le modèle de base est un identifiant
    # (« urn:air:sdxl:checkpoint:civitai:827184@2883731… » ou « 889818.safetensors »).
    m = re.search(r"civitai:(\d+)@(\d+)", str(model_name or ""))
    ids = {m.group(1), m.group(2)} if m else set()
    m = re.match(r"^(\d+)(?:\.[a-z0-9]+)?$", name)
    if m:
        ids.add(m.group(1))
    for i in ids:
        if i in _CIVITAI_IDS:
            return _CIVITAI_IDS[i]
    for raw in fallbacks:   # mots entiers : « ponytail » ou « kawaii » ne comptent pas
        words = re.split(r"[^a-z0-9]+", posixpath.basename(str(raw or "").replace("\\", "/")).lower())
        for w in words:
            if w in _NAME_FAMILIES:
                return _NAME_FAMILIES[w]
    return base


# -- images d'exemple Civitai --------------------------------------------------
EXAMPLE_META = {          # clé Civitai -> clé SeedVault
    "prompt": "prompt", "negativePrompt": "negative", "seed": "seed",
    "steps": "steps", "sampler": "sampler", "scheduler": "scheduler",
    "cfgScale": "cfg", "clipSkip": "clip_skip", "Model": "model",
    "denoise": "denoise", "Denoising strength": "denoise",
}


def example_resources(meta):
    """Ressources utilisées par une image d'exemple (checkpoint, LoRAs…).
    Chaque entrée a un id de version Civitai (« vid ») ou une empreinte (« hash »)
    pour retrouver son nom et son lien plus tard."""
    out, seen = [], set()

    def add(r):
        k = r.get("vid") or r.get("hash") or r.get("name")
        if k and k not in seen:
            seen.add(k)
            out.append(r)

    air = civitai.RE_AIR.search(str(meta.get("Model") or ""))
    if air:
        add({"vid": int(air.group(3)), "model_id": int(air.group(2)), "type": air.group(1)})
    cres = [r for r in meta.get("civitaiResources") or [] if isinstance(r, dict) and r.get("modelVersionId")]
    if cres:
        for r in cres:
            add({"vid": r["modelVersionId"], "type": r.get("type"), "weight": r.get("weight"),
                 "version": r.get("modelVersionName")})
        return out
    hashes = {str(k).lower(): v for k, v in (meta.get("hashes") or {}).items()} \
        if isinstance(meta.get("hashes"), dict) else {}
    for r in meta.get("resources") or []:
        if not isinstance(r, dict) or not r.get("name"):
            continue
        rtype = (r.get("type") or "").lower()
        h = r.get("hash") or hashes.get(f"{rtype}:{r['name']}".lower()) \
            or (hashes.get("model") if rtype in ("model", "checkpoint") else None)
        add({"hash": h, "name": r["name"], "type": rtype or None, "weight": r.get("weight")})
    return out


def civitai_examples(images, source="version"):
    """Images d'exemple du créateur, avec les paramètres utiles.
    source : "version" (fiche de la version) ou "gallery" (galerie du créateur)."""
    out = []
    for im in images or []:
        if not isinstance(im, dict) or not im.get("url"):
            continue
        meta = im.get("meta") if isinstance(im.get("meta"), dict) else {}
        kind = im.get("type") or ("video" if im["url"].split("?")[0].lower().endswith((".mp4", ".webm")) else "image")
        ex = {"url": im["url"], "type": kind,
              "width": im.get("width"), "height": im.get("height"),
              "source": source, "image_id": _image_number(im)}
        for src, dst in EXAMPLE_META.items():
            if meta.get(src) not in (None, ""):
                ex.setdefault(dst, meta[src])
        if str(ex.get("model", "")).startswith("urn:air:"):
            ex.pop("model")             # remplacé par la liste des ressources
        size = meta.get("Size")
        if not size and meta.get("width") and meta.get("height"):
            size = f"{meta['width']}x{meta['height']}"
        if not size and im.get("width") and im.get("height"):
            size = f"{im['width']}x{im['height']}"
        ex["size"] = size
        res = example_resources(meta)
        if res:
            ex["resources"] = res
        out.append(ex)
    return out


MAX_EXAMPLES = 60


def full_examples(v, creator, api_key=None):
    """Exemples d'une version : ceux que renvoie la version (une dizaine au plus),
    complétés par toute la galerie du créateur pour cette version
    (GET /images?modelVersionId=…&username=…). Renvoie (exemples, erreur ou None).

    La galerie est demandée SANS clé API : la route est publique, et une clé
    limitée à « Models » (sans « Media & Posts ») s'y fait refuser. La clé
    ne sert qu'en second essai."""
    examples = civitai_examples(v.get("images"))
    if not creator or not v.get("id"):
        return examples, None
    # withMeta=true : sans lui, Civitai renvoie meta = null (pas de prompt ni de réglages)
    path = (f"/images?modelVersionId={int(v['id'])}"
            f"&username={urllib.parse.quote(creator)}&limit=100&withMeta=true")
    r, error = None, None
    for key in ((None, api_key) if api_key else (None,)):
        try:
            r = civitai.get_json(path, key, timeout=45)
            error = None
            break
        except civitai.CivitaiError as e:
            error = str(e)
    if r is None:
        print(f"[Fetch] galerie Civitai non lue pour la version {v.get('id')} : {error}")
        return examples, error
    seen = {_image_id(e["url"]) for e in examples}
    added = 0
    for e in civitai_examples((r or {}).get("items"), source="gallery"):
        if _image_id(e["url"]) not in seen:
            seen.add(_image_id(e["url"]))
            examples.append(e)
            added += 1
    print(f"[Fetch] version {v.get('id')} : {len(examples) - added} exemples de la version "
          f"+ {added} de la galerie du créateur")
    return examples[:MAX_EXAMPLES], None


def _example_thumb(info):
    """Aperçu de secours : la première image d'exemple, chargée directement depuis
    Civitai par la page (comme dans la fiche) quand l'aperçu n'a pas pu être
    téléchargé."""
    for e in info.get("examples") or []:
        if e.get("type") == "image" and e.get("url"):
            return civitai.sized(e["url"], 450)
    return None


def _image_id(url):
    """Identifiant d'une image du CDN Civitai. Une même image a deux écritures
    d'adresse selon la route de l'API :
        …/xG1nkqKTMzGDvpLrqFT7WA/<uuid>/width=832/76769111.jpeg
        …/xG1nkqKTMzGDvpLrqFT7WA/<uuid>/original=true/<uuid>.jpeg
    Le <uuid> (2e élément du chemin) est commun aux deux : c'est lui qui compte."""
    parts = [p for p in urllib.parse.urlparse(url).path.split("/") if p]
    if len(parts) >= 2 and len(parts[1]) >= 32:
        return parts[1]
    return os.path.splitext(parts[-1] if parts else url)[0]


def _image_number(im):
    """Numéro de l'image sur Civitai (pour le lien civitai.com/images/<numéro>)."""
    if isinstance(im.get("id"), int):
        return im["id"]
    stem = os.path.splitext(urllib.parse.urlparse(im.get("url", "")).path.rsplit("/", 1)[-1])[0]
    return int(stem) if stem.isdigit() else None


def dedupe_examples(examples):
    """Retire les exemples en double (fiches enregistrées avant la v0.8.5)."""
    seen, out = set(), []
    for e in examples or []:
        k = _image_id(e.get("url", ""))
        if k not in seen:
            seen.add(k)
            out.append(e)
    return out


def lora_manager_info(sidecar):
    """Ne garde que ce qui sert dans un .metadata.json de LoRA Manager."""
    with open(sidecar, encoding="utf-8") as f:
        d = json.load(f)
    c = d.get("civitai") or {}
    words = [w.strip() for w in (c.get("trainedWords") or []) if isinstance(w, str) and w.strip()]
    return {
        "model_name": d.get("model_name"),
        "version_name": c.get("name"),
        "base_model": d.get("base_model") or c.get("baseModel"),
        "sha256": d.get("sha256"),
        "tags": d.get("tags") or [],
        "trained_words": words,
        "civitai_url": civitai.model_url(c.get("modelId"), c.get("id")),
        "civitai_version_id": c.get("id"),
        "civitai_model_id": c.get("modelId"),
        "creator": (c.get("creator") or {}).get("username"),
        "notes": d.get("notes") or "",
        "examples": civitai_examples(c.get("images")),
        "lm_favorite": bool(d.get("favorite")),
        "source": "LoRA Manager",
        "schema": SCHEMA,
    }


def version_info(v, model=None):
    """Fiche SeedVault à partir des réponses de l'API Civitai."""
    model = model or {}
    tags = [t if isinstance(t, str) else (t or {}).get("name") for t in model.get("tags") or []]
    creator = model.get("creator") or v.get("creator") or {}
    return {
        "model_name": (v.get("model") or {}).get("name") or model.get("name"),
        "version_name": v.get("name"),
        "base_model": v.get("baseModel"),
        "tags": [t for t in tags if t],
        "trained_words": [w.strip() for w in v.get("trainedWords") or [] if isinstance(w, str) and w.strip()],
        "civitai_url": civitai.model_url(v.get("modelId"), v.get("id")),
        "civitai_version_id": v.get("id"),
        "civitai_model_id": v.get("modelId"),
        "creator": creator.get("username") if isinstance(creator, dict) else None,
        "examples": civitai_examples(v.get("images")),
        "source": "Civitai",
        "schema": SCHEMA,
    }


class ModelLibrary:
    def __init__(self, roots_by_cat, data_dir, reserve_dir=None):
        self.roots = {cat: [os.path.abspath(p) for p in roots_by_cat.get(cat, [])]
                      for cat in CATEGORIES}
        self.reserve_dir = os.path.abspath(reserve_dir) if reserve_dir else None
        self.store_path = os.path.join(data_dir, "modeles.json")
        # Mini-registre (v0.7) : nom et trigger words des modèles supprimés,
        # pour que les images faites avec gardent leurs trigger words.
        self.registry_path = os.path.join(data_dir, "registre.json")
        self.registry = load_json(self.registry_path, {})     # v1.3.3 : fichier abîmé copié avant d'être écrasé
        self.preview_dir = os.path.join(data_dir, "previews")
        os.makedirs(self.preview_dir, exist_ok=True)
        self.store = self._load_store()
        self.items = {cat: [] for cat in CATEGORIES}
        self.by_key = {}
        self._index = {cat: {} for cat in CATEGORIES}   # nom -> clé
        self.errors = []
        self.imported = 0
        self.new_favorites = []         # favoris trouvés dans les fiches LoRA Manager
        self.moved = {}                 # ancienne clé -> nouvelle (modèle déplacé)
        self._header_cache = {}
        self._lock = threading.RLock()

    # -- stockage -----------------------------------------------------------
    def _load_store(self):
        return load_json(self.store_path, {})

    def _save_store(self):
        with self._lock:
            tmp = self.store_path + ".tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(self.store, f, ensure_ascii=False, indent=1)
            os.replace(tmp, self.store_path)

    def _preview_base(self, key):
        return os.path.join(self.preview_dir, hashlib.sha1(key.encode("utf-8")).hexdigest()[:20])

    def _download_preview(self, key, info, api_key=None):
        """Aperçu d'un modèle : la première image des exemples qui se télécharge
        (petite taille, puis l'original), sinon la première vidéo. Une erreur
        n'est plus avalée en silence : elle va dans le journal et dans la fiche
        (preview_error). Renvoie True si un aperçu a été enregistré."""
        examples = info.get("examples") or []
        cands = [e for e in examples if e.get("type") == "image"][:4] or \
            [e for e in examples if e.get("type") == "video"][:1]
        errors = []
        for e in cands:
            urls = [civitai.sized(e["url"], 450), e["url"]] if e["type"] == "image" else [e["url"]]
            for url in dict.fromkeys(urls):
                try:
                    path = civitai.download_media(url, self._preview_base(key), api_key)
                except civitai.Offline as err:
                    errors.append(str(err))
                    break
                except civitai.CivitaiError as err:
                    errors.append(str(err))
                    continue
                self._set_preview(info, path)
                info.pop("preview_error", None)
                return True
            if errors and errors[-1].startswith("Téléchargement impossible"):
                break                   # pas de réseau : inutile d'essayer les autres
        if errors:
            info["preview_error"] = errors[0]
            print(f"[Fetch] aperçu non téléchargé pour {key} : {errors[0]}")
        return False

    def _set_preview(self, info, path):
        """Enregistre un nouvel aperçu et supprime l'ancien s'il avait une autre extension."""
        old = info.get("preview")
        info["preview"] = os.path.basename(path)
        if old and old != info["preview"]:
            try:
                os.remove(os.path.join(self.preview_dir, old))
            except OSError:
                pass

    # -- Réserve (v1.1) -------------------------------------------------------
    def reserve_root(self, cat):
        """Dossier de la Réserve pour cette catégorie, ou None."""
        if not self.reserve_dir or cat not in RESERVE_CATS:
            return None
        return os.path.join(self.reserve_dir, cat)

    def reserve_reachable(self):
        """Faux si le disque de la Réserve est débranché : ni le dossier, ni son
        dossier parent n'existent. (Le dossier seul manquant = Réserve vide.)"""
        if not self.reserve_dir:
            return False
        return os.path.isdir(self.reserve_dir) or os.path.isdir(os.path.dirname(self.reserve_dir))

    def all_roots(self, cat):
        """(dossier, nom de racine, rangé ?) : les dossiers ComfyUI puis la Réserve."""
        out = [(r, os.path.basename(r.rstrip("\\/")), False) for r in self.roots.get(cat, [])]
        rr = self.reserve_root(cat)
        if rr:
            out.append((rr, RESERVE, True))
        return out

    def stored_key(self, cat, rel):
        return f"{cat}|{RESERVE}|{rel}"

    def rekey(self, old, new, origin=None):
        """Un modèle rangé ou ressorti change de clé : sa fiche le suit (infos
        Civitai, exemples, aperçu, mises à jour). origin : d'où il vient (Ranger),
        None pour Ressortir."""
        with self._lock:
            info = self.store.pop(old, None) or {}
            if origin is None:
                info.pop("stored_from", None)
            else:
                info["stored_from"] = origin
            self.store[new] = info
        self._save_store()

    def _offline_items(self, cat):
        """Modèles rangés dont le disque est débranché : affichés « Réserve
        introuvable » au lieu de disparaître."""
        out = []
        prefix = f"{cat}|{RESERVE}|"
        rr = self.reserve_root(cat)
        for key, info in list(self.store.items()):
            if not key.startswith(prefix):
                continue
            rel = key[len(prefix):]
            size, mtime = (info.get("sha_for") or [0, 0])[:2]
            st = types.SimpleNamespace(st_size=size or 0, st_mtime=mtime or 0)
            fn = posixpath.basename(rel)
            out.append(self._item(key, cat, fn, rel, posixpath.dirname(rel), _stem(fn),
                                  os.path.join(rr or "", *rel.split("/")), st, stored=True, offline=True))
        return out

    # -- scan ---------------------------------------------------------------
    def scan(self):
        found = []                      # (clé, catégorie, nom, chemin relatif, dossier, nom sans ext., chemin, stat, dossier réel, fichiers voisins)
        errors, changed, imported = [], False, 0
        offline = {cat: [] for cat in CATEGORIES}
        for cat in CATEGORIES:
            multi = len(self.roots[cat]) > 1
            for root, root_name, stored in self.all_roots(cat):
                if not os.path.isdir(root):
                    if not stored:
                        errors.append(f"Dossier introuvable : {root}")
                    elif not self.reserve_reachable():
                        offline[cat] = self._offline_items(cat)
                    continue
                for dirpath, dirnames, filenames in os.walk(root):
                    dirnames[:] = sorted(d for d in dirnames
                                         if not d.startswith(".") and d.lower() not in SKIP_DIRS)
                    names = set(filenames)
                    for fn in filenames:
                        stem, ext = os.path.splitext(fn)
                        if ext.lower() not in MODEL_EXT:
                            continue
                        full = os.path.join(dirpath, fn)
                        try:
                            st = os.stat(full)
                        except OSError:
                            continue
                        rel = os.path.relpath(full, root).replace(os.sep, "/")
                        folder = posixpath.dirname(rel)
                        if multi and not stored:
                            folder = posixpath.join(root_name, folder) if folder else root_name
                        found.append((f"{cat}|{root_name}|{rel}", cat, fn, rel, folder, stem,
                                      full, st, dirpath, names, stored))
        if self._follow_moves(found):
            changed = True
        items = {cat: [] for cat in CATEGORIES}
        for key, cat, fn, rel, folder, stem, full, st, dirpath, names, stored in found:
            if self._import_sidecar(key, dirpath, stem, names):
                changed = True
                imported += 1
            items[cat].append(self._item(key, cat, fn, rel, folder, stem, full, st, stored=stored))
        for cat in CATEGORIES:
            items[cat].extend(offline[cat])
        if changed:
            self._save_store()
        for cat in CATEGORIES:
            items[cat].sort(key=lambda i: i["name"].lower())
        index = {cat: {} for cat in CATEGORIES}
        for cat in CATEGORIES:
            for it in items[cat]:
                index[cat].setdefault(it["rel"].lower(), it["key"])
                index[cat].setdefault(it["stem"].lower(), it["key"])
        with self._lock:
            self.items = items
            self.by_key = {it["key"]: it for cat in CATEGORIES for it in items[cat]}
            self._index = index
            self.errors = errors
            self.imported = imported

    # -- modèles déplacés ou disparus ----------------------------------------
    def root_available(self, key):
        """Vrai si le dossier racine de cette clé existe : sinon, un modèle
        « disparu » est peut-être seulement sur un disque débranché."""
        cat, root_name = key.split("|", 2)[:2]
        if root_name == RESERVE:
            return self.reserve_reachable()
        return any(os.path.basename(r.rstrip("\\/")) == root_name and os.path.isdir(r)
                   for r in self.roots.get(cat, []))

    def _follow_moves(self, found):
        """Un modèle déplacé dans un autre sous-dossier garde sa fiche (trigger
        words, aperçu, empreinte) : même catégorie, même nom de fichier, même
        taille si on la connaît. Renvoie vrai si une fiche a changé de clé."""
        present = {f[0] for f in found}
        orphans = defaultdict(list)     # (catégorie, nom de fichier) -> anciennes clés
        for key, info in self.store.items():
            if key not in present and self.root_available(key):
                cat, _, rel = key.split("|", 2)
                orphans[(cat, posixpath.basename(rel).lower())].append(key)
        if not orphans:
            return False
        moved = False
        for key, cat, fn, _rel, _folder, _stem, _full, st, *_ in found:
            if key in self.store:
                continue
            cands = orphans.get((cat, fn.lower()))
            if not cands:
                continue
            sized = [k for k in cands if (self.store[k].get("sha_for") or [None])[0] == st.st_size]
            # v1.3.3 : si la taille de l'ancien fichier est connue et différente, c'est un autre
            # modèle de même nom : il ne reprend pas la fiche. Taille inconnue : un seul candidat suffit.
            unknown = [k for k in cands if not (self.store[k].get("sha_for") or [None])[0]]
            pick = sized[0] if sized else (unknown[0] if len(unknown) == 1 and len(cands) == 1 else None)
            if not pick:
                continue
            cands.remove(pick)
            with self._lock:
                self.store[key] = self.store.pop(pick)
            self.moved[pick] = key
            moved = True
        return moved

    def annexes(self, key):
        """Fichiers posés à côté du modèle par LoRA Manager ou d'autres outils
        (.metadata.json, aperçus…). Ils partent avec lui à la Corbeille."""
        it = self.by_key.get(key)
        if not it:
            return []
        folder = os.path.dirname(it["full"])
        stem = os.path.splitext(it["file"])[0]
        try:
            names = os.listdir(folder)
        except OSError:
            return []
        return [os.path.join(folder, fn) for fn in sorted(names)
                if fn != it["file"] and fn.startswith(stem)
                and fn[len(stem):].lower() in ANNEX_SUFFIXES]

    def remember(self, keys):
        """Note dans le registre le nom et les trigger words des modèles qui
        vont disparaître (Supprimer, Nettoyer, mise à jour)."""
        changed = False
        for key in keys:
            info = self.store.get(key) or {}
            words = info.get("user_words") or info.get("trained_words") or []
            if not words:
                continue
            rel = key.split("|", 2)[2]
            self.registry[_stem(rel).lower()] = {
                "name": info.get("model_name") or _stem(rel), "file": posixpath.basename(rel),
                "cat": key.split("|")[0], "trained_words": words, "deleted_at": time.time()}
            changed = True
        if changed:
            tmp = self.registry_path + ".tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(self.registry, f, ensure_ascii=False, indent=1)
            os.replace(tmp, self.registry_path)

    def from_registry(self, name):
        """Infos d'un modèle supprimé, d'après le nom vu dans une image."""
        if not name:
            return None
        return self.registry.get(_stem(name.replace("\\", "/")).lower())

    def forget(self, keys):
        """Retire les fiches et les aperçus de data/ (modèles supprimés).
        Leurs trigger words restent dans le registre."""
        self.remember(keys)
        with self._lock:
            for key in keys:
                info = self.store.pop(key, None)
                if info and info.get("preview"):
                    try:
                        os.remove(os.path.join(self.preview_dir, info["preview"]))
                    except OSError:
                        pass
        self._save_store()

    def _header(self, key, fn, full, st):
        """Infos de l'en-tête d'un .safetensors, gardées tant que le fichier ne change pas."""
        if not fn.lower().endswith(".safetensors"):
            return {}
        ck = (key, st.st_mtime, st.st_size)
        if ck not in self._header_cache:
            self._header_cache[ck] = header_info(read_safetensors_header(full), fn)
        return self._header_cache[ck]

    def _item(self, key, cat, fn, rel, folder, stem, full, st, stored=False, offline=False):
        info = self.store.get(key, {})
        preview = info.get("preview") or ""
        origin = info.get("stored_from") or {}
        hdr = {} if (info.get("source") or offline) else self._header(key, fn, full, st)
        return {
            "stored": stored, "offline": offline,
            "origin": origin.get("label") if stored else None,
            "key": key, "cat": cat, "file": fn, "rel": rel,
            "folder": folder, "stem": stem, "full": full,
            "size": st.st_size, "mtime": st.st_mtime,
            "name": info.get("model_name") or stem,
            "base_model": info.get("base_model") or hdr.get("base_model"),
            "trained_words": info.get("user_words") or info.get("trained_words") or hdr.get("trained_words") or [],
            "has_preview": bool(preview),
            "ex_thumb": None if preview else _example_thumb(info),
            "preview_video": preview.lower().endswith(VIDEO_EXT),
            "pv": info.get("preview_set_at") or info.get("fetched_at") or info.get("imported_at") or 0,   # change l'URL de l'aperçu
            "civitai": info.get("source") in ("Civitai", "LoRA Manager"),
            "examples": len(info.get("examples") or []),
            "missing": bool(info.get("civitai_missing")),
            "update": info.get("update"),
        }

    def _refresh_item(self, key):
        """Met à jour une carte après un Fetch, sans relire les dossiers."""
        with self._lock:
            it = self.by_key.get(key)
            if not it:
                return
            if it.get("offline"):
                return
            new = self._item(key, it["cat"], it["file"], it["rel"], it["folder"], it["stem"],
                             it["full"], os.stat(it["full"]), stored=it.get("stored", False))
            it.update(new)

    def _import_sidecar(self, key, dirpath, stem, names):
        """Copie les infos et l'aperçu de LoRA Manager dans data/ (si plus récents)."""
        side_name = stem + ".metadata.json"
        if side_name not in names:
            return False
        sidecar = os.path.join(dirpath, side_name)
        try:
            smtime = os.path.getmtime(sidecar)
        except OSError:
            return False
        old = self.store.get(key)
        if old and old.get("source") == "Civitai":
            return False                # un Fetch Civitai est plus récent : on le garde
        if (old and old.get("sidecar_mtime", 0) >= smtime
                and old.get("schema", 1) >= SCHEMA):
            return False
        try:
            info = lora_manager_info(sidecar)
        except Exception:  # noqa: BLE001
            return False
        info["sidecar_mtime"] = smtime
        info["imported_at"] = time.time()
        info["preview"] = (old or {}).get("preview")
        if (old or {}).get("user_words"):   # v1.2.1 : le trigger saisi reste
            info["user_words"] = old["user_words"]
        custom = bool((old or {}).get("preview_custom"))
        if custom:                      # v1.2 : l'aperçu choisi reste
            info["preview_custom"] = True
            info["preview_set_at"] = old.get("preview_set_at")
        for ext in ([] if custom else PREVIEW_EXT):
            if stem + ext in names:
                src = os.path.join(dirpath, stem + ext)
                dst = self._preview_base(key) + "." + ext.rsplit(".", 1)[-1]
                try:
                    shutil.copyfile(src, dst)
                    self._set_preview(info, dst)
                except OSError:
                    pass
                break
        if info.pop("lm_favorite", False) and not (old or {}).get("lm_favorite_done"):
            self.new_favorites.append(key)
            info["lm_favorite_done"] = True
        elif old and old.get("lm_favorite_done"):
            info["lm_favorite_done"] = True
        with self._lock:
            self.store[key] = info
        return True

    # -- Fetch Civitai --------------------------------------------------------
    def needs_fetch(self, key):
        """Vrai si le modèle n'a pas encore d'infos Civitai complètes."""
        info = self.store.get(key, {})
        if info.get("civitai_missing"):
            return False
        return info.get("source") not in ("Civitai", "LoRA Manager") or not info.get("examples")

    def fetch_one(self, key, api_key=None, progress=None):
        """Récupère les infos d'un modèle sur Civitai. Renvoie "found" ou "notfound".
        Lève civitai.Offline / civitai.CivitaiError en cas de problème réseau."""
        it = self.by_key.get(key)
        if it is None:
            raise civitai.CivitaiError("Modèle inconnu")
        if it.get("offline"):
            raise civitai.CivitaiError("Réserve introuvable : rebranche le disque")
        progress = progress or (lambda step, frac=None: None)
        old = dict(self.store.get(key, {}))
        sha = old.get("sha256")
        if not sha or old.get("sha_for") not in (None, [it["size"], it["mtime"]]):
            progress("Calcul de l'empreinte", 0.0)
            sha = civitai.sha256_file(it["full"], lambda f: progress("Calcul de l'empreinte", f))
            old["sha256"], old["sha_for"] = sha, [it["size"], it["mtime"]]
        progress("Recherche sur Civitai")
        try:
            v = civitai.get_json(f"/model-versions/by-hash/{sha}", api_key)
        except civitai.NotFound:
            old.update({"civitai_missing": True, "checked_at": time.time()})
            with self._lock:
                self.store[key] = old
            self._save_store()
            self._refresh_item(key)
            return "notfound"
        model = None
        if v.get("modelId"):
            try:
                model = civitai.get_json(f"/models/{v['modelId']}", api_key)
            except civitai.CivitaiError:
                model = None            # tags et créateur facultatifs
        info = version_info(v, model)
        progress("Exemples du créateur")
        info["examples"], info["gallery_error"] = full_examples(v, info.get("creator"), api_key)
        for k in ("notes", "preview", "preview_custom", "preview_set_at", "sidecar_mtime", "user_words",
                  "lm_favorite_done", "update", "update_checked", "update_ignored"):
            if old.get(k):
                info[k] = old[k]
        info.update({"sha256": sha, "sha_for": old.get("sha_for"), "fetched_at": time.time()})

        if info["examples"] and not info.get("preview_custom"):   # v1.2 : l'aperçu choisi reste
            progress("Téléchargement de l'aperçu")
            self._download_preview(key, info, api_key)   # en cas d'échec, on garde l'ancien aperçu
        with self._lock:
            self.store[key] = info
        self._save_store()
        self._refresh_item(key)
        return "found"

    # -- consultation -------------------------------------------------------
    def list(self, cat):
        items = self.items.get(cat, [])
        public = [{k: v for k, v in it.items() if k != "full"} for it in items]
        folders = Counter(it["folder"] for it in items)
        bases = Counter(it["base_model"] or "Inconnu" for it in items)
        return {"items": public,
                "folders": [{"name": k, "count": v} for k, v in sorted(folders.items())],
                "bases": [{"name": k, "count": v} for k, v in sorted(bases.items())],
                "roots": self.roots.get(cat, []),
                "reserve": self.reserve_root(cat),
                "reserve_offline": bool(self.reserve_root(cat)) and not self.reserve_reachable(),
                "configured": bool(self.roots.get(cat)),
                "errors": [e for e in self.errors
                           if any(e.endswith(r) for r in self.roots.get(cat, []))]}

    def find(self, cat, name):
        """Clé du modèle correspondant à un nom vu dans une image."""
        if not name:
            return None
        idx = self._index.get(cat, {})
        norm = name.replace("\\", "/").lower()
        return idx.get(norm) or idx.get(_stem(norm).lower())

    def find_version(self, version_id):
        """Clé d'un modèle installé à partir de son id de version Civitai."""
        if not version_id:
            return None
        for key, info in self.store.items():
            if info.get("civitai_version_id") == version_id and key in self.by_key:
                return key
        return None

    def detail(self, key):
        it = self.by_key.get(key)
        if it is None:
            return None
        info = dict(self.store.get(key, {}))
        out = {k: v for k, v in it.items() if k != "full"}
        hidden = ("sidecar_mtime", "imported_at", "preview", "preview_set_at", "schema", "sha_for",
                  "lm_favorite_done", "fetched_at", "checked_at", "update_checked", "update_ignored")
        out.update({k: v for k, v in info.items() if k not in hidden})
        out["examples"] = [dict(e, seed=safe_number(e["seed"])) if "seed" in e else e
                           for e in dedupe_examples(info.get("examples"))]    # v1.3.3 : seeds 64 bits en texte
        out["ex_thumb"] = None if info.get("preview") else _example_thumb(info)
        out["name"] = it["name"]
        out["fetched_at"] = info.get("fetched_at")
        if out.get("civitai_url"):
            out["civitai_url"] = civitai.model_url(self.model_id(key), info.get("civitai_version_id"))
        out["annexes"] = [] if it.get("offline") else [os.path.basename(p) for p in self.annexes(key)]
        out["dir"] = os.path.dirname(it["full"])
        if info.get("stored_from"):
            out["stored_from"] = info["stored_from"]
        if not info.get("source") and not it.get("offline"):
            st = types.SimpleNamespace(st_size=it["size"], st_mtime=it["mtime"])
            for k, v in self._header(key, it["file"], it["full"], st).items():
                if not out.get(k):
                    out[k] = v
        if info.get("user_words"):        # v1.2.1 : trigger saisi à la main
            out["trained_words"] = info["user_words"]
        return out

    # -- identifiants Civitai, mises à jour, téléchargements (v0.7) ------------
    def model_id(self, key):
        info = self.store.get(key) or {}
        mid = info.get("civitai_model_id")
        if not mid and info.get("civitai_url"):
            m = re.search(r"/models/(\d+)", info["civitai_url"])
            mid = int(m.group(1)) if m else None
        return mid

    def set_update(self, key, update):
        """Enregistre le résultat de la vérification des mises à jour."""
        with self._lock:
            info = self.store.get(key)
            if info is None:
                return
            info["update"] = update
            info["update_checked"] = time.time()
        self._refresh_item(key)

    def key_for(self, cat, full):
        """Clé SeedVault d'un fichier (même s'il n'a pas encore été scanné)."""
        full = os.path.abspath(full)
        for root in self.roots.get(cat, []):
            if os.path.commonpath([root, full]) == root:
                rel = os.path.relpath(full, root).replace(os.sep, "/")
                return f"{cat}|{os.path.basename(root.rstrip(chr(92) + '/'))}|{rel}"
        return None

    def adopt(self, key, full, v, model, sha, api_key=None):
        """Fiche d'un modèle tout juste téléchargé, sans recalculer son empreinte."""
        info = version_info(v, model)
        info["examples"], info["gallery_error"] = full_examples(v, info.get("creator"), api_key)
        st = os.stat(full)
        info.update({"sha256": sha, "sha_for": [st.st_size, st.st_mtime], "fetched_at": time.time()})
        old = self.store.get(key) or {}
        if old.get("user_words"):        # v1.2.1 : le trigger saisi reste
            info["user_words"] = old["user_words"]
        if old.get("preview_custom"):   # v1.2 : l'aperçu choisi reste
            info.update({k: old[k] for k in ("preview", "preview_custom", "preview_set_at") if old.get(k)})
        else:
            self._download_preview(key, info, api_key)
        with self._lock:
            self.store[key] = info
        self._save_store()

    def by_sha(self, sha):
        """Clé d'un modèle installé ayant cette empreinte."""
        sha = (sha or "").lower()
        for key, info in self.store.items():
            if (info.get("sha256") or "").lower() == sha and key in self.by_key:
                return key
        return None

    def set_custom_preview(self, key, src):
        """v1.2 : une image de l'utilisateur devient l'aperçu du modèle. Copie dans
        data/previews ; un Fetch Civitai ne la remplace plus."""
        if key not in self.by_key:
            raise ValueError("Modèle inconnu")
        ext = os.path.splitext(src)[1].lower()
        if ext not in (".png", ".jpg", ".jpeg", ".webp", ".gif"):
            raise ValueError("Seule une image peut servir d'aperçu")
        dst = self._preview_base(key) + ext
        shutil.copyfile(src, dst)
        with self._lock:
            info = self.store.setdefault(key, {})
            self._set_preview(info, dst)
            info.pop("preview_error", None)
            info["preview_custom"] = True
            info["preview_set_at"] = time.time()
        self._save_store()
        self._refresh_item(key)

    def set_user_words(self, key, words):
        """v1.2.1 : trigger word saisi à la main (LoRAs perso, entraînées sans
        être publiées). Passe avant celui de Civitai ou de l'en-tête ; vide = retiré."""
        if key not in self.by_key:
            raise ValueError("Modèle inconnu")
        words = [w.strip() for w in words if isinstance(w, str) and w.strip()][:20]
        with self._lock:
            info = self.store.setdefault(key, {})
            if words:
                info["user_words"] = words
            else:
                info.pop("user_words", None)
        self._save_store()
        self._refresh_item(key)

    def preview_path(self, key):
        name = self.store.get(key, {}).get("preview")
        return os.path.join(self.preview_dir, name) if name else None
