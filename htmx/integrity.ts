/** The CDN used when the app's `cdn` prop is not set. */
export const DEFAULT_CDN = "https://cdn.jsdelivr.net/npm";

/**
 * Subresource Integrity hashes of the scripts DEFAULT_CDN serves, by htmx.org
 * version. "htmx" is the main script (`htmx.org@<version>`, which is
 * dist/htmx.min.js); any other key is the extension at dist/ext/<key>.js.
 *
 * To add a version, hash those files from its npm package
 * (https://registry.npmjs.org/htmx.org/-/htmx.org-<version>.tgz) with
 * `openssl dgst -sha384 -binary <file> | openssl base64 -A`.
 */
export const INTEGRITY: Record<string, Record<string, string>> = {
  "1.9.11": {
    "htmx":
      "sha384-0gxUXCCR8yv9FM2b+U3FDbsKthCI66oH5IA9fHppQq9DDMHuMauqq1ZHBpJxQ0J0",
    "ajax-header":
      "sha384-zD6CoLMJmCQFNm2Pe8Pi7SmHUoKYZcdyaTD8PRjyfBday0WJRuPGjEiE77upOlx6",
    "alpine-morph":
      "sha384-tOAHN1ROllxv+z4ALtsuolyJGGB0NnJbgZb+Zk4vH1y5uMfjG24CLWV1C2kJg6ex",
    "class-tools":
      "sha384-Fuiq5uTYgjJ64pGQapt849ct+f79Y6e2ReZkItp1hB6f5dZRfg+WVlMy2kc+npts",
    "client-side-templates":
      "sha384-UFoZU2py/0EQf37hFN8iBaIC0ojoD9OfXOzMm8uWB16qd6EEQUhhz7cCifKJFsRi",
    "debug":
      "sha384-/NURzaaSDY0gevgE2ihysb2ZVukw1wYdOGuq5jCc34EWZdM4G1Yy14yckSNPCiER",
    "disable-element":
      "sha384-O1oQWR8DdqxSp77sxWcmmubDcdkgZO5UPPWWeREnkGRnGXzbbwSNb35ybV/L4S8o",
    "event-header":
      "sha384-4YDLSpiKc98gNl43ZqzOmVTNNLQ/8SoeVHdr+O92wiHqGqePxSPpI1CSqiy+XkXS",
    "head-support":
      "sha384-CtqhRhV1bHrqMSWc8cQGQL4epjUqCHjq/kJ9ztGHS39vO/1phOgyhFIieE87UKMu",
    "include-vals":
      "sha384-8IQLVSa8SPeOEPFM9W1QHw0NcfoMataSHwhy8Nn9YBopVPLyDPnmR3+LnmZe0c+Q",
    "json-enc":
      "sha384-nRnAvEUI7N/XvvowiMiq7oEI04gOXMCqD3Bidvedw+YNbj7zTQACPlRI3Jt3vYM4",
    "loading-states":
      "sha384-v04dReCP6N+wBCc+JjDUHyvkWJPO5jyzXxNdZHF/HZVyMXhh2USfi3UvCfiPwmmB",
    "method-override":
      "sha384-4AFJDahNSDsBwZ3vw1Bp44MrWxYX3LEdkpmNe4UVY55YhSOB61yPKPgBFCELFSVA",
    "morphdom-swap":
      "sha384-2tyBdiZ6TBMIq1qMNZDNHxStL2/FrtJ+sKCDhEirKqI1D9Hl45JVUwI5uVhZxDjh",
    "multi-swap":
      "sha384-g1NsQffqwEE64Y48ZqeEbbjTRS1mZCzamFSUFbR4CtTbaXzD/60iKX4GQ6HEdicJ",
    "path-deps":
      "sha384-2cCvXuCoEXl974JhPyvyysMmgbiLgplIbSoo5aqFP9sim32ZpBW24RT07RAhUPtx",
    "path-params":
      "sha384-DsMAvtYGsvhYaG571EzwYmTPklkfBga3K/LaMZqF34qIlELb0W91MssaeVOr9JN2",
    "preload":
      "sha384-NoiTdF/KjxH4wa6OHMdM4F6e/LIPNMcFBgOIINTTaczWo0vX1mWTOzckySqlGQS/",
    "rails-method":
      "sha384-MciXCCPkfGlCjW79EFVMmukPYUPi1ree1z+JyNFNFPSAdJvT9RiQJVrEO5C3DcGP",
    "remove-me":
      "sha384-6fHcFNoQ8QEI3ZDgw9Z/A6Brk64gF7AnFbLgdrumo8/kBbsKQ/wo7wPegj5WkzuG",
    "response-targets":
      "sha384-mjA0hyKXySNX/PSU4NPxkE/KF/h3O7wna7tTl7T8m+8lJDMxZ3PtXLWlHtabV47t",
    "restored":
      "sha384-a6jvXBTDAcmsDbUk4IcLJSmziIljdJqCgpg9gI6KYLSQ8cY7SHrZ00k7fUTrB34p",
    "sse":
      "sha384-OZrRw8/Zvv0VFGJJF6TN3gABVZvvO60Xz7RWkQKAmoRe+t1dc5J/ySJvXbpL+N+Q",
    "ws":
      "sha384-QILjBFil9/FrWrP1Y9Qh3vBfd7kiQE8h1BX9auwiVgsFlGwe4tEl7Y966BG178W6",
  },
  "1.9.12": {
    "htmx":
      "sha384-ujb1lZYygJmzgSwoxRggbCHcjc0rB2XoQrxeTUQyRjrOnlCoYta87iKBWq3EsdM2",
    "ajax-header":
      "sha384-zD6CoLMJmCQFNm2Pe8Pi7SmHUoKYZcdyaTD8PRjyfBday0WJRuPGjEiE77upOlx6",
    "alpine-morph":
      "sha384-tOAHN1ROllxv+z4ALtsuolyJGGB0NnJbgZb+Zk4vH1y5uMfjG24CLWV1C2kJg6ex",
    "class-tools":
      "sha384-Fuiq5uTYgjJ64pGQapt849ct+f79Y6e2ReZkItp1hB6f5dZRfg+WVlMy2kc+npts",
    "client-side-templates":
      "sha384-UFoZU2py/0EQf37hFN8iBaIC0ojoD9OfXOzMm8uWB16qd6EEQUhhz7cCifKJFsRi",
    "debug":
      "sha384-/NURzaaSDY0gevgE2ihysb2ZVukw1wYdOGuq5jCc34EWZdM4G1Yy14yckSNPCiER",
    "disable-element":
      "sha384-O1oQWR8DdqxSp77sxWcmmubDcdkgZO5UPPWWeREnkGRnGXzbbwSNb35ybV/L4S8o",
    "event-header":
      "sha384-4YDLSpiKc98gNl43ZqzOmVTNNLQ/8SoeVHdr+O92wiHqGqePxSPpI1CSqiy+XkXS",
    "head-support":
      "sha384-CtqhRhV1bHrqMSWc8cQGQL4epjUqCHjq/kJ9ztGHS39vO/1phOgyhFIieE87UKMu",
    "include-vals":
      "sha384-8IQLVSa8SPeOEPFM9W1QHw0NcfoMataSHwhy8Nn9YBopVPLyDPnmR3+LnmZe0c+Q",
    "json-enc":
      "sha384-nRnAvEUI7N/XvvowiMiq7oEI04gOXMCqD3Bidvedw+YNbj7zTQACPlRI3Jt3vYM4",
    "loading-states":
      "sha384-v04dReCP6N+wBCc+JjDUHyvkWJPO5jyzXxNdZHF/HZVyMXhh2USfi3UvCfiPwmmB",
    "method-override":
      "sha384-4AFJDahNSDsBwZ3vw1Bp44MrWxYX3LEdkpmNe4UVY55YhSOB61yPKPgBFCELFSVA",
    "morphdom-swap":
      "sha384-2tyBdiZ6TBMIq1qMNZDNHxStL2/FrtJ+sKCDhEirKqI1D9Hl45JVUwI5uVhZxDjh",
    "multi-swap":
      "sha384-g1NsQffqwEE64Y48ZqeEbbjTRS1mZCzamFSUFbR4CtTbaXzD/60iKX4GQ6HEdicJ",
    "path-deps":
      "sha384-2cCvXuCoEXl974JhPyvyysMmgbiLgplIbSoo5aqFP9sim32ZpBW24RT07RAhUPtx",
    "path-params":
      "sha384-DsMAvtYGsvhYaG571EzwYmTPklkfBga3K/LaMZqF34qIlELb0W91MssaeVOr9JN2",
    "preload":
      "sha384-NoiTdF/KjxH4wa6OHMdM4F6e/LIPNMcFBgOIINTTaczWo0vX1mWTOzckySqlGQS/",
    "rails-method":
      "sha384-MciXCCPkfGlCjW79EFVMmukPYUPi1ree1z+JyNFNFPSAdJvT9RiQJVrEO5C3DcGP",
    "remove-me":
      "sha384-6fHcFNoQ8QEI3ZDgw9Z/A6Brk64gF7AnFbLgdrumo8/kBbsKQ/wo7wPegj5WkzuG",
    "response-targets":
      "sha384-mjA0hyKXySNX/PSU4NPxkE/KF/h3O7wna7tTl7T8m+8lJDMxZ3PtXLWlHtabV47t",
    "restored":
      "sha384-a6jvXBTDAcmsDbUk4IcLJSmziIljdJqCgpg9gI6KYLSQ8cY7SHrZ00k7fUTrB34p",
    "sse":
      "sha384-OZrRw8/Zvv0VFGJJF6TN3gABVZvvO60Xz7RWkQKAmoRe+t1dc5J/ySJvXbpL+N+Q",
    "ws":
      "sha384-QILjBFil9/FrWrP1Y9Qh3vBfd7kiQE8h1BX9auwiVgsFlGwe4tEl7Y966BG178W6",
  },
};

