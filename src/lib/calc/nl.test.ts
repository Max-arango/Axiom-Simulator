import { describe, it, expect } from "vitest";
import { translateNaturalLanguage } from "./nl";

describe("translateNaturalLanguage - Pass-through domains", () => {
  describe("Ternary unchanged", () => {
    it("preserves 1T0 queries", () => {
      const res = translateNaturalLanguage("1T0 + 1T1");
      expect(res.formal).toBe("1T0 + 1T1");
      expect(res.changed).toBe(false);
      expect(res.language).toBe("symbolic");
    });

    it("preserves MIN ternary query", () => {
      const res = translateNaturalLanguage("MIN(1T0, 0T1)");
      expect(res.formal).toBe("MIN(1T0, 0T1)");
      expect(res.changed).toBe(false);
    });

    it("preserves NEG ternary query", () => {
      const res = translateNaturalLanguage("NEG(1T0)");
      expect(res.formal).toBe("NEG(1T0)");
      expect(res.changed).toBe(false);
    });
  });

  describe("Qutrit unchanged", () => {
    it("preserves |0> + |1>", () => {
      const res = translateNaturalLanguage("|0> + |1>");
      expect(res.formal).toBe("|0> + |1>");
      expect(res.changed).toBe(false);
    });

    it("preserves H3 |0>", () => {
      const res = translateNaturalLanguage("H3 |0>");
      expect(res.formal).toBe("H3 |0>");
      expect(res.changed).toBe(false);
    });

    it("preserves X3 |1>", () => {
      const res = translateNaturalLanguage("X3 |1>");
      expect(res.formal).toBe("X3 |1>");
      expect(res.changed).toBe(false);
    });
  });

  describe("CPU programs unchanged", () => {
    it("preserves multiline CPU program", () => {
      const cpuProg = "LDI R0, 5\nADD R0, 1";
      const res = translateNaturalLanguage(cpuProg);
      expect(res.formal).toBe(cpuProg);
      expect(res.changed).toBe(false);
    });

    it("preserves HALT", () => {
      const res = translateNaturalLanguage("HALT");
      expect(res.formal).toBe("HALT");
      expect(res.changed).toBe(false);
    });
  });

  describe("Proof queries unchanged (EN)", () => {
    it("preserves demuestra sin(x)^2 + cos(x)^2 = 1", () => {
      const res = translateNaturalLanguage("demuestra sin(x)^2 + cos(x)^2 = 1");
      expect(res.formal).toBe("demuestra sin(x)^2 + cos(x)^2 = 1");
      expect(res.changed).toBe(false);
      expect(res.language).toBe("es");
    });

    it("preserves prove x^2 >= 0", () => {
      const res = translateNaturalLanguage("prove x^2 >= 0");
      expect(res.formal).toBe("prove x^2 >= 0");
      expect(res.changed).toBe(false);
      expect(res.language).toBe("en");
    });

    it("preserves show that x+y = y+x", () => {
      const res = translateNaturalLanguage("show that x+y = y+x");
      expect(res.formal).toBe("show that x+y = y+x");
      expect(res.changed).toBe(false);
      expect(res.language).toBe("en");
    });
  });

  describe("Pure symbolic arithmetic", () => {
    it("preserves 2 + 3", () => {
      const res = translateNaturalLanguage("2 + 3");
      expect(res.formal).toBe("2 + 3");
      expect(res.changed).toBe(false);
      expect(res.language).toBe("symbolic");
    });

    it("preserves sin(x) + cos(x)", () => {
      const res = translateNaturalLanguage("sin(x) + cos(x)");
      expect(res.formal).toBe("sin(x) + cos(x)");
      expect(res.changed).toBe(false);
      expect(res.language).toBe("symbolic");
    });

    it("preserves x^2 - 4 = 0", () => {
      const res = translateNaturalLanguage("x^2 - 4 = 0");
      expect(res.formal).toBe("x^2 - 4 = 0");
      expect(res.changed).toBe(false);
    });

    it("preserves explicit degree notation sin(30°)", () => {
      const res = translateNaturalLanguage("sin(30°)");
      expect(res.formal).toBe("sin(30°)");
      expect(res.changed).toBe(false);
    });
  });
});

