/**
 * Combinatorial surfaces used by the P1 classification tests and by the
 * genus-2 catalog meshes.
 *
 * Closed orientable surfaces satisfy χ = 2 − 2g.
 * Closed non-orientable surfaces satisfy χ = 2 − k, k = crosscap number ≥ 1,
 * and are homeomorphic to the connected sum of k copies of RP².
 * Connected sum of closed surfaces obeys χ(A # B) = χ(A) + χ(B) − 2,
 * realized here by deleting one triangle from each mesh and identifying the
 * two boundary triangles with opposite orientation.
 *
 * Constructors throw on a misuse of their integer parameters. A mesh that is
 * merely non-manifold is returned and left for `meshInvariants` to describe.
 */

export interface RawMesh {
  gridPos: Float32Array;
  indices: Uint32Array;
}

export interface Genus2Profile {
  major: number;
  minor: number;
  /** Gap between the facing equators before the three vertex pairs are identified. */
  gap: number;
}

function requireInt(name: string, n: number, min: number): void {
  if (!Number.isInteger(n) || n < min)
    throw new Error(`${name}: expected an integer ≥ ${min}, got ${n}`);
}

export function translateMesh(mesh: RawMesh, dx: number, dy: number, dz: number): RawMesh {
  const gridPos = mesh.gridPos.slice();
  for (let i = 0; i < gridPos.length; i += 3) {
    gridPos[i] += dx;
    gridPos[i + 1] += dy;
    gridPos[i + 2] += dz;
  }
  return { gridPos, indices: mesh.indices };
}

export interface ConnectedSumOptions {
  /** Triangle ordinal in A (default 0). */
  faceA?: number;
  /** Triangle ordinal in B (default 0). */
  faceB?: number;
  /** Per-vertex scalars of A, averaged across the glued pairs. */
  fieldsA?: Float32Array[];
  /** Per-vertex scalars of B, same length as `fieldsA`. */
  fieldsB?: Float32Array[];
}

export interface SumMesh extends RawMesh {
  fields: Float32Array[];
}

/**
 * A # B. The boundary triangles are identified in opposite order so an
 * orientable sum of orientable surfaces stays orientable.
 */
