// Rehype plugin: render remark-math nodes with KaTeX into ONE element per
// formula whose markup is an HTML string (dangerouslySetInnerHTML).
//
// Why not rehype-katex: it splices KaTeX's output into the tree as hast, so MDX
// compiles every formula into hundreds of JSX calls. In development each call
// also carries source info (jsxDEV), and a math-heavy lesson became 4–6 MB of
// JS, enough for the dev server to run out of memory. A string per formula is
// about 7× smaller and renders to the same DOM.
//
// Plain JS (not TS) because next.config.mjs hands its path to the MDX loader,
// which imports it with Node.

import katex from "katex";

/**
 * @typedef {{ type: string, value?: string, tagName?: string,
 *   properties?: { className?: unknown }, children?: HastNode[] }} HastNode
 * @typedef {{ message: (reason: string, options?: object) => unknown }} VFileLike
 */

/** @param {HastNode} node */
function classesOf(node) {
  const c = node.properties?.className;
  return Array.isArray(c) ? c : [];
}

/** @param {HastNode} node @returns {string} */
function textOf(node) {
  if (node.type === "text") return node.value ?? "";
  return (node.children ?? []).map(textOf).join("");
}

/** JSX attribute `name={{ __html: html }}`, written as an estree expression. */
function innerHtmlAttribute(html) {
  const expression = {
    type: "ObjectExpression",
    properties: [
      {
        type: "Property",
        kind: "init",
        method: false,
        shorthand: false,
        computed: false,
        key: { type: "Identifier", name: "__html" },
        value: { type: "Literal", value: html },
      },
    ],
  };
  return {
    type: "mdxJsxAttribute",
    name: "dangerouslySetInnerHTML",
    value: {
      type: "mdxJsxAttributeValueExpression",
      value: "",
      data: {
        estree: {
          type: "Program",
          sourceType: "module",
          body: [{ type: "ExpressionStatement", expression }],
        },
      },
    },
  };
}

/**
 * KaTeX wraps its output in <span class="katex-display"> (display) or
 * <span class="katex"> (inline). Keep that outer span as the JSX element and
 * pass only its contents as HTML, so the DOM matches rehype-katex's exactly.
 *
 * @param {string} html
 * @returns {{ className: string | null, inner: string }}
 */
export function splitOuterSpan(html) {
  const m = /^<span class="(katex-display|katex)">([\s\S]*)<\/span>$/.exec(html);
  return m ? { className: m[1], inner: m[2] } : { className: null, inner: html };
}

/**
 * Render TeX like rehype-katex does: strict first, and if KaTeX throws, report
 * it as a file message and render leniently (KaTeX then shows the error inline).
 *
 * @param {string} tex
 * @param {boolean} displayMode
 * @param {object} settings
 * @param {VFileLike | undefined} file
 * @param {unknown} place
 */
function render(tex, displayMode, settings, file, place) {
  try {
    return katex.renderToString(tex, { ...settings, displayMode, throwOnError: true });
  } catch (error) {
    file?.message("Could not render math with KaTeX", {
      cause: error,
      place,
      ruleId: String(/** @type {Error} */ (error).name).toLowerCase(),
      source: "rehype-katex-html",
    });
    return katex.renderToString(tex, {
      ...settings,
      displayMode,
      strict: "ignore",
      throwOnError: false,
    });
  }
}

/**
 * The replacement node: <span className="katex…" data-tex={tex}
 * dangerouslySetInnerHTML={{ __html }} />. `data-tex` keeps the source TeX
 * readable from React props (heading ids are built from it, see
 * components/lesson/headings.tsx).
 *
 * @param {string} html
 * @param {string} tex
 * @param {boolean} flow
 */
function mathElement(html, tex, flow) {
  const { className, inner } = splitOuterSpan(html);
  const attributes = [];
  if (className) attributes.push({ type: "mdxJsxAttribute", name: "className", value: className });
  attributes.push({ type: "mdxJsxAttribute", name: "data-tex", value: tex });
  attributes.push(innerHtmlAttribute(inner));
  return {
    type: flow ? "mdxJsxFlowElement" : "mdxJsxTextElement",
    name: "span",
    attributes,
    children: [],
  };
}

/**
 * remark-math (v6) yields `pre > code.language-math.math-display` for $$…$$
 * and `code.language-math.math-inline` for $…$. Both are replaced; for display
 * math the whole <pre> goes.
 *
 * @param {object} [options] KaTeX options (displayMode and throwOnError are set here)
 */
export default function rehypeKatexHtml(options) {
  const settings = options ?? {};

  /** @param {HastNode} tree @param {VFileLike} [file] */
  return function transform(tree, file) {
    /** @param {HastNode} parent */
    function walk(parent) {
      const children = parent.children;
      if (!children) return;
      for (let i = 0; i < children.length; i++) {
        const node = children[i];
        if (node.type !== "element") {
          walk(node);
          continue;
        }

        let code = null;
        let display = false;
        const classes = classesOf(node);
        if (
          node.tagName === "pre" &&
          node.children?.length === 1 &&
          node.children[0].type === "element" &&
          node.children[0].tagName === "code" &&
          classesOf(node.children[0]).includes("language-math")
        ) {
          code = node.children[0];
          display = true;
        } else if (classes.includes("math-display") || classes.includes("math-inline")) {
          code = node;
          display = classes.includes("math-display");
        }

        if (!code) {
          walk(node);
          continue;
        }

        const tex = textOf(code);
        const html = render(tex, display, settings, file, /** @type {any} */ (node).position);
        children[i] = /** @type {HastNode} */ (mathElement(html, tex, display));
      }
    }
    walk(tree);
  };
}
