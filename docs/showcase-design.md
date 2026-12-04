# Vault In Time showcase design

## Purpose

The public showcase helps people who manage their own cash and investments understand Vault In Time. It gives equal weight to two benefits. Visitors can see how their finances change over time, and their financial records stay on their device. Google Drive sync is optional.

The showcase is one scrolling page. Header links jump to Reports, Android, macOS, and Data & Sync. GitHub and Documentation links sit in the footer.

## Sections

Use the existing Vault In Time logo, Signal Yellow, Graphite, and system typography from the [brand guide](brand/vault-in-time/README.md) and [design system](../DESIGN.md).

| Section | Content and layout |
| --- | --- |
| Two Promises | The yellow panel shows Web Reports. The graphite panel shows the Android transaction editor. The text and screenshot in each panel link to the matching section below. |
| Web Reports | Explain how to compare cash and investments over a chosen period. Link the larger screenshot to the full-size image. |
| Android records | Explain how to record a trade offline. Link the larger screenshot to the full-size image. |
| Install on Mac | Show the macOS app icon. Describe the pilot build for Macs with Apple silicon and link to the [macOS setup instructions](macos-distribution.md). |
| Build your financial history | Use the fictional tutorial data to show how one purchase, a cash balance, and a price change appear in Reports. |
| Data & Sync | Explain on-device storage, optional Google Drive sync, and JSON backup and restore. |
| Try it with sample records | Link to the [first-report tutorial](first-report.md). |

On wide screens, Two Promises uses equal columns. At 768 px and below, the panels stack in rows, with financial history first. Both headings have the same size and weight. Keep the previews compact on phones so both headings appear within the first screen at the reference sizes.

Use screenshots from the actual web app and Android companion. Use fictional records and label them as sample records. Keep supporting text and image descriptions meaningful at widths where screenshot details are small.

## Motion

Use standard HTML anchors for section links. Use CSS smooth scrolling when the visitor allows motion. With reduced motion or in a browser that lacks support, each link goes directly to its section.

## Files and deployment

Keep `index.html`, the shared stylesheet, and public assets in `showcase/`. The site uses plain HTML and CSS and can deploy independently of the application build and local API.

Configure the repository's GitHub Pages source as GitHub Actions. Run the workflow when showcase files or the workflow change on `main`, and allow a manual run. Upload and deploy only `showcase/`. Use relative paths for internal links and assets so the page works under the `/vault-in-time/` project path.

## Acceptance checks

- Open the showcase at 1440 × 900, 390 × 844, and 320 × 740. Verify the layout, both Two Promises headings, and the absence of horizontal scrolling.
- Follow the header, section, screenshot, and footer links. Verify keyboard focus and that all local assets load under the GitHub Pages project path.
- Verify that section links scroll with normal motion and jump directly to their destinations with reduced motion.
- Check the deployed GitHub Pages URL and the section links after the workflow completes.