export function connectedSum(a: RawMesh, b: RawMesh, options: ConnectedSumOptions = {}): SumMesh {
  const faceA = options.faceA ?? 0;
  const faceB = options.faceB ?? 0;
  const fieldsA = options.fieldsA ?? [];
  const fieldsB = options.fieldsB ?? [];
  if (fieldsA.length !== fieldsB.length)
    throw new Error("connectedSum: fieldsA and fieldsB must have the same length");
  if (faceA < 0 || faceB < 0 || (faceA + 1) * 3 > a.indices.length || (faceB + 1) * 3 > b.indices.length)
    throw new Error(`connectedSum: face ordinal out of range (A has ${a.indices.length / 3} faces, B has ${b.indices.length / 3})`);
  const aN = a.gridPos.length / 3;
  const bN = b.gridPos.length / 3;
  for (const field of fieldsA) if (field.length !== aN) throw new Error("connectedSum: a field of A does not match A's vertex count");
  for (const field of fieldsB) if (field.length !== bN) throw new Error("connectedSum: a field of B does not match B's vertex count");

  const ia = faceA * 3;
  const ib = faceB * 3;
  const La = [a.indices[ia], a.indices[ia + 1], a.indices[ia + 2]];
  const Lb = [b.indices[ib], b.indices[ib + 1], b.indices[ib + 2]];
  // Opposite order: (R0, R1, R2) ↦ (L0, L2, L1).
  const mapB = new Map<number, number>();
  mapB.set(Lb[0], La[0]);
  mapB.set(Lb[1], La[2]);
  mapB.set(Lb[2], La[1]);
  let next = aN;
  for (let i = 0; i < bN; i++) if (!mapB.has(i)) mapB.set(i, next++);

  const pos = new Float32Array(next * 3);
  pos.set(a.gridPos.subarray(0, aN * 3));
  for (let i = 0; i < bN; i++) {
    const dest = mapB.get(i);
    if (dest === undefined || dest < aN) continue;
    pos[dest * 3] = b.gridPos[i * 3];
    pos[dest * 3 + 1] = b.gridPos[i * 3 + 1];
    pos[dest * 3 + 2] = b.gridPos[i * 3 + 2];
  }
  const pairs: [number, number][] = [[Lb[0], La[0]], [Lb[1], La[2]], [Lb[2], La[1]]];
  for (const [src, dest] of pairs) {
    pos[dest * 3] = (a.gridPos[dest * 3] + b.gridPos[src * 3]) / 2;
    pos[dest * 3 + 1] = (a.gridPos[dest * 3 + 1] + b.gridPos[src * 3 + 1]) / 2;
    pos[dest * 3 + 2] = (a.gridPos[dest * 3 + 2] + b.gridPos[src * 3 + 2]) / 2;
  }

  const fields = fieldsA.map((field, k) => {
    const out = new Float32Array(next);
    out.set(field.subarray(0, aN));
    const other = fieldsB[k];
    for (let i = 0; i < bN; i++) {
      const dest = mapB.get(i);
      if (dest === undefined || dest < aN) continue;
      out[dest] = other[i];
    }
    for (const [src, dest] of pairs) out[dest] = (field[dest] + other[src]) / 2;
    return out;
  });

  const out: number[] = [];
  for (let t = 0; t < a.indices.length; t += 3) {
    if (t === ia) continue;
    out.push(a.indices[t], a.indices[t + 1], a.indices[t + 2]);
  }
  for (let t = 0; t < b.indices.length; t += 3) {
    if (t === ib) continue;
    const i0 = mapB.get(b.indices[t]);
    const i1 = mapB.get(b.indices[t + 1]);
    const i2 = mapB.get(b.indices[t + 2]);
    if (i0 === undefined || i1 === undefined || i2 === undefined)
      throw new Error("connectedSum: vertex of B was not mapped");
    out.push(i0, i1, i2);
  }
  return { gridPos: pos, indices: new Uint32Array(out), fields };
}

export function tetrahedron(): RawMesh {
  return {
    gridPos: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]),
    indices: new Uint32Array([0, 1, 2, 0, 3, 1, 0, 2, 3, 1, 3, 2]),
  };
}

/** n × n grid of quads, triangulated. χ = 1, one boundary component, 4n boundary edges. */
export function disk(n: number): RawMesh {
  requireInt("disk", n, 1);
  const w = n + 1;
  const pos = new Float32Array(w * w * 3);
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i;
    pos[k * 3] = i;
    pos[k * 3 + 1] = j;
    pos[k * 3 + 2] = 0;
  }
  const idx: number[] = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  return { gridPos: pos, indices: new Uint32Array(idx) };
}

/**
 * Cylinder, which is an annulus. n ≥ 3 around, one strip across.
 * χ = 0, two boundary components, 2n boundary edges.
 */
export function annulus(n: number): RawMesh {
  requireInt("annulus", n, 3);
  const pos = new Float32Array(2 * n * 3);
  for (let i = 0; i < n; i++) {
    const th = (2 * Math.PI * i) / n;
    const c = Math.cos(th), s = Math.sin(th);
    pos[(i * 2) * 3] = 1.2 * c;
    pos[(i * 2) * 3 + 1] = 1.2 * s;
    pos[(i * 2) * 3 + 2] = -0.45;
    pos[(i * 2 + 1) * 3] = 1.2 * c;
    pos[(i * 2 + 1) * 3 + 1] = 1.2 * s;
    pos[(i * 2 + 1) * 3 + 2] = 0.45;
  }
  const idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const i2 = (i + 1) % n;
    const a = i * 2, b = i2 * 2, c = i * 2 + 1, d = i2 * 2 + 1;
    idx.push(a, b, c, b, d, c);
  }
  return { gridPos: pos, indices: new Uint32Array(idx) };
}

