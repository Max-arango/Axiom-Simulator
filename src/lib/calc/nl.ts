import { CALC_LIMITS, type Localized } from "./types";

export interface NlResult {
  readonly formal: string;
  /** Spanish rendering of the formal query; the engine still executes `formal`. */
  readonly formalEs: string;
  readonly interpretation: Localized;
  readonly alternatives: readonly { readonly label: Localized; readonly query: string }[];
  readonly language: "en" | "es" | "mixed" | "symbolic";
  readonly changed: boolean;
  readonly unparsed?: string;
  readonly suggestions?: readonly { readonly label: Localized; readonly query: string }[];
}

type NlLanguage = NlResult["language"];

const SPANISH_CHARS = /[áéíóúñü¿¡]/i;

const MATH_IDENTIFIERS = new Set([
  "sin", "cos", "tan", "cot", "sec", "csc",
  "asin", "acos", "atan", "atan2",
  "sinh", "cosh", "tanh", "asinh", "acosh", "atanh",
  "exp", "ln", "log", "log2", "log10", "logb",
  "sqrt", "cbrt", "root", "abs",
  "pi", "e", "tau", "inf", "infinity", "dx", "dy", "dt",
]);

const EN_WORDS = new Set([
  "of", "the", "and", "to", "from", "for", "by", "with", "as", "at",
  "plus", "minus", "times", "over", "divided", "between", "through",
  "what", "is", "are", "calculate", "compute", "find", "evaluate",
  "derivative", "second", "integral", "integrate", "antiderivative",
  "limit", "approaches", "square", "root", "cube", "sine", "cosine",
  "tangent", "arcsine", "arccosine", "arctangent", "hyperbolic",
  "squared", "cubed", "power", "raised", "plot", "graph", "series",
  "taylor", "around", "order", "degrees", "degree", "area", "circle",
  "sphere", "triangle", "rectangle", "distance", "midpoint", "slope",
  "line", "centered", "center", "radius", "vertex", "focus", "ellipse",
  "parabola", "hyperbola", "surface", "volume", "circumference",
  "define", "let", "delete", "clear", "definitions", "solve", "base",
  "height", "infinity", "zero", "one", "two", "three", "four", "five",
  "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "twenty",
  "thirty", "forty", "fifty", "hundred",
]);

const ES_WORDS = new Set([
  "de", "del", "la", "el", "los", "las", "un", "una", "y", "en", "por",
  "para", "entre", "que", "cual", "cuanto", "es", "son", "como", "mas",
  "menos", "dividido", "calcula", "encuentra", "halla", "resuelve",
  "soluciona", "derivada", "segunda", "integral", "integra",
  "antiderivada", "limite", "raiz", "cuadrada", "cubica", "seno",
  "coseno", "tangente", "arcoseno", "arcocoseno", "arcotangente",
  "hiperbolico", "cuadrado", "cubo", "elevado", "grafica", "serie",
  "alrededor", "hasta", "orden", "grados", "grado", "area", "circulo",
  "esfera", "triangulo", "rectangulo", "distancia", "punto", "medio",
  "pendiente", "recta", "pasa", "con", "centro", "radio", "vertice",
  "foco", "hiperbola", "elipse", "parabola", "borra", "borrar",
  "definiciones", "volumen", "perimetro", "circunferencia", "si",
  "tiende", "infinito", "cero", "uno", "dos", "tres", "cuatro", "cinco",
  "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "quince",
  "veinte", "treinta", "cuarenta", "cincuenta", "cien",
]);

const EN_NUMBERS: Readonly<Record<string, string>> = {
  zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5",
  six: "6", seven: "7", eight: "8", nine: "9", ten: "10",
  eleven: "11", twelve: "12", thirteen: "13", fourteen: "14",
  fifteen: "15", sixteen: "16", seventeen: "17", eighteen: "18",
  nineteen: "19", twenty: "20", thirty: "30", forty: "40", fifty: "50",
  sixty: "60", seventy: "70", eighty: "80", ninety: "90", hundred: "100",
};

const ES_NUMBERS: Readonly<Record<string, string>> = {
  cero: "0", uno: "1", dos: "2", tres: "3", cuatro: "4", cinco: "5",
  seis: "6", siete: "7", ocho: "8", nueve: "9", diez: "10",
  once: "11", doce: "12", trece: "13", catorce: "14", quince: "15",
  dieciseis: "16", diecisiete: "17", dieciocho: "18", diecinueve: "19",
  veinte: "20", treinta: "30", cuarenta: "40", cincuenta: "50",
  sesenta: "60", setenta: "70", ochenta: "80", noventa: "90",
  cien: "100", ciento: "100",
};

const NUMBER_WORDS = new Map<string, string>([
  ...Object.entries(EN_NUMBERS),
  ...Object.entries(ES_NUMBERS),
]);

