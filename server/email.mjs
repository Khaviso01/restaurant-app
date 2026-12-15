// Send transactional email over HTTPS; secrets never reach the Expo bundles.
export function createMailer() {
  // Read email credentials only from the server environment.
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) return null;
  // Resolve the public address used for account recovery and receipt links.
  const url = new URL(
    process.env.APP_PUBLIC_URL ||
      process.env.RENDER_EXTERNAL_URL ||
      "http://localhost:3000",
  );
  // Reject an invalid application URL before enabling email delivery.
  if (
    url.protocol !== "https:" &&
    !["localhost", "127.0.0.1"].includes(url.hostname)
  )
    throw new Error("APP_PUBLIC_URL must use HTTPS.");
  return {
    publicUrl: url.origin,
    async send(message, id) {
      // Send the message with a stable idempotency key so retries cannot duplicate it.
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
          "Idempotency-Key": id,
        },
        body: JSON.stringify({ from, ...message }),
        signal: AbortSignal.timeout(10000),
      });
      // Treat a provider rejection as a delivery failure for the outbox to retry.
      if (!response.ok)
        throw new Error("Transactional email provider rejected the request.");
    },
  };
}
// Escape dynamic text before inserting customer or restaurant values into HTML.
const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const money = (cents) => "R" + (cents / 100).toFixed(2);
// Generate both plain-text and HTML versions for different email clients.
function message(to, subject, paragraphs, link) {
  const text = [
    "Feasts at K",
    subject,
    ...paragraphs,
    ...(link ? [link.label + ": " + link.url] : []),
  ].join("\n\n");
  const html =
    '<div style="background:#f0efeb;padding:32px 16px;font-family:Arial,sans-serif;color:#171717"><main style="max-width:560px;margin:auto;background:white;border-radius:24px;padding:32px"><b>feasts at k.</b><h1 style="font-size:27px;letter-spacing:-1px">' +
    escape(subject) +
    "</h1>" +
    paragraphs
      .map(
        (p) =>
          '<p style="line-height:1.6;white-space:pre-line">' +
          escape(p) +
          "</p>",
      )
      .join("") +
    (link
      ? '<p style="margin:28px 0"><a style="background:#171717;color:white;padding:14px 24px;border-radius:28px;text-decoration:none" href="' +
        escape(link.url) +
        '">' +
        escape(link.label) +
        "</a></p>"
      : "") +
    '<p style="color:#777;font-size:12px">Feasts at K · Account &amp; order notifications</p></main></div>';
  return { to: [to], subject, text, html };
}
// Create a password reset message containing the one-time recovery link.
export function resetMessage(email, url) {
  return message(
    email,
    "Reset your password",
    [
      "We received a request to reset your Feasts at K password.",
      "This secure link expires in 30 minutes and can only be used once.",
      "If you did not request a password reset, you can safely ignore this email.",
    ],
    { label: "Reset password", url },
  );
}
// Notify the account owner after a password change.
export function changedMessage(email) {
  return message(email, "Your password was changed", [
    "Your Feasts at K password has been reset successfully. Previous sessions have been signed out.",
    "If you did not make this change, reset your password immediately and contact the restaurant.",
  ]);
}
// Build the receipt from the saved order snapshot rather than current menu prices.
export function orderMessage(order, publicUrl) {
  const reference = order.id.slice(0, 8).toUpperCase();
  const test = ["test-card", "paystack-test"].includes(order.payment.mode);
  const online = order.payment.mode.startsWith("paystack-");
  return message(
    order.customerEmail,
    (test ? "[TEST] Order confirmed · #" : "Order confirmed · #") + reference,
    [
      test
        ? "This is a test order for development. No money was charged and no food will be delivered."
        : "Thank you, " +
          order.customerName +
          "! Your order has been received.",
      ...order.lines.map(
        (line) =>
          line.quantity +
          " × " +
          line.name +
          " — " +
          money(line.total) +
          (line.options.length
            ? "\n" + line.options.map((o) => o.name).join(" · ")
            : ""),
      ),
      "Subtotal: " +
        money(order.subtotal) +
        "\nDelivery: " +
        money(order.deliveryFee) +
        (test
          ? "\nTest total: "
          : online
            ? "\nTotal paid: "
            : "\nTotal due: ") +
        money(order.total),
      test
        ? online
          ? "Payment: Paystack test payment verified. No payment collected."
          : "Payment: Simulated test card. No payment collected."
        : online
          ? "Payment: Paid securely via Paystack."
          : "Payment: Cash on delivery. Please pay when your order arrives.",
      "Delivery address: " + order.address,
    ],
    publicUrl
      ? {
          label: "View your order history",
          url: new URL("/orders", publicUrl).href,
        }
      : undefined,
  );
}
// Save confirmation messages in the same transaction as the order; retry temporary failures.
export async function queueEmail(tx, id, message) {
  await tx.run(
    "INSERT INTO email_outbox (id,message,next_attempt,attempts,claimed_until) VALUES (?,?,?,0,0) ON CONFLICT (id) DO NOTHING",
    id,
    JSON.stringify(message),
    Date.now(),
  );
}
// Process queued messages separately from the HTTP request.
export function startOutbox(db, mailer) {
  let working;
  let stopped = false;
  const flush = () => {
    // Avoid overlapping outbox workers and stop cleanly during shutdown.
    if (stopped || !mailer || working) return working;
    working = (async () => {
      // Limit each flush to a small batch so the worker does not monopolize the database.
      for (let i = 0; i < 20; i++) {
        const now = Date.now();
        const row = await db.get(
          "SELECT id FROM email_outbox WHERE sent_at IS NULL AND next_attempt<=? AND claimed_until<=? ORDER BY next_attempt LIMIT 1",
          now,
          now,
        );
        if (!row) break;
        // Claim the message atomically before attempting delivery.
        const claim = await db.get(
          "UPDATE email_outbox SET claimed_until=? WHERE id=? AND sent_at IS NULL AND claimed_until<=? RETURNING message,attempts",
          now + 60000,
          row.id,
          now,
        );
        if (!claim) continue;
        // Mark the message delivered only after the provider accepts it.
        try {
          await mailer.send(JSON.parse(claim.message), row.id);
          await db.run(
            "UPDATE email_outbox SET sent_at=?,message='',claimed_until=0 WHERE id=?",
            Date.now(),
            row.id,
          );
        } catch {
          // Keep private receipt details out of logs and retry with bounded backoff.
          console.error(
            "Transactional email delivery failed; queued for retry.",
          );
          await db.run(
            "UPDATE email_outbox SET attempts=attempts+1,next_attempt=?,claimed_until=0 WHERE id=?",
            Date.now() +
              Math.min(3600000, 30000 * 2 ** Math.min(claim.attempts, 7)),
            row.id,
          );
        }
      }
    })()
      .catch(() => console.error("Email queue unavailable; will retry."))
      .finally(() => {
        working = undefined;
      });
    return working;
  };
  // Periodically retry queued messages and expose controls for immediate flushing.
  const timer = setInterval(flush, 30000);
  timer.unref();
  flush();
  return {
    flush,
    async stop() {
      stopped = true;
      clearInterval(timer);
      await working;
    },
  };
}
