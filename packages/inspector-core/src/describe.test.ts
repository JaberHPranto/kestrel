import { beforeEach, describe, expect, it } from "vitest";
import { describeElement, selectorFor, toPascalCase } from "./describe";

describe("toPascalCase", () => {
  it("turns slot names into component names", () => {
    expect(toPascalCase("card")).toBe("Card");
    expect(toPascalCase("card-header")).toBe("CardHeader");
    expect(toPascalCase("dropdown_menu item")).toBe("DropdownMenuItem");
  });
});

describe("describeElement", () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <main id="app">
        <section>
          <div data-slot="card" class="rounded-xl border p-6"><h3>Pro</h3></div>
          <div class="grid gap-8"><p>One</p><p>Two</p></div>
        </section>
      </main>`;
  });

  it("names shadcn primitives from data-slot", () => {
    const card = document.querySelector("[data-slot=card]") as Element;
    const info = describeElement(card);
    expect(info.label).toBe("Card");
    expect(info.slot).toBe("card");
    expect(info.classes).toEqual(["rounded-xl", "border", "p-6"]);
  });

  it("falls back to the tag name", () => {
    expect(describeElement(document.querySelector("h3") as Element).label).toBe(
      "h3"
    );
  });

  it("builds a selector that stops at the nearest id", () => {
    const second = document.querySelectorAll("p")[1] as Element;
    expect(selectorFor(second)).toBe(
      "main#app > section > div:nth-of-type(2) > p:nth-of-type(2)"
    );
  });

  it("prefers data-slot over position", () => {
    const title = document.querySelector("h3") as Element;
    expect(selectorFor(title)).toBe(
      "main#app > section > div[data-slot=card] > h3"
    );
  });

  it("adds a position when sibling cards share a slot", () => {
    document.body.innerHTML = `
      <section>
        <div data-slot="card"><span>Free</span></div>
        <div data-slot="card"><span>Pro</span></div>
      </section>`;
    const pro = document.querySelectorAll("span")[1] as Element;
    const selector = selectorFor(pro);
    expect(selector).toBe(
      "section > div[data-slot=card]:nth-of-type(2) > span"
    );
    expect(document.querySelector(selector)).toBe(pro);
  });
});
