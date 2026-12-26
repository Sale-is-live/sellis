import { describe, expect, it } from "vitest";
import { lookFrom, tintFrom } from "../src/drop3d.js";

describe("a colour of its own for one thing he wears", () => {
  it("reads the text from a script tag and the object from code", () => {
    expect(Object.keys(tintFrom("scarf:9edbbf,crown:#e6c98a"))).toEqual(["scarf", "crown"]);
    expect(tintFrom({ scarf: "#ffffff" }).scarf.main).toEqual([1, 1, 1]);
  });
  it("leaves out what is not a thing and a colour", () => {
    expect(tintFrom("scarf:red,<b>:000000,crown")).toEqual({});
    expect(lookFrom("mint", "scarf").tint).toEqual({});
  });
});
