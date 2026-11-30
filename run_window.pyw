"""SeedVault dans une fenêtre d'application (pywebview).

Lancement : SeedVault.bat
Version navigateur de secours : SeedVault_Website.bat (run.py).

Dépannage : venv\\Scripts\\python.exe run_window.pyw --debug
(affiche la console et les outils de développement de la fenêtre).
"""
import json
import os
import sys
import threading
import time
import traceback
import urllib.request

ROOT = os.path.dirname(os.path.abspath(__file__))
os.chdir(ROOT)
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

DEBUG = "--debug" in sys.argv
LOG_PATH = os.path.join(ROOT, "data", "fenetre.log")

# pythonw.exe n'a pas de console : on redirige les messages vers un fichier.
if sys.stdout is None or sys.stderr is None:
    os.makedirs(os.path.dirname(LOG_PATH), exist_ok=True)
    _log = open(LOG_PATH, "w", encoding="utf-8", buffering=1)
    sys.stdout = sys.stderr = _log


def message(text, title="SeedVault"):
    """Boîte de dialogue Windows (visible même sans console)."""
    print(text)
    try:
        import ctypes
        ctypes.windll.user32.MessageBoxW(None, text, title, 0x40)
    except Exception:  # noqa: BLE001
        pass


ICON_PATH = os.path.join(ROOT, "galerie", "static", "seedvault.ico")
LOGO_PATH = os.path.join(ROOT, "galerie", "static", "logo.svg")


def set_app_id():
    """Identifiant propre à SeedVault : Windows ne range plus la fenêtre sous
    l'icône générique de Python dans la barre des tâches."""
    try:
        import ctypes
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID("SeedVault.App")
    except Exception:  # noqa: BLE001
        pass


def remember_install():
    """v1.0 : écrit le dossier de SeedVault dans %LOCALAPPDATA%\\SeedVault\\chemin.txt.
    Le raccourci du Bureau (lanceur fixe créé par Shortcut.bat) le lit : il marche encore
    après un renommage ou un déplacement du dossier, sans refaire le raccourci.
    Dossier propre à SeedVault (jamais partagé avec une autre app)."""
    base = os.environ.get("LOCALAPPDATA")
    if os.name != "nt" or not base:
        return
    try:
        home = os.path.join(base, "SeedVault")
        os.makedirs(home, exist_ok=True)
        with open(os.path.join(home, "chemin.txt"), "w", encoding="utf-16", newline="") as f:
            f.write(ROOT + "\r\n")
        ico = os.path.join(home, "seedvault.ico")
        if os.path.isfile(ICON_PATH) and (not os.path.isfile(ico) or os.path.getsize(ico) != os.path.getsize(ICON_PATH)):
            import shutil
            shutil.copyfile(ICON_PATH, ico)
        # v1.4.8 : run_fenetre.pyw s'appelle maintenant run_window.pyw. Un lanceur créé avant
        # cherche encore l'ancien nom : on le corrige ici, et le raccourci épinglé remarche.
        vbs = os.path.join(home, "lanceur.vbs")
        if os.path.isfile(vbs):
            with open(vbs, encoding="ascii", errors="replace", newline="") as f:
                old = f.read()
            if "run_fenetre.pyw" in old:
                with open(vbs, "w", encoding="ascii", errors="replace", newline="") as f:
                    f.write(old.replace("run_fenetre.pyw", "run_window.pyw"))
    except OSError as e:
        print(f"chemin du raccourci non enregistré : {e}")


def apply_icon(title):
    """Pose l'icône SeedVault sur la fenêtre (barre de titre + barre des tâches)."""
    try:
        import ctypes
        from ctypes import c_int, c_uint, c_void_p, c_wchar_p
        user32 = ctypes.windll.user32
        user32.FindWindowW.argtypes = [c_wchar_p, c_wchar_p]
        user32.FindWindowW.restype = c_void_p
        user32.LoadImageW.argtypes = [c_void_p, c_wchar_p, c_uint, c_int, c_int, c_uint]
        user32.LoadImageW.restype = c_void_p
        user32.SendMessageW.argtypes = [c_void_p, c_uint, c_void_p, c_void_p]
        hwnd = None
        for _ in range(50):                     # la fenêtre peut mettre un instant à exister
            hwnd = user32.FindWindowW(None, title)
            if hwnd:
                break
            time.sleep(0.1)
        if not hwnd or not os.path.exists(ICON_PATH):
            return
        IMAGE_ICON, LR_LOADFROMFILE, WM_SETICON = 1, 0x10, 0x80
        big = user32.LoadImageW(None, ICON_PATH, IMAGE_ICON,
                                user32.GetSystemMetrics(11), user32.GetSystemMetrics(12), LR_LOADFROMFILE)
        small = user32.LoadImageW(None, ICON_PATH, IMAGE_ICON,
                                  user32.GetSystemMetrics(49), user32.GetSystemMetrics(50), LR_LOADFROMFILE)
        if big:
            user32.SendMessageW(hwnd, WM_SETICON, 1, big)
        if small:
            user32.SendMessageW(hwnd, WM_SETICON, 0, small)
    except Exception:  # noqa: BLE001
        traceback.print_exc()


