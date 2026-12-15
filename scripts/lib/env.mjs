import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

/** Minimal .env parser (quotes, # comments and quoted multi-line values). */
export function parseEnv(source) {
  const out = {};
  const lines = source.split(/\r?\n/);
  let pendingKey = null;
  let pendingValue = "";

  for (const raw of lines) {
    const line = raw.trimEnd();

    if (pendingKey) {
      pendingValue += `\n${line}`;
      if (/"\s*$/.test(line)) {
        out[pendingKey] = pendingValue.replace(/\s*"$/, "");
        pendingKey = null;
        pendingValue = "";
      }
      continue;
    }

    if (!line || line.trimStart().startsWith("#")) continue;

    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;

    const [, key, rawValue] = match;
    let value = rawValue;

    if (value.startsWith('"') && !/"\s*$/.test(value.slice(1))) {
      pendingKey = key;
      pendingValue = value.slice(1);
      continue;
    }

    value = value.replace(/^"/, "").replace(/"$/, "").replace(/^'/, "").replace(/'$/, "");
    out[key] = value;
  }

  return out;
}

/** Loads (and returns) a .env file, without touching process.env. */
export function loadEnvFile(file = ".env.local") {
  const path = resolve(process.cwd(), file);
  if (!existsSync(path)) return { path, env: null };
  return { path, env: parseEnv(readFileSync(path, "utf8")) };
}
