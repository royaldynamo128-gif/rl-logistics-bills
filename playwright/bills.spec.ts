import { test, expect } from "@playwright/test";

test.describe("R. L. Logistics Transport Bill App E2E Suite", () => {
  test.beforeEach(async ({ page }) => {
    // Inject a valid mock auth session into localStorage to bypass redirection
    await page.addInitScript(() => {
      window.localStorage.setItem(
        "rl_auth_session",
        JSON.stringify({
          user: {
            name: "Royaldynamo User",
            email: "royaldynamo128@gmail.com",
            initials: "RD"
          },
          accessToken: "mock_google_oauth_token_spec",
          expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000
        })
      );
    });

    // Start waiting for the bills API response to avoid race conditions with initial data loading
    const billsResponsePromise = page.waitForResponse("**/api/bills");
    // Navigate to the main billing dashboard
    await page.goto("/");
    // Wait for the API response and page hydration to complete
    await billsResponsePromise;
    await page.waitForLoadState("domcontentloaded");
  });

  test("should render the dashboard layout and branding details", async ({ page }) => {
    // Check main header title
    const headerTitle = page.locator("header h1", { hasText: "R. L. LOGISTICS" });
    await expect(headerTitle).toBeVisible();

    const subtitle = page.locator("header span", { hasText: "Transport Billing System" });
    await expect(subtitle).toBeVisible();

    // Verify key fields exist in the form
    await expect(page.locator("#input-bill-number")).toBeVisible();
    await expect(page.locator("#input-vehicle-no")).toBeVisible();
    await expect(page.locator("#input-client-name")).toBeVisible();
  });

  test("should perform real-time calculation of row amount, totals, balance, and words", async ({ page }) => {
    // Fill in particulars row 1
    await page.locator("[data-testid='item-particulars-0']").fill("STEEL COILS TRANSPORTATION");
    
    // Fill weight and rate
    await page.locator("[data-testid='item-weight-0']").fill("12.5");
    await page.locator("[data-testid='item-rate-0']").fill("1500");

    // Check row total calculation (12.5 * 1500 = 18750)
    const totalAmountBox = page.locator("#total-amount-display");
    await expect(totalAmountBox).toContainText("18,750.00");

    // Verify Amount in Words
    const wordsBox = page.locator("#words-display-text");
    await expect(wordsBox).toContainText("Rupees Eighteen Thousand Seven Hundred Fifty Only");

    // Enter advance
    await page.locator("#input-advance-amount").fill("3750");

    // Verify balance due (18750 - 3750 = 15000)
    const balanceBox = page.locator("#balance-due-display");
    await expect(balanceBox).toContainText("15,000.00");
  });

  test("should render without network 500 errors and render print layout cleanly", async ({ page }) => {
    const failedResponses: string[] = [];
    page.on("response", (res) => {
      if (res.status() >= 500) {
        failedResponses.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.reload({ waitUntil: "networkidle" });
    expect(failedResponses).toEqual([]);

    // Emulate print media and verify #print-area is visible with non-zero A4 layout
    await page.emulateMedia({ media: "print" });
    const printMetrics = await page.evaluate(() => {
      const pa = document.getElementById("print-area");
      const firstPage = pa?.querySelector(".print-page");
      const rect = firstPage?.getBoundingClientRect();
      return {
        display: pa ? getComputedStyle(pa).display : null,
        width: rect?.width ?? 0,
        height: rect?.height ?? 0,
      };
    });
    await page.emulateMedia({ media: "screen" });

    expect(printMetrics.display).toBe("block");
    expect(printMetrics.width).toBeGreaterThan(500);
    expect(printMetrics.height).toBeGreaterThan(800);
  });

  test("should not let open calculator steal keyboard input from form fields", async ({ page }) => {
    const viewportWidth = page.viewportSize()?.width ?? 1280;
    test.skip(viewportWidth < 768, "Desktop floating calculator only coexists with form focus on >= 768px viewports");

    await page.locator("#header-calculator-btn").click();
    await expect(page.locator("#calculator-window")).toBeVisible();

    const vehicleInput = page.locator("#input-vehicle-no");
    await vehicleInput.click();
    await vehicleInput.fill("");
    await page.keyboard.type("MH12/34");
    await expect(vehicleInput).toHaveValue("MH12/34");

    await page.locator("#header-calculator-btn").click();
  });

  test("should support CRUD flow - save, reload, edit, manual total, and delete bills", async ({ page }) => {
    // Generate unique bill number to avoid conflicts
    const uniqueBillNo = Math.floor(1700 + Math.random() * 8000);
    
    // Fill in form details
    await page.locator("#input-bill-number").fill(String(uniqueBillNo));
    await page.locator("#input-client-name").fill("ACME INDUSTRIAL SUPPLIES\n101 WAREHOUSE RD\nKALAMBOLI, NAVI MUMBAI");
    await page.locator("#input-vehicle-no").fill("MH-46-XY-9999");
    await page.locator("#select-tax-payer").selectOption("consignor");

    // Fill row items
    await page.locator("[data-testid='item-particulars-0']").fill("INDUSTRIAL MACHINERIES");
    await page.locator("[data-testid='item-weight-0']").fill("8");
    await page.locator("[data-testid='item-rate-0']").fill("2000"); // 16000 total

    // Save the bill
    const saveBtn = page.locator("button[type='submit']");
    const saveResponsePromise = page.waitForResponse("**/api/bills");
    await saveBtn.click();
    await saveResponsePromise;

    // Saving a new bill must preserve its bill number while switching to Edit mode
    await expect(page.locator("#input-bill-number")).toHaveValue(String(uniqueBillNo));
    await expect(page.locator("form h2")).toContainText(`Edit Bill #${uniqueBillNo}`);

    // Expand the ledger if it is collapsed so that the saved bill is visible
    const ledgerToggle = page.locator("button:has-text('View Previous Bills Ledger')");
    if (await ledgerToggle.count() > 0) {
      await ledgerToggle.scrollIntoViewIfNeeded();
      await ledgerToggle.click();
    }

    // Verify toast or list update (Look for the bill card in the sidebar)
    const billCard = page.locator(`span:has-text('Bill #${uniqueBillNo}')`);
    await billCard.scrollIntoViewIfNeeded();
    await expect(billCard).toBeVisible();

    // Reset the form (force click to bypass sonner toast overlays)
    await page.locator("button:has-text('New')").click({ force: true });
    // Verify client name is cleared
    await expect(page.locator("#input-client-name")).toHaveValue("");

    // Re-expand the ledger if it got closed on reset or form loads
    if (await ledgerToggle.count() > 0) {
      await ledgerToggle.scrollIntoViewIfNeeded();
      await ledgerToggle.click();
    }

    // Load the bill again by clicking the card
    await billCard.scrollIntoViewIfNeeded();
    await billCard.click();
    // Verify client name loaded
    await expect(page.locator("#input-client-name")).toContainText("ACME INDUSTRIAL SUPPLIES");
    await expect(page.locator("#input-vehicle-no")).toHaveValue("MH-46-XY-9999");

    // Modify vehicle number & manual total and update
    await page.locator("#input-vehicle-no").fill("MH-46-XY-8888");
    await page.locator("#input-total-amount").fill("17500");
    const updateResponsePromise = page.waitForResponse("**/api/bills/*");
    await saveBtn.click();
    await updateResponsePromise;

    // Reload layout and check if updated value & manual total persist
    await page.locator("button:has-text('New')").click({ force: true });
    if (await ledgerToggle.count() > 0) {
      await ledgerToggle.scrollIntoViewIfNeeded();
      await ledgerToggle.click();
    }
    await billCard.scrollIntoViewIfNeeded();
    await billCard.click();
    await expect(page.locator("#input-vehicle-no")).toHaveValue("MH-46-XY-8888");
    await expect(page.locator("#input-total-amount")).toHaveValue("17500");

    // Delete the test bill cleanly
    page.once("dialog", (d) => d.accept());
    const deleteBtn = page.locator("button:has-text('Delete Bill')");
    await deleteBtn.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const deleteResponsePromise = page.waitForResponse((r) => r.url().includes("/api/bills/") && r.request().method() === "DELETE");
    await deleteBtn.click();
    const delRes = await deleteResponsePromise;
    expect(delRes.status()).toBe(200);
  });
});
