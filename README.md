# GNOME Integration for Obsidian

Gives Obsidian themes two desktop settings that Obsidian doesn't read itself, and keeps them up to date when you change them:

- the **accent color** (GNOME 47+ Settings > Appearance, also KDE Plasma)
- the **window button layout**: which side, which buttons (`gsettings get org.gnome.desktop.wm.preferences button-layout`)

The plugin only sets CSS variables and classes. What they change is up to the theme. Supported by the [Adwaita theme](https://github.com/birneee/obsidian-adwaita-theme).

Linux only. Reads the settings from the XDG desktop portal with `gdbus` (part of GLib, installed on every GNOME desktop), so it also works with Obsidian as a Flatpak.

## For themes

On `body`:

|                                                                           |                                                                                         |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `gnome-accent`                                                            | the desktop has an accent color                                                         |
| `--gnome-accent-color`                                                    | the accent color, e.g. `rgb(53 132 228)`                                                |
| `--gnome-accent-h`, `--gnome-accent-s`, `--gnome-accent-l`                | the same as hue, saturation and lightness, in the format of Obsidian's `--accent-h/s/l` |
| `gnome-window-buttons-left`                                               | the window buttons are on the left                                                      |
| `gnome-hide-minimize`, `gnome-hide-maximize`, `gnome-hide-close`          | this window button is hidden                                                            |
| `--gnome-window-button-count`                                             | number of visible window buttons                                                        |
| `--gnome-window-button-minimize-order`, `-maximize-order`, `-close-order` | position of the visible buttons in the layout, for the CSS `order`                      |

For example, to use the desktop's accent color wherever Obsidian uses its accent:

```css
body.gnome-accent {
  --accent-h: var(--gnome-accent-h) !important;
  --accent-s: var(--gnome-accent-s) !important;
  --accent-l: var(--gnome-accent-l) !important;
}
```

`!important` lets it win over the accent color set in Obsidian's settings.

Themes that handle these themselves declare it, so the plugin's defaults stay out of the way:

```css
body {
  --gnome-integration: supported;
}
```

For all other themes, like Obsidian's default theme, the plugin applies defaults (`styles.css`): the accent color, and the window buttons on the left side or hidden. The accent color can be turned off in the plugin's settings.

## Installation

Not in the community plugin store yet. Copy `main.js`, `manifest.json` and `styles.css` into `<vault>/.obsidian/plugins/gnome-integration/` and enable the plugin under Settings > Community plugins.

With Nix and Home Manager, the flake provides the plugin for `programs.obsidian`:

```nix
programs.obsidian.defaultSettings.communityPlugins = [
  inputs.obsidian-gnome-integration.packages.${pkgs.stdenv.hostPlatform.system}.default
];
```

The [Adwaita theme's Nix guide](https://github.com/birneee/obsidian-adwaita-theme/blob/main/docs/nix.md) shows the complete setup.
