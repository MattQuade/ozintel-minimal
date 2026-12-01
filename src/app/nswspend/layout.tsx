import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "NSW spend",
  robots: { index: false, follow: false },
};

export default function NswSpendLayout({ children }: { children: React.ReactNode }) {
  return children;
}
