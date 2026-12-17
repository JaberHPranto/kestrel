import { describe, expect, it } from "vitest";
import { searchClasses } from "./search";

const names = [
  "p-6",
  "p-px",
  "px-4",
  "pb-2",
  "bg-primary",
  "bg-red-500",
  "text-primary",
  "top-6",
];

describe("searchClasses", () => {
  it("puts prefix matches first, shortest first", () => {
    expect(searchClasses(names, "p-", new Set())).toEqual([
      "p-6",
      "p-px",
      "top-6",
    ]);
  });

  it("adds substring matches after prefix matches", () => {
    expect(searchClasses(names, "primary", new Set())).toEqual([
      "bg-primary",
      "text-primary",
    ]);
  });

  it("keeps a variant prefix", () => {
    expect(searchClasses(names, "hover:bg-p", new Set())).toEqual([
      "hover:bg-primary",
    ]);
  });

  it("skips classes already applied", () => {
    expect(searchClasses(names, "bg-", new Set(["bg-primary"]))).toEqual([
      "bg-red-500",
    ]);
  });

  it("returns nothing for an empty query or a bare variant", () => {
    expect(searchClasses(names, " ", new Set())).toEqual([]);
    expect(searchClasses(names, "md:", new Set())).toEqual([]);
  });
});
