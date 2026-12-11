# Thermal module

P1 heat-lab numerics used by the Thermal workspace. The P0 solver in `mathlab/pde/heat2d.ts` is unchanged; the workspace still calls it for the default Dirichlet problem with no source.

## Field expressions

`compileThermalField` parses a source string with Axiom's parser (no `eval`) and evaluates the AST with the shared numeric interpreter. Free variables must be among `x`, `y`, and `t`. A non-finite result is an error.

## Materials

`α = k / (ρ c)`. Presets store conductivity, density, and specific heat; diffusivity is computed from that identity. `lab` is the nondimensional material `α = 0.5`.

## Sources

Volumetric power `Q` becomes a temperature rate `s = Q / (ρ c)`. Positive heats, negative is a sink. The solver marches `∂T/∂t = α ∇²T + s`.

## Scheme and invariants

Explicit FTCS. The run is refused when `rx + ry > 1/2`. On that bound the interior stencil and the reflected adiabatic stencil are convex combinations, so a source-free step cannot enlarge the range of the initial data (discrete maximum principle). Dirichlet nodes stay fixed.

Adiabatic energy uses half-cell boundary weights and quarter-cell corners. That weighted integral is constant when `s = 0`, and it changes by `dt ∫ s dA` when a source is present. Energy conservation is not claimed on a Dirichlet face.

## Lab picture

The workspace paints the plate with a perceptually uniform colormap (Inferno, Viridis, Magma, Plasma, or Coolwarm), marching-squares isotherms, and a normalized heat-flux overlay `q = −k∇T` with the same `k = 1` the probe reports. Curated examples live in `presets.ts`. A frame downloads through `fieldSnapshotJson` / `fieldSnapshotCsv`, or as a PNG of the plate and its scale. Crank–Nicolson is the implicit solver for a Dirichlet plate with no source; it stays stable when `rx + ry > 1/2`, which FTCS refuses.

## Isotherms

Marching squares on the bilinear cell, with the saddle cases split by the bilinear center value. Canvas mapping uses screen Y down: `yMin` is the top edge, the same convention as the thermal bitmap.
