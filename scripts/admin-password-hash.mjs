#!/usr/bin/env node
// Prints an ADMIN_PASSWORD_HASH value for /4dm1n:
//   scrypt:16384:8:1:<salt>:<hash>   (salt and hash in base64url, 64-byte key)
//
//   node scripts/admin-password-hash.mjs
//
// In a terminal it asks for the password twice without echoing it. It also reads a password
// piped on standard input. Only the hash is printed; put it in ADMIN_PASSWORD_HASH (Vercel and
// .env.local) and redeploy. Never commit the password or paste it anywhere.
import { randomBytes, scryptSync } from "node:crypto";

const N = 16384;
const r = 8;
const p = 1;
const KEY_LENGTH = 64;

/** Reads one line from a TTY without echoing it. */
function askHidden(prompt) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    process.stderr.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const done = (fn) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.off("data", onData);
      process.stderr.write("\n");
      fn();
    };
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") return done(() => resolve(value));
        if (ch === "\u0003") return done(() => reject(new Error("Cancelled")));
        if (ch === "\u007f" || ch === "\b") value = value.slice(0, -1);
        else if (ch >= " ") value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

async function readPiped() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8").replace(/\r?\n$/, "");
}

let password;
try {
  if (process.stdin.isTTY) {
    password = await askHidden("Admin password: ");
    const again = await askHidden("Again: ");
    if (password !== again) throw new Error("The two entries differ.");
  } else {
    password = await readPiped();
  }
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

if (!password) {
  console.error("Empty password; nothing printed.");
  process.exit(1);
}
if (password.length < 12) console.error("Warning: under 12 characters. A long passphrase you haven't used anywhere else is safer.");

// The site normalizes to NFC before checking, so a password typed on another keyboard still matches.
const salt = randomBytes(16);
const hash = scryptSync(password.normalize("NFC"), salt, KEY_LENGTH, { N, r, p });
process.stdout.write(`scrypt:${N}:${r}:${p}:${salt.toString("base64url")}:${hash.toString("base64url")}\n`);
