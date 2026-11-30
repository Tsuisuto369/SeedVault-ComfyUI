"""Point d'entrée version navigateur : python run.py (SeedVault_Website.bat)"""
import sys

if sys.version_info < (3, 10):
    sys.exit("SeedVault demande Python 3.10 ou plus récent.")

from galerie.server import serve

if __name__ == "__main__":
    serve()
