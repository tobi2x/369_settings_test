const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');
require("dotenv").config();

// ---- Config ----
const USERNAME = process.env.GRABDOCS_USERNAME;
const PASSWORD = process.env.GRABDOCS_PASSWORD;
const OTP_CODE = process.env.GRABDOCS_OTP_BYPASS;
const SLOW_MO = Number(process.env.SLOW_MO || 80);

// ---- Screenshot Directory ----
const SCREENSHOT_DIR = 'screenshots_grab_docs';

// ---- Setup ----
let browser;
let page;

// Create screenshot directory if it doesn't exist
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

// ---- Helpers ----
const sleep = ms => new Promise(res => setTimeout(res, ms));

const takeScreenshot = async (name) => {
  const filePath = path.join(SCREENSHOT_DIR, `${name}.png`);
  await page.screenshot({ path: filePath, fullPage: true });
  console.log(`Screenshot saved: ${filePath}`);
};

const getTheme = async () => {
  return await page.evaluate(() =>
    localStorage.getItem('theme') ||
    document.documentElement.getAttribute('data-theme')
  );
};

const getScale = async () => {
  return await page.evaluate(() =>
    localStorage.getItem('appScale') ||
    document.documentElement.style.getPropertyValue('--app-scale')
  );
};

const getTimezone = async () => {
  return await page.evaluate(() =>
    localStorage.getItem('timezone')
  );
};

