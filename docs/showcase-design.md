# Vault In Time showcase design

## Purpose

The public showcase helps people who manage their own cash and investments understand Vault In Time. It gives equal weight to two benefits. Visitors can see how their finances change over time, and their financial records stay on their device. Google Drive sync is optional.

The site has two promotional pages. The main links lead through the product story. GitHub and Documentation links sit in the footer.

## Two Promises layout

Use the existing Vault In Time logo, Signal Yellow, Graphite, and system typography from the [brand guide](brand/vault-in-time/README.md) and [design system](../DESIGN.md).

| Page | Content and layout |
| --- | --- |
| Home | Two panels share the first screen. The yellow panel shows how cash and investments change over time, with an image of Web Reports. The graphite panel explains on-device records and optional Drive sync, with an image of the Android transaction editor. Each panel links to the matching section of Product Tour. |
| Product Tour | Visitors can jump to Web reports or Android records. Each section shows a larger screenshot and explains the task it illustrates. Visitors can open each full-size image. |

On wide screens, Home uses equal columns. At 768 px and below, the panels stack in rows, with financial history first. Both headings have the same size and weight. Keep the previews compact on phones so both headings appear within the first screen at the reference sizes.

Use screenshots from the actual web app and Android companion. Use fictional records and label them as sample records. The [first-report tutorial](first-report.md) supplies a reproducible web example. Keep supporting text and image descriptions meaningful at widths where screenshot details are small.

## Motion

Use CSS View Transitions to carry the matched product screenshots from Home into Product Tour. Use a short transition of about 380 ms and keep the rest of the page still during normal reading. With reduced motion or in browsers that lack support, links use standard page navigation.

## Files and deployment

Keep the site in the existing repository. Put `index.html`, `tour.html`, the shared stylesheet, and public assets in `showcase/`. The site uses plain HTML and CSS and can deploy independently of the application build and local API.

Configure the repository's GitHub Pages source as GitHub Actions. Run the workflow when showcase files or the workflow change on `main`, and allow a manual run. Upload and deploy only `showcase/`. Use relative paths for internal links and assets so the pages work under the `/vault-in-time/` project path.

## Acceptance checks

- Open Home and Product Tour at 1440 × 900, 390 × 844, and 320 × 740. Verify the layout, both Home headings, and the absence of horizontal scrolling.
- Follow the header, section, screenshot, and footer links. Verify keyboard focus and that all local assets load under the GitHub Pages project path.
- Use one supporting browser to verify the Home-to-Tour transition with normal motion. Repeat with reduced motion and verify that the destination still loads.
- Check the deployed GitHub Pages URL and both pages after the workflow completes.
