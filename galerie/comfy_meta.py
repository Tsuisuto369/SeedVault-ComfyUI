"""Lecture des métadonnées ComfyUI d'une image.

On lit le bloc « prompt » (graphe au format API, valeurs réellement utilisées)
et on remonte les liens à partir du sampler principal :
  - positive / negative  -> texte du prompt (quel que soit le nœud de texte)
  - model                -> LoRAs traversées puis checkpoint / UNET
Les interrupteurs (ComfySwitchNode) sont résolus : seule la branche active
compte. Les sous-graphes sont déjà « aplatis » dans ce bloc (ids « 90:77 »).
"""
import json
import ntpath
import re
import traceback

from PIL import Image

MAX_DEPTH = 40
MODEL_KEYS = ("ckpt_name", "unet_name", "model_name", "gguf_name")
TEXT_KEYS = ("text", "text_g", "text_l", "prompt", "string", "value",
             "populated_text", "wildcard_text")
# Entrées qui ne mènent jamais à un texte de prompt.
NOT_TEXT = {"clip", "model", "vae", "image", "images", "mask", "latent",
            "latent_image", "samples", "pixels", "control_net", "style_model",
            "clip_vision_output", "switch"}
VALUE_KEYS = ("value", "int", "float", "number", "seed", "noise_seed",
              "string", "text")
MODEL_EXT = (".safetensors", ".ckpt", ".pt", ".pth", ".gguf", ".bin")


def safe_number(v):
    """Un entier au-delà de 2^53 est arrondi par JavaScript (seed 64 bits affiché faux) :
    on l'envoie en texte (v1.3.3)."""
    if isinstance(v, int) and not isinstance(v, bool) and abs(v) > 9007199254740991:
        return str(v)
    return v


def _is_link(v):
    return (isinstance(v, list) and len(v) == 2
            and isinstance(v[0], str) and isinstance(v[1], int))


def short_name(filename):
    """« Style\\luke_v1.safetensors » -> « luke_v1 »."""
    if not isinstance(filename, str):
        return filename
    name = ntpath.basename(filename.replace("/", "\\"))
    low = name.lower()
    for ext in MODEL_EXT:
        if low.endswith(ext):
            return name[: -len(ext)]
    return name


