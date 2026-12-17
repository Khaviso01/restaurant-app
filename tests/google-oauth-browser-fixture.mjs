// Disposable OAuth provider for browser verification only.
// Never include this fixture in production deployments.
import { generateKeyPairSync, sign } from "node:crypto";
import { createGoogleOAuth } from "../server/google-oauth.mjs";
import { createServer } from "../server/index.mjs";

// Configure the local test origin with an optional port override.
const origin =
  "http://127.0.0.1:" + (process.env.GOOGLE_FIXTURE_PORT || "3091");

// Generate temporary RSA keys for signing simulated Google identity tokens.
const { publicKey, privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
});

const clientId = "browser-fixture.apps.googleusercontent.com";

const jwtPart = (data) =>
  Buffer.from(JSON.stringify(data)).toString("base64url");

// Simulate Google's OAuth endpoints without external API requests.
const google = createGoogleOAuth({
  clientId,
  clientSecret: "fake-browser-test-secret",
  publicUrl: origin,

  transport: async (url, options) => {
    // Expose the temporary public signing key for token verification.
    if (url.endsWith("/certs"))
      return new Response(
        JSON.stringify({
          keys: [
            {
              ...publicKey.export({ format: "jwk" }),
              kid: "fixture-key",
              alg: "RS256",
            },
          ],
        }),
      );

    const head = jwtPart({
      alg: "RS256",
      kid: "fixture-key",
    });

    const now = Math.floor(Date.now() / 1000);

    // Construct a verified test identity with a ten-minute token lifetime.
    const body = jwtPart({
      iss: "https://accounts.google.com",
      aud: clientId,
      iat: now,
      exp: now + 600,
      nonce: options.body.get("code"),
      sub: "browser-fixture-user",
      email: "google-browser-fixture@example.test",
      email_verified: true,
      given_name: "Tendai",
      family_name: "Customer",
    });

    // Sign the simulated identity token using the temporary RSA private key.
    const signature = sign(
      "RSA-SHA256",
      Buffer.from(head + "." + body),
      privateKey,
    ).toString("base64url");

    return new Response(
      JSON.stringify({
        id_token: head + "." + body + "." + signature,
      }),
    );
  },
});

// Start an isolated restaurant server with an in-memory database
// and external payment and email services disabled.
const server = await createServer({
  dbPath: ":memory:",
  google,
  mailer: null,
  paystack: null,
  testPayments: false,
  adminCredentials: {},
});

// Restrict the browser testing fixture to the local loopback interface.
server.listen(Number(new URL(origin).port), "127.0.0.1", () =>
  console.log(origin),
);