# Cree un raccourci "SeedVault" sur le Bureau, avec le logo de l'appli (v1.0 : via un lanceur fixe).
# Lance par Shortcut.bat. Fichier en ASCII volontairement (PowerShell 5).
#
# Le raccourci recoit l'identifiant Windows "SeedVault.App", le meme que la
# fenetre (run_window.pyw) : la barre des taches regroupe alors la fenetre
# ouverte avec le raccourci epingle, sous une seule icone.
$ErrorActionPreference = 'Stop'
$AppId = 'SeedVault.App'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$desktop = [Environment]::GetFolderPath('Desktop')
$target = Join-Path $root 'venv\Scripts\pythonw.exe'
if (-not (Test-Path $target)) {
    Write-Host ' Run Setup.bat first. / Lance d''abord Setup.bat.'
    exit 1
}
# Lanceur fixe (v1.0) : le raccourci ne vise plus le dossier de SeedVault mais un
# petit lanceur dans %LOCALAPPDATA%\SeedVault, qui ne bouge jamais. Le dossier de
# SeedVault y est note dans chemin.txt (reecrit par SeedVault a chaque demarrage) :
# le raccourci marche encore si le dossier est renomme ou deplace.
# Dossier propre a SeedVault (pour ne jamais se melanger avec une autre app).
$home2 = Join-Path $env:LOCALAPPDATA 'SeedVault'
New-Item -ItemType Directory -Force -Path $home2 | Out-Null
Copy-Item (Join-Path $root 'galerie\static\seedvault.ico') (Join-Path $home2 'seedvault.ico') -Force
Set-Content -Path (Join-Path $home2 'chemin.txt') -Value $root -Encoding Unicode
$vbs = @'
' Lanceur fixe de SeedVault (cree par Shortcut.bat). Ne pas deplacer ce dossier.
' Le dossier de SeedVault est lu dans chemin.txt (mis a jour par SeedVault a chaque demarrage).
Option Explicit
Dim fso, sh, here, cfg, root, t
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
here = fso.GetParentFolderName(WScript.ScriptFullName)
cfg = here & "\chemin.txt"
root = ""
If fso.FileExists(cfg) Then
  Set t = fso.OpenTextFile(cfg, 1, False, -1)
  If Not t.AtEndOfStream Then root = Trim(t.ReadLine)
  t.Close
End If
If Not EstSeedVault(root) Then root = Chercher(root)
If root = "" Then
  MsgBox "SeedVault folder not found." & vbCrLf & _
    "Run SeedVault.bat once from the SeedVault folder: the shortcut will then find it on its own." & vbCrLf & vbCrLf & _
    "Dossier SeedVault introuvable." & vbCrLf & _
    "Lance une fois SeedVault.bat depuis le dossier de SeedVault : le raccourci le retrouvera ensuite tout seul.", 48, "SeedVault"
  WScript.Quit 1
End If
sh.CurrentDirectory = root
sh.Run """" & root & "\venv\Scripts\pythonw.exe"" """ & root & "\run_window.pyw""", 1, False

Function EstSeedVault(p)
  EstSeedVault = False
  If p = "" Then Exit Function
  EstSeedVault = fso.FileExists(p & "\run_window.pyw") And fso.FileExists(p & "\galerie\__init__.py") _
    And fso.FileExists(p & "\venv\Scripts\pythonw.exe")
End Function

Function Chercher(ancien)
  ' Dossier renomme ou deplace : on cherche a cote de l'ancien emplacement, puis sur le Bureau.
  Dim lieux, lieu, dossier, d, best, bestDate
  best = ""
  bestDate = 0
  lieux = Array("", sh.SpecialFolders("Desktop"))
  If ancien <> "" Then lieux(0) = fso.GetParentFolderName(ancien)
  For Each lieu In lieux
    If lieu <> "" Then
      If fso.FolderExists(lieu) Then
        For Each dossier In fso.GetFolder(lieu).SubFolders
          If EstSeedVault(dossier.Path) Then
            d = fso.GetFile(dossier.Path & "\galerie\__init__.py").DateLastModified
            If best = "" Or d > bestDate Then
              best = dossier.Path
              bestDate = d
            End If
          End If
        Next
      End If
    End If
  Next
  If best <> "" Then
    Set t = fso.OpenTextFile(cfg, 2, True, -1)
    t.WriteLine best
    t.Close
  End If
  Chercher = best
End Function
'@
$vbs = $vbs -replace "`r?`n", "`r`n"    # fins de ligne Windows pour le moteur de script
Set-Content -Path (Join-Path $home2 'lanceur.vbs') -Value $vbs -Encoding ASCII

$lnkPath = Join-Path $desktop 'SeedVault.lnk'
$shell = New-Object -ComObject WScript.Shell
$lnk = $shell.CreateShortcut($lnkPath)
$lnk.TargetPath = Join-Path $env:WINDIR 'System32\wscript.exe'
$lnk.Arguments = '"' + (Join-Path $home2 'lanceur.vbs') + '"'
$lnk.WorkingDirectory = $home2
$lnk.IconLocation = (Join-Path $home2 'seedvault.ico') + ',0'
$lnk.Description = 'SeedVault'
$lnk.Save()

# Ecriture de l'identifiant dans le raccourci (propriete System.AppUserModel.ID)
try {
    Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public static class SeedVaultLnk {
    [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IPropertyStore {
        void GetCount(out uint cProps);
        void GetAt(uint iProp, out PropertyKey pkey);
        void GetValue(ref PropertyKey key, out PropVariant pv);
        void SetValue(ref PropertyKey key, ref PropVariant pv);
        void Commit();
    }

    [StructLayout(LayoutKind.Sequential, Pack = 4)]
    public struct PropertyKey { public Guid fmtid; public uint pid; }

    [StructLayout(LayoutKind.Explicit)]
    public struct PropVariant {
        [FieldOffset(0)] public ushort vt;
        [FieldOffset(8)] public IntPtr p;
    }

    [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
    static extern void SHGetPropertyStoreFromParsingName(string path, IntPtr pbc, int flags,
        ref Guid riid, [MarshalAs(UnmanagedType.Interface)] out IPropertyStore store);

    public static void SetAppId(string lnkPath, string appId) {
        Guid iid = new Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99");
        IPropertyStore store;
        SHGetPropertyStoreFromParsingName(lnkPath, IntPtr.Zero, 2, ref iid, out store); // 2 = lecture/ecriture
        PropertyKey key = new PropertyKey();
        key.fmtid = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3");   // System.AppUserModel.ID
        key.pid = 5;
        PropVariant pv = new PropVariant();
        pv.vt = 31;                                                      // VT_LPWSTR
        pv.p = Marshal.StringToCoTaskMemUni(appId);
        try {
            store.SetValue(ref key, ref pv);
            store.Commit();
        } finally {
            Marshal.FreeCoTaskMem(pv.p);
            Marshal.ReleaseComObject(store);
        }
    }
}
"@
    [SeedVaultLnk]::SetAppId($lnkPath, $AppId)
    Write-Host ' SeedVault shortcut created on the Desktop. / Raccourci SeedVault cree sur le Bureau.'
} catch {
    Write-Host ' Shortcut created, but its Windows ID could not be set: / Raccourci cree, mais l''identifiant n''a pas pu etre ecrit :'
    Write-Host (' ' + $_.Exception.Message)
    Write-Host ' The window may show up separately in the taskbar. / La fenetre risque d''apparaitre a part dans la barre des taches.'
}
