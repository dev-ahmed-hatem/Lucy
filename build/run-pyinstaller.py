"""PyInstaller wrapper that monkey-patches around a Python 3.10.0 stdlib bug.

Python 3.10.0 ships with a `dis._get_const_info` that raises IndexError when
PyInstaller's module-graph scanner walks certain bytecode patterns. The bug was
fixed in 3.10.1 — this wrapper makes 3.10.0 behave the same way.

Usage:  python build/run-pyinstaller.py <spec-file>
"""

from __future__ import annotations

import sys


def _apply_patch() -> None:
    """Make dis._get_const_info return a placeholder instead of crashing."""
    import dis
    original = dis._get_const_info

    def safe(*args, **kwargs):
        try:
            return original(*args, **kwargs)
        except IndexError:
            return None, "<inaccessible>"

    dis._get_const_info = safe  # type: ignore[attr-defined]


def main() -> int:
    _apply_patch()
    import PyInstaller.__main__
    # argv[1:] is what the user passed after the script name
    PyInstaller.__main__.run(sys.argv[1:])
    return 0


if __name__ == "__main__":
    sys.exit(main())
