import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwind from "@tailwindcss/postcss";
import postcss, { type Root } from "postcss";
import { beforeAll, describe, expect, it } from "vitest";
import tokens from "../src/styles/tokens.json" with { type: "json" };

const themePath = fileURLToPath(new URL("../src/styles/theme.css", import.meta.url));
const colors = tokens.color.tokens;
const spacing = tokens.spacing.tokens;
const styles = tokens.type.groups.flatMap((g) => g.styles.map((s) => ({ ...s, family: g.family })));

const candidates = [
  ...colors.map((t) => `bg-${t.name}`),
  ...spacing.map((t) => `p-${t.name}`),
  ...styles.map((s) => `text-${s.name}`),
  ...["md", "lg", "pill"].map((r) => `rounded-${r}`),
  "bg-red-500",
  "rounded-xl",
];

describe("Tailwind theme", () => {
  let root: Root;
  beforeAll(async () => {
    const css = `@import "tailwindcss" source(none);
      @source inline("${candidates.join(" ")}");
      ${readFileSync(themePath, "utf8")}`;
    root = (await postcss([tailwind()]).process(css, { from: themePath })).root;
  });

  /** The declarations of a utility class, with theme variables resolved. */
  function utility(name: string): Record<string, string> {
    const variables: Record<string, string> = {};
    root.walkDecls(/^--/, (d) => void (variables[d.prop] ??= d.value));
    const found: Record<string, string> = {};
    root.walkRules(`.${name}`, (rule) => {
      rule.walkDecls((d) => {
        found[d.prop] = d.value.replace(/var\((--[\w-]+)\)/g, (all, v: string) => variables[v] ?? all);
      });
    });
    return found;
  }

  it.each(colors)("has colour $name", ({ name, value }) => {
    expect(utility(`bg-${name}`)["background-color"]?.toLowerCase()).toBe(value.dark.toLowerCase());
  });

  it.each(spacing)("has spacing $name", ({ name, value }) => {
    expect(utility(`p-${name}`).padding).toBe(value);
  });

  it.each(styles)("has text style $name", (style) => {
    const family = tokens.type.families[style.family as "sans" | "mono"];
    expect(utility(`text-${style.name}`).font).toBe(
      `${String(style.fontWeight)} ${style.fontSize}/${style.lineHeight} ${family}`,
    );
  });

  it("has the corner tokens", () => {
    expect(utility("rounded-md")["border-radius"]).toBe("20px");
    expect(utility("rounded-lg")["border-radius"]).toBe("28px");
    expect(utility("rounded-pill")["border-radius"]).toBe("999px");
  });

  it("has no colours or corners beyond the tokens", () => {
    expect(utility("bg-red-500")).toEqual({});
    expect(utility("rounded-xl")).toEqual({});
  });
});
