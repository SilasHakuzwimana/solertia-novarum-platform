// Gives the local API a public address, so pawaPay's sandbox can call it back: pnpm tunnel:api
// Uses a free, temporary Cloudflare quick tunnel. The address changes every run: paste the
// printed callback URL into the sandbox dashboard (Callback URLs > Deposits) each time.
import { spawn } from "node:child_process";
import "dotenv/config";

const port = Number(process.env.PORT) || 3004;
if (process.env.PAWAPAY_ENV && process.env.PAWAPAY_ENV !== "sandbox") {
  console.error(`PAWAPAY_ENV is ${process.env.PAWAPAY_ENV}. The tunnel is for the sandbox only.`);
  process.exit(1);
}

const tunnel = spawn("cloudflared", ["tunnel", "--no-autoupdate", "--url", `http://localhost:${port}`], {
  stdio: ["ignore", "pipe", "pipe"],
});
tunnel.on("error", (err) => {
  console.error(
    err.code === "ENOENT"
      ? "cloudflared is not installed: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/"
      : err.message,
  );
  process.exit(1);
});

let shown = false;
const watch = (chunk) => {
  const text = chunk.toString();
  if (process.env.DEBUG) process.stderr.write(text);
  const found = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
  if (found && !shown) {
    shown = true;
    console.log(`\nTunnel to http://localhost:${port} is up.\n`);
    console.log("Callback URL for the pawaPay sandbox dashboard (Callback URLs > Deposits):\n");
    console.log(`  ${found[0]}/api/orders/pawapay/callback\n`);
    console.log("Keep this running while you test. Ctrl+C closes the tunnel.");
  }
};
tunnel.stdout.on("data", watch);
tunnel.stderr.on("data", watch);
tunnel.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => tunnel.kill(signal));