describe("translateNaturalLanguage - Derivatives EN & ES", () => {
  describe("derivative of X", () => {
    it("derivative of x^3", () => {
      const res = translateNaturalLanguage("derivative of x^3");
      expect(res.formal).toBe("derivative of x^3");
      expect(res.language).toBe("en");
    });

    it("derivative of x^2", () => {
      const res = translateNaturalLanguage("derivative of x^2");
      expect(res.formal).toBe("derivative of x^2");
    });

    it("derivative of sin(x)", () => {
      const res = translateNaturalLanguage("derivative of sin(x)");
      expect(res.formal).toBe("derivative of sin(x)");
    });

    it("derivative of e^x", () => {
      const res = translateNaturalLanguage("derivative of e^x");
      expect(res.formal).toBe("derivative of e^x");
    });

    it("derivative of ln(x)", () => {
      const res = translateNaturalLanguage("derivative of ln(x)");
      expect(res.formal).toBe("derivative of ln(x)");
    });
  });

  describe("derivada de X (ES)", () => {
    it("derivada de x^3", () => {
      const res = translateNaturalLanguage("derivada de x^3");
      expect(res.formal).toBe("derivative of x^3");
      expect(res.language).toBe("es");
    });

    it("derivada de x^2", () => {
      const res = translateNaturalLanguage("derivada de x^2");
      expect(res.formal).toBe("derivative of x^2");
    });

    it("derivada de sin(x)", () => {
      const res = translateNaturalLanguage("derivada de sin(x)");
      expect(res.formal).toBe("derivative of sin(x)");
    });

    it("derivada de e^x", () => {
      const res = translateNaturalLanguage("derivada de e^x");
      expect(res.formal).toBe("derivative of e^x");
    });

    it("derivada de ln(x)", () => {
      const res = translateNaturalLanguage("derivada de ln(x)");
      expect(res.formal).toBe("derivative of ln(x)");
    });
  });

  describe("derive X (EN)", () => {
    it("derive sin(x)", () => {
      const res = translateNaturalLanguage("derive sin(x)");
      expect(res.formal).toBe("derivative of sin(x)");
    });

    it("derive x^2 + 3x", () => {
      const res = translateNaturalLanguage("derive x^2 + 3x");
      expect(res.formal).toBe("derivative of x^2 + 3x");
    });
  });

  describe("diferencia X (ES)", () => {
    it("diferencia x^2 + 3x", () => {
      const res = translateNaturalLanguage("diferencia x^2 + 3x");
      expect(res.formal).toBe("derivative of x^2 + 3x");
    });
  });

  describe("second derivative", () => {
    it("second derivative of cos(x)", () => {
      const res = translateNaturalLanguage("second derivative of cos(x)");
      expect(res.formal).toBe("second derivative of cos(x)");
    });

    it("segunda derivada de cos(x)", () => {
      const res = translateNaturalLanguage("segunda derivada de cos(x)");
      expect(res.formal).toBe("second derivative of cos(x)");
    });

    it("second derivative of x^2 at x=3", () => {
      const res = translateNaturalLanguage("second derivative of x^2 at x=3");
      expect(res.formal).toBe("second derivative of x^2 at x=3");
    });

    it("segunda derivada de x^2 en x=3", () => {
      const res = translateNaturalLanguage("segunda derivada de x^2 en x=3");
      expect(res.formal).toBe("second derivative of x^2 at x=3");
    });
  });

  describe("what is the derivative ...?", () => {
    it("what is the derivative of e^x?", () => {
      const res = translateNaturalLanguage("what is the derivative of e^x?");
      expect(res.formal).toBe("derivative of e^x");
    });

    it("cual es la derivada de e^x?", () => {
      const res = translateNaturalLanguage("¿cuál es la derivada de e^x?");
      expect(res.formal).toBe("derivative of e^x");
    });

    it("calcula la derivada de x^4", () => {
      const res = translateNaturalLanguage("calcula la derivada de x^4");
      expect(res.formal).toBe("derivative of x^4");
    });

    it("find derivative of ln(x)", () => {
      const res = translateNaturalLanguage("find derivative of ln(x)");
      expect(res.formal).toBe("derivative of ln(x)");
    });

    it("encuentra la derivada de tan(x)", () => {
      const res = translateNaturalLanguage("encuentra la derivada de tan(x)");
      expect(res.formal).toBe("derivative of tan(x)");
    });
  });
});

describe("translateNaturalLanguage - Integrals EN & ES", () => {
  describe("integral of X", () => {
    it("integral of sin(x)", () => {
      const res = translateNaturalLanguage("integral of sin(x)");
      expect(res.formal).toBe("integrate sin(x) dx");
    });

    it("integral de sin(x)", () => {
      const res = translateNaturalLanguage("integral de sin(x)");
      expect(res.formal).toBe("integrate sin(x) dx");
    });

    it("integrate x^2 dx", () => {
      const res = translateNaturalLanguage("integrate x^2 dx");
      expect(res.formal).toBe("integrate x^2 dx");
    });

    it("integra x^2", () => {
      const res = translateNaturalLanguage("integra x^2");
      expect(res.formal).toBe("integrate x^2 dx");
    });

    it("antiderivative of cos(x)", () => {
      const res = translateNaturalLanguage("antiderivative of cos(x)");
      expect(res.formal).toBe("integrate cos(x) dx");
    });

    it("antiderivada de cos(x)", () => {
      const res = translateNaturalLanguage("antiderivada de cos(x)");
      expect(res.formal).toBe("integrate cos(x) dx");
    });
  });

  describe("definite integral from a to b", () => {
    it("integral of x^2 from 0 to pi", () => {
      const res = translateNaturalLanguage("integral of x^2 from 0 to pi");
      expect(res.formal).toBe("integrate x^2 dx from 0 to pi");
    });

    it("integral de x^2 de 0 a pi", () => {
      const res = translateNaturalLanguage("integral de x^2 de 0 a pi");
      expect(res.formal).toBe("integrate x^2 dx from 0 to pi");
    });

    it("integral de x^2 entre 0 y 1", () => {
      const res = translateNaturalLanguage("integral de x^2 entre 0 y 1");
      expect(res.formal).toBe("integrate x^2 dx from 0 to 1");
    });

    it("integrate sin(x) dx from 0 to pi", () => {
      const res = translateNaturalLanguage("integrate sin(x) dx from 0 to pi");
      expect(res.formal).toBe("integrate sin(x) dx from 0 to pi");
    });

    it("compute the integral of x^3 from 1 to 2", () => {
      const res = translateNaturalLanguage("compute the integral of x^3 from 1 to 2");
      expect(res.formal).toBe("integrate x^3 dx from 1 to 2");
    });

    it("cual es la integral de 2x de 0 a 5?", () => {
      const res = translateNaturalLanguage("¿cuál es la integral de 2x de 0 a 5?");
      expect(res.formal).toBe("integrate 2x dx from 0 to 5");
    });
  });
});

