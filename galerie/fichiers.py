"""Opérations sur les fichiers : Corbeille Windows et copie vers la Collection.

Ce sont les seules écritures de SeedVault hors de son dossier data/, et
elles n'ont lieu que sur une action explicite de l'utilisateur :
  - recycle()   envoie des fichiers à la Corbeille Windows (jamais de
                suppression définitive sans l'avertissement de Windows) ;
  - keep_copy() copie une image, octet pour octet, dans la Collection ;
  - copy_verified() (v1.1, Réserve de modèles) copie un modèle vers un autre
                disque et vérifie la copie ; l'original n'est supprimé par le
                serveur qu'APRÈS cette vérification (déplacement, pas perte).
"""
import ctypes
import filecmp
import hashlib
import os
import shutil
import sys
import time

LOCKED = "Fichier utilisé par un autre programme : ferme ComfyUI ou change de modèle, puis réessaie."

# Pour tester hors de Windows : les fichiers « supprimés » sont déplacés ici.
TEST_TRASH = os.environ.get("SEEDVAULT_TEST_TRASH")
# Tests de la Réserve : forcer la copie (comme entre deux disques) et simuler
# un fichier ouvert par ComfyUI (chemin contenant ce texte).
TEST_COPY = bool(os.environ.get("SEEDVAULT_TEST_COPY"))
TEST_LOCKED = os.environ.get("SEEDVAULT_TEST_LOCKED")

# Renseignés par run_fenetre.pyw : la fenêtre pywebview et son titre.
WINDOW = None
WINDOW_TITLE = "SeedVault"


class TrashError(Exception):
    """Le fichier n'a pas pu partir à la Corbeille."""


class Cancelled(TrashError):
    """L'utilisateur a refusé l'avertissement de Windows (suppression définitive)."""


# -- Corbeille Windows ---------------------------------------------------------
def _window_handle():
    """Fenêtre SeedVault, pour que l'éventuel avertissement de Windows
    s'affiche devant elle et pas derrière."""
    try:
        user32 = ctypes.windll.user32
        user32.FindWindowW.argtypes = [ctypes.c_wchar_p, ctypes.c_wchar_p]
        user32.FindWindowW.restype = ctypes.c_void_p
        return user32.FindWindowW(None, WINDOW_TITLE)
    except Exception:  # noqa: BLE001
        return None


def _shell_delete(paths):
    """SHFileOperationW + FOF_ALLOWUNDO : la Corbeille, comme l'explorateur.
    FOF_WANTNUKEWARNING : si un fichier est trop gros pour la Corbeille
    (checkpoint de 6 Go), Windows demande avant de le supprimer pour de bon."""
    from ctypes import wintypes

    class SHFILEOPSTRUCTW(ctypes.Structure):
        if ctypes.sizeof(ctypes.c_void_p) == 4:
            _pack_ = 1                  # Windows 32 bits : structure compactée
        _fields_ = [("hwnd", wintypes.HWND), ("wFunc", wintypes.UINT),
                    ("pFrom", ctypes.c_void_p), ("pTo", ctypes.c_void_p),
                    ("fFlags", ctypes.c_ushort), ("fAnyOperationsAborted", wintypes.BOOL),
                    ("hNameMappings", ctypes.c_void_p), ("lpszProgressTitle", ctypes.c_wchar_p)]

    FO_DELETE = 3
    FOF_SILENT, FOF_NOCONFIRMATION, FOF_ALLOWUNDO = 0x4, 0x10, 0x40
    FOF_NOERRORUI, FOF_WANTNUKEWARNING = 0x400, 0x4000
    try:
        ctypes.windll.ole32.CoInitializeEx(None, 0x2)   # le Shell aime avoir COM prêt
    except Exception:  # noqa: BLE001
        pass
    buf = ctypes.create_unicode_buffer("\0".join(paths) + "\0\0")
    op = SHFILEOPSTRUCTW()
    op.hwnd = _window_handle()
    op.wFunc = FO_DELETE
    op.pFrom = ctypes.cast(buf, ctypes.c_void_p)
    op.fFlags = FOF_ALLOWUNDO | FOF_NOCONFIRMATION | FOF_WANTNUKEWARNING | FOF_NOERRORUI | FOF_SILENT
    code = ctypes.windll.shell32.SHFileOperationW(ctypes.byref(op))
    return code, bool(op.fAnyOperationsAborted)


