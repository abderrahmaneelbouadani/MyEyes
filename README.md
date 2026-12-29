# MyEyes — Private Offline Vault

A personal, installable PWA for passwords, notes, and tasks/checklists. Everything stays on your device: no backend, no account, no analytics, no paid services.

- Premium minimalist iPhone-first interface (dark + light, native SF Pro on Apple devices with locally bundled [DM Sans](public/fonts/OFL-DM-Sans.txt) (OFL-1.1) elsewhere, soft electric purple `#9B72F8` / `#7954DF` accent, layered 3D ambient Home backdrop, grouped surfaces with hairline separators, Lucide outline icons, native-style sheets, bottom tab bar, safe-area support, mobile-only zoom-locked viewport)
- Password manager with real locally bundled brand logos ([simple-icons](https://simpleicons.org), CC0-1.0), cryptographically secure generator, reveal/copy, search, categories
- Encrypted notes with pinning and categories
- Tasks with checklists, priorities, due dates, and progress
- AES-256-GCM encryption via Web Crypto, PBKDF2-SHA256 key derivation, auto-lock + manual lock
- Encrypted backup export/import with integrity verification
- Optional passkey / Face ID unlock **only** where WebAuthn PRF is supported (no fake biometrics)
- Offline after first load; installable on iPhone via Safari **Add to Home Screen**

## Run locally

Requires Node.js 20+.

```bash
npm install
npm run dev       # local development
npm test          # vitest security/backup/generator tests
npm run build     # production build into dist/
npm run preview   # serve the production build locally
```

For iOS install testing and WebAuthn/passkeys you need **HTTPS** (or `localhost` on the same device). `npm run dev` / `npm run preview` are fine on a computer; serving over LAN HTTP will disable Web Crypto-dependent features in some browsers and will not allow installation on iPhone.

## Free HTTPS deployment (GitHub Pages)

GitHub Pages serves HTTPS for free and works with this project's relative asset paths (`base: './'` in `vite.config.ts`).

1. Create a GitHub repository and push this folder (excluding `node_modules/` and `dist/`).
2. In repository **Settings → Pages → Build and deployment**:
   - Source: **GitHub Actions**
   - Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy MyEyes
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run build
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

3. After the workflow finishes, open `https://<username>.github.io/<repo>/` over HTTPS.
4. Wait for the app to load once (this caches the JS, CSS, icons, and manifest for offline use), then add it to your Home Screen.

Other static HTTPS hosts (Cloudflare Pages, Netlify, Vercel static) also work — publish the `dist/` folder with no server-side code or redirects that strip the path prefix. If you deploy under a subpath, no config changes are needed because assets are relative.

> When you ship a new version, bump `CACHE_NAME` in `public/service-worker.js` so returning devices refresh their offline cache.

## Install on iPhone (Safari)

1. Open the HTTPS URL in **Safari** (not Chrome/Firefox on iOS — they cannot add web apps to the Home Screen).
2. Tap the **Share** button (square with an up arrow).
3. Scroll down and tap **Add to Home Screen**.
4. Confirm the name **MyEyes** and tap **Add**.
5. Launch MyEyes from the Home Screen — it opens standalone without Safari's address bar.

Notes:
- Data is tied to the browser/site origin. On iOS, Home Screen web apps use their own storage; deleting the Home Screen app or clearing Safari website data removes the local vault. **Export an encrypted backup first.**
- Offline works after the first successful load. On first launch, load once while online to cache the app.

## How your data is protected

Implemented in `src/lib/crypto.ts`, `src/lib/vault.ts`, `src/lib/passkey.ts`, and `src/lib/backup.ts`:

| Layer | Details |
| --- | --- |
| Master Password | Minimum 8 characters, confirmed on setup, **never stored or transmitted**, not recoverable |
| Key derivation | PBKDF2-HMAC-SHA256, 310,000 iterations, unique 16-byte random salt per vault |
| Key hierarchy | Derived KEK wraps a random 256-bit Vault Data Key (VDK); KEK and VDK `CryptoKey`s are non-extractable |
| Record encryption | AES-256-GCM, 128-bit auth tag, fresh random 12-byte IV per encryption, AAD binds ciphertext to vault version and record ID |
| Storage | IndexedDB holds only ciphertext, IVs, salt, wrapped VDK, and a verifier — no plaintext secrets |
| Locking | Manual Lock now + configurable inactivity auto-lock (1–30 min); decrypted session key is discarded and sensitive byte buffers are zeroized where possible |
| Backup | Separate passphrase-derived KEK wraps the VDK; payload is AES-256-GCM encrypted with a SHA-256 integrity checksum; verified before import |
| Password generator | `crypto.getRandomValues()`, configurable length and character sets |
| Passkey / Face ID | Uses WebAuthn **PRF** output → HKDF-SHA256 → wraps the VDK; registration is refused if PRF output is missing, so there is no fake biometric unlock |

### Security limits to know

- **No recovery:** If you forget your Master Password and have no encrypted backup (or forget the backup passphrase), the existing vault cannot be decrypted. On the lock screen, **Forgot Master Password?** allows erasing the local vault to start over with a new Master Password; this permanently deletes all encrypted records on that browser origin. Keep a backup stored separately from its passphrase.
- **Device compromise:** Encryption at rest protects stored data; it cannot protect against malware, a jailbroken OS, or someone who knows your Master Password while the vault is unlocked.
- **Clipboard:** Copying a secret places it in the OS clipboard. The 20-second auto-clear is best-effort and **cannot be guaranteed on iOS Safari** because the browser may require a fresh user gesture before writing to the clipboard.
- **Passkey / Face ID:** Requires HTTPS, a platform authenticator, a valid RP ID, and the WebAuthn PRF extension. Support in iOS Safari depends on the iOS version and authenticator; if unavailable, the app clearly reports that and requires your Master Password. Face ID unlock has **not** been verified on a physical iPhone in this project.
- **Local storage lifetime:** Everything is local to the device/browser origin. There is no sync across devices; move data using encrypted backups.
- **Sheet / iframe contexts:** Web Crypto and WebAuthn require a secure context; embedded previews or non-HTTPS LAN origins may block encryption or passkey setup.

## Project structure

```
src/
  lib/          crypto, vault, passkey, backup, generator, db, clipboard, settings, format
  context/      ThemeContext, ToastContext, VaultContext (session, CRUD, auto-lock)
  components/   Icons, ui, Header, BottomNav, ServiceIcon, Sheet, ConfirmDialog, LockScreen, PasswordGenerator, EmptyState
  screens/      HomeScreen, PasswordsScreen, NotesScreen, TasksScreen, SettingsScreen
  index.css     Purple minimalist iOS design system (dark/light tokens, grouped surfaces, motion)
public/         manifest.webmanifest, service-worker.js, icons, favicon.svg
scripts/        icon generator (scripts/generate-icons.mjs)
src/lib/vault.test.ts  automated security, persistence, backup, and generator tests
```

## Verification status

- `npm test` — 9 automated tests covering crypto/AAD, setup/unlock, encrypted CRUD, master-password change, passkey-wrap preservation, backup integrity/tamper detection/restore, and password generation.
- `npm run build` — TypeScript + Vite production build passes.
- Browser smoke test — setup, unlock, lock/unlock, password CRUD + generator + reveal, notes + pinning, tasks + checklists + completion, theme toggle, and backup export/verify/import were exercised against the production build.
- **Not tested on real hardware:** iPhone Safari Add to Home Screen behavior and WebAuthn PRF / Face ID unlock. Treat passkey unlock as capability-gated and verify it on your own device before relying on it.