describe("translateNaturalLanguage - Limits EN & ES", () => {
  describe("limit of X as x approaches a", () => {
    it("limit of sin(x)/x as x approaches 0", () => {
      const res = translateNaturalLanguage("limit of sin(x)/x as x approaches 0");
      expect(res.formal).toBe("limit of sin(x)/x as x -> 0");
    });

    it("limite de sin(x)/x cuando x tiende a 0", () => {
      const res = translateNaturalLanguage("limite de sin(x)/x cuando x tiende a 0");
      expect(res.formal).toBe("limit of sin(x)/x as x -> 0");
    });

    it("limit of 1/x as x -> infinity", () => {
      const res = translateNaturalLanguage("limit of 1/x as x -> infinity");
      expect(res.formal).toBe("limit of 1/x as x -> infinity");
    });

    it("limite de 1/x cuando x tiende a infinito", () => {
      const res = translateNaturalLanguage("limite de 1/x cuando x tiende a infinito");
      expect(res.formal).toBe("limit of 1/x as x -> infinito");
    });

    it("lim (x^2-1)/(x-1) as x -> 1", () => {
      const res = translateNaturalLanguage("lim (x^2-1)/(x-1) as x -> 1");
      expect(res.formal).toBe("limit of (x^2-1)/(x-1) as x -> 1");
    });

    it("limite de x^2 si x tiende a 2", () => {
      const res = translateNaturalLanguage("limite de x^2 si x tiende a 2");
      expect(res.formal).toBe("limit of x^2 as x -> 2");
    });

    it("limit of e^x as x approaches 0", () => {
      const res = translateNaturalLanguage("limit of e^x as x approaches 0");
      expect(res.formal).toBe("limit of e^x as x -> 0");
    });

    it("limite de cos(x) cuando x tiende a 0", () => {
      const res = translateNaturalLanguage("limite de cos(x) cuando x tiende a 0");
      expect(res.formal).toBe("limit of cos(x) as x -> 0");
    });

    it("limit of x^3 as x approaches 2", () => {
      const res = translateNaturalLanguage("limit of x^3 as x approaches 2");
      expect(res.formal).toBe("limit of x^3 as x -> 2");
    });

    it("limite de 1/x^2 cuando x tiende a 0", () => {
      const res = translateNaturalLanguage("limite de 1/x^2 cuando x tiende a 0");
      expect(res.formal).toBe("limit of 1/x^2 as x -> 0");
    });
  });
});

describe("translateNaturalLanguage - Roots EN & ES", () => {
  describe("square root", () => {
    it("square root of 16", () => {
      const res = translateNaturalLanguage("square root of 16");
      expect(res.formal).toBe("sqrt(16)");
    });

    it("raiz cuadrada de 16", () => {
      const res = translateNaturalLanguage("raíz cuadrada de 16");
      expect(res.formal).toBe("sqrt(16)");
    });

    it("cuál es la raíz cuadrada de 64?", () => {
      const res = translateNaturalLanguage("¿cuál es la raíz cuadrada de 64?");
      expect(res.formal).toBe("sqrt(64)");
    });

    it("find square root of 81", () => {
      const res = translateNaturalLanguage("find square root of 81");
      expect(res.formal).toBe("sqrt(81)");
    });
  });

  describe("cube root", () => {
    it("cube root of 27", () => {
      const res = translateNaturalLanguage("cube root of 27");
      expect(res.formal).toBe("cbrt(27)");
    });

    it("raiz cubica de 27", () => {
      const res = translateNaturalLanguage("raíz cúbica de 27");
      expect(res.formal).toBe("cbrt(27)");
    });

    it("calcula la raíz cúbica de 125", () => {
      const res = translateNaturalLanguage("calcula la raíz cúbica de 125");
      expect(res.formal).toBe("cbrt(125)");
    });
  });
});

