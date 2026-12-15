// Isolated browser test fixture: never use this server for production.
import { createServer } from "../server/index.mjs";
import { appendFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const port = Number(process.env.PORT || 3000);
const folder = mkdtempSync(join(tmpdir(), "feasts-browser-"));
const capture = process.env.FEASTS_EMAIL_CAPTURE;
if (!capture) throw new Error("Set FEASTS_EMAIL_CAPTURE to a temporary file.");
// A disposable fake gateway exercises the app without submitting payments to Paystack.
const charges = new Map();
const paystack =
  process.env.ENABLE_MOCK_PAYSTACK === "true"
    ? {
        mode: "test",
        async initialize(order, reference) {
          charges.set(reference, {
            reference,
            amount: order.total,
            domain: "test",
            currency: "ZAR",
            channel: "card",
            customer: { email: order.customerEmail },
            status: charges.size === 0 ? "failed" : "success",
            paid_at: new Date().toISOString(),
            authorization: { brand: "visa", last4: "4081" },
          });
          return "https://checkout.paystack.com/" + reference;
        },
        verify: async (reference) => charges.get(reference),
        validWebhook: () => false,
      }
    : null;
const server = await createServer({
  paystack,
  dbPath: join(folder, "db.sqlite"),
  testPayments: process.env.ENABLE_TEST_PAYMENTS === "true",
  adminCredentials: {
    email: "staff@example.test",
    password: "StrongStaff123!",
  },
  mailer: {
    publicUrl: "http://localhost:" + port,
    send: async (message, id) =>
      appendFileSync(capture, JSON.stringify({ ...message, id }) + "\n"),
  },
});
server.listen(port, "127.0.0.1", () =>
  console.log("Isolated browser test server ready."),
);
process.on("SIGTERM", () =>
  server.close(() => rmSync(folder, { recursive: true, force: true })),
);
