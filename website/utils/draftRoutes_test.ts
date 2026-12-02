import { assertEquals, assertStrictEquals } from "@std/assert";
import type { Routes } from "../flags/audience.ts";
import { draftAppRoutes, stashRawRoutes } from "./draftRoutes.ts";

const pagesLoader = { __resolveType: "website/loaders/pages.ts" };
const proxyLoader = { __resolveType: "vtex/loaders/proxy.ts" };
const route = (pathTemplate: string) => ({
  pathTemplate,
  handler: { value: { __resolveType: "website/handlers/fresh.ts" } },
});
const publishedPages = [route("/")] as unknown as Routes;
const draftPages = [route("/"), route("/new")] as unknown as Routes;
const proxyRoutes = [route("/proxy/*")] as unknown as Routes;
const inline = [route("/*")] as unknown as Routes;

// Stands in for `ctx.get` on a draft request.
const draftResolver = (overrides: Map<unknown, () => unknown> = new Map()) => {
  const calls: unknown[] = [];
  const resolve = (entry: Routes) => {
    calls.push(entry);
    const override = overrides.get(entry);
    if (override) return Promise.resolve().then(override) as Promise<Routes>;
    if (entry === (pagesLoader as unknown)) return Promise.resolve(draftPages);
    if (entry === (proxyLoader as unknown)) return Promise.resolve(proxyRoutes);
    return Promise.resolve(entry);
  };
  return { resolve, calls };
};

const raw = [proxyLoader, pagesLoader, inline] as unknown as Routes[];
const installed = [proxyRoutes, publishedPages, inline];

Deno.test("draftAppRoutes re-resolves only the pages loader", async () => {
  const { resolve, calls } = draftResolver();
  const routes = await draftAppRoutes(stashRawRoutes(raw), installed, resolve);
  assertEquals(routes, [proxyRoutes, draftPages, inline]);
  assertEquals(calls, [pagesLoader]);
});

Deno.test("draftAppRoutes accepts an unwrapped stash", async () => {
  const { resolve } = draftResolver();
  assertEquals(await draftAppRoutes(raw, installed, resolve), [
    proxyRoutes,
    draftPages,
    inline,
  ]);
});

Deno.test("draftAppRoutes resolves the whole config when an entry was dropped", async () => {
  // A multivariate flag with no matching variant resolves to nothing, so
  // install dropped it and `installed` is one entry short.
  const flag = { __resolveType: "website/flags/multivariate.ts" };
  const withFlag = [flag, pagesLoader, inline] as unknown as Routes[];
  const { resolve, calls } = draftResolver(new Map([[flag, () => undefined]]));
  const routes = await draftAppRoutes(
    stashRawRoutes(withFlag),
    [publishedPages, inline],
    resolve,
  );
  assertEquals(routes, [draftPages, inline]);
  assertEquals(calls, withFlag);
});

Deno.test("draftAppRoutes keeps the installed pages when the draft fails", async () => {
  const { resolve } = draftResolver(
    new Map([
      [
        pagesLoader,
        () => {
          throw new Error("broken draft");
        },
      ],
    ]),
  );
  const error = console.error;
  console.error = () => {};
  try {
    assertEquals(await draftAppRoutes(raw, installed, resolve), installed);
  } finally {
    console.error = error;
  }
});

// What deco's `wrapCaughtErrors` returns for a loader that throws: a
// fulfilled value that rethrows the error on any property read.
const wrappedLoaderError = (error: Error) =>
  new Proxy({}, {
    get: (_target, prop) => {
      if (prop === "then" || prop === "peek") return undefined;
      if (prop === "__isErr") return true;
      if (prop === "toJSON") return () => null;
      throw error;
    },
  });

Deno.test("draftAppRoutes keeps the installed pages when the loader fails", async () => {
  const { resolve } = draftResolver(
    new Map([[pagesLoader, () => wrappedLoaderError(new Error("broken"))]]),
  );
  const error = console.error;
  console.error = () => {};
  try {
    const routes = await draftAppRoutes(raw, installed, resolve);
    assertEquals(routes, installed);
    // The router flattens and destructures every route: it must not throw.
    assertEquals(
      routes!.flat().map(({ pathTemplate }) => pathTemplate),
      ["/proxy/*", "/", "/*"],
    );
  } finally {
    console.error = error;
  }
});

Deno.test("draftAppRoutes keeps the installed routes when the whole config fails", async () => {
  const flag = { __resolveType: "website/flags/multivariate.ts" };
  const withFlag = [flag, pagesLoader, inline] as unknown as Routes[];
  const installedWithoutFlag = [publishedPages, inline];
  const { resolve } = draftResolver(
    new Map<unknown, () => unknown>([
      [flag, () => undefined],
      [pagesLoader, () => wrappedLoaderError(new Error("broken"))],
    ]),
  );
  const error = console.error;
  console.error = () => {};
  try {
    assertStrictEquals(
      await draftAppRoutes(withFlag, installedWithoutFlag, resolve),
      installedWithoutFlag,
    );
  } finally {
    console.error = error;
  }
});

Deno.test("draftAppRoutes keeps an empty route list", async () => {
  const { resolve } = draftResolver(new Map([[pagesLoader, () => []]]));
  assertEquals(await draftAppRoutes(raw, installed, resolve), [
    proxyRoutes,
    [],
    inline,
  ]);
});

Deno.test("draftAppRoutes leaves configs without a pages loader alone", async () => {
  const { resolve, calls } = draftResolver();
  const noPages = [proxyLoader, inline] as unknown as Routes[];
  const installedNoPages = [proxyRoutes, inline];
  assertStrictEquals(
    await draftAppRoutes(noPages, installedNoPages, resolve),
    installedNoPages,
  );
  assertStrictEquals(
    await draftAppRoutes(undefined, installed, resolve),
    installed,
  );
  assertEquals(calls, []);
});