describe("translateNaturalLanguage - Trig & Hyperbolic Functions EN & ES", () => {
  describe("sine/cosine/tangent of X", () => {
    it("sine of pi/6", () => {
      const res = translateNaturalLanguage("sine of pi/6");
      expect(res.formal).toBe("sin pi/6");
    });

    it("seno de pi/6", () => {
      const res = translateNaturalLanguage("seno de pi/6");
      expect(res.formal).toBe("sin pi/6");
    });

    it("cosine of 0", () => {
      const res = translateNaturalLanguage("cosine of 0");
      expect(res.formal).toBe("cos 0");
    });

    it("coseno de 0", () => {
      const res = translateNaturalLanguage("coseno de 0");
      expect(res.formal).toBe("cos 0");
    });

    it("tangent of pi/4", () => {
      const res = translateNaturalLanguage("tangent of pi/4");
      expect(res.formal).toBe("tan pi/4");
    });

    it("tangente de pi/4", () => {
      const res = translateNaturalLanguage("tangente de pi/4");
      expect(res.formal).toBe("tan pi/4");
    });
  });

  describe("arcsine/arccosine/arctangent", () => {
    it("arcsine of 0.5", () => {
      const res = translateNaturalLanguage("arcsine of 0.5");
      expect(res.formal).toBe("asin 0.5");
    });

    it("arcoseno de 0.5", () => {
      const res = translateNaturalLanguage("arcoseno de 0.5");
      expect(res.formal).toBe("asin 0.5");
    });
  });

  describe("hyperbolic sine", () => {
    it("hyperbolic sine of x", () => {
      const res = translateNaturalLanguage("hyperbolic sine of x");
      expect(res.formal).toBe("sinh x");
    });

    it("seno hiperbolico de x", () => {
      const res = translateNaturalLanguage("seno hiperbolico de x");
      expect(res.formal).toBe("sinh x");
    });

    it("seno hiperbólico de x", () => {
      const res = translateNaturalLanguage("seno hiperbólico de x");
      expect(res.formal).toBe("sinh x");
    });
  });
});

describe("translateNaturalLanguage - Powers EN & ES", () => {
  describe("x squared / x al cuadrado", () => {
    it("x squared", () => {
      const res = translateNaturalLanguage("x squared");
      expect(res.formal).toBe("(x)^2");
    });

    it("x al cuadrado", () => {
      const res = translateNaturalLanguage("x al cuadrado");
      expect(res.formal).toBe("(x)^2");
    });
  });

  describe("x cubed / x al cubo", () => {
    it("x cubed", () => {
      const res = translateNaturalLanguage("x cubed");
      expect(res.formal).toBe("(x)^3");
    });

    it("x al cubo", () => {
      const res = translateNaturalLanguage("x al cubo");
      expect(res.formal).toBe("(x)^3");
    });
  });

  describe("X to the power of n / X elevado a n", () => {
    it("x to the power of 5", () => {
      const res = translateNaturalLanguage("x to the power of 5");
      expect(res.formal).toBe("(x)^(5)");
    });

    it("x elevado a 5", () => {
      const res = translateNaturalLanguage("x elevado a 5");
      expect(res.formal).toBe("(x)^(5)");
    });

    it("x elevado a la 4", () => {
      const res = translateNaturalLanguage("x elevado a la 4");
      expect(res.formal).toBe("(x)^(4)");
    });
  });

  describe("2 raised to 10 / 3 elevado a 3", () => {
    it("2 raised to 10", () => {
      const res = translateNaturalLanguage("2 raised to 10");
      expect(res.formal).toBe("(2)^(10)");
    });

    it("3 elevado a 3", () => {
      const res = translateNaturalLanguage("3 elevado a 3");
      expect(res.formal).toBe("(3)^(3)");
    });
  });
});

describe("translateNaturalLanguage - Arithmetic & Number Words EN & ES", () => {
  describe("a por b / a entre b", () => {
    it("two times three", () => {
      const res = translateNaturalLanguage("two times three");
      expect(res.formal).toBe("2 * 3");
    });

    it("dos por tres", () => {
      const res = translateNaturalLanguage("dos por tres");
      expect(res.formal).toBe("2 * 3");
    });

    it("10 divided by 2", () => {
      const res = translateNaturalLanguage("10 divided by 2");
      expect(res.formal).toBe("10 / 2");
    });

    it("10 entre 2", () => {
      const res = translateNaturalLanguage("10 entre 2");
      expect(res.formal).toBe("10 / 2");
    });

    it("10 dividido entre 2", () => {
      const res = translateNaturalLanguage("10 dividido entre 2");
      expect(res.formal).toBe("10 / 2");
    });

    it("10 over 2", () => {
      const res = translateNaturalLanguage("10 over 2");
      expect(res.formal).toBe("10 / 2");
    });
  });

  describe("a más b / a menos b", () => {
    it("five plus seven", () => {
      const res = translateNaturalLanguage("five plus seven");
      expect(res.formal).toBe("5 + 7");
    });

    it("cinco mas siete", () => {
      const res = translateNaturalLanguage("cinco más siete");
      expect(res.formal).toBe("5 + 7");
    });

    it("twelve minus four", () => {
      const res = translateNaturalLanguage("twelve minus four");
      expect(res.formal).toBe("12 - 4");
    });

    it("doce menos cuatro", () => {
      const res = translateNaturalLanguage("doce menos cuatro");
      expect(res.formal).toBe("12 - 4");
    });

    it("3 times 4", () => {
      const res = translateNaturalLanguage("3 times 4");
      expect(res.formal).toBe("3 * 4");
    });

    it("100 divided by 5", () => {
      const res = translateNaturalLanguage("100 divided by 5");
      expect(res.formal).toBe("100 / 5");
    });
  });

  describe("number words (mixed/standalone)", () => {
    it("zero", () => {
      const res = translateNaturalLanguage("zero");
      expect(res.formal).toBe("0");
    });

    it("one", () => {
      const res = translateNaturalLanguage("one");
      expect(res.formal).toBe("1");
    });

    it("dos", () => {
      const res = translateNaturalLanguage("dos");
      expect(res.formal).toBe("2");
    });

    it("tres", () => {
      const res = translateNaturalLanguage("tres");
      expect(res.formal).toBe("3");
    });

    it("cero", () => {
      const res = translateNaturalLanguage("cero");
      expect(res.formal).toBe("0");
    });

    it("diez", () => {
      const res = translateNaturalLanguage("diez");
      expect(res.formal).toBe("10");
    });

    it("veinte", () => {
      const res = translateNaturalLanguage("veinte");
      expect(res.formal).toBe("20");
    });

    it("treinta", () => {
      const res = translateNaturalLanguage("treinta");
      expect(res.formal).toBe("30");
    });

    it("cien", () => {
      const res = translateNaturalLanguage("cien");
      expect(res.formal).toBe("100");
    });

    it("cincuenta", () => {
      const res = translateNaturalLanguage("cincuenta");
      expect(res.formal).toBe("50");
    });

    it("cuarenta", () => {
      const res = translateNaturalLanguage("cuarenta");
      expect(res.formal).toBe("40");
    });
  });
});

