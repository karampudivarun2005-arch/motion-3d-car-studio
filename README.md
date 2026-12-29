# MOTION | Interactive 3D Car Studio

An independent, AI-assisted automotive portfolio project for Varun Karampudi. The five featured models are BMW M4 F82, Lexus ES Hybrid, Ford Mustang Shelby GT500, Mercedes-AMG GT and Audi RS Q8. Explore real 3D geometry, orbit the camera, customize the model and, for the BMW, open the door and inspect the cockpit. The primary viewer uses Three.js WebGL with a reduced-detail software 3D fallback.

## Run locally

This is a buildless static website. Serve the project directory with `python -m http.server 8000`, then open `http://localhost:8000`. No API keys, account, or remote model service required. All featured assets are hosted locally.

## Attribution

The site is an unofficial portfolio demonstration and is not affiliated with any manufacturer. See the visible credits in `index.html` and original artists' URLs in `extra-cars.js`; the adapted vehicle meshes are licensed CC BY 4.0. BMW M4 F82 by Black Snow, adapted by Alacars. Other featured assets by GT Cars / Mona x Supercars, Jiaxing, Yan Carvalho, and DisneyCars. See https://alacars.net/lisanslar and https://creativecommons.org/licenses/by/4.0/. Additional concept assets by Vinish.dev (CC BY 4.0). Three.js and Meshoptimizer code are distributed under their included MIT license notices in `vendor/`.
