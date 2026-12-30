import { describe, expect, it } from "vitest";
import { fitted } from "@/services/photo";

describe("a cover from the device", () => {
  it("is made smaller without changing its shape", () => {
    expect(fitted(3024, 4032)).toEqual({ width: 405, height: 540 });
    expect(fitted(1920, 1080)).toEqual({ width: 540, height: 304 });
  });
  it("is never made bigger", () => expect(fitted(100, 150)).toEqual({ width: 100, height: 150 }));
});
