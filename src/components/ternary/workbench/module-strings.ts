// Module-level UI strings for the Ternary Lab (EN/ES). The shell strings live
// in preferences.tsx; this table covers the ten module panels so Spanish mode
// no longer falls back to English. Keys are identical in both languages; a
// unit test enforces parity.

import type { GateName } from "@/lib/ternary";
import type { TernaryLang } from "./preferences";

export interface TernaryModuleStrings {
  circuits: {
    intro: string;
    edges: string;
    validReady: string;
    validationErrors: (count: number) => string;
    emptyStatus: string;
    emptyTitle: string;
    emptyHint: string;
    clearResults: string;
    clearResultsTitle: string;
    resetCircuit: string;
    resetCircuitTitle: string;
    resetConfirmText: string;
    resetConfirmYes: string;
    resetConfirmNo: string;
    circuitNameLabel: string;
    selectSource: string;
    labelFor: (id: string) => string;
    deleteShort: string;
    selectNode: (name: string) => string;
    systemSwitchBlocked: (system: string) => string;
    nodeCap: (cap: number) => string;
    edgeCap: (cap: number) => string;
    errorsCount: (count: number) => string;
    validationError: (message: string) => string;
    shareProcessFailed: string;
    shareTooLarge: string;
    shareBuildFailed: string;
    linkCopied: string;
    copyFailed: string;
    saveNameInvalid: string;
    saveFailed: string;
    loadFailed: string;
    loaded: (name: string) => string;
    gateFallback: string;
  };
  share: {
    loaded: string;
    loadedWithCycle: string;
    loadedInvalid: string;
    emptyLink: string;
    unreadableLink: string;
    invalidCircuit: string;
  };
  gateDescriptions: Record<GateName, string>;
  gateDocs: Record<GateName, string>;
  converter: {
    decimalInteger: string;
    hintBalanced: string;
    hintUnbalanced: string;
    enterWhole: string;
    digits: string;
    forComparison: string;
    decodeRoundTrip: string;
    notRepresentable: (system: string) => string;
    systemName: (system: string) => string;
    engineError: (message: string) => string;
  };
  gates: {
    gate: string;
    axiomDefined: string;
    standard: string;
  };
  arithmetic: {
    intro: string;
    traceTitle: string;
    place: string;
    carryIn: string;
    digit: string;
    carryOut: string;
    result: string;
  };
  sequential: {
    title: string;
    stateLabel: string;
    intro: string;
    classicalBadge: string;
    valid: string;
    diagnostics: (count: number) => string;
    cycle: (cycle: number) => string;
    domain: (system: string) => string;
    preset: string;
    presetNames: Record<string, string>;
    presetDescriptions: Record<string, string>;
    step: string;
    run: string;
    reset: string;
    graphValid: string;
    graphDiagnostics: string;
    cycles: (count: number) => string;
    inputsTitle: string;
    inputsHint: string;
    cycleInput: (label: string) => string;
    registerState: string;
    noRegisters: string;
    memoryState: string;
    noMemory: string;
    addr: (address: number) => string;
    traceTitle: string;
    colCycle: string;
    colSignals: string;
    colRegisters: string;
    colChanges: string;
    noCycles: string;
    verificationTitle: string;
    verificationIntro: string;
    rowsChecked: (checked: number, inputs: number) => string;
    match: (matched: number, mismatched: number) => string;
    diagnosticsLabel: (count: number) => string;
    reference: (ok: boolean, system: string) => string;
  };
  waveform: {
    title: string;
    intro: string;
    badge: string;
    levels: string;
    circuit: string;
    stimulus: string;
    reset: string;
    presetNames: Record<string, string>;
    presetDescriptions: Record<string, string>;
    modeNames: Record<string, string>;
    summary: (steps: number, signals: number, system: string) => string;
    svgTitle: (preset: string) => string;
    svgDesc: (system: string, lanes: string) => string;
    kinds: Record<string, string>;
    stepCursor: (step: number, total: number) => string;
    stepCursorLabel: string;
    selectStep: string;
    stimulusFrame: string;
    cycleInput: (label: string, step: number) => string;
    noInputs: string;
    levelsAt: (step: number, system: string) => string;
  };
  truthTable: {
    mode: string;
    gateLibrary: string;
    customOperator: string;
    gate: string;
    inputs: string;
    oneTrit: string;
    twoTrits: string;
    outputFilter: string;
    all: string;
    domainClosed: (values: string) => string;
    outOfDomain: (values: string) => string;
    rowsArity: (rows: number, arity: number) => string;
    out: string;
    outputFor: (inputs: string, output: string) => string;
    noRows: string;
    exportData: string;
    copyJson: string;
    copyCsv: string;
    downloadCsv: string;
    previewLabel: string;
    copied: (what: string) => string;
    clipboardUnavailable: string;
    copyFailed: (what: string) => string;
    downloadStarted: string;
    downloadUnavailable: string;
    downloadFailed: string;
  };
  tryte: {
    width: string;
    widthLabel: string;
    trits: (count: number) => string;
    states: (width: number, states: number) => string;
    tritsHeading: string;
    msbLsb: string;
    tritAt: (index: number, current: string) => string;
    exactValue: string;
    range: (width: number) => string;
    cross: (system: string, other: string) => string;
    presets: string;
    zero: string;
    max: string;
    min: string;
    minusOneUnavailable: string;
    engineError: (message: string) => string;
  };
  multiTrit: {
    title: string;
    intro: string;
    width: string;
    aDecimal: string;
    bDecimal: string;
    operation: string;
    operations: Record<string, string>;
    negateDisabled: string;
    overflowPolicy: (policy: string) => string;
    adrNote: string;
    error: (operation: string) => string;
    alignment: (system: string) => string;
    row: string;
    overflow: (needed: number, width: number) => string;
    decimalEquivalence: string;
    domain: (system: string) => string;
    borrowPropagation: string;
    carryPropagation: string;
    place: string;
    carryIn: string;
    sum: string;
    digit: string;
    carryOut: string;
    unbalancedTraceNote: string;
  };
  research: {
    title: string;
    systemBadge: (system: string) => string;
    intro: string;
    badge: string;
    seedLabel: string;
    runnerTitle: string;
    preset: string;
    presetLabel: string;
    presetNames: Record<string, string>;
    seed: string;
    seedHint: string;
    run: string;
    verify: string;
    digest: string;
    reproducible: string;
    mismatch: string;
    digestMatch: (match: string, diffs: number) => string;
    sweep: string;
    rows: (count: number) => string;
    noRows: string;
    exportJson: string;
    download: string;
    downloadUnavailable: string;
    downloadStarted: string;
    downloadFailed: string;
    baselineTitle: string;
    baselineIntro: string;
    tritWidth: string;
    benchmark: string;
    benchmarkLabel: string;
    target: string;
    ternaryWidth: string;
    binaryWidth: string;
    wasted: string;
    conversionOps: string;
    bitsRequired: string;
    population: string;
    matchedRange: string;
    trits: (count: number) => string;
    bits: (count: number) => string;
    colMetric: string;
    colTernary: string;
    colBinary: string;
    assumptions: string;
    labels: Record<string, string>;
    generated: (text: string) => string;
  };
  shortcuts: {
    open: string;
    title: string;
    close: string;
    switchModule: string;
    toggleSystem: string;
    systems: string;
    toggleHelp: string;
    showHide: string;
    closeHelp: string;
    dismiss: string;
  };
  nav: {
    modules: string;
    labModules: string;
    scrollHint: string;
    scrollLeft: string;
    scrollRight: string;
  };
  systemSwitcher: {
    group: string;
    balanced: string;
    unbalanced: string;
  };
}

