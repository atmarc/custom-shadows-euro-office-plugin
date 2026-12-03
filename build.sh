#!/bin/sh
# Packs the plugin into .plugin files for Plugin Manager → "Install plugin manually":
#   dist/softshadow.plugin            the Soft Shadow panel
#   dist/softshadow-autostart.plugin  optional: opens the panel with every presentation
# A .plugin file is a zip with config.json at its root.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
DIST="$HERE/dist"
rm -rf "$DIST" && mkdir -p "$DIST/autostart"

(cd "$HERE/src" && zip -qrX "$DIST/softshadow.plugin" .)

cp -r "$HERE/autostart"/. "$DIST/autostart"/
cp "$HERE/src/plugins.js" "$DIST/autostart"/
mkdir -p "$DIST/autostart/resources"
cp "$HERE/src/resources/icon.png" "$HERE/src/resources/icon@2x.png" "$DIST/autostart/resources"/
(cd "$DIST/autostart" && zip -qrX "$DIST/softshadow-autostart.plugin" .)
rm -rf "$DIST/autostart"

ls -l "$DIST"