// =============================================================
// TEST SUITE
// =============================================================
describe('GrabDocs Settings: Display & Theme Settings (E2E)', () => {

  jest.setTimeout(150000);

  beforeAll(async () => {
    console.log("\n=== GRABDOCS DISPLAY SETTINGS TEST START ===");

    if (!USERNAME || !PASSWORD) {
      throw new Error("Missing env vars: GRABDOCS_USERNAME / GRABDOCS_PASSWORD");
    }

    browser = await puppeteer.launch({
      headless: false,
      slowMo: SLOW_MO,
      args: ['--start-maximized', '--no-sandbox', '--disable-setuid-sandbox'],
      defaultViewport: null,
    });

    page = await browser.newPage();
    page.setDefaultTimeout(25000);
    page.setDefaultNavigationTimeout(25000);
  });

  afterAll(async () => {
    if (browser) await browser.close();
    console.log("\n=== GRABDOCS DISPLAY SETTINGS TEST COMPLETE ===");
  });

  // -------------------------------------------------------------
  // [1] LOGIN + OTP
  // -------------------------------------------------------------
  test('[1] Login + OTP', async () => {
    console.log("\n[1] Logging in...");

    await page.goto("https://app.grabdocs.com/login", {
      waitUntil: "networkidle2"
    });

    await page.waitForSelector(
      "xpath/.//input[@type='text' and not(contains(@placeholder,'code'))]"
    );
    await (await page.$(
      "xpath/.//input[@type='text' and not(contains(@placeholder,'code'))]"
    )).type(USERNAME);

    await (await page.waitForSelector(
      "xpath/.//input[@type='password']"
    )).type(PASSWORD);

    await (await page.$(
      "xpath/.//button[contains(., 'Sign in')]"
    )).click();

    await sleep(800);
    await takeScreenshot("login_submitted");

    try {
      const otpField = await page.waitForSelector(
        "xpath/.//input[contains(@placeholder,'code') or contains(@name,'otp')]",
        { timeout: 12000 }
      );
      if (OTP_CODE) {
        await otpField.type(OTP_CODE);
        const verifyBtn = await page.$(
          "xpath/.//button[contains(., 'Verify') or contains(., 'Continue')]"
        );
        if (verifyBtn) await verifyBtn.click();
        await sleep(800);
        await takeScreenshot("otp_submitted");
      }
    } catch {
      console.log("No OTP required.");
    }

    await page.waitForSelector(
      "xpath/.//*[contains(.,'Workspace') or contains(.,'Drop files')]",
      { timeout: 60000 }
    );

    await takeScreenshot("dashboard_loaded");
  });

  // -------------------------------------------------------------
  // [2] NAVIGATE TO SETTINGS > DISPLAY
  // -------------------------------------------------------------
  test('[2] Navigate to Settings > Display', async () => {
    console.log("\n[2] Opening Display settings...");

    await page.goto("https://app.grabdocs.com/settings", {
      waitUntil: "networkidle2"
    });

    await page.waitForSelector(
      "xpath/.//*[contains(.,'Settings')]",
      { visible: true }
    );

    const displayTab = await page.$(
      "xpath/.//button[contains(., 'Display')] | .//a[contains(., 'Display')]"
    );
    if (displayTab) await displayTab.click();

    await sleep(800);
    await takeScreenshot("settings_display_loaded");
  });

  // -------------------------------------------------------------
  // [3] THEME — LIGHT → SYSTEM → DARK
  // -------------------------------------------------------------
  test('[3] Theme Toggle (Light → System → Dark)', async () => {
    console.log("\n[3] Toggling themes...");

    const themeSelect = await page.waitForSelector(
      "xpath/.//select[option[@value='light'] and option[@value='dark'] and option[@value='system']]",
      { visible: true }
    );

    await themeSelect.select('light');
    await sleep(1000);
    await takeScreenshot("theme_light");

    await themeSelect.select('system');
    await sleep(1000);
    await takeScreenshot("theme_system");

    await themeSelect.select('dark');
    await sleep(1000);
    await takeScreenshot("theme_dark");

    const theme = await getTheme();
    console.log("Current theme:", theme);
  });


  // -------------------------------------------------------------
  // [5] APP SCALE — PRESET BUTTONS
  // -------------------------------------------------------------
  test('[4] App Scale via Presets', async () => {
    console.log("\n[5] Testing scale presets...");

    const presets = ['Compact', 'Small', 'Normal', 'Large'];

    for (const preset of presets) {
      const btn = await page.waitForSelector(
        `xpath/.//button[contains(., '${preset}')]`,
        { visible: true }
      );
      await btn.click();
      await sleep(700);
      await takeScreenshot(`scale_preset_${preset.toLowerCase()}`);
    }

    const scale = await getScale();
    console.log("Scale after presets:", scale);
  });

  // -------------------------------------------------------------
  // [6] APP SCALE — SLIDER
  // -------------------------------------------------------------
  test('[6] App Scale via Slider', async () => {
    console.log("\n[6] Testing scale slider...");

    const slider = await page.waitForSelector(
      "xpath/.//input[@type='range']",
      { visible: true }
    );

    await page.evaluate(el => {
      el.value = 1.1;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }, slider);

    await sleep(1000);
    await takeScreenshot("scale_slider_110");

    const scale = await getScale();
    console.log("Scale after slider:", scale);
  });

  // -------------------------------------------------------------
  // [7] APP SCALE — NUMERIC INPUT
  // -------------------------------------------------------------
  test('[5] App Scale via Numeric Input', async () => {
    console.log("\n[7] Testing numeric scale input...");

    const numberInput = await page.waitForSelector(
      "xpath/.//input[@type='number']",
      { visible: true }
    );

    await numberInput.click({ clickCount: 3 });
    await numberInput.type('0.85');
    await numberInput.press('Enter');

    await sleep(1000);
    await takeScreenshot("scale_numeric_085");

    const scale = await getScale();
    console.log("Scale after numeric input:", scale);
  });

  // -------------------------------------------------------------
  // [8] TIMEZONE — USE DETECTED
  // -------------------------------------------------------------
  test('[6] Timezone: Use Detected', async () => {
    console.log("\n[6] Applying detected timezone...");

    const btn = await page.waitForSelector(
      "xpath/.//button[contains(., 'Use Detected Timezone')]",
      { visible: true }
    );

    await btn.click();
    await sleep(1000);
    await takeScreenshot("timezone_detected");

    const tz = await getTimezone();
    console.log("Timezone:", tz);
  });

  // -------------------------------------------------------------
  // [7] TIMEZONE — MANUAL SELECTION
  // -------------------------------------------------------------
  test('[7] Timezone: Manual Selection', async () => {
    console.log("\n[7] Selecting timezone manually...");
    const tzSelect = await page.waitForSelector(
      "xpath/.//select[option[@value='UTC'] and option[@value='America/New_York']]",
      { visible: true }
    );

    await tzSelect.select('America/Los_Angeles');
    await sleep(1000);
    await takeScreenshot("timezone_pacific");

    const tz = await getTimezone();
    console.log("Timezone:", tz);
  });

});
