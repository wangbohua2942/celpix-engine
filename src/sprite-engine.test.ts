import { describe, expect, it } from "vitest";
import {
  applyChromaKey,
  buildPlaybackSequence,
  compareNatural,
  computeGridSlices,
  computePackLayout,
  detectSpriteBounds,
  generateAtlasMetadata,
  guessSpriteGrid,
  hexToRgb,
  measureOpaqueBounds,
  parseSparrowXml,
  rgbToHex,
} from "./sprite-engine.js";

describe("computePackLayout", () => {
  const frames = [
    { width: 64, height: 64, name: "walk_0.png" },
    { width: 48, height: 64, name: "walk_1.png" },
    { width: 64, height: 64, name: "walk_2.png" },
    { width: 64, height: 64, name: "walk_3.png" },
  ];

  it("packs horizontal strip with padding and centered smaller frames", () => {
    const plan = computePackLayout(frames, "horizontal", 4);
    expect(plan.cols).toBe(4);
    expect(plan.rows).toBe(1);
    expect(plan.sheetWidth).toBe(64 * 4 + 4 * 3);
    expect(plan.sheetHeight).toBe(64);
    expect(plan.rects[1].x).toBe(68);
    expect(plan.rects[1].drawX).toBe(68 + 8);
  });

  it("packs grid layout into 2x2", () => {
    const plan = computePackLayout(frames, "grid", 2);
    expect(plan.cols).toBe(2);
    expect(plan.rows).toBe(2);
    expect(plan.sheetWidth).toBe(130);
    expect(plan.sheetHeight).toBe(130);
  });

  it("packs vertical strip into 1x4", () => {
    const plan = computePackLayout(frames, "vertical", 0);
    expect(plan.cols).toBe(1);
    expect(plan.rows).toBe(4);
    expect(plan.sheetHeight).toBe(256);
  });

  it("supports bottom-center (feet) alignment and custom grid columns", () => {
    const mixed = [
      { width: 32, height: 48, name: "idle_0.png" },
      { width: 40, height: 64, name: "atk_0.png" },
      { width: 32, height: 52, name: "idle_1.png" },
      { width: 32, height: 48, name: "idle_2.png" },
      { width: 32, height: 48, name: "idle_3.png" },
      { width: 32, height: 48, name: "idle_4.png" },
    ];
    const plan = computePackLayout(mixed, "grid", 2, { align: "bottom-center", columns: 3 });
    expect(plan.cols).toBe(3);
    expect(plan.rows).toBe(2);
    expect(plan.cellWidth).toBe(40);
    expect(plan.cellHeight).toBe(64);
    expect(plan.rects[0].drawY).toBe(16);
    expect(plan.rects[0].drawX).toBe(4);
    expect(plan.rects[3].drawY).toBe(82);
  });
});

