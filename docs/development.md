# Extension installation from source code

Install Node.js 22.13 or later on the 22.x line, or 24 or later.

## Local Installation

```bash
git clone https://github.com/BlockstreamResearch/simplicityhl-vscode
cd simplicityhl-vscode
npm install
npm run package -- --out simplicityhl.vsix
code --install-extension simplicityhl.vsix
```

No `code` command? Install `simplicityhl.vsix` from the Extensions view: **… → Install from VSIX**.

To test a local language-server build, set `simplicityhl.server.path` to its absolute executable path.
Open a project at its Simplex root so the language server can discover its manifest.

## Development

```bash
git clone https://github.com/BlockstreamResearch/simplicityhl-vscode
cd simplicityhl-vscode
npm install
npm run watch:esbuild   # builds the extension and rebuilds it on every save
```

Open the project in VS Code and press F5: a new window runs the extension. After a change, reload that window with Ctrl+R (Cmd+R on macOS).

Before opening a pull request (commits must be signed):

```bash
npm run format
npm run check   # what CI runs
```

### Reloading the Extension During Development

When making changes to the extension, you can reload it without uninstalling and reinstalling:

1. **Using the Command Palette**:
   - Press `Ctrl+Shift+P` (or `Cmd+Shift+P` on macOS)
   - Type "Developer: Reload Window" and select it

2. **Using keyboard shortcut**:
   - Press `Ctrl+R` (or `Cmd+R` on macOS)

3. **For more substantial changes**:
   - If you've made significant changes to the extension's structure or manifest
   - You may need to restart VSCode completely (close and reopen)
   - In some cases, you might need to run the command "Developer: Restart Extension Host"
