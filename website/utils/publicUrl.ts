import { HttpError } from "../../utils/http.ts";

const MAX_REDIRECTS = 5;

// Hostnames that only resolve inside the runtime's own network.
const INTERNAL_HOSTNAME_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".cluster.local",
  ".svc",
];

const isPrivateIPv4 = (hostname: string) => {
  const parts = hostname.split(".");
  if (parts.length !== 4) return false;
  const octets = parts.map(Number);
  if (octets.some((n, i) => !/^\d{1,3}$/.test(parts[i]) || n > 255)) {
    return false;
  }
  const [a, b] = octets;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
};

const isPrivateIPv6 = (hostname: string) => {
  if (!hostname.startsWith("[")) return false;
  const address = hostname.slice(1, -1).toLowerCase();
  if (address === "::" || address === "::1") return true;
  // IPv4-mapped/compatible addresses (the URL parser normalizes them to hex).
  if (
    address.startsWith("::ffff:") ||
    /^::[0-9a-f]{1,4}:[0-9a-f]{1,4}$/.test(address)
  ) {
    return true;
  }
  const first = parseInt(address.split(":")[0] || "0", 16);
  return (
    (first & 0xfe00) === 0xfc00 || // fc00::/7 unique local
    (first & 0xffc0) === 0xfe80
  ); // fe80::/10 link local
};

const isPrivateAddress = (hostname: string) =>
  isPrivateIPv4(hostname) || isPrivateIPv6(hostname);

const isIpLiteral = (hostname: string) =>
  hostname.startsWith("[") || /^\d+\.\d+\.\d+\.\d+$/.test(hostname);

export type AllowUrl = (url: URL | string) => boolean;

/**
 * The Website app's URL allowlist as a predicate, or undefined when the list
 * is empty, since an empty list allows any public URL.
 */
export const allowlist = (patterns?: URLPattern[]): AllowUrl | undefined =>
  patterns?.length
    ? (url) => patterns.some((pattern) => pattern.test(url))
    : undefined;

export interface PublicUrlOptions {
  /** Reject plain http, including on redirect targets. */
  httpsOnly?: boolean;
  /** Reject URLs outside an allowlist, including on redirect targets. */
  allowUrl?: AllowUrl;
}

/**
 * Parses a URL taken from request input and rejects anything that is not a
 * public http(s) URL, so loaders that fetch it cannot read local files
 * (file://) or reach the runtime's internal network.
 */
export const parsePublicUrl = (
  src: string | URL,
  { httpsOnly = false, allowUrl }: PublicUrlOptions = {},
): URL => {
  const protocolError = () =>
    new HttpError(
      400,
      httpsOnly
        ? "URL must be an absolute https URL"
        : "URL must be an absolute http(s) URL",
    );

  let url: URL;
  try {
    url = new URL(src);
  } catch {
    throw protocolError();
  }

  if (
    url.protocol !== "https:" && (httpsOnly || url.protocol !== "http:")
  ) {
    throw protocolError();
  }

  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");

  if (
    !hostname ||
    hostname === "localhost" ||
    (!hostname.includes(".") && !hostname.startsWith("[")) ||
    INTERNAL_HOSTNAME_SUFFIXES.some((suffix) => hostname.endsWith(suffix)) ||
    isPrivateAddress(hostname)
  ) {
    throw new HttpError(403, "URL host is not allowed");
  }

  if (allowUrl && !allowUrl(url)) {
    throw new HttpError(403, "URL is not in the allowlist");
  }

  return url;
};

export type ResolveDns = (
  hostname: string,
  recordType: "A" | "AAAA",
) => Promise<string[]>;

const DOH_ENDPOINT = "https://cloudflare-dns.com/dns-query";
const DNS_RECORD_TYPE = { A: 1, AAAA: 28 } as const;

/**
 * Resolves through DNS-over-HTTPS (the JSON API), for runtimes without
 * Deno.resolveDns, such as Cloudflare Workers. Only answers of the requested
 * type are returned, so CNAME hops in the chain are skipped.
 */
export const resolveDnsOverHttps = async (
  hostname: string,
  recordType: "A" | "AAAA",
  fetcher: (input: URL, init: RequestInit) => Promise<Response> = fetch,
): Promise<string[]> => {
  const url = new URL(DOH_ENDPOINT);
  url.searchParams.set("name", hostname);
  url.searchParams.set("type", recordType);

  const response = await fetcher(url, {
    headers: { accept: "application/dns-json" },
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`DNS-over-HTTPS lookup failed: ${response.status}`);
  }

  const body = await response.json() as {
    Status?: number;
    Answer?: { type: number; data: string }[];
  };
  // Any non-zero status (NXDOMAIN, SERVFAIL...) is a failed lookup.
  if (body.Status !== 0) {
    throw new Error(`DNS-over-HTTPS lookup failed: status ${body.Status}`);
  }
  return (body.Answer ?? [])
    .filter((answer) => answer.type === DNS_RECORD_TYPE[recordType])
    .map((answer) => answer.data);
};

/** Deno.resolveDns where the runtime has it, DNS-over-HTTPS otherwise. */
const resolveDnsDefault: ResolveDns = (hostname, recordType) => {
  const native = (globalThis as { Deno?: { resolveDns?: unknown } }).Deno
    ?.resolveDns;
  return typeof native === "function"
    ? Deno.resolveDns(hostname, recordType)
    : resolveDnsOverHttps(hostname, recordType);
};