describe("translateNaturalLanguage - Solve Equations EN & ES", () => {
  describe("solve X for x", () => {
    it("solve x^2 - 4 = 0 for x", () => {
      const res = translateNaturalLanguage("solve x^2 - 4 = 0 for x");
      expect(res.formal).toBe("solve x^2 - 4 = 0");
    });

    it("resuelve x^2 - 4 = 0 para x", () => {
      const res = translateNaturalLanguage("resuelve x^2 - 4 = 0 para x");
      expect(res.formal).toBe("solve x^2 - 4 = 0");
    });

    it("soluciona 2x + 1 = 5", () => {
      const res = translateNaturalLanguage("soluciona 2x + 1 = 5");
      expect(res.formal).toBe("solve 2x + 1 = 5");
    });

    it("solve sin(x) = 1/2", () => {
      const res = translateNaturalLanguage("solve sin(x) = 1/2");
      expect(res.formal).toBe("solve sin(x) = 1/2");
    });

    it("resuelve 3x = 9", () => {
      const res = translateNaturalLanguage("resuelve 3x = 9");
      expect(res.formal).toBe("solve 3x = 9");
    });

    it("solve x + 5 = 10 for x", () => {
      const res = translateNaturalLanguage("solve x + 5 = 10 for x");
      expect(res.formal).toBe("solve x + 5 = 10");
    });

    it("resuelve cos(x) = 0", () => {
      const res = translateNaturalLanguage("resuelve cos(x) = 0");
      expect(res.formal).toBe("solve cos(x) = 0");
    });

    it("solve 2^x = 8", () => {
      const res = translateNaturalLanguage("solve 2^x = 8");
      expect(res.formal).toBe("solve 2^x = 8");
    });

    it("soluciona x^2 = 9", () => {
      const res = translateNaturalLanguage("soluciona x^2 = 9");
      expect(res.formal).toBe("solve x^2 = 9");
    });

    it("solve x^2 + 2x + 1 = 0", () => {
      const res = translateNaturalLanguage("solve x^2 + 2x + 1 = 0");
      expect(res.formal).toBe("solve x^2 + 2x + 1 = 0");
    });
  });
});

describe("translateNaturalLanguage - Taylor Series EN & ES", () => {
  describe("taylor series of X around a up to order n", () => {
    it("taylor series of sin(x) around 0 up to order 7", () => {
      const res = translateNaturalLanguage("taylor series of sin(x) around 0 up to order 7");
      expect(res.formal).toBe("series sin(x) at x=0 to order 7");
    });

    it("serie de taylor de sin(x) alrededor de 0 hasta orden 7", () => {
      const res = translateNaturalLanguage("serie de taylor de sin(x) alrededor de 0 hasta orden 7");
      expect(res.formal).toBe("series sin(x) at x=0 to order 7");
    });

    it("taylor series of e^x at 0 to order 5", () => {
      const res = translateNaturalLanguage("taylor series of e^x at 0 to order 5");
      expect(res.formal).toBe("series e^x at x=0 to order 5");
    });

    it("serie de taylor de cos(x) en x=pi/4 orden 4", () => {
      const res = translateNaturalLanguage("serie de taylor de cos(x) en x=pi/4 orden 4");
      expect(res.formal).toBe("series cos(x) at x=pi/4 to order 4");
    });

    it("series of sin(x) to order 5", () => {
      const res = translateNaturalLanguage("series of sin(x) to order 5");
      expect(res.formal).toBe("series sin(x) to order 5");
    });

    it("serie de sin(x) hasta orden 3", () => {
      const res = translateNaturalLanguage("serie de sin(x) hasta orden 3");
      expect(res.formal).toBe("series sin(x) to order 3");
    });

    it("taylor series of ln(1+x) at 0 to order 4", () => {
      const res = translateNaturalLanguage("taylor series of ln(1+x) at 0 to order 4");
      expect(res.formal).toBe("series ln(1+x) at x=0 to order 4");
    });

    it("serie de taylor de tan(x) alrededor de 0 hasta orden 5", () => {
      const res = translateNaturalLanguage("serie de taylor de tan(x) alrededor de 0 hasta orden 5");
      expect(res.formal).toBe("series tan(x) at x=0 to order 5");
    });
  });
});

