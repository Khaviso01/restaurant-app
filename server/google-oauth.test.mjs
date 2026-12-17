import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { test } from "node:test";
import { openDatabase } from "./database.mjs";
import { createGoogleOAuth } from "./google-oauth.mjs";
import { createServer } from "./index.mjs";

// Isolated test credentials and customer profile fixtures.
const credentials = {
  email: "oauth-staff@example.test",
  password: "StaffPassword123!",
};

const details = {
  name: "Tendai",
  surname: "Customer",
  phone: "0711234567",
  address: "Example Street",
};

const clientId = "test-client.apps.googleusercontent.com";

// Exercise the complete OAuth workflow using a simulated Google provider
// with real RSA signatures and no external network requests to Google.
async function exercise(options) {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });

  const jwk = {
    ...publicKey.export({ format: "jwk" }),
    kid: "test-key",
    alg: "RS256",
    use: "sig",
  };

  const codes = new Map();
  let codeCounter = 0;

  // Simulate Google's certificate and token exchange endpoints.
  const transport = async (url, request) => {
    if (url.endsWith("/certs"))
      return new Response(JSON.stringify({ keys: [jwk] }), {
        headers: { "cache-control": "max-age=300" },
      });

    assert.equal(url, "https://oauth2.googleapis.com/token");

    const form = request.body;
    const stored = codes.get(form.get("code"));

    assert.ok(stored);
    assert.equal(form.get("client_id"), clientId);
    assert.equal(form.get("client_secret"), "fake-server-secret");
    assert.equal(
      form.get("redirect_uri"),
      "http://localhost:3000/api/auth/google/callback",
    );

    // Verify that the PKCE code verifier matches the original challenge.
    assert.equal(
      createHash("sha256")
        .update(form.get("code_verifier"))
        .digest("base64url"),
      stored.challenge,
    );

    const now = Math.floor(Date.now() / 1000);

    const claims = {
      iss: "https://accounts.google.com",
      aud: clientId,
      exp: now + 600,
      iat: now,
      nonce: stored.nonce,
      email_verified: true,
      given_name: "Tendai",
      family_name: "Customer",
      ...stored.claims,
    };

    // Generate a signed identity token with configurable claims
    // to test valid and invalid authentication responses.
    const header = Buffer.from(
      JSON.stringify({ alg: "RS256", kid: jwk.kid }),
    ).toString("base64url");

    const payload = Buffer.from(
      JSON.stringify(claims),
    ).toString("base64url");

    const signature = sign(
      "RSA-SHA256",
      Buffer.from(header + "." + payload),
      privateKey,
    ).toString("base64url");

    return new Response(
      JSON.stringify({
        id_token:
          header +
          "." +
          payload +
          "." +
          (stored.invalidSignature
            ? Buffer.alloc(256).toString("base64url")
            : signature),
      }),
    );
  };

  const google = createGoogleOAuth({
    clientId,
    clientSecret: "fake-server-secret",
    publicUrl: "http://localhost:3000",
    transport,
  });

  // Start an isolated API server with unrelated external services disabled.
  const server = await createServer({
    ...options,
    google,
    paystack: null,
    mailer: null,
    testPayments: false,
    adminCredentials: credentials,
  });

  await new Promise((resolve) =>
    server.listen(0, "127.0.0.1", resolve),
  );

  const base =
    "http://127.0.0.1:" + server.address().port + "/api";

  // Shared helper for authenticated and unauthenticated API requests.
  async function call(path, body, token) {
    const response = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token
          ? { Authorization: "Bearer " + token }
          : {}),
      },
      ...(body === undefined
        ? {}
        : { body: JSON.stringify(body) }),
    });

    return {
      status: response.status,
      data: await response.json(),
    };
  }

  // Initiate OAuth and simulate the provider callback for web or native.
  async function start(
    claims,
    {
      platform = "web",
      invalidSignature = false,
      denied = false,
    } = {},
  ) {
    const started = await call("/auth/google/start", {
      platform,
    });

    assert.equal(started.status, 200);

    const { state, secret, authorizationUrl } = started.data;
    const url = new URL(authorizationUrl);

    // Validate the authorisation URL and required OAuth security parameters.
    assert.equal(url.hostname, "accounts.google.com");
    assert.equal(url.searchParams.get("state"), state);
    assert.equal(
      url.searchParams.get("scope"),
      "openid email profile",
    );
    assert.equal(
      url.searchParams.get("code_challenge_method"),
      "S256",
    );

    assert.ok(!authorizationUrl.includes(secret));

    const code = "code-" + ++codeCounter;

    codes.set(code, {
      claims,
      invalidSignature,
      nonce: url.searchParams.get("nonce"),
      challenge: url.searchParams.get("code_challenge"),
    });

    const callbackPath =
      "/auth/google/callback?state=" +
      state +
      (denied
        ? "&error=access_denied"
        : "&code=" + code);

    const callback = await fetch(base + callbackPath, {
      redirect: "manual",
    });

    let receipt;

    // Verify browser redirects and native deep-link authentication handoffs.
    if (platform === "web") {
      assert.equal(callback.status, 302);

      const location = new URL(
        callback.headers.get("location"),
      );

      assert.equal(
        location.origin,
        "http://localhost:3000",
      );
      assert.equal(location.pathname, "/google-return");

      receipt = location.searchParams.get("receipt");
    } else {
      assert.equal(callback.status, 200);

      const html = await callback.text();

      receipt = html.match(
        /feastsatk:\/\/google-return\?receipt=([A-Za-z0-9_-]+)/,
      )?.[1];
    }

    assert.ok(receipt);

    // Reject replay attempts against an already processed callback.
    assert.equal(
      (
        await fetch(base + callbackPath, {
          redirect: "manual",
        })
      ).status,
      400,
    );

    return { state, secret, receipt };
  }

  const finish = (proof, body = {}) =>
    call("/auth/google/complete", {
      ...proof,
      ...body,
    });

  try {
    // Verify OAuth availability and reject forged callback states.
    assert.equal(
      (await call("/catalog")).data.googleAuth,
      true,
    );

    assert.equal(
      (
        await call("/auth/google/callback?state=forged")
      ).status,
      400,
    );

    const claims = {
      email: "oauth-new@example.test",
      sub: "new-google-id",
    };

    const first = await start(claims);

    // Require valid authentication proofs before completing registration.
    assert.equal(
      (await finish({ ...first, receipt: undefined })).status,
      400,
    );

    assert.equal(
      (
        await finish({
          ...first,
          secret: "x".repeat(43),
        })
      ).status,
      400,
    );

    assert.equal(
      (await finish(first)).data.status,
      "profile_required",
    );

    assert.equal(
      (
        await finish(first, {
          profile: { ...details, address: "" },
        })
      ).status,
      400,
    );

    // Ensure customer registration cannot override the verified email
    // or escalate privileges through submitted profile data.
    const created = await finish(first, {
      profile: {
        ...details,
        email: "ignored@example.test",
        role: "admin",
      },
    });

    assert.equal(created.status, 200);
    assert.equal(created.data.user.email, claims.email);
    assert.equal(created.data.user.role, "customer");
    assert.equal(created.data.created, true);

    assert.equal(
      (
        await call(
          "/profile",
          undefined,
          created.data.token,
        )
      ).data.address,
      details.address,
    );

    assert.equal(
      (
        await call(
          "/admin/menu",
          undefined,
          created.data.token,
        )
      ).status,
      403,
    );

    // Completed authentication proofs must not be reusable.
    assert.equal(
      (await finish(first, { profile: details })).status,
      400,
    );

    // Verify returning customer login and concurrent completion protection.
    const returning = await start(claims, {
      platform: "native",
    });

    const concurrent = await Promise.all([
      finish(returning),
      finish(returning),
    ]);

    assert.deepEqual(
      concurrent.map((r) => r.status).sort(),
      [200, 400],
    );

    const signedIn = concurrent.find(
      (r) => r.status === 200,
    );

    assert.equal(
      signedIn.data.user.id,
      created.data.user.id,
    );

    assert.equal(signedIn.data.created, false);

    // Existing email/password customers must prove account ownership
    // before linking their Google identity.
    const regular = await call("/register", {
      ...details,
      email: "oauth-existing@example.test",
      password: "OriginalPassword123!",
    });

    const link = await start({
      email: regular.data.user.email,
      sub: "existing-google-id",
    });

    assert.equal(
      (await finish(link)).data.status,
      "link_required",
    );

    assert.equal(
      (
        await finish(link, {
          password: "not-the-password",
        })
      ).status,
      401,
    );

    const connected = await finish(link, {
      password: "OriginalPassword123!",
    });

    assert.equal(
      connected.data.user.id,
      regular.data.user.id,
    );

    // Reject unrelated Google identities and administrator account linking.
    assert.equal(
      (
        await finish(
          await start({
            email: regular.data.user.email,
            sub: "unrelated-google-id",
          }),
        )
      ).status,
      403,
    );

    assert.equal(
      (
        await finish(
          await start({
            email: credentials.email,
            sub: "staff-google-id",
          }),
        )
      ).status,
      403,
    );

    // Reject invalid identity claims, unverified emails and expired tokens.
    for (const invalid of [
      { nonce: "wrong" },
      { aud: "other-app" },
      { email_verified: false },
      { exp: 1 },
    ]) {
      assert.equal(
        (
          await finish(
            await start({ ...claims, ...invalid }),
          )
        ).data.status,
        "failed",
      );
    }

    // Verify invalid signatures and denied consent cannot complete authentication.
    assert.equal(
      (
        await finish(
          await start(claims, {
            invalidSignature: true,
          }),
        )
      ).data.status,
      "failed",
    );

    assert.equal(
      (
        await finish(
          await start(claims, {
            denied: true,
          }),
        )
      ).data.status,
      "failed",
    );
  } finally {
    // Release server and database resources after every test run.
    await new Promise((resolve) =>
      server.close(resolve),
    );
  }
}

