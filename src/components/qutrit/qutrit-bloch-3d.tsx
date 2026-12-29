"use client";

// Interactive, dependency-free 3D qutrit Bloch-analog viewer (HTML5 canvas).
// Three peer-reviewed models: Majorana stars + Husimi Q, exact Omega_3 sections
// (Goyal et al. 2016) and the spin-1 polarization ellipsoid (Kurzynski et al. 2016).
// Self-contained inside src/components/qutrit (ADR-008).

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  anglesToDirection,
  blochVectorFromDensity,
  computeKurzynskiModel,
  computeMajoranaStars,
  omega3BoundaryRadius,
  omega3Projection,
  sampleHusimiSurface,
  type Matrix,
  type Omega3SectionId,
  type Omega3Slice123,
  type Vec3,
} from "@/lib/qutrit";
import { QutritMathText } from "./qutrit-katex";

type Lang = "en" | "es";
export type Bloch3DModel = "majorana" | "omega3" | "ellipsoid";

const DEFAULT_YAW = -0.65;
const DEFAULT_PITCH = 0.38;
const SUBSCRIPTS = ["₀", "₁", "₂"] as const;

export function qutritWireLabel(index: number): string {
  return "q" + (SUBSCRIPTS[index] ?? String(index));
}

interface Copy {
  readonly title: string;
  readonly modelMajorana: string;
  readonly modelOmega: string;
  readonly modelEllipsoid: string;
  readonly modelAria: string;
  readonly qutritAria: string;
  readonly reset: string;
  readonly dragHint: string;
  readonly keyboardHint: string;
  readonly noContext: string;
  readonly canvasAria: string;
  readonly purity: string;
  readonly blochRadius: string;
  readonly pureBadge: string;
  readonly mixedBadge: string;
  readonly starsLabel: string;
  readonly mapping: string;
  readonly majoranaCaption: string;
  readonly omegaCaption: string;
  readonly ellipsoidCaption: string;
  readonly residual: string;
  readonly inSlice: string;
  readonly outOfSlice: string;
  readonly sliceOrigin: string;
  readonly sliceHalf: string;
  readonly sliceAria: string;
  readonly sectionAria: string;
  readonly shape381: string;
  readonly shape128: string;
  readonly shape146: string;
  readonly shape123origin: string;
  readonly shape123half: string;
  readonly polarization: string;
  readonly rEigen: string;
  readonly semiAxes: string;
  readonly quadratic: string;
  readonly degenerate: string;
  readonly rankLabel: string;
  readonly outsideProjection: string;
}

