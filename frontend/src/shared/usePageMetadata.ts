import { useEffect } from "react";
import { useLocation } from "react-router";
import { findPage } from "../pages";

/** Keeps the document's title and description in step with the current page on in-app navigation. */
export function usePageMetadata(): void {
  const { pathname } = useLocation();

  useEffect(() => {
    const { title, description } = findPage(pathname);
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute("content", description);
  }, [pathname]);
}
