# POE2 Shadow Guide (source)

Electron app source. Build on Windows with Node.js 20+ installed.

```
npm install
npm start          # run from source
npm run dist       # dist\POE2-Shadow-Guide-Setup-<ver>.exe and dist\POE2-Shadow-Guide-Portable-<ver>.exe
```

## Releasing an update
1. Create the public GitHub repo `Khuugai/poe2-shadow-guide` (once).
2. Bump `version` in package.json (e.g. 1.0.1).
3. `set GH_TOKEN=<GitHub token with repo scope>` then `npm run release`.
   This uploads the installer and `latest.yml` to a GitHub Release.
4. Installed copies find it on next launch, download it, and offer "Restart now / Later".
   The portable .exe does not self-update.

## Notes
- appId `com.khuugai.poe2shadowguide` must never change, or updates break.
- Unsigned: SmartScreen warns on new installers. Updates still install.
- Saved place and ticks carry over between versions and between the old portable build and the installer.
- `build/icon.ico` is a placeholder; replace it with any 256x256+ .ico.
