import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  Object3D,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  WebGLRenderer,
} from "three";

/**
 * The AlloySphere: one sphere cut into three interlocking pieces, one each for
 * founders (yellow), talent (white) and investors (graphite). Everything is
 * generated in code, so there are no model or texture files to download.
 */

export type PieceIndex = 0 | 1 | 2;

export interface AlloyPose {
  /** Centre of the sphere as a fraction of the half-viewport: -1 left/bottom, 1 right/top. */
  x: number;
  y: number;
  /** Sphere diameter as a fraction of the shorter viewport side. */
  size: number;
  /** Rotation in radians. */
  rx: number;
  ry: number;
  rz: number;
  /** How far each piece sits from the centre, in sphere radii. */
  open: [number, number, number];
  /** Spread of the loose filings: 1 is a wide orbit, 0 is fused into the sphere. */
  filings: number;
  /** Contact shadow strength, for light grounds. */
  shadow: number;
  /** Extra height that follows the page scroll exactly, with no easing. */
  lift?: number;
}

const BEVEL = 0.085;
const HALF = Math.PI / 3;
const TWIST = 0.95;
const PIECE_YAW = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3];

/** One twisted wedge with rounded edges, as a single welded surface. */
function pieceGeometry(index: number, rows: number, arc: number): BufferGeometry {
  const bevelSteps = 7;
  const faceSteps = 4;
  const cols = faceSteps * 2 + bevelSteps * 2 + arc + 1;
  const positions = new Float32Array((rows + 1) * cols * 3);
  const uvs = new Float32Array((rows + 1) * cols * 2);
  const indices: number[] = [];

  for (let r = 0; r <= rows; r++) {
    const theta = 0.004 + (r / rows) * (Math.PI - 0.008);
    const sin = Math.sin(theta);
    const cos = Math.cos(theta);
    const centre = PIECE_YAW[index] + TWIST * (theta - Math.PI / 2);
    const bevelAngle = Math.min(BEVEL / Math.max(sin, 1e-4), HALF);

    for (let c = 0; c < cols; c++) {
      let angle: number;
      let radius: number;
      const left = c < faceSteps + bevelSteps;
      const right = c >= cols - faceSteps - bevelSteps;
      if (left || right) {
        const k = left ? c : cols - 1 - c;
        const side = left ? -1 : 1;
        if (k < faceSteps) {
          angle = side * HALF;
          radius = ((1 - BEVEL) * k) / faceSteps;
        } else {
          const t = ((k - faceSteps) / bevelSteps) * (Math.PI / 2);
          angle = side * (HALF - bevelAngle * (1 - Math.cos(t)));
          radius = 1 - BEVEL + BEVEL * Math.sin(t);
        }
      } else {
        const t = (c - faceSteps - bevelSteps) / arc;
        angle = -HALF + bevelAngle + t * 2 * (HALF - bevelAngle);
        radius = 1;
      }
      // Dimple at the poles, so the tips are soft instead of needle-sharp.
      radius *= 1 - 0.2 * Math.exp(-((sin / 0.2) ** 2));
      const phi = centre + angle;
      const i = r * cols + c;
      positions[i * 3] = radius * sin * Math.cos(phi);
      positions[i * 3 + 1] = radius * cos;
      positions[i * 3 + 2] = radius * sin * Math.sin(phi);
      uvs[i * 2] = c / cols;
      uvs[i * 2 + 1] = r / rows;
      if (r < rows && c < cols - 1) {
        const n = i + cols;
        indices.push(i, i + 1, n, i + 1, n + 1, n);
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Softbox studio, baked once into an environment map for reflections. */
function studio(): Scene {
  const scene = new Scene();
  scene.background = new Color(0x6a6b6d);
  const box = (w: number, h: number, x: number, y: number, z: number, light: number, tint = 0xffffff) => {
    const mesh = new Mesh(
      new PlaneGeometry(w, h),
      new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(light), side: 2 })
    );
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  box(8, 4, -1, 8, 2, 6);
  box(2.4, 9, -8, 1, 3, 5);
  box(1.4, 8, 8, 2, -1, 7, 0xffe6a8);
  box(7, 1.2, 1, -7, 3, 1.4);
  box(4, 4, 4, 3, 9, 1.3);
  return scene;
}

function brushedTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  for (let y = 0; y < 512; y++) {
    const v = 110 + Math.floor(Math.random() * 90);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 4, 1);
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

function shadowTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(28,30,34,.62)");
  g.addColorStop(0.45, "rgba(28,30,34,.24)");
  g.addColorStop(1, "rgba(28,30,34,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}

const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);

function clonePose(p: AlloyPose): AlloyPose {
  return { ...p, open: [...p.open] };
}

export class AlloyEngine {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(26, 1, 0.1, 60);
  private group = new Group();
  private pieces: Mesh[] = [];
  private filings: InstancedMesh;
  private seeds: { r: number; a: number; y: number; s: number; v: number }[] = [];
  private shadow: Sprite;
  private helper = new Object3D();
  private target: AlloyPose;
  private pose: AlloyPose;
  private intro = 0;
  private time = 0;
  private pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  /** Seconds since the mouse last moved. Touch screens never move it. */
  private still = Infinity;
  private viewW = 1;
  private viewH = 1;
  private disposables: { dispose(): void }[] = [];

  constructor(canvas: HTMLCanvasElement, options: { lite: boolean; pose: AlloyPose; skipIntro?: boolean }) {
    const { lite } = options;
    this.target = clonePose(options.pose);
    this.pose = clonePose(options.pose);
    if (options.skipIntro) this.intro = 1;

    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: lite ? "low-power" : "high-performance" });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.9;
    this.renderer.setClearColor(0x000000, 0);

    const pmrem = new PMREMGenerator(this.renderer);
    const env = pmrem.fromScene(studio(), 0.03);
    this.scene.environment = env.texture;
    pmrem.dispose();
    this.disposables.push(env);

    const key = new DirectionalLight(0xffffff, 1.5);
    key.position.set(-5, 6, 3);
    this.scene.add(key);
    this.scene.add(new HemisphereLight(0xffffff, 0xffe9a8, 1.15));
    if (!lite) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = PCFSoftShadowMap;
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.left = key.shadow.camera.bottom = -3.2;
      key.shadow.camera.right = key.shadow.camera.top = 3.2;
      key.shadow.bias = -0.0006;
      key.shadow.normalBias = 0.03;
      key.shadow.radius = 6;
    }

    const brushed = brushedTexture();
    const materials = [
      new MeshPhysicalMaterial({ color: 0xffcf30, roughness: 0.34, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12 }),
      new MeshPhysicalMaterial({ color: 0xe9e9e4, roughness: 0.42, metalness: 0, clearcoat: lite ? 0 : 0.5, clearcoatRoughness: 0.4 }),
      new MeshStandardMaterial({ color: 0x838383, roughness: 0.4, metalness: 0.95, bumpMap: brushed, bumpScale: 0.12 }),
    ];
    this.disposables.push(brushed, ...materials);

    const rows = lite ? 56 : 104;
    const arc = lite ? 18 : 34;
    for (let i = 0; i < 3; i++) {
      const geometry = pieceGeometry(i, rows, arc);
      const mesh = new Mesh(geometry, materials[i]);
      mesh.castShadow = mesh.receiveShadow = !lite;
      this.pieces.push(mesh);
      this.group.add(mesh);
      this.disposables.push(geometry);
    }
    this.scene.add(this.group);

    // Loose filings around the sphere, drawn in one call.
    const count = lite ? 40 : 84;
    const chip = new SphereGeometry(0.024, lite ? 8 : 14, lite ? 6 : 10);
    const chipMaterial = new MeshStandardMaterial({ roughness: 0.35, metalness: 0.4 });
    this.filings = new InstancedMesh(chip, chipMaterial, count);
    this.filings.frustumCulled = false;
    const colours = [new Color(0xffcf30), new Color(0xf1f1ec), new Color(0x70757f)];
    for (let i = 0; i < count; i++) {
      this.filings.setColorAt(i, colours[i % 3]);
      this.seeds.push({
        r: 1.3 + Math.pow(Math.random(), 1.5) * 0.75,
        a: Math.random() * Math.PI * 2,
        y: (Math.random() - 0.5) * 1.3,
        s: 0.45 + Math.random() * 1.1,
        v: 0.05 + Math.random() * 0.12,
      });
    }
    this.scene.add(this.filings);
    this.disposables.push(chip, chipMaterial, this.filings);

    const shadowMap = shadowTexture();
    const shadowMaterial = new SpriteMaterial({ map: shadowMap, transparent: true, depthWrite: false, opacity: 0 });
    this.shadow = new Sprite(shadowMaterial);
    this.shadow.renderOrder = -1;
    this.scene.add(this.shadow);
    this.disposables.push(shadowMap, shadowMaterial);

    this.camera.position.z = 14;
  }

  setPose(pose: AlloyPose) {
    this.target = pose;
  }

  /** Pointer position from -1 to 1. The sphere leans towards it slightly. */
  setPointer(x: number, y: number) {
    this.pointer.tx = x;
    this.pointer.ty = y;
    this.still = 0;
  }

  resize(width: number, height: number, dpr: number) {
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.viewH = 2 * this.camera.position.z * Math.tan((this.camera.fov * Math.PI) / 360);
    this.viewW = this.viewH * this.camera.aspect;
  }

  /** Jump straight to the target pose (used to render the still images). */
  settle() {
    this.pose = clonePose(this.target);
    this.intro = 1;
  }

  render(dt: number) {
    const step = Math.min(dt, 0.05);
    this.time += step;
    const { pose: p, target: t } = this;
    const rate = 5;
    p.x = damp(p.x, t.x, rate, step);
    p.y = damp(p.y, t.y, rate, step);
    p.size = damp(p.size, t.size, rate, step);
    p.rx = damp(p.rx, t.rx, rate, step);
    p.ry = damp(p.ry, t.ry, rate, step);
    p.rz = damp(p.rz, t.rz, rate, step);
    p.filings = damp(p.filings, t.filings, 3, step);
    p.shadow = damp(p.shadow, t.shadow, rate, step);
    for (let i = 0; i < 3; i++) p.open[i] = damp(p.open[i], t.open[i], rate, step);
    // With no mouse to follow, the sphere turns on its own, so it is alive on phones and tablets too.
    this.still += step;
    const idle = this.still > 2.5;
    const goalX = idle ? Math.sin(this.time * 0.55) * 1.15 : this.pointer.tx;
    const goalY = idle ? Math.sin(this.time * 0.41 + 0.8) * 0.8 : this.pointer.ty;
    const follow = idle ? 1.6 : 3;
    this.pointer.x = damp(this.pointer.x, goalX, follow, step);
    this.pointer.y = damp(this.pointer.y, goalY, follow, step);
    if (this.intro < 1) this.intro = Math.min(1, this.intro + step / 1.9);

    const arrive = 1 - Math.pow(1 - this.intro, 4);
    const apart = (1 - arrive) * 3;
    const unit = (Math.min(this.viewW, this.viewH) * p.size) / 2;
    // Pieces fly in from the side away from the words: the right, or the top on phones.
    const sideways = p.x > 0.2;
    const cx = (p.x * this.viewW) / 2 + (sideways ? (1 - arrive) * this.viewW * 0.55 : 0);
    const cy = ((p.y + (t.lift ?? 0)) * this.viewH) / 2 + (sideways ? 0 : (1 - arrive) * this.viewH * 0.4) + Math.sin(this.time * 0.7) * 0.03 * unit;

    this.group.position.set(cx, cy, 0);
    this.group.scale.setScalar(unit);
    this.group.rotation.set(
      p.rx + this.pointer.y * 0.16,
      p.ry + this.pointer.x * 0.28 + Math.sin(this.time * 0.22) * 0.14 - (1 - arrive) * 2.4,
      p.rz
    );

    for (let i = 0; i < 3; i++) {
      const breathe = p.open[i] > 0.04 ? Math.sin(this.time * 0.9 + i * 2.1) * 0.035 : 0;
      const d = p.open[i] + breathe + apart * (0.7 + i * 0.25);
      const yaw = PIECE_YAW[i];
      this.pieces[i].position.set(Math.cos(yaw) * d, (i - 1) * apart * 0.35, Math.sin(yaw) * d);
      this.pieces[i].rotation.set(0, (1 - arrive) * (i + 1) * 0.9, 0);
    }

    const f = p.filings;
    const spread = f * (0.35 + 0.65 * arrive);
    for (let i = 0; i < this.seeds.length; i++) {
      const s = this.seeds[i];
      const angle = s.a + this.time * s.v + (1 - f) * 2.5;
      const radius = (0.75 + (s.r - 0.75) * spread) * unit;
      this.helper.position.set(cx + Math.cos(angle) * radius, cy + (s.y * spread + Math.sin(angle) * 0.38) * unit, Math.sin(angle) * radius * 0.6 - 1.15 * unit);
      this.helper.rotation.set(angle * 3, angle * 2 + i, 0);
      // Shrink away at the sides, so filings never drift over the words.
      const side = Math.min(1, Math.max(0, (1.42 - Math.abs(Math.cos(angle) * radius) / unit) / 0.22));
      this.helper.scale.setScalar(Math.max(0.0001, s.s * unit * side * Math.min(1, f * 2.2)));
      this.helper.updateMatrix();
      this.filings.setMatrixAt(i, this.helper.matrix);
    }
    this.filings.instanceMatrix.needsUpdate = true;

    this.shadow.material.opacity = p.shadow * arrive;
    this.shadow.position.set(cx, cy - unit * 1.32, -1.5 * unit);
    this.shadow.scale.set(unit * 2.5, unit * 0.42, 1);

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    for (const d of this.disposables) d.dispose();
    this.renderer.dispose();
  }
}
