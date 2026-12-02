# Finora — Minted Moment usage

A clock engraved into a thick coin identifies your finances in the present moment. The coin has a closed face, two clock hands, and an engraved edge.

## Choose the file

| Placement | File in `svg/` |
| --- | --- |
| White, pale, or yellow background | `finora-horizontal-graphite.svg` |
| Graphite background | `finora-horizontal-on-dark.svg` |
| Dark single-colour printing | `finora-horizontal-black.svg` |
| Light single-colour printing | `finora-horizontal-white.svg` |
| Compact placement | Matching `stacked` or `symbol` file |
| Name alone | Matching `wordmark` file |
| A 16–24 px symbol | `finora-symbol-small.svg` |

Use PNG when the application does not support SVG. Yellow variants are for dark backgrounds. Reversed versions have a thinner coin rim and wider engraved grooves for optical balance.

## Space and size

Keep clear space equal to the coin rim width: 24 units for a visible coin width of 192 units. For the wordmark alone, use the i-dot height. Add this space outside the artwork when needed.

| Drawing | Minimum screen size | Suggested print minimum |
| --- | --- | --- |
| Horizontal | 160 px wide | 32 mm wide |
| Stacked | 140 px wide | 28 mm wide |
| Wordmark | 96 px wide | 22 mm wide |
| Detailed symbol | 32 px canvas | 8 mm visible coin width |
| Reduced symbol or favicon | 16 px canvas | Use the detailed drawing for print |

The reduced drawing removes the five edge grooves and uses a wider rim and stronger hands. The supplied favicon uses this drawing on yellow. Larger app icons keep the detailed coin.

Screen sizes were checked in rendered previews. Print sizes require a proof on the intended material.

## Colour

| Colour | HEX | RGB | CMYK estimate |
| --- | --- | --- | --- |
| Signal Yellow | `#F4D53F` | 244, 213, 63 | 0, 13, 74, 4 |
| Graphite | `#20232B` | 32, 35, 43 | 26, 19, 0, 83 |
| White | `#FFFFFF` | 255, 255, 255 | 0, 0, 0, 0 |

Graphite on yellow has a contrast ratio of 10.80:1. White on Graphite has a ratio of 15.71:1. Use Graphite on white. Keep yellow artwork on dark backgrounds.

CMYK values are arithmetic estimates. Convert with the printer's production profile. Select a physical swatch before spot-colour printing.

## Icons

Web: use `icons/web/favicon.svg` or `favicon.ico` for browser tabs. The ICO includes 16, 32, and 48 px drawings. Use the supplied touch icon, 192/512 PNGs, and maskable icon for application installation.

Android: use `icons/android/launcher-icon.png` for the full-background source. Pair `adaptive-foreground.png` with background `#F4D53F`. The foreground is transparent and fits inside the central safe circle. Use `monochrome.png` for themed icons. Let the operating system apply its mask.

The manifest uses paths relative to its own directory. The HTML snippet and Expo settings are examples; adjust paths during integration.

## Typography and handling

The original wordmark remains constructed from vector paths. It requires no installed font. Keep the existing system sans-serif for interface text.

Scale the artwork uniformly. Keep the supplied spacing and coin angle. Use the prepared reversed files on dark backgrounds. Preserve the clock hands and engraved edge in the detailed drawing.

Avoid stretching, rotation, new colours, shadows, gradients, or changes to the lockup proportions.

The SVG masters are RGB artwork for screens and production conversion. The artwork has not received trademark or reverse-image clearance.