const COPY: Record<Lang, Copy> = {
  en: {
    title: "3D qutrit Bloch analog",
    modelMajorana: "Majorana + Husimi Q",
    modelOmega: "Ω₃ (SU(3))",
    modelEllipsoid: "Polarization Ellipsoid",
    modelAria: "Choose 3D qutrit model",
    qutritAria: "Choose qutrit",
    reset: "Reset view",
    dragHint: "Drag to orbit · double-click to reset",
    keyboardHint: "Keyboard: focus the view, then use arrow keys to rotate (Left/Right yaw, Up/Down pitch).",
    noContext: "3D view unavailable: this browser could not create a 2D canvas context. The numeric readouts beside it are still exact.",
    canvasAria: "Interactive 3D qutrit state-space view",
    purity: "Purity Tr(ρ²)",
    blochRadius: "‖n‖",
    pureBadge: "Pure: 2 Majorana stars",
    mixedBadge: "Mixed state: Majorana stars undefined",
    starsLabel: "Stars",
    mapping: "Basis mapping: $|0\\rangle,|1\\rangle,|2\\rangle \\leftrightarrow |{+}1\\rangle,|0\\rangle,|{-}1\\rangle$ of spin 1.",
    majoranaCaption:
      "Surface radius follows the spin-1 Husimi function $Q(\\theta,\\phi)=\\langle \\mathbf{n}|\\rho|\\mathbf{n}\\rangle\\in[0,1]$. For a pure state the two Majorana stars $\\star_1,\\star_2$ (Majorana, 1932) are antipodal to the zeros of $Q$. Mixed states have no stars; their $Q$ surface is still exact.",
    omegaCaption:
      "Exact boundary $\\det\\rho\\ge 0$ of a 3D section $\\rho=(\\mathbb{I}+\\sqrt{3}(x\\lambda_i+y\\lambda_j+z\\lambda_k))/3$ of the 8D qutrit state space (Goyal et al., J. Phys. A 49, 165203 (2016)). The arrow is the projection of the Gell-Mann Bloch vector $\\mathbf{n}$.",
    ellipsoidCaption:
      "Spin-1 polarization $\\mathbf{a}=\\langle\\mathbf{S}\\rangle$ and the metric ellipsoid of allowed $\\mathbf{a}$ for fixed $R=\\mathrm{Re}(\\rho_{\\mathrm{cart}})$, with semi-axes $s_m=2\\sqrt{r_j r_k}$ (Kurzyński et al., Phys. Rev. A 93, 062126 (2016)). Valid states satisfy $\\mathbf{a}^{T}R\\mathbf{a}\\le 4\\det R$.",
    residual: "Residual outside slice",
    inSlice: "State lies in this slice",
    outOfSlice: "Projection only: part of the 8D Bloch vector lies outside this slice",
    sliceOrigin: "n₈ = 0 slice",
    sliceHalf: "n₈ = ½ slice",
    sliceAria: "Choose slice of the (λ₁, λ₂, λ₃) section",
    sectionAria: "Choose Ω₃ section",
    shape381: "Population triangle (λ₃, λ₈) extruded along the coherence λ₁",
    shape128: "Cone with vertex |2⟩ at n₈ = −1 and circular base at n₈ = ½",
    shape146: "Three-fold symmetric body (λ₁, λ₄, λ₆)",
    shape123origin: "Ball of radius 1/√3 centered at the origin (no pure states)",
    shape123half: "{|0⟩, |1⟩} qubit Bloch ball of radius √3/2",
    polarization: "a = ⟨S⟩",
    rEigen: "Eigenvalues of R",
    semiAxes: "Semi-axes sₘ",
    quadratic: "aᵀRa / 4det R",
    degenerate: "Degenerate: det R ≈ 0, ellipsoid collapses to a flat ellipse or segment",
    rankLabel: "rank R",
    outsideProjection: "dashed: full vector, solid: in-slice projection",
  },
  es: {
    title: "Análogo 3D de Bloch para qutrit",
    modelMajorana: "Majorana + Husimi Q",
    modelOmega: "Ω₃ (SU(3))",
    modelEllipsoid: "Elipsoide de polarización",
    modelAria: "Elegir modelo 3D del qutrit",
    qutritAria: "Elegir qutrit",
    reset: "Reiniciar vista",
    dragHint: "Arrastra para orbitar · doble clic para reiniciar",
    keyboardHint: "Teclado: enfoca la vista y usa las flechas para rotar (izquierda/derecha giran, arriba/abajo inclinan).",
    noContext: "Vista 3D no disponible: este navegador no pudo crear un contexto de canvas 2D. Los valores numéricos de al lado siguen siendo exactos.",
    canvasAria: "Vista 3D interactiva del espacio de estados del qutrit",
    purity: "Pureza Tr(ρ²)",
    blochRadius: "‖n‖",
    pureBadge: "Puro: 2 estrellas de Majorana",
    mixedBadge: "Estado mezcla: estrellas de Majorana indefinidas",
    starsLabel: "Estrellas",
    mapping: "Mapeo de base: $|0\\rangle,|1\\rangle,|2\\rangle \\leftrightarrow |{+}1\\rangle,|0\\rangle,|{-}1\\rangle$ de espín 1.",
    majoranaCaption:
      "El radio de la superficie sigue la función de Husimi de espín 1 $Q(\\theta,\\phi)=\\langle \\mathbf{n}|\\rho|\\mathbf{n}\\rangle\\in[0,1]$. Para un estado puro las dos estrellas de Majorana $\\star_1,\\star_2$ (Majorana, 1932) son antipodales a los ceros de $Q$. Los estados mezcla no tienen estrellas; su superficie $Q$ sigue siendo exacta.",
    omegaCaption:
      "Frontera exacta $\\det\\rho\\ge 0$ de una sección 3D $\\rho=(\\mathbb{I}+\\sqrt{3}(x\\lambda_i+y\\lambda_j+z\\lambda_k))/3$ del espacio de estados 8D del qutrit (Goyal et al., J. Phys. A 49, 165203 (2016)). La flecha es la proyección del vector de Bloch de Gell-Mann $\\mathbf{n}$.",
    ellipsoidCaption:
      "Polarización de espín 1 $\\mathbf{a}=\\langle\\mathbf{S}\\rangle$ y el elipsoide métrico de $\\mathbf{a}$ permitidos para $R=\\mathrm{Re}(\\rho_{\\mathrm{cart}})$ fijo, con semiejes $s_m=2\\sqrt{r_j r_k}$ (Kurzyński et al., Phys. Rev. A 93, 062126 (2016)). Los estados válidos cumplen $\\mathbf{a}^{T}R\\mathbf{a}\\le 4\\det R$.",
    residual: "Residuo fuera de la sección",
    inSlice: "El estado está en esta sección",
    outOfSlice: "Solo proyección: parte del vector de Bloch 8D queda fuera de esta sección",
    sliceOrigin: "sección n₈ = 0",
    sliceHalf: "sección n₈ = ½",
    sliceAria: "Elegir corte de la sección (λ₁, λ₂, λ₃)",
    sectionAria: "Elegir sección de Ω₃",
    shape381: "Triángulo de poblaciones (λ₃, λ₈) extruido a lo largo de la coherencia λ₁",
    shape128: "Cono con vértice |2⟩ en n₈ = −1 y base circular en n₈ = ½",
    shape146: "Cuerpo con simetría triple (λ₁, λ₄, λ₆)",
    shape123origin: "Bola de radio 1/√3 centrada en el origen (sin estados puros)",
    shape123half: "Bola de Bloch del qubit {|0⟩, |1⟩} de radio √3/2",
    polarization: "a = ⟨S⟩",
    rEigen: "Autovalores de R",
    semiAxes: "Semiejes sₘ",
    quadratic: "aᵀRa / 4det R",
    degenerate: "Degenerado: det R ≈ 0, el elipsoide colapsa a una elipse plana o un segmento",
    rankLabel: "rango R",
    outsideProjection: "punteado: vector completo, sólido: proyección en la sección",
  },
};

