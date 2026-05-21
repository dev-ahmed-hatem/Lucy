"""PyInstaller-friendly entry for `lucy.exe`.

The CLI module uses relative imports (`from ..agent import loop`), which
require it to be loaded as part of its package. When PyInstaller freezes
`app/cli/main.py` as the entrypoint directly, those relative imports break
because the script's no-longer a member of `app.cli`.

This one-liner wrapper imports the CLI via its absolute path and delegates,
preserving the package context. The spec points at THIS file.
"""

import sys
from app.cli.main import cli

if __name__ == "__main__":
    sys.exit(cli())
