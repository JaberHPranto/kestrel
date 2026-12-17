import { describe, expect, it } from "vitest";
import { elementToJsx } from "./jsx";

const jsx = (html: string) => {
  document.body.innerHTML = html;
  return elementToJsx(document.body.firstElementChild as Element);
};

describe("elementToJsx", () => {
  it("renames class and for, and keeps text inline", () => {
    expect(jsx('<label class="text-sm" for="email">Email</label>')).toBe(
      '<label className="text-sm" htmlFor="email">Email</label>'
    );
  });

  it("nests children with indentation and self-closes void tags", () => {
    expect(
      jsx('<div class="card">\n  <img src="a.png" alt="">\n  <p>Hi</p>\n</div>')
    ).toBe(
      [
        '<div className="card">',
        '  <img src="a.png" alt="" />',
        "  <p>Hi</p>",
        "</div>",
      ].join("\n")
    );
  });

  it("turns inline styles into objects", () => {
    expect(
      jsx(
        '<span style="margin-top: 4px; --gap: 2px; background-color:red">x</span>'
      )
    ).toBe(
      '<span style={{ marginTop: "4px", "--gap": "2px", backgroundColor: "red" }}>x</span>'
    );
  });

  it("writes boolean attributes bare and drops handlers", () => {
    expect(
      jsx('<button disabled="" onclick="go()" tabindex="0">Go</button>')
    ).toBe('<button disabled tabIndex="0">Go</button>');
  });

  it("camel-cases SVG attributes and keeps SVG tag case", () => {
    const out = jsx(
      '<svg viewBox="0 0 24 24" fill="none"><path stroke-width="2" stroke-linecap="round" d="M1 1"/><linearGradient id="g"/></svg>'
    );
    expect(out).toContain('<svg viewBox="0 0 24 24" fill="none">');
    expect(out).toContain(
      '<path strokeWidth="2" strokeLinecap="round" d="M1 1" />'
    );
    expect(out).toContain('<linearGradient id="g" />');
  });

  it("escapes braces in text and drops scripts and Kestrel stamps", () => {
    expect(
      jsx('<p data-kestrel-src="a.tsx:1:1">a {b}<script>x()</script></p>')
    ).toBe('<p>{"a {b}"}</p>');
  });

  it("keeps quotes in attribute values valid", () => {
    expect(jsx("<a title='Say \"hi\"'>x</a>")).toBe(
      '<a title={"Say \\"hi\\""}>x</a>'
    );
  });
});