def recycle(paths):
    """Envoie des fichiers à la Corbeille, en une seule opération (un seul
    « Annuler » dans la Corbeille). Le premier chemin est le fichier principal :
    s'il est encore là après l'opération, on lève TrashError."""
    paths = [os.path.abspath(p) for p in paths if os.path.exists(p)]
    if not paths:
        return
    if TEST_TRASH:
        _test_trash(paths)
    elif sys.platform == "win32":
        code, aborted = _shell_delete(paths)
        if aborted:
            raise Cancelled("Suppression annulée.")
        if os.path.exists(paths[0]):
            if code in (5, 32, 33, 0x78) or is_locked(paths[0]):
                raise TrashError(LOCKED)
            raise TrashError(f"Windows a refusé la suppression (code {code}).")
    else:
        raise TrashError("La Corbeille n'est disponible que sous Windows.")


def is_locked(path):
    """Vrai si un autre programme garde le fichier ouvert (copie en cours,
    modèle chargé par ComfyUI…) : on tente de l'ouvrir sans partage.
    Toujours faux hors de Windows."""
    if TEST_LOCKED and TEST_LOCKED in path:
        return True
    if sys.platform != "win32":
        return False
    from ctypes import wintypes
    k32 = ctypes.windll.kernel32
    k32.CreateFileW.argtypes = [wintypes.LPCWSTR, wintypes.DWORD, wintypes.DWORD, ctypes.c_void_p,
                                wintypes.DWORD, wintypes.DWORD, wintypes.HANDLE]
    k32.CreateFileW.restype = wintypes.HANDLE
    GENERIC_READ, OPEN_EXISTING = 0x80000000, 3
    h = k32.CreateFileW(path, GENERIC_READ, 0, None, OPEN_EXISTING, 0, None)
    if h in (None, wintypes.HANDLE(-1).value):
        return True
    k32.CloseHandle(h)
    return False


def _test_trash(paths):
    os.makedirs(TEST_TRASH, exist_ok=True)
    for p in paths:
        dst = os.path.join(TEST_TRASH, f"{time.time_ns()}_{os.path.basename(p)}")
        shutil.move(p, dst)


# -- Collection --------------------------------------------------------------
def month_dir(vault_root, mtime):
    return os.path.join(vault_root, time.strftime("%Y-%m", time.localtime(mtime)))


def keep_copy(src, vault_root):
    """Copie une image dans <Collection>/<année-mois>/, d'après la date du
    fichier d'origine. Renvoie (chemin, copiée). Si la même image est déjà
    là, rien n'est copié. Si le nom est pris par une autre image : suffixe _1, _2…"""
    st = os.stat(src)
    folder = month_dir(vault_root, st.st_mtime)
    os.makedirs(folder, exist_ok=True)
    stem, ext = os.path.splitext(os.path.basename(src))
    n = 0
    while True:
        dst = os.path.join(folder, f"{stem}_{n}{ext}" if n else f"{stem}{ext}")
        if not os.path.exists(dst):
            break
        if os.path.getsize(dst) == st.st_size and filecmp.cmp(src, dst, shallow=False):
            return dst, False
        n += 1
    tmp = dst + ".part"                 # jamais d'image à moitié copiée dans la Collection
    try:
        shutil.copy2(src, tmp)          # garde la date du fichier
        os.replace(tmp, dst)
    except OSError:
        try:
            os.remove(tmp)
        except OSError:
            pass
        raise
    return dst, True


