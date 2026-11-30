"""Accès à l'API publique de Civitai (bibliothèque standard uniquement).

    GET /api/v1/model-versions/by-hash/<sha256>   version d'un fichier
    GET /api/v1/model-versions/<id>               version par son id
    GET /api/v1/models/<id>                       modèle (tags, créateur)

La clé API est facultative (config.json → civitai_api_key).
"""
import hashlib
import ipaddress
import json
import os
import re
import socket
import urllib.error
import urllib.parse
import urllib.request

from . import __version__

HOSTS = ("civitai.com", "civitai.red")     # civitai.red : tout le catalogue, NSFW compris
HOST = "civitai.com"
API = os.environ.get("GALERIE_CIVITAI_API") or f"https://{HOST}/api/v1"
_API_FORCED = bool(os.environ.get("GALERIE_CIVITAI_API"))   # tests : faux serveur


def set_host(host):
    """Site Civitai utilisé pour l'API, les liens et les téléchargements."""
    global HOST, API
    HOST = host if host in HOSTS else "civitai.com"
    if not _API_FORCED:
        API = f"https://{HOST}/api/v1"
MAX_JSON = 20 * 1024 * 1024         # plafond d'une réponse de l'API
MAX_MEDIA = 200 * 1024 * 1024       # plafond d'une image / vidéo d'aperçu ou d'exemple
UA = f"SeedVault/{__version__} (usage personnel)"
CONTENT_EXT = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp",
               "image/gif": ".gif", "image/avif": ".avif",
               "video/mp4": ".mp4", "video/webm": ".webm"}
# Premiers octets des formats d'image et de vidéo : une page HTML (anti-robot,
# erreur) renvoyée avec un code 200 n'est pas enregistrée comme aperçu.
MAGIC = ((0, b"\xff\xd8\xff", ".jpg"), (0, b"\x89PNG", ".png"), (0, b"GIF8", ".gif"),
         (8, b"WEBP", ".webp"), (4, b"ftypavif", ".avif"), (4, b"ftyp", ".mp4"),
         (0, b"\x1a\x45\xdf\xa3", ".webm"))


def sniff(head):
    """Extension d'après les premiers octets, ou None si ce n'est ni une image ni une vidéo."""
    for off, sig, ext in MAGIC:
        if head[off:off + len(sig)] == sig:
            return ext
    return None
RE_AIR = re.compile(r"urn:air:[^:]+:([^:]+):civitai:(\d+)@(\d+)")


class CivitaiError(Exception):
    """Erreur de Civitai (réponse inattendue)."""


class Offline(CivitaiError):
    """Civitai injoignable : pas de connexion, site en panne, délai dépassé."""


class NotFound(CivitaiError):
    """Fichier ou version inconnu de Civitai."""


def is_civitai(url):
    """Vrai si l'adresse est celle de Civitai (ou d'un de ses sous-domaines, comme
    image.civitai.com). La clé API ne part que vers ces adresses (v1.3.3)."""
    p = urllib.parse.urlparse(url)
    host = (p.hostname or "").lower()
    if _API_FORCED and host == (urllib.parse.urlparse(API).hostname or "").lower():
        return True                         # tests : faux serveur Civitai
    if p.scheme != "https":                 # la clé API ne part jamais en clair (http)
        return False
    return any(host == h or host.endswith("." + h) for h in HOSTS)


def check_url(url):
    """Refuse une adresse qui pointe vers ton propre PC ou ton réseau local (v1.3.3).
    Les adresses d'images et de fichiers viennent de Civitai, donc d'un tiers : SeedVault
    ne doit pas aller lire une adresse comme http://localhost:… ou http://192.168.…"""
    if is_civitai(url):
        return
    p = urllib.parse.urlparse(url)
    host = (p.hostname or "").lower()
    if p.scheme not in ("http", "https") or not host:
        raise CivitaiError("Adresse refusée (pas une adresse web)")
    if host == "localhost" or host.endswith((".localhost", ".local", ".internal", ".lan", ".home")):
        raise CivitaiError("Adresse refusée (réseau local)")
    # On résout le nom : « 2130706433 », « 127.1 » ou « 127.0.0.1.nip.io » mènent aussi à ton PC.
    try:
        infos = socket.getaddrinfo(host, p.port or (443 if p.scheme == "https" else 80), type=socket.SOCK_STREAM)
    except (OSError, UnicodeError):
        return                              # introuvable : la requête échouera toute seule
    for info in infos:
        try:
            ip = ipaddress.ip_address(info[4][0].split("%")[0])
        except ValueError:
            continue
        if getattr(ip, "ipv4_mapped", None):
            ip = ip.ipv4_mapped
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_unspecified or ip.is_multicast:
            raise CivitaiError("Adresse refusée (réseau local)")


