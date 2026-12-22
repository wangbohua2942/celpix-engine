# celpix-engine

Zero-dependency, DOM-free TypeScript algorithms for 2D sprite sheet packing, engine metadata export, grid guessing, 4-neighbor BFS sprite slicing, chroma keying, playback sequencing, and Friday Night Funkin' Sparrow v2 / Starling XML parsing.

Powering the six free local browser tools at **[Celpix](https://celpix.app/)**:
- [Sprite Sheet Maker](https://celpix.app/) — Pack PNG frames into horizontal, vertical, or custom-column grid sheets with bottom-center foot alignment and 6 engine exporters
- [Sprite Animator](https://celpix.app/tools/sprite-animator/) — Sequence frames or sliced sheets with onion skin, flip, and Loop / Ping-Pong / Once preview
- [Spritesheet to GIF](https://celpix.app/tools/spritesheet-to-gif/) — Auto-detect rows/columns, chroma-key solid backgrounds, export transparent GIFs
- [GIF to Sprite Sheet](https://celpix.app/tools/gif-to-spritesheet/) — Decode animated GIFs with GIF89a disposal handling and export PNG sheets with metadata
- [Sprite Sheet Slicer](https://celpix.app/tools/sprite-sheet-slicer/) — Split uniform grids or auto-detect disconnected sprites into a transparent PNG ZIP
- [FNF Spritesheet to GIF](https://celpix.app/tools/fnf-spritesheet-to-gif/) — Parse Sparrow v2 XML atlases with `frameX`/`frameY` offsets and `rotated="true"` handling

## What is included

- **Uniform packing (`computePackLayout`)**: Horizontal, vertical, or custom-column grid packing with `center` or `bottom-center` (feet) alignment and cell padding.
- **Engine metadata export (`generateAtlasMetadata`)**: Outputs `hash` (Aseprite / TexturePacker JSON Hash), `phaser` (Phaser 3 atlas JSON), `unity` (`GridByCellSize` JSON with flipped bottom-left Y origin), `godot` (Godot 4 `SpriteFrames .tres`), `sparrow` (Sparrow v2 XML round-trippable with `parseSparrowXml`), and `css` (`steps(N)` keyframes).
- **Grid helpers (`computeGridSlices`, `guessSpriteGrid`)**: Frame-range grid slicing and aspect-ratio heuristics for strips and square sheets.
- **4-neighbor BFS slicing (`detectSpriteBounds`)**: Iterative breadth-first search over raw RGBA `Uint8ClampedArray` alpha channels using a preallocated `Int32Array` queue, with noise filtering (`minPixels`) and jitter-tolerant row-major sorting.
- **Chroma key (`applyChromaKey`, `hexToRgb`, `rgbToHex`)**: Squared Euclidean RGB distance keying.
- **Sparrow / Starling XML parser (`parseSparrowXml`)**: Pure regex attribute parser (no `DOMParser` dependency), grouping `<SubTexture>` entries by animation prefix while respecting trimmed `frameX`/`frameY`/`frameWidth`/`frameHeight` and `rotated="true"`.
- **Playback order (`buildPlaybackSequence`)**: Generates frame index arrays for `loop`, `ping-pong`, and `once` modes so live previews and exported GIFs stay in sync.

## Quick example

```ts
import {
  computePackLayout,
  generateAtlasMetadata,
  parseSparrowXml,
  buildPlaybackSequence,
} from "./src/sprite-engine.js";

const plan = computePackLayout(
  [
    { width: 48, height: 64, name: "walk_0.png" },
    { width: 48, height: 56, name: "walk_1.png" },
  ],
  "horizontal",
  2,
  { align: "bottom-center" }
);

const godotTres = generateAtlasMetadata(plan, "godot", 12, "hero.png");
console.log(godotTres.filename); // "celpix-frames.tres"

const seq = buildPlaybackSequence(4, "ping-pong");
console.log(seq); // [0, 1, 2, 3, 2, 1]

const parsed = parseSparrowXml(generateAtlasMetadata(plan, "sparrow", 24, "hero.png").content);
console.log(parsed.animations[0].prefix); // "walk"
```

## Current scope and limitations

- Uniform cells only — no MaxRects tight rectangle packing, polygon mesh packing, frame trimming, power-of-two resizing, or pixel extrusion yet.
- 4-neighbor BFS splits disconnected floating effects (like detached weapon trails) into separate boxes and does not follow diagonal-only 1-pixel bridges.
- Regex Sparrow XML parsing handles standard Adobe Animate, Psych Engine, and TexturePacker v2 outputs, not nested comments inside attributes or multi-page atlases.

## Development

```bash
npm install
npm test
npm run typecheck
npm run build
```

## Links

- Web tools: https://celpix.app/
- Studio facts & privacy model: https://celpix.app/about/
- Feedback: `feedback@celpix.app`

## License

MIT
