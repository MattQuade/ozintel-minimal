"use client";

import BottleShopCategoryPage from "@/app/bottleshop/[category]/page";

/** Direct address for espresso customers. Same coffee page, without the pub shop. */
export default function JsEspressoBarPage() {
  return <BottleShopCategoryPage fixedCategory="coffee" standalone />;
}
