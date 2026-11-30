"""Serveur web local de SeedVault (bibliothèque standard de Python).

N'écoute que sur 127.0.0.1 : aucun autre appareil ne peut s'y connecter.
"""
import json
import mimetypes
import os
import re
import shutil
import sys
import threading
import time
import traceback
import webbrowser
from collections import defaultdict
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

from . import __version__, civitai, fichiers
from .config import DATA_DIR, ROOT, load_config, load_json, save_config
from .library import VAULT, Library, ThumbError
from .models import CATEGORIES, MODEL_EXT, RESERVE_CATS, ModelLibrary

STATIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("image/avif", ".avif")
mimetypes.add_type("video/mp4", ".mp4")
mimetypes.add_type("video/webm", ".webm")
mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("image/svg+xml", ".svg")
mimetypes.add_type("image/x-icon", ".ico")
THEMES = ("violet", "nord", "midnight", "dracula")
UI_DEFAULTS = {"theme": "violet", "lang": "fr", "tile_size": 180, "info_panel": True, "models_view": "cards", "tour_done": False, "grid_view": "rows", "rail_mini": False, "nsfw": True, "last_seen_version": None}
RE_EMBEDDING = re.compile(r"embedding:\s*([^\s,()\[\]<>:]+)", re.IGNORECASE)
WATCH_EVERY = 3.0          # secondes entre deux vérifications du dossier output


def embeddings_in(meta):
    text = f"{meta.get('positive') or ''}\n{meta.get('negative') or ''}"
    return sorted(set(RE_EMBEDDING.findall(text)))


def fmt_size(n):
    for unit in ("o", "Ko", "Mo", "Go", "To"):
        if n < 1024 or unit == "To":
            return f"{n:.1f} {unit}".replace(".0 ", " ").replace(".", ",") if unit != "o" else f"{n} o"
        n /= 1024
    return f"{n} o"


def _load_json(path, default):
    return load_json(path, default)         # v1.3.3 : un fichier abîmé est copié avant d'être écrasé


def system_lang():
    """v1.4.7 : « fr » si Windows est en français, sinon « en » (l'anglais pour tout le reste du monde)."""
    try:
        if sys.platform == "win32":
            import ctypes
            langid = ctypes.windll.kernel32.GetUserDefaultUILanguage()   # langue de l'interface de Windows
            return "fr" if (langid & 0x3FF) == 0x0C else "en"            # 0x0C = français (France, Belgique…)
        import locale
        return "fr" if (locale.getlocale()[0] or "").lower().startswith("fr") else "en"
    except Exception:  # noqa: BLE001 — en cas de doute, l'anglais
        return "en"


