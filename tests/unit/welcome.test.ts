import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { t } from "@/i18n";

const page = async (accounts: "on" | "off") => {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_ACCOUNTS", accounts);
  const { Welcome } = await import("@/features/welcome/Welcome");
  return renderToStaticMarkup(createElement(Welcome));
};
afterEach(() => vi.unstubAllEnvs());

it("offers a visitor only the sample when the site has accounts", async () => {
  const [site, device] = [await page("on"), await page("off")];
  const [start, google, sample] = [t().welcome.start, t().settings.google, t().welcome.sample];
  expect([start, google, sample].map((words) => site.includes(words))).toEqual([false, true, true]);
  expect([start, google, sample].map((words) => device.includes(words))).toEqual([true, false, true]);
});
