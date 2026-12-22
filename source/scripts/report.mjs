import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const folder = new URL("../../web/report/", import.meta.url);
const browser = await chromium.launch({ executablePath: process.env.REGALIA_CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  const response = await page.goto(new URL("assessment.html", folder).href);
  if (response && !response.ok()) throw new Error("Could not load the assessment template");
  await page.evaluate(() => document.fonts.ready);
  for (const format of ["letter", "a4"]) {
    await page.locator("html").evaluate((html, size) => { html.dataset.page = size; }, format);
    await page.pdf({
      path: fileURLToPath(new URL(`assessment-${format}.pdf`, folder)),
      preferCSSPageSize: true,
      printBackground: true,
      tagged: true,
    });
  }
} finally {
  await browser.close();
}
