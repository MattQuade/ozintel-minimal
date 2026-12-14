import type { Metadata } from "next";
import LegalPage, { LegalSection } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy · OzIntel",
  robots: { index: false, follow: false },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" accept={{ kind: "privacy", label: "Accept Privacy Policy" }}>
      <p>
        This policy explains what personal information OzIntel handles, why,
        and who can see it. OzIntel is operated by L.A.S. Pty Ltd from
        Collingullie, New South Wales. Contact{" "}
        <a href="mailto:admin@ozintel.com.au">admin@ozintel.com.au</a> for a
        copy of your information or a correction.
      </p>

      <LegalSection title="Information we hold">
        <ul>
          <li>name, email or username, and mobile number on an account</li>
          <li>whether the account is pending, approved, or blocked, and which tools it may open</li>
          <li>safe-arrival and emergency contacts: a name and a phone number</li>
          <li>the time of an alert and, if the phone provides it, a location</li>
          <li>records you enter, including invoices, receipts, employees, pay, and bank transactions sent in by Redbark</li>
          <li>forum posts and the east-coast date and time they were submitted</li>
          <li>bottle shop and coffee orders, including a name and phone number when one is given</li>
          <li>Find Someone posts. The author’s email is stored and is not shown on the public list</li>
          <li>a push subscription if you add OzIntel to your phone</li>
        </ul>
      </LegalSection>

      <LegalSection title="Why we use it">
        <p>We use this information to:</p>
        <ul>
          <li>create the account and let you restore it</li>
          <li>send alerts, bottle shop messages, and invoices you ask to send</li>
          <li>show you your own records, and show a shared operations area to a person you have shared it with</li>
          <li>show forum posts to approved accounts</li>
          <li>run the bottle shop and coffee orders</li>
          <li>keep the site working and fix faults</li>
        </ul>
        <p>We do not sell personal information.</p>
      </LegalSection>

      <LegalSection title="Where it is stored">
        <p>
          Account and record files are stored on a private disk for the
          OzIntel app in Sydney. Accounting and operations files for a login
          are kept in that login’s own folder. The list of accounts is one
          file for the platform. Forum posts are one shared file.
        </p>
        <p>
          A receipt photo may be sent to Amazon Textract in Sydney to read the
          shop name and the total. Texts are sent through MessageMedia. Invoice
          email is sent from the OzIntel mailbox. A Redbark bank feed is
          delivered into the accounting records of the account that connected
          it.
        </p>
      </LegalSection>

      <LegalSection title="Who can see it">
        <ul>
          <li>you, when that login is restored</li>
          <li>L.A.S. Pty Ltd, as the operator of OzIntel</li>
          <li>another approved login, only for Pub Ops or Logistics Ops that you share with them. Accounting is not shared that way</li>
          <li>other approved accounts, for forum posts</li>
          <li>L.A.S. Pty Ltd, for bottle shop and coffee orders</li>
          <li>the phone numbers you saved, for the text of an alert you send</li>
        </ul>
        <p>
          Keep your login private. Restore uses the email, mobile number, or
          exact name on the account.
        </p>
      </LegalSection>

      <LegalSection title="Cookies">
        <p>
          A cookie named ozintel_user_email remembers the restored login on
          that browser. An admin login and an accounting PIN each set their own
          cookie, which page scripts cannot read. Cookies are used to keep you
          signed in. They are not used for advertising.
        </p>
      </LegalSection>

      <LegalSection title="How long we keep it">
        <p>
          We keep account information while the account exists. You can ask us
          to delete the account. Forum posts stay until someone deletes them.
          Some accounting, employment, and tax records have to be kept for the
          period the law requires, even after an account is closed.
        </p>
      </LegalSection>

      <LegalSection title="Access, correction, and complaints">
        <p>
          Email <a href="mailto:admin@ozintel.com.au">admin@ozintel.com.au</a>{" "}
          to see or correct your information, or to complain about how it was
          handled. If you are not satisfied with the reply, you can contact the
          Office of the Australian Information Commissioner at oaic.gov.au.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