class Graph:
    def __init__(self, nodes):
        self.nodes = nodes

    def node(self, link):
        return self.nodes.get(link[0]) if _is_link(link) else None

    # -- valeurs ------------------------------------------------------------
    def switch_branch(self, node, depth=0):
        """Branche active d'un interrupteur on_true / on_false, sinon None."""
        ins = node.get("inputs", {})
        if "on_true" not in ins and "on_false" not in ins:
            return None
        flag = self.value(ins.get("switch", ins.get("boolean")), depth + 1)
        branch = ins.get("on_true") if flag else ins.get("on_false")
        if branch is None:      # branche paresseuse absente : on prend l'autre
            branch = ins.get("on_false") if flag else ins.get("on_true")
        return branch

    def value(self, v, depth=0):
        """Valeur réelle d'une entrée : constante, primitive ou interrupteur."""
        if not _is_link(v):
            return v
        if depth > MAX_DEPTH:
            return None
        n = self.node(v)
        if n is None:
            return None
        branch = self.switch_branch(n, depth)
        if branch is not None:
            return self.value(branch, depth + 1)
        ins = n.get("inputs", {})
        for key in VALUE_KEYS:
            if key in ins:
                return self.value(ins[key], depth + 1)
        return None

    # -- textes -------------------------------------------------------------
    def texts(self, link, depth=0, seen=None):
        seen = set() if seen is None else seen
        if not _is_link(link) or depth > MAX_DEPTH or link[0] in seen:
            return []
        seen.add(link[0])
        n = self.node(link)
        if n is None:
            return []
        branch = self.switch_branch(n, depth)
        if branch is not None:
            return self.texts(branch, depth + 1, seen)
        ins = n.get("inputs", {})
        for key in TEXT_KEYS:
            if key not in ins:
                continue
            v = ins[key]
            if isinstance(v, str):
                return [v]
            if _is_link(v):
                s = self.value(v)
                if isinstance(s, str):
                    return [s]
                found = self.texts(v, depth + 1, seen)
                if found:
                    return found
        # v1.3.1 : nœud qui reçoit positive ET negative (ControlNet Apply Advanced…) :
        # sa sortie 0 est le positif, sa sortie 1 le négatif -> on ne suit que la bonne branche.
        if _is_link(ins.get("positive")) and _is_link(ins.get("negative")):
            key = "negative" if link[1] == 1 else "positive"
            return self.texts(ins[key], depth + 1, seen)
        out = []    # nœuds de combinaison, de concaténation, etc.
        for key, v in ins.items():
            if key not in NOT_TEXT and _is_link(v):
                out += self.texts(v, depth + 1, seen)
        return out

    def text(self, link):
        parts = [t.strip() for t in self.texts(link) if isinstance(t, str) and t.strip()]
        return "\n\n".join(parts) if parts else None

    # -- modèle et LoRAs ----------------------------------------------------
    def model_chain(self, link):
        model, loras, seen = None, [], set()
        for _ in range(MAX_DEPTH):
            if not _is_link(link) or link[0] in seen:
                break
            seen.add(link[0])
            n = self.node(link)
            if n is None:
                break
            branch = self.switch_branch(n)
            if branch is not None:
                link = branch
                continue
            ins = n.get("inputs", {})
            if "lora_name" in ins:
                loras.append(self._lora(ins))
            elif "loras" in ins:                    # LoraManager
                loras += self._lora_manager(ins["loras"])
            for key in MODEL_KEYS:
                v = self.value(ins.get(key))
                if isinstance(v, str):
                    model = v
                    break
            if model:
                break
            nxt = ins.get("model")
            if not _is_link(nxt):
                nxt = next((v for k, v in ins.items() if "model" in k and _is_link(v)), None)
            link = nxt
        loras.reverse()         # ordre de chargement : du modèle vers le sampler
        return model, [l for l in loras if l]

    def _lora(self, ins):
        name = self.value(ins.get("lora_name"))
        if not isinstance(name, str):
            return None
        sm = self.value(ins.get("strength_model", ins.get("strength")))
        sc = self.value(ins.get("strength_clip")) if "strength_clip" in ins else None
        return {"name": short_name(name), "file": name,
                "strength_model": sm, "strength_clip": sc}

    @staticmethod
    def _lora_manager(raw):
        if isinstance(raw, dict):
            raw = raw.get("__value__", [])
        out = []
        for item in raw if isinstance(raw, list) else []:
            if isinstance(item, dict) and item.get("active", True) and item.get("name"):
                out.append({"name": short_name(item["name"]), "file": item["name"],
                            "strength_model": item.get("strength"),
                            "strength_clip": item.get("clipStrength")})
        return out

    # -- samplers -----------------------------------------------------------
    def sampler_settings(self, ins):
        seed = ins.get("seed", ins.get("noise_seed"))
        return {
            "seed": safe_number(self.value(seed)),
            "steps": self.value(ins.get("steps")),
            "cfg": self.value(ins.get("cfg")),
            "sampler_name": self.value(ins.get("sampler_name")),
            "scheduler": self.value(ins.get("scheduler")),
            "denoise": self.value(ins.get("denoise")),
        }


def parse_graph(nodes):
    g = Graph(nodes)
    samplers, detailers = [], []
    for nid, n in nodes.items():
        ins = n.get("inputs", {})
        if not isinstance(ins, dict):
            continue
        ctype = n.get("class_type", "")
        if "positive" in ins and "negative" in ins and (
                "seed" in ins or "noise_seed" in ins or "steps" in ins):
            (detailers if "Detailer" in ctype else samplers).append((nid, n))

    if not samplers:
        return {"has_meta": False}

    # Sampler principal : celui qui part de zéro (denoise 1), sinon le premier.
    main = next((s for s in samplers
                 if g.value(s[1]["inputs"].get("denoise", 1.0)) in (1, 1.0, None)),
                samplers[0])
    ins = main[1]["inputs"]
    model, loras = g.model_chain(ins.get("model"))

    out = {
        "has_meta": True,
        "positive": g.text(ins.get("positive")),
        "negative": g.text(ins.get("negative")),
        "model": short_name(model),
        "model_file": model,
        "loras": loras,
        "sampler": g.sampler_settings(ins),
        "detailers": [],
    }
    for _, n in detailers:
        dins = n["inputs"]
        d = {"title": n.get("class_type", "Detailer"), **g.sampler_settings(dins)}
        det = g.node(dins.get("bbox_detector"))
        if det:
            d["detector"] = short_name(g.value(det.get("inputs", {}).get("model_name")))
        out["detailers"].append(d)
    return out