const RESEARCH_GENERATED_ES: readonly (readonly [
  RegExp,
  (...groups: string[]) => string,
])[] = [
  [/^Metric scope is logical counts only;.*$/,
    () => "El alcance de las métricas son solo conteos lógicos; no se afirma nada sobre voltaje, corriente, energía, área, latencia, frecuencia de reloj ni computación cuántica."],
  [/^Ternary word width is (\d+) trits in (balanced \{-1,0,\+1\}|unbalanced \{0,1,2\}); it represents 3\^(\d+) = (\d+) states\.$/,
    (_m, n, rep, n2, states) =>
      `El ancho de palabra ternario es de ${n} trits en ${rep.startsWith("balanced") ? "balanceado {-1,0,+1}" : "no balanceado {0,1,2}"}; representa 3^${n2} = ${states} estados.`],
  [/^Binary baseline width is ceil\((\d+) \* log2\(3\)\) = (\d+) bits; it represents 2\^(\d+) = (\d+) states\.$/,
    (_m, n, bits, bits2, states) =>
      `El ancho de la referencia binaria es ceil(${n} * log2(3)) = ${bits} bits; representa 2^${bits2} = ${states} estados.`],
  [/^The matched integer range is \[(-?\d+)\.\.(-?\d+)\]; the binary baseline covers it \((true|false)\)\.$/,
    (_m, min, max, covers) =>
      `El rango entero equivalente es [${min}..${max}]; la referencia binaria lo cubre (${covers === "true" ? "sí" : "no"}).`],
  [/^Wasted binary states are (\d+) - (\d+) = (\d+)\.$/,
    (_m, a, b, c) => `Los estados binarios desaprovechados son ${a} - ${b} = ${c}.`],
  [/^Each ternary named gate,.*$/,
    () => "Cada compuerta ternaria con nombre, cada compuerta binaria de referencia y cada elemento de estado cuenta como una unidad lógica; no se modela el uso compartido en una implementación física."],
  [/^No synthesis, technology mapping,.*$/,
    () => "No se asume síntesis, mapeo tecnológico, retardo de cableado, carga por fan-out, distribución de reloj, circuito de conversión ni modelo cuántico."],
  [/^Ternary half-adder model:.*$/,
    () => "Modelo de semisumador ternario: dos entradas, una compuerta SUM y una CARRY, dos salidas."],
  [/^Binary baseline model: one XOR \(sum\) and one AND \(carry\) gate, two inputs and two outputs\.$/,
    () => "Modelo binario de referencia: una compuerta XOR (suma) y una AND (acarreo), dos entradas y dos salidas."],
  [/^Ternary full-adder model:.*$/,
    () => "Modelo de sumador completo ternario: dos etapas de semisumador más una compuerta SUM final para combinar acarreos; SUM y CARRY se cuentan por separado."],
  [/^Binary baseline model: two XOR, two AND and one OR gate \(textbook ripple full adder\)\.$/,
    () => "Modelo binario de referencia: dos XOR, dos AND y una OR (sumador completo con propagación de libro de texto)."],
  [/^Ternary (\d+)-trit ripple adder model: (\d+) full-adder stages, each using three SUM and two CARRY gates, plus one carry-in input\.$/,
    (_m, w, s) => `Modelo de sumador ternario con propagación de ${w} trits: ${s} etapas de sumador completo, cada una con tres compuertas SUM y dos CARRY, más una entrada de acarreo.`],
  [/^Binary baseline model: (\d+) textbook full-adder stages, each using two XOR, two AND and one OR gate, plus one carry-in input\.$/,
    (_m, s) => `Modelo binario de referencia: ${s} etapas de sumador completo de libro de texto, cada una con dos XOR, dos AND y una OR, más una entrada de acarreo.`],
  [/^Only the final carry is exposed as an output in both models\.$/,
    () => "Solo el acarreo final se expone como salida en ambos modelos."],
  [/^Ternary mod-3 counter model:.*$/,
    () => "Modelo de contador ternario mod 3: el preajuste secuencial mod 3 del motor con un elemento de estado TRIT_REG y una compuerta SUM de incremento."],
  [/^Binary baseline model: a 2-bit synchronous mod-3 counter.*$/,
    () => "Modelo binario de referencia: un contador mod 3 síncrono de 2 bits con dos elementos de estado y lógica de siguiente estado NOT/XOR; el cuarto estado es el estado binario desaprovechado."],
  [/^Ternary (\d+)-stage shift-register model: one TRIT_REG state element per stage\.$/,
    (_m, w) => `Modelo de registro de desplazamiento ternario de ${w} etapas: un elemento de estado TRIT_REG por etapa.`],
  [/^Binary baseline model: (\d+) D flip-flops, one per stage; clock distribution is not modelled\.$/,
    (_m, w) => `Modelo binario de referencia: ${w} biestables D, uno por etapa; no se modela la distribución de reloj.`],
  [/^State elements are not counted as logic gates\.$/,
    () => "Los elementos de estado no se cuentan como compuertas lógicas."],
  [/^Deterministic closed-form word-width comparison\..*$/,
    () => "Comparación determinista de ancho de palabra en forma cerrada. Cada valor se deduce de n mediante aritmética entera exacta y ceil(n*log2(3)); no se aplica ningún modelo de síntesis, temporización, potencia, área ni cuántico, así que el resultado es reproducible pero no es una afirmación de rendimiento físico."],
  [/^Deterministic structural comparison\..*$/,
    () => "Comparación estructural determinista. Los valores ternarios provienen del circuito de referencia del motor clásico; los binarios, de un modelo de referencia transparente, no de un segundo simulador. Las diferencias en el número de compuertas no son afirmaciones de rendimiento físico porque no se aplica ningún modelo de tecnología, cableado, energía, latencia ni cuántico."],
];

function translateGenerated(text: string): string {
  for (const [pattern, render] of RESEARCH_GENERATED_ES) {
    const match = pattern.exec(text);
    if (match) return render(...match);
  }
  return text;
}

/** Engine messages from encode()/decode() are English; translate the known
 *  unbalanced-negative case and otherwise show the original text. */
