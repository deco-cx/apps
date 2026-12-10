import { assertEquals } from "@std/assert";
import { hasDifferentMarketingData, utmiPageOf } from "./orderForm.ts";
import type { MarketingData } from "./types.ts";

// As VTEX answers: lowercase `utmipage`, nulls for empty fields.
const fromVtex = {
  utmSource: "newsletter",
  utmMedium: null,
  utmCampaign: null,
  utmipage: null,
  utmiPart: "hero::mobile",
  utmiCampaign: null,
  coupon: "SAVE10",
  marketingTags: ["vip-customer"],
} as unknown as MarketingData;

// As the cart loader builds it from that cart and the segment.
const sameAsLoader: MarketingData = {
  utmSource: "newsletter",
  utmMedium: undefined,
  utmCampaign: undefined,
  utmiPage: undefined,
  utmiPart: "hero::mobile",
  utmiCampaign: undefined,
  coupon: "SAVE10",
  marketingTags: ["vip-customer"],
};

Deno.test("no write when only VTEX's spelling and nulls differ", () => {
  assertEquals(hasDifferentMarketingData(fromVtex, sameAsLoader), false);
});

Deno.test("no write when marketingTags is an equal copy", () => {
  assertEquals(
    hasDifferentMarketingData(fromVtex, {
      ...sameAsLoader,
      marketingTags: [...sameAsLoader.marketingTags!],
    }),
    false,
  );
});

Deno.test("writes when a utm field really changes", () => {
  assertEquals(
    hasDifferentMarketingData(fromVtex, {
      ...sameAsLoader,
      utmCampaign: "bf",
    }),
    true,
  );
});

Deno.test("reads VTEX's utmipage when comparing utmiPage", () => {
  const withPage = {
    ...fromVtex,
    utmipage: "home",
  } as unknown as MarketingData;
  assertEquals(
    hasDifferentMarketingData(withPage, { ...sameAsLoader, utmiPage: "home" }),
    false,
  );
  assertEquals(
    hasDifferentMarketingData(withPage, { ...sameAsLoader, utmiPage: "plp" }),
    true,
  );
});

Deno.test("writes when the tags change", () => {
  assertEquals(
    hasDifferentMarketingData(fromVtex, { ...sameAsLoader, marketingTags: [] }),
    true,
  );
});

Deno.test("keeps VTEX's utmipage when the segment has no utmi_page", () => {
  const withPage = {
    ...fromVtex,
    utmipage: "home",
  } as unknown as MarketingData;
  // What the cart loader builds without utmi_page in the segment.
  const built = { ...sameAsLoader, utmiPage: utmiPageOf(withPage) };
  assertEquals(built.utmiPage, "home");
  assertEquals(hasDifferentMarketingData(withPage, built), false);
});
