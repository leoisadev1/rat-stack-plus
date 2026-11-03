import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { workspacePackages } from "./lint.ts";

/**
 * Better-T-Stack 3.44.1 pins Better Auth 1.7.5, which the 2026-11-03 security
 * release fixes in 1.7.16. Every better-auth and @better-auth/* package has to
 * move together, so the generated app pins them all to this version.
 */
export const BETTER_AUTH_VERSION = "1.7.16";

// A JSON key or a YAML key (quoted or bare) for better-auth or @better-auth/*,
// followed by its version. Protocol references such as catalog: are left alone.
const JSON_ENTRY = /("(?:better-auth|@better-auth\/[a-z0-9.-]+)"\s*:\s*")([^"]*)(")/g;
const YAML_ENTRY = /^([ \t]+(["']?)(?:better-auth|@better-auth\/[a-z0-9.-]+)\2[ \t]*:[ \t]*)(?:"([^"\n]*)"|'([^'\n]*)'|([^\s"'#]+))/gm;

function isProtocolReference(version: string) {
  return /^[a-z]+:/.test(version);
}

export function pinBetterAuthJson(source: string) {
  return source.replace(JSON_ENTRY, (entry, key: string, version: string, end: string) =>
    isProtocolReference(version) ? entry : `${key}${BETTER_AUTH_VERSION}${end}`,
  );
}

export function pinBetterAuthYaml(source: string) {
  return source.replace(
    YAML_ENTRY,
    (entry, key: string, _keyQuote: string, double?: string, single?: string, bare?: string) => {
      const quote = double !== undefined ? '"' : single !== undefined ? "'" : "";
      const version = double ?? single ?? bare ?? "";
      return isProtocolReference(version) ? entry : `${key}${quote}${BETTER_AUTH_VERSION}${quote}`;
    },
  );
}

async function rewrite(file: string, pin: (source: string) => string) {
  if (!existsSync(file)) return;
  const source = await readFile(file, "utf8");
  const pinned = pin(source);
  if (pinned !== source) await writeFile(file, pinned);
}

/** Pins Better Auth in the root manifest, its catalogs, every workspace package, and the pnpm catalog. */
export async function pinBetterAuth(projectDir: string) {
  for (const file of [path.join(projectDir, "package.json"), ...(await workspacePackages(projectDir))]) {
    await rewrite(file, pinBetterAuthJson);
  }
  await rewrite(path.join(projectDir, "pnpm-workspace.yaml"), pinBetterAuthYaml);
}
