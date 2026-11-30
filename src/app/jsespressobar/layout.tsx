import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "J&S Espresso Bar",
  description: "Order from J&S Espresso Bar. Pay and collect at the van.",
};

export default function JsEspressoBarLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
