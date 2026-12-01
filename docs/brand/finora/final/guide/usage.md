# Finora — logo usage

**Confluence:** separate finances brought into one clear picture. The three panels remain distinct within one shared outline.

## Choose the file

| Use | File in `svg/` |
| --- | --- |
| White or pale background | `finora-horizontal-graphite.svg` |
| Graphite navigation or dark background | `finora-horizontal-on-dark.svg` |
| Yellow background | `finora-horizontal-graphite.svg` |
| Single-colour dark printing | `finora-horizontal-black.svg` |
| Single-colour light printing | `finora-horizontal-white.svg` |
| Compact or square placement | Use the matching `stacked` or `symbol` file |
| Wordmark without the symbol | Use the matching `wordmark` file |

Use the supplied PNG when SVG is not supported. The `yellow` variants are for dark backgrounds.

## Space and size

Keep clear space around the visible logo equal to the horizontal channel in its symbol: 24 units for a 192-unit symbol body.
For the wordmark alone, use the height of its i-dot as clear space. Allow this space outside the artwork when needed.

| Version | Minimum screen size | Suggested print minimum |
| --- | --- | --- |
| Horizontal | 160 px wide | 32 mm wide |
| Stacked | 140 px wide | 28 mm wide |
| Wordmark | 96 px wide | 22 mm wide |
| Standard symbol | 24 px canvas | 6 mm visible body |
| Small symbol or favicon | 16 px canvas | Use the standard drawing for print |

Screen sizes were checked in rendered previews. Print sizes are starting points; proof them on the intended material.

## Colour

| Colour | HEX | RGB | CMYK estimate |
| --- | --- | --- | --- |
| Signal Yellow | `#F4D53F` | 244, 213, 63 | 0, 13, 74, 4 |
| Graphite | `#20232B` | 32, 35, 43 | 26, 19, 0, 83 |
| White | `#FFFFFF` | 255, 255, 255 | 0, 0, 0, 0 |

Graphite on yellow has a contrast ratio of 10.80:1. White on graphite has a ratio of 15.71:1.
Use graphite on white. Use the supplied on-dark version on graphite. Keep yellow artwork off white backgrounds.
CMYK values are arithmetic estimates. Convert with the printer's production profile. A Pantone match is not assigned; select a physical swatch before spot-colour printing.

## Icons

Use `icons/web/favicon.svg` or `favicon.ico` for browser tabs. The small drawing has wider channels for legibility.
Use the supplied 192/512 PNGs and maskable icon for web applications. Copy `head-snippet.html` and adjust asset paths.
The Android launcher source has a full yellow background. Let the operating system apply its mask.
Use `adaptive-foreground.png` with background colour `#F4D53F`. The foreground is transparent and fits inside the central safe area.
Use `monochrome.png` for themed Android icons. `expo-config.json` shows the asset settings; adjust paths for the app.

## Typography and handling

The wordmark uses constructed vector paths. It has no font dependency. Keep the platform's existing system sans-serif for interface text.
Scale the logo uniformly. Keep the supplied spacing and orientation. Place it on a clear surface.
Use the prepared reversed files; their symbol channels are slightly wider for optical balance.
Avoid stretching, rotation, shadows, gradients, outlines, new colours, and rearranging the panels.

The kit contains RGB artwork for screens. Use the SVG masters for production conversion.
The artwork has not received trademark clearance. Obtain a professional trademark and similarity search before launch.
