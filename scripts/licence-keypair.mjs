// Makes the key pair that signs licence files: pnpm licence-keypair
// The private key goes into LICENCE_PRIVATE_KEY on the server, and nowhere else.
// The public key goes into each app, which checks licence files with it offline.
// Make it once. A new pair makes every licence file already issued invalid until the app goes online again.
import { generateKeyPairSync } from "node:crypto";

const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const secret = privateKey.export({ type: "pkcs8", format: "pem" }).trim();
const shared = publicKey.export({ type: "spki", format: "pem" }).trim();

console.log("# Server environment (Vercel: Settings > Environment Variables). Keep it secret.");
console.log(`LICENCE_PRIVATE_KEY="${secret.replace(/\n/g, "\\n")}"`);
console.log("\n# Public key for the apps. Also served at /api/licences/public-key.");
console.log(shared);
