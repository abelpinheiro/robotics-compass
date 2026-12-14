import katex from "katex";
import { describe, expect, it } from "vitest";
import rehypeKatexHtml, { splitOuterSpan } from "./rehype-katex-html.mjs";

type Node = {
  type: string;
  name?: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  attributes?: { name: string; value: unknown }[];
  children?: Node[];
};

const text = (value: string): Node => ({ type: "text", value });
const el = (tagName: string, className: string[], children: Node[]): Node => ({
  type: "element",
  tagName,
  properties: { className },
  children,
});
// what remark-math v6 + remark-rehype produce
const inlineMath = (tex: string) => el("code", ["language-math", "math-inline"], [text(tex)]);
const displayMath = (tex: string) =>
  el("pre", [], [el("code", ["language-math", "math-display"], [text(tex)])]);

function run(tree: Node, file?: { message: (reason: string) => void }) {
  (rehypeKatexHtml() as unknown as (t: Node, f?: unknown) => void)(tree, file);
  return tree;
}

function attr(node: Node, name: string) {
  return node.attributes?.find((a) => a.name === name)?.value;
}

function innerHtml(node: Node): string {
  const value = attr(node, "dangerouslySetInnerHTML") as {
    data: { estree: { body: { expression: { properties: { value: { value: string } }[] } }[] } };
  };
  return value.data.estree.body[0].expression.properties[0].value.value;
}

/** The HTML the replacement element renders to: its own span + inner HTML. */
function outerHtml(node: Node) {
  return `<span class="${attr(node, "className")}">${innerHtml(node)}</span>`;
}

describe("rehype-katex-html", () => {
  it("renders inline math to one span with the same markup as KaTeX", () => {
    const tex = "\\tau = M(q)\\ddot q";
    const tree = run({ type: "root", children: [el("p", [], [text("so "), inlineMath(tex)])] });
    const math = tree.children![0].children![1];
    expect(math.type).toBe("mdxJsxTextElement");
    expect(math.name).toBe("span");
    expect(math.children).toEqual([]);
    expect(attr(math, "className")).toBe("katex");
    expect(attr(math, "data-tex")).toBe(tex);
    expect(outerHtml(math)).toBe(katex.renderToString(tex, { throwOnError: true }));
  });

  it("replaces the <pre> of display math with a katex-display span", () => {
    const tex = "\\begin{aligned} a &= b \\\\ c &= d \\end{aligned}";
    const tree = run({ type: "root", children: [displayMath(tex)] });
    const math = tree.children![0];
    expect(math.type).toBe("mdxJsxFlowElement");
    expect(attr(math, "className")).toBe("katex-display");
    expect(outerHtml(math)).toBe(katex.renderToString(tex, { displayMode: true, throwOnError: true }));
  });

  it("finds math nested anywhere and leaves other nodes alone", () => {
    const code = el("pre", [], [el("code", ["language-ts"], [text("const x = 1")])]);
    const tree = run({
      type: "root",
      children: [code, el("ul", [], [el("li", [], [el("strong", [], [inlineMath("x^2")])])])],
    });
    expect(tree.children![0]).toBe(code);
    const strong = tree.children![1].children![0].children![0];
    expect(attr(strong.children![0], "data-tex")).toBe("x^2");
  });

  it("reports bad TeX and still renders KaTeX's inline error", () => {
    const messages: string[] = [];
    const tree = run(
      { type: "root", children: [el("p", [], [inlineMath("\\frac{1}")])] },
      { message: (reason) => messages.push(reason) },
    );
    expect(messages).toHaveLength(1);
    const math = tree.children![0].children![0];
    expect(innerHtml(math)).toContain("katex-error");
  });

  it("splits only KaTeX's outer span", () => {
    expect(splitOuterSpan('<span class="katex"><span>a</span></span>')).toEqual({
      className: "katex",
      inner: "<span>a</span>",
    });
    expect(splitOuterSpan('<span class="katex-error">x</span>').className).toBeNull();
  });
});
