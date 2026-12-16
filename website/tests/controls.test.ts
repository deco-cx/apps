import { assertEquals } from "@std/assert";
import { HEAD_CONTEXT } from "$fresh/src/runtime/head.ts";
import { type ComponentChildren, h } from "preact";
import { renderToString } from "preact-render-to-string";
import LiveControls, {
  parseOrigins,
  snippet,
  TRUSTED_EDITOR_ORIGINS,
} from "../components/_Controls.tsx";
// Brings the global `window.LIVE` declaration into scope.
import type {} from "../mod.ts";

type Listener = (event: unknown) => void;

const STUDIO = "https://studio.decocms.com";
const SITE = { id: 1, name: "site" };
const g = globalThis as unknown as Record<string, unknown>;

/** Replaces the browser globals the script touches; `restore` puts them back. */
const fakeBrowser = (
  { framed, pageOrigin = "https://site.example" }: {
    framed: boolean;
    pageOrigin?: string;
  },
) => {
  const listeners: Listener[] = [];
  const parent = {};
  const win: Record<string, unknown> = {
    location: { origin: pageOrigin, pathname: "/", search: "" },
  };
  win.parent = framed ? parent : win;

  const previous = (["window", "document", "addEventListener"] as const).map(
    (key) => [key, Object.getOwnPropertyDescriptor(g, key)] as const,
  );
  g.window = win;
  g.document = { body: { addEventListener: () => {} } };
  g.addEventListener = (type: string, fn: Listener) => {
    if (type === "message") listeners.push(fn);
  };

  const restore = () => {
    for (const [key, descriptor] of previous) {
      if (descriptor) {
        Object.defineProperty(g, key, descriptor);
      } else {
        delete g[key];
      }
    }
    delete g.__websiteControlsPwned;
  };
  const dispatch = (event: unknown) => listeners.forEach((fn) => fn(event));
  return { parent, win, dispatch, restore };
};

/** Runs `snippet` directly, with the list of origins that ships. */
const setup = (options: Parameters<typeof fakeBrowser>[0]) => {
  const browser = fakeBrowser(options);
  snippet({ site: SITE, flags: [], trustedOrigins: TRUSTED_EDITOR_ORIGINS });
  return browser;
};

const inject = (value: string) => ({
  type: "editor::inject",
  args: { script: `globalThis.__websiteControlsPwned = "${value}"` },
});

/** The script exactly as a page receives it: the `src` of the rendered tag. */
const renderScript = () => {
  const head: ComponentChildren[] = [];
  renderToString(
    h(HEAD_CONTEXT.Provider, {
      value: head,
      children: h(LiveControls, { site: SITE, flags: [] }),
    }),
  );
  const html = renderToString(h("div", null, head));
  const src = html.match(/src="data:text\/javascript,([^"]*)"/)?.[1];
  if (!src) throw new Error(`no script tag in: ${html}`);
  return decodeURIComponent(src.replaceAll("&amp;", "&"));
};

Deno.test("website LiveControls postMessage handling", async (t) => {
  await t.step("ignores editor::inject from untrusted origins", () => {
    const { parent, dispatch, restore } = setup({ framed: true });
    try {
      for (
        const origin of [
          "https://evil.example",
          "null",
          // prefix and suffix lookalikes of a trusted origin
          `${STUDIO}.evil.example`,
          "https://evil-studio.decocms.com",
          "http://studio.decocms.com",
          // trusted by earlier versions of this list
          "https://admin.deco.cx",
        ]
      ) {
        dispatch({ source: parent, origin, data: inject(origin) });
      }
      assertEquals(g.__websiteControlsPwned, undefined);
    } finally {
      restore();
    }
  });

  await t.step(
    "ignores editor::inject from windows other than the parent",
    () => {
      const { dispatch, restore } = setup({ framed: true });
      try {
        dispatch({ source: {}, origin: STUDIO, data: inject("other") });
        assertEquals(g.__websiteControlsPwned, undefined);
      } finally {
        restore();
      }
    },
  );

  await t.step("ignores editor::inject when not framed (window.open)", () => {
    const { win, dispatch, restore } = setup({ framed: false });
    try {
      dispatch({ source: win, origin: STUDIO, data: inject("popup") });
      assertEquals(g.__websiteControlsPwned, undefined);
    } finally {
      restore();
    }
  });

  await t.step("runs editor::inject from the Studio editor as parent", () => {
    for (const origin of [STUDIO, "https://studio-stg.decocms.com"]) {
      const { parent, dispatch, restore } = setup({ framed: true });
      try {
        dispatch({ source: parent, origin, data: inject(origin) });
        assertEquals(g.__websiteControlsPwned, origin);
      } finally {
        restore();
      }
    }
  });

  await t.step("never trusts the opaque origin, even when listed", () => {
    const { parent, dispatch, restore } = fakeBrowser({ framed: true });
    try {
      snippet({ site: SITE, flags: [], trustedOrigins: ["null"] });
      dispatch({ source: parent, origin: "null", data: inject("null") });
      assertEquals(g.__websiteControlsPwned, undefined);
    } finally {
      restore();
    }
  });

  await t.step("a deployed page ignores a parent on localhost", () => {
    const { parent, dispatch, restore } = setup({ framed: true });
    try {
      for (
        const origin of [
          "http://localhost:4200",
          "http://127.0.0.1:4200",
          "http://[::1]:4200",
        ]
      ) {
        dispatch({ source: parent, origin, data: inject("local") });
      }
      assertEquals(g.__websiteControlsPwned, undefined);
    } finally {
      restore();
    }
  });

  await t.step("a page on localhost accepts an editor on localhost", () => {
    for (
      const [pageOrigin, origin] of [
        ["http://localhost:8000", "http://localhost:4200"],
        ["http://localhost:8000", "http://127.0.0.1:4200"],
        ["http://[::1]:8000", "http://[::1]:4200"],
      ]
    ) {
      const { parent, dispatch, restore } = setup({ framed: true, pageOrigin });
      try {
        dispatch({ source: parent, origin, data: inject(origin) });
        assertEquals(g.__websiteControlsPwned, origin);
      } finally {
        restore();
      }
    }
  });

  await t.step("a page on localhost still ignores other origins", () => {
    const { parent, dispatch, restore } = setup({
      framed: true,
      pageOrigin: "http://localhost:8000",
    });
    try {
      for (
        const origin of [
          "https://evil.example",
          "null",
          "http://localhost.evil.example",
          "ftp://localhost",
        ]
      ) {
        dispatch({ source: parent, origin, data: inject(origin) });
      }
      assertEquals(g.__websiteControlsPwned, undefined);
    } finally {
      restore();
    }
  });
});

