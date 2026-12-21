import { assertEquals, assertMatch } from "@std/assert";
import { DEFAULT_CDN, htmxScripts, INTEGRITY } from "./integrity.ts";

const OTHER_CDN = "https://unpkg.com";

Deno.test("every built-in hash is a sha384 digest", () => {
  for (const [version, files] of Object.entries(INTEGRITY)) {
    for (const [name, hash] of Object.entries(files)) {
      assertMatch(hash, /^sha384-[A-Za-z0-9+/]{64}$/, `${version} ${name}`);
    }
  }
});

// Compares every built-in hash with the bytes the default CDN serves. A
// wrong hash makes browsers refuse the script, so a mismatch fails; a
// network error only skips the comparison (the suite must not depend on
// the CDN being reachable).
Deno.test("built-in hashes match the files on the default CDN", async (t) => {
  for (const [version, files] of Object.entries(INTEGRITY)) {
    for (const [name, expected] of Object.entries(files)) {
      const path = name === "htmx" ? "dist/htmx.min.js" : `dist/ext/${name}.js`;
      const url = `${DEFAULT_CDN}/htmx.org@${version}/${path}`;
      let bytes: ArrayBuffer;
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
        if (res.status === 429 || res.status >= 500) {
          await res.body?.cancel();
          console.warn(`skipped ${url}: HTTP ${res.status}`);
          continue;
        }
        assertEquals(res.status, 200, url);
        bytes = await res.arrayBuffer();
      } catch (e) {
        if (e instanceof TypeError || (e as Error).name === "TimeoutError") {
          console.warn(`skipped ${url}: ${(e as Error).message}`);
          continue;
        }
        throw e;
      }
      const digest = new Uint8Array(
        await crypto.subtle.digest("SHA-384", bytes),
      );
      const actual = `sha384-${btoa(String.fromCharCode(...digest))}`;
      await t.step(`${version} ${name}`, () => assertEquals(actual, expected));
    }
  }
});

Deno.test("known version on the default CDN: built-in hashes, main file named", () => {
  assertEquals(
    htmxScripts({
      version: "1.9.12",
      cdn: DEFAULT_CDN,
      extensions: ["head-support"],
    }),
    [
      {
        src: `${DEFAULT_CDN}/htmx.org@1.9.12/dist/htmx.min.js`,
        integrity: INTEGRITY["1.9.12"].htmx,
      },
      {
        src: `${DEFAULT_CDN}/htmx.org@1.9.12/dist/ext/head-support.js`,
        integrity: INTEGRITY["1.9.12"]["head-support"],
      },
    ],
  );
});

Deno.test("unknown version: tags rendered as before, without integrity", () => {
  assertEquals(
    htmxScripts({
      version: "1.9.10",
      cdn: DEFAULT_CDN,
      extensions: ["head-support"],
    }),
    [
      { src: `${DEFAULT_CDN}/htmx.org@1.9.10`, integrity: undefined },
      {
        src: `${DEFAULT_CDN}/htmx.org@1.9.10/dist/ext/head-support.js`,
        integrity: undefined,
      },
    ],
  );
});

Deno.test("another CDN: the built-in hashes are not used", () => {
  assertEquals(
    htmxScripts({ version: "1.9.12", cdn: OTHER_CDN, extensions: [] }),
    [{ src: `${OTHER_CDN}/htmx.org@1.9.12`, integrity: undefined }],
  );
});

Deno.test("site hashes for the current version are used, and win over the built-in ones", () => {
  assertEquals(
    htmxScripts({
      version: "1.9.12",
      cdn: DEFAULT_CDN,
      extensions: ["head-support", "preload"],
      integrity: {
        version: "1.9.12",
        hashes: { "head-support": "sha384-site" },
      },
    }),
    [
      {
        src: `${DEFAULT_CDN}/htmx.org@1.9.12/dist/htmx.min.js`,
        integrity: INTEGRITY["1.9.12"].htmx,
      },
      {
        src: `${DEFAULT_CDN}/htmx.org@1.9.12/dist/ext/head-support.js`,
        integrity: "sha384-site",
      },
      {
        src: `${DEFAULT_CDN}/htmx.org@1.9.12/dist/ext/preload.js`,
        integrity: INTEGRITY["1.9.12"].preload,
      },
    ],
  );
  assertEquals(
    htmxScripts({
      version: "2.0.4",
      cdn: OTHER_CDN,
      extensions: [],
      integrity: { version: "2.0.4", hashes: { htmx: "sha384-site" } },
    }),
    [{
      src: `${OTHER_CDN}/htmx.org@2.0.4/dist/htmx.min.js`,
      integrity: "sha384-site",
    }],
  );
});

Deno.test("site hashes made for another version are ignored", () => {
  const integrity = { version: "1.9.11", hashes: { htmx: "sha384-old" } };
  // Known version: the built-in hash is used instead of the stale one.
  assertEquals(
    htmxScripts({
      version: "1.9.12",
      cdn: DEFAULT_CDN,
      extensions: [],
      integrity,
    })[0].integrity,
    INTEGRITY["1.9.12"].htmx,
  );
  // Unknown version on another CDN: no integrity, never the stale hash.
  assertEquals(
    htmxScripts({
      version: "2.0.4",
      cdn: OTHER_CDN,
      extensions: [],
      integrity,
    }),
    [{ src: `${OTHER_CDN}/htmx.org@2.0.4`, integrity: undefined }],
  );
});

Deno.test("an extension with no file in the package gets no integrity", () => {
  assertEquals(
    htmxScripts({
      version: "1.9.11",
      cdn: DEFAULT_CDN,
      extensions: ["idiomorph"],
    })[1],
    {
      src: `${DEFAULT_CDN}/htmx.org@1.9.11/dist/ext/idiomorph.js`,
      integrity: undefined,
    },
  );
});
