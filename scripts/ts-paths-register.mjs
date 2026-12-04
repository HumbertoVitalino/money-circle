// `node --import ./scripts/ts-paths-register.mjs <script.ts>`: registers the resolution hooks of
// scripts/ts-paths-hooks.mjs before the script loads.
import { register } from "node:module";

register("./ts-paths-hooks.mjs", import.meta.url);
