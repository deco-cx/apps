import { Head } from "$fresh/runtime.ts";
import { DEFAULT_CDN, INTEGRITY } from "../integrity.ts";
import { AppContext, Extension } from "../mod.ts";
import { useScript } from "@deco/deco/hooks";
const script = (extensions: Extension[]) => {
  if (extensions.length > 0) {
    if (document.readyState === "complete") {
      document.body.setAttribute("hx-ext", extensions.join(","));
      return;
    }
    globalThis.onload = () => {
      document.body.setAttribute("hx-ext", extensions.join(","));
    };
  }
};
interface Props {
  version: string;
  cdn: string;
  extensions: Extension[];
  /** Hashes that add to, or replace, the known ones. */
  integrity?: Record<string, string>;
}
function Section({ version, cdn, extensions, integrity }: Props) {
  // The known hashes are for the bytes DEFAULT_CDN serves, so they are not
  // used with another CDN.
  const known = cdn === DEFAULT_CDN ? INTEGRITY[version] : undefined;
  const sri = (name: string) => integrity?.[name] || known?.[name];
  return (
    <Head>
      <script
        dangerouslySetInnerHTML={{ __html: useScript(script, extensions) }}
      />
      <script
        defer
        src={`${cdn}/htmx.org@${version}`}
        integrity={sri("htmx")}
        crossOrigin="anonymous"
      />
      {extensions.map((ext) => (
        <script
          defer
          src={`${cdn}/htmx.org@${version}/dist/ext/${ext}.js`}
          integrity={sri(ext)}
          crossOrigin="anonymous"
        />
      ))}
    </Head>
  );
}
export const loader = (
  _props: unknown,
  _req: Request,
  ctx: AppContext,
): Props => {
  return {
    version: ctx.version!,
    cdn: ctx.cdn!,
    extensions: ctx.extensions!,
    integrity: ctx.integrity,
  };
};
export default Section;
