# Soft Shadow for Euro-Office

A plugin for the [Euro-Office](https://github.com/Euro-Office) presentation editor that adds PowerPoint-style soft (blurred) shadows to images, shapes and text boxes.

The editor's built-in shadows ignore blur and are drawn as a hard copy of the shape. This plugin renders a proper blurred shadow from the element's exact outline (including transparent images, rounded shapes, rotated elements and text), places it behind the element as an image, and groups the two so they move together.

## Usage

The **Soft Shadow** panel opens in the right sidebar with every presentation (or via **Plugins → Soft Shadow**).

- **Presets**: nine directions, laid out like PowerPoint's outer-shadow gallery (the middle one shadows all sides). Select an element on the slide and click a preset to apply it. **No shadow** removes it.
- **Advanced settings**: color, transparency, size, blur, angle and distance. Changes apply to the selected element when you release a control.

After resizing an element, click its preset again to refresh the shadow. In PowerPoint the shadow appears as a picture, not an editable shadow effect.

## Install

1. Download `softshadow.plugin` from the [latest release](https://github.com/atmarc/custom-shadows-euro-office-plugin/releases/latest).
2. In Euro-Office, open a presentation and go to **Plugins → Plugin Manager → Install plugin manually**, then pick the file.
3. Optional: to have the panel open by itself with every presentation, install `softshadow-autostart.plugin` the same way.

To remove it, use **Remove** on the plugin (and the autostart helper) in the Plugin Manager.

Tested with Euro-Office Desktop Editors 9.3.8. The plugin uses some editor internals that the official plugin API does not expose, so a future editor version may need an update.

## Development

```sh
./install.sh            # copy the working tree straight into the editor's plugin folder (Linux)
./install.sh --uninstall
./build.sh              # build dist/softshadow.plugin and dist/softshadow-autostart.plugin
```

Restart Euro-Office after `install.sh`. To publish a release, run `./build.sh` and attach both files in `dist/` to a GitHub release.

## License

`src/plugins.js` is the standard plugin loader from [Euro-Office/plugins](https://github.com/Euro-Office/plugins) (Apache 2.0, © Ascensio System SIA).
