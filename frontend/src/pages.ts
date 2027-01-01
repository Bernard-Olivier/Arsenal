/** Title and description of a page, as shown in the browser tab and in link previews. */
export type PageMetadata = {
  /** Browser tab title. */
  title: string;
  /** Meta description. */
  description: string;
};

/** A page of the site and the address it is served at. */
export type Page = PageMetadata & {
  /** Address without a trailing slash, e.g. `/steam-intersect`. */
  path: string;
};

/** Every page of the site. The build writes one HTML file per entry. */
export const pages: Page[] = [
  {
    path: "/",
    title: "Arsenal",
    description: "A collection of small web tools.",
  },
  {
    path: "/steam-intersect",
    title: "Steam Intersect | Arsenal",
    description: "Find Steam games you and your friends own in common.",
  },
  {
    path: "/steam-intersect/results",
    title: "Common Games | Steam Intersect | Arsenal",
    description: "Games owned in common by the selected Steam profiles.",
  },
];

/** Metadata for addresses that match no page. */
export const notFoundPage: PageMetadata = {
  title: "404: This page could not be found.",
  description: "A collection of small web tools.",
};

/** Finds the metadata of the page at `path`, or `notFoundPage` when there is none. */
export function findPage(path: string): PageMetadata {
  return pages.find((page) => page.path === path) ?? notFoundPage;
}
