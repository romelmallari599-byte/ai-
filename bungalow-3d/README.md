# Bungalow 3D

Interactive na 3D ng bungalow sa 9 × 23 m na lote, gawa sa Three.js. Kasama na sa folder ang lahat ng file, pati ang Three.js, kaya gumagana ito kahit walang internet (system font lang ang lalabas kapag offline).

## Paano buksan

Hindi puwedeng i-double click ang `index.html`, kasi hinaharang ng browser ang mga module sa `file://`. Patakbuhin ito sa maliit na server:

```bash
cd bungalow-3d
npm start            # o: node serve.mjs
```

O kung Python ang mayroon ka:

```bash
python3 -m http.server 8080
```

Tapos buksan ang `http://localhost:8080` sa Chrome, Edge o Firefox. Siguraduhing naka-on ang hardware acceleration ng browser para RX 6600 ang gamitin.

## Mga kontrol

| Saan | Kontrol |
| --- | --- |
| Labas, Likod, Plan, Loob | Drag: ikot. Scroll o pinch: zoom. Right-drag o dalawang daliri: lipat |
| Maglakad | Drag: tingin. Arrows o WASD: lakad. Kusang bumubukas ang mga pinto kapag lumapit |
| Mga anggulo | Nakapirming camera sa labas at loob |
| Bubong | Tanggalin o ibalik ang bubong. May slider para sa taas ng hiwa ng pader |
| Kalidad | Mababa (cellphone), Katamtaman, Mataas (RX 6600), Ultra |

Kapag gumagalaw ang camera, isang mabilis na frame lang ang ipinapakita. Kapag huminto, pinagsasama ang 32 hanggang 256 na frame para luminis ang mga anino at gilid.

## Mga file

- `plan.js`: lahat ng sukat, pader, pinto, bintana at halaman. Dito magsimula kung may babaguhin.
- `build.js`: gumagawa ng 3D mula sa `plan.js`.
- `app.js`: camera, controls, kalidad at render.
- `baked.js`, `light/`: ilaw na kinuwenta sa Blender Cycles (sikat ng araw, langit at talbog ng ilaw). Kapag binago ang pader o muwebles, kailangang i-bake ulit ito.
- `models/`, `tex/`: mga scanned na muwebles, halaman at materyales.
- `steps.js`, `sound/`: yapak sa Lakad mode.
- `vendor/`: Three.js r160 (MIT).

## Lisensya ng mga asset

Poly Haven at ambientCG: CC0. EZ-Tree at Three.js: MIT. Mga yapak (`sound/`): Kenney, CC0. Mga tunog sa video: Kenney at OpenGameArt (CC0); piano: Salamander Grand Piano V3 ni Alexander Holm, CC BY 3.0.
