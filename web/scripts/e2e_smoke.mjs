import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const APP_URL = process.env.PASANG3D_APP_URL || "http://127.0.0.1:5173";
const CHROMIUM_PATH = process.env.CHROMIUM_PATH || "/usr/bin/chromium";
const SCREENSHOT_PATH = process.env.SCREENSHOT_PATH || "";

// 1x1 orange PNG buffer for photo upload preview verification
const SAMPLE_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

async function verifyStlDownload(page, expectedFilename) {
  await page.waitForTimeout(2000); // let the 3D mesh register its exporter
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /Download Watertight \.STL|\.STL/i }).first().click(),
  ]);
  assert.equal(download.suggestedFilename(), expectedFilename);
  const downloadedPath = await download.path();
  assert.ok(downloadedPath, `Expected downloaded path for ${expectedFilename}`);
  const buf = fs.readFileSync(downloadedPath);
  const triCount = buf.readUInt32LE(80);
  assert.ok(triCount >= 12, `Expected >=12 triangles in ${expectedFilename}, got ${triCount}`);
  assert.equal(buf.byteLength, 84 + 50 * triCount, `Binary STL byteLength mismatch for ${expectedFilename}`);
  return { filename: expectedFilename, triCount, bytes: buf.byteLength };
}

async function run() {
  const browser = await chromium.launch({
    executablePath: CHROMIUM_PATH,
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-webgl",
      "--ignore-gpu-blocklist",
    ],
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  const page = await context.newPage();

  const errors = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(`console.error: ${msg.text()}`);
    }
  });

  // 0. Start hub: TnG-style scanner + intent cards + verified guides
  await page.goto(APP_URL, { waitUntil: "domcontentloaded", timeout: 20000 });
  await page.locator('button[aria-pressed]').filter({ hasText: "Fix Something Broken" }).locator("visible=true").waitFor({ timeout: 8000 });
  await page.locator('button[aria-pressed]').filter({ hasText: "Assembly Manual" }).locator("visible=true").waitFor({ timeout: 5000 });

  // 1. Logo renders in header
  const logo = page.locator('img[src*="logo"]');
  const logoDims = await logo.evaluate((img) => ({ w: img.naturalWidth, h: img.naturalHeight }));
  assert.ok(logoDims.w > 50 && logoDims.h > 50, `Logo should render, got ${JSON.stringify(logoDims)}`);

  // 2. WebGL canvas mounts once a guide opens: BILLY via quick-start card
  await page.getByRole("button", { name: /IKEA BILLY/i }).first().click();
  const nextStepBtn = page.getByRole("button", { name: /Next step/i }).first();
  await nextStepBtn.waitFor({ timeout: 8000 });
  const canvasBox = await page.locator("canvas").first().boundingBox();
  assert.ok(canvasBox && canvasBox.width > 200 && canvasBox.height > 200, "Canvas dimensions too small");

  // 3. Left/Right translucent arrow step navigation
  await page.getByText(/1 \/ 14/).first().waitFor({ timeout: 8000 });
  await nextStepBtn.click();
  await page.getByText(/2 \/ 14/).first().waitFor({ timeout: 5000 });
  await page.getByRole("button", { name: /Previous step/i }).first().click();
  await page.getByText(/1 \/ 14/).first().waitFor({ timeout: 5000 });

  // 4. 3D manual video: auto-play + record controls present (combined feature)
  await page.getByRole("button", { name: /Play 3D Manual/i }).click();
  await page.waitForTimeout(3200);
  const playingStep = await page.getByText(/\d+ \/ 14/).first().textContent();
  assert.ok(playingStep && !/1 \/ 14/.test(playingStep), `Auto-play should advance steps, got ${playingStep}`);
  await page.getByRole("button", { name: /⏸|Pause/i }).first().click();

  // 5. STL download from PrintableFixCard
  const stl1 = await verifyStlDownload(page, "ikea-billy-bookcase-billy-shelf-pins.stl");

  // 6. Trilingual switching via the globe language button
  await page.getByRole("button", { name: "Change language" }).click();
  await page.getByRole("button", { name: "Bahasa Melayu" }).click();
  await page.getByText(/Komponen Untuk Dipasang/).first().waitFor({ timeout: 4000 });
  await page.getByRole("button", { name: "Change language" }).click();
  await page.getByRole("button", { name: "English" }).click();
  await page.getByText(/Items Used to Assemble/).first().waitFor({ timeout: 4000 });

  // 7. Back to start hub, Khind fan with photo upload preview + code routing
  await page.getByRole("button", { name: "Scan / Switch Guide", exact: true }).click();
  await page.locator('button[aria-pressed]').filter({ hasText: "Fix Something Broken" }).locator("visible=true").waitFor({ timeout: 5000 });
  await page.locator('input[type="file"][accept="image/*,.pdf"]').setInputFiles({
    name: "broken-khind-fan.png",
    mimeType: "image/png",
    buffer: SAMPLE_PNG,
  });
  await page.getByAltText("Uploaded broken part preview").waitFor({ timeout: 3000 });
  await page.getByPlaceholder("e.g. Panasonic fridge clip, Khind fan...").fill("Khind kipas drooping");
  await page.getByPlaceholder("Code (E-CLIP / SF-TILT)").fill("SF-TILT");
  await page.getByRole("button", { name: /Identify & Explode 3D/i }).click();
  await page.getByText(/Khind SF1682/i).first().waitFor({ timeout: 6000 });
  const stl2 = await verifyStlDownload(page, "khind-fan-neck-joint-tilt-ratchet-knuckle.stl");

  // 8. Panasonic fridge via quick-start
  await page.getByRole("button", { name: "Scan / Switch Guide", exact: true }).click();
  await page.getByText(/Panasonic NR-BL307/i).first().click();
  await page.getByRole("button", { name: /Download Watertight \.STL|\.STL/i }).first().waitFor({ timeout: 6000 });
  const stl3 = await verifyStlDownload(page, "panasonic-fridge-shelf-clip-right-locking-bracket.stl");

  // 9. ManualStudio (PDF upload section) present on start hub
  await page.getByRole("button", { name: "Scan / Switch Guide", exact: true }).click();
  await page.getByText("Upload Assembly Manual (PDF)").first().waitFor({ timeout: 5000 });

  if (SCREENSHOT_PATH) {
    fs.mkdirSync(path.dirname(SCREENSHOT_PATH), { recursive: true });
    await page.screenshot({ path: SCREENSHOT_PATH, fullPage: true });
  }

  // 10. Zero console/page errors
  assert.deepEqual(errors, [], `Unexpected browser errors:\n${errors.join("\n")}`);

  await browser.close();
  console.log(
    JSON.stringify({
      status: "E2E_COMBINED_UI_ALL_PASS",
      url: APP_URL,
      stls: [stl1, stl2, stl3],
      autoPlayStep: playingStep,
      errors: 0,
    })
  );
}

run().catch((err) => {
  console.error("E2E_FAIL:", err);
  process.exit(1);
});