# -- format A1111 / Forge (bloc « parameters ») --------------------------------
# Même expression que A1111 pour découper « Clé: valeur, Clé: "valeur", … ».
RE_PARAM = re.compile(r'\s*(\w[\w \-/]+):\s*("(?:\\.|[^\\"])+"|[^,]*)(?:,|$)')
RE_LORA = re.compile(r"<lora:([^:>]+):([^:>]+)(?::[^>]*)?>", re.IGNORECASE)


def _num(v):
    """« 7.5 » -> 7.5, « 30 » -> 30, sinon la chaîne telle quelle."""
    if not isinstance(v, str):
        return v
    v = v.strip().strip('"')
    try:
        return int(v)
    except ValueError:
        try:
            return float(v)
        except ValueError:
            return v or None


def parse_a1111(text):
    lines = text.strip().split("\n")
    idx = next((i for i in range(len(lines) - 1, -1, -1)
                if lines[i].strip().startswith("Steps:")), None)
    body = "\n".join(lines if idx is None else lines[:idx])
    params = {}
    if idx is not None:
        # Plafond : la regex ralentit au carré sur une ligne géante (PNG piégé) ; une vraie ligne fait < 2 000 car.
        for key, val in RE_PARAM.findall(lines[idx][:5000]):
            params.setdefault(key.strip(), val.strip())

    m = re.search(r"(?:^|\n)Negative prompt:", body)
    if m:
        positive, negative = body[: m.start()], body[m.end():]
    else:
        positive, negative = body, ""

    loras = [{"name": short_name(name.strip()), "file": name.strip(),
              "strength_model": _num(w), "strength_clip": None}
             for name, w in RE_LORA.findall(positive)]

    hires = "Hires upscale" in params or "Hires steps" in params
    version = params.get("Version", "")
    if version.startswith("f"):
        source = "Forge"
    elif version == "ComfyUI":
        source = "ComfyUI (réécrit par Civitai)"
    else:
        source = "A1111"

    out = {
        "has_meta": True,
        "source": source,
        "positive": positive.strip() or None,
        "negative": negative.strip() or None,
        "model": short_name(params.get("Model")),
        "model_file": params.get("Model"),
        "loras": loras,
        "sampler": {
            "seed": safe_number(_num(params.get("Seed"))),
            "steps": _num(params.get("Steps")),
            "cfg": _num(params.get("CFG scale")),
            "sampler_name": params.get("Sampler"),
            "scheduler": params.get("Schedule type"),
            # Sans hires fix, c'est le denoise de l'img2img.
            "denoise": None if hires else _num(params.get("Denoising strength")),
        },
        "detailers": [],
    }
    if hires:
        out["detailers"].append({
            "title": "Hires fix",
            "steps": _num(params.get("Hires steps")),
            "denoise": _num(params.get("Denoising strength")),
            "extra": [["Agrandissement", params.get("Hires upscale")],
                      ["Upscaler", params.get("Hires upscaler")]],
        })
    if "ADetailer model" in params:
        out["detailers"].append({
            "title": "ADetailer",
            "steps": _num(params.get("ADetailer steps")),
            "denoise": _num(params.get("ADetailer denoising strength")),
            "detector": short_name(params.get("ADetailer model")),
        })
    return out


def read_meta(path):
    """Renvoie un dict prêt à afficher. Ne lève jamais d'exception."""
    try:
        with Image.open(path) as im:
            width, height = im.size
            raw = im.info.get("prompt")
            params = im.info.get("parameters")
            if raw is None and params is None and im.format == "PNG":
                im.load()               # blocs de texte placés après l'image
                raw = im.info.get("prompt")
                params = im.info.get("parameters")
    except Exception:  # noqa: BLE001
        return {"has_meta": False, "error": "Image illisible"}

    base = {"width": width, "height": height}
    try:
        if raw:
            nodes = json.loads(raw)
            if isinstance(nodes, dict):
                result = parse_graph(nodes)
                if result.get("has_meta"):
                    return {**base, "source": "ComfyUI", **result}
        if isinstance(params, str) and params.strip():
            return {**base, **parse_a1111(params)}
        return {**base, "has_meta": False}
    except Exception:  # noqa: BLE001
        traceback.print_exc()
        return {**base, "has_meta": False, "error": "Métadonnées illisibles"}
