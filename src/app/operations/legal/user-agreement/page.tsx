import type { Metadata } from "next";
import LegalPage, { LegalSection } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "User Agreement · OzIntel",
  robots: { index: false, follow: false },
};

export default function UserAgreementPage() {
  return (
    <LegalPage title="User Agreement">
      <p>
        This agreement is between you and Collingullie Hotel for an OzIntel
        account. You accept it when you submit a sign-up, or when you restore
        an account that has already been approved. The{" "}
        <a href="/operations/legal/terms">Terms of Service</a> and the{" "}
        <a href="/operations/legal/privacy">Privacy Policy</a> also apply.
      </p>

      <LegalSection title="Your account">
        <p>
          Sign-up asks for your name, an email or username, and a mobile
          number. The account cannot be used for the private tools until
          Collingullie Hotel approves it. We may leave it pending, approve it,
          or block it.
        </p>
        <p>
          The sign-up button shows $11.00 per month. OzIntel does not collect
          card payments in the site. If that fee applies to you, it is arranged
          with Collingullie Hotel. Paying a fee does not by itself approve the
          account.
        </p>
        <p>
          Restore signs you in with the email, mobile number, or exact name on
          the account. That login is the key to the account. Do not share it.
          Tell us if you think someone else is using it.
        </p>
      </LegalSection>

      <LegalSection title="What you are responsible for">
        <p>You agree that:</p>
        <ul>
          <li>the name and mobile number you give are yours, or you are allowed to use them</li>
          <li>contacts you save for alerts are people you may text</li>
          <li>figures, receipts, invoices, and notes you enter are yours to enter</li>
          <li>you will not use the account to look at another person’s records unless they have shared that operations area with you</li>
          <li>forum text you post can be read, edited, or deleted by any other approved account</li>
        </ul>
      </LegalSection>

      <LegalSection title="Alerts">
        <p>
          Safe arrival and emergency alerts go to the contacts saved on your
          account. If your phone provides a location, that location can be
          included in the message. Alerts are not monitored by a call centre.
          Call 000 in an emergency.
        </p>
      </LegalSection>

      <LegalSection title="Your material">
        <p>
          You keep ownership of the text, photos, and records you put into your
          account. You give Collingullie Hotel permission to store them, show
          them back to your login, send an alert or invoice you ask to send,
          and show a forum post to other approved accounts.
        </p>
        <p>
          Accounting and operations files for your login are kept separately
          from other accounts, except where you share Pub Ops or Logistics Ops
          with another approved login. Accounting records are not shared that
          way.
        </p>
      </LegalSection>

      <LegalSection title="Stopping the account">
        <p>
          You may ask us to close the account by emailing{" "}
          <a href="mailto:admin@ozintel.com.au">admin@ozintel.com.au</a>. We
          may suspend or remove an account that breaks the{" "}
          <a href="/operations/legal/terms">Terms of Service</a>, or that we can no longer
          support. Closing an account does not remove records you were already
          required to keep for tax or employment.
        </p>
      </LegalSection>

      <LegalSection title="Liability">
        <p>
          OzIntel is provided as a working tool for the hotel and its approved
          users. To the extent the Australian Consumer Law allows, Collingullie
          Hotel is not liable for lost profits, lost records, a failed text, or
          a decision you make from figures in the site. Nothing in this
          agreement excludes consumer guarantees or other rights that cannot
          legally be excluded.
        </p>
        <p>
          This agreement is governed by the laws of New South Wales and the
          Commonwealth of Australia.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
