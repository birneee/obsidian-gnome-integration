{
  description = "GNOME Integration plugin for Obsidian";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs =
    { self, nixpkgs }:
    let
      forAllSystems = nixpkgs.lib.genAttrs nixpkgs.lib.systems.flakeExposed;
    in
    {
      # The plugin as Home Manager's programs.obsidian expects it:
      #   programs.obsidian.defaultSettings.communityPlugins = [ <this package> ];
      packages = forAllSystems (system: {
        default = nixpkgs.legacyPackages.${system}.runCommand "obsidian-gnome-integration" { } ''
          mkdir $out
          cp ${./main.js} $out/main.js
          cp ${./manifest.json} $out/manifest.json
          cp ${./styles.css} $out/styles.css
        '';
      });
    };
}
