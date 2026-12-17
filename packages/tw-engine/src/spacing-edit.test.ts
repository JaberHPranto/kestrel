import { describe, expect, it } from "vitest";
import { setSpacingSide, spacingRule } from "./spacing-edit";

describe("setSpacingSide", () => {
  it("adds a class when the element has none", () => {
    expect(setSpacingSide(["flex"], "padding", "top", 24)).toEqual({
      classes: ["flex", "pt-6"],
      className: "pt-6",
    });
  });

  it("splits a shorthand when one side changes", () => {
    const { classes } = setSpacingSide(["p-4", "flex"], "padding", "top", 24);
    expect(classes).toEqual(["px-4", "pt-6", "pb-4", "flex"]);
  });

  it("joins sides back into a shorthand when they match again", () => {
    const { classes } = setSpacingSide(
      ["px-4", "pb-4", "pt-6"],
      "padding",
      "top",
      16
    );
    expect(classes).toEqual(["p-4"]);
  });

  it("keeps axis shorthands when they still apply", () => {
    const { classes } = setSpacingSide(["px-4", "py-2"], "padding", "left", 8);
    expect(classes).toEqual(["py-2", "pr-4", "pl-2"]);
  });

  it("handles margin and leaves padding alone", () => {
    const { classes } = setSpacingSide(["p-4", "m-2"], "margin", "bottom", 16);
    expect(classes).toEqual(["p-4", "mx-2", "mt-2", "mb-4"]);
  });

  it("writes negative margins", () => {
    const { classes, className } = setSpacingSide([], "margin", "top", -8);
    expect(classes).toEqual(["-mt-2"]);
    expect(className).toBe("-mt-2");
  });

  it("uses an arbitrary value off the scale", () => {
    expect(setSpacingSide([], "padding", "left", 13).className).toBe(
      "pl-[13px]"
    );
  });

  it("does not touch classes with variants", () => {
    const { classes } = setSpacingSide(["md:p-8", "p-4"], "padding", "top", 8);
    expect(classes).toContain("md:p-8");
    expect(classes).toContain("pt-2");
  });

  it("lets an explicit side beat a shorthand regardless of class order", () => {
    const { classes } = setSpacingSide(["pt-8", "p-4"], "padding", "right", 8);
    expect(classes).toEqual(["pt-8", "pr-2", "pb-4", "pl-4"]);
  });
});

describe("spacingRule", () => {
  it("builds a rule for a scale class", () => {
    expect(spacingRule("pt-6")).toBe(".pt-6{padding-top:24px !important}");
  });

  it("escapes arbitrary values and decimals", () => {
    expect(spacingRule("pl-[13px]")).toBe(
      ".pl-\\[13px\\]{padding-left:13px !important}"
    );
    expect(spacingRule("pt-0.5")).toBe(".pt-0\\.5{padding-top:2px !important}");
  });

  it("covers axis shorthands and negatives", () => {
    expect(spacingRule("px-4")).toBe(
      ".px-4{padding-left:16px !important;padding-right:16px !important}"
    );
    expect(spacingRule("-mt-2")).toBe(".-mt-2{margin-top:-8px !important}");
  });

  it("returns null for anything else", () => {
    expect(spacingRule("flex")).toBeNull();
    expect(spacingRule("md:p-4")).toBeNull();
  });
});
