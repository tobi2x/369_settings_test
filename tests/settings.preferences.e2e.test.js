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
describe('GrabDocs Settings: Preferences (E2E)', () => {

  jest.setTimeout(150000);

  beforeAll(async () => {
    console.log("\n=== GRABDOCS PREFERENCES SETTINGS TEST START ===");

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
    console.log("\n=== GRABDOCS PREFERENCES SETTINGS TEST COMPLETE ===");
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
  // [2] NAVIGATE TO SETTINGS > PREFERENCES
  // -------------------------------------------------------------
  test('[2] Navigate to Settings > Preferences', async () => {
    console.log("\n[2] Opening Preferences settings...");

    await page.goto("https://app.grabdocs.com/settings", {
      waitUntil: "networkidle2"
    });

    await page.waitForSelector(
      "xpath/.//*[contains(.,'Settings')]",
      { visible: true }
    );

    const preferencesTab = await page.$(
      "xpath/.//button[contains(., 'Preferences')] | .//a[contains(., 'Preferences')]"
    );
    if (preferencesTab) await preferencesTab.click();

    await sleep(800);
    await takeScreenshot("settings_preferences_loaded");
  });

  // -------------------------------------------------------------
  // [3] TOGGLE CHAT EMAIL NOTIFICATIONS
  // -------------------------------------------------------------
  test('[3] Toggle Chat Email Notifications', async () => {
    console.log("\n[3] Toggling chat email notifications...");

    await page.waitForSelector(
      "xpath/.//*[contains(.,'Chat email notifications')]",
      { visible: true }
    );

    // Find the toggle button
    const toggleBtn = await page.waitForSelector(
      "xpath/.//button[@type='button' and contains(@class, 'relative') and contains(@class, 'inline-flex')]",
      { visible: true }
    );

    // Toggle OFF
    await toggleBtn.click();
    await sleep(1000);
    await takeScreenshot("chat_notifications_toggled_off");

    // Toggle ON
    await toggleBtn.click();
    await sleep(1000);
    await takeScreenshot("chat_notifications_toggled_on");

    console.log("Chat notifications toggled!");
  });

  // -------------------------------------------------------------
  // [4] CHANGE EMAIL FREQUENCY
  // -------------------------------------------------------------
  test('[4] Change Email Frequency Options', async () => {
    console.log("\n[4] Testing email frequency options...");

    const emailSelect = await page.waitForSelector(
      "xpath/.//select[option[@value='immediate'] and option[@value='15min_digest'] and option[@value='off']]",
      { visible: true }
    );

    // Test immediate
    await emailSelect.select('immediate');
    await sleep(800);
    await takeScreenshot("email_frequency_immediate");

    // Test 15min digest
    await emailSelect.select('15min_digest');
    await sleep(800);
    await takeScreenshot("email_frequency_15min_digest");

    // Test off
    await emailSelect.select('off');
    await sleep(800);
    await takeScreenshot("email_frequency_off");

    console.log("Email frequency options tested!");
  });

  // -------------------------------------------------------------
  // [5] CHANGE ACTIVE SKIP DURATION
  // -------------------------------------------------------------
  test('[5] Change Active Skip Duration', async () => {
    console.log("\n[5] Testing active skip duration...");

    const skipInput = await page.waitForSelector(
      "xpath/.//input[@type='number' and @min='0' and @max='120']",
      { visible: true }
    );

    // Clear and set to 5 minutes
    await skipInput.click({ clickCount: 3 });
    await skipInput.type('5');
    await sleep(800);
    await takeScreenshot("skip_duration_5min");

    // Change to 30 minutes
    await skipInput.click({ clickCount: 3 });
    await skipInput.type('30');
    await sleep(800);
    await takeScreenshot("skip_duration_30min");

    // Reset to original (10)
    await skipInput.click({ clickCount: 3 });
    await skipInput.type('10');
    await sleep(800);
    await takeScreenshot("skip_duration_reset");

    console.log("Active skip duration tested!");
  });

});
