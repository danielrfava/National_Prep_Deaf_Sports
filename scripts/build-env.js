import fs from "node:fs";
import path from "node:path";

const supabaseUrl = process.env.VITE_SUPABASE_URL || "";
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || "";
const productionHost = "qsxbtgkezugiaovkxrup.supabase.co";
let isolatedPilot = false;

if (process.env.NPDS_ISOLATED_PILOT === "true") {
  const url = new URL(supabaseUrl);
  if (process.env.CONTEXT !== "deploy-preview" || url.protocol !== "https:" ||
      !/^[a-z0-9]+\.supabase\.co$/.test(url.hostname) || url.hostname === productionHost ||
      url.username || url.password || !supabaseAnonKey) {
    throw new Error("The isolated pilot requires a deploy preview and a separate Supabase project.");
  }
  isolatedPilot = true;
}

const publicEnv = {
  SUPABASE_URL: supabaseUrl,
  SUPABASE_ANON_KEY: supabaseAnonKey,
  NPDS_ISOLATED_PILOT: isolatedPilot,
};
const outputPath = path.resolve("./src/env.js");
fs.writeFileSync(outputPath, `window.ENV = ${JSON.stringify(publicEnv, null, 2)};\n`, "utf8");

console.log("Generated src/env.js");
