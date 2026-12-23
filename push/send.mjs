// Sends one "wake up" push to your phone. No packages needed (Node 20+).
// The phone chooses the words itself (sw.js), so nothing about you is stored on GitHub.
import { sign } from "node:crypto";

if (!process.env.SHAPE_PUSH) { console.log("SHAPE_PUSH secret is not set yet. Nothing sent."); process.exit(0); }
const { sub, publicKey, jwk } = JSON.parse(process.env.SHAPE_PUSH);
const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url");
const unsigned = b64({ typ: "JWT", alg: "ES256" }) + "." + b64({ aud: new URL(sub.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 3600, sub: "https://github.com/" + (process.env.GITHUB_REPOSITORY || "shape") });
const signature = sign("sha256", Buffer.from(unsigned), { key: jwk, format: "jwk", dsaEncoding: "ieee-p1363" }).toString("base64url");

const res = await fetch(sub.endpoint, { method: "POST", headers: { TTL: "7200", Urgency: "high", Authorization: `vapid t=${unsigned}.${signature}, k=${publicKey}` } });
console.log("Push service answered", res.status);
if (!res.ok) { console.log("If this is 404 or 410, set up phone alerts again in the app and replace the secret."); process.exit(1); }
