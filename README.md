# Soft Shadow for Euro-Office

A plugin for the [Euro-Office](https://github.com/Euro-Office) presentation editor that adds PowerPoint-style soft (blurred) shadows to images, shapes and text boxes.

The editor's built-in shadows ignore blur and are drawn as a hard copy of the shape. This plugin renders a proper blurred shadow from the element's exact outline (including transparent images, rounded shapes, rotated elements and text), places it behind the element as an image, and groups the two so they move together.

## Usage

The **Soft Shadow** panel opens in the right sidebar with every presentation (or via **Plugins → Soft Shadow**).

- **Presets**: nine directions, laid out like PowerPoint's outer-shadow gallery (the middle one shadows all sides). Select an element on the slide and click a preset to apply it. **No shadow** removes it.
- **Advanced settings**: color, transparency, size, blur, angle and distance. Changes apply to the selected element when you release a control.

After resizing an element, click its preset again to refresh the shadow. In PowerPoint the shadow appears as a picture, not an editable shadow effect.

## Install

Euro-Office Desktop does not include the in-editor Plugin Manager yet ([plugins#1](https://github.com/Euro-Office/plugins/issues/1)), so plugins are installed by copying them into the editor's plugin folder.

**Linux**

```sh
git clone https://github.com/atmarc/custom-shadows-euro-office-plugin.git
cd custom-shadows-euro-office-plugin
./install.sh                  # or --no-autostart to not open the panel automatically
```

Or without git: download `softshadow.plugin` from the [latest release](https://github.com/atmarc/custom-shadows-euro-office-plugin/releases/latest) (it is a zip) and extract it into
`~/.local/share/euro-office/desktopeditors/sdkjs-plugins/{F437B839-6A2F-4E7B-97B2-3D9CD00FDB2A}/`.
For the optional autostart helper, extract `softshadow-autostart.plugin` into `.../sdkjs-plugins/{7B237895-307C-49D2-983E-C2F27B66B229}/`.

**Windows (untested)**: Euro-Office only reads plugins from its program folder ([DesktopEditors#128](https://github.com/Euro-Office/DesktopEditors/issues/128)). Extract the files the same way into the `editors\sdkjs-plugins` folder of the installation, which needs administrator rights.

Restart Euro-Office afterwards. To remove the plugin, delete those folders, or run `./install.sh --uninstall`.

Once the Plugin Manager is available, the `.plugin` files can be installed through **Plugin Manager → Install plugin manually**.

Tested with Euro-Office Desktop Editors 9.3.8 on Linux. The plugin uses some editor internals that the official plugin API does not expose, so a future editor version may need an update.

## Development

```sh
./build.sh              # build dist/softshadow.plugin and dist/softshadow-autostart.plugin
```

To publish a release, run `./build.sh` and attach both files in `dist/` to a GitHub release.

## License

`src/plugins.js` is the standard plugin loader from [Euro-Office/plugins](https://github.com/Euro-Office/plugins) (Apache 2.0, © Ascensio System SIA).