class _KeepKeyHome(urllib.request.HTTPRedirectHandler):
    """Si Civitai redirige vers un autre site (stockage), la clé API ne suit pas
    et une redirection vers le réseau local est refusée."""
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        check_url(newurl)
        new = super().redirect_request(req, fp, code, msg, headers, newurl)
        if new is not None and not is_civitai(newurl):
            new.remove_header("Authorization")
        return new


_OPENER = urllib.request.build_opener(_KeepKeyHome)


def _request(url, api_key=None):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    if api_key and is_civitai(url):
        req.add_header("Authorization", f"Bearer {api_key}")
    return req


def get_json(path, api_key=None, timeout=20):
    try:
        with _OPENER.open(_request(API + path, api_key), timeout=timeout) as r:
            raw = r.read(MAX_JSON + 1)
            if len(raw) > MAX_JSON:
                raise CivitaiError("Réponse de Civitai trop grosse : ignorée")
            return json.loads(raw.decode("utf-8"))
    except urllib.error.HTTPError as e:
        if e.code == 404:
            raise NotFound(path) from None
        if e.code in (401, 403):
            raise CivitaiError("Civitai refuse l'accès : vérifie civitai_api_key dans config.json") from None
        raise CivitaiError(f"Civitai a répondu {e.code}") from None
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        raise Offline(f"Civitai injoignable ({getattr(e, 'reason', e)})") from None
    except ValueError:                      # JSON invalide ou texte non UTF-8
        raise CivitaiError("Réponse de Civitai illisible") from None


def download(url, dest_without_ext, api_key=None, timeout=60):
    """Télécharge une image ou une vidéo ; l'extension dépend du contenu reçu.
    Refuse tout ce qui n'est pas une image ou une vidéo (page HTML…). Renvoie le chemin."""
    tmp = None
    check_url(url)
    try:
        with _OPENER.open(_request(url, api_key), timeout=timeout) as r:
            ctype = (r.headers.get("Content-Type") or "").split(";")[0].strip().lower()
            head = r.read(64 * 1024)
            kind = sniff(head)
            if not kind:
                raise CivitaiError(f"Réponse inattendue ({ctype or 'type inconnu'}) au lieu d'une image")
            ext = CONTENT_EXT.get(ctype) or kind
            path = dest_without_ext + ext
            tmp = path + ".part"
            done = len(head)
            with open(tmp, "wb") as f:
                f.write(head)
                while True:
                    chunk = r.read(256 * 1024)
                    if not chunk:
                        break
                    done += len(chunk)
                    if done > MAX_MEDIA:
                        raise CivitaiError("Fichier trop gros pour un aperçu : ignoré")
                    f.write(chunk)
        os.replace(tmp, path)
        return path
    except CivitaiError:                    # trop gros, pas une image… : pas de .part qui traîne
        if tmp:
            _remove(tmp)
        raise
    except urllib.error.HTTPError as e:
        raise CivitaiError(f"Téléchargement refusé ({e.code})") from None
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        if tmp and os.path.exists(tmp):
            try:
                os.remove(tmp)
            except OSError:
                pass
        raise Offline(f"Téléchargement impossible ({getattr(e, 'reason', e)})") from None


def download_media(url, dest_without_ext, api_key=None, timeout=60):
    """Image ou vidéo du CDN de Civitai. Les images sont publiques : premier essai
    SANS clé API (le CDN peut refuser l'en-tête Authorization, comme le stockage
    des modèles), la clé ne sert qu'en second essai."""
    try:
        return download(url, dest_without_ext, None, timeout)
    except Offline:
        raise
    except CivitaiError as first:
        if not api_key:
            raise
        try:
            return download(url, dest_without_ext, api_key, timeout)
        except Offline:
            raise
        except CivitaiError:
            raise first from None       # l'erreur sans clé est la plus parlante