def status(url, timeout=2.0):
    """Réponse de /api/status si c'est bien SeedVault qui répond (et pas une autre app sur ce port), sinon None."""
    try:
        with urllib.request.urlopen(url + "/api/status", timeout=timeout) as r:
            data = json.loads(r.read())
            return data if r.status == 200 and data.get("app") == "seedvault" else None
    except Exception:  # noqa: BLE001
        return None


def ping(url, timeout=2.0):
    return status(url, timeout) is not None


PAGE = """<!doctype html><html><head><meta charset="utf-8"><style>
body{{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;
background:#16161a;color:#ddd;font:16px 'Segoe UI',sans-serif;text-align:center}}
.b{{max-width:560px;line-height:1.5}} h1{{font-weight:600;font-size:22px;margin:0 0 12px}}
.s{{width:34px;height:34px;margin:0 auto 18px;border:3px solid #444;border-top-color:#9b8cff;
border-radius:50%;animation:r 1s linear infinite}} @keyframes r{{to{{transform:rotate(360deg)}}}}
code{{background:#222;padding:2px 6px;border-radius:4px}}</style></head>
<body><div class="b">{spinner}<h1>{title}</h1><div>{text}</div></div></body></html>"""

def _logo():
    try:
        with open(LOGO_PATH, encoding="utf-8") as f:
            return f.read().replace("<svg ", '<svg width="72" height="72" style="display:block;margin:0 auto 16px" ', 1)
    except OSError:
        return ""


LOADING = PAGE.format(spinner=_logo() + '<div class="s"></div>', title="SeedVault",
                      text="Démarrage… (lecture du dossier output)")


def error_page(text):
    return PAGE.format(spinner=_logo(), title="SeedVault n'a pas pu démarrer",
                       text=text + "<br><br>Détails dans <code>data\\fenetre.log</code>."
                       "<br>La version navigateur reste disponible : <code>SeedVault_Website.bat</code>.")


def main():
    try:
        import webview
    except ImportError:
        message("pywebview n'est pas installé.\n\n"
                "Relance Setup.bat, ou utilise SeedVault_Website.bat (version navigateur).")
        return 1

    from http.server import ThreadingHTTPServer

    from galerie import __version__
    from galerie.config import load_config
    from galerie.server import App, Handler

    cfg = load_config()
    url = f"http://127.0.0.1:{cfg['port']}"
    state = {"error": None}

    def run_server():
        try:
            try:
                httpd = ThreadingHTTPServer(("127.0.0.1", cfg["port"]), Handler)
            except OSError:
                running = status(url)
                if running:             # un SeedVault tourne déjà (version navigateur ou ancienne fenêtre)
                    if running.get("version") != __version__:
                        state["error"] = (
                            f"Une ancienne version de SeedVault (v{running.get('version', '?')}) tourne encore "
                            f"en arrière-plan : la v{__version__} ne peut pas démarrer à sa place.<br><br>"
                            "Ferme la console de <code>SeedVault_Website.bat</code> si elle est ouverte. Sinon, ouvre le "
                            "Gestionnaire des tâches (Ctrl+Maj+Échap), termine les processus <code>pythonw.exe</code> "
                            "et <code>python.exe</code> de SeedVault, puis relance.")
                    return
                state["error"] = (f"Le port {cfg['port']} est utilisé par un autre programme. "
                                  "Change « port » dans config.json.")
                return
            httpd.daemon_threads = True
            Handler.app = App(cfg)
            lib = Handler.app.library
            print(lib.error or f"{len(lib.items)} images trouvées dans {lib.root}")
            print(f"SeedVault (fenêtre) sur {url}")
            httpd.serve_forever()
        except Exception as e:  # noqa: BLE001
            traceback.print_exc()
            state["error"] = f"{type(e).__name__} : {e}"

    threading.Thread(target=run_server, daemon=True).start()

    title = f"SeedVault {__version__}"
    from galerie import fichiers
    fichiers.WINDOW_TITLE = title       # avertissements de Windows devant la fenêtre

    def when_ready(window):
        threading.Thread(target=apply_icon, args=(title,), daemon=True).start()
        deadline = time.time() + 300
        while time.time() < deadline:
            if state["error"]:
                window.load_html(error_page(state["error"]))
                return
            if ping(url):
                window.load_url(url)
                return
            time.sleep(0.3)
        window.load_html(error_page("Le serveur ne répond pas."))

    # Même identifiant que le raccourci créé par Shortcut.bat : Windows
    # regroupe ainsi la fenêtre avec le raccourci épinglé, sous l'icône SeedVault.
    set_app_id()
    remember_install()
    window = webview.create_window(
        title, html=LOADING,
        width=1500, height=950, min_size=(900, 600),
        text_select=True,               # pour pouvoir sélectionner les prompts
        background_color="#16161A",
    )
    fichiers.WINDOW = window            # sélecteur de dossiers (Réglages → Parcourir)
    try:
        webview.start(when_ready, window, debug=DEBUG, private_mode=False,
                      storage_path=os.path.join(ROOT, "data", "webview"))
    except Exception as e:  # noqa: BLE001
        traceback.print_exc()
        message(f"La fenêtre n'a pas pu s'ouvrir ({type(e).__name__} : {e}).\n\n"
                "Utilise SeedVault_Website.bat (version navigateur).")
        return 1
    return 0


if __name__ == "__main__":
    code = main()
    try:
        sys.stdout.flush()
    except Exception:  # noqa: BLE001
        pass
    os._exit(code or 0)   # fermer la fenêtre arrête aussi le serveur
