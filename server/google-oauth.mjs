import { createHash, createPublicKey, randomBytes, verify } from "node:crypto";

// Generate cryptographically secure tokens and SHA-256 hashes.
const token = () => randomBytes(32).toString("base64url");
const digest = (value) =>
  createHash("sha256").update(value).digest("hex");

const validToken = (value) =>
  typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);

const fail = (status, message) => {
  throw Object.assign(new Error(message), { status });
};

const expired = () =>
  fail(400, "Google sign-in expired. Please start again.");

// Limit authentication flows to a 15-minute validity period.
const lifetime = 15 * 60 * 1000;

// Enforce secure public origins while allowing local development over HTTP.
function publicOrigin(value) {
  const url = new URL(value);

  if (
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    (url.protocol !== "https:" &&
      !(
        url.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
      ))
  )
    throw new Error(
      "Google OAuth requires an HTTPS origin (HTTP localhost is allowed).",
    );

  return url.origin;
}

// Keep OAuth credentials server-side and share one callback across web and native.
export function createGoogleOAuth({
  clientId = process.env.GOOGLE_CLIENT_ID,
  clientSecret = process.env.GOOGLE_CLIENT_SECRET,
  publicUrl =
  process.env.APP_PUBLIC_URL ||
  process.env.RENDER_EXTERNAL_URL ||
  "http://localhost:3000",
  webOrigin = process.env.GOOGLE_OAUTH_WEB_ORIGIN || publicUrl,
  transport = fetch,
} = {}) {
  // Disable OAuth when credentials are absent and reject incomplete configuration.
  if (!clientId && !clientSecret) return null;

  if (!clientId || !clientSecret)
    throw new Error(
      "Set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.",
    );

  const callback =
    publicOrigin(publicUrl) + "/api/auth/google/callback";

  const webReturn =
    publicOrigin(webOrigin) + "/google-return";

  let keys = [],
    keysExpire = 0;

  // Centralise Google API requests with timeout and redirect protection.
  async function json(url, options = {}) {
    const response = await transport(url, {
      ...options,
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok)
      throw new Error("Google OAuth request failed.");

    return {
      data: await response.json(),
      headers: response.headers,
    };
  }

  // Validate Google's signed identity token instead of trusting client-submitted details.
  async function identity(idToken, nonce) {
    if (typeof idToken !== "string" || idToken.length > 16000)
      throw new Error("Missing identity token.");

    const parts = idToken.split(".");

    if (
      parts.length !== 3 ||
      !parts.every((part) => /^[A-Za-z0-9_-]+$/.test(part))
    )
      throw new Error("Invalid identity token.");

    const [head, payload, signature] = parts;

    const header = JSON.parse(Buffer.from(head, "base64url"));
    const claims = JSON.parse(Buffer.from(payload, "base64url"));

    if (header.alg !== "RS256" || typeof header.kid !== "string")
      throw new Error("Invalid signing algorithm.");

    // Cache Google's public signing keys and refresh when expired or rotated.
    if (
      Date.now() >= keysExpire ||
      !keys.some((key) => key.kid === header.kid)
    ) {
      const { data, headers } = await json(
        "https://www.googleapis.com/oauth2/v3/certs",
      );

      keys = data.keys;

      const maxAge = Number(
        headers.get("cache-control")?.match(/max-age=(\d+)/)?.[1] ||
        0,
      );

      keysExpire = Date.now() + Math.min(maxAge, 3600) * 1000;
    }

    const key = keys.find(
      (key) =>
        key.kid === header.kid &&
        key.kty === "RSA" &&
        (!key.alg || key.alg === "RS256") &&
        (!key.use || key.use === "sig"),
    );

    // Verify the RSA signature using Google's trusted public key.
    if (
      !key ||
      !verify(
        "RSA-SHA256",
        Buffer.from(head + "." + payload),
        createPublicKey({ key, format: "jwk" }),
        Buffer.from(signature, "base64url"),
      )
    )
      throw new Error("Invalid Google signature.");

    const now = Math.floor(Date.now() / 1000);

    // Validate issuer, audience, token lifetime, nonce and verified identity claims.
    if (
      !["https://accounts.google.com", "accounts.google.com"].includes(
        claims.iss,
      ) ||
      claims.aud !== clientId ||
      (claims.azp && claims.azp !== clientId) ||
      !Number.isSafeInteger(claims.exp) ||
      claims.exp <= now ||
      !Number.isSafeInteger(claims.iat) ||
      claims.iat > now + 60 ||
      (claims.nbf !== undefined &&
        (!Number.isSafeInteger(claims.nbf) || claims.nbf > now)) ||
      claims.nonce !== nonce ||
      claims.email_verified !== true ||
      typeof claims.sub !== "string" ||
      !claims.sub ||
      claims.sub.length > 255 ||
      typeof claims.email !== "string"
    )
      throw new Error("Invalid Google account claims.");

    // Normalise profile names and retain only the required identity information.
    const name = (value) =>
      typeof value === "string" ? value.trim().slice(0, 100) : "";

    return {
      sub: claims.sub,
      email: claims.email,
      name: name(claims.given_name),
      surname: name(claims.family_name),
    };
  }

  return {
    webReturn,

    // Initialise a platform-specific OAuth flow with PKCE protection.
    async start(db, platform) {
      if (!["web", "native"].includes(platform))
        fail(400, "Invalid sign-in platform.");

      const state = token(),
        secret = token(),
        verifier = token(),
        nonce = token();

      // Remove expired flows and store hashed state and redemption secrets.
      // The redemption secret remains with the originating application.
      await db.run(
        "DELETE FROM google_oauth_flows WHERE expires<=?",
        Date.now(),
      );

      await db.run(
        "INSERT INTO google_oauth_flows (state,secret_hash,verifier,nonce,platform,status,expires) VALUES (?,?,?,?,?,'pending',?)",
        digest(state),
        digest(secret),
        verifier,
        nonce,
        platform,
        Date.now() + lifetime,
      );

      const url = new URL(
        "https://accounts.google.com/o/oauth2/v2/auth",
      );

      // Construct the Google authorisation URL without exposing the redemption secret.
      url.search = new URLSearchParams({
        client_id: clientId,
        redirect_uri: callback,
        response_type: "code",
        scope: "openid email profile",
        state,
        nonce,
        prompt: "select_account",
        code_challenge: createHash("sha256")
          .update(verifier)
          .digest("base64url"),
        code_challenge_method: "S256",
      });

      return {
        authorizationUrl: url.href,
        state,
        secret,
      };
    },

    // Process Google's callback and exchange the authorisation code server-side.
    async callback(db, params) {
      const state = params.get("state");

      if (!validToken(state)) expired();

      const key = digest(state);

      const row = await db.get(
        "SELECT * FROM google_oauth_flows WHERE state=? AND expires>?",
        key,
        Date.now(),
      );

      if (!row) expired();

      // Atomically claim the callback to prevent duplicate code exchanges.
      const claim = await db.run(
        "UPDATE google_oauth_flows SET status='exchanging' WHERE state=? AND status='pending' AND expires>?",
        key,
        Date.now(),
      );

      if (!claim.changes) expired();

      // Require a separate callback receipt alongside the original secret
      // to protect authentication handoffs from unauthorised redemption.
      const receipt = token();

      {
        try {
          const code = params.get("code");

          if (params.has("error") || !code || code.length > 4096)
            throw new Error("Google sign-in cancelled.");

          const { data } = await json(
            "https://oauth2.googleapis.com/token",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/x-www-form-urlencoded",
              },
              body: new URLSearchParams({
                code,
                client_id: clientId,
                client_secret: clientSecret,
                redirect_uri: callback,
                grant_type: "authorization_code",
                code_verifier: row.verifier,
              }),
            },
          );

          const account = await identity(data.id_token, row.nonce);

          // Persist verified identity details without storing Google access
          // or refresh tokens, and clear temporary verification credentials.
          await db.run(
            "UPDATE google_oauth_flows SET status='ready',identity=?,receipt_hash=?,verifier='',nonce='' WHERE state=? AND status='exchanging'",
            JSON.stringify(account),
            digest(receipt),
            key,
          );
        } catch {
          // Record failed authentication and invalidate temporary credentials.
          await db.run(
            "UPDATE google_oauth_flows SET status='failed',receipt_hash=?,verifier='',nonce='' WHERE state=? AND status='exchanging'",
            digest(receipt),
            key,
          );
        }
      }

      return {
        platform: row.platform,
        receipt,
      };
    },

    // Validate all authentication proofs before retrieving a pending flow.
    async read(db, state, secret, receipt) {
      if (
        !validToken(state) ||
        !validToken(secret) ||
        !validToken(receipt)
      )
        expired();

      const row = await db.get(
        "SELECT * FROM google_oauth_flows WHERE state=? AND secret_hash=? AND receipt_hash=? AND expires>?",
        digest(state),
        digest(secret),
        digest(receipt),
        Date.now(),
      );

      if (!row || row.status === "consumed") expired();

      return row;
    },

    // Consume the authentication flow within the account/session transaction
    // to prevent concurrent redemption and replay attacks.
    async consume(tx, row) {
      const changed = await tx.run(
        "UPDATE google_oauth_flows SET status='consumed',identity=NULL,receipt_hash=NULL WHERE state=? AND status='ready' AND expires>?",
        row.state,
        Date.now(),
      );

      if (!changed.changes) expired();
    },
  };
}