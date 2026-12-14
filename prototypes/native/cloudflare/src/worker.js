function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
}

function decodeJson(value) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
}

async function verifyAccessToken(request, env) {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return false;

  try {
    const segments = token.split(".");
    if (segments.length !== 3) return false;
    const [encodedHeader, encodedPayload, encodedSignature] = segments;
    if (!encodedHeader || !encodedPayload || !encodedSignature) return false;

    const header = decodeJson(encodedHeader);
    const claims = decodeJson(encodedPayload);
    if (header.alg !== "RS256" || !header.kid) return false;

    const issuer = `https://${env.ACCESS_TEAM_DOMAIN}`;
    const now = Math.floor(Date.now() / 1000);
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (claims.iss !== issuer || !audiences.includes(env.ACCESS_AUD)) return false;
    if (typeof claims.exp !== "number" || claims.exp <= now) return false;
    if (typeof claims.nbf === "number" && claims.nbf > now) return false;

    const response = await fetch(`${issuer}/cdn-cgi/access/certs`);
    if (!response.ok) return false;
    const jwks = await response.json();
    const jwk = jwks.keys?.find((key) => key.kid === header.kid);
    if (!jwk) return false;

    const publicKey = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const signedContent = new TextEncoder().encode(`${encodedHeader}.${encodedPayload}`);
    const signatureBytes = decodeBase64Url(encodedSignature);
    const signatureBuffer = new ArrayBuffer(signatureBytes.byteLength);
    new Uint8Array(signatureBuffer).set(signatureBytes);
    return crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      publicKey,
      signatureBuffer,
      signedContent,
    );
  } catch {
    return false;
  }
}

import { DurableObject } from "cloudflare:workers";

const PORT = 8787;
const INSTANCE_ID = "phase4-benchmark";
const INACTIVITY_TIMEOUT_MS = 60_000;

export class FFmpegContainer extends DurableObject {
  async fetch(request) {
    const container = this.ctx.container;
    if (!container) return new Response("Container binding unavailable", { status: 503 });

    if (!container.running) container.start();
    await container.setInactivityTimeout(INACTIVITY_TIMEOUT_MS);

    const upstream = container.getTcpPort(PORT);
    let ready = false;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      try {
        const health = await upstream.fetch("http://container/health");
        if (health.ok) {
          ready = true;
          break;
        }
      } catch {
        // The image can still be provisioning or the HTTP process starting.
      }
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
    if (!ready) return new Response("FFmpeg container did not become ready", { status: 503 });
    return upstream.fetch(request);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!(await verifyAccessToken(request, env))) {
      return new Response("Unauthorized", {
        status: 401,
        headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" },
      });
    }
    if (
      !(url.pathname === "/health" && request.method === "GET") &&
      !/^\\/jobs\\/[a-zA-Z0-9_-]{8,80}(?:\\/(video|audio|render))?$/.test(url.pathname)
    ) {
      return new Response("Not found", { status: 404 });
    }
    return env.FFMPEG_CONTAINER.getByName(INSTANCE_ID).fetch(request);
  },
};
