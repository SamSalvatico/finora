# Vault In Time rollout

## Compatibility

| Surface | Retained names and contracts |
| --- | --- |
| Web | The manifest URL, implicit start URL, scope, and install identity. Browser storage keys, cookies, BroadcastChannel and lock names, and the `finoraReportOrigin` browser history field. |
| Android | `app.financiallife.companion` and its test variants, the existing signing key and alias, Expo slug `financial-life-companion`, URL scheme `financiallife`, and SecureStore identifiers. Upgrade with `adb install -r` or the normal installer. |
| macOS | Bundle ID `app.financiallife.desktop`, the local launcher notification, Keychain identifiers, and `~/Library/Application Support/Financial Life/financial-life.sqlite`. Replace the old app bundle after quitting it. The launcher and server retain their private `Financial Life: ` readiness prefix. |
| Backups | Format 1 still uses `application: "Financial Life"` and the existing checksum. Newly exported files use `vault-in-time`. Android can still clean up staged files from the previous release. |
| Drive sync | Existing OAuth client IDs and redirects, folder name and discovery rules, `financialLifeSync`, `financialLifeDataset`, and protocol identifiers. Existing Drive folders can still appear as **Financial Life**. |
| Development | The `@financial-life/*` workspace namespace, environment variables, existing dataset paths and API endpoints, and idempotent native privacy patch markers and symbols. |

The old identity kit, naming research, past decisions, and earlier verification screenshots retain their original labels.

## Owner actions

- In the existing Google Cloud project, update the OAuth consent display name and logo. Review the support and privacy links. Follow Google's verification and publication process for a production branding update. Preserve the client IDs, redirect settings, and grants. [Google branding verification](https://developers.google.com/identity/verification/authentication-verification)
- Review the release listings and replace old titles, screenshots, and download labels for the next release. Release pages were unavailable in the public check. The repository remote and support links still point to `SamSalvatico/finora`.
- Confirm the repository and domain decisions before changing the remote, publishing, or purchasing a domain. The [naming research](../naming-research.md) records the registry check. Registrar purchase availability and trademark registers are still unchecked.

## Verification

- The web tests checked unlock, backup and restore, Reports, and Sync. The tutorial screenshot uses fictional records and shows an ending value of 780.00 EUR.
- The previous macOS package created the fixture database and format 1 backup. The new package opened the same database and restored that backup. The pilot launched and served the new title. The bundle contains the expected executable, icon, and menu strings.
- The signed Android upgrade kept the same package and certificate. The previous APK imported a fictional backup. After an in-place install, the new APK accepted the same test PIN and reported the same 1931.18 EUR total. Light mode showed the coin and VIT in the header. At 130% scale in dark mode, the emulator caption covered the app header in both versions. The accessibility tree showed the new header label and the amount remained visible.
- A local Drive fixture joined the original folder without creating an additional one. Live Google consent and cloud sync require an owner check.
