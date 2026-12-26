// Rebuilds the two SELLIS bundles from src/. The 3D engine in dist/art/engine3d is plain JavaScript: edit it directly.
// Run: npm install && npm run build
import { build } from "esbuild";

const common = { bundle: true, minify: true, target: ["es2020"], legalComments: "none", charset: "utf8", logLevel: "warning" };
const banner = { js: "/* SELLIS by saleis.live. Licences: see LICENSE (code) and LICENSE-ART.md (character). */" };
await build({ ...common, banner, entryPoints: ["src/global.js"], format: "iife", outfile: "dist/sellis.js" });
await build({ ...common, banner, entryPoints: ["src/widget.js"], format: "esm", outfile: "dist/sellis.mjs" });
console.log("built");