/**
 * Möbius band: the annulus, with the closing strip glued by a reversal.
 * χ = 0, one boundary component, not orientable. n ≥ 3.
 */
export function mobiusBand(n: number): RawMesh {
  requireInt("mobiusBand", n, 3);
  const pos = new Float32Array(2 * n * 3);
  for (let i = 0; i < n; i++) {
    const th = (2 * Math.PI * i) / n;
    const c = Math.cos(th), s = Math.sin(th);
    const half = th / 2;
    for (let j = 0; j < 2; j++) {
      const v = j === 0 ? -0.35 : 0.35;
      const radial = 1 + v * Math.cos(half);
      const k = i * 2 + j;
      pos[k * 3] = radial * c;
      pos[k * 3 + 1] = radial * s;
      pos[k * 3 + 2] = v * Math.sin(half);
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const twist = i === n - 1;
    const i2 = (i + 1) % n;
    const jOf = (j: number) => (twist ? 1 - j : j);
    const a = i * 2;
    const b = i2 * 2 + jOf(0);
    const c = i * 2 + 1;
    const d = i2 * 2 + jOf(1);
    idx.push(a, b, c, b, d, c);
  }
  return { gridPos: pos, indices: new Uint32Array(idx) };
}

/**
 * Klein bottle as an n × n grid quotient, n ≥ 3.
 * Horizontal edges are identified in the same direction; the vertical seam
 * reverses i ↦ (n − i) mod n. V = n², F = 2n², χ = 0, crosscap number 2.
 * Positions lie on a moment curve so no face is collinear.
 */
export function kleinBottle(n: number): RawMesh {
  requireInt("kleinBottle", n, 3);
  const V = n * n;
  const pos = new Float32Array(V * 3);
  const id = (i: number, j: number) => {
    const ii = ((i % n) + n) % n;
    const jj = ((j % n) + n) % n;
    return jj * n + ii;
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const t = id(i, j) + 1;
    const k = id(i, j);
    pos[k * 3] = t;
    pos[k * 3 + 1] = t * t * 0.17;
    pos[k * 3 + 2] = t * t * t * 0.01;
  }
  const idx: number[] = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = id(i, j);
    const b = id(i + 1, j);
    if (j < n - 1) {
      const c = id(i, j + 1);
      const d = id(i + 1, j + 1);
      idx.push(a, b, c, b, d, c);
    } else {
      // (i, n) ~ (n − i, 0). The image of i+1 is n − (i+1).
      const c = id(n - i, 0);
      const d = id(n - (i + 1), 0);
      idx.push(a, b, c, b, d, c);
    }
  }
  return { gridPos: pos, indices: new Uint32Array(idx) };
}

function icosahedronGeometry(): { pos: number[][]; faces: number[][] } {
  const t = (1 + Math.sqrt(5)) / 2;
  const pos: number[][] = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ];
  const faces: number[][] = [];
  const n = pos.length;
  const sub = (p: number[], q: number[]) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
  const cross = (u: number[], v: number[]) => [
    u[1] * v[2] - u[2] * v[1],
    u[2] * v[0] - u[0] * v[2],
    u[0] * v[1] - u[1] * v[0],
  ];
  const dot = (u: number[], v: number[]) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    const nrm = cross(sub(pos[j], pos[i]), sub(pos[k], pos[i]));
    const area = Math.hypot(nrm[0], nrm[1], nrm[2]);
    if (area < 1e-8) continue;
    let posSide = 0, negSide = 0;
    for (let v = 0; v < n; v++) {
      if (v === i || v === j || v === k) continue;
      const d = dot(nrm, sub(pos[v], pos[i]));
      if (d > 1e-6) posSide++;
      else if (d < -1e-6) negSide++;
    }
    if (posSide !== 0 && negSide !== 0) continue;
    const mid = [
      (pos[i][0] + pos[j][0] + pos[k][0]) / 3,
      (pos[i][1] + pos[j][1] + pos[k][1]) / 3,
      (pos[i][2] + pos[j][2] + pos[k][2]) / 3,
    ];
    const outward = dot(nrm, mid) > 0;
    faces.push(outward ? [i, j, k] : [i, k, j]);
  }
  return { pos, faces };
}