const SECTION_LABELS: Record<Omega3SectionId, string> = {
  "381": "(λ₃, λ₈, λ₁)",
  "128": "(λ₁, λ₂, λ₈)",
  "146": "(λ₁, λ₄, λ₆)",
  "123": "(λ₁, λ₂, λ₃)",
};
const SECTION_AXIS_NAMES: Record<Omega3SectionId, readonly [string, string, string]> = {
  "381": ["λ₃", "λ₈", "λ₁"],
  "128": ["λ₁", "λ₂", "λ₈"],
  "146": ["λ₁", "λ₄", "λ₆"],
  "123": ["λ₁", "λ₂", "λ₃"],
};

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

interface Camera {
  readonly yaw: number;
  readonly pitch: number;
}

interface Projected {
  readonly x: number;
  readonly y: number;
  readonly depth: number;
}

function rotate(p: Vec3, cam: Camera): Vec3 {
  const cy = Math.cos(cam.yaw);
  const sy = Math.sin(cam.yaw);
  const x1 = p[0] * cy + p[1] * sy;
  const y1 = -p[0] * sy + p[1] * cy;
  const cp = Math.cos(cam.pitch);
  const sp = Math.sin(cam.pitch);
  const y2 = y1 * cp - p[2] * sp;
  const z2 = y1 * sp + p[2] * cp;
  // Screen: x right, z up; depth toward viewer is -y2.
  return [x1, z2, -y2];
}

function project(p: Vec3, cam: Camera, cx: number, cy: number, scale: number): Projected {
  const r = rotate(p, cam);
  return { x: cx + r[0] * scale, y: cy - r[1] * scale, depth: r[2] };
}

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scaleV = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];

interface Palette {
  readonly wire: string;
  readonly wireFront: string;
  readonly axis: string;
  readonly label: string;
  readonly star: string;
  readonly starGlow: string;
  readonly arrow: string;
  readonly shell: readonly [number, number, number];
  readonly shellEdge: string;
  readonly light: boolean;
}

const DARK: Palette = {
  wire: "rgba(190, 196, 214, 0.13)",
  wireFront: "rgba(200, 206, 224, 0.30)",
  axis: "rgba(214, 214, 204, 0.55)",
  label: "rgba(236, 234, 226, 0.92)",
  star: "#ffd166",
  starGlow: "rgba(255, 209, 102, 0.35)",
  arrow: "#fb7185",
  shell: [45, 212, 191],
  shellEdge: "rgba(94, 234, 212, 0.35)",
  light: false,
};

const LIGHT: Palette = {
  wire: "rgba(60, 60, 70, 0.12)",
  wireFront: "rgba(50, 50, 60, 0.30)",
  axis: "rgba(40, 40, 46, 0.55)",
  label: "rgba(27, 26, 22, 0.92)",
  star: "#b45309",
  starGlow: "rgba(217, 119, 6, 0.28)",
  arrow: "#be123c",
  shell: [15, 118, 110],
  shellEdge: "rgba(15, 118, 110, 0.40)",
  light: true,
};

