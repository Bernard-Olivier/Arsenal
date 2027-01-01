import { Outlet, ScrollRestoration } from "react-router";
import { usePageMetadata } from "./usePageMetadata";

/** Wraps every page: keeps the metadata current and scrolls to the top on navigation. */
export default function RootLayout() {
  usePageMetadata();

  return (
    <>
      <Outlet />
      <ScrollRestoration />
    </>
  );
}
