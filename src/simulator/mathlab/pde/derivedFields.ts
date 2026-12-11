/**
 * Derived fields for a 2D temperature slice.
 * 
 * Pure function (no React dependencies). Computes gradient, magnitude,
 * Laplacian, and heat flux from a temperature slice on a uniform grid.
 * 
 * Output shape (exact match with former local function):
 *   gradX: number[][] - x-derivative
 *   gradY: number[][] - y-derivative  
 *   gradMag: number[][] - |∇T| = sqrt(gradX²+gradY²)
 *   laplacian: number[][] - ∇²T = ∂²T/∂x² + ∂²T/∂y²
 *   heatFluxX: number[][] - -gradX (k=1 simplification, documented)
 *   heatFluxY: number[][] - -gradY (k=1 simplification, documented)
 * 
 * Validation (per spec §69/§70):
 *   - nx/ny >= 2, all rows length ny, xGrid.length===nx, yGrid.length===ny
 *   - dx/dy finite non-zero; grid values finite
 *   - Uniformity checked with small tolerance for floating-point round-off
 *   - Values (grid & temperature) must be finite
 *   - Invalid inputs throw InvalidInputError
 * 
 * Derivative contracts (per axis, applied identically to X and Y):
 *   First derivative at point i:
 *     - interior (1 < i < nx-2): central difference (u[i+1]-u[i-1])/(2h)
 *     - border with n=2 points available: first-order unilateral
 *           (u[1]-u[0])/h at left, (u[n-1]-u[n-2])/h at right
 *     - border with n>=3 points: second-order unilateral
 *           at left: (-3*u[0]+4*u[1]-u[2])/(2h)
 *           at right: (3*u[n-1]-4*u[n-2]+u[n-3])/(2h)
 *     - n=2 points total: first-order unilateral only
 *   Second derivative at point i:
 *     - n=2 points total: NaN explícito (no disponible)
 *     - n=3 points: (u[0]-2*u[1]+u[2])/h², documentando orden y esquema unilateral
 *     - n>=4 at left border: (2*u[0]-5*u[1]+4*u[2]-u[3])/h²
 *     - n>=4 at right border (simétrica): (2*u[N]-5*u[N-1]+4*u[N-2]-u[N-3])/h²
 *     - interior: central difference (u[i+1]-2*u[i]+u[i-1])/h²
 *   Laplacian: d2x + d2y. Es NaN cuando AL MENOS un eje tiene 2 puntos.
 *           No se usa "(NaN)+d2" como implementación.
 *   Heat flux: q = -k·∇T con k=1 simplificación documentada.
 *           heatFluxX = -gradX, heatFluxY = -gradY.
 */

import { InvalidInputError } from "../core/errors";

// Public result contract: exactly these six fields, all same shape as the input
// slice (nx rows × ny columns).
export interface DerivedFieldsResult {
  gradX: number[][];
  gradY: number[][];
  gradMag: number[][];
  laplacian: number[][];
  heatFluxX: number[][];
  heatFluxY: number[][];
}

function isFiniteArray(arr: number[]): void {
  for (let i = 0; i < arr.length; i++) {
    if (!Number.isFinite(arr[i])) {
      throw new InvalidInputError(arr[i] + " is not finite");
    }
  }
}

// Validate that xGrid has uniform spacing within round-off tolerance
function validateUniform(x: number[], h: number): void {
  const tol = 1e-12 * Math.max(Math.abs(h), 1);
  for (let i = 1; i < x.length; i++) {
    if (Math.abs(x[i] - x[i - 1] - h) > tol) {
      throw new InvalidInputError("x grid must have uniform spacing");
    }
  }
}

// Validate that yGrid has uniform spacing within round-off tolerance
function validateUniformY(y: number[], h: number): void {
  const tol = 1e-12 * Math.max(Math.abs(h), 1);
  for (let i = 1; i < y.length; i++) {
    if (Math.abs(y[i] - y[i - 1] - h) > tol) {
      throw new InvalidInputError("y grid must have uniform spacing");
    }
  }
}

