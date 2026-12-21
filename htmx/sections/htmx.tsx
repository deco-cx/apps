import { Head } from "$fresh/runtime.ts";
import { htmxScripts, type SiteIntegrity } from "../integrity.ts";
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
  /** Hashes that add to, or replace, the known ones for this version. */
  integrity?: SiteIntegrity;
}
function Section({ version, cdn, extensions, integrity }: Props) {
  return (
    <Head>
      <script
        dangerouslySetInnerHTML={{ __html: useScript(script, extensions) }}
      />
      {htmxScripts({ version, cdn, extensions, integrity }).map((tag) => (
        <script
          defer
          src={tag.src}
          integrity={tag.integrity}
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
