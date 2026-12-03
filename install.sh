#!/bin/sh
# Installs the Soft Shadow plugin into the Euro-Office desktop editors (Linux).
#   ./install.sh                 install (panel opens automatically with each presentation)
#   ./install.sh --no-autostart  install without opening the panel automatically
#   ./install.sh --uninstall     remove everything
# Restart Euro-Office afterwards.
set -e
PLUGINS="$HOME/.local/share/euro-office/desktopeditors/sdkjs-plugins"
PANEL="$PLUGINS/{F437B839-6A2F-4E7B-97B2-3D9CD00FDB2A}"
AUTOSTART="$PLUGINS/{7B237895-307C-49D2-983E-C2F27B66B229}"
HERE="$(cd "$(dirname "$0")" && pwd)"

rm -rf "$PANEL" "$AUTOSTART"
if [ "$1" = "--uninstall" ]; then
	echo "Removed Soft Shadow — restart Euro-Office."
	exit 0
fi

mkdir -p "$PANEL"
cp -r "$HERE/src"/. "$PANEL"/
echo "Installed panel to $PANEL"

if [ "$1" != "--no-autostart" ]; then
	mkdir -p "$AUTOSTART"
	cp -r "$HERE/autostart"/. "$AUTOSTART"/
	cp "$HERE/src/plugins.js" "$AUTOSTART"/
	mkdir -p "$AUTOSTART/resources"
	cp "$HERE/src/resources/icon.png" "$HERE/src/resources/icon@2x.png" "$AUTOSTART/resources"/
	echo "Installed autostart to $AUTOSTART"
fi
echo "Restart Euro-Office."