/** Regular icosahedron. Closed orientable, χ = 2, and the straight realization embeds in R³. */
export function icosahedralSphere(): RawMesh {
  const { pos, faces } = icosahedronGeometry();
  const gridPos = new Float32Array(pos.length * 3);
  pos.forEach((p, i) => {
    gridPos[i * 3] = p[0];
    gridPos[i * 3 + 1] = p[1];
    gridPos[i * 3 + 2] = p[2];
  });
  const idx: number[] = [];
  for (const [a, b, c] of faces) idx.push(a, b, c);
  return { gridPos, indices: new Uint32Array(idx) };
}

/**
 * RP² as the antipodal quotient of the icosahedron.
 * V = 6, E = 15, F = 10, χ = 1, crosscap number 1.
 * Vertex positions are the moment curve (no three collinear). A straight
 * realization in R³ cannot be an embedding.
 */
export function realProjectivePlane(): RawMesh {
  const { pos, faces } = icosahedronGeometry();
  const opp = pos.map((p, i) => {
    for (let j = 0; j < pos.length; j++) {
      if (Math.abs(pos[j][0] + p[0]) < 1e-6 && Math.abs(pos[j][1] + p[1]) < 1e-6 && Math.abs(pos[j][2] + p[2]) < 1e-6)
        return j;
    }
    throw new Error(`realProjectivePlane: vertex ${i} has no antipode`);
  });
  const canon = opp.map((o, i) => Math.min(i, o));
  const dense = new Map<number, number>();
  for (const c of canon) if (!dense.has(c)) dense.set(c, dense.size);
  const q = (i: number) => {
    const id = dense.get(canon[i]);
    if (id === undefined) throw new Error("realProjectivePlane: missing quotient vertex");
    return id;
  };
  const seen = new Set<string>();
  const idx: number[] = [];
  for (const [a, b, c] of faces) {
    const qa = q(a), qb = q(b), qc = q(c);
    if (qa === qb || qb === qc || qa === qc) continue;
    const key = [qa, qb, qc].sort((x, y) => x - y).join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    idx.push(qa, qb, qc);
  }
  const V = dense.size;
  const gridPos = new Float32Array(V * 3);
  for (let i = 0; i < V; i++) {
    const t = i + 1;
    gridPos[i * 3] = t;
    gridPos[i * 3 + 1] = t * t * 0.17;
    gridPos[i * 3 + 2] = t * t * t * 0.01;
  }
  return { gridPos, indices: new Uint32Array(idx) };
}

/** Flat n × n toroidal grid, translated to height z. χ = 0 for every n ≥ 3. */
function abstractTorus(n: number, z: number): RawMesh {
  const V = n * n;
  const pos = new Float32Array(V * 3);
  const id = (i: number, j: number) => ((j % n) + n) % n * n + ((i % n) + n) % n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = id(i, j);
    pos[k * 3] = i;
    pos[k * 3 + 1] = j;
    pos[k * 3 + 2] = z + 0.03 * Math.sin(i + 2 * j);
  }
  const idx: number[] = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1);
    idx.push(a, b, c, b, d, c);
  }
  return { gridPos: pos, indices: new Uint32Array(idx) };
}

/**
 * The moment curve (t, t², t³) has no three collinear points, and consecutive
 * parameters are far apart compared with the weld tolerance. Connected-sum
 * geometry averages vertex positions and can drop two combinatorially distinct
 * vertices into one cell; the classification depends on the indices, so the
 * finished complex is placed on this curve.
 */
