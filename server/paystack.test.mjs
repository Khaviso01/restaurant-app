import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { createServer } from "./index.mjs";
import { createPaystack } from "./paystack.mjs";

// Reusable customer and administrator fixtures for isolated payment testing.
const account = {
  name: "Paystack",
  surname: "Tester",
  email: "paystack@example.test",
  password: "StrongPass123!",
  phone: "0711234567",
  address: "12 Test Street",
};

const adminCredentials = {
  email: "staff@example.test",
  password: "StrongStaff123!",
};

const basket = {
  requestId: "payment-one",
  address: account.address,
  expectedTotal: 11400,
  lines: [{ foodId: "burger", quantity: 1, selections: { side: ["fries"] } }],
};

// Validate the Paystack API contract and webhook authentication without external requests.
test("Paystack request contract and raw webhook signatures, without real network calls", async () => {
  const secret = "sk_test_fake",
    wh = "whsec_fake";

  const calls = [];

  // Inject a simulated HTTP transport to capture outgoing payment requests.
  const gateway = createPaystack({
    secret,
    webhookSecret: wh,
    mode: "test",
    publicUrl: "http://localhost:3000",
    transport: async (url, options) => {
      calls.push({ url, options });

      const data = options.body ? JSON.parse(options.body) : {};

      return new Response(
        JSON.stringify({
          status: true,
          data: {
            reference: data.reference,
            authorization_url: "https://checkout.paystack.com/test",
          },
        }),
        { status: 200 },
      );
    },
  });

  // Verify hosted checkout initialisation and the expected request payload.
  assert.equal(
    await gateway.initialize(
      { customerEmail: account.email, total: 11400 },
      "feasts-123",
    ),
    "https://checkout.paystack.com/test",
  );

  assert.deepEqual(JSON.parse(calls[0].options.body), {
    email: account.email,
    amount: 11400,
    currency: "ZAR",
    reference: "feasts-123",
    channels: ["card"],
    callback_url: "http://localhost:3000/api/paystack/callback",
  });

  assert.equal(calls[0].options.headers.Authorization, "Bearer sk_test_fake");

  // Validate legacy webhook signatures against the original request bytes.
  const raw = Buffer.from('{"event":"charge.success"}');

  const legacy = createHmac("sha512", secret).update(raw).digest("hex");

  assert.ok(gateway.validWebhook(raw, { "x-paystack-signature": legacy }));

  // Reject modified webhook payloads even when the original signature is supplied.
  assert.ok(
    !gateway.validWebhook(Buffer.from("changed"), {
      "x-paystack-signature": legacy,
    }),
  );

  // Generate and validate a timestamped webhook signature.
  const t = Math.floor(Date.now() / 1000);

  const signature = createHmac("sha512", wh)
    .update(t + ".")
    .update(raw)
    .digest("hex");

  assert.ok(
    gateway.validWebhook(raw, {
      "paystack-signature": "t=" + t + ",v1=whk_example:" + signature,
    }),
  );

  // Reject expired timestamps without falling back to legacy authentication.
  assert.ok(
    !gateway.validWebhook(raw, {
      "paystack-signature": "t=1,v1=whk_example:" + signature,
      "x-paystack-signature": legacy,
    }),
  );

  // Reject mismatched API credentials and insecure live checkout configuration.
  assert.throws(() => createPaystack({ secret: "sk_live_fake" }));

  assert.throws(() =>
    createPaystack({
      secret: "sk_live_fake",
      mode: "live",
      publicUrl: "http://localhost:3000",
    }),
  );
});

