import type { Metadata } from "next";
import LegalPage, { LegalSection } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Terms of Service · OzIntel",
  robots: { index: false, follow: false },
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" accept={{ kind: "terms", label: "Accept Terms of Service" }}>
      <p>
        These terms cover use of OzIntel at ozintel.com.au, including alerts,
        the bottle shop, the forum, and the tools behind an approved login.
        The <a href="/operations/legal/user-agreement">User Agreement</a> covers people who
        sign up or restore an account. The{" "}
        <a href="/operations/legal/privacy">Privacy Policy</a> covers personal information.
      </p>

      <LegalSection title="The service">
        <p>
          OzIntel is a private family and business tool operated by
          L.A.S. Pty Ltd. It can send a safe-arrival or emergency text to
          contacts a person has saved, take bottle shop and coffee orders, and
          hold records for an approved account such as accounting, operations,
          and forum posts.
        </p>
        <p>
          OzIntel is not a monitored emergency service. In an emergency, call
          000. A text from this site goes only to the numbers saved on that
          account, and only if the message can be sent.
        </p>
      </LegalSection>

      <LegalSection title="Who may use it">
        <p>
          You may open the public pages, including the bottle shop, without an
          account. An OzIntel account is for an adult. It stays pending until
          L.A.S. Pty Ltd approves it. We may refuse or remove an account.
        </p>
        <p>
          The sign-up screen shows a fee of $11.00 per month. OzIntel does not
          take card payments inside the site. Any fee is arranged with
          L.A.S. Pty Ltd. Approval of an account is separate from payment.
        </p>
      </LegalSection>

      <LegalSection title="Bottle shop and coffee">
        <p>
          Prices, photos, and what is available are set by L.A.S. Pty Ltd and can
          change. An order is a request to L.A.S. Pty Ltd. It is confirmed only when
          L.A.S. Pty Ltd accepts it. You must be 18 or older to order alcohol.
        </p>
      </LegalSection>

      <LegalSection title="Records and the forum">
        <p>
          Accounting, invoices, and operations screens are record-keeping tools
          for the account that owns them. They are not tax, legal, or financial
          advice. You remain responsible for what you lodge with the ATO and
          for the figures you enter.
        </p>
        <p>
          Forum posts can be read by other approved accounts. Any approved
          account can edit or delete a post. Do not post another person’s
          private information, or anything unlawful.
        </p>
      </LegalSection>

      <LegalSection title="Acceptable use">
        <p>You must not:</p>
        <ul>
          <li>use someone else’s login, or pretend an account is yours</li>
          <li>interfere with the site, its files, or another account’s records</li>
          <li>send alerts, orders, or forum posts that are false, threatening, or unlawful</li>
          <li>use the site to store or share material you have no right to use</li>
        </ul>
      </LegalSection>

      <LegalSection title="Availability">
        <p>
          The site can be unavailable during a deploy, a phone-network failure,
          or a fault. Texts, emails, and orders can fail. Keep your own copy of
          records you must retain.
        </p>
      </LegalSection>

      <LegalSection title="Law">
        <p>
          These terms are governed by the laws of New South Wales and the
          Commonwealth of Australia. Nothing in them excludes rights that
          cannot be excluded under the Australian Consumer Law.
        </p>
        <p>
          Questions: <a href="mailto:admin@ozintel.com.au">admin@ozintel.com.au</a>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
