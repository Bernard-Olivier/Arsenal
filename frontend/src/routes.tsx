import type { RouteObject } from "react-router";
import HomePage from "./home/HomePage";
import NotFoundPage from "./shared/NotFoundPage";
import RootLayout from "./shared/RootLayout";
import ResultsPage from "./steam-intersect/ResultsPage";
import SelectionPage from "./steam-intersect/SelectionPage";
import SteamIntersectLayout from "./steam-intersect/SteamIntersectLayout";

/**
 * Component shown at each address. Every address here also needs an entry in `pages.ts`, which
 * gives it a title and description and makes the server answer it.
 */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      { path: "/", element: <HomePage /> },
      {
        path: "/steam-intersect",
        caseSensitive: true,
        element: <SteamIntersectLayout />,
        children: [
          { index: true, element: <SelectionPage /> },
          { path: "results", caseSensitive: true, element: <ResultsPage /> },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
