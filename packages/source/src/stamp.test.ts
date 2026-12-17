import { describe, expect, it } from "vitest";
import { stampSource } from "./stamp";

const root = "/app";
const file = "/app/src/routes/sign-in.tsx";

const stamp = (code: string, options = {}) =>
  stampSource(code, file, { root, ...options })?.code ?? null;

describe("stampSource", () => {
  it("stamps DOM elements with file, line and column", () => {
    const code =
      'export const A = () => (\n  <main>\n    <p className="x">Hi</p>\n  </main>\n);';
    const out = stamp(code);
    expect(out).toContain(
      '<main data-kestrel-src="src/routes/sign-in.tsx:2:3">'
    );
    expect(out).toContain(
      '<p data-kestrel-src="src/routes/sign-in.tsx:3:5" className="x">'
    );
  });

  it("stamps component call sites before spread props", () => {
    const out = stamp(
      "const A = () => <Button variant='x' {...rest}>Go</Button>;"
    );
    expect(out).toContain(
      `<Button data-kestrel-src="src/routes/sign-in.tsx:1:17" variant='x' {...rest}>`
    );
  });

  it("can leave components alone", () => {
    const out = stamp("const A = () => <div><Button /></div>;", {
      components: false,
    });
    expect(out).toContain("<div data-kestrel-src");
    expect(out).toContain("<Button />");
  });

  it("stamps motion.div but not fragments", () => {
    const out = stamp(
      "const A = () => <><React.Fragment><motion.div /></React.Fragment></>;",
      { components: false }
    );
    expect(out).toContain("<motion.div data-kestrel-src=");
    expect(out).toContain("<React.Fragment>");
    expect(out).toContain("<>");
  });

  it("keeps type arguments intact", () => {
    const out = stamp("const A = () => <Select<string> value='a' />;");
    expect(out).toContain('<Select<string> data-kestrel-src="');
  });

  it("doesn't stamp twice", () => {
    const once = stamp("const A = () => <div />;") ?? "";
    expect(stampSource(once, file, { root })).toBeNull();
  });

  it("skips files without JSX", () => {
    expect(stampSource("const a = 1;", file, { root })).toBeNull();
    expect(
      stampSource("const a = <T,>(x: T) => x;", "/app/src/util.ts", { root })
    ).toBeNull();
  });

  it("returns a source map for the change", () => {
    const result = stampSource("const A = () => <div />;", file, { root });
    expect(result?.map.mappings.length).toBeGreaterThan(0);
  });
});
