import { createHmac, timingSafeEqual } from "node:crypto";

// Only the server holds the secret key. Card entry happens on Paystack's hosted page.
export function createPaystack({
  secret = process.env.PAYSTACK_SECRET_KEY,
  mode = process.env.PAYSTACK_MODE || "test",
  publicUrl = process.env.APP_PUBLIC_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    "http://localhost:3000",
  webhookSecret = process.env.PAYSTACK_WEBHOOK_SECRET,
  transport = fetch,
} = {}) {
  // Disable hosted checkout when the restaurant has not supplied a secret key.
  if (!secret) return null;
  // Ensure the private key belongs to the configured test or live environment.
  if (
    !["test", "live"].includes(mode) ||
    !secret.startsWith("sk_" + mode + "_")
  )
    throw new Error(
      "PAYSTACK_SECRET_KEY must match PAYSTACK_MODE (test or live).",
    );
  const origin = new URL(publicUrl);
  // Require HTTPS for live payments while allowing local test environments.
  if (
    !["http:", "https:"].includes(origin.protocol) ||
    (mode === "live" && origin.protocol !== "https:")
  )
    throw new Error(
      "Live Paystack checkout requires a public HTTPS APP_PUBLIC_URL.",
    );
  // Translate upstream failures into a gateway error for the API consumer.
  const fail = (message) => {
    throw Object.assign(new Error(message), { status: 502 });
  };
  // Centralise authenticated requests to Paystack using a bounded request timeout.
  async function request(path, body) {
    let response, result;
    try {
      response = await transport("https://api.paystack.co" + path, {
        method: body ? "POST" : "GET",
        headers: {
          Authorization: "Bearer " + secret,
          "Content-Type": "application/json",
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(15000),
      });
      result = await response.json();
    } catch {
      // Preserve the existing transaction reference after a connection failure.
      fail(
        "Could not reach Paystack. Please retry without starting another payment.",
      );
    }
    // Treat incomplete or rejected gateway responses as failures, even on HTTP 200.
    if (!response.ok || result.status !== true || !result.data)
      fail(
        "Paystack could not complete this request. Please check your payment status or try again.",
      );
    return result.data;
  }
  return {
    mode,
    // Initialise hosted card checkout with server-calculated totals in cents.
    async initialize(order, reference) {
      const data = await request("/transaction/initialize", {
        email: order.customerEmail,
        amount: order.total,
        currency: "ZAR",
        reference,
        channels: ["card"],
        callback_url: new URL("/api/paystack/callback", origin).href,
      });
      let url;
      try {
        url = new URL(data.authorization_url);
      } catch {
        fail("Invalid Paystack checkout response.");
      }
      // Validate the transaction reference and trusted checkout destination.
      if (
        data.reference !== reference ||
        url.protocol !== "https:" ||
        url.hostname !== "checkout.paystack.com"
      )
        fail("Invalid Paystack checkout response.");
      return url.href;
    },
    // Retrieve transaction details directly from Paystack for server-side verification.
    verify: (reference) =>
      request("/transaction/verify/" + encodeURIComponent(reference)),
    // New timestamped signatures and legacy raw-body signatures are both supported.
    validWebhook(raw, headers) {
      // Compare SHA-512 signatures in constant time after checking their format.
      const matches = (provided, expected) =>
        typeof provided === "string" &&
        /^[a-f0-9]{128}$/i.test(provided) &&
        timingSafeEqual(
          Buffer.from(provided, "hex"),
          Buffer.from(expected, "hex"),
        );
      const modern = headers["paystack-signature"];
      // Prefer a timestamped signature when the webhook supplies one.
      if (modern) {
        if (!webhookSecret || typeof modern !== "string") return false;
        const entries = modern.split(",").map((value) => value.trim());
        const timestamp = entries
          .find((part) => part.startsWith("t="))
          ?.slice(2);
        // Reject malformed timestamps and signatures outside the five-minute window.
        if (
          !/^\d+$/.test(timestamp || "") ||
          Math.abs(Date.now() / 1000 - Number(timestamp)) > 300
        )
          return false;
        // Calculate the expected signature from the timestamp and original request bytes.
        const expected = createHmac("sha512", webhookSecret)
          .update(timestamp + ".")
          .update(raw)
          .digest("hex");
        // Accept only a supplied v1 signature that matches the computed digest.
        return entries
          .filter((part) => part.startsWith("v1="))
          .some((part) => matches(part.slice(3).split(":").pop(), expected));
      }
      // Support legacy webhook authentication using the Paystack secret key.
      return matches(
        headers["x-paystack-signature"],
        createHmac("sha512", secret).update(raw).digest("hex"),
      );
    },
  };
}
