// GNOME Integration: reads the desktop's accent color and window button layout
// from the XDG desktop portal (also works in Flatpak and on KDE for the accent
// color), follows changes, and exposes both to themes as CSS variables and
// body classes. Themes that support it decide what they change (they set
// --gnome-integration: supported); for all others styles.css applies
// defaults (body.gnome-integration-defaults).
const { Plugin, PluginSettingTab, Setting } = require("obsidian");
const { execFile, spawn } = require("child_process");

const PORTAL = [
  "--session",
  "--dest=org.freedesktop.portal.Desktop",
  "--object-path=/org/freedesktop/portal/desktop",
];
const BUTTONS = ["minimize", "maximize", "close"];

const read = (namespace, key) =>
  new Promise((resolve) =>
    execFile(
      "gdbus",
      [
        "call",
        ...PORTAL,
        "--method=org.freedesktop.portal.Settings.ReadOne",
        namespace,
        key,
      ],
      (error, out) => resolve(error ? "" : out),
    ),
  );

// "(<(0.21, 0.52, 0.89)>,)" → [r, g, b] in 0..1, or null (no accent color set)
function parseAccent(out) {
  const rgb = out
    .match(/\(([\d.]+), ([\d.]+), ([\d.]+)\)/)
    ?.slice(1)
    .map(Number);
  return rgb && rgb.every((v) => v <= 1) ? rgb : null;
}

// "(<'appmenu:minimize,maximize,close'>,)" → body classes, and the position
// of each visible button in the layout (left side first)
function parseLayout(out) {
  const layout = out.match(/'([^']*)'/)?.[1];
  if (layout === undefined) return null;
  const [left, right = ""] = layout.split(":").map((side) => side.split(","));
  const all = [...left, ...right];
  const classes = {
    "gnome-window-buttons-left": BUTTONS.some((b) => left.includes(b)),
  };
  const order = {};
  for (const b of BUTTONS) {
    classes[`gnome-hide-${b}`] = !all.includes(b);
    if (all.includes(b)) order[b] = all.indexOf(b);
  }
  return { classes, order };
}

function hsl([r, g, b]) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const h = !d
    ? 0
    : max === r
      ? ((g - b) / d) % 6
      : max === g
        ? (b - r) / d + 2
        : (r - g) / d + 4;
  return [
    Math.round((h * 60 + 360) % 360),
    `${Math.round(s * 100)}%`,
    `${Math.round(l * 100)}%`,
  ];
}

module.exports = class GnomeIntegration extends Plugin {
  classes = {};
  vars = {};
  retries = 0;
  settings = { accentColor: true };

  async onload() {
    Object.assign(this.settings, await this.loadData());
    this.addSettingTab(new Settings(this));
    // themes that support the plugin themselves get no defaults
    this.registerEvent(this.app.workspace.on("css-change", () => this.apply()));

    // Obsidian and other plugins may reset body classes: keep ours
    const observer = new MutationObserver(() => this.apply());
    observer.observe(document.body, { attributeFilter: ["class"] });
    this.register(() => observer.disconnect());

    const monitor = spawn("gdbus", ["monitor", ...PORTAL]);
    monitor.on("error", () => {}); // no gdbus: nothing to follow
    monitor.stdout.on("data", (data) => {
      if (String(data).includes("SettingChanged")) this.update();
    });
    this.register(() => monitor.kill());

    this.register(() => {
      for (const name of Object.keys(this.classes))
        document.body.classList.remove(name);
      for (const name of Object.keys(this.vars))
        document.body.style.removeProperty(name);
    });
    this.update();
  }

  async update() {
    const accent = parseAccent(
      await read("org.freedesktop.appearance", "accent-color"),
    );
    const layout = parseLayout(
      await read("org.gnome.desktop.wm.preferences", "button-layout"),
    );
    // the portal may not be up yet right after login: try again for a minute
    if (!layout && this.retries++ < 12)
      this.registerInterval(window.setTimeout(() => this.update(), 5000));

    for (const name of Object.keys(this.vars))
      document.body.style.removeProperty(name);
    this.vars = {};
    if (layout) {
      this.vars["--gnome-window-button-count"] = Object.keys(
        layout.order,
      ).length;
      for (const [b, i] of Object.entries(layout.order))
        this.vars[`--gnome-window-button-${b}-order`] = i;
    }
    if (accent && this.settings.accentColor) {
      const [h, s, l] = hsl(accent);
      Object.assign(this.vars, {
        "--gnome-accent-color": `rgb(${accent.map((v) => Math.round(v * 255)).join(" ")})`,
        "--gnome-accent-h": h,
        "--gnome-accent-s": s,
        "--gnome-accent-l": l,
      });
    }
    this.classes = {
      ...(layout?.classes ?? {}),
      "gnome-accent": !!accent && this.settings.accentColor,
    };
    this.apply();
  }

  apply() {
    const supported =
      getComputedStyle(document.body)
        .getPropertyValue("--gnome-integration")
        .trim() === "supported";
    this.classes["gnome-integration-defaults"] = !supported;
    for (const [name, value] of Object.entries(this.vars))
      document.body.style.setProperty(name, value);
    for (const [name, on] of Object.entries(this.classes))
      if (document.body.classList.contains(name) !== on)
        document.body.classList.toggle(name, on);
  }
};

class Settings extends PluginSettingTab {
  constructor(plugin) {
    super(plugin.app, plugin);
    this.plugin = plugin;
  }

  display() {
    this.containerEl.empty();
    new Setting(this.containerEl)
      .setName("Use the desktop's accent color")
      .setDesc("Instead of the accent color set in Obsidian.")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.accentColor)
          .onChange(async (value) => {
            this.plugin.settings.accentColor = value;
            await this.plugin.saveData(this.plugin.settings);
            this.plugin.update();
          }),
      );
  }
}
