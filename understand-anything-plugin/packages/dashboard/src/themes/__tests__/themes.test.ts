import { describe, it, expect } from "vitest";
import { hexToRgb } from "../theme-engine";
import { getPreset, getAccent, PRESETS } from "../presets";
import { DEFAULT_THEME_CONFIG } from "../types";

// ---------------------------------------------------------------------------
// hexToRgb
// ---------------------------------------------------------------------------
describe("hexToRgb", () => {
  it("converts #000000 to 0, 0, 0", () => {
    expect(hexToRgb("#000000")).toBe("0, 0, 0");
  });

  it("converts #ffffff to 255, 255, 255", () => {
    expect(hexToRgb("#ffffff")).toBe("255, 255, 255");
  });

  it("converts a typical accent color #d4a574", () => {
    expect(hexToRgb("#d4a574")).toBe("212, 165, 116");
  });

  it("handles hex without # prefix", () => {
    expect(hexToRgb("ff0000")).toBe("255, 0, 0");
  });

  it("converts #00ff00 to 0, 255, 0", () => {
    expect(hexToRgb("#00ff00")).toBe("0, 255, 0");
  });

  it("converts #0000ff to 0, 0, 255", () => {
    expect(hexToRgb("#0000ff")).toBe("0, 0, 255");
  });
});

// ---------------------------------------------------------------------------
// PRESETS
// ---------------------------------------------------------------------------
describe("PRESETS", () => {
  it("contains at least 5 presets", () => {
    expect(PRESETS.length).toBeGreaterThanOrEqual(5);
  });

  it("each preset has required fields", () => {
    for (const preset of PRESETS) {
      expect(preset.id).toBeTruthy();
      expect(preset.name).toBeTruthy();
      expect(typeof preset.isDark).toBe("boolean");
      expect(preset.accentSwatches.length).toBeGreaterThan(0);
      expect(preset.defaultAccentId).toBeTruthy();
      expect(preset.colors).toBeDefined();
    }
  });

  it("includes both dark and light presets", () => {
    const darkCount = PRESETS.filter((p) => p.isDark).length;
    const lightCount = PRESETS.filter((p) => !p.isDark).length;
    expect(darkCount).toBeGreaterThan(0);
    expect(lightCount).toBeGreaterThan(0);
  });

  it("each preset has the standard node color keys", () => {
    const expectedKeys = [
      "root",
      "surface",
      "elevated",
      "panel",
      "text-primary",
      "text-secondary",
      "text-muted",
      "node-file",
      "node-function",
      "node-class",
    ];
    for (const preset of PRESETS) {
      for (const key of expectedKeys) {
        expect(preset.colors).toHaveProperty(key);
      }
    }
  });

  it("each preset's defaultAccentId exists in its swatches", () => {
    for (const preset of PRESETS) {
      const found = preset.accentSwatches.some((s) => s.id === preset.defaultAccentId);
      expect(found).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// getPreset
// ---------------------------------------------------------------------------
describe("getPreset", () => {
  it("returns the correct preset by id", () => {
    const preset = getPreset("dark-gold");
    expect(preset.id).toBe("dark-gold");
    expect(preset.name).toBe("Dark Gold");
  });

  it("returns the first preset as fallback for unknown id", () => {
    const preset = getPreset("nonexistent");
    expect(preset).toBe(PRESETS[0]);
  });

  it("finds each defined preset", () => {
    for (const p of PRESETS) {
      expect(getPreset(p.id).id).toBe(p.id);
    }
  });
});

// ---------------------------------------------------------------------------
// getAccent
// ---------------------------------------------------------------------------
describe("getAccent", () => {
  it("returns the matching accent swatch", () => {
    const preset = getPreset("dark-gold");
    const accent = getAccent(preset, "ocean");
    expect(accent.id).toBe("ocean");
    expect(accent.name).toBe("Ocean");
  });

  it("falls back to defaultAccentId when accentId is unknown", () => {
    const preset = getPreset("dark-gold");
    const accent = getAccent(preset, "nonexistent");
    expect(accent.id).toBe(preset.defaultAccentId);
  });

  it("returns first swatch if defaultAccentId is also missing", () => {
    const fakePreset = {
      ...getPreset("dark-gold"),
      defaultAccentId: "also-nonexistent",
    };
    const accent = getAccent(fakePreset, "nope");
    expect(accent).toBe(fakePreset.accentSwatches[0]);
  });

  it("each accent swatch has accent, accentDim, and accentBright", () => {
    for (const preset of PRESETS) {
      for (const swatch of preset.accentSwatches) {
        expect(swatch.accent).toMatch(/^#[0-9a-f]{6}$/i);
        expect(swatch.accentDim).toMatch(/^#[0-9a-f]{6}$/i);
        expect(swatch.accentBright).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// DEFAULT_THEME_CONFIG
// ---------------------------------------------------------------------------
describe("DEFAULT_THEME_CONFIG", () => {
  it("has the expected default values", () => {
    expect(DEFAULT_THEME_CONFIG.presetId).toBe("dark-gold");
    expect(DEFAULT_THEME_CONFIG.accentId).toBe("gold");
  });

  it("resolves to a valid preset", () => {
    const preset = getPreset(DEFAULT_THEME_CONFIG.presetId);
    expect(preset.id).toBe("dark-gold");
  });

  it("resolves to a valid accent in the default preset", () => {
    const preset = getPreset(DEFAULT_THEME_CONFIG.presetId);
    const accent = getAccent(preset, DEFAULT_THEME_CONFIG.accentId);
    expect(accent.id).toBe("gold");
  });
});