# -- choisir un dossier (Réglages → Parcourir) --------------------------------
def pick_folder(initial=""):
    """Ouvre le sélecteur de dossiers de Windows. Renvoie le chemin choisi,
    "" si l'utilisateur annule. Dans la fenêtre : celui de pywebview ; dans la
    version navigateur : celui de tkinter."""
    initial = initial if initial and os.path.isdir(initial) else ""
    if WINDOW is not None:
        import webview
        kind = getattr(getattr(webview, "FileDialog", None), "FOLDER", None)
        if kind is None:
            kind = webview.FOLDER_DIALOG
        res = WINDOW.create_file_dialog(kind, directory=initial)
        if not res:
            return ""
        return res[0] if isinstance(res, (list, tuple)) else str(res)
    try:
        import tkinter
        from tkinter import filedialog
    except ImportError as e:
        raise OSError("Sélecteur de dossiers indisponible : tape le chemin à la main.") from e
    root = tkinter.Tk()
    root.withdraw()
    root.attributes("-topmost", True)
    try:
        path = filedialog.askdirectory(initialdir=initial or None, mustexist=True, parent=root)
    finally:
        root.destroy()
    return os.path.normpath(path) if path else ""


# -- glisser un fichier vers une autre appli (v0.9.1.1) -----------------------
def start_drag(path):
    """Fait glisser le vrai fichier, comme depuis l'explorateur : ComfyUI (et
    tout autre programme) le reçoit comme un fichier déposé, workflow compris.
    Fenêtre SeedVault sous Windows seulement (pywebview y utilise WinForms) : le
    glisser de Windows est lancé sur le fil de la fenêtre, tant que le bouton
    gauche de la souris est encore enfoncé."""
    form = getattr(WINDOW, "native", None) if WINDOW is not None else None
    if form is None or os.name != "nt":
        return False
    try:
        import clr                              # pythonnet, installé avec pywebview
        clr.AddReference("System.Windows.Forms")
        from System import Action, Array, String
        from System.Windows.Forms import Control, DataFormats, DataObject, DragDropEffects, MouseButtons
    except Exception:                           # noqa: BLE001
        return False

    def run():
        try:
            if Control.MouseButtons != MouseButtons.Left:
                return                          # bouton déjà relâché : pas de glisser
            data = DataObject(DataFormats.FileDrop, Array[String]([os.path.abspath(path)]))
            form.DoDragDrop(data, DragDropEffects.Copy)
        except Exception as e:                  # noqa: BLE001
            print(f"[Glisser] échec : {type(e).__name__} : {e}", file=sys.stderr)

    form.BeginInvoke(Action(run))
    return True


# -- Réserve de modèles (v1.1) -------------------------------------------------
class MoveError(Exception):
    """Rangement ou sortie impossible : le message est montré tel quel."""


class MoveCancelled(MoveError):
    pass


def same_disk(path, folder):
    """Vrai si un simple renommage suffit (même disque) : instantané."""
    if TEST_COPY:
        return False
    try:
        return os.stat(path).st_dev == os.stat(folder).st_dev
    except OSError:
        return False


def sha256_of(path, chunk=8 << 20):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            b = f.read(chunk)
            if not b:
                break
            h.update(b)
    return h.hexdigest()


def copy_verified(src, target, progress=None, cancel=None, expected_sha=None, chunk=8 << 20):
    """Copie src vers « target.part », vérifie la taille (et l'empreinte si on la
    connaît), garde la date du fichier. Renvoie le chemin du .part : c'est
    l'appelant qui le renomme puis supprime l'original. En cas de problème,
    le .part est effacé et l'original n'a jamais été touché."""
    part = target + ".part"
    total = os.path.getsize(src)
    h = hashlib.sha256() if expected_sha else None
    done = 0
    try:
        with open(src, "rb") as fi, open(part, "wb") as fo:
            while True:
                if cancel and cancel():
                    raise MoveCancelled("Annulé")
                b = fi.read(chunk)
                if not b:
                    break
                fo.write(b)
                if h:
                    h.update(b)
                done += len(b)
                if progress:
                    progress(done, total)
            fo.flush()
            os.fsync(fo.fileno())
        if os.path.getsize(part) != total:
            raise MoveError("Copie incomplète : rien n'a été supprimé.")
        if h and h.hexdigest().lower() != expected_sha.lower():
            raise MoveError("La copie ne correspond pas à l'original (empreinte différente) : rien n'a été supprimé.")
        shutil.copystat(src, part)      # même date : l'empreinte connue reste valable
    except BaseException:
        try:
            os.remove(part)
        except OSError:
            pass
        raise
    return part