function husimiColor(q: number, light: boolean): [number, number, number] {
  // Deep indigo (Q=0) -> teal -> amber (Q=1).
  const stops: readonly (readonly [number, number, number])[] = light
    ? [[67, 56, 202], [13, 148, 136], [194, 65, 12]]
    : [[99, 102, 241], [45, 212, 191], [251, 191, 36]];
  const t = Math.min(1, Math.max(0, q));
  const seg = t < 0.5 ? 0 : 1;
  const f = t < 0.5 ? t * 2 : (t - 0.5) * 2;
  const a = stops[seg];
  const b = stops[seg + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

interface Face {
  readonly pts: readonly Vec3[];
  readonly fill: string;
  readonly stroke?: string;
}

interface Segment {
  readonly a: Vec3;
  readonly b: Vec3;
  readonly color: string;
  readonly width: number;
  readonly dash?: readonly number[];
}

interface Marker {
  readonly p: Vec3;
  readonly kind: "star" | "dot";
  readonly label?: string;
}

interface Scene {
  readonly faces: Face[];
  readonly segments: Segment[];
  readonly markers: Marker[];
  readonly axes: readonly { dir: Vec3; label: string; length: number }[];
  readonly extent: number;
}

function sphereWireframe(radius: number, palette: Palette): { back: Segment[]; front: Segment[] } {
  const back: Segment[] = [];
  const front: Segment[] = [];
  const seg = 72;
  const push = (a: Vec3, b: Vec3, camDepth: number) => {
    void camDepth;
    void a;
    void b;
  };
  void push;
  const addLine = (a: Vec3, b: Vec3) => {
    // Split by depth later at draw time; store in back list and classify per frame.
    back.push({ a, b, color: palette.wire, width: 1 });
  };
  for (const lat of [-60, -30, 0, 30, 60]) {
    const th = ((90 - lat) * Math.PI) / 180;
    for (let i = 0; i < seg; i++) {
      addLine(
        scaleV(anglesToDirection(th, (2 * Math.PI * i) / seg), radius),
        scaleV(anglesToDirection(th, (2 * Math.PI * (i + 1)) / seg), radius),
      );
    }
  }
  for (let m = 0; m < 6; m++) {
    const ph = (Math.PI * m) / 6;
    for (let i = 0; i < seg; i++) {
      const t0 = (2 * Math.PI * i) / seg;
      const t1 = (2 * Math.PI * (i + 1)) / seg;
      const p0: Vec3 = [Math.sin(t0) * Math.cos(ph), Math.sin(t0) * Math.sin(ph), Math.cos(t0)];
      const p1: Vec3 = [Math.sin(t1) * Math.cos(ph), Math.sin(t1) * Math.sin(ph), Math.cos(t1)];
      addLine(scaleV(p0, radius), scaleV(p1, radius));
    }
  }
  return { back, front };
}

function arrowSegments(from: Vec3, to: Vec3, color: string, dash?: readonly number[]): Segment[] {
  const out: Segment[] = [{ a: from, b: to, color, width: 2.2, dash }];
  const d: Vec3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const len = Math.hypot(d[0], d[1], d[2]);
  if (len < 1e-6) return out;
  const u = scaleV(d, 1 / len);
  // Two perpendicular vectors.
  const helper: Vec3 = Math.abs(u[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const cross = (a: Vec3, b: Vec3): Vec3 => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const n1raw = cross(u, helper);
  const n1 = scaleV(n1raw, 1 / Math.hypot(n1raw[0], n1raw[1], n1raw[2]));
  const n2 = cross(u, n1);
  const head = Math.min(0.12, len * 0.3);
  for (let k = 0; k < 4; k++) {
    const ang = (Math.PI * k) / 2;
    const off = add(scaleV(n1, Math.cos(ang) * head * 0.45), scaleV(n2, Math.sin(ang) * head * 0.45));
    out.push({ a: to, b: add(add(to, scaleV(u, -head)), off), color, width: 2 });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Scene builders
// ---------------------------------------------------------------------------

interface MajoranaSceneData {
  readonly surface: ReturnType<typeof sampleHusimiSurface>;
  readonly stars: readonly [Vec3, Vec3] | null;
}

function buildMajoranaScene(data: MajoranaSceneData, palette: Palette): Scene {
  const { surface } = data;
  const radiusOf = (q: number) => 0.1 + 0.9 * q;
  const pts: Vec3[][] = [];
  for (let i = 0; i < surface.nTheta; i++) {
    const theta = (Math.PI * i) / (surface.nTheta - 1);
    const row: Vec3[] = [];
    for (let j = 0; j < surface.nPhi; j++) {
      const phi = (2 * Math.PI * j) / surface.nPhi;
      row.push(scaleV(anglesToDirection(theta, phi), radiusOf(surface.values[i][j])));
    }
    pts.push(row);
  }
  const faces: Face[] = [];
  const alpha = palette.light ? 0.78 : 0.72;
  for (let i = 0; i < surface.nTheta - 1; i++) {
    for (let j = 0; j < surface.nPhi; j++) {
      const j1 = (j + 1) % surface.nPhi;
      const q =
        (surface.values[i][j] + surface.values[i][j1] + surface.values[i + 1][j] + surface.values[i + 1][j1]) / 4;
      const [r, g, b] = husimiColor(q, palette.light);
      faces.push({
        pts: [pts[i][j], pts[i][j1], pts[i + 1][j1], pts[i + 1][j]],
        fill: "rgba(" + Math.round(r) + ", " + Math.round(g) + ", " + Math.round(b) + ", " + alpha + ")",
        stroke: "rgba(" + Math.round(r) + ", " + Math.round(g) + ", " + Math.round(b) + ", " + (alpha * 0.6) + ")",
      });
    }
  }
  const segments: Segment[] = [];
  const markers: Marker[] = [];
  if (data.stars) {
    const [s1, s2] = data.stars;
    segments.push({ a: scaleV(s1, 1.04), b: scaleV(s2, 1.04), color: palette.star, width: 1.4, dash: [4, 4] });
    const coincident = Math.hypot(s1[0] - s2[0], s1[1] - s2[1], s1[2] - s2[2]) < 1e-6;
    if (coincident) {
      markers.push({ p: scaleV(s1, 1.04), kind: "star", label: "★₁★₂" });
    } else {
      markers.push({ p: scaleV(s1, 1.04), kind: "star", label: "★₁" });
      markers.push({ p: scaleV(s2, 1.04), kind: "star", label: "★₂" });
    }
  }
  return {
    faces,
    segments,
    markers,
    axes: [
      { dir: [1, 0, 0], label: "x", length: 1.2 },
      { dir: [0, 1, 0], label: "y", length: 1.2 },
      { dir: [0, 0, 1], label: "z", length: 1.2 },
    ],
    extent: 1.3,
  };
}

interface OmegaSceneData {
  readonly mesh: readonly (readonly Vec3[])[];
  readonly projected: Vec3;
  readonly full: Vec3 | null;
  readonly section: Omega3SectionId;
}

function buildOmegaScene(data: OmegaSceneData, palette: Palette): Scene {
  const mesh = data.mesh;
  const faces: Face[] = [];
  const nt = mesh.length;
  const np = mesh[0]?.length ?? 0;
  const [cr, cg, cb] = palette.shell;
  let maxR = 0.6;
  for (const row of mesh) for (const p of row) maxR = Math.max(maxR, Math.hypot(p[0], p[1], p[2]));
  for (let i = 0; i < nt - 1; i++) {
    for (let j = 0; j < np; j++) {
      const j1 = (j + 1) % np;
      const quad = [mesh[i][j], mesh[i][j1], mesh[i + 1][j1], mesh[i + 1][j]];
      const shade = 0.16 + 0.1 * ((i + j) % 2);
      faces.push({
        pts: quad,
        fill: "rgba(" + cr + ", " + cg + ", " + cb + ", " + (palette.light ? shade + 0.08 : shade) + ")",
      });
    }
  }
  const segments: Segment[] = [];
  // Sparse boundary wireframe: every 4th parallel and every 8th meridian.
  for (let i = 2; i < nt - 1; i += 4) {
    for (let j = 0; j < np; j++) {
      segments.push({ a: mesh[i][j], b: mesh[i][(j + 1) % np], color: palette.shellEdge, width: 0.8 });
    }
  }
  for (let j = 0; j < np; j += 8) {
    for (let i = 0; i < nt - 1; i++) {
      segments.push({ a: mesh[i][j], b: mesh[i + 1][j], color: palette.shellEdge, width: 0.8 });
    }
  }
  const tip = data.projected;
  segments.push(...arrowSegments([0, 0, 0], tip, palette.arrow));
  if (data.full) {
    segments.push({ a: tip, b: data.full, color: palette.arrow, width: 1.2, dash: [3, 3] });
  }
  const names = SECTION_AXIS_NAMES[data.section];
  const len = Math.max(1.05, maxR * 1.12);
  return {
    faces,
    segments,
    markers: [{ p: tip, kind: "dot" }],
    axes: [
      { dir: [1, 0, 0], label: names[0], length: len },
      { dir: [0, 1, 0], label: names[1], length: len },
      { dir: [0, 0, 1], label: names[2], length: len },
    ],
    extent: len + 0.12,
  };
}

interface EllipsoidSceneData {
  readonly model: ReturnType<typeof computeKurzynskiModel>;
}

function buildEllipsoidScene(data: EllipsoidSceneData, palette: Palette): Scene {
  const { model } = data;
  const nt = 28;
  const np = 56;
  const grid: Vec3[][] = [];
  const e = model.rEigenvectors;
  const s = model.semiAxes;
  for (let i = 0; i < nt; i++) {
    const theta = (Math.PI * i) / (nt - 1);
    const row: Vec3[] = [];
    for (let j = 0; j < np; j++) {
      const phi = (2 * Math.PI * j) / np;
      const u = anglesToDirection(theta, phi);
      let p: Vec3 = [0, 0, 0];
      for (let m = 0; m < 3; m++) p = add(p, scaleV(e[m], s[m] * (u[0] * e[m][0] + u[1] * e[m][1] + u[2] * e[m][2])));
      row.push(p);
    }
    grid.push(row);
  }
  const faces: Face[] = [];
  const base: readonly [number, number, number] = palette.light ? [109, 40, 217] : [167, 139, 250];
  for (let i = 0; i < nt - 1; i++) {
    for (let j = 0; j < np; j++) {
      const j1 = (j + 1) % np;
      faces.push({
        pts: [grid[i][j], grid[i][j1], grid[i + 1][j1], grid[i + 1][j]],
        fill: "rgba(" + base[0] + ", " + base[1] + ", " + base[2] + ", " + (palette.light ? 0.2 : 0.17) + ")",
      });
    }
  }
  const segments: Segment[] = [];
  const edge = "rgba(" + base[0] + ", " + base[1] + ", " + base[2] + ", 0.5)";
  const positive = s.filter((v) => v > 1e-6).length;
  if (positive >= 2) {
    for (let i = 4; i < nt - 1; i += 6) {
      for (let j = 0; j < np; j++) segments.push({ a: grid[i][j], b: grid[i][(j + 1) % np], color: edge, width: 0.8 });
    }
    for (let j = 0; j < np; j += 8) {
      for (let i = 0; i < nt - 1; i++) segments.push({ a: grid[i][j], b: grid[i + 1][j], color: edge, width: 0.8 });
    }
  } else if (positive === 1) {
    const m = s.findIndex((v) => v > 1e-6);
    segments.push({ a: scaleV(e[m], -s[m]), b: scaleV(e[m], s[m]), color: edge, width: 5 });
  }
  const axisColors = palette.light ? ["#0f766e", "#a33715", "#1d4ed8"] : ["#5eead4", "#fdba74", "#93c5fd"];
  for (let m = 0; m < 3; m++) {
    if (s[m] < 1e-6) continue;
    segments.push({ a: scaleV(e[m], -s[m]), b: scaleV(e[m], s[m]), color: axisColors[m], width: 1.6 });
  }
  segments.push(...arrowSegments([0, 0, 0], model.a, palette.arrow));
  return {
    faces,
    segments,
    markers: [{ p: model.a, kind: "dot" }],
    axes: [
      { dir: [1, 0, 0], label: "x", length: 1.15 },
      { dir: [0, 1, 0], label: "y", length: 1.15 },
      { dir: [0, 0, 1], label: "z", length: 1.15 },
    ],
    extent: 1.25,
  };
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, glow: string) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r * 2.1, 0, Math.PI * 2);
  ctx.fillStyle = glow;
  ctx.fill();
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const rad = k % 2 === 0 ? r : r * 0.45;
    const ang = -Math.PI / 2 + (Math.PI * k) / 5;
    const px = x + rad * Math.cos(ang);
    const py = y + rad * Math.sin(ang);
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.stroke();
  ctx.restore();
}

function renderScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scene: Scene,
  wire: readonly Segment[],
  cam: Camera,
  palette: Palette,
) {
  ctx.clearRect(0, 0, width, height);
  const cx = width / 2;
  const cy = height / 2;
  const scale = (Math.min(width, height) / 2 / scene.extent) * 0.92;
  const P = (p: Vec3) => project(p, cam, cx, cy, scale);

  const drawSegment = (s: Segment, color: string) => {
    const a = P(s.a);
    const b = P(s.b);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = s.width;
    ctx.setLineDash(s.dash ? [...s.dash] : []);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  // Back half of the reference sphere.
  for (const s of wire) {
    const depth = (P(s.a).depth + P(s.b).depth) / 2;
    if (depth < 0) drawSegment(s, palette.wire);
  }
  // Back axes.
  ctx.font = "12px ui-monospace, SFMono-Regular, Menlo, monospace";
  for (const axis of scene.axes) {
    const a = scaleV(axis.dir, -axis.length);
    const b = scaleV(axis.dir, axis.length);
    const depth = P(b).depth;
    if (depth < 0) drawSegment({ a, b, color: palette.axis, width: 1 }, palette.axis);
  }

  // Faces, painter-sorted back to front.
  const sorted = scene.faces
    .map((face) => {
      let depth = 0;
      for (const p of face.pts) depth += P(p).depth;
      return { face, depth: depth / face.pts.length };
    })
    .sort((a, b) => a.depth - b.depth);
  for (const { face } of sorted) {
    ctx.beginPath();
    face.pts.forEach((p, index) => {
      const q = P(p);
      if (index === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    });
    ctx.closePath();
    ctx.fillStyle = face.fill;
    ctx.fill();
    if (face.stroke) {
      ctx.strokeStyle = face.stroke;
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
  }

  for (const s of scene.segments) drawSegment(s, s.color);

  // Front half of the reference sphere and front axes.
  for (const s of wire) {
    const depth = (P(s.a).depth + P(s.b).depth) / 2;
    if (depth >= 0) drawSegment(s, palette.wireFront);
  }
  for (const axis of scene.axes) {
    const a = scaleV(axis.dir, -axis.length);
    const b = scaleV(axis.dir, axis.length);
    if (P(b).depth >= 0) drawSegment({ a, b, color: palette.axis, width: 1 }, palette.axis);
    const tip = P(scaleV(axis.dir, axis.length * 1.08));
    ctx.fillStyle = palette.label;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(axis.label, tip.x, tip.y);
    const neg = P(scaleV(axis.dir, -axis.length * 1.08));
    ctx.globalAlpha = 0.55;
    ctx.fillText("−" + axis.label, neg.x, neg.y);
    ctx.globalAlpha = 1;
  }

  const markers = [...scene.markers].sort((m1, m2) => P(m1.p).depth - P(m2.p).depth);
  for (const m of markers) {
    const q = P(m.p);
    const behind = q.depth < 0;
    ctx.globalAlpha = behind ? 0.55 : 1;
    if (m.kind === "star") {
      drawStar(ctx, q.x, q.y, 7, palette.star, palette.starGlow);
      if (m.label) {
        ctx.fillStyle = palette.star;
        ctx.font = "bold 13px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(m.label, q.x + 10, q.y - 9);
      }
    } else {
      ctx.beginPath();
      ctx.arc(q.x, q.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = palette.arrow;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

function fmt(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return "—";
  const v = Math.abs(value) < 5e-4 ? 0 : value;
  return v.toFixed(digits);
}

function fmtVec(v: Vec3): string {
  return "(" + fmt(v[0]) + ", " + fmt(v[1]) + ", " + fmt(v[2]) + ")";
}

export function QutritBloch3D({
  rho,
  lang,
  qutritLabel,
}: {
  rho: Matrix;
  lang: Lang;
  qutritLabel?: string;
}) {
  const copy = COPY[lang];
  const [model, setModel] = useState<Bloch3DModel>("majorana");
  const [section, setSection] = useState<Omega3SectionId>("128");
  const [slice, setSlice] = useState<Omega3Slice123>("origin");
  const [camera, setCamera] = useState<Camera>({ yaw: DEFAULT_YAW, pitch: DEFAULT_PITCH });
  const [light, setLight] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const [noContext, setNoContext] = useState(false);
  const hintId = useId();

  const bloch = useMemo(() => blochVectorFromDensity(rho), [rho]);
  const majorana = useMemo(() => computeMajoranaStars(rho), [rho]);
  const husimi = useMemo(() => sampleHusimiSurface(rho, 29, 56), [rho]);
  const omega = useMemo(() => {
    const mesh: Vec3[][] = [];
    const nt = 33;
    const np = 64;
    for (let i = 0; i < nt; i++) {
      const theta = (Math.PI * i) / (nt - 1);
      const row: Vec3[] = [];
      for (let j = 0; j < np; j++) {
        const phi = (2 * Math.PI * j) / np;
        const u = anglesToDirection(theta, phi);
        row.push(scaleV(u, omega3BoundaryRadius(section, u, slice)));
      }
      mesh.push(row);
    }
    return { mesh, projection: omega3Projection(rho, section, slice) };
  }, [rho, section, slice]);
  const kurzynski = useMemo(() => computeKurzynskiModel(rho), [rho]);

  const palette = light ? LIGHT : DARK;
  const scene = useMemo<Scene>(() => {
    if (model === "majorana") {
      return buildMajoranaScene({ surface: husimi, stars: majorana.stars }, palette);
    }
    if (model === "omega3") {
      const proj = omega.projection;
      return buildOmegaScene({ mesh: omega.mesh, projected: proj.projected, full: null, section }, palette);
    }
    return buildEllipsoidScene({ model: kurzynski }, palette);
  }, [model, husimi, majorana, omega, kurzynski, palette, section]);

  const wire = useMemo(() => sphereWireframe(1, palette).back, [palette]);

  // Theme detection (client only).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const host = canvas.closest("[data-qutrit-theme]");
    const update = () => setLight(host?.getAttribute("data-qutrit-theme") === "light");
    update();
    if (!host) return;
    const observer = new MutationObserver(update);
    observer.observe(host, { attributes: true, attributeFilter: ["data-qutrit-theme"] });
    return () => observer.disconnect();
  }, []);

  // Draw.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setNoContext(true);
        return;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderScene(ctx, w, h, scene, wire, camera, palette);
      canvas.dataset.rendered = "true";
    };
    draw();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [scene, wire, camera, palette]);

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    dragRef.current = { id: drag.id, x: event.clientX, y: event.clientY };
    setCamera((cam) => ({
      yaw: cam.yaw + dx * 0.01,
      pitch: Math.max(-1.45, Math.min(1.45, cam.pitch + dy * 0.01)),
    }));
  };
  const endDrag = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current?.id === event.pointerId) dragRef.current = null;
  };
  const resetView = () => setCamera({ yaw: DEFAULT_YAW, pitch: DEFAULT_PITCH });
  const onKeyDown = (event: ReactKeyboardEvent<HTMLCanvasElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const step = Math.PI / 18;
    let dyaw = 0;
    let dpitch = 0;
    if (event.key === "ArrowLeft") dyaw = -step;
    else if (event.key === "ArrowRight") dyaw = step;
    else if (event.key === "ArrowUp") dpitch = -step;
    else if (event.key === "ArrowDown") dpitch = step;
    else return;
    // Keep the lab-wide arrow shortcuts (playhead) from also firing.
    event.preventDefault();
    event.stopPropagation();
    setCamera((cam) => ({
      yaw: cam.yaw + dyaw,
      pitch: Math.max(-1.45, Math.min(1.45, cam.pitch + dpitch)),
    }));
  };

  const purity = majorana.purity;
  const shapeText =
    section === "381"
      ? copy.shape381
      : section === "128"
        ? copy.shape128
        : section === "146"
          ? copy.shape146
          : slice === "half"
            ? copy.shape123half
            : copy.shape123origin;

  const models: readonly { id: Bloch3DModel; label: string }[] = [
    { id: "majorana", label: copy.modelMajorana },
    { id: "omega3", label: copy.modelOmega },
    { id: "ellipsoid", label: copy.modelEllipsoid },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="qutrit-3d-viewer">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={copy.modelAria}>
        {models.map((m) => (
          <button
            key={m.id}
            type="button"
            className="qutrit-pill"
            aria-pressed={model === m.id}
            data-testid={"qutrit-3d-model-" + m.id}
            onClick={() => setModel(m.id)}
          >
            {m.label}
          </button>
        ))}
        <button
          type="button"
          className="qutrit-pill ml-auto"
          data-testid="qutrit-3d-reset"
          onClick={resetView}
        >
          {copy.reset}
        </button>
      </div>

      {model === "omega3" ? (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={copy.sectionAria}>
          {(["381", "128", "146", "123"] as const).map((id) => (
            <button
              key={id}
              type="button"
              className="qutrit-pill font-mono"
              aria-pressed={section === id}
              data-testid={"qutrit-3d-section-" + id}
              onClick={() => setSection(id)}
            >
              {SECTION_LABELS[id]}
            </button>
          ))}
          {section === "123" ? (
            <span className="flex gap-1.5" role="group" aria-label={copy.sliceAria}>
              {(["origin", "half"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  className="qutrit-pill"
                  aria-pressed={slice === s}
                  data-testid={"qutrit-3d-slice-" + s}
                  onClick={() => setSlice(s)}
                >
                  {s === "origin" ? copy.sliceOrigin : copy.sliceHalf}
                </button>
              ))}
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="qutrit-3d-layout">
        <div className="relative min-w-0">
          <canvas
            ref={canvasRef}
            className="qutrit-3d-canvas focusable"
            role="img"
            tabIndex={0}
            aria-label={(qutritLabel ? qutritLabel + " · " : "") + copy.canvasAria}
            aria-describedby={hintId}
            aria-roledescription={lang === "es" ? "vista 3D rotable" : "rotatable 3D view"}
            data-testid="qutrit-3d-canvas"
            data-model={model}
            data-section={model === "omega3" ? section : undefined}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onDoubleClick={resetView}
            onKeyDown={onKeyDown}
          />
          {noContext ? (
            <p
              role="status"
              data-testid="qutrit-3d-no-context"
              className="absolute inset-x-3 top-3 rounded-md border border-line bg-void-soft/90 px-3 py-2 font-mono text-[11px] leading-snug text-ink"
            >
              {copy.noContext}
            </p>
          ) : null}
          <span
            id={hintId}
            className="pointer-events-none absolute bottom-1.5 left-2 font-mono text-[9px] text-graphite"
          >
            {copy.dragHint}
            <span className="sr-only"> {copy.keyboardHint}</span>
          </span>
        </div>

        <div className="flex min-w-0 flex-col gap-2 font-mono text-[11px] leading-relaxed">
          <div className="flex flex-wrap gap-1.5">
            <span className="qutrit-badge" data-testid="qutrit-3d-purity">
              {copy.purity}: {fmt(purity)}
            </span>
            <span className="qutrit-badge">
              {copy.blochRadius}: {fmt(bloch.norm)}
            </span>
          </div>

          {model === "majorana" ? (
            <>
              <span
                className="qutrit-badge self-start"
                data-tone={majorana.isPure ? "ok" : "warn"}
                data-testid="qutrit-3d-stars-badge"
              >
                {majorana.isPure ? copy.pureBadge : copy.mixedBadge}
              </span>
              {majorana.stars ? (
                <div className="text-graphite" data-testid="qutrit-3d-stars">
                  <div>★₁ {fmtVec(majorana.stars[0])}</div>
                  <div>★₂ {fmtVec(majorana.stars[1])}</div>
                </div>
              ) : null}
              <p className="text-graphite">
                <QutritMathText text={copy.mapping} />
              </p>
              <p className="text-graphite">
                <QutritMathText text={copy.majoranaCaption} />
              </p>
            </>
          ) : null}

          {model === "omega3" ? (
            <>
              <span
                className="qutrit-badge self-start"
                data-tone={omega.projection.inSlice ? "ok" : "warn"}
                data-testid="qutrit-3d-residual"
              >
                {copy.residual}: {fmt(omega.projection.residualNorm)}
              </span>
              <p className="text-graphite">
                {omega.projection.inSlice ? copy.inSlice : copy.outOfSlice}
              </p>
              <div className="text-graphite">
                {SECTION_LABELS[section]}: {fmtVec(omega.projection.projected)}
              </div>
              <p className="text-graphite">{shapeText}</p>
              <p className="text-graphite">
                <QutritMathText text={copy.omegaCaption} />
              </p>
            </>
          ) : null}

          {model === "ellipsoid" ? (
            <>
              <div className="text-graphite" data-testid="qutrit-3d-polarization">
                {copy.polarization} = {fmtVec(kurzynski.a)} · ‖a‖ = {fmt(Math.hypot(...kurzynski.a))}
              </div>
              <div className="text-graphite">
                {copy.rEigen}: ({kurzynski.rEigenvalues.map((v) => fmt(v)).join(", ")}) · {copy.rankLabel} ={" "}
                {kurzynski.rank}
              </div>
              <div className="text-graphite">
                {copy.semiAxes}: ({kurzynski.semiAxes.map((v) => fmt(v)).join(", ")})
              </div>
              <div className="text-graphite" data-testid="qutrit-3d-ratio">
                {copy.quadratic}:{" "}
                {kurzynski.ratio === null
                  ? "—"
                  : fmt(kurzynski.ratio)}{" "}
                · aᵀRa = {fmt(kurzynski.quadratic, 4)} · 4det R = {fmt(kurzynski.bound, 4)}
              </div>
              {kurzynski.degenerate ? (
                <span className="qutrit-badge self-start" data-tone="warn">
                  {copy.degenerate}
                </span>
              ) : null}
              <p className="text-graphite">
                <QutritMathText text={copy.ellipsoidCaption} />
              </p>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export interface QutritBloch3DSectionProps {
  readonly reducedDensityMatrices: readonly Matrix[];
  readonly lang: Lang;
}

/** Hero 3D section for the phase panel, with q₀/q₁/q₂ selector for multi-qutrit registers. */
export function QutritBloch3DSection({ reducedDensityMatrices, lang }: QutritBloch3DSectionProps) {
  const copy = COPY[lang];
  const [selected, setSelected] = useState(0);
  const count = reducedDensityMatrices.length;
  const index = Math.min(selected, Math.max(0, count - 1));
  const rho = reducedDensityMatrices[index];
  if (!rho) return null;
  return (
    <section className="qutrit-panel-card" data-testid="qutrit-3d-section">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="qutrit-panel-title">{copy.title}</h2>
        {count > 1 ? (
          <div className="flex gap-1.5" role="group" aria-label={copy.qutritAria}>
            {reducedDensityMatrices.map((_, q) => (
              <button
                key={q}
                type="button"
                className="qutrit-pill font-mono"
                aria-pressed={index === q}
                data-testid={"qutrit-3d-qutrit-" + q}
                onClick={() => setSelected(q)}
              >
                {qutritWireLabel(q)}
              </button>
            ))}
          </div>
        ) : (
          <span className="qutrit-badge font-mono">{qutritWireLabel(0)}</span>
        )}
      </div>
      <QutritBloch3D rho={rho} lang={lang} qutritLabel={qutritWireLabel(index)} />
    </section>
  );
}
