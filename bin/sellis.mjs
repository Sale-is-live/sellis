#!/usr/bin/env node
// sellis demo            runs the example on your computer (scripted answers, no key)
// sellis add <folder>    copies SELLIS into your site's public folder and prints the line to paste
import { cpSync, existsSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [command, ...rest] = process.argv.slice(2);

if (command === "demo") {
  const { start } = await import("../server/server.mjs");
  start();
} else if (command === "add" && rest[0]) {
  const target = resolve(rest[0]);
  if (!existsSync(target) || !statSync(target).isDirectory()) {
    console.error(`There is no folder ${target}. Give the folder your site serves files from, for example: sellis add public`);
    process.exit(1);
  }
  const into = join(target, "sellis");
  cpSync(join(root, "dist"), into, { recursive: true });
  for (const file of ["LICENSE", "LICENSE-ART.md", "NOTICE"]) cpSync(join(root, file), join(into, file));
  console.log(`Copied to ${relative(process.cwd(), into) || into}\n`);
  console.log("Paste this before </body>:\n");
  console.log('  <script src="/sellis/sellis.js"></script>\n');
  console.log('For chat, add your own server address: data-endpoint="/api/sellis" (see server/server.mjs in this package).');
} else {
  console.log("SELLIS by saleis.live\n\n  sellis demo           run the example on your computer\n  sellis add <folder>   copy SELLIS into your site's public folder");
  if (command && command !== "help" && command !== "--help") process.exitCode = 1;
}
