import { Head } from "$fresh/runtime.ts";
import { Page } from "../../commerce/types.ts";
import { useScriptAsDataURI } from "@deco/deco/hooks";
import { type Flag, type Site } from "@deco/deco";
interface Live {
  page?: Page;
  site: Site;
  flags: Flag[];
  avoidRedirectingToEditor?: boolean;
  trustedOrigins: string[];
}
interface Props {
  site: Site;
  page?: Page;
  flags?: Flag[];
  avoidRedirectingToEditor?: boolean;
}
type EditorEvent = {
  type: "editor::inject";
  args: {
    script: string;
  };
};
/**
 * Origins allowed to drive a rendered page through `postMessage`: the deco
 * Studio editor embeds the page in an iframe and talks to it this way.
 * A page that itself runs on localhost also accepts an editor on any local port.
 * Any other editor (self-hosted, a preview build, or a local one editing a
 * deployed site) is added per site with a comma-separated
 * `DECO_EDITOR_TRUSTED_ORIGINS`.
 */
const DEFAULT_EDITOR_ORIGINS = [
  "https://studio.decocms.com",
  "https://studio-stg.decocms.com",
];
/**
 * Reads a comma-separated list of origins. Each entry is normalized to the form
 * the browser reports in `event.origin` (lowercase, no path or trailing slash).
 * Entries that are not http(s) URLs are dropped.
 */
export const parseOrigins = (value?: string): string[] =>
  (value ?? "").split(",").map((entry) => entry.trim()).filter(Boolean)
    .flatMap((entry) => {
      try {
        const { protocol, origin } = new URL(entry);
        if (protocol === "http:" || protocol === "https:") {
          return [origin];
        }
      } catch {
        // not a URL
      }
      console.warn(
        `DECO_EDITOR_TRUSTED_ORIGINS: ignoring "${entry}", expected an origin like https://editor.example.com`,
      );
      return [];
    });
export const TRUSTED_EDITOR_ORIGINS = [
  ...DEFAULT_EDITOR_ORIGINS,
  ...parseOrigins(Deno.env.get("DECO_EDITOR_TRUSTED_ORIGINS")),
];
export const snippet = (live: Live) => {
  const onKeydown = (event: KeyboardEvent) => {
    // in case loaded in iframe, avoid redirecting to editor while in editor
    if (globalThis.window !== globalThis.window.parent) {
      return;
    }
    // Disable going to admin while input it being typed
    if (event.target !== document.body) {
      return;
    }
    if (event.defaultPrevented) {
      return;
    }
    if (
      (event.ctrlKey && event.shiftKey && event.key === "E") ||
      event.key === "."
    ) {
      event.preventDefault();
      event.stopPropagation();
      const pathname =
        `/choose-editor?site=${globalThis.window.LIVE.site.name}&domain=${globalThis.window.location.origin}&pageId=${globalThis.window.LIVE.page.id}`;
      const href = new URL(pathname, "https://admin.deco.cx");
      href.searchParams.set(
        "path",
        encodeURIComponent(
          `${globalThis.window.location.pathname}${globalThis.window.location.search}`,
        ),
      );
      href.searchParams.set(
        "pathTemplate",
        encodeURIComponent(globalThis.window.LIVE.page.pathTemplate || "/*"),
      );
      if ((event.ctrlKey || event.metaKey) && event.key === ".") {
        globalThis.window.open(href, "_blank");
        return;
      }
      globalThis.window.location.href = `${href}`;
    }
  };
  const isLoopback = (origin: string) => {
    try {
      const { protocol, hostname } = new URL(origin);
      return (protocol === "http:" || protocol === "https:") &&
        ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
    } catch {
      return false;
    }
  };
  const isTrustedOrigin = (origin: string) => {
    // Sandboxed frames and `data:` documents report the opaque origin "null".
    if (origin === "null") {
      return false;
    }
    if (live.trustedOrigins.includes(origin)) {
      return true;
    }
    // Local development only: a deployed page never trusts a local origin.
    return isLoopback(globalThis.window.location.origin) && isLoopback(origin);
  };
  const onMessage = (event: MessageEvent<EditorEvent>) => {
    // Only the editor embedding this page may drive it: a window obtained via
    // window.open or any other frame must never reach `editor::inject`.
    if (
      globalThis.window === globalThis.window.parent ||
      event.source !== globalThis.window.parent
    ) {
      return;
    }
    if (!isTrustedOrigin(event.origin)) {
      return;
    }
    const { data } = event;
    switch (data?.type) {
      case "editor::inject": {
        return eval(data.args.script);
      }
    }
  };
  /** Setup global variables */
  globalThis.window.LIVE = { ...globalThis.window.LIVE, ...live };
  /** Setup listeners */
  if (!live.avoidRedirectingToEditor) {
    document.body.addEventListener("keydown", onKeydown);
  }
  // navigate to admin when user clicks ctrl+shift+e
  // focus element when inside admin
  addEventListener("message", onMessage);
};
function LiveControls(
  { site, page, flags = [], avoidRedirectingToEditor }: Props,
) {
  return (
    <Head>
      <script
        defer
        src={useScriptAsDataURI(snippet, {
          page,
          site,
          flags,
          avoidRedirectingToEditor,
          trustedOrigins: TRUSTED_EDITOR_ORIGINS,
        })}
      />
    </Head>
  );
}
export default LiveControls;
