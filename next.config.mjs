import createMDX from '@next/mdx'
import { fileURLToPath } from 'node:url'

// Local rehype plugin, by absolute path: the MDX loader resolves plugin names
// from each MDX file's folder, not from the project root.
const rehypeKatexHtml = fileURLToPath(
  new URL('./src/lib/mdx/rehype-katex-html.mjs', import.meta.url),
)

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Allow .md / .mdx files to be treated as pages/modules alongside TS.
  pageExtensions: ['ts', 'tsx', 'md', 'mdx'],
  // Hide the floating Next.js indicator (we provide our own chrome).
  devIndicators: false,
}

const withMDX = createMDX({
  options: {
    // Plugins are passed as strings so they stay serializable for Turbopack.
    // remark-frontmatter parses the `---` block; remark-mdx-frontmatter exports
    // it as a `frontmatter` named export the lesson route can read.
    // remark-gfm adds GitHub-Flavored Markdown (tables, strikethrough, autolinks).
    // remark-math parses $…$ / $$…$$ math.
    remarkPlugins: [
      'remark-frontmatter',
      ['remark-mdx-frontmatter', { name: 'frontmatter' }],
      'remark-gfm',
      'remark-math',
    ],
    // rehype-katex-html renders the parsed math with KaTeX as one HTML string per
    // formula (needs katex CSS, imported in the root layout); see the plugin for
    // why not rehype-katex. @shikijs/rehype syntax-highlights fenced code blocks.
    rehypePlugins: [
      rehypeKatexHtml,
      ['@shikijs/rehype', { theme: 'github-light' }],
    ],
  },
})

export default withMDX(nextConfig)
