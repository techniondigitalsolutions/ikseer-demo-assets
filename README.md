# Ikseer demo assets

Original artwork for the demo store of **Ikseer (إكسير)**, a Salla Twilight theme for pharmacies,
clinical skincare and supplements by [TechNion](https://tnion.com).

- `products/<SKU>/front.png`: packshots for the demo catalogue (`catalog.json`)
- `categories/<key>.png`: category art
- `brands/<key>.png`: brand wordmarks
- `banners/`: responsive storefront hero artwork and its source packshots
- `manifest.json`: SKU and key to file path
- `render.mjs`, `renderer/`: the renderer (HTML/SVG screenshotted with headless Chrome)

All brands, products and labels are **fictional** and made for this demo. They are not real products,
carry no real trademarks or barcodes, and make no health claims. Prices and stock in `catalog.json`
are demo data.

## Re-render the hero banners

From the repository root, run `python banners/render-banners.py` with Node.js 24+, Chrome or Edge,
and Python 3.10+ with Pillow and WebP support. Set `IKSEER_BROWSER` if the browser is outside the
standard Windows install paths. The script renders 11 transparent PNGs into `banners/src/cut/` and
composes all nine WebPs in `banners/` (desktop 1920 × 800 and tablet 1280 × 533, the theme's 12:5 banner;
mobile 900 × 1125, its 4:5 portrait banner, with products in the lower half under the phone text card). File sizes and layout checks are in the [banner report](banners/REPORT.md).

© TechNion Digital Solutions. Shared for the Ikseer demo store; not licensed for other use.