function translateEngineErrorEs(message: string): string {
  if (/negative/i.test(message) && /unbalanced/i.test(message)) {
    return "El ternario no balanceado no tiene signo: los números negativos no son representables.";
  }
  return message;
}

const sysEs = (system: string): string =>
  system === "balanced" ? "balanceado" : "no balanceado";


const CIRCUIT_ERROR_ES: Array<[RegExp, (...groups: string[]) => string]> = [
  [/^too many nodes: (\d+) > (\d+)$/, (n, max) => `demasiados nodos: ${n} > ${max}`],
  [/^too many edges: (\d+) > (\d+)$/, (n, max) => `demasiadas conexiones: ${n} > ${max}`],
  [/^unknown system (.+)$/, (sys) => `sistema desconocido ${sys}`],
  [/^duplicate node id "(.+)"$/, (id) => `id de nodo duplicado "${id}"`],
  [/^gate node "(.+)" has no gate$/, (id) => `el nodo de compuerta "${id}" no tiene compuerta`],
  [/^node "(.+)" has unknown gate "(.+)"$/, (id, gate) => `el nodo "${id}" tiene una compuerta desconocida "${gate}"`],
  [/^node "(.+)" is (.+) but carries a gate$/, (id, kind) => `el nodo "${id}" es ${kind} pero lleva una compuerta`],
  [/^inputs must be an object$/, () => "las entradas deben ser un objeto"],
  [/^input value for unknown input "(.+)"$/, (id) => `valor de entrada para una entrada desconocida "${id}"`],
  [/^input "(.+)" trit (.+) is illegal for (.+)$/, (id, trit, system) => `el trit ${trit} de la entrada "${id}" no es válido en ${system === "balanced" ? "balanceado" : system === "unbalanced" ? "no balanceado" : system}`],
  [/^edge from unknown node "(.+)"$/, (id) => `conexión desde un nodo desconocido "${id}"`],
  [/^edge to unknown node "(.+)"$/, (id) => `conexión hacia un nodo desconocido "${id}"`],
  [/^edge into "(.+)" has port (.+) out of range \[0\.\.(.+)\]$/, (id, port, max) => `la conexión hacia "${id}" usa el puerto ${port}, fuera del rango [0..${max}]`],
  [/^two edges into "(.+)" port (.+)$/, (id, port) => `dos conexiones hacia "${id}" en el puerto ${port}`],
  [/^node (.+) expects (\d+) input\(s\), got (\d+)$/, (id, need, got) => `el nodo ${id} espera ${need} entrada(s) y tiene ${got}`],
  [/^circuit has a cycle \(combinational only\)$/, () => "el circuito tiene un ciclo (solo se permiten circuitos combinacionales)"],
];

export function translateCircuitErrorEs(message: string): string {
  for (const [pattern, render] of CIRCUIT_ERROR_ES) {
    const match = pattern.exec(message);
    if (match) return render(...match.slice(1));
  }
  return message;
}

