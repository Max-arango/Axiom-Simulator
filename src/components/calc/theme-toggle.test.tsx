// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ThemeToggle } from "@/components/auth/theme-toggle";
import { useLang } from "@/components/landing/use-lang";

function LangHarness() {
  const { lang, setLang } = useLang();
  return (
    <>
      <button
        type="button"
        onClick={() => setLang(lang === "en" ? "es" : "en")}
      >
        switch-lang
      </button>
      <ThemeToggle />
    </>
  );
}

describe("ThemeToggle labels", () => {
  beforeEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it("uses English labels by default and Spanish labels after switching language", () => {
    render(<LangHarness />);

    const english = screen.getByRole("button", {
      name: "Toggle light or dark theme",
    });
    expect(english.getAttribute("title")).toBe("Toggle theme");

    fireEvent.click(screen.getByRole("button", { name: "switch-lang" }));

    const spanish = screen.getByRole("button", {
      name: "Cambiar tema claro u oscuro",
    });
    expect(spanish.getAttribute("title")).toBe("Cambiar tema");
  });
});