// Resolver output goes through the URL parser so it gets the same normalized
// form (bracketed, hex IPv4-mapped) that the range checks expect.
const normalizeAddress = (address: string) =>
  new URL(`http://${address.includes(":") ? `[${address}]` : address}/`)
    .hostname;

/**
 * A public name can still point at an internal address, so check what the
 * host resolves to. Returns the first checked address (IPv4 first), or
 * undefined for an IP literal.
 */
const assertPublicResolution = async (url: URL, resolveDns: ResolveDns) => {
  if (isIpLiteral(url.hostname)) return undefined;

  const results = await Promise.allSettled([
    resolveDns(url.hostname, "A"),
    resolveDns(url.hostname, "AAAA"),
  ]);
  const addresses = results.flatMap((result) =>
    result.status === "fulfilled" ? result.value.map(normalizeAddress) : []
  );

  if (addresses.length === 0) {
    throw new HttpError(502, "URL host could not be resolved");
  }
  if (addresses.some(isPrivateAddress)) {
    throw new HttpError(403, "URL host is not allowed");
  }
  return addresses[0];
};

let hostHeaderClient: unknown;

/**
 * The connection resolves the name again, so a rebinding DNS server can answer
 * public to the check above and internal to the connection. For plain http,
 * connect to the checked address and send the name as Host, which Deno only
 * honors through an HttpClient with allowHost.
 *
 * https is not pinned (fetch cannot keep SNI while dialing an IP): a rebound
 * connection fails certificate verification, so no HTTP request reaches the
 * internal address, though the TLS ClientHello does. Runtimes without Deno
 * (Cloudflare Workers) cannot reach private or metadata addresses.
 */
const pinToAddress = <Init extends RequestInit>(
  url: URL,
  address: string | undefined,
  init: Init,
): [URL, Init] => {
  const deno = (globalThis as {
    Deno?: { createHttpClient?: (options: { allowHost: boolean }) => unknown };
  }).Deno;
  if (url.protocol !== "http:" || !address || !deno) return [url, init];

  // Deno 1.x exposes createHttpClient only under --unstable-http; without it
  // the address cannot be pinned, so refuse rather than fetch unpinned.
  if (typeof deno.createHttpClient !== "function") {
    throw new HttpError(501, "Plain http URLs are not supported here");
  }
  hostHeaderClient ??= deno.createHttpClient({ allowHost: true });

  const pinned = new URL(url);
  pinned.hostname = address;
  const headers = new Headers(init.headers);
  headers.set("host", url.host);
  return [pinned, { ...init, headers, client: hostHeaderClient }];
};

type Fetcher<Init extends RequestInit> = (
  input: URL,
  init: Init,
) => Promise<Response>;

export interface FetchPublicUrlOptions<Init extends RequestInit>
  extends PublicUrlOptions {
  fetcher?: Fetcher<Init>;
  resolveDns?: ResolveDns;
}

/**
 * fetch() for URLs taken from request input: validates the URL, what its host
 * resolves to, and every redirect target, since a public URL can redirect to
 * an internal one.
 */
export const fetchPublicUrl = async <Init extends RequestInit = RequestInit>(
  src: string | URL,
  init: Init = {} as Init,
  {
    fetcher = fetch,
    resolveDns = resolveDnsDefault,
    httpsOnly,
    allowUrl,
  }: FetchPublicUrlOptions<Init> = {},
): Promise<Response> => {
  let url = parsePublicUrl(src, { httpsOnly, allowUrl });

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const address = await assertPublicResolution(url, resolveDns);

    const response = await fetcher(
      ...pinToAddress(url, address, { ...init, redirect: "manual" }),
    );
    const location = response.headers.get("location");

    if (response.status < 300 || response.status >= 400 || !location) {
      return response;
    }

    await response.body?.cancel();

    let next: URL;
    try {
      next = new URL(location, url);
    } catch {
      throw new HttpError(502, "Invalid redirect location");
    }
    url = parsePublicUrl(next, { httpsOnly, allowUrl });
  }

  throw new HttpError(502, "Too many redirects");
};

/**
 * Reads a response body, failing once it grows past `maxBytes` so a URL from
 * request input cannot exhaust memory.
 */
export const readBytesWithLimit = async (
  response: Response,
  maxBytes: number,
): Promise<Uint8Array<ArrayBuffer>> => {
  const tooLarge = () =>
    new HttpError(413, `Response is larger than ${maxBytes} bytes`);

  if (Number(response.headers.get("content-length")) > maxBytes) {
    await response.body?.cancel();
    throw tooLarge();
  }
  if (!response.body) return new Uint8Array();

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;

  for (
    let chunk = await reader.read();
    !chunk.done;
    chunk = await reader.read()
  ) {
    size += chunk.value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw tooLarge();
    }
    chunks.push(chunk.value);
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
};

/** readBytesWithLimit, decoded as UTF-8 text. */
export const readTextWithLimit = async (
  response: Response,
  maxBytes: number,
): Promise<string> =>
  new TextDecoder().decode(await readBytesWithLimit(response, maxBytes));