// Exercise the complete payment workflow using simulated test and live environments.
for (const mode of ["test", "live"])
  test(
    "verified Paystack " +
      mode +
      " orders, ownership, tamper protection, idempotency and COD",
    async () => {
      const charges = new Map(),
        messages = [];

      let starts = 0;

      // Simulate gateway transactions without processing real card payments.
      const paystack = {
        mode,

        async initialize(order, reference) {
          starts++;

          charges.set(reference, {
            reference,
            domain: mode,
            amount: order.total,
            currency: "ZAR",
            channel: "card",
            customer: { email: order.customerEmail },
            status: "pending",
            paid_at: new Date().toISOString(),
            authorization: {
              last4: "4081",
              brand: "visa",
              authorization_code: "do-not-store",
            },
          });

          return "https://checkout.paystack.com/test";
        },

        async verify(reference) {
          return charges.get(reference);
        },

        validWebhook: (_raw, headers) =>
          headers["x-paystack-signature"] === "fixture-signature",
      };

      // Start an isolated backend with simulated payments and email delivery.
      const server = await createServer({
        dbPath: ":memory:",
        testPayments: false,
        paystack,
        adminCredentials,
        mailer: {
          publicUrl: "http://localhost:3000",
          send: async (m) => messages.push(m),
        },
      });

      await new Promise((r) => server.listen(0, "127.0.0.1", r));

      const base = "http://127.0.0.1:" + server.address().port + "/api";

      // Reusable API request helper with optional authentication and custom headers.
      async function call(path, method = "GET", body, token, extra = {}) {
        const r = await fetch(base + path, {
          method,
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: "Bearer " + token } : {}),
            ...extra,
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        });

        return { status: r.status, data: await r.json() };
      }

      try {
        // Confirm Paystack availability and removal of legacy test cards.
        const catalog = await call("/catalog");

        assert.equal(catalog.data.paystack.mode, mode);
        assert.equal(catalog.data.cards, undefined);

        assert.equal(
          (await call("/paystack/initialize", "POST", basket)).status,
          401,
        );

        // Create separate customer accounts for payment ownership testing.
        const registered = await call("/register", "POST", account);

        assert.equal(registered.status, 201);

        const token = registered.data.token;

        assert.equal(registered.data.user.cardId, undefined);

        const other = (
          await call("/register", "POST", {
            ...account,
            email: "other@example.test",
          })
        ).data.token;

        const staff = (await call("/login", "POST", adminCredentials)).data
          .token;

        // Reject manipulated checkout totals before initiating payment.
        assert.equal(
          (
            await call(
              "/paystack/initialize",
              "POST",
              { ...basket, expectedTotal: 1 },
              token,
            )
          ).status,
          409,
        );

        const initialized = await call(
          "/paystack/initialize",
          "POST",
          basket,
          token,
        );

        assert.equal(initialized.status, 200, JSON.stringify(initialized.data));

        const reference = initialized.data.reference;

        assert.equal(initialized.data.total, 11400);

        // Reuse an active payment reference instead of creating another transaction.
        assert.equal(
          (
            await call(
              "/paystack/initialize",
              "POST",
              { ...basket, requestId: "new-request" },
              token,
            )
          ).data.reference,
          reference,
        );

        assert.equal(starts, 1);

        // Prevent cash-on-delivery checkout while a card payment remains unresolved.
        assert.equal(
          (
            await call(
              "/orders",
              "POST",
              {
                ...basket,
                requestId: "cod-blocked",
                paymentMethod: "cash-on-delivery",
              },
              token,
            )
          ).status,
          409,
        );

        assert.equal(
          (await call("/orders", "GET", undefined, token)).data.length,
          0,
        );

        // Prevent another customer from accessing the payment transaction.
        assert.equal(
          (await call("/paystack/verify", "POST", { reference }, other)).status,
          404,
        );

        assert.equal(
          (await call("/paystack/verify", "POST", { reference }, token)).data
            .status,
          "pending",
        );

        // Simulate a successful gateway response containing an incorrect payment amount.
        const charge = charges.get(reference);

        charge.status = "success";
        charge.amount = 1;

        assert.equal(
          (await call("/paystack/verify", "POST", { reference }, token)).status,
          409,
        );

        assert.equal(
          (await call("/orders", "GET", undefined, token)).data.length,
          0,
        );

        // Restore the correct amount and reject unauthenticated webhook requests.
        charge.amount = 11400;

        const webhook = { event: "charge.success", data: { reference } };

        assert.equal(
          (await call("/paystack/webhook", "POST", webhook)).status,
          401,
        );

        // Simulate concurrent verification and webhook requests to test idempotency.
        const results = await Promise.all([
          call("/paystack/verify", "POST", { reference }, token),
          call("/paystack/webhook", "POST", webhook, undefined, {
            "x-paystack-signature": "fixture-signature",
          }),
          call("/paystack/verify", "POST", { reference }, token),
        ]);

        assert.equal(results[0].status, 200, JSON.stringify(results[0].data));

        const placed = results[0].data.order;

        // Verify the recorded payment environment and successful payment status.
        assert.equal(placed.payment.mode, "paystack-" + mode);

        assert.equal(
          placed.payment.status,
          mode === "test" ? "Paid (test)" : "Paid",
        );

        // Retain limited card metadata without exposing the authorisation code.
        assert.equal(placed.payment.last4, "4081");
        assert.equal(placed.payment.authorization_code, undefined);

        // Ensure concurrent payment processing creates only one order.
        assert.equal(
          (await call("/orders", "GET", undefined, token)).data.length,
          1,
        );

        assert.equal(
          (await call("/admin/orders", "GET", undefined, staff)).data.length,
          1,
        );

        // Verify administrators can process successfully paid orders.
        assert.equal(
          (
            await call(
              "/admin/orders/" + placed.id,
              "PUT",
              { status: "Preparing" },
              staff,
            )
          ).status,
          200,
        );

        // Prevent cancellation of live paid orders before refund resolution.
        if (mode === "live")
          assert.equal(
            (
              await call(
                "/admin/orders/" + placed.id,
                "PUT",
                { status: "Cancelled" },
                staff,
              )
            ).status,
            409,
          );

        // Validate the gateway callback redirect to the customer payment return screen.
        const callback = await fetch(
          base + "/paystack/callback?reference=" + reference,
          { redirect: "manual" },
        );

        assert.equal(callback.status, 302);

        assert.equal(
          callback.headers.get("location"),
          "/payment-return?reference=" + reference,
        );

        // Simulate a declined transaction and verify that no additional order is created.
        const failure = await call(
          "/paystack/initialize",
          "POST",
          { ...basket, requestId: "declined" },
          token,
        );

        charges.get(failure.data.reference).status = "failed";

        assert.equal(
          (
            await call(
              "/paystack/verify",
              "POST",
              { reference: failure.data.reference },
              token,
            )
          ).data.status,
          "failed",
        );

        assert.equal(
          (await call("/orders", "GET", undefined, token)).data.length,
          1,
        );

        // Confirm cash-on-delivery checkout becomes available after payment failure.
        const cod = await call(
          "/orders",
          "POST",
          { ...basket, requestId: "cash", paymentMethod: "cash-on-delivery" },
          token,
        );

        assert.equal(cod.status, 201, JSON.stringify(cod.data));
        assert.equal(cod.data.payment.status, "Due on delivery");

        // Allow asynchronous email processing and verify duplicate receipt prevention.
        await new Promise((r) => setTimeout(r, 100));

        assert.equal(
          messages.filter((m) =>
            m.subject.includes(placed.id.slice(0, 8).toUpperCase()),
          ).length,
          1,
        );
      } finally {
        // Shut down the isolated backend regardless of the test outcome.
        await new Promise((r) => server.close(r));
      }
    },
  );