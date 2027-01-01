import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Every page is rendered per signed-in user, so no shared page cache is configured.
export default defineCloudflareConfig();