describe("translateNaturalLanguage - Plot / Grafica EN & ES", () => {
  describe("plot / grafica / graph X", () => {
    it("plot sin(x) from 0 to 2pi", () => {
      const res = translateNaturalLanguage("plot sin(x) from 0 to 2pi");
      expect(res.formal).toBe("plot sin(x) from 0 to 2pi");
    });

    it("grafica sin(x) de 0 a 2pi", () => {
      const res = translateNaturalLanguage("grafica sin(x) de 0 a 2pi");
      expect(res.formal).toBe("plot sin(x) from 0 to 2pi");
    });

    it("graph cos(x) from -pi to pi", () => {
      const res = translateNaturalLanguage("graph cos(x) from -pi to pi");
      expect(res.formal).toBe("plot cos(x) from -pi to pi");
    });

    it("grafica x^2", () => {
      const res = translateNaturalLanguage("grafica x^2");
      expect(res.formal).toBe("plot x^2");
    });

    it("plot x^3 - 6x", () => {
      const res = translateNaturalLanguage("plot x^3 - 6x");
      expect(res.formal).toBe("plot x^3 - 6x");
    });

    it("grafica e^x de 0 a 10", () => {
      const res = translateNaturalLanguage("gráfica e^x de 0 a 10");
      expect(res.formal).toBe("plot e^x from 0 to 10");
    });

    it("plot tan(x) from -1 to 1", () => {
      const res = translateNaturalLanguage("plot tan(x) from -1 to 1");
      expect(res.formal).toBe("plot tan(x) from -1 to 1");
    });

    it("grafica 2x + 1", () => {
      const res = translateNaturalLanguage("grafica 2x + 1");
      expect(res.formal).toBe("plot 2x + 1");
    });
  });
});

describe("translateNaturalLanguage - Degrees EN & ES", () => {
  describe("n degrees / n grados", () => {
    it("sin 30 degrees", () => {
      const res = translateNaturalLanguage("sin 30 degrees");
      expect(res.formal).toBe("sin 30°");
    });

    it("sen 30 grados", () => {
      const res = translateNaturalLanguage("sen 30 grados");
      expect(res.formal).toBe("sin 30°");
    });

    it("cos 45 deg", () => {
      const res = translateNaturalLanguage("cos 45 deg");
      expect(res.formal).toBe("cos 45°");
    });

    it("tan 60 grados", () => {
      const res = translateNaturalLanguage("tan 60 grados");
      expect(res.formal).toBe("tan 60°");
    });

    it("sin 90 degrees", () => {
      const res = translateNaturalLanguage("sin 90 degrees");
      expect(res.formal).toBe("sin 90°");
    });

    it("cos 180 grados", () => {
      const res = translateNaturalLanguage("cos 180 grados");
      expect(res.formal).toBe("cos 180°");
    });
  });
});

describe("translateNaturalLanguage - Definitions & Deletions EN & ES", () => {
  describe("define f(x) as X / define f(x) como X / let f(x) = X / sea f(x) = X", () => {
    it("define f(x) as x^2 + 1", () => {
      const res = translateNaturalLanguage("define f(x) as x^2 + 1");
      expect(res.formal).toBe("f(x) = x^2 + 1");
    });

    it("define f(x) como x^2 + 1", () => {
      const res = translateNaturalLanguage("define f(x) como x^2 + 1");
      expect(res.formal).toBe("f(x) = x^2 + 1");
    });

    it("let f(x) = x^2 + 1", () => {
      const res = translateNaturalLanguage("let f(x) = x^2 + 1");
      expect(res.formal).toBe("f(x) = x^2 + 1");
    });

    it("sea f(x) = x^2 + 1", () => {
      const res = translateNaturalLanguage("sea f(x) = x^2 + 1");
      expect(res.formal).toBe("f(x) = x^2 + 1");
    });
  });

  describe("delete f / borra f", () => {
    it("delete f", () => {
      const res = translateNaturalLanguage("delete f");
      expect(res.formal).toBe("delete f");
    });

    it("borra f", () => {
      const res = translateNaturalLanguage("borra f");
      expect(res.formal).toBe("delete f");
    });

    it("clear definitions", () => {
      const res = translateNaturalLanguage("clear definitions");
      expect(res.formal).toBe("clear definitions");
    });

    it("borrar definiciones", () => {
      const res = translateNaturalLanguage("borrar definiciones");
      expect(res.formal).toBe("clear definitions");
    });
  });
});