describe("generateAtlasMetadata", () => {
  const plan = computePackLayout(
    [
      { width: 32, height: 32, name: "a.png" },
      { width: 32, height: 32, name: "b.png" },
    ],
    "horizontal",
    0
  );

  it("produces valid JSON Hash, Phaser 3, Unity, Godot .tres, CSS, and Sparrow XML", () => {
    const hash = JSON.parse(generateAtlasMetadata(plan, "hash", 10).content);
    expect(hash.frames["a.png"].duration).toBe(100);
    expect(hash.meta.size).toEqual({ w: 64, h: 32 });

    const phaser = JSON.parse(generateAtlasMetadata(plan, "phaser", 10).content);
    expect(phaser.textures[0].frames).toHaveLength(2);

    const unity = JSON.parse(generateAtlasMetadata(plan, "unity", 10).content);
    expect(unity.textureImporter.sliceMode).toBe("GridByCellSize");
    expect(unity.sprites[0].pivot).toEqual({ x: 0.5, y: 0.5 });

    const feetPlan = computePackLayout(
      [{ width: 32, height: 32, name: "a.png" }],
      "horizontal",
      0,
      { align: "bottom-center" }
    );
    const unityFeet = JSON.parse(generateAtlasMetadata(feetPlan, "unity", 10).content);
    expect(unityFeet.sprites[0].pivot).toEqual({ x: 0.5, y: 0 });

    const godot = generateAtlasMetadata(plan, "godot", 12);
    expect(godot.filename).toBe("celpix-frames.tres");
    expect(godot.content).toContain('type="SpriteFrames"');
    expect(godot.content).toContain('"speed": 12.0');

    const css = generateAtlasMetadata(plan, "css", 8);
    expect(css.content).toContain("steps(2)");
    expect(css.content).toContain("to { background-position: -64px 0px; }");

    const sparrow = generateAtlasMetadata(plan, "sparrow", 24, "hero.png");
    expect(sparrow.filename).toBe("celpix-sparrow.xml");
    const reparsed = parseSparrowXml(sparrow.content);
    expect(reparsed.imagePath).toBe("hero.png");
    expect(reparsed.totalSubTextures).toBe(2);
    expect(reparsed.animations).toHaveLength(2);

    const walkPlan = computePackLayout(
      [
        { width: 32, height: 32, name: "walk_00.png" },
        { width: 32, height: 32, name: "walk_01.png" },
      ],
      "horizontal",
      0
    );
    const walkXml = parseSparrowXml(generateAtlasMetadata(walkPlan, "sparrow", 24, "walk.png").content);
    expect(walkXml.animations).toHaveLength(1);
    expect(walkXml.animations[0].prefix).toBe("walk");
    expect(walkXml.animations[0].frames).toHaveLength(2);
  });

  it("generates accurate CSS animations for horizontal+gap, vertical+gap, full grid, partial grid, and single frame", () => {
    const fourFrames = [
      { width: 64, height: 64, name: "f0.png" },
      { width: 64, height: 64, name: "f1.png" },
      { width: 64, height: 64, name: "f2.png" },
      { width: 64, height: 64, name: "f3.png" },
    ];

    const hGap = computePackLayout(fourFrames, "horizontal", 4);
    const hGapCss = generateAtlasMetadata(hGap, "css", 8).content;
    expect(hGapCss).toContain("animation: celpix-play 0.50s steps(4) infinite;");
    expect(hGapCss).toContain("to { background-position: -272px 0px; }");

    const vGap = computePackLayout(fourFrames, "vertical", 4);
    const vGapCss = generateAtlasMetadata(vGap, "css", 8).content;
    expect(vGapCss).toContain("animation: celpix-play 0.50s steps(4) infinite;");
    expect(vGapCss).toContain("to { background-position: 0px -272px; }");

    const gridGap = computePackLayout(fourFrames, "grid", 4, { columns: 2 });
    const gridGapCss = generateAtlasMetadata(gridGap, "css", 8).content;
    expect(gridGapCss).toContain("animation: celpix-play 0.50s steps(1, end) infinite;");
    expect(gridGapCss).toContain("0% { background-position: 0px 0px; }");
    expect(gridGapCss).toContain("25% { background-position: -68px 0px; }");
    expect(gridGapCss).toContain("50% { background-position: 0px -68px; }");
    expect(gridGapCss).toContain("75% { background-position: -68px -68px; }");
    expect(gridGapCss).toContain("100% { background-position: 0px 0px; }");

    const fiveFrames = [...fourFrames, { width: 64, height: 64, name: "f4.png" }];
    const partialGrid = computePackLayout(fiveFrames, "grid", 2, { columns: 3 });
    const partialGridCss = generateAtlasMetadata(partialGrid, "css", 10).content;
    expect(partialGridCss).toContain("animation: celpix-play 0.50s steps(1, end) infinite;");
    expect(partialGridCss).toContain("80% { background-position: -66px -66px; }");
    expect(partialGridCss).not.toContain("-132px -66px");

    const single = computePackLayout([fourFrames[0]], "horizontal", 0);
    const singleCss = generateAtlasMetadata(single, "css", 8).content;
    expect(singleCss).toContain("background-position: 0px 0px;");
    expect(singleCss).not.toContain("@keyframes");
  });
});

describe("slicing, grid guessing and connected-component detection", () => {
  it("guesses horizontal strip grid cleanly", () => {
    expect(guessSpriteGrid(960, 240)).toEqual({ cols: 4, rows: 1 });
    expect(guessSpriteGrid(240, 960)).toEqual({ cols: 1, rows: 4 });
  });

  it("slices a grid with frame range", () => {
    const slices = computeGridSlices(960, 240, 4, 1, 2, 3);
    expect(slices).toHaveLength(2);
    expect(slices[0]).toMatchObject({ x: 240, y: 0, w: 240, h: 240 });
    expect(slices[1]).toMatchObject({ x: 480, y: 0, w: 240, h: 240 });
  });

  it("detects two disconnected opaque sprites in row-major order", () => {
    const w = 20;
    const h = 10;
    const rgba = new Uint8ClampedArray(w * h * 4);
    const fillRect = (x0: number, y0: number, x1: number, y1: number) => {
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const i = (y * w + x) * 4;
          rgba[i] = 255;
          rgba[i + 3] = 255;
        }
      }
    };
    fillRect(1, 1, 5, 5);
    fillRect(12, 2, 16, 6);
    const found = detectSpriteBounds(rgba, w, h, 10, 10);
    expect(found).toHaveLength(2);
    expect(found[0]).toMatchObject({ x: 1, y: 1, w: 5, h: 5 });
    expect(found[1]).toMatchObject({ x: 12, y: 2, w: 5, h: 5 });
  });
});

describe("chroma key & color conversion", () => {
  it("clears matching background color within tolerance", () => {
    const rgba = new Uint8ClampedArray([24, 28, 36, 255, 250, 10, 10, 255]);
    const keyed = applyChromaKey(rgba, [24, 28, 36], 8);
    expect(keyed[3]).toBe(0);
    expect(keyed[7]).toBe(255);
    expect(hexToRgb("#3dd6d0")).toEqual([61, 214, 208]);
    expect(rgbToHex(61, 214, 208)).toBe("#3dd6d0");
  });
});