export const TERNARY_MODULE_STRINGS: Record<TernaryLang, TernaryModuleStrings> = {
  en: {
    circuits: {
      intro:
        "Wire a combinational ternary circuit. Nodes are laid out by dependency depth; connect each gate/output port to a source, then Run or Step. Seeded with a half-adder (A + B → SUM, CARRY).",
      edges: "edges",
      validReady: "Circuit valid and ready",
      validationErrors: (count) => `${count} validation error(s)`,
      emptyStatus: "Empty circuit: add inputs, gates and outputs to start",
      emptyTitle: "This circuit is empty",
      emptyHint:
        "Add an input with “+ Input”, drop a gate from the palette, add an output with “+ Output”, then wire them in the inspector. Or use “Reset circuit” to restore the half-adder.",
      clearResults: "Clear results",
      clearResultsTitle: "Clear the evaluated trit values without changing the circuit",
      resetCircuit: "Reset circuit",
      resetCircuitTitle: "Restore the starting half-adder circuit",
      resetConfirmText: "Reset to the starting half-adder circuit? Your edits to this circuit will be discarded.",
      resetConfirmYes: "Reset",
      resetConfirmNo: "Keep editing",
      circuitNameLabel: "Circuit name",
      selectSource: "— select source —",
      labelFor: (id) => `label for ${id}`,
      deleteShort: "Delete",
      selectNode: (name) => `Select ${name}`,
      systemSwitchBlocked: (system) =>
        `This circuit uses SUM/CARRY, whose meaning depends on the number system; switching between balanced and unbalanced is blocked. It stays in the ${system} system.`,
      nodeCap: (cap) => `Node cap (${cap}) reached.`,
      edgeCap: (cap) => `Edge cap (${cap}) reached.`,
      errorsCount: (count) => `${count} error(s)`,
      validationError: (message) => message,
      shareProcessFailed: "Failed to process circuit for sharing.",
      shareTooLarge: "Circuit too large for URL sharing. Downloading JSON export instead.",
      shareBuildFailed: "Failed to build share URL.",
      linkCopied: "Link copied",
      copyFailed: "Copy failed; use the URL below:",
      saveNameInvalid: "Choose a name of 1–64 characters, without control characters.",
      saveFailed: "Could not save this circuit.",
      loadFailed: "Saved circuit could not be opened in this system.",
      loaded: (name) => `Loaded “${name}”`,
      gateFallback: "Gate operator",
    },
    share: {
      loaded: "Shared circuit loaded",
      loadedWithCycle:
        "Shared circuit loaded, but it contains a cycle (combinational circuits only). Run and Step stay disabled until the loop is removed.",
      loadedInvalid:
        "Shared circuit loaded with validation errors; see the circuit panel for details.",
      emptyLink: "This share link is empty: it contains no circuit data.",
      unreadableLink:
        "This share link could not be read. It may be incomplete or corrupted; ask for the link again.",
      invalidCircuit: "This share link does not contain a valid ternary circuit.",
    },
    gateDescriptions: {
      NOT: "Inverts trit (-1 -> +1, 0 -> 0, +1 -> -1)",
      AND: "Bounded conjunction: minimum of inputs",
      OR: "Bounded disjunction: maximum of inputs",
      NAND: "Negated bounded conjunction",
      NOR: "Negated bounded disjunction",
      XOR: "AXIOM-defined exclusive or",
      XNOR: "AXIOM-defined exclusive nor",
      MIN: "Minimum of inputs",
      MAX: "Maximum of inputs",
      SUM: "Balanced ternary sum modulo 3",
      CARRY: "Balanced ternary addition carry",
      COMPARE: "Compares two trits",
    },
    gateDocs: {
      NOT: "complement: -x (balanced) / 2-x (unbalanced)",
      AND: "MIN(a,b) — strong conjunction",
      OR: "MAX(a,b) — strong disjunction",
      NAND: "NOT(AND(a,b))",
      NOR: "NOT(OR(a,b))",
      XOR: "AXIOM-defined: NOT(XNOR); on the 2-valued subset = 'a differs from b'",
      XNOR: "AXIOM-defined: balanced a·b (product); on the 2-valued subset = 'a equals b'",
      MIN: "min(a,b)",
      MAX: "max(a,b)",
      SUM: "half-adder sum digit: (a+b) reduced into the system, no carry",
      CARRY: "half-adder carry: -1/0/+1 (balanced), 0/1 (unbalanced)",
      COMPARE:
        "ordering result in the circuit's own domain: sign(a-b) ∈ {-1,0,+1} (balanced) or {0,1,2} = A<B, A=B, A>B (unbalanced)",
    },
    converter: {
      decimalInteger: "Decimal integer",
      hintBalanced: "Each digit is -1, 0, or +1; place values are powers of 3.",
      hintUnbalanced: "Each digit is 0, 1, or 2; place values are powers of 3.",
      enterWhole: "Enter a whole integer.",
      digits: "digits",
      forComparison: "for comparison",
      decodeRoundTrip: "decode round-trip",
      notRepresentable: (system) => `Not representable in ${system}; see note above.`,
      systemName: (system) => system,
      engineError: (message) => message,
    },
    gates: { gate: "Gate", axiomDefined: "AXIOM-defined", standard: "standard" },
    arithmetic: {
      intro: "Balanced-ternary addition, digit by digit. Carry propagates low → high.",
      traceTitle: "Digit-by-digit trace",
      place: "place",
      carryIn: "carryIn",
      digit: "digit",
      carryOut: "carryOut",
      result: "result",
    },
    sequential: {
      title: "Sequential workbench",
      stateLabel: "Sequential state",
      intro:
        "Clocked trit registers and a small ternary memory bank. Values are strictly classical logical trits; no voltage, physical quantity or hardware state is modelled.",
      classicalBadge: "Classical logical trits",
      valid: "valid",
      diagnostics: (count) => `${count} diagnostics`,
      cycle: (cycle) => `Cycle ${cycle}`,
      domain: (system) => `${system} domain`,
      preset: "Preset",
      presetNames: {
        "mod3-counter": "Ternary Ring Counter (mod 3)",
        "shift-register-3": "3-Trit Shift Register",
        "memory-demo": "Ternary Memory Read/Write",
      },
      presetDescriptions: {
        "mod3-counter":
          "TRIT_REG feedback through a cyclic SUM(+1) increment gate; cycles 3 states in either system.",
        "shift-register-3":
          "Three chained TRIT_REGs; each rising edge shifts the input one stage right.",
        "memory-demo":
          "A 3-word x 3-trit TRIT_MEM bank; cycle the address and drive WE/RE to store and latch words.",
      },
      step: "Step",
      run: "Run (+4 cycles)",
      reset: "Reset",
      graphValid: "graph valid",
      graphDiagnostics: "graph has diagnostics",
      cycles: (count) => `${count} cycle${count === 1 ? "" : "s"}`,
      inputsTitle: "Inputs (applied on the next clock edge)",
      inputsHint: "Click an input to cycle its value, then Step or Run.",
      cycleInput: (label) => `Cycle input ${label}`,
      registerState: "Register state",
      noRegisters: "This preset has no register state.",
      memoryState: "Memory state",
      noMemory: "This preset has no ternary memory.",
      addr: (address) => `addr ${address}`,
      traceTitle: "Execution trace",
      colCycle: "cycle",
      colSignals: "signals",
      colRegisters: "registers",
      colChanges: "changes",
      noCycles: "No cycles executed yet. Press Step or Run.",
      verificationTitle: "Combinational Graph Verification",
      verificationIntro:
        "A built-in ternary half adder (A, B → SUM, CARRY) checked with the library graph validator and the 3^n reference evaluator. The expected function calls the same gate table as the simulator.",
      rowsChecked: (checked, inputs) => `${checked} / 3^${inputs} rows checked`,
      match: (matched, mismatched) => `match ${matched} · mismatch ${mismatched}`,
      diagnosticsLabel: (count) => `diagnostics ${count}`,
      reference: (ok, system) =>
        `reference evaluator: ${ok ? "all rows match" : "mismatch detected"} · ${system} system`,
    },
    waveform: {
      title: "Logical waveform",
      intro:
        "Step trace of a combinational ternary circuit. Traces are sampled from the circuit engine over an ordered stimulus; no physical signal is modelled.",
      badge: "Logical Levels (non-physical)",
      levels: "levels",
      circuit: "Circuit",
      stimulus: "Stimulus",
      reset: "Reset",
      presetNames: {
        "half-adder": "Half Adder",
        comparator: "Comparator",
        "inverter-chain": "Inverter Chain",
      },
      presetDescriptions: {
        "half-adder": "A, B → SUM and CARRY",
        comparator: "A, B → COMPARE ordering",
        "inverter-chain": "A → NOT → NOT",
      },
      modeNames: {
        exhaustive: "Exhaustive",
        ramp: "Ramp",
        sweep: "Sweep",
        hold: "Hold",
      },
      summary: (steps, signals, system) =>
        `${steps} steps · ${signals} signals · ${system} domain`,
      svgTitle: (preset) => `Logical Levels (non-physical) waveform for ${preset}`,
      svgDesc: (system, lanes) =>
        `Step waveform in the ${system} system. Signal lanes: ${lanes}.`,
      kinds: { input: "input", gate: "gate", output: "output" },
      stepCursor: (step, total) => `Step ${step} / ${total}`,
      stepCursorLabel: "Step cursor",
      selectStep: "Select waveform step",
      stimulusFrame: "Stimulus frame · click an input to cycle its logical level",
      cycleInput: (label, step) => `Cycle input ${label} at step ${step}`,
      noInputs: "This circuit has no input signals.",
      levelsAt: (step, system) => `Signal levels at step ${step} · ${system}`,
    },
    truthTable: {
      mode: "Mode",
      gateLibrary: "Gate library",
      customOperator: "Custom operator",
      gate: "Gate",
      inputs: "Inputs",
      oneTrit: "1 trit",
      twoTrits: "2 trits",
      outputFilter: "Output filter",
      all: "all",
      domainClosed: (values) => `Domain-closed: { ${values} }`,
      outOfDomain: (values) => `Out of domain: outputs must lie in { ${values} }`,
      rowsArity: (rows, arity) => `${rows} rows · arity ${arity}`,
      out: "out",
      outputFor: (inputs, output) => `Output for ${inputs}: ${output}; click to cycle`,
      noRows: "No rows match this output filter.",
      exportData: "Export & data",
      copyJson: "Copy JSON",
      copyCsv: "Copy CSV",
      downloadCsv: "Download CSV",
      previewLabel: "Active table JSON preview",
      copied: (what) => `${what} copied to the clipboard.`,
      clipboardUnavailable: "Clipboard unavailable; copy from the preview below.",
      copyFailed: (what) => `Could not copy ${what}; use the preview below.`,
      downloadStarted: "CSV download started.",
      downloadUnavailable: "Download unavailable; copy from the preview below.",
      downloadFailed: "Download failed; copy from the preview below.",
    },
    tryte: {
      width: "Tryte width",
      widthLabel: "Tryte width in trits",
      trits: (count) => `${count} trit${count === 1 ? "" : "s"}`,
      states: (width, states) => `${width} trits · 3^${width} = ${states} states`,
      tritsHeading: "Trits",
      msbLsb: "(MSB → LSB, click to cycle)",
      tritAt: (index, current) =>
        `Trit at index ${index} (3^${index}), current ${current}; click to cycle`,
      exactValue: "Exact decimal value",
      range: (width) => `Representable range (${width} trits)`,
      cross: (system, other) => `Cross-system representation (${system} → ${other})`,
      presets: "Presets",
      zero: "Zero",
      max: "Max",
      min: "Min",
      minusOneUnavailable: "unbalanced ternary is unsigned; -1 is not representable",
      engineError: (message) => message,
    },
    multiTrit: {
      title: "Multi-trit arithmetic",
      intro:
        "Fixed-width ternary operands with column alignment, carry/borrow propagation and decimal equivalence. All arithmetic is delegated to the ternary engine; this view only displays its trace.",
      width: "Width (trits)",
      aDecimal: "A (decimal)",
      bDecimal: "B (decimal)",
      operation: "Operation",
      operations: { add: "Add", sub: "Subtract", mul: "Multiply", neg: "Negate" },
      negateDisabled:
        "Negate is disabled: unbalanced digits {0,1,2} are unsigned. Negative results are reported as errors rather than wrapped.",
      overflowPolicy: (policy) => `Overflow policy: ${policy}`,
      adrNote: "ADR-004: results widen by at most one trit; values never wrap silently.",
      error: (operation) => `${operation} error`,
      alignment: (system) => `Column alignment · ${system}`,
      row: "row",
      overflow: (needed, width) =>
        `Result needs ${needed} trits, wider than the ${width}-trit word. Policy extend keeps the full value instead of wrapping.`,
      decimalEquivalence: "Decimal equivalence",
      domain: (system) => `${system} domain`,
      borrowPropagation: "Borrow propagation (adding −B)",
      carryPropagation: "Carry propagation",
      place: "place",
      carryIn: "carryIn",
      sum: "sum",
      digit: "digit",
      carryOut: "carryOut",
      unbalancedTraceNote:
        "The carry trace is evaluated by the balanced-ternary core; the integer result is then converted back to unbalanced digits.",
    },
    research: {
      title: "Research workbench",
      systemBadge: (system) => `${system} system`,
      intro:
        "Deterministic, reproducible logical experiments over the classical ternary engine. Every readout is a falsifiable count computed by the library; no voltage, energy, latency or physical-superiority claim is made.",
      badge: "Classical logical metrics",
      seedLabel: "seed",
      runnerTitle: "Experiment runner & presets",
      preset: "Preset",
      presetLabel: "Experiment preset",
      presetNames: {
        "preset-radix-economy": "Radix Economy Sweep (1–8 trits)",
        "preset-arith-balanced": "Balanced vs Unbalanced Carry/Overflow Sweep (balanced)",
        "preset-arith-unbalanced": "Balanced vs Unbalanced Carry/Overflow Sweep (unbalanced)",
        "preset-sequential-activity": "Sequential Preset Activity Benchmark",
        "preset-gate-distribution": "Gate Output Distribution",
      },
      seed: "Seed",
      seedHint: "unsigned 32-bit integer",
      run: "Run Experiment",
      verify: "Verify Reproducibility",
      digest: "Canonical digest",
      reproducible: "Reproducible",
      mismatch: "Mismatch",
      digestMatch: (match, diffs) => `digestMatch ${match} · diffs ${diffs}`,
      sweep: "Sweep results",
      rows: (count) => `${count} rows`,
      noRows: "This experiment produced no rows.",
      exportJson: "Export JSON",
      download: "Download",
      downloadUnavailable: "Download unavailable; copy from the preview below.",
      downloadStarted: "JSON download started.",
      downloadFailed: "Download failed; copy from the preview below.",
      baselineTitle: "Equivalent Binary Baseline Comparator",
      baselineIntro:
        "Side-by-side logical metrics against a transparent binary reference model. Gate, wire and depth counts are structural only; no technology, energy, latency or quantum model is applied.",
      tritWidth: "Trit width",
      benchmark: "Benchmark",
      benchmarkLabel: "Circuit benchmark",
      target: "target",
      ternaryWidth: "ternary width",
      binaryWidth: "binary width",
      wasted: "wasted binary states",
      conversionOps: "conversion ops",
      bitsRequired: "bits required",
      population: "population",
      matchedRange: "matched range",
      trits: (count) => `${count} trit${count === 1 ? "" : "s"}`,
      bits: (count) => `${count} bits`,
      colMetric: "metric",
      colTernary: "ternary",
      colBinary: "binary",
      assumptions: "Explicit assumptions",
      labels: {
        widths: "widths",
        "max width": "max width",
        "max states": "max states",
        samples: "samples",
        mismatches: "mismatches",
        carries: "carries",
        overflows: "overflows",
        cycles: "cycles",
        transitions: "transitions",
        "final state digest": "final state digest",
        gates: "gates",
        width: "width",
        states: "states",
        equivBits: "equivBits",
        ternaryCost: "ternaryCost",
        binaryCost: "binaryCost",
        ratio: "ratio",
        min: "min",
        max: "max",
        "word width": "word width",
        "state space": "state space",
        "matched min": "matched min",
        "matched max": "matched max",
        "binary covers range": "binary covers range",
        "gate count": "gate count",
        "wire count": "wire count",
        depth: "depth",
        "max fan-out": "max fan-out",
        "state elements": "state elements",
      },
      generated: (text) => text,
    },
    shortcuts: {
      open: "Keyboard shortcuts",
      title: "Keyboard shortcuts",
      close: "Close shortcuts",
      switchModule: "Switch module",
      toggleSystem: "Toggle system",
      systems: "Balanced / Unbalanced",
      toggleHelp: "Toggle help",
      showHide: "Show / hide panel",
      closeHelp: "Close help",
      dismiss: "Dismiss panel",
    },
    nav: {
      modules: "Ternary modules",
      labModules: "Ternary Lab modules",
      scrollHint: "Swipe sideways to see all modules",
      scrollLeft: "Scroll modules left",
      scrollRight: "Scroll modules right",
    },
    systemSwitcher: {
      group: "Number system",
      balanced: "Balanced",
      unbalanced: "Unbalanced",
    },
  },
  es: {
    circuits: {
      intro:
        "Cablea un circuito ternario combinacional. Los nodos se ordenan por profundidad de dependencia; conecta cada puerto de compuerta o salida a una fuente y luego pulsa Ejecutar o Paso. Empieza con un semisumador (A + B → SUM, CARRY).",
      edges: "conexiones",
      validReady: "Circuito válido y listo",
      validationErrors: (count) =>
        `${count} ${count === 1 ? "error" : "errores"} de validación`,
      emptyStatus: "Circuito vacío: añade entradas, compuertas y salidas para empezar",
      emptyTitle: "Este circuito está vacío",
      emptyHint:
        "Añade una entrada con «+ Entrada», arrastra una compuerta desde la paleta, añade una salida con «+ Salida» y conéctalas en el inspector. O usa «Reiniciar circuito» para recuperar el semisumador.",
      clearResults: "Limpiar resultados",
      clearResultsTitle: "Borra los valores de trit evaluados sin cambiar el circuito",
      resetCircuit: "Reiniciar circuito",
      resetCircuitTitle: "Restaura el circuito semisumador inicial",
      resetConfirmText: "¿Reiniciar al circuito semisumador inicial? Se descartarán los cambios de este circuito.",
      resetConfirmYes: "Reiniciar",
      resetConfirmNo: "Seguir editando",
      circuitNameLabel: "Nombre del circuito",
      selectSource: "— elegir fuente —",
      labelFor: (id) => `etiqueta de ${id}`,
      deleteShort: "Eliminar",
      selectNode: (name) => `Seleccionar ${name}`,
      systemSwitchBlocked: (system) =>
        `Este circuito usa SUM/CARRY, cuyo significado depende del sistema numérico; el cambio entre balanceado y no balanceado está bloqueado. Se mantiene en el sistema ${sysEs(system)}.`,
      nodeCap: (cap) => `Se alcanzó el límite de nodos (${cap}).`,
      edgeCap: (cap) => `Se alcanzó el límite de conexiones (${cap}).`,
      errorsCount: (count) => `${count} ${count === 1 ? "error" : "errores"}`,
      validationError: translateCircuitErrorEs,
      shareProcessFailed: "No se pudo procesar el circuito para compartirlo.",
      shareTooLarge:
        "El circuito es demasiado grande para compartirlo por URL. Se descarga la exportación JSON.",
      shareBuildFailed: "No se pudo crear el enlace para compartir.",
      linkCopied: "Enlace copiado",
      copyFailed: "No se pudo copiar; usa la URL de abajo:",
      saveNameInvalid: "Elige un nombre de 1 a 64 caracteres, sin caracteres de control.",
      saveFailed: "No se pudo guardar este circuito.",
      loadFailed: "No se pudo abrir el circuito guardado en este sistema.",
      loaded: (name) => `Se cargó «${name}»`,
      gateFallback: "Operador de compuerta",
    },
    share: {
      loaded: "Circuito compartido cargado",
      loadedWithCycle:
        "Circuito compartido cargado, pero contiene un ciclo (solo se admiten circuitos combinacionales). Ejecutar y Paso quedan deshabilitados hasta eliminar el bucle.",
      loadedInvalid:
        "Circuito compartido cargado con errores de validación; consulta el panel del circuito para ver los detalles.",
      emptyLink: "Este enlace compartido está vacío: no contiene datos de circuito.",
      unreadableLink:
        "No se pudo leer este enlace compartido. Puede estar incompleto o dañado; pide el enlace de nuevo.",
      invalidCircuit: "Este enlace compartido no contiene un circuito ternario válido.",
    },
    gateDescriptions: {
      NOT: "Invierte el trit (-1 -> +1, 0 -> 0, +1 -> -1)",
      AND: "Conjunción acotada: mínimo de las entradas",
      OR: "Disyunción acotada: máximo de las entradas",
      NAND: "Conjunción acotada negada",
      NOR: "Disyunción acotada negada",
      XOR: "O exclusiva definida por AXIOM",
      XNOR: "NOR exclusiva definida por AXIOM",
      MIN: "Mínimo de las entradas",
      MAX: "Máximo de las entradas",
      SUM: "Suma ternaria balanceada módulo 3",
      CARRY: "Acarreo de la suma ternaria balanceada",
      COMPARE: "Compara dos trits",
    },
    gateDocs: {
      NOT: "complemento: -x (balanceado) / 2-x (no balanceado)",
      AND: "MIN(a,b) — conjunción fuerte",
      OR: "MAX(a,b) — disyunción fuerte",
      NAND: "NOT(AND(a,b))",
      NOR: "NOT(OR(a,b))",
      XOR: "Definida por AXIOM: NOT(XNOR); en el subconjunto de 2 valores = «a es distinto de b»",
      XNOR: "Definida por AXIOM: producto balanceado a·b; en el subconjunto de 2 valores = «a es igual a b»",
      MIN: "min(a,b)",
      MAX: "max(a,b)",
      SUM: "dígito de suma del semisumador: (a+b) reducido al sistema, sin acarreo",
      CARRY: "acarreo del semisumador: -1/0/+1 (balanceado), 0/1 (no balanceado)",
      COMPARE:
        "resultado de orden en el dominio del propio circuito: sign(a-b) ∈ {-1,0,+1} (balanceado) o {0,1,2} = A<B, A=B, A>B (no balanceado)",
    },
    converter: {
      decimalInteger: "Entero decimal",
      hintBalanced: "Cada dígito es -1, 0 o +1; los valores posicionales son potencias de 3.",
      hintUnbalanced: "Cada dígito es 0, 1 o 2; los valores posicionales son potencias de 3.",
      enterWhole: "Introduce un número entero.",
      digits: "dígitos",
      forComparison: "para comparar",
      decodeRoundTrip: "ida y vuelta de decodificación",
      notRepresentable: (system) => `No representable en ${sysEs(system)}; mira la nota de arriba.`,
      systemName: sysEs,
      engineError: translateEngineErrorEs,
    },
    gates: { gate: "Compuerta", axiomDefined: "Definida por AXIOM", standard: "estándar" },
    arithmetic: {
      intro:
        "Suma ternaria balanceada, dígito a dígito. El acarreo se propaga de menor a mayor peso.",
      traceTitle: "Traza dígito a dígito",
      place: "posición",
      carryIn: "acarreo entrante",
      digit: "dígito",
      carryOut: "acarreo saliente",
      result: "resultado",
    },
    sequential: {
      title: "Banco de trabajo secuencial",
      stateLabel: "Estado secuencial",
      intro:
        "Registros de trit sincronizados y un pequeño banco de memoria ternaria. Los valores son estrictamente trits lógicos clásicos; no se modela voltaje, cantidad física ni estado de hardware.",
      classicalBadge: "Trits lógicos clásicos",
      valid: "válido",
      diagnostics: (count) => `${count} diagnósticos`,
      cycle: (cycle) => `Ciclo ${cycle}`,
      domain: (system) => `dominio ${sysEs(system)}`,
      preset: "Preajuste",
      presetNames: {
        "mod3-counter": "Contador ternario en anillo (mod 3)",
        "shift-register-3": "Registro de desplazamiento de 3 trits",
        "memory-demo": "Lectura/escritura de memoria ternaria",
      },
      presetDescriptions: {
        "mod3-counter":
          "TRIT_REG realimentado a través de una compuerta SUM(+1) de incremento; recorre 3 estados en cualquier sistema.",
        "shift-register-3":
          "Tres TRIT_REG encadenados; cada flanco desplaza la entrada una etapa a la derecha.",
        "memory-demo":
          "Un banco TRIT_MEM de 3 palabras x 3 trits; cambia la dirección y controla WE/RE para guardar y leer palabras.",
      },
      step: "Paso",
      run: "Ejecutar (+4 ciclos)",
      reset: "Reiniciar",
      graphValid: "grafo válido",
      graphDiagnostics: "el grafo tiene diagnósticos",
      cycles: (count) => `${count} ciclo${count === 1 ? "" : "s"}`,
      inputsTitle: "Entradas (se aplican en el siguiente flanco de reloj)",
      inputsHint: "Haz clic en una entrada para cambiar su valor y luego pulsa Paso o Ejecutar.",
      cycleInput: (label) => `Cambiar entrada ${label}`,
      registerState: "Estado de registros",
      noRegisters: "Este preajuste no tiene estado de registros.",
      memoryState: "Estado de memoria",
      noMemory: "Este preajuste no tiene memoria ternaria.",
      addr: (address) => `dir ${address}`,
      traceTitle: "Traza de ejecución",
      colCycle: "ciclo",
      colSignals: "señales",
      colRegisters: "registros",
      colChanges: "cambios",
      noCycles: "Aún no se ejecutó ningún ciclo. Pulsa Paso o Ejecutar.",
      verificationTitle: "Verificación del grafo combinacional",
      verificationIntro:
        "Un semisumador ternario integrado (A, B → SUM, CARRY) comprobado con el validador de grafos de la biblioteca y el evaluador de referencia 3^n. La función esperada usa la misma tabla de compuertas que el simulador.",
      rowsChecked: (checked, inputs) => `${checked} / 3^${inputs} filas comprobadas`,
      match: (matched, mismatched) => `coinciden ${matched} · difieren ${mismatched}`,
      diagnosticsLabel: (count) => `diagnósticos ${count}`,
      reference: (ok, system) =>
        `evaluador de referencia: ${ok ? "todas las filas coinciden" : "se detectó una diferencia"} · sistema ${sysEs(system)}`,
    },
    waveform: {
      title: "Forma de onda lógica",
      intro:
        "Traza por pasos de un circuito ternario combinacional. Las trazas se muestrean del motor de circuitos sobre un estímulo ordenado; no se modela ninguna señal física.",
      badge: "Niveles lógicos (no físicos)",
      levels: "niveles",
      circuit: "Circuito",
      stimulus: "Estímulo",
      reset: "Reiniciar",
      presetNames: {
        "half-adder": "Semisumador",
        comparator: "Comparador",
        "inverter-chain": "Cadena de inversores",
      },
      presetDescriptions: {
        "half-adder": "A, B → SUM y CARRY",
        comparator: "A, B → orden según COMPARE",
        "inverter-chain": "A → NOT → NOT",
      },
      modeNames: {
        exhaustive: "Exhaustivo",
        ramp: "Rampa",
        sweep: "Barrido",
        hold: "Mantener",
      },
      summary: (steps, signals, system) =>
        `${steps} pasos · ${signals} señales · dominio ${sysEs(system)}`,
      svgTitle: (preset) => `Forma de onda de niveles lógicos (no físicos) de ${preset}`,
      svgDesc: (system, lanes) =>
        `Forma de onda por pasos en el sistema ${sysEs(system)}. Carriles de señal: ${lanes}.`,
      kinds: { input: "entrada", gate: "compuerta", output: "salida" },
      stepCursor: (step, total) => `Paso ${step} / ${total}`,
      stepCursorLabel: "Cursor de pasos",
      selectStep: "Seleccionar paso de la forma de onda",
      stimulusFrame: "Marco de estímulo · haz clic en una entrada para cambiar su nivel lógico",
      cycleInput: (label, step) => `Cambiar entrada ${label} en el paso ${step}`,
      noInputs: "Este circuito no tiene señales de entrada.",
      levelsAt: (step, system) => `Niveles de señal en el paso ${step} · ${sysEs(system)}`,
    },
    truthTable: {
      mode: "Modo",
      gateLibrary: "Biblioteca de compuertas",
      customOperator: "Operador personalizado",
      gate: "Compuerta",
      inputs: "Entradas",
      oneTrit: "1 trit",
      twoTrits: "2 trits",
      outputFilter: "Filtro de salida",
      all: "todas",
      domainClosed: (values) => `Cerrado en el dominio: { ${values} }`,
      outOfDomain: (values) => `Fuera del dominio: las salidas deben estar en { ${values} }`,
      rowsArity: (rows, arity) => `${rows} filas · aridad ${arity}`,
      out: "salida",
      outputFor: (inputs, output) => `Salida para ${inputs}: ${output}; haz clic para cambiar`,
      noRows: "Ninguna fila coincide con este filtro de salida.",
      exportData: "Exportar y datos",
      copyJson: "Copiar JSON",
      copyCsv: "Copiar CSV",
      downloadCsv: "Descargar CSV",
      previewLabel: "Vista previa JSON de la tabla activa",
      copied: (what) => `${what} copiado al portapapeles.`,
      clipboardUnavailable: "Portapapeles no disponible; copia desde la vista previa de abajo.",
      copyFailed: (what) => `No se pudo copiar ${what}; usa la vista previa de abajo.`,
      downloadStarted: "Descarga de CSV iniciada.",
      downloadUnavailable: "Descarga no disponible; copia desde la vista previa de abajo.",
      downloadFailed: "La descarga falló; copia desde la vista previa de abajo.",
    },
    tryte: {
      width: "Ancho del tryte",
      widthLabel: "Ancho del tryte en trits",
      trits: (count) => `${count} trit${count === 1 ? "" : "s"}`,
      states: (width, states) => `${width} trits · 3^${width} = ${states} estados`,
      tritsHeading: "Trits",
      msbLsb: "(MSB → LSB, haz clic para cambiar)",
      tritAt: (index, current) =>
        `Trit en el índice ${index} (3^${index}), actual ${current}; haz clic para cambiar`,
      exactValue: "Valor decimal exacto",
      range: (width) => `Rango representable (${width} trits)`,
      cross: (system, other) =>
        `Representación entre sistemas (${sysEs(system)} → ${sysEs(other)})`,
      presets: "Preajustes",
      zero: "Cero",
      max: "Máx",
      min: "Mín",
      minusOneUnavailable: "el ternario no balanceado no tiene signo; -1 no es representable",
      engineError: translateEngineErrorEs,
    },
    multiTrit: {
      title: "Aritmética multi-trit",
      intro:
        "Operandos ternarios de ancho fijo con alineación por columnas, propagación de acarreo/préstamo y equivalencia decimal. Toda la aritmética se delega al motor ternario; esta vista solo muestra su traza.",
      width: "Ancho (trits)",
      aDecimal: "A (decimal)",
      bDecimal: "B (decimal)",
      operation: "Operación",
      operations: { add: "Sumar", sub: "Restar", mul: "Multiplicar", neg: "Negar" },
      negateDisabled:
        "Negar está deshabilitado: los dígitos no balanceados {0,1,2} no tienen signo. Los resultados negativos se informan como errores en lugar de dar la vuelta.",
      overflowPolicy: (policy) => `Política de desbordamiento: ${policy}`,
      adrNote:
        "ADR-004: los resultados se amplían como máximo un trit; los valores nunca dan la vuelta en silencio.",
      error: (operation) => `error de ${operation}`,
      alignment: (system) => `Alineación por columnas · ${sysEs(system)}`,
      row: "fila",
      overflow: (needed, width) =>
        `El resultado necesita ${needed} trits, más que la palabra de ${width} trits. La política extend conserva el valor completo en lugar de dar la vuelta.`,
      decimalEquivalence: "Equivalencia decimal",
      domain: (system) => `dominio ${sysEs(system)}`,
      borrowPropagation: "Propagación de préstamo (sumando −B)",
      carryPropagation: "Propagación de acarreo",
      place: "posición",
      carryIn: "acarreo entrante",
      sum: "suma",
      digit: "dígito",
      carryOut: "acarreo saliente",
      unbalancedTraceNote:
        "La traza de acarreo se evalúa con el núcleo ternario balanceado; después el resultado entero se convierte a dígitos no balanceados.",
    },
    research: {
      title: "Banco de trabajo de investigación",
      systemBadge: (system) => `sistema ${sysEs(system)}`,
      intro:
        "Experimentos lógicos deterministas y reproducibles sobre el motor ternario clásico. Cada lectura es un conteo falsable calculado por la biblioteca; no se afirma nada sobre voltaje, energía, latencia ni superioridad física.",
      badge: "Métricas lógicas clásicas",
      seedLabel: "semilla",
      runnerTitle: "Ejecutor de experimentos y preajustes",
      preset: "Preajuste",
      presetLabel: "Preajuste de experimento",
      presetNames: {
        "preset-radix-economy": "Barrido de economía de base (1–8 trits)",
        "preset-arith-balanced":
          "Barrido de acarreo/desbordamiento balanceado vs no balanceado (balanceado)",
        "preset-arith-unbalanced":
          "Barrido de acarreo/desbordamiento balanceado vs no balanceado (no balanceado)",
        "preset-sequential-activity": "Prueba de referencia de actividad de preajustes secuenciales",
        "preset-gate-distribution": "Distribución de salidas de compuertas",
      },
      seed: "Semilla",
      seedHint: "entero sin signo de 32 bits",
      run: "Ejecutar experimento",
      verify: "Verificar reproducibilidad",
      digest: "Resumen canónico",
      reproducible: "Reproducible",
      mismatch: "Discrepancia",
      digestMatch: (match, diffs) =>
        `el resumen coincide: ${match === "true" ? "sí" : "no"} · diferencias ${diffs}`,
      sweep: "Resultados del barrido",
      rows: (count) => `${count} filas`,
      noRows: "Este experimento no produjo filas.",
      exportJson: "Exportar JSON",
      download: "Descargar",
      downloadUnavailable: "Descarga no disponible; copia desde la vista previa de abajo.",
      downloadStarted: "Descarga de JSON iniciada.",
      downloadFailed: "La descarga falló; copia desde la vista previa de abajo.",
      baselineTitle: "Comparador con referencia binaria equivalente",
      baselineIntro:
        "Métricas lógicas lado a lado frente a un modelo binario de referencia transparente. Los conteos de compuertas, cables y profundidad son solo estructurales; no se aplica ningún modelo de tecnología, energía, latencia ni cuántico.",
      tritWidth: "Ancho en trits",
      benchmark: "Prueba de referencia",
      benchmarkLabel: "Prueba de referencia del circuito",
      target: "objetivo",
      ternaryWidth: "ancho ternario",
      binaryWidth: "ancho binario",
      wasted: "estados binarios desaprovechados",
      conversionOps: "operaciones de conversión",
      bitsRequired: "bits necesarios",
      population: "tipo",
      matchedRange: "rango equivalente",
      trits: (count) => `${count} trit${count === 1 ? "" : "s"}`,
      bits: (count) => `${count} bits`,
      colMetric: "métrica",
      colTernary: "ternario",
      colBinary: "binario",
      assumptions: "Supuestos explícitos",
      labels: {
        widths: "anchos",
        "max width": "ancho máximo",
        "max states": "estados máximos",
        samples: "muestras",
        mismatches: "discrepancias",
        carries: "acarreos",
        overflows: "desbordamientos",
        cycles: "ciclos",
        transitions: "transiciones",
        "final state digest": "resumen del estado final",
        gates: "compuertas",
        width: "ancho",
        states: "estados",
        equivBits: "bits equivalentes",
        ternaryCost: "costo ternario",
        binaryCost: "costo binario",
        ratio: "razón",
        min: "mín",
        max: "máx",
        "word width": "ancho de palabra",
        "state space": "espacio de estados",
        "matched min": "mín equivalente",
        "matched max": "máx equivalente",
        "binary covers range": "el binario cubre el rango",
        "gate count": "número de compuertas",
        "wire count": "número de cables",
        depth: "profundidad",
        "max fan-out": "fan-out máximo",
        "state elements": "elementos de estado",
      },
      generated: translateGenerated,
    },
    shortcuts: {
      open: "Atajos de teclado",
      title: "Atajos de teclado",
      close: "Cerrar atajos",
      switchModule: "Cambiar módulo",
      toggleSystem: "Cambiar sistema",
      systems: "Balanceado / No balanceado",
      toggleHelp: "Mostrar u ocultar ayuda",
      showHide: "Mostrar / ocultar panel",
      closeHelp: "Cerrar ayuda",
      dismiss: "Cerrar panel",
    },
    nav: {
      modules: "Módulos ternarios",
      labModules: "Módulos de Ternary Lab",
      scrollHint: "Desliza hacia los lados para ver todos los módulos",
      scrollLeft: "Desplazar módulos a la izquierda",
      scrollRight: "Desplazar módulos a la derecha",
    },
    systemSwitcher: {
      group: "Sistema numérico",
      balanced: "Balanceado",
      unbalanced: "No balanceado",
    },
  },
};