function withSeparatedPositions(mesh: RawMesh): RawMesh {
  const V = mesh.gridPos.length / 3;
  const gridPos = new Float32Array(V * 3);
  for (let i = 0; i < V; i++) {
    const t = i + 1;
    gridPos[i * 3] = t;
    gridPos[i * 3 + 1] = t * t * 0.17;
    gridPos[i * 3 + 2] = t * t * t * 0.013;
  }
  return { gridPos, indices: mesh.indices };
}

/** Closed orientable surface of genus g, as a tetrahedron (g = 0), a torus, or a connected sum of g tori. */
export function orientableOfGenus(g: number, n = 4): RawMesh {
  requireInt("orientableOfGenus", g, 0);
  if (g === 0) return tetrahedron();
  requireInt("orientableOfGenus", n, 3);
  let mesh: RawMesh = abstractTorus(n, 0);
  for (let i = 1; i < g; i++) {
    const next = translateMesh(abstractTorus(n, 0), i * (n + 5), 0, 0);
    mesh = connectedSum(mesh, next);
  }
  return withSeparatedPositions(mesh);
}

/** #^k RP². χ = 2 − k. k = 1 is RP², k = 2 is the Klein bottle. */
export function nonOrientableOfCrosscap(k: number): RawMesh {
  requireInt("nonOrientableOfCrosscap", k, 1);
  let mesh: RawMesh = realProjectivePlane();
  for (let i = 1; i < k; i++) {
    const next = translateMesh(realProjectivePlane(), i * 12, 0, 0);
    mesh = connectedSum(mesh, next);
  }
  return withSeparatedPositions(mesh);
}

interface TorusPatch extends RawMesh {
  gu: Float32Array;
  gv: Float32Array;
}

function roundTorus(n: number, R: number, r: number, cx: number): TorusPatch {
  const V = n * n;
  const pos = new Float32Array(V * 3);
  const gu = new Float32Array(V);
  const gv = new Float32Array(V);
  const id = (i: number, j: number) => ((j % n) + n) % n * n + ((i % n) + n) % n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = (2 * Math.PI * i) / n;
    const v = (2 * Math.PI * j) / n;
    const ring = R + r * Math.cos(v);
    const k = id(i, j);
    pos[k * 3] = cx + ring * Math.cos(u);
    pos[k * 3 + 1] = ring * Math.sin(u);
    pos[k * 3 + 2] = r * Math.sin(v);
    gu[k] = u;
    gv[k] = v;
  }
  const idx: number[] = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1);
    idx.push(a, b, c, b, d, c);
  }
  return { gridPos: pos, indices: new Uint32Array(idx), gu, gv };
}

/**
 * Embedded connected sum of two round tori. The deleted triangles face each
 * other across `gap`, so the identification moves vertices by about gap/2.
 * n ≥ 3. The right-hand face sits at parameter u = π (index floor(n/2)),
 * independent of the radii, so two profiles at the same n have the same
 * combinatorics and can be interpolated vertex-wise.
 */
export function genus2Mesh(n: number, profile: Genus2Profile): RawMesh & { gu: Float32Array; gv: Float32Array } {
  requireInt("genus2Mesh", n, 3);
  if (!(profile.major > profile.minor && profile.minor > 0 && profile.gap > 0))
    throw new Error("genus2Mesh: need major > minor > 0 and gap > 0");
  const { major: R, minor: r, gap } = profile;
  const s = R + r + gap / 2;
  const left = roundTorus(n, R, r, -s);
  const right = roundTorus(n, R, r, s);
  const summed = connectedSum(left, right, {
    faceA: 0,
    faceB: 2 * Math.floor(n / 2),
    fieldsA: [left.gu, left.gv],
    fieldsB: [right.gu, right.gv],
  });
  const gu = summed.fields[0];
  const gv = summed.fields[1];
  if (!gu || !gv) throw new Error("genus2Mesh: parameter fields were not returned");
  return { gridPos: summed.gridPos, indices: summed.indices, gu, gv };
}
