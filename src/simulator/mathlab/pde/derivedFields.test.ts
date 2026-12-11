import { describe, it, expect } from "vitest";
import { computeDerivedFields, type DerivedFieldsResult } from "./derivedFields";
import { InvalidInputError } from "../core/errors";

function makeGrid1D(xMin: number, xMax: number, nx: number): number[] {
  const dx = (xMax - xMin) / (nx - 1);
  const grid: number[] = [];
  for (let i = 0; i < nx; i++) {
    grid.push(xMin + i * dx);
  }
  return grid;
}

function makeField(
  xGrid: number[],
  yGrid: number[],
  f: (x: number, y: number) => number
): number[][] {
  return xGrid.map((x) => yGrid.map((y) => f(x, y)));
}

describe("computeDerivedFields — analytical contracts", () => {
  describe("linear field u = a*x + b*y + c", () => {
    const a = 2;
    const b = -3;
    const c = 10;
    const nx = 5;
    const ny = 4;
    const xGrid = makeGrid1D(-2, 2, nx);
    const yGrid = makeGrid1D(-1, 3, ny);
    const result: DerivedFieldsResult = computeDerivedFields(
      makeField(xGrid, yGrid, (x, y) => a * x + b * y + c),
      xGrid,
      yGrid
    );

    it("gradX = a and gradY = b at every point (interior and all borders)", () => {
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < ny; j++) {
          expect(result.gradX[i][j]).toBeCloseTo(a, 10);
          expect(result.gradY[i][j]).toBeCloseTo(b, 10);
        }
      }
    });

    it("heat flux is opposite to the gradient: q = -k*grad(T) with k=1", () => {
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < ny; j++) {
          expect(result.heatFluxX[i][j]).toBeCloseTo(-a, 10);
          expect(result.heatFluxY[i][j]).toBeCloseTo(-b, 10);
        }
      }
    });

    it("gradMag = sqrt(a^2 + b^2) at every point", () => {
      const expected = Math.sqrt(a * a + b * b);
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < ny; j++) {
          expect(result.gradMag[i][j]).toBeCloseTo(expected, 10);
        }
      }
    });

    it("laplacian of a linear field is 0 everywhere", () => {
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < ny; j++) {
          expect(result.laplacian[i][j]).toBeCloseTo(0, 10);
        }
      }
    });
  });

  describe("quadratic field u = x^2 + y^2 (detects wrong border formulas)", () => {
    // Exact for every scheme in the contract: laplacian must be 4 at interior
    // points AND at all borders/corners, for n=3 (unilateral 3-point) and n>=4
    // (4-point one-sided second derivative at borders).
    for (const n of [3, 4, 6]) {
      it(`laplacian = 4 at every point including borders/corners, nx=ny=${n}`, () => {
        const xGrid = makeGrid1D(-2, 2, n);
        const yGrid = makeGrid1D(-2, 2, n);
        const result: DerivedFieldsResult = computeDerivedFields(
          makeField(xGrid, yGrid, (x, y) => x * x + y * y),
          xGrid,
          yGrid
        );
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n; j++) {
            expect(result.laplacian[i][j], `laplacian[${i}][${j}] n=${n}`).toBeCloseTo(4, 8);
          }
        }
      });

      it(`gradX = 2x and gradY = 2y at borders too (second-order), nx=ny=${n}`, () => {
        const xGrid = makeGrid1D(-2, 2, n);
        const yGrid = makeGrid1D(-2, 2, n);
        const result: DerivedFieldsResult = computeDerivedFields(
          makeField(xGrid, yGrid, (x, y) => x * x + y * y),
          xGrid,
          yGrid
        );
        for (let j = 0; j < n; j++) {
          expect(result.gradX[0][j]).toBeCloseTo(2 * xGrid[0], 8);
          expect(result.gradX[n - 1][j]).toBeCloseTo(2 * xGrid[n - 1], 8);
        }
        for (let i = 0; i < n; i++) {
          expect(result.gradY[i][0]).toBeCloseTo(2 * yGrid[0], 8);
          expect(result.gradY[i][n - 1]).toBeCloseTo(2 * yGrid[n - 1], 8);
        }
      });
    }
  });

  describe("quartic field u = x^4 + y^4 (order check the quadratic cannot see)", () => {
    // x^2 is annihilated by every consistent second-derivative stencil, so a
    // wrong one-sided formula can still report laplacian 4. x^4 has f'''' = 24,
    // and a second-order boundary formula must improve by about 4 when h halves.
    function boundaryErrors(n: number): { grad: number; lap: number } {
      const lo = -2;
      const hi = 2;
      const h = (hi - lo) / (n - 1);
      const axis = Array.from({ length: n }, (_, i) => (i === n - 1 ? hi : lo + i * h));
      const temp = axis.map((xi) => axis.map((yi) => xi ** 4 + yi ** 4));
      const result = computeDerivedFields(temp, axis, axis);
      const i = n - 1;
      const j = Math.floor(n / 2);
      return {
        grad: Math.abs(result.gradX[i][j] - 4 * axis[i] ** 3),
        lap: Math.abs(result.laplacian[i][i] - (12 * axis[i] ** 2 + 12 * axis[i] ** 2)),
      };
    }

    it("boundary error drops by about 4 when the spacing is halved", () => {
      const coarse = boundaryErrors(9);
      const fine = boundaryErrors(17);
      expect(coarse.grad / fine.grad).toBeGreaterThan(3.5);
      expect(coarse.lap / fine.lap).toBeGreaterThan(3.5);
      expect(fine.grad).toBeLessThan(1);
      expect(fine.lap).toBeLessThan(3);
    });

    it("heat flux stays the negation of the gradient on the boundary", () => {
      const n = 9;
      const lo = -2;
      const hi = 2;
      const h = (hi - lo) / (n - 1);
      const axis = Array.from({ length: n }, (_, i) => (i === n - 1 ? hi : lo + i * h));
      const temp = axis.map((xi) => axis.map((yi) => xi ** 4 + yi ** 4));
      const result = computeDerivedFields(temp, axis, axis);
      const i = n - 1;
      expect(result.heatFluxX[i][0]).toBeCloseTo(-result.gradX[i][0], 12);
      expect(result.heatFluxY[i][0]).toBeCloseTo(-result.gradY[i][0], 12);
      expect(result.gradX[i][0]).toBeGreaterThan(0);
      expect(result.heatFluxX[i][0]).toBeLessThan(0);
    });
  });

  describe("constant field", () => {
    const nx = 5;
    const ny = 5;
    const xGrid = makeGrid1D(-2, 2, nx);
    const yGrid = makeGrid1D(-2, 2, ny);
    const result: DerivedFieldsResult = computeDerivedFields(
      makeField(xGrid, yGrid, () => 5),
      xGrid,
      yGrid
    );

    it("gradient, magnitude and flux are zero everywhere", () => {
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < ny; j++) {
          expect(result.gradX[i][j]).toBe(0);
          expect(result.gradY[i][j]).toBe(0);
          expect(result.gradMag[i][j]).toBe(0);
          expect(result.heatFluxX[i][j]).toBe(-0);
          expect(result.heatFluxY[i][j]).toBe(-0);
        }
      }
    });

    it("laplacian = 0 en todos los puntos", () => {
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < ny; j++) {
          expect(result.laplacian[i][j]).toBe(0);
        }
      }
    });
  });

  describe("boundary conditions", () => {
    it("constant boundary (u=x on the left edge) with non-zero normal gradient", () => {
      const nx = 5;
      const ny = 5;
      const xGrid = makeGrid1D(-2, 2, nx);
      const yGrid = makeGrid1D(-2, 2, ny);
      const result: DerivedFieldsResult = computeDerivedFields(
        makeField(xGrid, yGrid, (x) => x),
        xGrid,
        yGrid
      );
      // Left boundary values are constant along the edge (Dirichlet constante)...
      for (let j = 1; j < ny; j++) {
        expect(result.gradX[0][j]).toBe(result.gradX[0][0]);
      }
      // ...yet the normal gradient there is non-zero (gradX = 1), and the
      // tangential gradient is zero.
      for (let j = 0; j < ny; j++) {
        expect(result.gradX[0][j]).toBeCloseTo(1, 10);
        expect(result.gradY[0][j]).toBeCloseTo(0, 10);
        expect(result.heatFluxX[0][j]).toBeCloseTo(-1, 10);
      }
      // Right border keeps the exact gradient too (second-order unilateral).
      for (let j = 0; j < ny; j++) {
        expect(result.gradX[nx - 1][j]).toBeCloseTo(1, 10);
      }
    });

    it("functional boundary (u = x*y): edge values vary and derivatives stay exact", () => {
      const nx = 5;
      const ny = 4;
      const xGrid = makeGrid1D(-2, 2, nx);
      const yGrid = makeGrid1D(-1, 3, ny);
      const result: DerivedFieldsResult = computeDerivedFields(
        makeField(xGrid, yGrid, (x, y) => x * y),
        xGrid,
        yGrid
      );
      // Edge values are non-constant (functional/Dirichlet no constante).
      const leftEdgeValues = yGrid.map((y) => xGrid[0] * y);
      expect(new Set(leftEdgeValues).size).toBeGreaterThan(1);
      // gradX = y and gradY = x at every point, borders included.
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < ny; j++) {
          expect(result.gradX[i][j]).toBeCloseTo(yGrid[j], 10);
          expect(result.gradY[i][j]).toBeCloseTo(xGrid[i], 10);
        }
      }
      // laplacian(x*y) = 0 everywhere, including border formulas for n>=4.
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < ny; j++) {
          expect(result.laplacian[i][j]).toBeCloseTo(0, 10);
        }
      }
    });
  });

  describe("two points on one axis", () => {
    it("nx=2: finite gradient, laplacian NaN", () => {
      const nx = 2;
      const ny = 5;
      const xGrid = makeGrid1D(-2, 2, nx);
      const yGrid = makeGrid1D(-2, 2, ny);
      const result: DerivedFieldsResult = computeDerivedFields(
        makeField(xGrid, yGrid, (x, y) => x + 3 * y),
        xGrid,
        yGrid
      );
      for (let j = 0; j < ny; j++) {
        expect(Number.isFinite(result.gradX[0][j])).toBe(true);
        expect(Number.isFinite(result.gradY[0][j])).toBe(true);
        expect(result.gradX[1][j]).toBeCloseTo(1, 10);
        expect(result.gradY[1][j]).toBeCloseTo(3, 10);
        expect(Number.isNaN(result.laplacian[0][j])).toBe(true);
        expect(Number.isNaN(result.laplacian[1][j])).toBe(true);
      }
    });

    it("ny=2: finite gradient, laplacian NaN", () => {
      const nx = 5;
      const ny = 2;
      const xGrid = makeGrid1D(-2, 2, nx);
      const yGrid = makeGrid1D(-2, 2, ny);
      const result: DerivedFieldsResult = computeDerivedFields(
        makeField(xGrid, yGrid, (x, y) => 2 * x - y),
        xGrid,
        yGrid
      );
      for (let i = 0; i < nx; i++) {
        expect(Number.isFinite(result.gradX[i][0])).toBe(true);
        expect(Number.isFinite(result.gradY[i][0])).toBe(true);
        expect(Number.isNaN(result.laplacian[i][0])).toBe(true);
        expect(Number.isNaN(result.laplacian[i][1])).toBe(true);
      }
    });
  });

  describe("uniformity tolerance accepts round-off but rejects real non-uniformity", () => {
    it("accepts a grid perturbed within round-off tolerance", () => {
      const nx = 5;
      const ny = 5;
      const xGrid = makeGrid1D(-2, 2, nx);
      xGrid[nx - 1] += 1e-13; // dentro de la tolerancia (1e-12 * max(|h|,1))
      const yGrid = makeGrid1D(-2, 2, ny);
      const result: DerivedFieldsResult = computeDerivedFields(
        makeField(xGrid, yGrid, (x) => x),
        xGrid,
        yGrid
      );
      expect(result.gradX[0][0]).toBeCloseTo(1, 6);
    });

    it("rejects a clearly non-uniform xGrid", () => {
      const xGrid = [0, 1, 2.1, 3, 4]; // hueco de 0.1 en la tercera celda
      const yGrid = makeGrid1D(-2, 2, 5);
      const u = makeField(xGrid, yGrid, (x) => x);
      expect(() => computeDerivedFields(u, xGrid, yGrid)).toThrow(InvalidInputError);
    });

    it("rejects a clearly non-uniform yGrid", () => {
      const xGrid = makeGrid1D(-2, 2, 5);
      const yGrid = [0, 1, 2.1, 3, 4];
      const u = makeField(xGrid, yGrid, (_x, y) => y);
      expect(() => computeDerivedFields(u, xGrid, yGrid)).toThrow(InvalidInputError);
    });
  });

  describe("invalid inputs", () => {
    it("throws on nx<2 (single row)", () => {
      const u: number[][] = [[1, 2, 3, 4, 5]];
      expect(() => computeDerivedFields(u, [0], makeGrid1D(-2, 2, 5))).toThrow(InvalidInputError);
    });

    it("throws on empty temperature slice", () => {
      const u: number[][] = [];
      expect(() => computeDerivedFields(u, [], [])).toThrow(InvalidInputError);
    });

    it("throws on ny<2 (single column rows)", () => {
      const u: number[][] = [[1], [2], [3], [4], [5]];
      expect(() => computeDerivedFields(u, makeGrid1D(-2, 2, 5), [0])).toThrow(InvalidInputError);
    });

    it("throws on inconsistent row lengths", () => {
      const u: number[][] = [
        [1, 2, 3],
        [4, 5, 6],
        [7, 8, 9],
        [1, 2],
        [5, 6],
      ];
      expect(() => computeDerivedFields(u, makeGrid1D(-2, 2, 5), makeGrid1D(-2, 2, 3))).toThrow(InvalidInputError);
    });

    it("throws on xGrid length mismatch", () => {
      const xGrid = makeGrid1D(-2, 2, 5);
      const yGrid = makeGrid1D(-2, 2, 5);
      const u = makeField(xGrid, yGrid, (x) => x);
      expect(() => computeDerivedFields(u, makeGrid1D(-2, 2, 4), yGrid)).toThrow(InvalidInputError);
    });

    it("throws on yGrid length mismatch", () => {
      const xGrid = makeGrid1D(-2, 2, 5);
      const yGrid = makeGrid1D(-2, 2, 5);
      const u = makeField(xGrid, yGrid, (x) => x);
      expect(() => computeDerivedFields(u, xGrid, makeGrid1D(-2, 2, 3))).toThrow(InvalidInputError);
    });

    it("throws on zero spacing in xGrid", () => {
      const u: number[][] = new Array(5).fill(null).map(() => new Array(5).fill(1));
      expect(() => computeDerivedFields(u, new Array(5).fill(0), makeGrid1D(-2, 2, 5))).toThrow(InvalidInputError);
    });

    it("throws on zero spacing in yGrid", () => {
      const u: number[][] = new Array(5).fill(null).map(() => new Array(5).fill(1));
      expect(() => computeDerivedFields(u, makeGrid1D(-2, 2, 5), new Array(5).fill(7))).toThrow(InvalidInputError);
    });

    it("throws on non-finite xGrid (NaN at the tail escapes uniformity check)", () => {
      const xGrid = [0, 1, 2, 3, NaN];
      const yGrid = makeGrid1D(-2, 2, 5);
      const u = makeField(xGrid, yGrid, (x) => x);
      expect(() => computeDerivedFields(u, xGrid, yGrid)).toThrow(InvalidInputError);
    });

    it("throws on non-finite yGrid (Infinity)", () => {
      const xGrid = makeGrid1D(-2, 2, 5);
      const yGrid = [0, 1, 2, Infinity, 4];
      const u = makeField(xGrid, yGrid, (_x, y) => y);
      expect(() => computeDerivedFields(u, xGrid, yGrid)).toThrow(InvalidInputError);
    });

    it("throws on NaN temperature", () => {
      const u: number[][] = new Array(5)
        .fill(null)
        .map(() => new Array(5).fill(1).map((_, j) => (j === 2 ? NaN : 1)));
      expect(() => computeDerivedFields(u, makeGrid1D(-2, 2, 5), makeGrid1D(-2, 2, 5))).toThrow(InvalidInputError);
    });

    it("throws on Infinity temperature", () => {
      const u: number[][] = new Array(5)
        .fill(null)
        .map((_, i) => new Array(5).fill(1).map((v, j) => (i === 3 && j === 1 ? Infinity : v)));
      expect(() => computeDerivedFields(u, makeGrid1D(-2, 2, 5), makeGrid1D(-2, 2, 5))).toThrow(InvalidInputError);
    });
  });
});

describe("computeDerivedFields — gradient magnitude overflow", () => {
  it("stays finite when the squared components would overflow", () => {
    const grid = makeGrid1D(0, 1, 4);
    const field = makeField(grid, grid, (x, y) => 1e200 * (x + y));
    const { gradMag } = computeDerivedFields(field, grid, grid);
    expect(Number.isFinite(gradMag[1][1])).toBe(true);
    expect(gradMag[1][1] / 1e200).toBeCloseTo(Math.SQRT2, 10);
  });
});
