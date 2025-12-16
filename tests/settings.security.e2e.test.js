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

// =============================================================
// TEST SUITE
// =============================================================
describe('GrabDocs Settings: Security & Trusted Devices (E2E)', () => {

  jest.setTimeout(150000);

  beforeAll(async () => {
    console.log("\n=== GRABDOCS SECURITY SETTINGS TEST START ===");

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
    console.log("\n=== GRABDOCS SECURITY SETTINGS TEST COMPLETE ===");
  });

  // -------------------------------------------------------------
  // [1] LOGIN + OTP + TRUST DEVICE
  // -------------------------------------------------------------
  test('[1] Login + OTP + Trust Device', async () => {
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
        await sleep(500);
        
        // Click "Trust this device" checkbox
        console.log("Clicking 'Trust this device' checkbox...");
        const trustDeviceCheckbox = await page.$(
          "xpath/.//input[@id='trust-device' or @name='trustDevice']"
        );
        if (trustDeviceCheckbox) {
          await trustDeviceCheckbox.click();
          await sleep(500);
          await takeScreenshot("trust_device_checked");
        }
        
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
  // [2] NAVIGATE TO SETTINGS > SECURITY
  // -------------------------------------------------------------
  test('[2] Navigate to Settings > Security', async () => {
    console.log("\n[2] Opening Security settings...");

    await page.goto("https://app.grabdocs.com/settings", {
      waitUntil: "networkidle2"
    });

    await page.waitForSelector(
      "xpath/.//*[contains(.,'Settings')]",
      { visible: true }
    );

    const securityTab = await page.$(
      "xpath/.//button[contains(., 'Security')] | .//a[contains(., 'Security')]"
    );
    if (securityTab) await securityTab.click();

    await sleep(800);
    await takeScreenshot("settings_security_loaded");
  });

  // -------------------------------------------------------------
  // [3] VERIFY TRUSTED DEVICE EXISTS
  // -------------------------------------------------------------
  test('[3] Verify Trusted Device Appears', async () => {
    console.log("\n[3] Checking for trusted device...");

    await page.waitForSelector(
      "xpath/.//*[contains(.,'Trusted Devices')]",
      { visible: true }
    );

    const trustedDevice = await page.waitForSelector(
      "xpath/.//p[contains(., 'Chrome') or contains(., 'macOS') or contains(., 'Added')]",
      { visible: true, timeout: 10000 }
    );

    expect(trustedDevice).toBeTruthy();
    await takeScreenshot("trusted_device_visible");
    console.log("Trusted device found!");
  });

  // -------------------------------------------------------------
  // [4] REVOKE TRUSTED DEVICE
  // -------------------------------------------------------------
  test('[4] Revoke Trusted Device', async () => {
    console.log("\n[4] Revoking trusted device...");

    const revokeBtn = await page.waitForSelector(
      "xpath/.//button[contains(., 'Revoke')]",
      { visible: true }
    );

    await revokeBtn.click();
    await sleep(1000);
    await takeScreenshot("revoke_clicked");

    // Check if device was removed or if there's a confirmation
    await sleep(1000);
    await takeScreenshot("after_revoke");

    console.log("Trusted device revoked!");
  });

});