describe("translateNaturalLanguage - Word Problem Templates EN & ES", () => {
  describe("circle area", () => {
    it("area of a circle with radius 3", () => {
      const res = translateNaturalLanguage("area of a circle with radius 3");
      expect(res.formal).toBe("pi * (3)^2");
    });

    it("area de un círculo de radio 3", () => {
      const res = translateNaturalLanguage("área de un círculo de radio 3");
      expect(res.formal).toBe("pi * (3)^2");
    });
  });

  describe("circle circumference/perimeter", () => {
    it("circumference of a circle with radius 5", () => {
      const res = translateNaturalLanguage("circumference of a circle with radius 5");
      expect(res.formal).toBe("2 * pi * 5");
    });

    it("perímetro de un círculo de radio 5", () => {
      const res = translateNaturalLanguage("perímetro de un círculo de radio 5");
      expect(res.formal).toBe("2 * pi * 5");
    });

    it("perimetro de un circulo de radio 5", () => {
      const res = translateNaturalLanguage("perimetro de un circulo de radio 5");
      expect(res.formal).toBe("2 * pi * 5");
    });
  });

  describe("sphere volume", () => {
    it("volume of a sphere with radius 2", () => {
      const res = translateNaturalLanguage("volume of a sphere with radius 2");
      expect(res.formal).toBe("(4/3) * pi * (2)^3");
    });

    it("volumen de una esfera de radio 2", () => {
      const res = translateNaturalLanguage("volumen de una esfera de radio 2");
      expect(res.formal).toBe("(4/3) * pi * (2)^3");
    });
  });

  describe("sphere area", () => {
    it("surface area of a sphere with radius 4", () => {
      const res = translateNaturalLanguage("surface area of a sphere with radius 4");
      expect(res.formal).toBe("4 * pi * (4)^2");
    });

    it("area de una esfera de radio 4", () => {
      const res = translateNaturalLanguage("área de una esfera de radio 4");
      expect(res.formal).toBe("4 * pi * (4)^2");
    });
  });

  describe("distance between points", () => {
    it("distance from (1,2) to (4,6)", () => {
      const res = translateNaturalLanguage("distance from (1,2) to (4,6)");
      expect(res.formal).toBe("distance (1, 2) to (4, 6)");
    });

    it("distancia entre (1,2) y (4,6)", () => {
      const res = translateNaturalLanguage("distancia entre (1,2) y (4,6)");
      expect(res.formal).toBe("distance (1, 2) to (4, 6)");
    });
  });

  describe("midpoint", () => {
    it("midpoint of (1,2) and (4,6)", () => {
      const res = translateNaturalLanguage("midpoint of (1,2) and (4,6)");
      expect(res.formal).toBe("midpoint (1, 2) to (4, 6)");
    });

    it("punto medio entre (1,2) y (4,6)", () => {
      const res = translateNaturalLanguage("punto medio entre (1,2) y (4,6)");
      expect(res.formal).toBe("midpoint (1, 2) to (4, 6)");
    });
  });

  describe("slope", () => {
    it("slope of line through (1,2) and (3,6)", () => {
      const res = translateNaturalLanguage("slope of line through (1,2) and (3,6)");
      expect(res.formal).toBe("slope through (1, 2) and (3, 6)");
    });

    it("pendiente de la recta que pasa por (1,2) y (3,6)", () => {
      const res = translateNaturalLanguage("pendiente de la recta que pasa por (1,2) y (3,6)");
      expect(res.formal).toBe("slope through (1, 2) and (3, 6)");
    });
  });

  describe("line through two points", () => {
    it("line through (1,2) and (3,6)", () => {
      const res = translateNaturalLanguage("line through (1,2) and (3,6)");
      expect(res.formal).toBe("line through (1, 2) and (3, 6)");
    });

    it("recta que pasa por (1,2) y (3,6)", () => {
      const res = translateNaturalLanguage("recta que pasa por (1,2) y (3,6)");
      expect(res.formal).toBe("line through (1, 2) and (3, 6)");
    });
  });

  describe("triangle area", () => {
    it("area of a triangle with base 4 and height 5", () => {
      const res = translateNaturalLanguage("area of a triangle with base 4 and height 5");
      expect(res.formal).toBe("(1/2) * 4 * 5");
    });

    it("área de un triángulo de base 4 y altura 5", () => {
      const res = translateNaturalLanguage("área de un triángulo de base 4 y altura 5");
      expect(res.formal).toBe("(1/2) * 4 * 5");
    });
  });

  describe("rectangle area", () => {
    it("area of a rectangle with base 4 and height 5", () => {
      const res = translateNaturalLanguage("area of a rectangle with base 4 and height 5");
      expect(res.formal).toBe("4 * 5");
    });

    it("área de un rectángulo de base 4 y altura 5", () => {
      const res = translateNaturalLanguage("área de un rectángulo de base 4 y altura 5");
      expect(res.formal).toBe("4 * 5");
    });
  });
});

