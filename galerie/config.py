"""Lecture et écriture de config.json.

Depuis la v0.7, la page Réglages réécrit config.json. Les clés inconnues
sont gardées telles quelles."""
import json
import os
import shutil
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG_PATH = os.path.join(ROOT, "config.json")
DATA_DIR = os.path.join(ROOT, "data")

DEFAULTS = {
    # Emplacement habituel de ComfyUI Desktop (propre à chaque PC). À régler dans Réglages.
    "output_dir": os.path.join(os.environ.get("LOCALAPPDATA", ""), "Comfy-Desktop", "ComfyUI-Shared", "output"),
    "models": {"loras": [], "checkpoints": [], "embeddings": []},
    "port": 8766,
    "thumb_size": 384,
    "civitai_api_key": "",
    # Vides par défaut : rien n'est créé sur ton disque tant que tu n'as pas choisi un dossier (Réglages).
    "collection_dir": "",
    "examples_dir": "",
    "reserve_dir": "",                           # Réserve de modèles (v1.1)
    "auto_fetch": True,
    "civitai_host": "civitai.com",
}


def load_config():
    cfg = dict(DEFAULTS)
    if os.path.exists(CONFIG_PATH):
        with open(CONFIG_PATH, encoding="utf-8") as f:
            cfg.update(json.load(f))
    cfg["port"] = int(cfg["port"])
    cfg["thumb_size"] = int(cfg["thumb_size"])
    models = {"loras": [], "checkpoints": [], "embeddings": []}
    for cat, paths in (cfg.get("models") or {}).items():
        models[cat] = [paths] if isinstance(paths, str) else list(paths)
    cfg["models"] = models
    return cfg


def load_json(path, default):
    """Lit un fichier JSON de data\\. Absent : `default`. Présent mais abîmé : on part de
    `default` MAIS le fichier est d'abord copié en « .corrompu-<date> », car le prochain
    enregistrement l'écraserait (trigger words saisis, favoris… perdus)."""
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except OSError:
        return default
    except ValueError:
        try:
            backup = f"{path}.corrompu-{time.strftime('%Y%m%d-%H%M%S')}"
            shutil.copy2(path, backup)
            print(f"[Données] {os.path.basename(path)} est illisible : copie gardée dans {os.path.basename(backup)}")
        except OSError:
            pass
        return default


def save_config(changes):
    """Met à jour config.json avec les réglages modifiés (écriture atomique)."""
    data = {}
    if os.path.exists(CONFIG_PATH):
        with open(CONFIG_PATH, encoding="utf-8") as f:
            data = json.load(f)
    data.update(changes)
    tmp = CONFIG_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp, CONFIG_PATH)
    return load_config()
