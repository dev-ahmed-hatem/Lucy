# PyInstaller spec for the frozen `lucy` CLI.
# Build with: pyinstaller --clean --noconfirm lucy-cli.spec
#
# Produces: backend/dist/lucy.exe — Claude-Code-style terminal client. NSIS
# extends user PATH so the user can `lucy` from any project directory.

# -*- mode: python ; coding: utf-8 -*-
from PyInstaller.utils.hooks import collect_data_files

block_cipher = None

hidden_imports = [
    # rich's various renderers and theme files
    'rich',
    'rich.console',
    'rich.markup',
    'rich.panel',
    'rich.text',
    'rich.prompt',
    'rich.live',
    'rich.style',
    # `collect_submodules('app')` triggers dis.py IndexError on Python 3.10.0.
    # Analysis below follows the normal import graph from app/cli/main.py, so
    # most things are picked up automatically.
]

datas = collect_data_files('rich')

a = Analysis(
    ['lucy_cli_entry.py'],
    pathex=[],
    binaries=[],
    datas=datas,
    hiddenimports=hidden_imports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[
        'tkinter',
        'matplotlib',
        'PyQt5', 'PyQt6', 'PySide2', 'PySide6',
        'IPython',
        'jupyter',
        'pytest',
        # The CLI doesn't need uvicorn — strip it
        'uvicorn',
    ],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
    noarchive=False,
)
pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.zipfiles,
    a.datas,
    [],
    name='lucy',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=True,         # the CLI lives in the terminal — keep stdout
    disable_windowed_traceback=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
