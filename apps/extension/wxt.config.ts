import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";

export default defineConfig({
  srcDir: "src",
  modules: ["@wxt-dev/module-react"],
  imports: false,
  manifest: {
    name: "Kestral — CSS & Tailwind Inspector for AI Agents",
    short_name: "Kestral",
    description:
      "Inspect any element, edit it in Tailwind, and hand the change to your coding agent.",
    // activeTab + scripting: the inspector is injected only into a tab you start it on.
    permissions: ["activeTab", "scripting", "sidePanel", "storage"],
    action: { default_title: "Kestral" },
    commands: {
      "toggle-inspector": {
        suggested_key: { default: "Alt+Shift+K" },
        description: "Turn the inspector on or off",
      },
    },
    web_accessible_resources: [
      { resources: ["fonts/*.woff2"], matches: ["<all_urls>"] },
    ],
  },
  hooks: {
    // The content script is injected on demand through activeTab, so it needs no standing host access.
    // WXT adds <all_urls> because of the script's match pattern; take it back out.
    // KESTRAL_E2E=1 keeps it for automated browser tests, which can't click the toolbar button.
    "build:manifestGenerated": (_wxt, manifest) => {
      if (!process.env.KESTRAL_E2E) {
        manifest.host_permissions = undefined;
      }
    },
  },
  vite: () => ({ plugins: [tailwindcss()] }),
});
