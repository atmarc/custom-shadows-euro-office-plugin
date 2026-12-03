#!/bin/sh
# Installs the Soft Shadow plugin into the Euro-Office desktop editors (Linux).
# Restart Euro-Office afterwards. Run with --uninstall to remove it.
set -e
DEST="$HOME/.local/share/euro-office/desktopeditors/sdkjs-plugins/{F437B839-6A2F-4E7B-97B2-3D9CD00FDB2A}"
if [ "$1" = "--uninstall" ]; then
	rm -rf "$DEST" && echo "Removed $DEST"
	exit 0
fi
SRC="$(cd "$(dirname "$0")" && pwd)/src"
rm -rf "$DEST"
mkdir -p "$DEST"
cp -r "$SRC"/. "$DEST"/
echo "Installed to $DEST — restart Euro-Office."
