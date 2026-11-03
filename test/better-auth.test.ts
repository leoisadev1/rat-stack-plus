import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BETTER_AUTH_VERSION, pinBetterAuth, pinBetterAuthJson, pinBetterAuthYaml } from "../src/steps/better-auth.ts";

describe("pinBetterAuthJson", () => {
  it("pins better-auth and @better-auth/* versions and keeps catalog references", () => {
    const source = `{
  "dependencies": {
    "@better-auth/drizzle-adapter": "1.7.5",
    "@my-app/db": "workspace:*",
    "better-auth": "catalog:",
    "better-auth-ui": "1.0.0",
    "zod": "catalog:"
  }
}
`;
    expect(pinBetterAuthJson(source)).toBe(`{
  "dependencies": {
    "@better-auth/drizzle-adapter": "${BETTER_AUTH_VERSION}",
    "@my-app/db": "workspace:*",
    "better-auth": "catalog:",
    "better-auth-ui": "1.0.0",
    "zod": "catalog:"
  }
}
`);
  });

  it("pins the bun catalog entry", () => {
    expect(pinBetterAuthJson(`"catalog": { "better-auth": "^1.7.5", "react": "^19.2.8" }`)).toBe(
      `"catalog": { "better-auth": "${BETTER_AUTH_VERSION}", "react": "^19.2.8" }`,
    );
  });
});

describe("pinBetterAuthYaml", () => {
  it("pins bare and quoted pnpm catalog keys", () => {
    const source = `catalog:
  zod: ^4.5.4
  better-auth: 1.7.5
  "@better-auth/expo": "1.7.5"
  better-auth-ui: 1.0.0
  drizzle-orm: 1.0.0-rc.4
`;
    expect(pinBetterAuthYaml(source)).toBe(`catalog:
  zod: ^4.5.4
  better-auth: ${BETTER_AUTH_VERSION}
  "@better-auth/expo": "${BETTER_AUTH_VERSION}"
  better-auth-ui: 1.0.0
  drizzle-orm: 1.0.0-rc.4
`);
  });

  it("pins quoted ranges and keeps comments and catalog references", () => {
    const source = `overrides:\n  "@better-auth/core": ">=1.7.5 <1.8.0" # keep\n  better-auth: 'catalog:'\n`;
    expect(pinBetterAuthYaml(source)).toBe(
      `overrides:\n  "@better-auth/core": "${BETTER_AUTH_VERSION}" # keep\n  better-auth: 'catalog:'\n`,
    );
  });
});

describe("pinBetterAuth", () => {
  it("rewrites the root manifest, workspace packages, and pnpm workspace file", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "rat-better-auth-"));
    try {
      await mkdir(path.join(root, "packages/auth"), { recursive: true });
      await mkdir(path.join(root, "apps/server"), { recursive: true });
      await writeFile(path.join(root, "package.json"), `{"workspaces":{"catalog":{"better-auth":"1.7.5"}}}\n`);
      await writeFile(path.join(root, "packages/auth/package.json"), `{"dependencies":{"@better-auth/drizzle-adapter":"1.7.5","better-auth":"catalog:"}}\n`);
      await writeFile(path.join(root, "apps/server/package.json"), `{"dependencies":{"better-auth":"1.7.5"}}\n`);
      await writeFile(path.join(root, "pnpm-workspace.yaml"), "catalog:\n  better-auth: 1.7.5\n");

      await pinBetterAuth(root);

      const read = (file: string) => readFile(path.join(root, file), "utf8");
      expect(await read("package.json")).toBe(`{"workspaces":{"catalog":{"better-auth":"${BETTER_AUTH_VERSION}"}}}\n`);
      expect(await read("packages/auth/package.json")).toBe(
        `{"dependencies":{"@better-auth/drizzle-adapter":"${BETTER_AUTH_VERSION}","better-auth":"catalog:"}}\n`,
      );
      expect(await read("apps/server/package.json")).toBe(`{"dependencies":{"better-auth":"${BETTER_AUTH_VERSION}"}}\n`);
      expect(await read("pnpm-workspace.yaml")).toBe(`catalog:\n  better-auth: ${BETTER_AUTH_VERSION}\n`);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
