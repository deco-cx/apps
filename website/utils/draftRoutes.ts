import { asResolved, isResolvable } from "@deco/deco";
import type { Routes } from "../flags/audience.ts";

/**
 * App state key holding the site's `routes` config unresolved: the copy
 * `onBeforeResolveProps` hands to resolution, with inline route handlers
 * already deferred. Read by the router on draft requests.
 */
export const RAW_ROUTES_KEY = "__rawRoutes";

const PAGES_LOADER = "website/loaders/pages.ts";

/**
 * Wraps the route config so prop resolution leaves it unresolved: `routes`
 * itself is resolved once, at app install, against the published release.
 *
 * Pass the same copy that is resolved for `routes`, whose inline handlers are
 * deferred: when the router re-resolves the whole config for a draft, inline
 * handlers then stay lazy, as they are in the installed routes, instead of
 * resolving every inline page up front.
 */
export const stashRawRoutes = (routes: Routes[]): Routes[] =>
  asResolved(routes, false);

// Prop resolution follows the decofile's hints, and an injected key has none,
// so the stash usually reaches the app state still in its `resolved` envelope.
const unwrap = (stash: unknown): unknown =>
  typeof stash === "object" &&
    stash !== null &&
    "__resolveType" in stash &&
    stash.__resolveType === "resolved" &&
    "data" in stash
    ? stash.data
    : stash;

const isPagesLoader = (entry: unknown): boolean =>
  isResolvable(entry) && entry.__resolveType === PAGES_LOADER;

/**
 * The site's routes for a Fast Preview draft request.
 *
 * `installed` was resolved at app install against the published release, so
 * a page that exists only in the draft has no route in it. Re-resolve the
 * pages loader entries against the draft (`resolve` must be bound to the
 * draft request) and keep every other installed entry.
 *
 * Resolution drops entries that resolve to nothing (e.g. a multivariate flag
 * with no matching variant). Then `installed` no longer lines up with the
 * config, so the whole config is resolved against the draft instead.
 *
 * A failure to resolve (a rejection, or deco's wrapped loader error) degrades
 * to the published routes instead of failing the request: the failed entry
 * keeps its installed value, or, when the config is resolved whole, the
 * installed routes are used as they are.
 */
export const draftAppRoutes = async (
  stash: unknown,
  installed: Routes[] | undefined,
  resolve: (entry: Routes) => Promise<Routes | undefined>,
): Promise<Routes[] | undefined> => {
  const raw = unwrap(stash);
  if (!Array.isArray(raw) || !raw.some(isPagesLoader)) {
    return installed;
  }
  const FAILED = Symbol("failed");
  const tryResolve = async (
    entry: Routes,
  ): Promise<Routes | undefined | typeof FAILED> => {
    try {
      const routes: unknown = await resolve(entry);
      if (Array.isArray(routes)) return routes;
      if (routes == null) return undefined;
      // A failing loader does not reject: deco resolves it to a wrapped error
      // that throws on any property read, so it must never reach the router
      // (nor be logged, which would read it).
      console.error("Could not resolve draft routes");
    } catch (error) {
      console.error("Could not resolve draft routes", error);
    }
    return FAILED;
  };
  const resolved = (routes: (Routes | undefined)[]) =>
    routes.filter((entry): entry is Routes => entry != null);

  if (Array.isArray(installed) && installed.length === raw.length) {
    return resolved(
      await Promise.all(raw.map(async (entry: Routes, i) => {
        if (!isPagesLoader(entry)) return installed[i];
        const routes = await tryResolve(entry);
        return routes === FAILED ? installed[i] : routes ?? installed[i];
      })),
    );
  }
  const routes = await Promise.all(raw.map(tryResolve));
  return routes.includes(FAILED) ? installed : resolved(
    routes.filter((entry): entry is Routes | undefined => entry !== FAILED),
  );
};
