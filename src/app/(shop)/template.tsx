import { ViewTransition } from "react";

/**
 * Re-mounts on every navigation. Product links tag their navigation "nav-forward" and
 * breadcrumbs "nav-back" (directional slides); everything else rises in softly.
 * The header is anchored separately (view-transition-name: site-header).
 */
export default function ShopTemplate({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition
      enter={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "page-in" }}
      exit={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "page-out" }}
      default="none"
    >
      <div>{children}</div>
    </ViewTransition>
  );
}
