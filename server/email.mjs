// Configure server-side transactional email delivery using Resend.
export function createMailer() {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!key || !from) return null;

  const url = new URL(
    process.env.APP_PUBLIC_URL ||
      process.env.RENDER_EXTERNAL_URL ||
      "http://localhost:3000",
  );

  // Require HTTPS for public application URLs while allowing local development.
  if (
    url.protocol !== "https:" &&
    !["localhost", "127.0.0.1"].includes(url.hostname)
  )
    throw new Error("APP_PUBLIC_URL must use HTTPS.");

  return {
    publicUrl: url.origin,

    // Send emails with an idempotency key and a bounded request timeout.
    async send(message, id) {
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

      if (!response.ok)
        throw new Error("Transactional email provider rejected the request.");
    },
  };
}

// Escape dynamic content before inserting it into HTML email templates.
const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

// Convert stored monetary values from cents to South African rand.
const money = (cents) => "R" + (cents / 100).toFixed(2);

// Generate consistent plain-text and branded HTML email content.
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

// Build the password recovery email with a secure reset link.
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

// Notify customers after a successful password reset and session invalidation.
export function changedMessage(email) {
  return message(email, "Your password was changed", [
    "Your Feasts at K password has been reset successfully. Previous sessions have been signed out.",
    "If you did not make this change, reset your password immediately and contact the restaurant.",
  ]);
}

// Generate an itemised order confirmation with payment and delivery details.
export function orderMessage(order, publicUrl) {
  const reference = order.id.slice(0, 8).toUpperCase();

  // Distinguish simulated payments, online payments, and cash on delivery.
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

      // Include ordered meals, quantities, prices, and selected customisations.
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

      // Present the appropriate total according to the payment method.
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

    // Include direct access to order history when a public URL is available.
    publicUrl
      ? {
          label: "View your order history",
          url: new URL("/orders", publicUrl).href,
        }
      : undefined,
  );
}

// Persist confirmation emails within the supplied transaction and prevent duplicate queue entries.
export async function queueEmail(tx, id, message) {
  await tx.run(
    "INSERT INTO email_outbox (id,message,next_attempt,attempts,claimed_until) VALUES (?,?,?,0,0) ON CONFLICT (id) DO NOTHING",
    id,
    JSON.stringify(message),
    Date.now(),
  );
}

// Process persistent email messages and retry unsuccessful delivery attempts.
export function startOutbox(db, mailer) {
  let working;
  let stopped = false;

  const flush = () => {
    // Prevent overlapping queue processing or delivery after shutdown.
    if (stopped || !mailer || working) return working;

    working = (async () => {
      // Limit each processing cycle to a maximum of 20 messages.
      for (let i = 0; i < 20; i++) {
        const now = Date.now();

        // Retrieve the next eligible unsent and unclaimed message.
        const row = await db.get(
          "SELECT id FROM email_outbox WHERE sent_at IS NULL AND next_attempt<=? AND claimed_until<=? ORDER BY next_attempt LIMIT 1",
          now,
          now,
        );

        if (!row) break;

        // Temporarily claim the message to prevent competing workers from sending it.
        const claim = await db.get(
          "UPDATE email_outbox SET claimed_until=? WHERE id=? AND sent_at IS NULL AND claimed_until<=? RETURNING message,attempts",
          now + 60000,
          row.id,
          now,
        );

        if (!claim) continue;

        try {
          await mailer.send(JSON.parse(claim.message), row.id);

          // Record successful delivery and remove stored private message content.
          await db.run(
            "UPDATE email_outbox SET sent_at=?,message='',claimed_until=0 WHERE id=?",
            Date.now(),
            row.id,
          );
        } catch {
          // Avoid logging private customer details and retry with bounded exponential backoff.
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

  // Process queued messages immediately and every 30 seconds thereafter.
  const timer = setInterval(flush, 30000);
  timer.unref();
  flush();

  return {
    flush,

    // Stop scheduled processing and allow active email operations to finish.
    async stop() {
      stopped = true;
      clearInterval(timer);
      await working;
    },
  };
}