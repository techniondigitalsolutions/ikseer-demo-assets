# Ikseer hero artwork report

## WebP banners

| File | Dimensions | Bytes |
| --- | ---: | ---: |
| `skincare-desktop.webp` | 1920 × 800 | 34,868 |
| `skincare-tablet.webp` | 1280 × 533 | 19,922 |
| `skincare-mobile.webp` | 900 × 1125 | 30,778 |
| `supplements-desktop.webp` | 1920 × 800 | 31,280 |
| `supplements-tablet.webp` | 1280 × 533 | 18,110 |
| `supplements-mobile.webp` | 900 × 1125 | 29,482 |
| `coldchain-desktop.webp` | 1920 × 800 | 51,292 |
| `coldchain-tablet.webp` | 1280 × 533 | 30,082 |
| `coldchain-mobile.webp` | 900 × 1125 | 49,064 |

All nine banners total 294,878 bytes. Each is under 150 KB.

## Source packshots

The files in `src/cut/` are 1200 × 1200 RGBA PNGs. Chrome renders them with a transparent canvas and the original contact shadows.

| File | Bytes | File | Bytes |
| --- | ---: | --- | ---: |
| `IK-ME-13.png` | 255,207 | `IK-SK-08.png` | 482,113 |
| `IK-ME-15.png` | 356,599 | `IK-SU-01.png` | 390,931 |
| `IK-ME-16.png` | 341,838 | `IK-VI-01.png` | 347,209 |
| `IK-SK-02.png` | 261,761 | `IK-VI-03.png` | 300,217 |
| `IK-SK-03.png` | 436,138 | `IK-VI-05.png` | 328,642 |
| `IK-SK-05.png` | 404,887 | | |

## Re-render and verification

Run `python banners/render-banners.py` from the repository root with Node.js 24+, Chrome or Edge, and Python 3.10+ with Pillow and WebP support. The script regenerates the source packshots and all nine banners. `IKSEER_BROWSER` can point to a custom Chrome or Edge executable.

I opened the exported WebPs and examined the transparent PNGs over mist green. Product edges showed no white boxes, and the label centres were fully opaque. All three supplements fit inside the narrowest centered split crop from the theme’s aspect-ratio presets. Checksums matched for all 115 existing catalogue, category, and brand PNGs.

Desktop and tablet match the theme's 12:5 banner ("Standard"): desktop scenes keep their 1920 × 720 layout centred on a 1920 × 800 canvas, and the tablet file is the desktop render scaled to 1280 × 533. Mobile files are 4:5 for the theme's "Portrait" phone banner. The theme puts the Overlay and Split text card over the top of the image on phones, so the skincare and supplements mobile scenes keep their products in the lower half. Checked in the local storefront preview at 375, 900 and 1440 px: every slide fills the banner with no letterboxing.
