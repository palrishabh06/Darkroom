# DARKROOM — Photo Editing Studio

An original Lightroom-inspired browser photo editor built with React and Vite.

## Requirements
- Node.js 18 or newer
- npm

## Run locally
```bash
npm install
npm run dev
```
Open the local URL printed by Vite.

## Production build
```bash
npm run build
npm run preview
```

## Included
- Upload JPG, PNG and WebP images
- Canvas-based local editing
- Exposure, brightness, contrast, highlights and shadows
- Temperature, tint and saturation
- Vignette, grain and fade
- Six presets
- Before/after comparison
- Crop aspect ratios and rotation
- Undo and redo
- JPEG, PNG and WebP export
- Save editing settings in browser localStorage
- Pro subscription modal (demo only)

## Important production notes
The app edits images locally in the browser. The Pro checkout is deliberately a demo and does not collect payment. Before charging customers, integrate a payment provider (for example Razorpay in India) through a secure backend, verify payment signatures server-side, and implement subscription status on the server. Never put secret API keys in frontend code.

The AI Lab contains a working auto-enhance shortcut and clearly marked placeholders for future AI services. Background removal and generative editing require a separate model/API integration.

Saved projects store editing settings only, not the original image. Keep the original image available to continue editing.


Subscription demo: DARKROOM Pro is displayed at $29/month. The checkout button is still a demo notification; connect your Dodo Payments merchant account and implement verified checkout/webhook handling before accepting real payments.
