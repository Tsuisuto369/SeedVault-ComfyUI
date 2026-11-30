"""Inventaire des images (output de ComfyUI + Collection), miniatures et cache des métadonnées.

Lecture seule : les images d'origine ne sont jamais ouvertes en écriture.
Les miniatures vont dans data/thumbs (supprimable sans risque).

Identifiant d'une image (« p ») :
  - output     chemin relatif, ex. « sous-dossier/ComfyUI_00396_.png » ;
  - Collection préfixe VAULT, ex. « @c/2026-11/ComfyUI_00396_.png ».
Une image présente aux deux endroits n'apparaît qu'une fois, sous son
identifiant output, avec kept=True et vp = son identifiant dans la Collection.
"""
import hashlib
import os
import posixpath
import threading
import time
from collections import Counter, defaultdict

from PIL import Image

from .comfy_meta import read_meta

EXTS = {".png", ".jpg", ".jpeg", ".webp"}
VAULT = "@c/"
VAULT_FOLDER = "Collection"         # nom du « dossier » des images seulement dans la Collection


def _digest(path):
    h = hashlib.sha1()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()


class ThumbError(Exception):
    """Miniature impossible : image abîmée ou format illisible (v1.2.2)."""


class Library:
    def __init__(self, root, thumbs_dir, thumb_size=384, vault=None):
        self.root = os.path.abspath(root)
        self.vault = os.path.abspath(vault) if vault else None
        self.vault_error = None if vault else "Aucun dossier de Collection dans config.json (collection_dir)."
        self.thumbs_dir = thumbs_dir
        self.thumb_size = thumb_size
        self.items = []
        self.by_path = {}           # identifiant (output ou Collection) -> image
        self.error = None
        self.pending = False
        self._lock = threading.Lock()
        self._meta = {}
        self._digests = {}          # (chemin, date, taille) -> empreinte
        self._thumb_slots = threading.Semaphore(4)   # limite la charge CPU
        self._bad_thumbs = set()    # v1.2.2 : miniatures impossibles (image abîmée)
        os.makedirs(thumbs_dir, exist_ok=True)

    # -- inventaire ---------------------------------------------------------
    def _walk(self, base, prefix, now):
        items, pending = [], False
        for dirpath, dirnames, filenames in os.walk(base):
            dirnames[:] = sorted(d for d in dirnames if not d.startswith("."))
            for fn in filenames:
                if os.path.splitext(fn)[1].lower() not in EXTS:
                    continue
                full = os.path.join(dirpath, fn)
                try:
                    st = os.stat(full)
                except OSError:
                    continue
                if now - st.st_mtime < 2:      # ComfyUI est peut-être encore en train d'écrire
                    pending = True
                    continue
                rel = os.path.relpath(full, base).replace(os.sep, "/")
                folder = posixpath.dirname(rel)
                if prefix:
                    folder = posixpath.join(VAULT_FOLDER, folder) if folder else VAULT_FOLDER
                items.append({"p": prefix + rel, "name": fn, "folder": folder,
                              "mtime": st.st_mtime, "size": st.st_size, "full": full,
                              "src": "vault" if prefix else "output", "kept": bool(prefix)})
        return items, pending

    def check_vault(self):
        """Crée le dossier de la Collection au besoin. Renvoie l'erreur ou None."""
        if not self.vault:
            return self.vault_error
        try:
            os.makedirs(self.vault, exist_ok=True)
            self.vault_error = None
        except OSError as e:
            self.vault_error = f"Collection indisponible : {self.vault} ({e.strerror or e})"
        return self.vault_error

    def _same(self, a, b):
        """Même image ? Même nom + même taille suffit ; sinon on compare les empreintes."""
        if a["size"] != b["size"]:
            return False
        if a["name"] == b["name"]:
            return True
        try:
            return self._digest_of(a) == self._digest_of(b)
        except OSError:
            return False

    def _digest_of(self, it):
        key = (it["full"], it["mtime"], it["size"])
        if key not in self._digests:
            self._digests[key] = _digest(it["full"])
        return self._digests[key]

    def scan(self):
        now = time.time()
        error = None
        if not os.path.isdir(self.root):
            error = f"Dossier introuvable : {self.root}"
            items, pending = [], False
        else:
            items, pending = self._walk(self.root, "", now)
        vault_items = []
        if self.vault and not self.check_vault():
            vault_items, vpending = self._walk(self.vault, VAULT, now)
            pending = pending or vpending

        # Fusion : une image gardée qui est encore dans output n'apparaît qu'une fois.
        aliases = {}
        by_size = defaultdict(list)
        for it in items:
            by_size[it["size"]].append(it)
        for v in vault_items:
            match = next((o for o in by_size.get(v["size"], [])
                          if "vp" not in o and self._same(o, v)), None)
            if match:
                match.update(kept=True, vp=v["p"], vfull=v["full"])
                aliases[v["p"]] = match
            else:
                items.append(v)

        items.sort(key=lambda i: i["mtime"], reverse=True)
        # Toutes les métadonnées sont lues ici (filtres, recherche, liens avec
        # les modèles). Le cache évite de relire une image inchangée.
        for it in items:
            key = (it["p"], it["mtime"], it["size"])
            m = self._meta.get(key)
            if m is None:
                m = read_meta(it["full"])
                self._meta[key] = m
            it["has"] = bool(m.get("has_meta"))
            it["model"] = m.get("model")
            it["loras"] = [l["name"] for l in m.get("loras") or []]
            it["lw"] = [l.get("strength_model") for l in m.get("loras") or []]    # poids, pour le survol
            it["pos"] = m.get("positive") or ""
            it["w"], it["h"] = m.get("width"), m.get("height")      # mosaïque : vrai format
            smp = m.get("sampler") or {}
            it["gen"] = {k: smp.get(k) for k in ("seed", "steps", "cfg") if smp.get(k) not in (None, "")}
        by_path = {i["p"]: i for i in items}
        by_path.update(aliases)
        with self._lock:
            self.items = items
            self.by_path = by_path
            self.error = error
            self.pending = pending

    @staticmethod
    def public(it):
        """Ce que l'interface reçoit (pas les chemins complets)."""
        return {k: v for k, v in it.items() if k not in ("full", "vfull")}

    def folders(self):
        counts = Counter(i["folder"] for i in self.items)
        return [{"name": k, "count": v} for k, v in sorted(counts.items())]

    def resolve(self, rel):
        """Chemin réel d'une image connue de l'inventaire, sinon None.
        Seuls les identifiants issus du scan sont acceptés : impossible de lire
        un fichier hors des dossiers output et Collection."""
        item = self.by_path.get(rel)
        if item is None:
            return None, None
        return item["full"], item

    @staticmethod
    def output_path(it):
        return it["full"] if it["src"] == "output" else None

    @staticmethod
    def vault_path(it):
        return it.get("vfull") or (it["full"] if it["src"] == "vault" else None)

    def forget(self, it):
        """Oublie une image supprimée : miniature et métadonnées en cache."""
        try:
            os.remove(self.thumb_file(it["p"], it))
        except OSError:
            pass
        self._meta.pop((it["p"], it["mtime"], it["size"]), None)

    # -- miniatures ---------------------------------------------------------
    def thumb_file(self, rel, item):
        key = hashlib.sha1(
            f"{rel}|{item['mtime']}|{item['size']}|{self.thumb_size}".encode("utf-8")
        ).hexdigest()
        return os.path.join(self.thumbs_dir, key[:2], key + ".webp")

    def thumb(self, rel):
        full, item = self.resolve(rel)
        if full is None:
            return None
        rel = item["p"]                 # une image gardée garde la même miniature
        path = self.thumb_file(rel, item)
        if os.path.exists(path):
            return path
        if path in self._bad_thumbs:     # v1.2.2 : image illisible, déjà essayée
            raise ThumbError("Image illisible")
        with self._thumb_slots:
            if os.path.exists(path):
                return path
            os.makedirs(os.path.dirname(path), exist_ok=True)
            tmp = path + f".{threading.get_ident()}.tmp"
            try:
                with Image.open(full) as im:
                    im.draft("RGB", (self.thumb_size, self.thumb_size))   # JPEG : plus rapide
                    im.thumbnail((self.thumb_size, self.thumb_size), Image.LANCZOS)
                    if im.mode not in ("RGB", "RGBA"):
                        im = im.convert("RGBA" if "A" in im.getbands() else "RGB")
                    im.save(tmp, "WEBP", quality=82, method=4)
                os.replace(tmp, path)
            except Exception as e:  # noqa: BLE001  (fichier abîmé, tronqué, format inconnu)
                try:
                    os.remove(tmp)
                except OSError:
                    pass
                # la clé contient date + taille : un fichier réparé est réessayé
                self._bad_thumbs.add(path)
                raise ThumbError("Image illisible") from e
        return path

    # -- métadonnées --------------------------------------------------------
    def meta(self, rel):
        full, item = self.resolve(rel)
        if full is None:
            return None
        key = (item["p"], item["mtime"], item["size"])
        cached = self._meta.get(key)
        if cached is None:
            cached = read_meta(full)
            self._meta[key] = cached
        return cached
