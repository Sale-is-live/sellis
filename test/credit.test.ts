import { describe, expect, it } from "vitest";
import { creditColour, solidColour } from "../src/credit.js";

describe("the small line at the end of the page", () => {
  it("keeps the page's own colour when it is readable", () => {
    expect(creditColour("rgb(20, 20, 20)", "rgb(255, 255, 255)")).toBeNull();
    expect(creditColour("rgb(235, 235, 235)", "rgb(10, 10, 10)")).toBeNull();
  });
  it("turns light on a dark page and dark on a light one when the page's colour would not be readable", () => {
    expect(creditColour("rgb(0, 0, 0)", "rgb(0, 0, 0)")).toBe("#ffffff");
    expect(creditColour("rgb(40, 40, 40)", "rgb(17, 17, 17)")).toBe("#ffffff");
    expect(creditColour("rgb(255, 255, 255)", "rgb(250, 250, 250)")).toBe("#1b1b1b");
  });
  it("changes nothing when the page sets no background", () => {
    expect(creditColour("rgb(0, 0, 0)", null)).toBeNull();
    expect(solidColour("rgba(0, 0, 0, 0)")).toBeNull();
  });
});