Deno.test("DECO_EDITOR_TRUSTED_ORIGINS parsing", () => {
  const warn = console.warn;
  const warnings: unknown[] = [];
  console.warn = (...args: unknown[]) => warnings.push(args);
  try {
    assertEquals(parseOrigins(undefined), []);
    assertEquals(parseOrigins(""), []);
    assertEquals(warnings.length, 0);
    assertEquals(
      parseOrigins(
        " https://Editor.Example.com/ ,http://localhost:4200/some/path,,https://a.example:8443",
      ),
      [
        "https://editor.example.com",
        "http://localhost:4200",
        "https://a.example:8443",
      ],
    );
    assertEquals(warnings.length, 0);
    // Not origins a browser reports for an editor window: all dropped.
    assertEquals(
      parseOrigins(
        "null,editor.example.com,localhost:3000,*,javascript:alert(1),data:text/html;x,file:///tmp/a.html",
      ),
      [],
    );
    assertEquals(warnings.length, 7);
  } finally {
    console.warn = warn;
  }
});

Deno.test("the list of trusted editor origins that ships", () => {
  // Without DECO_EDITOR_TRUSTED_ORIGINS, only the Studio editor is trusted.
  assertEquals(
    TRUSTED_EDITOR_ORIGINS.slice(0, 2),
    [STUDIO, "https://studio-stg.decocms.com"],
  );
  assertEquals(
    TRUSTED_EDITOR_ORIGINS.slice(2),
    parseOrigins(Deno.env.get("DECO_EDITOR_TRUSTED_ORIGINS")),
  );
});

// The page never runs `snippet` as a module: it receives the function as text
// plus its arguments. This runs that text, raw and then minified, so a helper
// moved out of the function or a list that is not passed along is caught.
Deno.test("the rendered script enforces the same rules", async (t) => {
  const run = (script: string) => {
    const cases = [
      // [framed, sender is the parent, origin, expected to run]
      [true, true, STUDIO, true],
      [true, true, "https://evil.example", false],
      [true, true, "null", false],
      [true, true, "http://localhost:4200", false],
      [true, false, STUDIO, false],
      [false, true, STUDIO, false],
    ] as const;
    for (const [framed, fromParent, origin, expected] of cases) {
      const { parent, dispatch, restore } = fakeBrowser({ framed });
      try {
        (0, eval)(script);
        const source = framed ? (fromParent ? parent : {}) : g.window;
        dispatch({ source, origin, data: inject("ran") });
        assertEquals(
          g.__websiteControlsPwned,
          expected ? "ran" : undefined,
          `framed=${framed} fromParent=${fromParent} origin=${origin}`,
        );
      } finally {
        restore();
      }
    }
    // Local development: page and editor both on localhost.
    const { parent, dispatch, restore } = fakeBrowser({
      framed: true,
      pageOrigin: "http://localhost:8000",
    });
    try {
      (0, eval)(script);
      dispatch({
        source: parent,
        origin: "http://localhost:4200",
        data: inject("local"),
      });
      assertEquals(g.__websiteControlsPwned, "local");
    } finally {
      restore();
    }
  };

  const raw = renderScript();
  await t.step("as first rendered", () => run(raw));

  // The script is minified in the background; later renders use that version.
  let minified = raw;
  for (let i = 0; i < 80 && minified === raw; i++) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    minified = renderScript();
  }
  await t.step("minified", () => {
    assertEquals(minified === raw, false, "the script was never minified");
    run(minified);
  });
});
