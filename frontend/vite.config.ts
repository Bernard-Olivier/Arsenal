import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { findPage, notFoundPage, pages, type PageMetadata } from "./src/pages.ts";

/** Marker in `index.html` that is replaced with a page's title and description. */
const METADATA_MARKER = "<!--page-metadata-->";

/** Escapes text for use in HTML content and double-quoted attributes. */
function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** Fills the metadata marker in the `index.html` template for one page. */
function renderPageHtml(template: string, page: PageMetadata): string {
  if (!template.includes(METADATA_MARKER)) {
    throw new Error(`index.html must contain ${METADATA_MARKER}`);
  }
  const tags = [
    `<title>${escapeHtml(page.title)}</title>`,
    `<meta name="description" content="${escapeHtml(page.description)}" />`,
  ];
  if (page === notFoundPage) {
    tags.push('<meta name="robots" content="noindex" />');
  }
  return template.replace(METADATA_MARKER, () => tags.join("\n    "));
}

/**
 * Gives every page HTML with its own title and description. The build writes one file per entry
 * in `pages.ts` (`/` is `index.html`, `/a/b` is `a/b.html`) plus `404.html`; the dev server fills
 * in the page being requested.
 */
function pageHtml(): Plugin {
  return {
    name: "arsenal-page-html",
    enforce: "post",
    transformIndexHtml(html, context) {
      if (!context.server) {
        return html;
      }
      const { pathname } = new URL(context.originalUrl ?? "/", "http://localhost");
      return renderPageHtml(html, findPage(pathname));
    },
    generateBundle(_options, bundle) {
      const template = bundle["index.html"];
      if (template?.type !== "asset") {
        throw new Error("The build did not produce index.html");
      }
      const html = template.source.toString();
      for (const page of pages) {
        const source = renderPageHtml(html, page);
        if (page.path === "/") {
          template.source = source;
        } else {
          this.emitFile({ type: "asset", fileName: `${page.path.slice(1)}.html`, source });
        }
      }
      this.emitFile({
        type: "asset",
        fileName: "404.html",
        source: renderPageHtml(html, notFoundPage),
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), pageHtml()],
  build: {
    // ASP.NET Core serves the built site, so build straight into its web root.
    outDir: "../backend/src/Arsenal.Api/wwwroot",
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": "http://localhost:5080",
    },
  },
});