def _save_json(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    os.replace(tmp, path)


class App:
    def __init__(self, cfg):
        self.api_key = (cfg.get("civitai_api_key") or "").strip() or None
        self.auto_fetch = bool(cfg.get("auto_fetch", True))
        self.examples_dir = (cfg.get("examples_dir") or "").strip() or None
        civitai.set_host(cfg.get("civitai_host") or "civitai.com")
        os.makedirs(DATA_DIR, exist_ok=True)
        self.library = Library(cfg["output_dir"], os.path.join(DATA_DIR, "thumbs"), cfg["thumb_size"],
                               vault=(cfg.get("collection_dir") or "").strip() or None)
        self.models = ModelLibrary(cfg["models"], DATA_DIR,
                                   reserve_dir=(cfg.get("reserve_dir") or "").strip() or None)
        self.usage = {}
        self.version = 0                    # augmente quand la liste des images change
        self.new_images = 0
        self._scan_lock = threading.Lock()

        self.fav_path = os.path.join(DATA_DIR, "favoris.json")
        fav = _load_json(self.fav_path, {})
        self.favs = {"images": set(fav.get("images", [])), "models": set(fav.get("models", []))}

        # Interface (v0.8) : thème, dernière version vue (Nouveautés)
        self.ui_path = os.path.join(DATA_DIR, "interface.json")
        first_run = not os.path.exists(self.ui_path)
        saved = _load_json(self.ui_path, {})
        self.ui = {k: saved.get(k, v) for k, v in UI_DEFAULTS.items()}
        if first_run:
            # v1.4.7 : tout premier lancement → la langue de Windows (français ou anglais).
            # Enregistrée tout de suite : ensuite, seul le bouton FR / EN la change.
            self.ui["lang"] = system_lang()
            _save_json(self.ui_path, self.ui)
        self.dups = {"running": False, "done": 0, "total": 0, "step": "", "groups": None,
                     "finished_at": 0}

        self.cache_path = os.path.join(DATA_DIR, "civitai_cache.json")
        self.cache = _load_json(self.cache_path, {})
        self._cache_lock = threading.Lock()
        self.offline_until = 0

        self.fetch = {"running": False, "done": 0, "total": 0, "current": "", "step": "",
                      "frac": None, "found": 0, "notfound": 0, "errors": [], "finished_at": 0,
                      "auto": False, "results": []}
        self._fetch_lock = threading.Lock()

        # Modèles déjà connus : seuls les nouveaux passent par le Fetch automatique
        self.state_path = os.path.join(DATA_DIR, "etat.json")
        etat = _load_json(self.state_path, {})
        self.known_models = set(etat.get("known_models", [])) or None
        self.last_dest = etat.get("last_dest", {})     # dernier dossier de téléchargement par catégorie
        self.updates = {"running": False, "done": 0, "total": 0, "found": 0, "error": "",
                        "finished_at": 0}
        self.dl = {"running": False, "items": []}       # téléchargements (v0.7)
        self.moves = {"running": False, "items": []}    # Ranger / Ressortir (v1.1)
        self._mv_lock = threading.Lock()
        self._dl_queue = []
        self._dl_lock = threading.Lock()
        self._resolved = {}             # versionId -> infos Civitai lues à l'analyse
        self.auto_queue = []            # clés en attente de Fetch automatique
        self.auto_log = []              # résultats récents du Fetch automatique (notifications)
        self._auto_id = 0
        self.models_added = 0           # pour la notification « nouveau modèle »

        self.rescan()
        self._signature = self._output_signature()
        self._msnap = self._msnap_applied = self._models_snapshot()
        threading.Thread(target=self._watch, daemon=True).start()

    # -- scans --------------------------------------------------------------
    def _ids(self):
        return {i["p"] for i in self.library.items}

    def rescan(self):
        with self._scan_lock:
            before = self._ids()
            self.library.scan()
            self.models.scan()
            self._apply_lm_favorites()
            self._apply_moves()
            self._note_new_models()
            self.link()
            added = len(self._ids() - before)
            self.new_images = added if before and added else 0
            self.version += 1

    def _note_new_models(self):
        """Repère les modèles apparus depuis la dernière fois (même SeedVault
        fermé) et met en file ceux qui n'ont pas d'infos (Fetch automatique)."""
        current = set(self.models.by_key)
        self.models_added = 0
        if self.known_models is None:   # premier lancement en v0.6 : rien n'est « nouveau »
            new = set()
        else:
            new = current - self.known_models
        if new:
            self.models_added = len(new)
            if self.auto_fetch:
                for key in sorted(new):
                    if self.models.needs_fetch(key) and key not in self.auto_queue:
                        self.auto_queue.append(key)
        if current != self.known_models:
            self.known_models = current
            self.save_state()

    def save_state(self):
        try:
            _save_json(self.state_path, {"known_models": sorted(self.known_models or []),
                                         "last_dest": self.last_dest})
        except OSError:
            pass

    def rescan_models(self):
        """Dossiers des modèles changés (surveillance) : relecture des modèles seuls."""
        with self._scan_lock:
            self._rescan_models_locked()

    def _rescan_models_locked(self):
        self.models.scan()
        self._apply_lm_favorites()
        self._apply_moves()
        self._note_new_models()
        self.link()
        self.new_images = 0
        self.version += 1

    def _apply_moves(self):
        """Un modèle déplacé garde son étoile."""
        if self.models.moved:
            for old, new in self.models.moved.items():
                if old in self.favs["models"]:
                    self.favs["models"].discard(old)
                    self.favs["models"].add(new)
            self.models.moved.clear()
            self.save_favs()

    def _apply_lm_favorites(self):
        if self.models.new_favorites:
            self.favs["models"].update(self.models.new_favorites)
            self.models.new_favorites.clear()
            self.save_favs()

    def link(self):
        """Pour chaque modèle : les images générées avec (plus récentes d'abord)."""
        usage = defaultdict(list)
        find = self.models.find
        for it in self.library.items:
            m = self.library.meta(it["p"])
            if not m or not m.get("has_meta"):
                continue
            keys = {find("checkpoints", m.get("model_file") or m.get("model"))}
            keys |= {find("loras", l.get("file") or l.get("name")) for l in m.get("loras") or []}
            keys |= {find("embeddings", e) for e in embeddings_in(m)}
            for key in keys - {None}:
                usage[key].append(it["p"])
        self.usage = dict(usage)

    # -- surveillance du dossier output -------------------------------------
    def _output_signature(self):
        sig = []
        for root in (self.library.root, self.library.vault):
            if not root or not os.path.isdir(root):
                sig.append((root, None))
                continue
            for dirpath, dirnames, filenames in os.walk(root):
                dirnames[:] = [d for d in dirnames if not d.startswith(".")]
                for fn in filenames:
                    try:
                        st = os.stat(os.path.join(dirpath, fn))
                    except OSError:
                        continue
                    sig.append((dirpath, fn, st.st_mtime, st.st_size))
        sig.sort(key=str)
        return hash(tuple(sig))

    def _models_snapshot(self):
        """Chemin -> (date, taille) de chaque fichier de modèle (pas les annexes)."""
        snap = {}
        for cat in CATEGORIES:
            for root, _name, _stored in self.models.all_roots(cat):     # Réserve comprise (v1.1)
                if not os.path.isdir(root):
                    continue
                for dirpath, dirnames, filenames in os.walk(root):
                    dirnames[:] = [d for d in dirnames if not d.startswith(".")]
                    for fn in filenames:
                        if os.path.splitext(fn)[1].lower() not in MODEL_EXT:
                            continue
                        full = os.path.join(dirpath, fn)
                        try:
                            st = os.stat(full)
                        except OSError:
                            continue
                        snap[full] = (st.st_mtime, st.st_size)
        return snap

    def _models_ready(self, snap):
        """Vrai si les fichiers nouveaux ou modifiés ont fini d'être copiés.
        Sous Windows, on demande au fichier s'il est encore ouvert par un autre
        programme (copie en cours) : il apparaît dès la fin de la copie.
        Ailleurs, on attend qu'il n'ait plus bougé depuis le tour précédent."""
        changed = [p for p, v in snap.items() if self._msnap_applied.get(p) != v]
        if sys.platform == "win32":
            return not any(fichiers.is_locked(p) for p in changed)
        return snap == self._msnap

    def _watch(self):
        """Relit les dossiers quand des fichiers apparaissent, changent ou disparaissent.
        Une image en cours d'écriture par ComfyUI est ignorée jusqu'au tour suivant,
        un modèle en cours de copie jusqu'à la fin de sa copie."""
        while True:
            time.sleep(WATCH_EVERY)
            try:
                sig = self._output_signature()
                if sig != self._signature or self.library.pending:
                    self._signature = sig
                    self.rescan_images()
                snap = self._models_snapshot()
                if snap != self._msnap_applied and self._models_ready(snap):
                    self._msnap_applied = snap
                    self.rescan_models()
                self._msnap = snap
                self._run_auto_fetch()
            except Exception:  # noqa: BLE001
                traceback.print_exc()

    def _run_auto_fetch(self):
        """Lance le Fetch automatique des nouveaux modèles, un par un."""
        if not self.auto_queue or self.fetch["running"]:
            return
        key = self.auto_queue[0]
        it = self.models.by_key.get(key)
        if it is None or not self.models.needs_fetch(key):
            self.auto_queue.pop(0)
            return
        self.auto_queue.pop(0)
        if fichiers.is_locked(it["full"]):
            self.auto_queue.append(key)     # encore ouvert ailleurs : on passe au suivant
            return
        self.start_fetch([key], auto=True)

    def rescan_images(self, quiet=False):
        """quiet : changement fait par SeedVault lui-même (Garder, Supprimer),
        pas de notification « nouvelle image »."""
        with self._scan_lock:
            before = set(self.library.by_path)
            ids_before = self._ids()
            self.library.scan()
            self.link()
            if set(self.library.by_path) != before or quiet:
                self.new_images = 0 if quiet else len(self._ids() - ids_before)
                self.models_added = 0
                self.version += 1

    # -- ouvrir un dossier dans l'explorateur Windows -----------------------
    def folder_paths(self, target, folder=""):
        """Chemins réels à ouvrir. Seuls les dossiers de config.json (et leurs
        sous-dossiers existants) sont acceptés."""
        if target == "images":
            vault = self.library.vault
            if vault and (folder == "Collection" or folder.startswith("Collection/")):
                folder = folder[len("Collection"):].lstrip("/")
                roots = {"": vault}
            else:
                roots = {"": self.library.root}
            multi = False
        elif target == "examples":
            path = os.path.join(self.examples_dir or "", folder) if folder else self.examples_dir
            ok = path and os.path.isdir(path) and _inside(self.examples_dir, path)
            return [path] if ok else []
        elif target in CATEGORIES:
            roots = {os.path.basename(r.rstrip("\\/")): r for r in self.models.roots[target]}
            multi = len(roots) > 1
        else:
            return []
        if not folder:
            return [r for r in roots.values() if os.path.isdir(r)]
        parts = folder.split("/")
        if multi:
            root = roots.get(parts[0])
            parts = parts[1:]
        else:
            root = next(iter(roots.values()), None)
        if not root:
            return []
        path = os.path.normpath(os.path.join(root, *parts))
        return [path] if _inside(root, path) and os.path.isdir(path) else []

    @staticmethod
    def reveal_in_explorer(path):
        """Ouvre l'explorateur Windows avec le fichier déjà sélectionné."""
        import subprocess
        if sys.platform == "win32":
            subprocess.Popen(["explorer", "/select,", os.path.normpath(path)])
        else:
            subprocess.Popen(["xdg-open", os.path.dirname(path)], stdout=subprocess.DEVNULL,
                             stderr=subprocess.DEVNULL)

    def file_of(self, kind, ident):
        """Chemin réel d'une image ou d'un modèle connu de SV (jamais un chemin libre)."""
        if kind == "model":
            it = self.models.by_key.get(ident)
            return it["full"] if it else None
        it = self.library.by_path.get(ident)
        return it["full"] if it else None

    @staticmethod
    def open_in_explorer(path):
        if hasattr(os, "startfile"):
            os.startfile(path)          # Windows : ouvre l'explorateur
        else:
            import subprocess
            subprocess.Popen(["xdg-open", path], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    # -- favoris ------------------------------------------------------------
    def save_favs(self):
        _save_json(self.fav_path, {k: sorted(v) for k, v in self.favs.items()})

    def image_ids(self, ident):
        """Les identifiants d'une image : output et Collection si elle est gardée."""
        it = self.library.by_path.get(ident)
        return [x for x in (it["p"], it.get("vp")) if x] if it else [ident]

    def save_ui(self, body):
        """Préférences d'interface : seules les clés connues, avec leur type."""
        ui = self.ui
        if body.get("theme") in THEMES:
            ui["theme"] = body["theme"]
        if body.get("lang") in ("fr", "en"):
            ui["lang"] = body["lang"]
        if isinstance(body.get("nsfw"), bool):
            ui["nsfw"] = body["nsfw"]
        if isinstance(body.get("rail_mini"), bool):
            ui["rail_mini"] = body["rail_mini"]
        if body.get("grid_view") in ("rows", "columns"):
            ui["grid_view"] = body["grid_view"]
        if isinstance(body.get("tour_done"), bool):
            ui["tour_done"] = body["tour_done"]
        if body.get("models_view") in ("cards", "list"):
            ui["models_view"] = body["models_view"]
        if isinstance(body.get("info_panel"), bool):
            ui["info_panel"] = body["info_panel"]
        if isinstance(body.get("tile_size"), int) and 90 <= body["tile_size"] <= 320:
            ui["tile_size"] = body["tile_size"]
        if body.get("last_seen_version"):
            ui["last_seen_version"] = str(body["last_seen_version"])
        _save_json(self.ui_path, ui)
        return ui

    # -- Nouveautés (v0.8) : CHANGELOG.md découpé par version -------------------
    @staticmethod
    def changelog(lang="fr"):
        name = "CHANGELOG.en.md" if lang == "en" else "CHANGELOG.md"
        if not os.path.exists(os.path.join(ROOT, name)):
            name = "CHANGELOG.md"
        try:
            with open(os.path.join(ROOT, name), encoding="utf-8") as f:
                text = f.read()
        except OSError:
            return []
        out = []
        for block in re.split(r"^## ", text, flags=re.M)[1:]:
            head, _, body = block.partition("\n")
            m = re.match(r"v?([\d.]+)\s*(?:\((.*?)\))?", head.strip())
            if m:
                out.append({"version": m.group(1), "date": m.group(2) or "", "text": body.strip()})
        return out

    # -- Doublons (v0.8) --------------------------------------------------------
    def start_duplicates(self):
        if self.dups["running"]:
            return False
        self.dups.update({"running": True, "done": 0, "total": 0, "step": "", "groups": None})
        threading.Thread(target=self._dups_run, daemon=True).start()
        return True

    def _dups_run(self):
        """Doublons : même empreinte (seuls les fichiers de même taille sont
        comparés, deux tailles différentes ne peuvent pas être identiques), ou
        même version Civitai sous deux fichiers différents."""
        st, mods = self.dups, self.models
        try:
            items = list(mods.by_key.values())
            by_size = defaultdict(list)
            for it in items:
                by_size[it["size"]].append(it)
            todo = [it for group in by_size.values() if len(group) > 1 for it in group]
            st["total"] = len(todo)
            shas = {}
            for it in todo:
                info = mods.store.get(it["key"]) or {}
                sha = info.get("sha256")
                if not sha or info.get("sha_for") not in (None, [it["size"], it["mtime"]]):
                    st["step"] = it["file"]
                    try:
                        sha = civitai.sha256_file(it["full"])
                    except OSError:
                        st["done"] += 1
                        continue
                    with mods._lock:        # gardée pour le Fetch et la prochaine fois
                        mods.store.setdefault(it["key"], {}).update(
                            {"sha256": sha, "sha_for": [it["size"], it["mtime"]]})
                shas[it["key"]] = sha.lower()
                st["done"] += 1
            mods._save_store()
            groups, seen = [], set()
            by_sha = defaultdict(list)
            for key, sha in shas.items():
                by_sha[sha].append(key)
            for keys in by_sha.values():
                if len(keys) > 1:
                    groups.append(("Fichiers identiques", keys))
                    seen.update(keys)
            by_vid = defaultdict(list)
            for it in items:
                vid = (mods.store.get(it["key"]) or {}).get("civitai_version_id")
                if vid and it["key"] not in seen:
                    by_vid[vid].append(it["key"])
            for keys in by_vid.values():
                if len(keys) > 1:
                    groups.append(("Même version Civitai", keys))
            out = []
            for reason, keys in groups:
                files = []
                for k in keys:
                    it = mods.by_key[k]
                    files.append({"key": k, "cat": it["cat"], "name": it["name"], "file": it["file"],
                                  "rel": it["rel"], "folder": it["folder"], "size": it["size"],
                                  "mtime": it["mtime"], "uses": len(self.usage.get(k, [])),
                                  "fav": k in self.favs["models"]})
                files.sort(key=lambda f: (-f["uses"], -f["fav"], f["mtime"]))
                out.append({"reason": reason, "files": files,
                            "wasted": sum(f["size"] for f in files) - max(f["size"] for f in files)})
            out.sort(key=lambda g: -g["wasted"])
            st["groups"] = out
        finally:
            st.update({"running": False, "step": "", "finished_at": time.time()})

    def is_fav_image(self, it):
        favs = self.favs["images"]
        return it["p"] in favs or it.get("vp") in favs

    def set_fav(self, kind, idents, on):
        group = self.favs["images" if kind == "image" else "models"]
        for ident in idents:
            for x in (self.image_ids(ident) if kind == "image" else [ident]):
                (group.add if on else group.discard)(x)
        self.save_favs()

    # -- Collection et Corbeille (v0.5) --------------------------------------
    def keep(self, ids):
        """« Garder » : copie les images dans la Collection."""
        lib = self.library
        err = lib.check_vault()
        if err:
            return {"error": err}
        copied, already, failed = 0, 0, []
        for ident in ids:
            it = lib.by_path.get(ident)
            src = it and lib.output_path(it)
            if not src or it.get("kept"):
                already += 1
                continue
            try:
                dst, done = fichiers.keep_copy(src, lib.vault)
            except OSError as e:
                failed.append({"name": it["name"], "error": e.strerror or str(e)})
                continue
            copied += done
            already += not done
            if self.is_fav_image(it):   # l'étoile suit l'image dans la Collection
                rel = os.path.relpath(dst, lib.vault).replace(os.sep, "/")
                self.favs["images"].add(VAULT + rel)
        self.save_favs()
        self.rescan_images(quiet=True)
        return {"copied": copied, "already": already, "failed": failed}

    def _recycle_images(self, ids, which):
        """which = "output" (Supprimer) ou "vault" (Retirer de la Collection)."""
        lib = self.library
        done, freed, failed, skipped, cancelled = 0, 0, [], 0, False
        for ident in ids:
            it = lib.by_path.get(ident)
            path = it and (lib.output_path(it) if which == "output" else lib.vault_path(it))
            if not path:
                skipped += 1
                continue
            try:
                fichiers.recycle([path])
            except fichiers.Cancelled:
                cancelled = True
                break
            except fichiers.TrashError as e:
                failed.append({"name": it["name"], "error": str(e)})
                continue
            done += 1
            freed += it["size"]
            # L'image existe-t-elle encore de l'autre côté (output ou Collection) ?
            still_there = it.get("vp") if which == "output" else it["src"] == "output"
            if still_there:
                gone_ids = [it["p"]] if which == "output" else [it["vp"]]
            else:
                gone_ids = self.image_ids(it["p"])
            if which == "output" or not still_there:
                lib.forget(it)          # son identifiant change ou disparaît
            for x in gone_ids:
                self.favs["images"].discard(x)
        self.save_favs()
        self.rescan_images(quiet=True)
        return {"done": done, "freed": freed, "failed": failed, "skipped": skipped,
                "cancelled": cancelled}

    def delete_images(self, ids):
        return self._recycle_images(ids, "output")

    def unkeep(self, ids):
        return self._recycle_images(ids, "vault")

    def delete_models(self, keys):
        mods = self.models
        done, freed, failed, cancelled, gone = 0, 0, [], False, []
        for key in keys:
            it = mods.by_key.get(key)
            if not it:
                continue
            if it.get("offline"):
                failed.append({"name": it["file"], "error": "Réserve introuvable : rebranche le disque."})
                continue
            if key in self._moving_keys():
                failed.append({"name": it["file"], "error": "Rangement ou sortie en cours."})
                continue
            try:
                fichiers.recycle([it["full"], *mods.annexes(key)])
            except fichiers.Cancelled:
                cancelled = True
                break
            except fichiers.TrashError as e:
                failed.append({"name": it["file"], "error": str(e)})
                continue
            done += 1
            freed += it["size"]
            gone.append(key)
        if gone:
            mods.forget(gone)
            for key in gone:
                self.favs["models"].discard(key)
            self.save_favs()
            with self._scan_lock:
                mods.scan()
                self.link()
                self.version += 1
        return {"done": done, "freed": freed, "failed": failed, "cancelled": cancelled}

    # -- Réglages (v0.7) ------------------------------------------------------
    PATH_KEYS = ("output_dir", "collection_dir", "examples_dir", "reserve_dir")

    def settings(self):
        cfg = load_config()
        paths = [cfg.get(k) for k in self.PATH_KEYS] + [p for v in cfg["models"].values() for p in v]
        return {"output_dir": cfg.get("output_dir") or "", "models": cfg["models"],
                "collection_dir": cfg.get("collection_dir") or "",
                "examples_dir": cfg.get("examples_dir") or "",
                "reserve_dir": cfg.get("reserve_dir") or "",
                "civitai_api_key": cfg.get("civitai_api_key") or "",
                "civitai_host": civitai.HOST, "hosts": list(civitai.HOSTS),
                "auto_fetch": self.auto_fetch,
                "exists": {p: os.path.isdir(p) for p in paths if p}}

    def save_settings(self, body):
        """Enregistre les réglages dans config.json et les applique tout de suite."""
        changes = {}
        # v1.4.6 : un chemin doit être un texte, et chaque catégorie de modèles une liste de textes
        # (avant, une liste devenait « ['…'] » et un texte était découpé en lettres dans config.json)
        for k in self.PATH_KEYS:
            if k in body:
                if body[k] is not None and not isinstance(body[k], str):
                    raise ValueError("Dossier invalide.")
                changes[k] = (body[k] or "").strip()
        if "models" in body:
            if not isinstance(body["models"], dict):
                raise ValueError("Dossiers de modèles invalides.")
            changes["models"] = {}
            for cat in CATEGORIES:
                paths = body["models"].get(cat) or []
                if not isinstance(paths, list) or not all(isinstance(p, str) for p in paths):
                    raise ValueError("Dossiers de modèles invalides.")
                changes["models"][cat] = [p.strip() for p in paths if p.strip()]
        if "civitai_api_key" in body and body["civitai_api_key"] is not None \
                and not isinstance(body["civitai_api_key"], str):
            raise ValueError("Clé API invalide.")
        if changes.get("reserve_dir"):
            # La Réserve ne doit pas être dans un dossier lu par ComfyUI (ni l'inverse)
            res = os.path.abspath(changes["reserve_dir"])
            roots = changes.get("models") or load_config()["models"]
            for p in (q for v in roots.values() for q in v):
                p = os.path.abspath(p)
                try:
                    common = os.path.commonpath([p, res])
                except ValueError:      # disques différents
                    continue
                if common in (p, res):
                    raise ValueError("La Réserve doit être en dehors des dossiers de modèles de ComfyUI "
                                     "(sinon ComfyUI verrait encore les modèles rangés).")
        if "civitai_api_key" in body:
            changes["civitai_api_key"] = str(body["civitai_api_key"] or "").strip()
        if body.get("civitai_host") in civitai.HOSTS:
            changes["civitai_host"] = body["civitai_host"]
        if "auto_fetch" in body:
            changes["auto_fetch"] = bool(body["auto_fetch"])
        cfg = save_config(changes)
        self.api_key = (cfg.get("civitai_api_key") or "").strip() or None
        self.auto_fetch = bool(cfg.get("auto_fetch", True))
        civitai.set_host(cfg.get("civitai_host"))
        self.examples_dir = (cfg.get("examples_dir") or "").strip() or None
        lib, mods = self.library, self.models
        new_roots = {cat: [os.path.abspath(p) for p in cfg["models"].get(cat, [])] for cat in CATEGORIES}
        vault = (cfg.get("collection_dir") or "").strip() or None
        reserve = (cfg.get("reserve_dir") or "").strip() or None
        reserve = os.path.abspath(reserve) if reserve else None
        moved = (os.path.abspath(cfg["output_dir"]) != lib.root or new_roots != mods.roots
                 or (os.path.abspath(vault) if vault else None) != lib.vault
                 or reserve != mods.reserve_dir)
        if moved:
            with self._scan_lock:
                lib.root = os.path.abspath(cfg["output_dir"])
                lib.vault = os.path.abspath(vault) if vault else None
                lib.vault_error = None if vault else "Aucun dossier de Collection dans les Réglages."
                mods.reserve_dir = reserve
                if new_roots != mods.roots:
                    mods.roots = new_roots
                    self.known_models = None    # nouveaux dossiers : rien n'est « nouveau »
                    self.auto_queue.clear()
            self.rescan()
            self._signature = self._output_signature()
            self._msnap = self._msnap_applied = self._models_snapshot()
        return {"rescanned": moved}

    def test_key(self, key):
        key = (key or "").strip()
        if not key:
            return {"ok": False, "message": "Aucune clé à tester."}
        try:
            me = civitai.get_json("/me", key, timeout=15)
        except civitai.Offline as e:
            return {"ok": False, "message": str(e)}
        except civitai.NotFound:
            return {"ok": False, "message": "Civitai ne permet pas de vérifier la clé pour l'instant."}
        except civitai.CivitaiError:
            return {"ok": False, "message": "Clé refusée par Civitai : vérifie-la ou crée-en une nouvelle."}
        name = me.get("username") or (me.get("user") or {}).get("username") if isinstance(me, dict) else None
        return {"ok": True, "message": f"Clé valide{f' (compte {name})' if name else ''}."}

    # -- Mises à jour des modèles (v0.7) ---------------------------------------
    def start_update_check(self, cat=None):
        mods = self.models
        groups = defaultdict(list)
        for key in mods.by_key:
            if cat and not key.startswith(cat + "|"):
                continue
            mid = mods.model_id(key)
            if mid and (mods.store.get(key) or {}).get("civitai_version_id"):
                groups[mid].append(key)
        if self.updates["running"]:
            return 0
        self.updates.update({"running": True, "done": 0, "total": len(groups), "found": 0, "error": ""})
        threading.Thread(target=self._update_run, args=(dict(groups),), daemon=True).start()
        return len(groups)

    def _update_run(self, groups):
        st, mods = self.updates, self.models
        try:
            for mid, keys in groups.items():
                try:
                    m = civitai.get_json(f"/models/{mid}", self.api_key, timeout=20)
                except civitai.NotFound:
                    m = None
                except civitai.Offline as e:
                    st["error"] = str(e)
                    break
                except civitai.CivitaiError as e:
                    st["error"] = str(e)
                    m = None
                for key in keys:
                    up = self._newer_version(mods.store.get(key) or {}, m, mid) if m else None
                    mods.set_update(key, up)
                    st["found"] += bool(up)
                st["done"] += 1
                time.sleep(0.3)             # reste poli avec l'API
            mods._save_store()
        finally:
            st.update({"running": False, "finished_at": time.time()})
            self.new_images = self.models_added = 0
            self.version += 1

    def _newer_version(self, info, m, mid):
        """Version plus récente que celle installée, pour le même modèle de base.
        Civitai liste les versions de la plus récente à la plus ancienne."""
        versions = [v for v in m.get("modelVersions") or [] if isinstance(v, dict) and v.get("id")]
        ids = [v["id"] for v in versions]
        cur = info.get("civitai_version_id")
        if cur not in ids:
            return None
        base = info.get("base_model")
        newer = [v for v in versions[:ids.index(cur)] if not base or v.get("baseModel") == base]
        if not newer or self.models.find_version(newer[0]["id"]):
            return None
        if newer[0]["id"] == info.get("update_ignored"):
            return None                 # l'utilisateur a choisi d'ignorer cette version
        v = newer[0]
        return {"vid": v["id"], "name": v.get("name"), "base": v.get("baseModel"), "model_id": mid,
                "date": (v.get("publishedAt") or v.get("createdAt") or "")[:10]}

    # -- Téléchargements (v0.7) -------------------------------------------------
    TYPE_CAT = {"lora": "loras", "locon": "loras", "dora": "loras", "lycoris": "loras",
                "checkpoint": "checkpoints", "textualinversion": "embeddings"}

    def dest_options(self, cat):
        """Dossiers où ranger un modèle : chaque dossier de la catégorie et ses sous-dossiers."""
        out = []
        for root in self.models.roots.get(cat, []):
            if not os.path.isdir(root):
                continue
            name = os.path.basename(root.rstrip("\\/"))
            out.append({"path": root, "label": name})
            try:
                subs = sorted(d for d in os.listdir(root)
                              if os.path.isdir(os.path.join(root, d)) and not d.startswith(".")
                              and d.lower() not in ("recipes",))
            except OSError:
                subs = []
            for d in subs:
                out.append({"path": os.path.join(root, d), "label": f"{name}\\{d}"})
        return out

    def _guess_dest(self, cat, opts, v, model):
        """Dossier présélectionné : Person / Style d'après les tags Civitai pour
        une LoRA, diffusion_models pour un modèle Anima, sinon le dernier utilisé."""
        def find(label_end):
            return next((o["path"] for o in opts if o["label"].lower().endswith(label_end)), None)
        tags = {(t if isinstance(t, str) else (t or {}).get("name") or "").lower()
                for t in (model or {}).get("tags") or []}
        base = (v.get("baseModel") or "").lower()
        guess = None
        if cat == "loras":
            if tags & {"character", "characters", "person", "celebrity"}:
                guess = find("\\person")
            elif tags & {"style", "artist", "art style", "artstyle"}:
                guess = find("\\style")
        elif cat == "checkpoints":
            guess = find("diffusion_models") if base.startswith("anima") else find("checkpoints")
        last = self.last_dest.get(cat)
        if not guess and any(o["path"] == last for o in opts):
            guess = last
        return guess or (opts[0]["path"] if opts else None)

    def resolve_downloads(self, urls):
        items = []
        for url in list(dict.fromkeys(u.strip() for u in urls if u.strip()))[:20]:
            item = {"url": url}
            items.append(item)
            mid, vid = civitai.parse_url(url)
            if not mid and not vid:
                item["error"] = "Ce n'est pas une adresse Civitai de modèle."
                continue
            try:
                model = civitai.get_json(f"/models/{mid}", self.api_key) if mid else None
                if not vid:
                    vid = ((model or {}).get("modelVersions") or [{}])[0].get("id")
                    if not vid:
                        raise civitai.NotFound("aucune version")
                v = civitai.get_json(f"/model-versions/{vid}", self.api_key)
                if model is None and v.get("modelId"):
                    try:
                        model = civitai.get_json(f"/models/{v['modelId']}", self.api_key)
                    except civitai.CivitaiError:
                        model = None
            except civitai.NotFound:
                item["error"] = "Modèle introuvable sur Civitai (retiré, privé, ou visible seulement sur l'autre site)."
                continue
            except civitai.CivitaiError as e:
                item["error"] = str(e)
                continue
            mtype = ((v.get("model") or {}).get("type") or (model or {}).get("type") or "").lower()
            cat = self.TYPE_CAT.get(mtype)
            files = [f for f in v.get("files") or [] if isinstance(f, dict) and f.get("downloadUrl")]
            # v1.3.3 : seulement de vrais fichiers de modèle (pas de .zip, .exe… venus de Civitai)
            ok_files = [f for f in files if os.path.splitext(os.path.basename(str(f.get("name") or "")))[1].lower() in MODEL_EXT
                        and safe_filename(os.path.basename(str(f.get("name") or "")))]
            if files and not ok_files:
                item.update({"vid": v.get("id"), "name": (v.get("model") or {}).get("name") or (model or {}).get("name"),
                             "version": v.get("name"), "base": v.get("baseModel"), "type": mtype, "cat": cat,
                             "error": "Aucun fichier de modèle (.safetensors, .ckpt, .pt…) dans cette version : téléchargement refusé."})
                continue
            files = ok_files
            f = next((f for f in files if f.get("primary")), None) \
                or next((f for f in files if f.get("type") == "Model"), None) or (files[0] if files else None)
            item.update({"vid": v.get("id"), "name": (v.get("model") or {}).get("name") or (model or {}).get("name"),
                         "version": v.get("name"), "base": v.get("baseModel"), "type": mtype, "cat": cat})
            if not cat:
                item["error"] = f"Type « {mtype or '?'} » non géré : seulement LoRA, checkpoint et embedding."
                continue
            if not f:
                item["error"] = "Aucun fichier à télécharger pour cette version."
                continue
            sha = ((f.get("hashes") or {}).get("SHA256") or "").lower()
            opts = self.dest_options(cat)
            if not opts:
                item["error"] = "Aucun dossier pour ce type de modèle : vérifie les Réglages."
                continue
            local = self.models.by_sha(sha) if sha else None
            item.update({"file": os.path.basename(f.get("name") or f"{vid}.safetensors"),
                         "size": int((f.get("sizeKB") or 0) * 1024), "sha": sha, "dests": opts,
                         "dest": self._guess_dest(cat, opts, v, model),
                         "already": self.models.by_key[local]["rel"] if local else None})
            self._resolved[item["vid"]] = {"v": v, "model": model, "file": f, "cat": cat, "sha": sha}
        return items

    def start_downloads(self, reqs):
        """reqs : [{vid, dest, replace?}]. Les téléchargements passent un par un."""
        added = 0
        with self._dl_lock:
            for r in reqs:
                info = self._resolved.get(r.get("vid"))
                if not info:
                    continue
                if not any(o["path"] == r.get("dest") for o in self.dest_options(info["cat"])):
                    continue
                if any(i["vid"] == r["vid"] and i["status"] in ("waiting", "downloading") for i in self.dl["items"]):
                    continue
                # Réessayer : l'ancienne ligne (échec, annulé) est remplacée
                self.dl["items"] = [i for i in self.dl["items"] if i["vid"] != r["vid"]]
                self.dl["items"].append({"vid": r["vid"], "name": info["v"].get("model", {}).get("name") or info["file"]["name"],
                                         "file": os.path.basename(info["file"]["name"]), "dest": r["dest"],
                                         "replace": r.get("replace") if r.get("replace") in self.models.by_key else None,
                                         "status": "waiting", "done": 0,
                                         "total": int((info["file"].get("sizeKB") or 0) * 1024),
                                         "error": "", "note": "", "cancel": False})
                added += 1
            self.dl["items"] = self.dl["items"][-30:]
            if added and not self.dl["running"]:
                self.dl["running"] = True
                threading.Thread(target=self._dl_run, daemon=True).start()
        return added

    def cancel_download(self, vid=None):
        for it in self.dl["items"]:
            if (vid is None or it["vid"] == vid) and it["status"] in ("waiting", "downloading"):
                it["cancel"] = True
                if it["status"] == "waiting":
                    it["status"] = "cancelled"

    def _dl_run(self):
        try:
            while True:
                with self._dl_lock:
                    it = next((i for i in self.dl["items"] if i["status"] == "waiting"), None)
                    if it is None:
                        self.dl["running"] = False
                        return
                    it["status"] = "downloading"
                try:
                    self._download_one(it)
                except civitai.Cancelled:
                    it["status"] = "cancelled"
                except civitai.CivitaiError as e:
                    it.update(status="error", error=str(e))
                except OSError as e:
                    it.update(status="error", error=f"Écriture impossible : {e.strerror or e}")
                except Exception as e:  # noqa: BLE001
                    traceback.print_exc()
                    it.update(status="error", error=f"{type(e).__name__} : {e}")
        finally:
            self.dl["running"] = False

    def _download_one(self, it):
        info = self._resolved[it["vid"]]
        cat, f, sha = info["cat"], info["file"], info["sha"]
        if os.path.splitext(it["file"])[1].lower() not in MODEL_EXT or not safe_filename(it["file"]):   # double contrôle
            it.update(status="error", error="Ce n'est pas un fichier de modèle : téléchargement refusé.")
            return
        target = os.path.join(it["dest"], it["file"])
        local = self.models.by_sha(sha) if sha else None
        if local:
            lit = self.models.by_key[local]
            where = "Déjà dans la Réserve (ressors-le depuis sa fiche)" if lit.get("stored") else "Déjà installé"
            it.update(status="already", note=f"{where} : {lit['rel']}")
            return
        if os.path.exists(target):
            it.update(status="error", error="Un autre fichier porte déjà ce nom dans ce dossier.")
            return
        key = self.models.key_for(cat, target)
        if self.known_models is not None and key:
            self.known_models.add(key)      # pas de Fetch automatique : la fiche est créée ici
        url = f["downloadUrl"].replace("://civitai.com/", f"://{civitai.HOST}/").replace(
            "://civitai.red/", f"://{civitai.HOST}/")

        def progress(done, total):
            it["done"], it["total"] = done, total or it["total"]
        got = civitai.download_model(url, target, self.api_key, progress,
                                     cancel=lambda: it["cancel"], expected_sha=sha or None)
        it["status"] = "fiche"
        self.models.adopt(key, target, info["v"], info["model"], got, self.api_key)
        self.last_dest[cat] = it["dest"]
        self.save_state()
        if it.get("replace"):
            self._replace_old(it, it["replace"], key)
        self.rescan_models()
        self._msnap = self._msnap_applied = self._models_snapshot()
        it["status"] = "done"
        it["key"] = key

    def _replace_old(self, it, old, new):
        """Mise à jour : l'ancienne version part à la Corbeille, son étoile passe à la nouvelle."""
        mods = self.models
        old_it = mods.by_key.get(old)
        if not old_it:
            return
        if old in self.favs["models"]:
            self.favs["models"].discard(old)
            self.favs["models"].add(new)
            self.save_favs()
        try:
            fichiers.recycle([old_it["full"], *mods.annexes(old)])
        except fichiers.TrashError as e:
            it["note"] = f"L'ancienne version n'a pas pu partir à la Corbeille : {e}"
            return
        mods.forget([old])
        it["note"] = f"Ancienne version à la Corbeille : {old_it['file']}"

    # -- Réserve de modèles : Ranger / Ressortir (v1.1) -------------------------
    def _moving_keys(self):
        return {i["key"] for i in self.moves["items"] if i["status"] in ("waiting", "moving")}

    def restore_options(self, key):
        """Où ressortir un modèle rangé : les dossiers ComfyUI de sa catégorie et
        leurs sous-dossiers, plus son dossier d'origine s'il est plus profond.
        Le dossier d'origine est présélectionné."""
        it = self.models.by_key.get(key)
        if not it or not it.get("stored"):
            return None
        opts = self.dest_options(it["cat"])
        origin = (self.models.store.get(key) or {}).get("stored_from") or {}
        odir = origin.get("dir")
        known = {os.path.normcase(o["path"]) for o in opts}
        if odir and os.path.isdir(odir) and os.path.normcase(odir) not in known:
            for root in self.models.roots.get(it["cat"], []):
                if os.path.commonpath([os.path.abspath(root), os.path.abspath(odir)]) == os.path.abspath(root):
                    opts.append({"path": odir, "label": origin.get("label") or odir})
                    break
        pick = next((o["path"] for o in opts if odir and os.path.normcase(o["path"]) == os.path.normcase(odir)), None)
        return {"dests": opts, "dest": pick or (opts[0]["path"] if opts else None),
                "origin": origin.get("label"), "name": it["name"], "file": it["file"]}

    def start_moves(self, reqs):
        """reqs : [{key, kind: "store"|"restore", dest?}]. Un par un, comme les
        téléchargements. Renvoie (nombre ajouté, erreurs immédiates)."""
        mods = self.models
        added, errors = 0, []
        with self._mv_lock:
            busy = self._moving_keys()
            for r in reqs:
                key, kind = r.get("key"), r.get("kind")
                it = mods.by_key.get(key)
                if not it or kind not in ("store", "restore") or key in busy:
                    continue
                name = it["name"]
                if it.get("offline"):
                    errors.append(f"{name} : Réserve introuvable, rebranche le disque.")
                    continue
                if kind == "store":
                    if it["cat"] not in RESERVE_CATS:
                        errors.append(f"{name} : les embeddings ne vont pas dans la Réserve.")
                        continue
                    if it.get("stored"):
                        continue
                    if not mods.reserve_dir:
                        errors.append("Aucun dossier de Réserve : indique-le dans Réglages → Bibliothèque.")
                        break
                    if not mods.reserve_reachable():
                        errors.append(f"Disque de la Réserve introuvable ({mods.reserve_dir}).")
                        break
                    dest = os.path.dirname(os.path.join(mods.reserve_root(it["cat"]), *it["rel"].split("/")))
                else:
                    if not it.get("stored"):
                        continue
                    dest = r.get("dest")
                    if dest == "origin":
                        opts = self.restore_options(key) or {}
                        dest = opts.get("dest")
                    if not dest or not any(o["path"] == dest for o in (self.restore_options(key) or {}).get("dests", [])):
                        errors.append(f"{name} : dossier d'arrivée refusé.")
                        continue
                self.moves["items"] = [i for i in self.moves["items"] if i["key"] != key]
                self.moves["items"].append({"key": key, "kind": kind, "name": name, "file": it["file"],
                                            "cat": it["cat"], "dest": dest, "status": "waiting",
                                            "done": 0, "total": it["size"], "error": "", "cancel": False})
                busy.add(key)
                added += 1
            self.moves["items"] = self.moves["items"][-30:]
            if added and not self.moves["running"]:
                self.moves["running"] = True
                threading.Thread(target=self._mv_run, daemon=True).start()
        return added, errors

    def cancel_move(self, key=None):
        for it in self.moves["items"]:
            if (key is None or it["key"] == key) and it["status"] in ("waiting", "moving"):
                it["cancel"] = True
                if it["status"] == "waiting":
                    it["status"] = "cancelled"

    def _mv_run(self):
        try:
            while True:
                with self._mv_lock:
                    it = next((i for i in self.moves["items"] if i["status"] == "waiting"), None)
                    if it is None:
                        self.moves["running"] = False
                        return
                    it["status"] = "moving"
                try:
                    self._move_one(it)
                    it["status"] = "done"
                except fichiers.MoveCancelled:
                    it["status"] = "cancelled"
                except fichiers.MoveError as e:
                    it.update(status="error", error=str(e))
                except OSError as e:
                    it.update(status="error", error=f"Opération impossible : {e.strerror or e}")
                except Exception as e:  # noqa: BLE001
                    traceback.print_exc()
                    it.update(status="error", error=f"{type(e).__name__} : {e}")
        finally:
            self.moves["running"] = False

    def _move_one(self, it):
        """Déplace un modèle (et ses fichiers annexes) vers la Réserve ou vers un
        dossier ComfyUI. Même disque : simple renommage. Autre disque : copie
        vérifiée, PUIS suppression de l'original. Sa fiche, son étoile et ses
        images suivent (changement de clé)."""
        mods, key = self.models, it["key"]
        m = mods.by_key.get(key)
        if not m:
            raise fichiers.MoveError("Modèle introuvable : il a été déplacé ou supprimé entre-temps.")
        src, cat, size = m["full"], m["cat"], m["size"]
        info = mods.store.get(key) or {}
        if it["kind"] == "store":
            target = os.path.join(mods.reserve_root(cat), *m["rel"].split("/"))
            root = next((r for r in mods.roots[cat]
                         if os.path.commonpath([os.path.abspath(r), os.path.abspath(src)]) == os.path.abspath(r)), "")
            label = os.path.relpath(os.path.dirname(src), os.path.dirname(root)) if root else os.path.dirname(src)
            origin = {"dir": os.path.dirname(src), "label": label.replace("/", "\\"), "at": time.time()}
            new_key = mods.stored_key(cat, m["rel"])
        else:
            target = os.path.join(it["dest"], m["file"])
            origin = None
            new_key = mods.key_for(cat, target)
            if not new_key:
                raise fichiers.MoveError("Dossier d'arrivée hors des dossiers de ComfyUI.")
        tdir = os.path.dirname(target)
        annexes = mods.annexes(key)
        if fichiers.is_locked(src):
            raise fichiers.MoveError(fichiers.LOCKED)
        try:
            os.makedirs(tdir, exist_ok=True)
        except OSError as e:
            raise fichiers.MoveError(f"Dossier d'arrivée impossible à créer : {e.strerror or e}") from None
        sha = (info.get("sha256") or "").lower() or None
        same = None                             # fichier identique déjà à l'arrivée ?
        if os.path.exists(target):
            identical = os.path.getsize(target) == size
            if identical:
                it["step"] = "Comparaison avec le fichier déjà présent"
                identical = fichiers.sha256_of(target) == (sha or fichiers.sha256_of(src))
            if not identical:
                raise fichiers.MoveError("Un autre fichier du même nom existe déjà à l'arrivée : rien n'a été touché.")
            same = target
        extra = sum(os.path.getsize(a) for a in annexes if os.path.exists(a))
        rename = fichiers.same_disk(src, tdir)
        if not rename and not same:
            free = shutil.disk_usage(tdir).free
            if free < size + extra + (200 << 20):
                raise fichiers.MoveError(f"Pas assez de place sur le disque d'arrivée : {fmt_size(free)} libres, "
                                         f"{fmt_size(size + extra)} nécessaires.")
        part, copied = None, []
        try:
            if not rename and not same:
                def progress(done, total):
                    it["done"], it["total"] = done, total
                part = fichiers.copy_verified(src, target, progress, lambda: it["cancel"], sha)
            if not rename:
                for a in annexes:
                    dst = os.path.join(tdir, os.path.basename(a))
                    if not os.path.exists(dst):
                        shutil.copy2(a, dst)
                        copied.append(dst)
            if it["cancel"]:
                raise fichiers.MoveCancelled("Annulé")
            # Bascule : sous le verrou des scans, pour que la surveillance ne voie
            # jamais le modèle à moitié déplacé.
            with self._scan_lock:
                if self.known_models is not None:
                    self.known_models.add(new_key)      # pas un « nouveau modèle »
                if rename:
                    try:
                        os.replace(src, target)
                    except PermissionError:
                        raise fichiers.MoveError(fichiers.LOCKED) from None
                    for a in annexes:
                        dst = os.path.join(tdir, os.path.basename(a))
                        try:
                            if not os.path.exists(dst):
                                os.replace(a, dst)
                        except OSError:
                            pass
                else:
                    if part:
                        os.replace(part, target)
                        part = None
                    try:
                        os.remove(src)
                    except OSError:
                        # Original verrouillé : on annule la copie, rien n'est perdu
                        for p in ([target] if not same else []) + copied:
                            try:
                                os.remove(p)
                            except OSError:
                                pass
                        copied = []
                        raise fichiers.MoveError(fichiers.LOCKED) from None
                    for a in annexes:
                        try:
                            os.remove(a)
                        except OSError:
                            pass
                mods.rekey(key, new_key, origin)
                if key in self.favs["models"]:
                    self.favs["models"].discard(key)
                    self.favs["models"].add(new_key)
                    self.save_favs()
                if key in self.auto_queue:
                    self.auto_queue.remove(key)
                self._rescan_models_locked()
                self._msnap = self._msnap_applied = self._models_snapshot()
            it["new_key"] = new_key
            it["done"] = it["total"] = size
        except BaseException:
            if part:
                try:
                    os.remove(part)
                except OSError:
                    pass
            for p in copied:
                try:
                    os.remove(p)
                except OSError:
                    pass
            raise

    # -- Exemples Civitai : télécharger l'original (v0.6) ---------------------
    def example_file(self, key, index):
        """Où va l'original d'un exemple Civitai : (dossier, nom sans extension,
        fichier déjà téléchargé ou None), ou un message d'erreur."""
        if not self.examples_dir:
            return "Aucun dossier d'exemples dans config.json (examples_dir)."
        it = self.models.by_key.get(key)
        examples = (self.models.store.get(key) or {}).get("examples") or []
        if it is None or not isinstance(index, int) or not 0 <= index < len(examples):
            return "Exemple inconnu"
        url = examples[index]["url"]
        name = re.sub(r'[<>:"/\\|?*\x00-\x1f]+', "_", it["name"]).strip(" .") or "Modèle"
        folder = os.path.join(self.examples_dir, name[:80])
        stem = re.sub(r"[^\w.-]+", "_", os.path.splitext(url.rstrip("/").rsplit("/", 1)[-1])[0])[:60] \
            or f"exemple_{index + 1}"
        found = None
        if os.path.isdir(folder):
            for fn in os.listdir(folder):
                if os.path.splitext(fn)[0] == stem and not fn.endswith(".part"):
                    found = os.path.join(folder, fn)
                    break
        return folder, stem, found, url

    def save_example(self, key, index):
        """Télécharge l'image ou la vidéo d'origine d'un exemple Civitai dans
        <examples_dir>/<nom du modèle>/. Seules les URLs enregistrées dans la
        fiche sont acceptées."""
        f = self.example_file(key, index)
        if isinstance(f, str):
            return {"error": f}
        folder, stem, found, url = f
        if found:
            return {"path": found, "already": True, "folder": folder}
        try:
            os.makedirs(folder, exist_ok=True)
        except OSError as e:
            return {"error": f"Dossier impossible à créer : {folder} ({e.strerror or e})"}
        try:
            path = civitai.download_media(url, os.path.join(folder, stem), self.api_key, timeout=120)
        except civitai.CivitaiError as e:
            return {"error": str(e)}
        return {"path": path, "already": False, "folder": folder}

    def delete_example(self, key, index):
        """Envoie l'original téléchargé d'un exemple à la Corbeille (v0.9.6)."""
        f = self.example_file(key, index)
        if isinstance(f, str):
            return {"error": f}
        folder, _stem, found, _url = f
        if not found:
            return {"error": "Cet exemple n'est pas téléchargé."}
        try:
            fichiers.recycle([found])
        except (fichiers.TrashError, fichiers.Cancelled) as e:
            return {"error": str(e)}
        try:
            if not os.listdir(folder):
                os.rmdir(folder)                # dossier du modèle vide : retiré
        except OSError:
            pass
        return {"ok": True, "path": found}

    # -- Nettoyer (v0.5) ------------------------------------------------------
    def clean_plan(self):
        """Ce qui, dans data/, ne correspond plus à aucun fichier."""
        lib, mods = self.library, self.models
        plan = {"thumbs": [], "fiches": [], "previews": [], "fav_images": [], "fav_models": [],
                "tmp": [], "skipped": []}
        images_ok = not lib.error and not (lib.vault and lib.vault_error)
        if lib.error:
            plan["skipped"].append("Miniatures et favoris d'images : le dossier output est introuvable.")
        elif lib.vault and lib.vault_error:
            plan["skipped"].append("Miniatures et favoris d'images : la Collection est indisponible.")
        if images_ok:
            wanted = {os.path.normcase(lib.thumb_file(i["p"], i)) for i in lib.items}
            for dirpath, _dirs, files in os.walk(lib.thumbs_dir):
                for fn in files:
                    path = os.path.join(dirpath, fn)
                    if fn.endswith(".tmp"):
                        plan["tmp"].append(path)
                    elif os.path.normcase(path) not in wanted:
                        plan["thumbs"].append(path)
            plan["fav_images"] = sorted(x for x in self.favs["images"] if x not in lib.by_path)
        if mods.errors:
            plan["skipped"].append("Fiches des modèles d'un dossier introuvable : gardées par prudence.")
        plan["fiches"] = sorted(k for k in mods.store if k not in mods.by_key and mods.root_available(k))
        orphan = set(plan["fiches"])
        used = {info.get("preview") for k, info in mods.store.items() if k not in orphan}
        try:
            for fn in os.listdir(mods.preview_dir):
                if fn not in used:
                    plan["previews"].append(os.path.join(mods.preview_dir, fn))
        except OSError:
            pass
        plan["fav_models"] = sorted(k for k in self.favs["models"]
                                    if k not in mods.by_key and mods.root_available(k))
        for fn in os.listdir(DATA_DIR):
            if fn.endswith(".tmp"):
                plan["tmp"].append(os.path.join(DATA_DIR, fn))
        return plan

    @staticmethod
    def _sizes(paths):
        total = 0
        for p in paths:
            try:
                total += os.path.getsize(p)
            except OSError:
                pass
        return total

    def clean_summary(self):
        with self._scan_lock:
            plan = self.clean_plan()
        mods = self.models
        fiche_bytes = sum(len(json.dumps(mods.store[k], ensure_ascii=False)) for k in plan["fiches"])
        try:
            cache_bytes = os.path.getsize(self.cache_path)
        except OSError:
            cache_bytes = 0
        return {
            "thumbs": {"count": len(plan["thumbs"]), "bytes": self._sizes(plan["thumbs"])},
            "fiches": {"count": len(plan["fiches"]), "bytes": fiche_bytes,
                       "names": [k.split("|", 2)[2] for k in plan["fiches"]]},
            "previews": {"count": len(plan["previews"]), "bytes": self._sizes(plan["previews"])},
            "favs": {"count": len(plan["fav_images"]) + len(plan["fav_models"])},
            "tmp": {"count": len(plan["tmp"]), "bytes": self._sizes(plan["tmp"])},
            "cache": {"count": len(self.cache), "bytes": cache_bytes},
            "skipped": plan["skipped"],
        }

    def clean(self, with_cache=False):
        """Nettoie data/ : jamais output, models ni la Collection."""
        removed, freed = 0, 0
        with self._scan_lock:
            plan = self.clean_plan()
            for path in plan["thumbs"] + plan["previews"] + plan["tmp"]:
                try:
                    size = os.path.getsize(path)
                    os.remove(path)
                    removed += 1
                    freed += size
                except OSError:
                    pass
            for dirpath, dirs, files in os.walk(self.library.thumbs_dir, topdown=False):
                if dirpath != self.library.thumbs_dir and not dirs and not files:
                    try:
                        os.rmdir(dirpath)
                    except OSError:
                        pass
            if plan["fiches"]:
                mods = self.models
                freed += sum(len(json.dumps(mods.store[k], ensure_ascii=False)) for k in plan["fiches"])
                mods.forget(plan["fiches"])
                removed += len(plan["fiches"])
            if plan["fav_images"] or plan["fav_models"]:
                self.favs["images"] -= set(plan["fav_images"])
                self.favs["models"] -= set(plan["fav_models"])
                removed += len(plan["fav_images"]) + len(plan["fav_models"])
                self.save_favs()
            if with_cache and self.cache:
                with self._cache_lock:
                    try:
                        freed += os.path.getsize(self.cache_path)
                        os.remove(self.cache_path)
                    except OSError:
                        pass
                    removed += len(self.cache)
                    self.cache = {}
            self.version += 1
        return {"removed": removed, "freed": freed}

    # -- infos d'image ------------------------------------------------------
    def image_meta(self, rel):
        """Métadonnées d'une image + liens vers les fiches des modèles."""
        meta = self.library.meta(rel)
        if meta is None:
            return None
        out = dict(meta)
        out["fav"] = self.is_fav_image(self.library.by_path[rel])
        if not meta.get("has_meta"):
            return out
        find, by_key = self.models.find, self.models.by_key
        out["model_key"] = find("checkpoints", meta.get("model_file") or meta.get("model"))
        loras = []
        for l in meta.get("loras") or []:
            l = dict(l)
            l["key"] = find("loras", l.get("file") or l.get("name"))
            if l["key"]:
                l["trained_words"] = by_key[l["key"]]["trained_words"]
            else:                       # LoRA supprimée : ses trigger words sont dans le registre
                reg = self.models.from_registry(l.get("file") or l.get("name"))
                if reg:
                    l["trained_words"] = reg["trained_words"]
                    l["deleted"] = True
            loras.append(l)
        out["loras"] = loras
        out["embeddings"] = [{"name": e, "key": find("embeddings", e)} for e in embeddings_in(meta)]
        return out

    # -- Fetch Civitai (tâche de fond) --------------------------------------
    def start_fetch(self, keys, auto=False):
        with self._fetch_lock:
            if self.fetch["running"]:
                return False
            keys = [k for k in keys if k in self.models.by_key and not self.models.by_key[k].get("offline")]
            self.fetch.update({"running": True, "done": 0, "total": len(keys), "current": "",
                               "step": "", "frac": None, "found": 0, "notfound": 0,
                               "errors": [], "auto": auto, "results": []})
        threading.Thread(target=self._fetch_run, args=(keys,), daemon=True).start()
        return True

    def _fetch_run(self, keys):
        st = self.fetch

        def progress(step, frac=None):
            st["step"], st["frac"] = step, frac

        try:
            for key in keys:
                st["current"] = self.models.by_key[key]["name"]
                progress("Préparation")
                try:
                    result = self.models.fetch_one(key, self.api_key, progress)
                    st["found" if result == "found" else "notfound"] += 1
                    st["results"].append({"name": self.models.by_key[key]["name"],
                                          "cat": key.split("|")[0], "result": result})
                    if st["auto"]:
                        self._auto_id += 1
                        self.auto_log = (self.auto_log + [{"id": self._auto_id, "result": result,
                                                           "name": self.models.by_key[key]["name"]}])[-20:]
                except civitai.Offline as e:
                    st["errors"].append(str(e))
                    if st["auto"]:
                        self.auto_queue.clear()     # pas de connexion : on n'insiste pas
                    break               # inutile de continuer sans connexion
                except civitai.CivitaiError as e:
                    st["errors"].append(f"{st['current']} : {e}")
                except OSError as e:
                    st["errors"].append(f"{st['current']} : fichier illisible ({e})")
                st["done"] += 1
                time.sleep(0.3)         # reste poli avec l'API
        finally:
            st.update({"running": False, "current": "", "step": "", "frac": None,
                       "finished_at": time.time()})

    # -- ressources des exemples (noms + liens Civitai) ---------------------
    def resolve(self, items):
        """items : [{"vid": 123} ou {"hash": "ABCDEF1234"}] -> {clé: infos}."""
        out, changed, lookups = {}, False, 0
        for it in items[:40]:
            if not isinstance(it, dict):        # v1.4.6 : élément mal formé ignoré (plus d'erreur 500)
                continue
            if it.get("vid"):
                vid = _int(it["vid"])
                if vid < 0:
                    continue
                ck, path = f"v:{vid}", f"/model-versions/{vid}"
            elif it.get("hash"):
                h = re.sub(r"[^0-9a-fA-F]", "", str(it["hash"]))
                ck, path = f"h:{h.lower()}", f"/model-versions/by-hash/{h}"
            else:
                continue
            hit = self.cache.get(ck)
            if hit is None and lookups < 15 and time.time() > self.offline_until:
                lookups += 1
                try:
                    v = civitai.get_json(path, self.api_key, timeout=10)
                    model = v.get("model") or {}
                    hit = {"name": model.get("name"), "version": v.get("name"),
                           "type": model.get("type"), "model_id": v.get("modelId"),
                           "vid": v.get("id"),
                           "url": civitai.model_url(v.get("modelId"), v.get("id"))}
                except civitai.NotFound:
                    hit = {"missing": True}
                except civitai.Offline:
                    self.offline_until = time.time() + 60
                    hit = None
                except civitai.CivitaiError:
                    hit = None
                if hit is not None:
                    with self._cache_lock:
                        self.cache[ck] = hit
                    changed = True
            if hit:
                res = dict(hit)
                if hit.get("model_id"):
                    res["url"] = civitai.model_url(hit["model_id"], hit.get("vid"))
                res["local"] = self.models.find_version(hit.get("vid"))
                out[ck] = res
        if changed:
            with self._cache_lock:
                _save_json(self.cache_path, self.cache)
        return {"items": out, "offline": time.time() < self.offline_until}


_RE_BAD_NAME = re.compile(r'[<>:"|?*\x00-\x1f]')
_DEVICES = {"con", "prn", "aux", "nul", *(f"com{i}" for i in range(1, 10)), *(f"lpt{i}" for i in range(1, 10))}


def safe_filename(name):
    """Nom de fichier de modèle venu de Civitai : refusé s'il contient « : » (flux caché NTFS),
    des caractères interdits, un nom réservé de Windows (NUL, CON…) ou finit par un point / espace."""
    name = str(name or "")
    return bool(name) and not _RE_BAD_NAME.search(name) and not name.endswith((" ", ".")) \
        and name.split(".")[0].lower() not in _DEVICES


def _int(value, default=-1):
    """Entier tiré d'une demande de la page ; une valeur absurde donne `default` (et un refus 400 plus loin)."""
    try:
        return int(value)
    except (TypeError, ValueError, OverflowError):     # v1.4.6 : 1e309 (infini) compris
        return default


def _str_list(value):
    """v1.4.6 : liste de textes venue de la page, ou None si ce n'est pas une liste
    (un texte seul serait sinon parcouru lettre par lettre)."""
    if not isinstance(value, list):
        return None
    return [str(x) for x in value if isinstance(x, (str, int))]


def _inside(root, path):
    """v1.4.6 : `path` est-il dans `root` ? Faux (au lieu d'une erreur) s'ils sont sur deux disques différents."""
    try:
        return os.path.commonpath([os.path.abspath(root), os.path.abspath(path)]) == os.path.abspath(root)
    except ValueError:
        return False


class Handler(BaseHTTPRequestHandler):
    app = None             # renseigné au démarrage
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):     # pas de journal à chaque miniature
        pass

    # -- réponses -----------------------------------------------------------
    def send_json(self, data, status=200):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if self.close_connection:           # v1.3.3 : requête refusée sans lire son corps
            self.send_header("Connection", "close")
        self.end_headers()
        self.wfile.write(body)

    def send_index(self):
        """La page, dans la langue choisie (lue par i18n.js avant le premier affichage)."""
        with open(os.path.join(STATIC, "index.html"), encoding="utf-8") as f:
            page = f.read()
        lang = "en" if self.app.ui.get("lang") == "en" else "fr"
        theme = self.app.ui.get("theme") if self.app.ui.get("theme") in THEMES else "violet"
        page = page.replace('<html lang="fr">', f'<html lang="{lang}" data-theme="{theme}">', 1)
        data = page.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache")
        # Interdit d'afficher SeedVault dans un cadre d'un autre site (clic piégé)
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Content-Security-Policy", "frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(data)

    def send_file(self, path, cache=False):
        try:
            size = os.path.getsize(path)
            f = open(path, "rb")
        except OSError:
            return self.send_json({"error": "Fichier introuvable"}, 404)
        with f:
            ctype = mimetypes.guess_type(path)[0] or "application/octet-stream"
            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(size))
            self.send_header("Accept-Ranges", "none")
            self.send_header("Cache-Control",
                             "public, max-age=31536000, immutable" if cache else "no-cache")
            self.end_headers()
            try:
                shutil.copyfileobj(f, self.wfile, 256 * 1024)
            except (ConnectionResetError, BrokenPipeError, ConnectionAbortedError):
                pass

    # -- sécurité : seule la page de SeedVault peut parler au serveur ---------
    LOCAL_HOSTS = ("127.0.0.1", "localhost")

    def _from_seedvault(self):
        """Refuse les requêtes venues d'un autre site ouvert dans un navigateur.
        - Host doit être 127.0.0.1 ou localhost : bloque le « DNS rebinding »
          (un site qui se fait passer pour 127.0.0.1 pour lire tes données).
        - Origin, s'il est présent, doit être la page de SeedVault : bloque un site
          qui enverrait en douce un ordre (supprimer, télécharger, régler…)."""
        host = (self.headers.get("Host") or "").rsplit(":", 1)[0].strip("[]")
        if host not in self.LOCAL_HOSTS:
            return False
        # Un autre site (même sans Origin, ex. <img src=…>) : refusé. Notre page envoie "same-origin" ou "none".
        # v1.4.6 : "same-site" aussi est refusé (une page d'un autre port de ce PC, ex. 127.0.0.1:8188).
        if (self.headers.get("Sec-Fetch-Site") or "").lower() not in ("", "same-origin", "none"):
            return False
        origin = self.headers.get("Origin")
        if origin:      # v1.3.3 : « null » (page isolée, fichier local…) est refusé aussi
            o = urlparse(origin)
            if o.hostname not in self.LOCAL_HOSTS or o.port != self.server.server_address[1]:
                return False
        return True

    MAX_BODY = 1024 * 1024          # v1.3.3 : aucun ordre de SeedVault ne pèse plus de 1 Mo

    def _refuse(self, data, status):
        """Refuse une requête POST. Un petit corps est lu pour rien (sinon il serait pris pour la
        requête suivante sur la même connexion) ; un corps énorme ou invalide : on ferme la connexion."""
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            n = -1
        if 0 <= n <= self.MAX_BODY:
            if n:
                self.rfile.read(n)
        else:
            self.close_connection = True
        return self.send_json(data, status)

    def read_body(self):
        """Corps JSON de la requête. Lève ValueError si la taille est absurde."""
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            raise ValueError("Content-Length invalide") from None
        if length < 0 or length > self.MAX_BODY:
            raise ValueError("Requête trop grande")
        if not length:
            return {}
        try:
            body = json.loads(self.rfile.read(length).decode("utf-8"))
        except ValueError:          # UnicodeDecodeError compris
            return {}
        return body if isinstance(body, dict) else {}

    # -- routes -------------------------------------------------------------
    def do_GET(self):
        if not self._from_seedvault():
            return self.send_json({"error": "Accès refusé"}, 403)
        url = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(url.query).items()}
        app, lib = self.app, self.app.library
        try:
            if url.path == "/":
                return self.send_index()
            if url.path.startswith("/static/"):
                return self.send_file(os.path.join(STATIC, os.path.basename(url.path)))
            if url.path == "/api/status":
                return self.send_json({"app": "seedvault", "version": __version__})
            if url.path == "/api/poll":
                return self.send_json({"version": app.version, "new_images": app.new_images,
                                       "new_models": app.models_added, "fetch": app.fetch,
                                       "updates": app.updates, "civitai_host": civitai.HOST,
                                       "dups": {k: v for k, v in app.dups.items() if k != "groups"},
                                       "downloads": {"running": app.dl["running"],
                                                     "items": [{k: v for k, v in i.items() if k != "cancel"}
                                                               for i in app.dl["items"]]},
                                       "moves": {"running": app.moves["running"],
                                                 "items": [{k: v for k, v in i.items() if k != "cancel"}
                                                           for i in app.moves["items"]]},
                                       "auto_queue": len(app.auto_queue), "auto_log": app.auto_log})
            if url.path == "/api/images":
                items = [dict(lib.public(i), fav=app.is_fav_image(i)) for i in lib.items]
                return self.send_json({"items": items, "folders": lib.folders(),
                                       "root": lib.root, "error": lib.error, "version": app.version,
                                       "collection": {"path": lib.vault, "error": lib.vault_error},
                                       "examples_dir": app.examples_dir})
            if url.path == "/api/thumb":
                try:
                    path = lib.thumb(q.get("p", ""))
                except ThumbError as e:          # v1.2.2 : plus d'erreur 500 ni de trace
                    return self.send_json({"error": str(e)}, 415)
                if path is None:
                    return self.send_json({"error": "Image inconnue"}, 404)
                return self.send_file(path, cache=True)
            if url.path == "/api/image":
                full, _ = lib.resolve(q.get("p", ""))
                if full is None:
                    return self.send_json({"error": "Image inconnue"}, 404)
                return self.send_file(full, cache=True)
            if url.path == "/api/meta":
                meta = app.image_meta(q.get("p", ""))
                if meta is None:
                    return self.send_json({"error": "Image inconnue"}, 404)
                return self.send_json(meta)
            if url.path == "/api/models":
                cat = q.get("cat", "")
                if cat not in CATEGORIES:
                    return self.send_json({"error": "Catégorie inconnue"}, 404)
                data = app.models.list(cat)
                for it in data["items"]:
                    it["uses"] = len(app.usage.get(it["key"], []))
                    it["fav"] = it["key"] in app.favs["models"]
                    it["needs_fetch"] = app.models.needs_fetch(it["key"])
                return self.send_json(data)
            if url.path == "/api/model":
                key = q.get("key", "")
                info = app.models.detail(key)
                if info is None:
                    return self.send_json({"error": "Modèle inconnu"}, 404)
                info["fav"] = key in app.favs["models"]
                info["images"] = [dict(lib.public(lib.by_path[p]), fav=app.is_fav_image(lib.by_path[p]))
                                  for p in app.usage.get(key, []) if p in lib.by_path]
                return self.send_json(info)
            if url.path == "/api/models/restore-options":
                opts = app.restore_options(q.get("key", ""))
                if opts is None:
                    return self.send_json({"error": "Ce modèle n'est pas dans la Réserve"}, 404)
                return self.send_json(opts)
            if url.path == "/api/clean":
                return self.send_json(app.clean_summary())
            if url.path == "/api/settings":
                return self.send_json(app.settings())
            if url.path == "/api/interface":
                return self.send_json(dict(app.ui, themes=list(THEMES), version=__version__))
            if url.path == "/api/changelog":
                return self.send_json({"version": __version__, "entries": app.changelog(app.ui.get("lang")),
                                       "last_seen": app.ui.get("last_seen_version")})
            if url.path == "/api/duplicates":
                return self.send_json(app.dups)
            if url.path == "/api/preview":
                path = app.models.preview_path(q.get("key", ""))
                if path is None:
                    return self.send_json({"error": "Pas d'aperçu"}, 404)
                return self.send_file(path)
            return self.send_json({"error": "Introuvable"}, 404)
        except Exception as e:  # noqa: BLE001
            traceback.print_exc()
            return self.send_json({"error": f"{type(e).__name__} : {e}"}, 500)

    def do_POST(self):
        # Un ordre doit venir de la page de SeedVault, en JSON : un autre site ne peut
        # pas envoyer de JSON à 127.0.0.1 sans l'accord du serveur (que SV ne donne jamais).
        if not self._from_seedvault():
            return self._refuse({"error": "Accès refusé"}, 403)
        if not (self.headers.get("Content-Type") or "").lower().startswith("application/json"):
            return self._refuse({"error": "Requête refusée (JSON attendu)"}, 415)
        try:
            body = self.read_body()
        except ValueError as e:
            return self._refuse({"error": str(e)}, 413)
        path = urlparse(self.path).path
        app = self.app
        try:
            if path == "/api/rescan":
                app.rescan()
                return self.send_json({"ok": True, "count": len(app.library.items),
                                       "imported": app.models.imported})
            if path == "/api/fav":
                kind, on = body.get("kind"), bool(body.get("on"))
                idents = _str_list(body["ids"]) if body.get("ids") else _str_list([body["id"]] if body.get("id") else [])
                if kind not in ("image", "model") or not idents:
                    return self.send_json({"error": "Demande invalide"}, 400)
                app.set_fav(kind, idents, on)
                return self.send_json({"ok": True, "on": on})
            if path in ("/api/keep", "/api/unkeep", "/api/delete"):
                ids = _str_list(body.get("ids"))
                if not ids:
                    return self.send_json({"error": "Rien de sélectionné"}, 400)
                if path == "/api/keep":
                    res = app.keep(ids)
                elif path == "/api/unkeep":
                    res = app.unkeep(ids)
                elif body.get("kind") == "model":
                    res = app.delete_models(ids)
                else:
                    res = app.delete_images(ids)
                if res.get("error"):
                    return self.send_json(res, 409)
                return self.send_json(dict(res, ok=True, version=app.version))
            if path == "/api/clean":
                return self.send_json(dict(app.clean(bool(body.get("cache"))), ok=True))
            if path == "/api/models/move":
                reqs = [r for r in body.get("items") or [] if isinstance(r, dict)]
                added, errors = app.start_moves(reqs)
                return self.send_json({"ok": True, "added": added, "errors": errors})
            if path == "/api/models/move-cancel":
                app.cancel_move(body.get("key"))
                return self.send_json({"ok": True})
            if path == "/api/models/move-clear":
                with app._mv_lock:
                    app.moves["items"] = [i for i in app.moves["items"] if i["status"] in ("waiting", "moving")]
                return self.send_json({"ok": True})
            if path == "/api/settings":
                try:
                    res = app.save_settings(body)
                except ValueError as e:
                    return self.send_json({"error": str(e)}, 400)
                return self.send_json(dict(res, ok=True, settings=app.settings()))
            if path == "/api/interface":
                return self.send_json(dict(app.save_ui(body), ok=True))
            if path == "/api/duplicates":
                return self.send_json({"ok": True, "started": app.start_duplicates()})
            if path == "/api/settings/test-key":
                return self.send_json(app.test_key(body.get("key")))
            if path == "/api/pick-folder":
                try:
                    return self.send_json({"path": fichiers.pick_folder(body.get("initial") or "")})
                except OSError as e:
                    return self.send_json({"error": str(e)}, 409)
            if path == "/api/updates/ignore":
                key = body.get("key")
                info = app.models.store.get(key)
                if not info or not info.get("update"):
                    return self.send_json({"error": "Pas de mise à jour pour ce modèle"}, 404)
                info["update_ignored"] = info["update"]["vid"]
                app.models.set_update(key, None)
                app.models._save_store()
                return self.send_json({"ok": True})
            if path == "/api/updates/check":
                return self.send_json({"ok": True, "total": app.start_update_check(body.get("cat"))})
            if path == "/api/download/resolve":
                urls = body.get("urls") or []
                if not isinstance(urls, list):
                    return self.send_json({"error": "Demande invalide"}, 400)
                return self.send_json({"items": app.resolve_downloads(urls)})
            if path == "/api/download/start":
                return self.send_json({"ok": True, "added": app.start_downloads(body.get("items") or [])})
            if path == "/api/download/cancel":
                app.cancel_download(body.get("vid"))
                return self.send_json({"ok": True})
            if path == "/api/download/clear":
                vid = body.get("vid")
                with app._dl_lock:
                    app.dl["items"] = [i for i in app.dl["items"]
                                       if i["status"] in ("waiting", "downloading", "fiche")
                                       or (vid is not None and i["vid"] != vid)]
                return self.send_json({"ok": True})
            if path in ("/api/example/status", "/api/example/delete"):
                key, index = str(body.get("key") or ""), _int(body.get("index"))
                if index < 0:
                    return self.send_json({"error": "Demande invalide"}, 400)
                if path == "/api/example/delete":
                    res = app.delete_example(key, index)
                    return self.send_json(res, 409 if res.get("error") else 200)
                f = app.example_file(key, index)
                return self.send_json({"path": None if isinstance(f, str) else f[2]})
            if path == "/api/models/preview":       # v1.2 : une de mes images comme aperçu
                full, _ = app.library.resolve(str(body.get("p") or ""))
                if full is None:
                    return self.send_json({"error": "Image inconnue"}, 404)
                try:
                    app.models.set_custom_preview(str(body.get("key") or ""), full)
                except (ValueError, OSError) as e:
                    return self.send_json({"error": str(e)}, 409)
                return self.send_json({"ok": True})
            if path == "/api/models/trigger":       # v1.2.1 : trigger saisi à la main
                words = body.get("words")
                if not isinstance(words, list):  # une demande mal formée n'efface rien
                    return self.send_json({"error": "Demande invalide"}, 400)
                try:
                    app.models.set_user_words(str(body.get("key") or ""), words)
                except ValueError as e:
                    return self.send_json({"error": str(e)}, 409)
                return self.send_json({"ok": True})
            if path == "/api/example/save":
                index = _int(body.get("index"))
                if index < 0:
                    return self.send_json({"error": "Demande invalide"}, 400)
                res = app.save_example(str(body.get("key") or ""), index)
                if res.get("error"):
                    return self.send_json(res, 409)
                return self.send_json(dict(res, ok=True))
            if path == "/api/fetch":
                if body.get("keys"):
                    keys = _str_list(body["keys"])
                    if keys is None:                # v1.4.6 : un texte n'est plus découpé en lettres
                        return self.send_json({"error": "Demande invalide"}, 400)
                elif body.get("refresh"):
                    # tout rafraîchir : les modèles déjà liés à Civitai (exemples complets, infos à jour)
                    # + les « Perso » (absentes de Civitai au dernier essai) : peut-être postées depuis
                    keys = [it["key"] for it in app.models.items.get(body.get("cat"), [])
                            if (app.models.store.get(it["key"]) or {}).get("civitai_version_id")
                            or (app.models.store.get(it["key"]) or {}).get("civitai_missing")]
                else:
                    cat = body.get("cat")
                    # les modèles sans infos, + les « Perso » qu'on réessaie (le Fetch auto, lui, les saute)
                    keys = [it["key"] for it in app.models.items.get(cat, [])
                            if app.models.needs_fetch(it["key"])
                            or (app.models.store.get(it["key"]) or {}).get("civitai_missing")]
                if not keys:
                    return self.send_json({"ok": True, "started": False, "total": 0})
                started = app.start_fetch(keys)
                if not started:
                    return self.send_json({"error": "Un Fetch est déjà en cours"}, 409)
                return self.send_json({"ok": True, "started": True, "total": len(keys)})
            if path == "/api/open":
                paths = app.folder_paths(body.get("target"), body.get("folder") or "")
                if not paths:
                    return self.send_json({"error": "Dossier introuvable"}, 404)
                for p in paths:
                    try:
                        app.open_in_explorer(p)
                    except OSError:
                        pass
                return self.send_json({"ok": True, "paths": paths})
            if path == "/api/drag":
                full = app.file_of(body.get("kind"), str(body.get("id") or ""))
                if not full or not os.path.exists(full):
                    return self.send_json({"error": "Fichier introuvable"}, 404)
                return self.send_json({"ok": fichiers.start_drag(full)})
            if path == "/api/reveal":
                full = app.file_of(body.get("kind"), str(body.get("id") or ""))
                if not full or not os.path.exists(full):
                    return self.send_json({"error": "Fichier introuvable"}, 404)
                app.reveal_in_explorer(full)
                return self.send_json({"ok": True})
            if path == "/api/resolve":
                items = body.get("items") or []
                if not isinstance(items, list):
                    return self.send_json({"error": "Demande invalide"}, 400)
                return self.send_json(app.resolve(items))
            return self.send_json({"error": "Introuvable"}, 404)
        except (TypeError, AttributeError):     # corps de requête aux mauvais types : 400, pas 500
            traceback.print_exc()
            return self.send_json({"error": "Demande invalide"}, 400)
        except Exception as e:  # noqa: BLE001
            traceback.print_exc()
            return self.send_json({"error": f"{type(e).__name__} : {e}"}, 500)


def serve():
    """Version navigateur : python run.py (SeedVault_Website.bat)."""
    cfg = load_config()
    url = f"http://127.0.0.1:{cfg['port']}"
    try:
        httpd = ThreadingHTTPServer(("127.0.0.1", cfg["port"]), Handler)
    except OSError:
        print(f"Le port {cfg['port']} est déjà utilisé. "
              "SeedVault tourne peut-être déjà, sinon change « port » dans config.json.")
        return
    httpd.daemon_threads = True
    print("Lecture des dossiers…")
    Handler.app = App(cfg)
    lib = Handler.app.library
    print(lib.error or f"{len(lib.items)} images trouvées dans {lib.root}")
    mods = Handler.app.models
    print(", ".join(f"{len(mods.items[c])} {c}" for c in CATEGORIES)
          + (f" — {mods.imported} fiches LoRA Manager importées" if mods.imported else ""))
    for err in mods.errors:
        print(err)
    print(f"SeedVault {__version__} sur {url}  (Ctrl+C pour arrêter)")
    threading.Timer(0.5, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
