# OzIntel

Alert pad (SAFE ARRIVAL / SEND HELP) plus siloed Accounting, receipts, and operations. Live production is Fly app `ozintel-syd` in Sydney (`ozintel.com.au`). A push to GitHub `main` deploys there.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. Restore an approved account from the home screen. Accounting, receipts, and ops then ask for a 4-digit PIN (Set PIN the first time, Enter PIN after that). Unlock lasts 12 hours and refreshes while you keep using those modules. Alerts stay on restore-by-email only.

## Notes

- Truck location: an approved user can share their phone with one other approved OzIntel user. The viewer opens `/location`. Screen-lock updates need the native OzIntel Alerts app (`docs/capacitor-alerts.md`). Safe Arrival and SEND HELP are unchanged.
- Invoice lines can be GST-inclusive; GST is 1/11 (`src/lib/accounting/invoiceMath.ts`).
- `/accounting/shops` is the receipt-OCR supplier chip list, not bills.
- Receipt shop, total, GST, date, receipt #, payment, and line items use Amazon Textract AnalyzeExpense in `ap-southeast-2` (Sydney) when `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` are set. That Hubdoc-style docket breakdown is stored with the receipt in OzIntel books (not pushed to Xero). Tesseract runs only if Textract returns nothing. The IAM user needs `AmazonTextractFullAccess`. The Sydney read is JPEG quality 0.4; stored photos stay ~1280px JPEG quality 0.2.
- Persistent data lives in `data/` locally, or `OZINTEL_DATA_DIR` (`/var/data` on the Fly volume). Do not delete that path.
- PIN hashes are stored in `accounting-pins.json` next to other account data, not on the user record.
