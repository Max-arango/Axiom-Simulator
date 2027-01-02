# Wolfram|Alpha study for the Axiom calculator (/calc v2)

Status: design notes for `feat/calc-wolfram-v2`. This document paraphrases publicly available
Wolfram|Alpha example pages and API documentation; it does not reproduce their text or assets.

Sources consulted (public pages):
- Wolfram|Alpha Examples: Trigonometry, Conic Sections, Derivatives, Integrals, Limits, Series Expansions, Plotting & Graphics, Algebra.
- Wolfram|Alpha Full Results API reference: sections on pods and on assumptions.

## 1. How Wolfram|Alpha handles a query

1. **Free-form input.** Queries can be symbolic (`sin(pi/5)`, `d/dx(e^(ax))`) or phrased in English
   (`derivative of x^4 sin x`, `integrate sin x dx from x=0 to pi`, `series sin x at x=pi/4`,
   `ellipse with semiaxes 2,5 centered at (3,0)`, `circle through (0,0), (1,0), (0,1)`).
2. **Input interpretation pod.** The first pod restates what the engine understood, in formal notation.
   This is the user's check that the intended meaning was picked.
3. **Assumptions / disambiguation.** When a token has several readings (a word that is both a constant and
   a name, a unit abbreviation, a date vs. a division), the engine picks a default and offers alternatives
   ("Assuming …", "Use … instead"). The API exposes these as assumption parameters.
4. **Pods by topic.** Results are grouped into titled pods: result, alternate forms, decimal approximation,
   plots, properties (domain, range, period, parity), roots, derivative, integral, series expansion, etc.
5. **Step-by-step solutions** are offered as an extra view for supported problems.

## 2. Pods observed per domain (paraphrased)

| Domain | Typical example inputs | Pods typically shown |
|---|---|---|
| Trigonometry | `sin(pi/5)`, `tan(60 deg)`, `arcsin(1/2)`, `cos x`, `solve sin x + cos x = 1` | Input interpretation, exact result, decimal approximation, plot, properties (domain, range, periodicity), solutions with the integer parameter for equations |
| Functions | `f(x) = ...`, `domain of f(x) = x/(x^2-1)` | Definition, plot, domain/range, derivative, roots |
| Derivatives | `derivative of x^4 sin x`, `second derivative of sin(2x)` | Input interpretation, derivative, plots of f and f', alternate forms |
| Integrals | `int x^5 dx`, `integrate sin x dx from x=0 to pi`, numeric integration | Indefinite/definite result, plots, numeric approximation when no closed form |
| Limits | `lim (sin x - x)/x^3 as x->0`, one-sided limits | Limit value, plot near the point, series expansion |
| Series | `taylor series sin x`, `series sin x at x=pi/4`, `series sin x to order 20` | Series expansion with big-O term, plot comparing function and partial sums |
| Conics | `x^2 - 2 y^2 = 1`, `circle of radius 2 with center (0,-2)`, `ellipse with semiaxes 2,5 centered at (3,0)` | Classification, plot, standard form, center, foci, eccentricity, axes |
| Plotting | `plot sin x, cos x, tan x`, `plot e^x from x=0 to 10`, `plot 3x^2-2xy+y^2=1` | Plot with legend, explicit ranges |

## 3. Feature matrix: now vs later

| Feature | v2 (this PR) | Later |
|---|---|---|
| Trig, inverse trig, hyperbolic, exp/log/sqrt, degrees vs radians | Yes, exact special angles + decimals | Complex arguments, multiple-angle expansion |
| Trig simplification of basic identities | Yes (Pythagorean family, constant folding) | General identity proving, sum-to-product |
| Trig equations with general solutions | Yes, basic `a·f(x) + b = c` forms | General equations like `sin x + cos x = 1` |
| User-defined functions, composition, f'(x), multi-variable | Yes, session scope persisted locally | Piecewise definitions, saving named sessions |
| Symbolic derivatives with steps | Yes | Implicit differentiation, higher-order partials |
| Basic symbolic integrals + numeric fallback (adaptive Simpson) | Yes | Integration by parts, partial fractions, improper integrals |
| Limits incl. one-sided and L'Hôpital | Yes, rational/trig basics | Multivariable, limsup/liminf |
| Taylor/Maclaurin to order n around a point, with plot | Yes | Laurent/Puiseux series |
| Finite sums, known infinite sums, convergence tests | Yes | General symbolic summation |
| Conic classification, completing the square, properties, plot | Yes (rotation reported when xy term present) | Conics from focus/directrix data, tangent lines |
| Line, distance, midpoint, circle through 3 points, vertex form | Yes | Triangles, polygons |
| SVG plots: functions, implicit conics, Taylor vs function | Yes | Polar, parametric, 3D, log scales |
| Input interpretation + assumptions switch | Yes | Richer assumption categories |
| Natural language EN/ES (rule-based) | Yes | More templates, units |
| Step-by-step | Yes for supported operations | Full derivations for every pod |

## 4. Natural-language layer (rule-based, local, deterministic)

Pipeline, in front of the dispatcher and after the existing domains have had a chance to claim the
original query (so ternary, qutrit, CPU and proof queries keep their current behaviour):

1. **Normalize for matching**: lowercase, Unicode NFD accent stripping for matching only (display keeps
   accents), collapse whitespace, tolerate `¿ ? ¡ !` and trailing punctuation.
2. **Protect existing domains**: multiline CPU programs, trit strings, ket notation, proof triggers pass through.
3. **Drop fillers**: question frames ("¿cuánto es…?", "what is…"), politeness, "calcula/compute/find/halla".
4. **Phrase mapping** EN/ES to formal operators: derivatives, integrals with bounds, limits, roots,
   trig names, "al cuadrado/al cubo/elevado a", "por/entre/más/menos", "resuelve … para x",
   Taylor series phrases, "grafica/plot", "define f(x) como …", number words, "grados/degrees".
5. **Word-problem templates**: circle area/circumference, sphere volume/area, distance, midpoint, slope,
   line through two points, descriptive conics, triangle/rectangle area.
6. **Output**: a formal query plus the interpretation text shown in the Input interpretation pod,
   alternatives when more than one reading fits, and the unparsed fragment with suggestions when the
   phrase is recognized as natural language but cannot be translated.

No LLM and no network calls are used; every mapping is a deterministic rule with unit tests in both languages.

## 5. Safety and limits

All new engines are bounded: input length, AST nodes, recursion depth for user functions, series order,
plot samples, numeric integration iterations. Exceeding a limit returns a translated error instead of
hanging the tab.
