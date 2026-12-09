// Cocoanut Grove Fire (1942): Boston nightclub, overcrowded, paper
// palms, fire in the lounge (cause disputed), revolving door jammed,
// locked/blocked/inward exits, side-door escape, memorial, funnel
// analogy, safety reforms. Memorial tone: no bodies, no crush.
// update(id,f,camera) poses all (pure). Bridge look values unchanged.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, prop, Kit, kitClone } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD, cobbleHD, brick, stoneHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, D0, SHOTS, camAt, smooth, clamp01, FOREGROUND, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 128 - 128, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {}; // exact presets: day az75/el48, golden az6/el7
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 16) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);
const cableBetween = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.045) => {
  const d = b.clone().sub(a), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private street = new THREE.Group(); private hall = new THREE.Group();
  private lounge = new THREE.Group(); private fire = new THREE.Group();
  private exits = new THREE.Group(); private side = new THREE.Group();
  private memorial = new THREE.Group(); private funnel = new THREE.Group();
  private reform = new THREE.Group(); private modern = new THREE.Group();
  private signSet = new THREE.Group();
  private rotor: THREE.Group | null = null; private rotorModern: THREE.Group | null = null;
  private rotorFunnel: THREE.Group | null = null;
  private sidePanel: THREE.Group | null = null; private reformPanel: THREE.Group | null = null;
  private loungeFlame: THREE.Group | null = null;
  private flames: THREE.Group[] = []; private candleFlames: THREE.Group[] = [];
  private smokes: THREE.Mesh[] = []; private signs: THREE.Mesh[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const cream = M("cream", "#f2e3c2"), white = M("white", "#f7f2e4"), stone = M("stoneGrey", "#b8ab94");
    const steelD = M("steelDark", "#3d444c"), black = M("nearBlack", "#23262e");
    const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#7e8894", specular: "#d8dde2", shininess: 45 }), 0.15);
    const wood = lam("woodBeam", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const glassSolid = M("glassSolid", "#7fb6c9");
    const red = M("signalRed", "#c0353a"), yellow = M("ochre", "#e8b93a"), gold = M("medalGold", "#e8b93a");
    const navyHull = M("navyHull", "#38506b"), navyHull2 = M("navyHull2", "#2e435c");
    const teal = M("seaTeal", "#2f7fa3"), seaDeep = M("seaDeep", "#1d5a7a"), sandM = M("seabed", "#c9b183");
    const brass = M("brass", "#b07a3a"), rubber = M("rubber", "#2a2a30");
    const chamberPaint = M("chamberYellow", "#e8a13a"), chamberTrim = M("chamberRed", "#c0353a");
    // ---------- shared builders ----------
    const exitTex = ctex("exitSign", 512, 192, (g) => {
      g.fillStyle = "#f7f2e4"; g.fillRect(0, 0, 512, 192);
      g.strokeStyle = "#c0353a"; g.lineWidth = 14; g.strokeRect(10, 10, 492, 172);
      g.fillStyle = "#c0353a"; g.font = "bold 128px sans-serif";
      g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("EXIT", 256, 104);
    });
    const exitSign = (G: THREE.Group, x: number, y: number, z: number, w = 2.2) => {
      const m = mesh(new THREE.BoxGeometry(w, w * 0.375, 0.16),
        new THREE.MeshBasicMaterial({ map: exitTex }), x, y, z);
      m.castShadow = false; G.add(m); this.signs.push(m); return m;
    };
    const palm = (G: THREE.Group, x: number, z: number, s = 1, leaf = "#2f8c4a") => {
      const P = new THREE.Group(); P.position.set(x, 0, z); P.scale.setScalar(s);
      const trunk = cyl(M("palmTrunk", "#8a6a4a"), 0.13, 0.2, 3.4, 0, 1.7, 0, 10); trunk.rotation.z = 0.06; P.add(trunk);
      P.add(cyl(M("palmPot", "#a34a3a"), 0.55, 0.42, 0.7, 0, 0.35, 0, 14));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const fr = mesh(new THREE.ConeGeometry(0.34, 2.5, 7), M("palmLeaf" + leaf, leaf),
          Math.cos(a) * 1.05, 3.85, Math.sin(a) * 1.05);
        fr.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15); fr.scale.set(1.25, 1, 0.6); P.add(fr);
      }
      P.add(sph(M("coco", "#6e5230"), 0.3, 0.25, 3.35, 0.15)); P.add(sph(M("coco", "#6e5230"), 0.26, -0.3, 3.3, -0.1));
      G.add(P); return P;
    };
    const tableSet = (G: THREE.Group, x: number, z: number, s = 1) => {
      const Tb = new THREE.Group(); Tb.position.set(x, 0, z); Tb.scale.setScalar(s);
      Tb.add(cyl(white, 0.95, 0.95, 0.12, 0, 1.02, 0, 20));
      Tb.add(cyl(steelD, 0.09, 0.09, 1.0, 0, 0.5, 0, 8));
      Tb.add(cyl(M("clothRed", "#8c3b4a"), 0.98, 0.8, 0.34, 0, 0.86, 0, 20));
      const lamp = sph(new THREE.MeshBasicMaterial({ color: "#ffd9a0" }), 0.2, 0, 1.32, 0); lamp.castShadow = false; Tb.add(lamp);
      for (const a of [0.6, 2.4, 4.2]) Tb.add(bx(M("chairWood", "#6e4a30"), Math.cos(a) * 1.35 - 0.3, 0, Math.sin(a) * 1.35 - 0.3, Math.cos(a) * 1.35 + 0.3, 0.85, Math.sin(a) * 1.35 + 0.3));
      G.add(Tb);
    };
    const revolving = (G: THREE.Group, x: number, z: number, s = 1) => {
      const D = new THREE.Group(); D.position.set(x, 0, z); D.scale.setScalar(s);
      const glass = new THREE.MeshBasicMaterial({ color: "#bfe0ea", transparent: true, opacity: 0.42, side: THREE.DoubleSide });
      const drum = mesh(new THREE.CylinderGeometry(1.55, 1.55, 3.5, 24, 1, true), glass, 0, 1.75, 0);
      drum.castShadow = false; drum.layers.set(NOINK); D.add(drum);
      for (const ry of [0.12, 3.55]) { const ring = mesh(new THREE.TorusGeometry(1.58, 0.11, 10, 28), brass, 0, ry, 0); ring.rotation.x = Math.PI / 2; D.add(ring); }
      D.add(cyl(brass, 0.14, 0.14, 3.7, 0, 1.85, 0, 10));
      const rotor = new THREE.Group(); D.add(rotor);
      for (let i = 0; i < 4; i++) {
        const holder = new THREE.Group(); holder.rotation.y = (i / 4) * Math.PI * 2;
        const panel = bx(glass, 0.16, 0.25, -0.05, 1.48, 3.35, 0.05); panel.castShadow = false; panel.layers.set(NOINK); holder.add(panel);
        holder.add(bx(brass, 1.38, 0.2, -0.09, 1.54, 3.4, 0.09));
        holder.add(bx(brass, 0.7, 1.55, -0.1, 1.42, 1.72, 0.1));
        rotor.add(holder);
      }
      D.add(bx(M("canopy", "#8c3b4a"), -2.1, 3.75, -1.0, 2.1, 4.05, 1.35));
      for (let i = 0; i < 7; i++) { const b = sph(new THREE.MeshBasicMaterial({ color: "#ffd9a0" }), 0.13, -1.8 + i * 0.6, 3.68, 1.32); b.castShadow = false; D.add(b); }
      G.add(D); return rotor;
    };
    const flame = (G: THREE.Group, x: number, y: number, z: number, s = 1, list = this.flames) => {
      const F = new THREE.Group(); F.position.set(x, y, z);
      const outer = sph(new THREE.MeshBasicMaterial({ color: "#e86e2a" }), 0.46 * s, 0, 0.62 * s, 0, 0.82, 1.55, 0.82);
      const tip = mesh(new THREE.ConeGeometry(0.2 * s, 0.85 * s, 10), new THREE.MeshBasicMaterial({ color: "#e86e2a" }), 0.08 * s, 1.35 * s, 0);
      tip.rotation.z = -0.22; tip.castShadow = false; tip.layers.set(NOINK); F.add(tip);
      const inner = sph(new THREE.MeshBasicMaterial({ color: "#ffc94d" }), 0.27 * s, 0, 0.48 * s, 0.1 * s, 0.8, 1.5, 0.8);
      outer.castShadow = inner.castShadow = false; outer.layers.set(NOINK); inner.layers.set(NOINK);
      F.add(outer, inner); G.add(F); list.push(F); return F;
    };
    const candles = (G: THREE.Group, n: number, y = 0) => {
      for (let i = 0; i < n; i++) {
        const x = -3.6 + i * (7.2 / Math.max(1, n - 1)) + ((i * 37) % 10) / 22 - 0.2;
        const z = 0.9 + ((i * 53) % 10) / 9;
        G.add(cyl(white, 0.13, 0.15, 0.55 + (i % 3) * 0.22, x, y + 0.3 + (i % 3) * 0.11, z, 10));
        flame(G, x, y + 0.62 + (i % 3) * 0.22, z, 0.22, this.candleFlames);
      }
    };
    const backdrop = (G: THREE.Group, cols: string[]) => {
      for (let i = 0; i < 7; i++) {
        const x = -27 + i * 9, h = 8 + ((i * 41) % 5);
        G.add(bx(M("bgBld" + (i % 4), cols[i % cols.length]), x - 4, 0, -17 - (i % 2) * 3, x + 4, h, -13 - (i % 2) * 3));
        for (let wy = 0; wy < 3; wy++) for (let wx = 0; wx < 3; wx++)
          G.add(bx(M("bgWin", "#ffe2a8"), x - 2.6 + wx * 2.6 - 0.55, 1.8 + wy * 2.4, -12.92 - (i % 2) * 3, x - 2.6 + wx * 2.6 + 0.55, 3.1 + wy * 2.4, -12.8 - (i % 2) * 3));
      }
    };
    const groundPlane = (G: THREE.Group, mat: THREE.Material, y = -0.02) => {
      const g = mesh(new THREE.PlaneGeometry(180, 110), mat, 0, y, -18);
      g.rotation.x = -Math.PI / 2; g.castShadow = false; G.add(g);
    };

    // ---------- street + club facade (hook / setting / jammed door) ----------
    {
      const G = this.street;
      groundPlane(G, lam("cobbleHD", () => ({ map: cobbleHD() })));
      G.add(bx(M("sidewalk", "#e2d6bc"), -18, -0.02, -3.4, 18, 0.14, 7));
      backdrop(G, ["#8a7a92", "#a38a7a", "#7a8a9a", "#9a7a7a"]);
      G.add(bx(M("facadeWall", "#cf9678"), -8.5, 0, -6.2, 8.5, 8.2, -4.6));
      G.add(bx(cream, -8.9, 8.2, -6.4, 8.9, 8.75, -4.4));
      G.add(bx(M("clubTrim", "#8c3b4a"), -8.5, 5.6, -4.62, 8.5, 6.15, -4.45));
      for (const wx of [-6.4, -3.9, 3.9, 6.4]) {
        G.add(bx(new THREE.MeshBasicMaterial({ color: "#ffd9a0" }), wx - 0.95, 2.2, -4.58, wx + 0.95, 5.2, -4.42));
        G.add(bx(brass, wx - 0.08, 2.2, -4.4, wx + 0.08, 5.2, -4.34));
        const arch = mesh(new THREE.TorusGeometry(0.98, 0.14, 8, 18, Math.PI), cream, wx, 5.2, -4.45); G.add(arch);
      }
      for (const wx of [-5.2, 0, 5.2]) G.add(bx(new THREE.MeshBasicMaterial({ color: "#ffd9a0" }), wx - 0.8, 6.6, -4.58, wx + 0.8, 7.9, -4.42));
      // palm emblem disc over the door (no lettering)
      const disc = cyl(new THREE.MeshBasicMaterial({ color: "#2f8c5a" }), 1.05, 1.05, 0.22, 0, 6.9, -4.35, 24); disc.rotation.x = Math.PI / 2; G.add(disc);
      palm(G, 0, -4.15, 0.42);
      this.rotor = revolving(G, 0, -2.7, 1.05);
      palm(G, -7.6, -2.2, 0.95); palm(G, 7.6, -2.2, 0.95);
      for (const lx of [-10.5, 10.5]) {
        G.add(cyl(steelD, 0.09, 0.11, 4.6, lx, 2.3, 1.5, 8));
        const bulb = sph(new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), 0.34, lx, 4.85, 1.5); bulb.castShadow = false; G.add(bulb);
      }
      const b = new Batch();
      prop(b, kit, "tree_oak", -13.5, 0, -3, 7); prop(b, kit, "tree_oak", 13.5, 0, -3, 7.5);
      prop(b, kit, "plant_bushLarge", -9.8, 0, 2.5, 1.6); prop(b, kit, "plant_bushLarge", 9.8, 0, 2.5, 1.6);
      b.build(G, false);
      R.add(G);
    }

    // ---------- dance hall (crowded / palms / flames) ----------
    {
      const G = this.hall;
      G.add(bx(M("woodFloor", "#d3a76e"), -17, -0.35, -8, 17, 0, 11));
      G.add(bx(M("hallWall", "#e8d9b8"), -17, 0, -7.4, 17, 10.5, -6.6));
      G.add(bx(M("hallWains", "#8c3b4a"), -17, 0, -6.62, 17, 2.1, -6.5));
      G.add(bx(M("hallTrim", "#b07a3a"), -17, 8.6, -6.62, 17, 9.1, -6.5));
      for (const wx of [-11, -6.5, 6.5, 11]) {
        G.add(bx(M("hallWin", "#bfe0ea"), wx - 1.3, 3.2, -6.58, wx + 1.3, 7.8, -6.44));
        const arch = mesh(new THREE.TorusGeometry(1.32, 0.16, 8, 18, Math.PI), cream, wx, 7.8, -6.42); G.add(arch);
      }
      // stage + curtain + drum
      G.add(bx(M("stage", "#6e4a30"), -4.6, 0, -6.5, 4.6, 0.85, -3.6));
      for (let i = 0; i < 7; i++) G.add(bx(M("curtain", i % 2 ? "#a34a5a" : "#8c3b4a"), -4.4 + i * 1.32, 0.85, -6.45, -3.35 + i * 1.32, 8.4, -6.2));
      G.add(cyl(M("drum", "#f2e3c2"), 0.85, 0.85, 0.6, 2.6, 1.55, -4.6, 18));
      const horn = mesh(new THREE.ConeGeometry(0.55, 1.5, 14), brass, -2.8, 2.2, -4.6); horn.rotation.z = -1.2; G.add(horn);
      // ceiling drape swags (the flammable cloth)
      for (let i = 0; i < 6; i++) {
        const sw = mesh(new THREE.TorusGeometry(2.3, 0.34, 8, 20, Math.PI), M("drape" + (i % 2), i % 2 ? "#d9a441" : "#c25a7a"), -11 + i * 4.4, 9.3, -3.4);
        sw.rotation.z = Math.PI; G.add(sw);
      }
      for (const cx of [-6, 0, 6]) {
        G.add(cyl(steelD, 0.05, 0.05, 1.6, cx, 9.6, -1, 8));
        const ring = mesh(new THREE.TorusGeometry(0.95, 0.09, 8, 22), brass, cx, 8.75, -1); ring.rotation.x = Math.PI / 2; G.add(ring);
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const bulb = sph(new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), 0.17, cx + Math.cos(a) * 0.95, 8.95, -1 + Math.sin(a) * 0.95); bulb.castShadow = false; G.add(bulb); }
      }
      tableSet(G, -7.4, 0.6); tableSet(G, -3.8, -1.8, 0.92); tableSet(G, 3.8, -1.8, 0.92); tableSet(G, 7.4, 0.6);
      tableSet(G, -6.2, 4.6, 0.9); tableSet(G, 6.2, 4.6, 0.9);
      palm(G, -9.6, -3.4, 1.25); palm(G, 9.6, -3.4, 1.25); palm(G, -5.6, -4.6, 1.05, "#4c8c52"); palm(G, 5.6, -4.6, 1.05, "#4c8c52");
      R.add(G);
      // flames + smoke overlay (shot 6 only, along the drapes, no victims)
      const F = this.fire;
      for (let i = 0; i < 7; i++) flame(F, -10.5 + i * 3.5, 7.6 + (i % 2) * 0.7, -3.6, 1.5);
      for (let i = 0; i < 5; i++) flame(F, -8 + i * 4, 5.9, -5.6, 1.05);
      for (let i = 0; i < 16; i++) {
        const sm = sph(new THREE.MeshBasicMaterial({ color: "#8a8f9a", transparent: true, opacity: 0.2 }),
          0.8 + ((i * 37) % 10) / 12, 0, 0, 0, 1.35, 0.75, 1);
        sm.castShadow = false; sm.layers.set(NOINK); this.smokes.push(sm); F.add(sm);
      }
      R.add(F);
    }

    // ---------- downstairs lounge (fire begins, cause disputed) ----------
    {
      const G = this.lounge;
      G.add(bx(M("woodFloor", "#d3a76e"), -15, -0.35, -8, 15, 0, 11));
      G.add(bx(M("loungeWall", "#d9c8a8"), -15, 0, -7.2, 15, 9, -6.5));
      G.add(bx(M("loungeWains", "#2f5f6a"), -15, 0, -6.52, 15, 2.0, -6.42));
      for (const bxPos of [-7.5, 7.5]) { // booths
        G.add(bx(M("booth", "#8c3b4a"), bxPos - 2.2, 0, -4.6, bxPos + 2.2, 1.7, -3.7));
        G.add(bx(white, bxPos - 1.7, 0.95, -3.6, bxPos + 1.7, 1.12, -2.2));
        G.add(bx(M("boothSeat", "#a34a5a"), bxPos - 2.2, 0, -2.0, bxPos + 2.2, 0.95, -1.2));
      }
      tableSet(G, -3.6, 2.8, 0.95); tableSet(G, 4.4, 3.2, 0.95);
      palm(G, 0.6, -3.2, 1.35); palm(G, -10.4, -3.6, 1.1, "#4c8c52"); palm(G, 10.4, -3.6, 1.1, "#4c8c52");
      for (const lx of [-5.5, 5.5]) {
        G.add(cyl(steelD, 0.05, 0.05, 1.8, lx, 8.2, -2, 8));
        const shadeLamp = mesh(new THREE.ConeGeometry(0.85, 0.8, 16), M("lampShade", "#3e7d4a"), lx, 7.2, -2); G.add(shadeLamp);
        const bulb = sph(new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), 0.32, lx, 6.9, -2); bulb.castShadow = false; G.add(bulb);
      }
      this.loungeFlame = flame(G, 0.6, 0.55, -2.55, 0.85, this.flames);
      R.add(G);
    }

    // ---------- locked / bricked / inward exits ----------
    {
      const G = this.exits;
      G.add(bx(M("woodFloor", "#d3a76e"), -16, -0.35, -8, 16, 0, 11));
      G.add(bx(M("exitWall", "#d9c8a8"), -16, 0, -6.4, 16, 9.5, -5.6));
      const doorFrame = (x: number, mat: THREE.Material) => {
        G.add(bx(cream, x - 1.45, 0, -5.62, x + 1.45, 4.9, -5.42));
        G.add(bx(mat, x - 1.18, 0.12, -5.44, x + 1.18, 4.62, -5.28));
      };
      doorFrame(-5.6, M("doorGreen", "#2f6a4a"));
      // chain across the left door + padlock
      for (let i = 0; i < 9; i++) {
        const link = mesh(new THREE.TorusGeometry(0.17, 0.055, 8, 14), steelD, -6.55 + i * 0.24, 2.5 - Math.sin((i / 8) * Math.PI) * 0.35, -5.12);
        link.rotation.y = i % 2 ? 1.2 : 0.2; G.add(link);
      }
      G.add(bx(brass, -5.85, 1.85, -5.22, -5.35, 2.35, -5.02));
      const shackle = mesh(new THREE.TorusGeometry(0.2, 0.06, 8, 14, Math.PI), steelD, -5.6, 2.35, -5.12); G.add(shackle);
      // bricked-up centre door
      G.add(bx(cream, -1.45, 0, -5.62, 1.45, 4.9, -5.42));
      G.add(bx(lam("brickDoor", () => ({ map: brick() })), -1.18, 0.12, -5.44, 1.18, 4.62, -5.26));
      // inward-opening right door, ajar toward the crowd
      G.add(bx(cream, 4.15, 0, -5.62, 7.05, 4.9, -5.42));
      G.add(bx(black, 4.42, 0.12, -5.5, 6.78, 4.62, -5.4));
      const inward = new THREE.Group(); inward.position.set(4.42, 0, -5.3); inward.rotation.y = 0.85;
      inward.add(bx(M("doorRed", "#8c3b4a"), 0, 0.12, -0.09, 2.36, 4.62, 0.09));
      inward.add(sph(brass, 0.17, 2.05, 2.3, 0.18));
      G.add(inward);
      for (const sx of [-5.6, 0, 5.6]) exitSign(G, sx, 5.55, -5.35, 1.7);
      palm(G, -9.8, -3.2, 1.05); palm(G, 9.8, -3.2, 1.05);
      R.add(G);
    }

    // ---------- side door unlocked (escape) ----------
    {
      const G = this.side;
      groundPlane(G, lam("cobbleHD", () => ({ map: cobbleHD() })));
      G.add(bx(M("sidewalk", "#e2d6bc"), -16, -0.02, -3.2, 16, 0.14, 8));
      backdrop(G, ["#8a7a92", "#a38a7a", "#7a8a9a"]);
      G.add(bx(M("facadeWall", "#cf9678"), -9, 0, -6.2, 9, 8.4, -4.7));
      G.add(bx(cream, -1.9, 0, -4.72, 1.9, 5.1, -4.52));
      G.add(bx(new THREE.MeshBasicMaterial({ color: "#ffe9bb" }), -1.62, 0.12, -4.6, 1.62, 4.85, -4.5));
      const fixed = bx(M("doorGreen", "#2f6a4a"), -1.62, 0.12, -4.52, -0.06, 4.85, -4.36); G.add(fixed);
      const panel = new THREE.Group(); panel.position.set(1.62, 0, -4.44);
      panel.add(bx(M("doorGreen", "#2f6a4a"), -1.56, 0.12, -0.08, 0, 4.85, 0.08));
      panel.add(bx(brass, -1.5, 2.2, 0.08, -0.25, 2.42, 0.2));
      G.add(panel); this.sidePanel = panel;
      exitSign(G, 0, 5.75, -4.45, 2.0);
      for (const wx of [-5.6, 5.6]) G.add(bx(new THREE.MeshBasicMaterial({ color: "#ffd9a0" }), wx - 1.0, 2.4, -4.68, wx + 1.0, 5.6, -4.54));
      palm(G, -7.8, -2.4, 0.95); palm(G, 7.8, -2.4, 0.95);
      R.add(G);
    }

    // ---------- memorial plaque + candles ----------
    {
      const G = this.memorial;
      groundPlane(G, M("memGround", "#9aa88a"));
      G.add(bx(M("sidewalk", "#e2d6bc"), -14, -0.02, -2.6, 14, 0.14, 7));
      backdrop(G, ["#a38a7a", "#8a7a92", "#7a8a9a"]);
      G.add(bx(lam("plaqueStone", () => ({ map: stoneHD() })), -2.6, 0.5, -3.4, 2.6, 4.3, -2.7));
      G.add(bx(M("plaqueTrim", "#8a7a5a"), -2.85, 4.3, -3.55, 2.85, 4.65, -2.55));
      G.add(bx(M("plaqueBase", "#8a7a5a"), -3.1, 0, -3.7, 3.1, 0.55, -2.4));
      const disc = cyl(new THREE.MeshBasicMaterial({ color: "#2f8c5a" }), 0.85, 0.85, 0.18, 0, 3.1, -2.62, 24); disc.rotation.x = Math.PI / 2; G.add(disc);
      palm(G, 0, -2.45, 0.36);
      for (let i = 0; i < 3; i++) G.add(bx(M("plaqueLine", "#8a7a5a"), -1.5, 1.62 + i * 0.42, -2.68, 1.5, 1.74 + i * 0.42, -2.6));
      candles(G, 13, 0.14);
      for (const fx of [-4.6, 4.6]) for (let i = 0; i < 6; i++)
        G.add(sph(M("flower" + (i % 3), ["#c25a7a", "#e8b93a", "#f2e3c2"][i % 3]), 0.3, fx + ((i * 41) % 10) / 8 - 0.6, 0.42, 0.4 + ((i * 31) % 10) / 10));
      const b = new Batch();
      prop(b, kit, "tree_oak", -11, 0, -3.5, 7.5); prop(b, kit, "tree_oak", 11, 0, -3.5, 7);
      prop(b, kit, "flower_redA", -6.4, 0, 2.6, 0.9); prop(b, kit, "flower_yellowA", 6.4, 0, 2.6, 0.9);
      b.build(G, false);
      R.add(G);
    }

    // ---------- funnel analogy (theatre seats + funnel + one-at-a-time door) ----------
    {
      const G = this.funnel;
      G.add(bx(M("woodFloor", "#d3a76e"), -16, -0.35, -9, 16, 0, 11));
      G.add(bx(M("theatreWall", "#7b5a72"), -16, 0, -8.2, 16, 10, -7.4));
      for (let row = 0; row < 3; row++) for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
        const x = sx * (6.4 + i * 2.1), z = -4.6 + row * 2.0, y = row * 0.55;
        G.add(bx(M("seatRed", "#8c3b4a"), x - 0.85, y, z - 0.5, x + 0.85, y + 1.15, z + 0.15));
        G.add(bx(M("seatBack", "#a34a5a"), x - 0.85, y + 0.9, z - 0.85, x + 0.85, y + 2.1, z - 0.45));
      }
      const cone = mesh(new THREE.CylinderGeometry(3.1, 0.62, 3.6, 26, 1, true),
        new THREE.MeshLambertMaterial({ color: "#d9a441", side: THREE.DoubleSide }), 0, 5.4, -1.6);
      G.add(cone);
      const rim = mesh(new THREE.TorusGeometry(3.12, 0.16, 10, 30), brass, 0, 7.2, -1.6); rim.rotation.x = Math.PI / 2; G.add(rim);
      G.add(cyl(M("funnelTube", "#b07a3a"), 0.62, 0.62, 1.5, 0, 2.9, -1.6, 18));
      for (const lx of [-3.4, 3.4]) { const leg = cyl(steelD, 0.1, 0.1, 7.4, lx, 3.7, -1.6, 8); leg.rotation.z = lx > 0 ? 0.16 : -0.16; G.add(leg); }
      this.rotorFunnel = revolving(G, 0, -1.6, 0.62);
      // soft balls queueing in the funnel mouth (the crowd, gently)
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4, r = 0.7 + (i % 3) * 0.75;
        G.add(sph(M("queueBall" + (i % 4), ["#c25a7a", "#5a8fc2", "#e8b93a", "#5d7a3a"][i % 4]), 0.42, Math.cos(a) * r, 6.55 + (i % 3) * 0.34, -1.6 + Math.sin(a) * r * 0.7));
      }
      R.add(G);
    }

    // ---------- reforms: exit sign + outward door + push bar ----------
    {
      const G = this.reform;
      G.add(bx(M("woodFloor", "#d3a76e"), -15, -0.35, -8, 15, 0, 11));
      G.add(bx(M("reformWall", "#e8d9b8"), -15, 0, -6.4, 15, 9.5, -5.6));
      G.add(bx(M("reformWains", "#2f6a4a"), -15, 0, -6.62, 15, 1.9, -6.52));
      G.add(bx(cream, -1.85, 0, -5.62, 1.85, 5.3, -5.42));
      G.add(bx(new THREE.MeshBasicMaterial({ color: "#ffe9bb" }), -1.58, 0.12, -5.52, 1.58, 5.05, -5.42));
      const panel = new THREE.Group(); panel.position.set(-1.58, 0, -5.36);
      panel.add(bx(M("doorGreen", "#2f6a4a"), 0, 0.12, -0.09, 3.16, 5.05, 0.09));
      panel.add(bx(M("doorGlass", "#bfe0ea"), 0.45, 3.1, 0.09, 2.7, 4.6, 0.16));
      panel.add(bx(steelD, 0.3, 2.25, 0.1, 2.86, 2.5, 0.24)); // panic push bar
      G.add(panel); this.reformPanel = panel;
      exitSign(G, 0, 6.05, -5.35, 2.6);
      for (const wx of [-6.2, 6.2]) {
        G.add(bx(M("hallWin", "#bfe0ea"), wx - 1.4, 2.8, -6.58, wx + 1.4, 7.4, -6.44));
        exitSign(G, wx, 8.05, -6.4, 1.6);
      }
      palm(G, -10.2, -3.4, 1.0); palm(G, 10.2, -3.4, 1.0);
      R.add(G);
    }

    // ---------- modern entrance: revolving door flanked by side doors ----------
    {
      const G = this.modern;
      groundPlane(G, lam("cobbleHD", () => ({ map: cobbleHD() })));
      G.add(bx(M("sidewalk", "#e2d6bc"), -17, -0.02, -3.4, 17, 0.14, 7.5));
      backdrop(G, ["#7a8a9a", "#a38a7a", "#8a7a92"]);
      G.add(bx(M("modernWall", "#e8d9b8"), -10.5, 0, -6.4, 10.5, 8.6, -4.8));
      G.add(bx(M("modernTrim", "#2f6a4a"), -10.5, 6.9, -4.82, 10.5, 7.45, -4.66));
      G.add(bx(cream, -10.9, 8.6, -6.6, 10.9, 9.1, -4.6));
      for (const wx of [-8.2, 8.2]) G.add(bx(M("hallWin", "#bfe0ea"), wx - 1.2, 2.6, -4.78, wx + 1.2, 6.2, -4.64));
      this.rotorModern = revolving(G, 0, -3.1, 1.0);
      for (const sx of [-4.9, 4.9]) {
        G.add(bx(cream, sx - 1.5, 0, -4.82, sx + 1.5, 5.0, -4.62));
        G.add(bx(new THREE.MeshBasicMaterial({ color: "#ffe9bb" }), sx - 1.24, 0.12, -4.72, sx + 1.24, 4.75, -4.62));
        const panel = new THREE.Group(); panel.position.set(sx + (sx < 0 ? -1.24 : 1.24), 0, -4.56);
        panel.rotation.y = sx < 0 ? -1.85 : 1.85;
        panel.add(bx(M("doorGreen", "#2f6a4a"), sx < 0 ? 0 : -2.48, 0.12, -0.08, sx < 0 ? 2.48 : 0, 4.75, 0.08));
        G.add(panel);
        exitSign(G, sx, 5.7, -4.55, 1.9);
      }
      for (const px of [-7.6, 7.6]) { G.add(cyl(M("planter", "#a34a3a"), 0.85, 0.65, 0.8, px, 0.4, -1.6, 14)); palm(G, px, -1.6, 0.8); }
      R.add(G);
    }

    // ---------- glowing sign + candles (promise / final) ----------
    {
      const G = this.signSet;
      groundPlane(G, M("memGround", "#9aa88a"));
      G.add(bx(M("sidewalk", "#e2d6bc"), -15, -0.02, -3.2, 15, 0.14, 7.5));
      backdrop(G, ["#8a7a92", "#a38a7a", "#7a8a9a"]);
      G.add(bx(M("facadeWall", "#cf9678"), -8.5, 0, -6.4, 8.5, 8.6, -4.9));
      G.add(bx(cream, -2.0, 0, -4.92, 2.0, 5.4, -4.72));
      G.add(bx(new THREE.MeshBasicMaterial({ color: "#ffe9bb" }), -1.72, 0.12, -4.82, 1.72, 5.15, -4.72));
      const panel = new THREE.Group(); panel.position.set(-1.72, 0, -4.66); panel.rotation.y = -2.0;
      panel.add(bx(M("doorGreen", "#2f6a4a"), 0, 0.12, -0.09, 3.44, 5.15, 0.09));
      panel.add(bx(steelD, 0.35, 2.35, 0.1, 3.1, 2.6, 0.24));
      G.add(panel);
      exitSign(G, 0, 6.35, -4.6, 3.1);
      for (const wx of [-5.8, 5.8]) G.add(bx(new THREE.MeshBasicMaterial({ color: "#ffd9a0" }), wx - 1.1, 2.6, -4.88, wx + 1.1, 6.0, -4.74));
      candles(G, 11, 0.14);
      palm(G, -7.8, -2.6, 0.95); palm(G, 7.8, -2.6, 0.95);
      R.add(G);
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      m.visible = id === 1 || id === 2 || id === 9 || id === 10 || id === 13 || id === 14 || id === 15;
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- sets per shot ----
    this.street.visible = id === 1 || id === 2 || id === 7;
    this.hall.visible = id === 3 || id === 4 || id === 6;
    this.fire.visible = id === 6;
    this.lounge.visible = id === 5;
    this.exits.visible = id === 8;
    this.side.visible = id === 9;
    this.memorial.visible = id === 10;
    this.funnel.visible = id === 11;
    this.reform.visible = id === 12;
    this.modern.visible = id === 13;
    this.signSet.visible = id === 14 || id === 15;

    // ---- animation (anchors from words.json) ----
    if (this.rotor) {
      if (id === 7) { // jammed under pressure: slows, stops, shudders
        const jam = smooth((tau - 28.4) / 0.9);
        this.rotor.rotation.y = 2.2 + (1 - jam) * Math.sin(t * 1.4) * 0.35 + jam * Math.sin(t * 13) * 0.022;
      } else this.rotor.rotation.y = t * 0.55;
    }
    if (this.rotorModern) this.rotorModern.rotation.y = t * 0.45;
    if (this.rotorFunnel) this.rotorFunnel.rotation.y = smooth((tau - 45.45) / 2.6) * Math.PI * 1.5 + t * 0.12;
    if (this.sidePanel) this.sidePanel.rotation.y = 1.95 * smooth((tau - 34.47) / 1.3);
    if (this.reformPanel) this.reformPanel.rotation.y = -2.0 * smooth((tau - 51.5) / 1.6);
    if (this.loungeFlame) {
      const grow = 0.35 + smooth((tau - 19.1) / 2.4) * 1.15;
      this.loungeFlame.scale.set(grow, grow * (1 + Math.sin(t * 11) * 0.16), grow);
    }
    this.flames.forEach((fl, i) => {
      if (fl === this.loungeFlame) return;
      const k = 1 + Math.sin(t * 10 + i * 1.7) * 0.18;
      fl.scale.set(1, k, 1); fl.rotation.z = Math.sin(t * 6 + i) * 0.07;
    });
    this.candleFlames.forEach((fl, i) => {
      fl.scale.set(1, 1 + Math.sin(t * 7 + i * 2.3) * 0.22, 1);
      fl.rotation.z = Math.sin(t * 5 + i) * 0.1;
    });
    this.smokes.forEach((sm, i) => {
      const cyc = ((t * 0.11 + i / 16) % 1);
      sm.position.set(-11 + ((i * 61) % 220) / 10 + Math.sin(i * 2.1 + t) * 0.4, 6.2 + cyc * 3.4, -4.6 + ((i * 37) % 30) / 12);
      (sm.material as THREE.MeshBasicMaterial).opacity = 0.22 * Math.sin(cyc * Math.PI);
    });
    this.signs.forEach((sg, i) => { const k = 1 + Math.sin(t * 2.2 + i) * 0.012; sg.scale.set(k, k, 1); });

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