// Execute the complete OAuth workflow using an isolated SQLite database.
test(
  "Google OAuth signup, linking, returning login, native handoff and security checks (SQLite)",
  async () => {
    await exercise({ dbPath: ":memory:" });
  },
);

// PostgreSQL integration requires a dedicated disposable database.
// Never use the application's production DATABASE_URL or Neon database.
test(
  "Google OAuth integration (isolated PostgreSQL)",
  { skip: !process.env.TEST_GOOGLE_DATABASE_URL },
  async () => {
    const databaseUrl =
      process.env.TEST_GOOGLE_DATABASE_URL;

    const db = await openDatabase({ databaseUrl });

    try {
      // Refuse to run against a database containing existing tables.
      const tables = await db.all(
        "SELECT tablename FROM pg_tables WHERE schemaname=current_schema()",
      );

      assert.equal(
        tables.length,
        0,
        "Use a new empty disposable PostgreSQL database.",
      );
    } finally {
      await db.close();
    }

    await exercise({ databaseUrl });
  },
);

// Ensure OAuth is disabled or rejected when configuration is incomplete or unsafe.
test(
  "OAuth configuration fails closed when credentials or public origin are unsafe",
  () => {
    assert.equal(
      createGoogleOAuth({
        clientId: "",
        clientSecret: "",
      }),
      null,
    );

    assert.throws(
      () =>
        createGoogleOAuth({
          clientId: "id",
          clientSecret: "",
        }),
      /both/,
    );

    assert.throws(
      () =>
        createGoogleOAuth({
          clientId: "id",
          clientSecret: "secret",
          publicUrl: "http://example.test",
        }),
      /HTTPS/,
    );
  },
);