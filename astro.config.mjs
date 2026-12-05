import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://netabook.github.io",
  base: "/Netabook",
  output: "static",
  trailingSlash: "ignore",
  devToolbar: { enabled: false },
});
