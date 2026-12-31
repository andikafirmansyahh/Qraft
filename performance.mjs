import { chromium } from "playwright";
import lighthouse from "lighthouse";
import desktop from "lighthouse/core/config/desktop-config.js";
import fs from "node:fs";
const b = await chromium.launch({
  channel: "chrome",
  args: [
    "--remote-debugging-port=9517",
    "--remote-debugging-address=127.0.0.1",
  ],
});
try {
  for (const mode of ["desktop", "mobile"]) {
    const { lhr, report } = await lighthouse(
      "http://127.0.0.1:5185/create",
      {
        port: 9517,
        output: "html",
        onlyCategories: [
          "performance",
          "accessibility",
          "best-practices",
          "seo",
        ],
      },
      mode === "desktop" ? desktop : undefined,
    );
    console.log(
      mode,
      Object.values(lhr.categories).map((x) => x.score),
      lhr.audits["largest-contentful-paint"].displayValue,
    );
    fs.writeFileSync("test-results/" + mode + "-audit.html", report);
  }
} finally {
  await b.close();
}