export function computeDerivedFields(
  temperatureSlice: number[][],
  xGrid: number[],
  yGrid: number[]
): DerivedFieldsResult {
  const nx = temperatureSlice.length;
  if (nx < 2) {
    throw new InvalidInputError("temperatureSlice must have at least 2 rows (nx >= 2)");
  }
  const ny = temperatureSlice[0].length;
  if (ny < 2) {
    throw new InvalidInputError("temperatureSlice rows must have at least 2 points (ny >= 2)");
  }
  for (let i = 0; i < nx; i++) {
    if (temperatureSlice[i].length !== ny) {
      throw new InvalidInputError(`row ${i} length mismatch`);
    }
  }
  if (xGrid.length !== nx) {
    throw new InvalidInputError("xGrid.length mismatch");
  }
  if (yGrid.length !== ny) {
    throw new InvalidInputError("yGrid.length mismatch");
  }
  const dx = xGrid[1] - xGrid[0];
  const dy = yGrid[1] - yGrid[0];
  if (dx === 0 || !Number.isFinite(dx)) {
    throw new InvalidInputError("dx is zero or non-finite");
  }
  if (dy === 0 || !Number.isFinite(dy)) {
    throw new InvalidInputError("dy is zero or non-finite");
  }
  validateUniform(xGrid, dx);
  validateUniformY(yGrid, dy);
  isFiniteArray(xGrid);
  isFiniteArray(yGrid);
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      if (!Number.isFinite(temperatureSlice[i][j])) {
        throw new InvalidInputError(`temp[${i}][${j}] not finite`);
      }
    }
  }

  const hx = dx;
  const hy = dy;

  const gradX: number[][] = new Array(nx);
  const gradY: number[][] = new Array(nx);
  const gradMag: number[][] = new Array(nx);
  const laplacian: number[][] = new Array(nx);
  const heatFluxX: number[][] = new Array(nx);
  const heatFluxY: number[][] = new Array(nx);

  for (let i = 0; i < nx; i++) {
    gradX[i] = new Array(ny);
    gradY[i] = new Array(ny);
    gradMag[i] = new Array(ny);
    laplacian[i] = new Array(ny);
    heatFluxX[i] = new Array(ny);
    heatFluxY[i] = new Array(ny);
  }

  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      // ----- First derivative gradX -----
      let gx: number;
      if (nx === 2) {
        gx = (temperatureSlice[1][j] - temperatureSlice[0][j]) / hx;
      } else if (nx === 3) {
        if (i === 0) gx = (-3 * temperatureSlice[0][j] + 4 * temperatureSlice[1][j] - temperatureSlice[2][j]) / (2 * hx);
        else if (i === 2) gx = (3 * temperatureSlice[2][j] - 4 * temperatureSlice[1][j] + temperatureSlice[0][j]) / (2 * hx);
        else gx = (temperatureSlice[i + 1][j] - temperatureSlice[i - 1][j]) / (2 * hx);
      } else {
        if (i === 0) gx = (-3 * temperatureSlice[0][j] + 4 * temperatureSlice[1][j] - temperatureSlice[2][j]) / (2 * hx);
        else if (i === nx - 1) gx = (3 * temperatureSlice[nx - 1][j] - 4 * temperatureSlice[nx - 2][j] + temperatureSlice[nx - 3][j]) / (2 * hx);
        else gx = (temperatureSlice[i + 1][j] - temperatureSlice[i - 1][j]) / (2 * hx);
      }
      gradX[i][j] = gx;

      // ----- First derivative gradY -----
      let gy: number;
      if (ny === 2) {
        gy = (temperatureSlice[i][1] - temperatureSlice[i][0]) / hy;
      } else if (ny === 3) {
        if (j === 0) gy = (-3 * temperatureSlice[i][0] + 4 * temperatureSlice[i][1] - temperatureSlice[i][2]) / (2 * hy);
        else if (j === 2) gy = (3 * temperatureSlice[i][ny - 1] - 4 * temperatureSlice[i][ny - 2] + temperatureSlice[i][ny - 3]) / (2 * hy);
        else gy = (temperatureSlice[i][j + 1] - temperatureSlice[i][j - 1]) / (2 * hy);
      } else {
        if (j === 0) gy = (-3 * temperatureSlice[i][0] + 4 * temperatureSlice[i][1] - temperatureSlice[i][2]) / (2 * hy);
        else if (j === ny - 1) gy = (3 * temperatureSlice[i][ny - 1] - 4 * temperatureSlice[i][ny - 2] + temperatureSlice[i][ny - 3]) / (2 * hy);
        else gy = (temperatureSlice[i][j + 1] - temperatureSlice[i][j - 1]) / (2 * hy);
      }
      gradY[i][j] = gy;

      // ----- Gradient magnitude -----
      const gx2 = gx * gx;
      const gy2 = gy * gy;
      gradMag[i][j] = Math.sqrt(gx2 + gy2);

      // ----- Second derivative d2x -----
      let d2x: number;
      if (nx === 2) {
        d2x = NaN;
      } else if (nx === 3) {
        d2x = (temperatureSlice[0][j] - 2 * temperatureSlice[1][j] + temperatureSlice[2][j]) / (hx * hx);
      } else {
        if (i === 0) d2x = (2 * temperatureSlice[0][j] - 5 * temperatureSlice[1][j] + 4 * temperatureSlice[2][j] - temperatureSlice[3][j]) / (hx * hx);
        else if (i === nx - 1) d2x = (2 * temperatureSlice[nx - 1][j] - 5 * temperatureSlice[nx - 2][j] + 4 * temperatureSlice[nx - 3][j] - temperatureSlice[nx - 4][j]) / (hx * hx);
        else d2x = (temperatureSlice[i + 1][j] - 2 * temperatureSlice[i][j] + temperatureSlice[i - 1][j]) / (hx * hx);
      }

      // ----- Second derivative d2y -----
      let d2y: number;
      if (ny === 2) {
        d2y = NaN;
      } else if (ny === 3) {
        d2y = (temperatureSlice[i][0] - 2 * temperatureSlice[i][1] + temperatureSlice[i][2]) / (hy * hy);
      } else {
        if (j === 0) d2y = (2 * temperatureSlice[i][0] - 5 * temperatureSlice[i][1] + 4 * temperatureSlice[i][2] - temperatureSlice[i][3]) / (hy * hy);
        else if (j === ny - 1) d2y = (2 * temperatureSlice[i][ny - 1] - 5 * temperatureSlice[i][ny - 2] + 4 * temperatureSlice[i][ny - 3] - temperatureSlice[i][ny - 4]) / (hy * hy);
        else d2y = (temperatureSlice[i][j + 1] - 2 * temperatureSlice[i][j] + temperatureSlice[i][j - 1]) / (hy * hy);
      }

      // ----- Laplacian -----
      const lapNaN = nx === 2 || ny === 2;
      laplacian[i][j] = lapNaN ? NaN : (d2x + d2y);

      // ----- Heat flux -----
      heatFluxX[i][j] = -gx;
      heatFluxY[i][j] = -gy;
    }
  }

  return {
    gradX,
    gradY,
    gradMag,
    laplacian,
    heatFluxX,
    heatFluxY,
  };
}