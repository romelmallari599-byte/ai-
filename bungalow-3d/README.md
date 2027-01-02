# Bungalow 3D

An interactive 3D bungalow on a 9 × 23 m lot, made with Three.js. Every file is in this folder, including Three.js, so it also runs without internet (only the web fonts fall back to system fonts).

## How to open it

Double-clicking `index.html` does not work, because browsers block modules on `file://`. Run it on a small server:

```bash
cd bungalow-3d
npm start            # or: node serve.mjs
```

Or with Python:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in Chrome, Edge or Firefox. Make sure hardware acceleration is on in the browser so that the graphics card is used.

## Controls

| View | Control |
| --- | --- |
| Front, Back, Plan, Inside | Drag: rotate. Scroll or pinch: zoom. Right-drag or two fingers: move |
| Walk | Drag: look. Arrows or WASD: walk. Doors open by themselves as you come near |
| Camera angles | Fixed cameras outside and inside |
| Roof | Take the roof off or put it back. A slider sets how high the walls are cut |
| Quality | Low (phones), Medium, High (RX 6600), Ultra |

While the camera moves, one fast frame is drawn. When it stops, 32 to 256 frames are averaged to clean up shadows and edges.

## Files

- `plan.js`: every size, wall, door, window and plant. Start here to change the house.
- `build.js`: turns `plan.js` into 3D.
- `app.js`: cameras, controls, quality and rendering.
- `baked.js`, `light/`: light computed in Blender Cycles (sun, sky and bounced light). Bake it again after changing walls or furniture.
- `models/`, `tex/`: scanned furniture, plants and materials, and the car.
- `steps.js`, `sound/`: footsteps in Walk mode.
- `vendor/`: Three.js r160 (MIT).

## Asset licences

Poly Haven and ambientCG: CC0. EZ-Tree and Three.js: MIT. Footsteps (`sound/`): Kenney, CC0. Sounds in the video: Kenney and OpenGameArt (CC0); piano: Salamander Grand Piano V3 by Alexander Holm, CC BY 3.0. The car was modelled for this project; it is not an official Toyota model.