/** Hashes a site supplies for a version or CDN the table above does not cover. */
export interface SiteIntegrity {
  /**
   * @title htmx version
   * @description The htmx version these hashes were made for. They are ignored for any other version, so a version change never pairs a script with an old hash.
   */
  version: string;
  /**
   * @title Hashes
   * @description "htmx" for the main script (dist/htmx.min.js) and the extension name for an extension (dist/ext/<name>.js), e.g. { "htmx": "sha384-...", "head-support": "sha384-..." }.
   */
  hashes: Record<string, string>;
}

export interface HtmxScript {
  src: string;
  integrity?: string;
}

/**
 * The htmx script tags: the main script, then one per extension. A tag gets
 * `integrity` when a hash is known for its file: the site's hash for this
 * version first, then the built-in table (only with DEFAULT_CDN, whose bytes
 * it was made from). Without a hash the tag is rendered as before.
 */
export const htmxScripts = ({ version, cdn, extensions, integrity }: {
  version: string;
  cdn: string;
  extensions: string[];
  integrity?: SiteIntegrity;
}): HtmxScript[] => {
  const site = integrity?.version === version ? integrity.hashes : undefined;
  const known = cdn === DEFAULT_CDN ? INTEGRITY[version] : undefined;
  const sri = (name: string) => site?.[name] || known?.[name];
  const main = sri("htmx");
  return [
    {
      // The hash is of dist/htmx.min.js. Naming that file keeps the tag from
      // depending on which file the CDN serves for the bare package URL.
      src: main
        ? `${cdn}/htmx.org@${version}/dist/htmx.min.js`
        : `${cdn}/htmx.org@${version}`,
      integrity: main,
    },
    ...extensions.map((ext) => ({
      src: `${cdn}/htmx.org@${version}/dist/ext/${ext}.js`,
      integrity: sri(ext),
    })),
  ];
};
