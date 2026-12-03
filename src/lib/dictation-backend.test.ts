import { describe, expect, it } from "vitest";
import { isTauriRuntime, preferNativeDictation } from "./dictation-backend";

describe("dictation backend", () => {
  it("does not use native macOS dictation in Node/test", () => {
    expect(isTauriRuntime()).toBe(false);
    expect(preferNativeDictation()).toBe(false);
  });
});
