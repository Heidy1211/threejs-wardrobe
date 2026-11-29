# Wearmuse Three.js Wardrobe Demo

A plain JavaScript Three.js demo featuring an interactive 3D fitting room, outfit previews, equip/unequip controls, and a demo in-game coin purchase flow. Purchased items, coin balance, equipped outfit, and saved garment URLs persist in `localStorage`.

## Run locally

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`). Use a local web server; opening `index.html` directly will not work with ES modules.

## Try the demo

- Drag the 3D view to rotate and scroll to zoom.
- Select an outfit, choose **Preview look**, then **Buy** or **Equip** it. You start with 1,200 demo coins; purchases are not real payments.
- **Unequip current outfit** returns to the base character.
- Refresh the page to restore purchased items, coin balance, and the equipped outfit. **Reset demo** clears this saved state.

## Add your own models

Expand **Use your own 3D models** in the demo.

- Supported: `.glb`, `.gltf`, and `.obj`. For OBJ materials, select an `.obj` and its matching `.mtl` together in the character file picker; textures referenced by the MTL must be reachable alongside it.
- For a persistent setup, serve your files from the app (for example `public/models/avatar.glb`) and enter `/models/avatar.glb` as the character URL. For a clothing item, select that outfit, enter its model URL, and choose **Save to item**. The URL is saved locally, then the outfit will load again when equipped after refresh.
- File-picker previews use temporary browser object URLs and are not saved across refresh. Use stable URLs for persistence. A remote model host must allow browser CORS requests.
- Garment assets should be authored in the same coordinate system, scale, and origin as the avatar. This demo attaches garments at the scene origin and does not perform skinning retargeting or automatic fitting.

## Integrate with an existing Three.js game

The demo uses Three.js `0.180` and its official `GLTFLoader`, `OBJLoader`, and `MTLLoader` add-ons. Reuse the outfit catalog, persistence helpers, and model-loading functions in `src/wardrobe.js`; adapt `applyDemoOutfit`/`showGarment` to add or remove objects from your existing scene and connect purchase/equip actions to your game inventory. The included wallet is client-side demo state only—not secure currency or a payment system.