describe("translateNaturalLanguage - Conics Descriptive EN & ES", () => {
  describe("circle centered at (0,0) with radius 5", () => {
    it("circle centered at (0,0) with radius 5", () => {
      const res = translateNaturalLanguage("circle centered at (0,0) with radius 5");
      expect(res.formal).toBe("circle center (0, 0), radius 5");
    });

    it("círculo con centro (0,0) y radio 5", () => {
      const res = translateNaturalLanguage("círculo con centro (0,0) y radio 5");
      expect(res.formal).toBe("circle center (0, 0), radius 5");
    });
  });

  describe("ellipse with center (0,0), a=5, b=3", () => {
    it("ellipse with center (0,0), a=5, b=3", () => {
      const res = translateNaturalLanguage("ellipse with center (0,0), a=5, b=3");
      expect(res.formal).toBe("ellipse center (0, 0), a=5, b=3");
    });

    it("elipse con centro (0,0), a=5, b=3", () => {
      const res = translateNaturalLanguage("elipse con centro (0,0), a=5, b=3");
      expect(res.formal).toBe("ellipse center (0, 0), a=5, b=3");
    });
  });

  describe("parabola with vertex (0,0) and focus (0,2)", () => {
    it("parabola with vertex (0,0) and focus (0,2)", () => {
      const res = translateNaturalLanguage("parabola with vertex (0,0) and focus (0,2)");
      expect(res.formal).toBe("parabola vertex (0, 0), focus (0, 2)");
    });

    it("parábola con vertice (0,0) y foco (0,2)", () => {
      const res = translateNaturalLanguage("parábola con vértice (0,0) y foco (0,2)");
      expect(res.formal).toBe("parabola vertex (0, 0), focus (0, 2)");
    });
  });

  describe("hyperbola center (0,0), a=3, b=4", () => {
    it("hyperbola center (0,0), a=3, b=4", () => {
      const res = translateNaturalLanguage("hyperbola center (0,0), a=3, b=4");
      expect(res.formal).toBe("hyperbola center (0, 0), a=3, b=4");
    });

    it("hiperbola con centro (0,0), a=3, b=4", () => {
      const res = translateNaturalLanguage("hipérbola con centro (0,0), a=3, b=4");
      expect(res.formal).toBe("hyperbola center (0, 0), a=3, b=4");
    });
  });
});

describe("translateNaturalLanguage - Ambiguities & Alternatives", () => {
  describe("sin 30: radians vs degrees", () => {
    it("offers degree alternative for sin 30", () => {
      const res = translateNaturalLanguage("sin 30");
      expect(res.formal).toBe("sin 30");
      expect(res.alternatives).toHaveLength(1);
      expect(res.alternatives[0].query).toBe("sin(30°)");
    });

    it("offers degree alternative for cos 45", () => {
      const res = translateNaturalLanguage("cos 45");
      expect(res.formal).toBe("cos 45");
      expect(res.alternatives).toHaveLength(1);
      expect(res.alternatives[0].query).toBe("cos(45°)");
    });
  });

  describe("log 100: log10 vs ln", () => {
    it("offers natural log alternative for log 100", () => {
      const res = translateNaturalLanguage("log 100");
      expect(res.formal).toBe("log 100");
      expect(res.alternatives).toHaveLength(1);
      expect(res.alternatives[0].query).toBe("ln(100)");
    });

    it("offers natural log alternative for log(50)", () => {
      const res = translateNaturalLanguage("log(50)");
      expect(res.formal).toBe("log(50)");
      expect(res.alternatives).toHaveLength(1);
      expect(res.alternatives[0].query).toBe("ln(50)");
    });
  });
});

describe("translateNaturalLanguage - Unparsed / Fallback", () => {
  describe("empty / whitespace", () => {
    it("handles empty query", () => {
      const res = translateNaturalLanguage("");
      expect(res.formal).toBe("");
      expect(res.changed).toBe(false);
    });

    it("handles whitespace query", () => {
      const res = translateNaturalLanguage("   ");
      expect(res.formal).toBe("");
      expect(res.changed).toBe(false);
    });
  });

  describe("non-math questions return unparsed", () => {
    it("returns unparsed for non-math English question", () => {
      const res = translateNaturalLanguage("what is the speed of gravity?");
      expect(res.unparsed).toBe("what is the speed of gravity?");
      expect(res.suggestions).toBeDefined();
      expect(res.suggestions!.length).toBeGreaterThan(0);
    });

    it("returns unparsed for non-math Spanish question", () => {
      const res = translateNaturalLanguage("explicame como funciona la relatividad");
      expect(res.unparsed).toBe("explicame como funciona la relatividad");
      expect(res.suggestions).toBeDefined();
    });

    it("returns unparsed for general text", () => {
      const res = translateNaturalLanguage("tell me a secret");
      expect(res.unparsed).toBe("tell me a secret");
      expect(res.suggestions).toBeDefined();
    });

    it("returns unparsed for celestial question", () => {
      const res = translateNaturalLanguage("how many stars in the sky");
      expect(res.unparsed).toBe("how many stars in the sky");
      expect(res.suggestions).toBeDefined();
    });
  });
});