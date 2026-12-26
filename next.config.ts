import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // tesseract.js must load its own worker/wasm from node_modules, not the bundle.
  serverExternalPackages: [
    "tesseract.js",
    "tesseract.js-core",
    "sharp",
    "@aws-sdk/client-textract",
  ],
  // Keep vendored OCR language data in the production trace/deploy.
  outputFileTracingIncludes: {
    "/api/ledger/receipts/read": ["./vendor/tessdata/**/*"],
  },
  // Phone camera JPEGs often exceed the default proxy buffer; truncated
  // multipart then fails with "Failed to parse body as FormData".
  experimental: {
    proxyClientMaxBodySize: "20mb",
    serverActions: {
      bodySizeLimit: "20mb",
    },
  },
  async headers() {
    return [
      {
        source: "/OzIntel-Alerts-1.0.4.apk",
        headers: [
          {
            key: "Content-Type",
            value: "application/vnd.android.package-archive",
          },
          {
            key: "Content-Disposition",
            value: 'attachment; filename="OzIntel-Alerts-1.0.4.apk"',
          },
        ],
      },
      {
        source: "/OzIntel-Alerts-1.0.5.apk",
        headers: [
          {
            key: "Content-Type",
            value: "application/vnd.android.package-archive",
          },
          {
            key: "Content-Disposition",
            value: 'attachment; filename="OzIntel-Alerts-1.0.5.apk"',
          },
        ],
      },
      {
        source: "/OzIntel-Alerts-1.0.6.apk",
        headers: [
          {
            key: "Content-Type",
            value: "application/vnd.android.package-archive",
          },
          {
            key: "Content-Disposition",
            value: 'attachment; filename="OzIntel-Alerts-1.0.6.apk"',
          },
        ],
      },
      {
        source: "/OzIntel-Alerts-1.0.7.apk",
        headers: [
          {
            key: "Content-Type",
            value: "application/vnd.android.package-archive",
          },
          {
            key: "Content-Disposition",
            value: 'attachment; filename="OzIntel-Alerts-1.0.7.apk"',
          },
        ],
      },
      {
        source: "/OzIntel-Alerts-1.0.8.apk",
        headers: [
          {
            key: "Content-Type",
            value: "application/vnd.android.package-archive",
          },
          {
            key: "Content-Disposition",
            value: 'attachment; filename="OzIntel-Alerts-1.0.8.apk"',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