const NUMBER_PATTERN = new RegExp(
  `\\b(?:${[...NUMBER_WORDS.keys()].join("|")})\\b`,
  "g",
);

function stripAccentsForMatching(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** Spanish rendering of every formal pattern produced by translateNaturalLanguage. */
export function spanishFormal(formal: string): string {
  if (formal.length === 0) return formal;
  if (formal === "clear definitions") return "borrar definiciones";
  if (formal.startsWith("delete ")) return `borra ${formal.slice(7)}`;
  if (formal.startsWith("plot ")) {
    const rest = formal.slice(5);
    const range = rest.match(/^(.*?)\s+from\s+(.+?)\s+to\s+(.+)$/);
    if (range) return `gráfica ${range[1]} de ${range[2]} a ${range[3]}`;
    return `gráfica ${rest}`;
  }
  if (formal.startsWith("solve ")) return `resuelve ${formal.slice(6)}`;
  const fnCall = /^(sqrt|cbrt)\((.*)\)$/.exec(formal);
  if (fnCall) return fnCall[1] === "sqrt" ? `raíz cuadrada de ${fnCall[2]}` : `raíz cúbica de ${fnCall[2]}`;
  if (formal.startsWith("second derivative of ")) return `segunda derivada de ${formal.slice(21)}`;
  if (formal.startsWith("derivative of ")) return `derivada de ${formal.slice(14)}`;
  let m = /^integrate\s+(.+?)\s+dx from\s+(.+?)\s+to\s+(.+)$/.exec(formal);
  if (m) return `integral de ${m[1]} de ${m[2]} a ${m[3]}`;
  m = /^integrate\s+(.+?)\s+dx$/.exec(formal);
  if (m) return `integral de ${m[1]}`;
  m = /^limit of\s+(.+?)\s+as\s+(.+)$/.exec(formal);
  if (m) return `límite de ${m[1]} cuando ${m[2]}`;
  m = /^series\s+(.+?)\s+at\s+(.+?)\s+to order\s+(\d+)$/.exec(formal);
  if (m) return `serie de ${m[1]} alrededor de ${m[2]} hasta orden ${m[3]}`;
  m = /^series\s+(.+?)\s+to order\s+(\d+)$/.exec(formal);
  if (m) return `serie de ${m[1]} hasta orden ${m[2]}`;
  m = /^distance\s+(.+?)\s+to\s+(.+)$/.exec(formal);
  if (m) return `distancia entre ${m[1]} y ${m[2]}`;
  m = /^midpoint\s+(.+?)\s+to\s+(.+)$/.exec(formal);
  if (m) return `punto medio entre ${m[1]} y ${m[2]}`;
  m = /^slope through\s+(.+?)\s+and\s+(.+)$/.exec(formal);
  if (m) return `pendiente de la recta que pasa por ${m[1]} y ${m[2]}`;
  m = /^line through\s+(.+?)\s+and\s+(.+)$/.exec(formal);
  if (m) return `recta que pasa por ${m[1]} y ${m[2]}`;
  m = /^circle center\s+(.+?),\s*radius\s+(.+)$/.exec(formal);
  if (m) return `círculo con centro ${m[1]} y radio ${m[2]}`;
  m = /^ellipse center\s+(.+?),\s*a=(.+?),\s*b=(.+)$/.exec(formal);
  if (m) return `elipse con centro ${m[1]}, a=${m[2]}, b=${m[3]}`;
  m = /^hyperbola center\s+(.+?),\s*a=(.+?),\s*b=(.+)$/.exec(formal);
  if (m) return `hipérbola con centro ${m[1]}, a=${m[2]}, b=${m[3]}`;
  m = /^parabola vertex\s+(.+?),\s*focus\s+(.+)$/.exec(formal);
  if (m) return `parábola con vértice ${m[1]} y foco ${m[2]}`;
  return formal;
}

function detectLanguage(raw: string): "en" | "es" {
  if (SPANISH_CHARS.test(raw)) return "es";
  const low = stripAccentsForMatching(raw.toLowerCase());
  const tokens = low.match(/[a-z]+/g) ?? [];
  let es = 0;
  let en = 0;
  for (const token of tokens) {
    if (ES_WORDS.has(token)) es += 1;
    if (EN_WORDS.has(token)) en += 1;
  }
  return es > en ? "es" : "en";
}

function passThrough(formal: string, language: NlLanguage): NlResult {
  const formalEs = spanishFormal(formal);
  return {
    formal,
    formalEs,
    interpretation: { en: formal, es: formalEs },
    alternatives: [],
    language,
    changed: false,
  };
}

function makeResult(
  formal: string,
  language: NlLanguage,
  alternatives: readonly { readonly label: Localized; readonly query: string }[] = [],
): NlResult {
  const formalEs = spanishFormal(formal);
  return {
    formal,
    formalEs,
    interpretation: { en: formal, es: formalEs },
    alternatives,
    language,
    changed: true,
  };
}

function stripFillers(text: string): string {
  const patterns: readonly RegExp[] = [
    /^(?:what|what's)\s+(?:is|are)\s+(?:the\s+)?/,
    /^please\s+/,
    /^(?:calculate|compute|find|evaluate)\s+(?:the\s+)?/,
    /^(?:cual|que|cuanto)\s+(?:es|son)\s+(?:la\s+|el\s+|los\s+|las\s+)?/,
    /^(?:calcula|computa|encuentra|halla|evaluar?)\s+(?:la\s+|el\s+|los\s+|las\s+)?/,
    /^por\s+favor\s+/,
    /^(?:the|la|el|los|las)\s+/,
  ];
  let out = text;
  for (let i = 0; i < 4; i += 1) {
    let changed = false;
    for (const pattern of patterns) {
      const next = out.replace(pattern, "");
      if (next !== out) {
        out = next;
        changed = true;
      }
    }
    if (!changed) break;
  }
  return out.trim();
}

function replaceNumberWords(text: string): string {
  return text.replace(NUMBER_PATTERN, (word) => NUMBER_WORDS.get(word) ?? word);
}

function isSingleLetter(token: string): boolean {
  return token.length === 1;
}

function isPureSymbolic(clean: string): boolean {
  if (!/^[0-9a-z\s+\-*/^().,=°√π·×÷−_]+$/.test(clean)) return false;
  const tokens = clean.match(/[a-z]+/g) ?? [];
  if (tokens.length === 0) {
    return /[0-9+\-*/^=°√π]/.test(clean);
  }
  return tokens.every((token) => isSingleLetter(token) || MATH_IDENTIFIERS.has(token));
}

function formatPoint(inner: string): string {
  return inner
    .split(",")
    .map((part) => part.trim())
    .join(", ");
}

function formatSeriesPoint(point: string): string {
  const trimmed = point.trim();
  if (/^x\s*=/.test(trimmed)) {
    return trimmed.replace(/^x\s*=\s*/, "x=");
  }
  return `x=${trimmed}`;
}

const TRIG_PHRASES: readonly (readonly [string, string])[] = [
  ["hyperbolic arcsine", "asinh"],
  ["hyperbolic arccosine", "acosh"],
  ["hyperbolic arctangent", "atanh"],
  ["hyperbolic sine", "sinh"],
  ["hyperbolic cosine", "cosh"],
  ["hyperbolic tangent", "tanh"],
  ["seno hiperbolico", "sinh"],
  ["coseno hiperbolico", "cosh"],
  ["tangente hiperbolica", "tanh"],
  ["arcoseno", "asin"],
  ["arcocoseno", "acos"],
  ["arcotangente", "atan"],
  ["arcsine", "asin"],
  ["arccosine", "acos"],
  ["arctangent", "atan"],
  ["cotangent", "cot"],
  ["cosecant", "csc"],
  ["tangent", "tan"],
  ["cosine", "cos"],
  ["sine", "sin"],
  ["secant", "sec"],
  ["cotangente", "cot"],
  ["cosecante", "csc"],
  ["tangente", "tan"],
  ["coseno", "cos"],
  ["seno", "sin"],
  ["secante", "sec"],
  ["sin", "sin"],
  ["cos", "cos"],
  ["tan", "tan"],
  ["cot", "cot"],
  ["csc", "csc"],
  ["sec", "sec"],
  ["sen", "sin"],
];

function embedPower(base: string, exponent: string): string {
  const trimmed = base.trim();
  if (/^[A-Za-z0-9.]+$/.test(trimmed) || /^\(.*\)$/.test(trimmed)) return `${trimmed}^${exponent}`;
  return `(${trimmed})^${exponent}`;
}

function translateEmbeddedMath(expr: string): string {
  let out = expr.trim();
  out = out.replace(/(.+?)\s+(?:squared|al\s+cuadrado)$/i, (_m, base: string) => embedPower(base, "2"));
  out = out.replace(/(.+?)\s+(?:cubed|al\s+cubo)$/i, (_m, base: string) => embedPower(base, "3"));
  out = out.replace(/\b([A-Za-z0-9.]+)\s+(?:squared|al\s+cuadrado)\b/gi, (_m, base: string) => embedPower(base, "2"));
  out = out.replace(/\b([A-Za-z0-9.]+)\s+(?:cubed|al\s+cubo)\b/gi, (_m, base: string) => embedPower(base, "3"));
  for (const [phrase, canonical] of TRIG_PHRASES) {
    const phrasePattern = phrase.replace(/ /g, "\\s+");
    out = out.replace(
      new RegExp(`\\b${phrasePattern}\\s+(?:(?:of|de)\\s+)?(\\([^()]*\\)|[A-Za-z0-9.]+(?:\\s*[\\^*]\\s*[A-Za-z0-9.]+)?)`, "gi"),
      (_m, arg: string) => {
        const inner = arg.startsWith("(") && arg.endsWith(")") ? arg.slice(1, -1) : arg;
        return `${canonical}(${inner})`;
      },
    );
  }
  return out;
}

export function translateNaturalLanguage(raw: string): NlResult {
  const original = raw.trim();
  if (raw.length > CALC_LIMITS.maxInputChars) {
    return passThrough(raw, "symbolic");
  }
  if (original.length === 0) {
    return {
      formal: "",
      formalEs: "",
      interpretation: { en: "", es: "" },
      alternatives: [],
      language: "symbolic",
      changed: false,
    };
  }

  // === Proof queries: keep original, detect language ===
  if (/^\s*(?:demuestra|prueba)\b/i.test(original)) {
    return passThrough(original, "es");
  }
  if (/^\s*(?:prove|show\s+that)\b/i.test(original)) {
    return passThrough(original, "en");
  }

  // === Pass-through domains: ternary, qutrit, CPU ===
  if (
    /\b1T0\b|\b0T1\b|\bMIN\s*\(|\bNEG\s*\(/i.test(original) ||
    /\|.*>/.test(original) ||
    /\b[XYZH]3\b/.test(original)
  ) {
    return passThrough(original, "symbolic");
  }
  if (
    original.includes("\n") ||
    /^\s*(?:HALT|HLT|NOP|LDI|ADD|SUB|MUL|DIV|MOV|JMP|JZ|JNZ|CMP|INC|DEC|LOAD|STORE)\b/.test(original)
  ) {
    return passThrough(original, "symbolic");
  }

  const lang = detectLanguage(original);

  const clean = stripAccentsForMatching(original.toLowerCase())
    .replace(/[¿?¡!]/g, "")
    .replace(/\.+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  // === Ambiguities: log(n) and sin/cos/tan bare number ===
  const logAmbiguity = clean.match(/^log\s*(\(?\s*\d+(?:\.\d+)?\s*\)?)$/);
  if (logAmbiguity) {
    const arg = logAmbiguity[1].replace(/[()\s]/g, "");
    return makeResult(clean, lang, [
      {
        label: { en: "Use natural log (ln)", es: "Usar logaritmo natural (ln)" },
        query: `ln(${arg})`,
      },
    ]);
  }

  const trigAmbiguity = clean.match(/^(sin|cos|tan|sen)\s+(\d+(?:\.\d+)?)$/);
  if (trigAmbiguity) {
    const fn = trigAmbiguity[1] === "sen" ? "sin" : trigAmbiguity[1];
    const n = trigAmbiguity[2];
    return makeResult(`${fn} ${n}`, lang, [
      {
        label: { en: "Use degrees", es: "Usar grados" },
        query: `${fn}(${n}°)`,
      },
    ]);
  }

  // === Pure symbolic input passes through unchanged ===
  if (isPureSymbolic(clean)) {
    return passThrough(original, "symbolic");
  }

  let work = stripFillers(clean);
  work = replaceNumberWords(work).replace(/\s+/g, " ").trim();

  // === Definitions & deletions ===
  if (/^(?:clear\s+definitions|borrar\s+definiciones|limpiar\s+definiciones)$/.test(work)) {
    return makeResult("clear definitions", lang);
  }

  const deleteMatch = work.match(/^(?:delete|borra|elimina)\s+([a-z]\w*)$/);
  if (deleteMatch) {
    return makeResult(`delete ${deleteMatch[1]}`, lang);
  }

  const defineMatch = work.match(
    /^(?:define|let|sea)\s+([a-z]\s*\([^)]*\))\s*(?:as\b|como\b|=)\s*(.+)$/,
  );
  if (defineMatch) {
    const fn = defineMatch[1].replace(/\s+/g, "");
    return makeResult(`${fn} = ${defineMatch[2].trim()}`, lang);
  }

  // === Plot ===
  const plotMatch = work.match(/^(?:plot|graph|grafica)\s+(.+)$/);
  if (plotMatch) {
    let obj = plotMatch[1].trim();
    const esRange = obj.match(/^(.+?)\s+de\s+(.+?)\s+a\s+(.+)$/);
    if (esRange) {
      obj = `${esRange[1].trim()} from ${esRange[2].trim()} to ${esRange[3].trim()}`;
    }
    return makeResult(`plot ${translateEmbeddedMath(obj)}`, lang);
  }

  // === Taylor / series ===
  const seriesEnPoint = work.match(
    /^(?:taylor\s+series|series)\s+of\s+(.+?)\s+(?:around|at)\s+(.+?)\s+(?:up\s+)?to\s+order\s+(\d+)$/,
  );
  if (seriesEnPoint) {
    return makeResult(
      `series ${translateEmbeddedMath(seriesEnPoint[1])} at ${formatSeriesPoint(seriesEnPoint[2])} to order ${seriesEnPoint[3]}`,
      lang,
    );
  }
  const seriesEn = work.match(
    /^(?:taylor\s+series|series)\s+(?:of\s+)?(.+?)\s+to\s+order\s+(\d+)$/,
  );
  if (seriesEn) {
    return makeResult(`series ${translateEmbeddedMath(seriesEn[1])} to order ${seriesEn[2]}`, lang);
  }
  const seriesEsPoint = work.match(
    /^(?:serie\s+de\s+taylor\s+de|serie\s+taylor\s+de|serie\s+de)\s+(.+?)\s+(?:alrededor\s+de|en)\s+(.+?)\s+(?:hasta\s+)?(?:orden|order)\s+(\d+)$/,
  );
  if (seriesEsPoint) {
    return makeResult(
      `series ${translateEmbeddedMath(seriesEsPoint[1])} at ${formatSeriesPoint(seriesEsPoint[2])} to order ${seriesEsPoint[3]}`,
      lang,
    );
  }
  const seriesEsTaylor = work.match(
    /^(?:serie\s+de\s+taylor\s+de|serie\s+taylor\s+de)\s+(.+?)\s+(?:hasta\s+)?(?:orden|order)\s+(\d+)$/,
  );
  if (seriesEsTaylor) {
    return makeResult(`series ${translateEmbeddedMath(seriesEsTaylor[1])} to order ${seriesEsTaylor[2]}`, lang);
  }
  const seriesEs = work.match(
    /^(?:serie\s+de|serie)\s+(.+?)\s+(?:hasta\s+)?(?:orden|order)\s+(\d+)$/,
  );
  if (seriesEs) {
    return makeResult(`series ${translateEmbeddedMath(seriesEs[1])} to order ${seriesEs[2]}`, lang);
  }

  // === Integrals ===
  const integralDefinite = work.match(
    /^(?:integral|antiderivative|antiderivada|integrate|integra)\s+(?:of\s+|de\s+)?(.+?)\s+(?:from|de|entre)\s+(.+?)\s+(?:to|a|y)\s+(.+)$/,
  );
  if (integralDefinite) {
    const expr = translateEmbeddedMath(integralDefinite[1].trim().replace(/\s+dx$/, "").trim());
    return makeResult(
      `integrate ${expr} dx from ${integralDefinite[2].trim()} to ${integralDefinite[3].trim()}`,
      lang,
    );
  }
  const integralIndef = work.match(
    /^(?:integral|antiderivative|antiderivada)\s+(?:of\s+|de\s+)(.+)$/,
  );
  if (integralIndef) {
    const expr = translateEmbeddedMath(integralIndef[1].trim().replace(/\s+dx$/, "").trim());
    return makeResult(`integrate ${expr} dx`, lang);
  }
  const integrateVerb = work.match(/^(?:integrate|integra)\s+(.+)$/);
  if (integrateVerb) {
    const expr = translateEmbeddedMath(integrateVerb[1].trim().replace(/\s+dx$/, "").trim());
    return makeResult(`integrate ${expr} dx`, lang);
  }

  // === Limits ===
  const limitMatch = work.match(
    /^(?:limit|limite|lim)\s+(?:of\s+|de\s+)?(.+?)\s+(?:as\s+x\s+(?:approaches|->|to)|cuando\s+x\s+tiende\s+a|si\s+x\s+tiende\s+a)\s+(.+)$/,
  );
  if (limitMatch) {
    return makeResult(
      `limit of ${translateEmbeddedMath(limitMatch[1])} as x -> ${limitMatch[2].trim()}`,
      lang,
    );
  }

  // === Derivatives ===
  const secondDerivative = work.match(
    /^(?:second\s+derivative|segunda\s+derivada)\s+(?:of\s+|de\s+)?(.+)$/,
  );
  if (secondDerivative) {
    const expr = translateEmbeddedMath(
      secondDerivative[1].trim().replace(/\s+en\s+x\s*=\s*/g, " at x="),
    );
    return makeResult(`second derivative of ${expr}`, lang);
  }
  const derivative = work.match(
    /^(?:derivative|derivada|differentiate|derive|deriva|diferencia)\s+(?:of\s+|de\s+)?(.+)$/,
  );
  if (derivative) {
    const expr = translateEmbeddedMath(
      derivative[1].trim().replace(/\s+en\s+x\s*=\s*/g, " at x="),
    );
    return makeResult(`derivative of ${expr}`, lang);
  }

  // === Solve ===
  const solveMatch = work.match(/^(?:solve|resuelve|soluciona|resolver)\s+(.+)$/);
  if (solveMatch) {
    const eq = translateEmbeddedMath(
      solveMatch[1]
        .trim()
        .replace(/\s+(?:for|para)\s+[a-z]\w*\s*$/, "")
        .trim(),
    );
    return makeResult(`solve ${eq}`, lang);
  }

  // === Roots ===
  const sqrtEn = work.match(/^(?:square\s+root|raiz\s+cuadrada)\s+(?:of\s+|de\s+)?(.+)$/);
  if (sqrtEn) {
    return makeResult(`sqrt(${sqrtEn[1].trim()})`, lang);
  }
  const cbrtEn = work.match(/^(?:cube\s+root|raiz\s+cubica)\s+(?:of\s+|de\s+)?(.+)$/);
  if (cbrtEn) {
    return makeResult(`cbrt(${cbrtEn[1].trim()})`, lang);
  }

  // === Trig & hyperbolic functions / degrees ===
  for (const [phrase, canonical] of TRIG_PHRASES) {
    const phrasePattern = phrase.replace(/ /g, "\\s+");
    const match = work.match(
      new RegExp(`^${phrasePattern}\\b\\s*(?:(?:of|de)\\s+)?(.+)$`),
    );
    if (match) {
      const arg = match[1].trim();
      const degree = arg.match(/^(\d+(?:\.\d+)?)\s*(?:degrees?|deg|grados?|grado|°)$/);
      if (degree) {
        return makeResult(`${canonical} ${degree[1]}°`, lang);
      }
      return makeResult(`${canonical} ${arg}`, lang);
    }
  }

  // === Powers ===
  const squared = work.match(/^(.+?)\s+(?:squared|al\s+cuadrado)$/);
  if (squared) {
    return makeResult(`(${squared[1].trim()})^2`, lang);
  }
  const cubed = work.match(/^(.+?)\s+(?:cubed|al\s+cubo)$/);
  if (cubed) {
    return makeResult(`(${cubed[1].trim()})^3`, lang);
  }
  const powerEn = work.match(/^(.+?)\s+to\s+the\s+power\s+of\s+(\d+)$/);
  if (powerEn) {
    return makeResult(`(${powerEn[1].trim()})^(${powerEn[2]})`, lang);
  }
  const powerEs = work.match(/^(.+?)\s+elevado\s+a\s+(?:la\s+)?(\d+)$/);
  if (powerEs) {
    return makeResult(`(${powerEs[1].trim()})^(${powerEs[2]})`, lang);
  }
  const powerRaised = work.match(/^(.+?)\s+raised\s+to\s+(\d+)$/);
  if (powerRaised) {
    return makeResult(`(${powerRaised[1].trim()})^(${powerRaised[2]})`, lang);
  }

  // === Word problem templates ===
  const circleAreaEn = work.match(
    /^area\s+of\s+a\s+circle(?:\s+with\s+radius\s+(\S+))?$/,
  );
  if (circleAreaEn) {
    const r = circleAreaEn[1] || "1";
    return makeResult(`pi * (${r})^2`, lang);
  }
  const circleAreaEs = work.match(
    /^area\s+de\s+un\s+circulo(?:\s+de\s+radio\s+(\S+))?$/,
  );
  if (circleAreaEs) {
    const r = circleAreaEs[1] || "1";
    return makeResult(`pi * (${r})^2`, lang);
  }

  const circleCircEn = work.match(
    /^circumference\s+of\s+a\s+circle(?:\s+with\s+radius\s+(\S+))?$/,
  );
  if (circleCircEn) {
    const r = circleCircEn[1] || "1";
    return makeResult(`2 * pi * ${r}`, lang);
  }
  const circleCircEs = work.match(
    /^perimetro\s+de\s+un\s+circulo(?:\s+de\s+radio\s+(\S+))?$/,
  );
  if (circleCircEs) {
    const r = circleCircEs[1] || "1";
    return makeResult(`2 * pi * ${r}`, lang);
  }

  const sphereVolEn = work.match(
    /^volume\s+of\s+a\s+sphere(?:\s+with\s+radius\s+(\S+))?$/,
  );
  if (sphereVolEn) {
    const r = sphereVolEn[1] || "1";
    return makeResult(`(4/3) * pi * (${r})^3`, lang);
  }
  const sphereVolEs = work.match(
    /^volumen\s+de\s+una\s+esfera(?:\s+de\s+radio\s+(\S+))?$/,
  );
  if (sphereVolEs) {
    const r = sphereVolEs[1] || "1";
    return makeResult(`(4/3) * pi * (${r})^3`, lang);
  }

  const sphereAreaEn = work.match(
    /^surface\s+area\s+of\s+a\s+sphere(?:\s+with\s+radius\s+(\S+))?$/,
  );
  if (sphereAreaEn) {
    const r = sphereAreaEn[1] || "1";
    return makeResult(`4 * pi * (${r})^2`, lang);
  }
  const sphereAreaEs = work.match(
    /^area\s+de\s+una\s+esfera(?:\s+de\s+radio\s+(\S+))?$/,
  );
  if (sphereAreaEs) {
    const r = sphereAreaEs[1] || "1";
    return makeResult(`4 * pi * (${r})^2`, lang);
  }

  const distance = work.match(
    /^(?:distance\s+(?:from|between)|distancia\s+entre)\s+\(([^)]*)\)\s+(?:to|and|y)\s+\(([^)]*)\)$/,
  );
  if (distance) {
    return makeResult(
      `distance (${formatPoint(distance[1])}) to (${formatPoint(distance[2])})`,
      lang,
    );
  }

  const midpoint = work.match(
    /^(?:midpoint\s+of|punto\s+medio\s+entre)\s+\(([^)]*)\)\s+(?:and|y|to)\s+\(([^)]*)\)$/,
  );
  if (midpoint) {
    return makeResult(
      `midpoint (${formatPoint(midpoint[1])}) to (${formatPoint(midpoint[2])})`,
      lang,
    );
  }

  const slope = work.match(
    /^(?:slope\s+of\s+(?:the\s+)?line\s+through|pendiente\s+de\s+la\s+recta\s+que\s+pasa\s+por)\s+\(([^)]*)\)\s+(?:and|y)\s+\(([^)]*)\)$/,
  );
  if (slope) {
    return makeResult(
      `slope through (${formatPoint(slope[1])}) and (${formatPoint(slope[2])})`,
      lang,
    );
  }

  const line = work.match(
    /^(?:line\s+through|recta\s+que\s+pasa\s+por)\s+\(([^)]*)\)\s+(?:and|y)\s+\(([^)]*)\)$/,
  );
  if (line) {
    return makeResult(
      `line through (${formatPoint(line[1])}) and (${formatPoint(line[2])})`,
      lang,
    );
  }

  const triangleEn = work.match(
    /^area\s+of\s+a\s+triangle(?:\s+with\s+base\s+(\S+)\s+and\s+height\s+(\S+))?$/,
  );
  if (triangleEn) {
    const b = triangleEn[1] || "1";
    const h = triangleEn[2] || "1";
    return makeResult(`(1/2) * ${b} * ${h}`, lang);
  }
  const triangleEs = work.match(
    /^area\s+de\s+un\s+triangulo(?:\s+de\s+base\s+(\S+)\s+y\s+altura\s+(\S+))?$/,
  );
  if (triangleEs) {
    const b = triangleEs[1] || "1";
    const h = triangleEs[2] || "1";
    return makeResult(`(1/2) * ${b} * ${h}`, lang);
  }

  const rectangleEn = work.match(
    /^area\s+of\s+a\s+rectangle(?:\s+with\s+base\s+(\S+)\s+and\s+height\s+(\S+))?$/,
  );
  if (rectangleEn) {
    const b = rectangleEn[1] || "1";
    const h = rectangleEn[2] || "1";
    return makeResult(`${b} * ${h}`, lang);
  }
  const rectangleEs = work.match(
    /^area\s+de\s+un\s+rectangulo(?:\s+de\s+base\s+(\S+)\s+y\s+altura\s+(\S+))?$/,
  );
  if (rectangleEs) {
    const b = rectangleEs[1] || "1";
    const h = rectangleEs[2] || "1";
    return makeResult(`${b} * ${h}`, lang);
  }

  // === Descriptive conics ===
  const circleCentered = work.match(
    /^circle\s+centered\s+at\s+\(([^)]*)\)\s+with\s+radius\s+(\S+)$/,
  );
  if (circleCentered) {
    return makeResult(
      `circle center (${formatPoint(circleCentered[1])}), radius ${circleCentered[2]}`,
      lang,
    );
  }
  const circleEn = work.match(
    /^circle\s+(?:with\s+)?center\s+\(([^)]*)\)\s+and\s+radius\s+(\S+)$/,
  );
  if (circleEn) {
    return makeResult(
      `circle center (${formatPoint(circleEn[1])}), radius ${circleEn[2]}`,
      lang,
    );
  }
  const circleEs = work.match(
    /^circulo\s+con\s+centro\s+\(([^)]*)\)\s+y\s+radio\s+(\S+)$/,
  );
  if (circleEs) {
    return makeResult(
      `circle center (${formatPoint(circleEs[1])}), radius ${circleEs[2]}`,
      lang,
    );
  }

  const ellipseEn = work.match(
    /^ellipse\s+with\s+center\s+\(([^)]*)\)\s*,\s*a\s*=\s*([^,\s]+)\s*,\s*b\s*=\s*([^,\s]+)$/,
  );
  if (ellipseEn) {
    return makeResult(
      `ellipse center (${formatPoint(ellipseEn[1])}), a=${ellipseEn[2]}, b=${ellipseEn[3]}`,
      lang,
    );
  }
  const ellipseEs = work.match(
    /^elipse\s+con\s+centro\s+\(([^)]*)\)\s*,\s*a\s*=\s*([^,\s]+)\s*,\s*b\s*=\s*([^,\s]+)$/,
  );
  if (ellipseEs) {
    return makeResult(
      `ellipse center (${formatPoint(ellipseEs[1])}), a=${ellipseEs[2]}, b=${ellipseEs[3]}`,
      lang,
    );
  }

  const parabolaEn = work.match(
    /^parabola\s+with\s+vertex\s+\(([^)]*)\)\s+and\s+focus\s+\(([^)]*)\)$/,
  );
  if (parabolaEn) {
    return makeResult(
      `parabola vertex (${formatPoint(parabolaEn[1])}), focus (${formatPoint(parabolaEn[2])})`,
      lang,
    );
  }
  const parabolaEs = work.match(
    /^parabola\s+con\s+vertice\s+\(([^)]*)\)\s+y\s+foco\s+\(([^)]*)\)$/,
  );
  if (parabolaEs) {
    return makeResult(
      `parabola vertex (${formatPoint(parabolaEs[1])}), focus (${formatPoint(parabolaEs[2])})`,
      lang,
    );
  }

  const hyperbolaEn = work.match(
    /^hyperbola\s+(?:with\s+)?center\s*\(([^)]*)\)\s*,\s*a\s*=\s*([^,\s]+)\s*,\s*b\s*=\s*([^,\s]+)$/,
  );
  if (hyperbolaEn) {
    return makeResult(
      `hyperbola center (${formatPoint(hyperbolaEn[1])}), a=${hyperbolaEn[2]}, b=${hyperbolaEn[3]}`,
      lang,
    );
  }
  const hyperbolaEs = work.match(
    /^hiperbola\s+con\s+centro\s+\(([^)]*)\)\s*,\s*a\s*=\s*([^,\s]+)\s*,\s*b\s*=\s*([^,\s]+)$/,
  );
  if (hyperbolaEs) {
    return makeResult(
      `hyperbola center (${formatPoint(hyperbolaEs[1])}), a=${hyperbolaEs[2]}, b=${hyperbolaEs[3]}`,
      lang,
    );
  }

  // === Standalone degrees ===
  const degrees = work.match(/^(\d+(?:\.\d+)?)\s*(?:degrees?|deg|grados?)$/);
  if (degrees) {
    return makeResult(`${degrees[1]}°`, lang);
  }

  // === Arithmetic operators ===
  const division = work.match(
    /^(.+?)\s+(?:divided\s+by|dividido\s+entre|dividido\s+por|entre|over)\s+(.+)$/,
  );
  if (division) {
    return makeResult(`${division[1].trim()} / ${division[2].trim()}`, lang);
  }
  const multiplication = work.match(
    /^(.+?)\s+(?:multiplied\s+by|multiplicado\s+por|times|por)\s+(.+)$/,
  );
  if (multiplication) {
    return makeResult(`${multiplication[1].trim()} * ${multiplication[2].trim()}`, lang);
  }
  const addition = work.match(
    /^(.+?)\s+(?:plus|mas|sumado\s+a)\s+(.+)$/,
  );
  if (addition) {
    return makeResult(`${addition[1].trim()} + ${addition[2].trim()}`, lang);
  }
  const subtraction = work.match(
    /^(.+?)\s+(?:minus|menos)\s+(.+)$/,
  );
  if (subtraction) {
    return makeResult(`${subtraction[1].trim()} - ${subtraction[2].trim()}`, lang);
  }

  // === Standalone number / simple arithmetic after filler removal ===
  if (/^[0-9\s+\-*/^().]+$/.test(work) && /[0-9]/.test(work)) {
    return makeResult(work, lang);
  }

  const suggestions: readonly { readonly label: Localized; readonly query: string }[] = [
    {
      label: {
        en: "Try a math expression, e.g. 2 + 2",
        es: "Prueba una expresión matemática, p. ej. 2 + 2",
      },
      query: "2 + 2",
    },
    {
      label: {
        en: "Try a derivative, e.g. derivative of x^2",
        es: "Prueba una derivada, p. ej. derivada de x^2",
      },
      query: "derivative of x^2",
    },
  ];

  return {
    formal: "",
    formalEs: "",
    interpretation: { en: original, es: original },
    alternatives: [],
    language: lang,
    changed: false,
    unparsed: original,
    suggestions,
  };
}
