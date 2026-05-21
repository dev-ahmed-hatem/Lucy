# PyInstaller spec for the frozen FastAPI backend.
# Build with: pyinstaller --clean --noconfirm lucy-backend.spec
#
# Produces: backend/dist/lucy-backend.exe — a self-contained executable that
# launches the uvicorn server on localhost:8765 (or LUCY_BACKEND_PORT).
#
# When iterating: if you see ModuleNotFoundError at runtime, add the missing
# module to `hiddenimports` below and rebuild.

# -*- mode: python ; coding: utf-8 -*-
from PyInstaller.utils.hooks import collect_data_files

block_cipher = None

# uvicorn imports its workers / loops / protocols dynamically — PyInstaller
# can't see those without help.
#
# `collect_submodules('app')` would also recursively scan our modules, but on
# Python 3.10.0 that triggers a known dis.py IndexError. We list our app
# submodules manually instead — Analysis below picks up everything reachable
# from `app/__main__.py` via normal import chains, so this list only needs
# entries for modules loaded dynamically (none in our code today).
hidden_imports = [
    'uvicorn',
    'uvicorn.loops',
    'uvicorn.loops.asyncio',
    'uvicorn.loops.auto',
    'uvicorn.protocols',
    'uvicorn.protocols.http',
    'uvicorn.protocols.http.auto',
    'uvicorn.protocols.http.h11_impl',
    'uvicorn.protocols.websockets',
    'uvicorn.protocols.websockets.auto',
    'uvicorn.protocols.websockets.wsproto_impl',
    'uvicorn.lifespan',
    'uvicorn.lifespan.on',
    'uvicorn.logging',
    'h11',
    # FastAPI / Pydantic internals
    'fastapi',
    'fastapi.responses',
    'fastapi.staticfiles',
    'pydantic',
    'pydantic.deprecated.decorator',
    # httpx transport
    'httpx',
    'httpcore',
]

# rich ships JSON theme data; bundle it
datas = []
datas += collect_data_files('rich')
datas += collect_data_files('uvicorn')

a = Analysis(
    ['app/__main__.py'],
    pathex=[],
    binaries=[],
    datas=datas,
    hiddenimports=hidden_imports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[
        # Trim things we definitely don't need to keep size down
        'tkinter',
        'matplotlib',
        'PyQt5', 'PyQt6', 'PySide2', 'PySide6',
        'IPython',
        'jupyter',
        'pytest',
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
    name='lucy-backend',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,            # UPX often triggers AV false positives — skip
    upx_exclude=[],
    runtime_tmpdir=None,
    console=False,        # hide the console — Electron pipes stdio, no human ever reads the cmd window
    disable_windowed_traceback=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