describe("parseSparrowXml", () => {
  it("groups FNF SubTextures by prefix and preserves frameX/frameY", () => {
    const xml = `<?xml version="1.0" encoding="utf-8"?>
    <TextureAtlas imagePath="bf.png">
      <SubTexture name="BF idle0000" x="0" y="0" width="100" height="120" frameX="-4" frameY="-2" frameWidth="110" frameHeight="125"/>
      <SubTexture name="BF idle0001" x="100" y="0" width="102" height="120" frameX="-3" frameY="-2" frameWidth="110" frameHeight="125"/>
      <SubTexture name="BF singUP0000" x="0" y="120" width="90" height="140" rotated="true"/>
    </TextureAtlas>`;
    const res = parseSparrowXml(xml);
    expect(res.imagePath).toBe("bf.png");
    expect(res.animations).toHaveLength(2);
    expect(res.animations[0].prefix).toBe("BF idle");
    expect(res.animations[0].frames).toHaveLength(2);
    expect(res.animations[0].canvasWidth).toBe(110);
    expect(res.animations[1].frames[0].rotated).toBe(true);
  });
});

describe("buildPlaybackSequence", () => {
  it("handles empty, single, loop, once, and ping-pong playback sequences", () => {
    expect(buildPlaybackSequence(0, "loop")).toEqual([]);
    expect(buildPlaybackSequence(1, "ping-pong")).toEqual([0]);
    expect(buildPlaybackSequence(4, "loop")).toEqual([0, 1, 2, 3]);
    expect(buildPlaybackSequence(4, "once")).toEqual([0, 1, 2, 3]);
    expect(buildPlaybackSequence(4, "ping-pong")).toEqual([0, 1, 2, 3, 2, 1]);
    expect(buildPlaybackSequence(2, "ping-pong")).toEqual([0, 1]);
  });
});

describe("batch-1 engine regressions", () => {
  it("aligns same-size frames by opaque bounds, deduplicates names, and resets Sparrow counters per prefix", () => {
    const mk = (y0: number, y1: number) => {
      const buf = new Uint8ClampedArray(64 * 64 * 4);
      for (let y = y0; y <= y1; y++) {
        for (let x = 16; x <= 47; x++) {
          const o = (y * 64 + x) * 4;
          buf[o] = 255;
          buf[o + 3] = 255;
        }
      }
      return measureOpaqueBounds(buf, 64, 64);
    };
    const plan = computePackLayout(
      [
        { width: 64, height: 64, name: "idle_0.png", bounds: mk(10, 50) },
        { width: 64, height: 64, name: "idle_0.png", bounds: mk(4, 35) },
        { width: 64, height: 64, name: "attack_0.png", bounds: mk(8, 48) },
      ],
      "horizontal",
      0,
      { align: "bottom-center" }
    );
    expect(plan.rects[0].drawY + plan.rects[0].cropH).toBe(64);
    expect(plan.rects[1].drawY + plan.rects[1].cropH).toBe(64);
    const hash = JSON.parse(generateAtlasMetadata(plan, "hash", 10).content);
    expect(Object.keys(hash.frames)).toEqual(["idle_0.png", "idle_0_2.png", "attack_0.png"]);
    expect(generateAtlasMetadata(plan, "godot", 10).content).toContain("filter_clip = true");
    expect(generateAtlasMetadata(plan, "sparrow", 24).content.match(/name="[^"]+"/g)).toEqual([
      'name="idle0000"',
      'name="idle0001"',
      'name="attack0000"',
    ]);
    expect(["walk_10.png", "walk_2.png", "walk_1.png"].sort(compareNatural)).toEqual([
      "walk_1.png",
      "walk_2.png",
      "walk_10.png",
    ]);
  });

  it("strips XML comments, separates Animate instances, and sorts FNF frames numerically", () => {
    const xml = `<?xml version="1.0" encoding="utf-8"?>
<TextureAtlas imagePath="bf &amp; gf.png">
  <!-- <SubTexture name="COMMENTED0000" x="0" y="0" width="100" height="100"/> -->
  <SubTexture name="BF idle dance instance 10002" x="200" y="0" width="100" height="100" frameX="8" flipX="true"/>
  <SubTexture name="BF idle dance instance 10000" x="0" y="0" width="100" height="100"/>
  <SubTexture name="BF idle dance instance 20000" x="100" y="0" width="100" height="100"/>
</TextureAtlas>`;
    const parsed = parseSparrowXml(xml);
    expect(parsed.imagePath).toBe("bf & gf.png");
    expect(parsed.totalSubTextures).toBe(3);
    expect(parsed.animations.map((a) => a.prefix)).toEqual([
      "BF idle dance instance 1",
      "BF idle dance instance 2",
    ]);
    expect(parsed.animations[0].frames.map((f) => f.name)).toEqual([
      "BF idle dance instance 10000",
      "BF idle dance instance 10002",
    ]);
    expect(parsed.animations[0].originOffsetX).toBe(8);
    expect(parsed.animations[0].frames[1].flipX).toBe(true);
  });
});