class Cancelled(CivitaiError):
    """Téléchargement annulé par l'utilisateur."""


def download_model(url, dest, api_key=None, progress=None, cancel=None, expected_sha=None):
    """Télécharge un modèle dans dest (via dest.part, renommé à la fin) en
    calculant son SHA256 au passage. La clé API part dans l'URL (?token=) et
    pas dans un en-tête : Civitai redirige vers un stockage qui refuse
    l'en-tête Authorization. Renvoie le sha256."""
    check_url(url)
    if api_key and is_civitai(url):         # v1.3.3 : jamais la clé vers un autre site
        url += ("&" if "?" in url else "?") + "token=" + urllib.parse.quote(api_key)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    tmp = dest + ".part"
    h = hashlib.sha256()
    try:
        with _OPENER.open(req, timeout=60) as r:
            ctype = (r.headers.get("Content-Type") or "").lower()
            if ctype.startswith(("text/html", "application/json")):
                raise CivitaiError("Civitai a renvoyé une page au lieu du fichier : "
                                   "il faut sans doute une clé API (Réglages).")
            total = int(r.headers.get("Content-Length") or 0)
            done = 0
            with open(tmp, "wb") as f:
                while True:
                    if cancel and cancel():
                        raise Cancelled("Téléchargement annulé")
                    chunk = r.read(1024 * 1024)
                    if not chunk:
                        break
                    f.write(chunk)
                    h.update(chunk)
                    done += len(chunk)
                    if progress:
                        progress(done, total)
        sha = h.hexdigest()
        if expected_sha and sha.lower() != expected_sha.lower():
            raise CivitaiError("Fichier abîmé : son empreinte ne correspond pas à celle de Civitai. "
                               "Relance le téléchargement.")
        os.replace(tmp, dest)
        return sha
    except urllib.error.HTTPError as e:
        _remove(tmp)
        if e.code in (401, 403):
            raise CivitaiError("Civitai demande une clé API pour ce fichier : "
                               "ajoute-la dans les Réglages.") from None
        raise CivitaiError(f"Téléchargement refusé ({e.code})") from None
    except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
        _remove(tmp)
        raise Offline(f"Téléchargement impossible ({getattr(e, 'reason', e)})") from None
    except BaseException:
        _remove(tmp)
        raise


def _remove(path):
    try:
        os.remove(path)
    except OSError:
        pass


def parse_url(text):
    """(modelId, versionId) à partir d'une URL Civitai, ou (None, None).
    Formes acceptées : /models/<id>[/nom][?modelVersionId=<id>],
    /api/download/models/<versionId>, et les deux domaines."""
    text = text.strip()
    m = re.search(r"civitai\.(?:com|red|green)/api/download/models/(\d+)", text)
    if m:
        return None, int(m.group(1))
    m = re.search(r"civitai\.(?:com|red|green)/models/(\d+)", text)
    if not m:
        return None, None
    v = re.search(r"[?&]modelVersionId=(\d+)", text)
    return int(m.group(1)), int(v.group(1)) if v else None


def sha256_file(path, progress=None):
    """Empreinte SHA256 d'un fichier (quelques secondes par Go)."""
    h = hashlib.sha256()
    total = os.path.getsize(path) or 1
    done = 0
    with open(path, "rb") as f:
        while True:
            chunk = f.read(8 * 1024 * 1024)
            if not chunk:
                break
            h.update(chunk)
            done += len(chunk)
            if progress:
                progress(done / total)
    return h.hexdigest()


def sized(url, width):
    """Image du CDN Civitai redimensionnée (les vidéos sont laissées telles quelles)."""
    return url.replace("/original=true/", f"/width={width}/") if "/original=true/" in url else url


def model_url(model_id, version_id=None):
    if not model_id:
        return None
    url = f"https://{HOST}/models/{model_id}"
    return f"{url}?modelVersionId={version_id}" if version_id else url
