const { chromium } = require("playwright");
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

async function verify() {
  console.log("Starting export validation browser instance...");
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  // Listen to console logs and page errors
  page.on("console", msg => {
    console.log(`PAGE LOG [${msg.type()}]: ${msg.text()}`);
  });
  page.on("pageerror", err => {
    console.error(`PAGE ERROR: ${err.toString()}`);
  });

  // File paths mapping
  const downloadPaths = {};

  // Expose function to save base64 data directly to file
  await page.exposeFunction("saveBase64File", (base64Data, fileName) => {
    const ext = fileName.split(".").pop().toLowerCase();
    const filePath = path.join(process.cwd(), "scratch", `test_bill.${ext}`);
    const buffer = Buffer.from(base64Data, "base64");
    fs.writeFileSync(filePath, buffer);
    downloadPaths[ext] = filePath;
    console.log(`[Node] Saved exported ${ext} to ${filePath} successfully via interceptor hook!`);
  });

  // Inject interceptor before page load using Playwright's addInitScript
  await page.addInitScript(() => {
    // Intercept createObjectURL to catch blobs directly (like jsPDF generates)
    const originalCreateObjectURL = window.URL.createObjectURL;
    window.URL.createObjectURL = function(obj) {
      const url = originalCreateObjectURL.apply(this, arguments);
      if (obj instanceof Blob) {
        console.log(`[Browser] Intercepted URL.createObjectURL for blob of type ${obj.type}`);
        if (obj.type === "application/pdf") {
          const reader = new FileReader();
          reader.onloadend = () => {
            const base64Data = reader.result.split(",")[1];
            window.saveBase64File(base64Data, "RL_Logistics_Bill_8999.pdf");
          };
          reader.readAsDataURL(obj);
        }
      }
      return url;
    };

    const originalClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = async function() {
      if (this.download && this.href) {
        console.log(`[Browser] Intercepted download click for ${this.download}`);
        if (this.href.startsWith("data:")) {
          const parts = this.href.split(",");
          if (parts[1]) {
            window.saveBase64File(parts[1], this.download);
          }
        } else if (this.href.startsWith("blob:")) {
          try {
            const res = await fetch(this.href);
            const blob = await res.blob();
            const reader = new FileReader();
            reader.onloadend = () => {
              const base64Data = reader.result.split(",")[1];
              window.saveBase64File(base64Data, this.download);
            };
            reader.readAsDataURL(blob);
          } catch (e) {
            console.error("Error converting blob to base64", e);
          }
        }
      }
      return originalClick.apply(this, arguments);
    };
  });

  // Go to page
  console.log("Navigating to home page...");
  await page.goto("http://localhost:3000");
  await page.waitForLoadState("networkidle");

  // Ensure unique bill no
  const testBillNo = 8999;
  console.log("Filling form fields to generate exports...");
  await page.locator("#input-bill-number").fill(String(testBillNo));
  await page.locator("#input-client-name").fill("EXPORT VERIFICATION TEST CLIENT\nADDRESS LINE 1");
  await page.locator("#input-vehicle-no").fill("MH-12-GG-1234");
  
  // Fill first particulars item
  await page.locator("[data-testid='item-particulars-0']").fill("LOGISTICS DELIVERY UNIT");
  await page.locator("[data-testid='item-weight-0']").fill("10");
  await page.locator("[data-testid='item-rate-0']").fill("2000");

  const clickAndVerify = async (buttonSelector, ext) => {
    console.log(`Clicking button: ${buttonSelector}`);
    
    // Reset file if already exists
    const expectedPath = path.join(process.cwd(), "scratch", `test_bill.${ext}`);
    if (fs.existsSync(expectedPath)) {
      fs.unlinkSync(expectedPath);
    }
    
    await page.locator(buttonSelector).click();
    
    // Wait for the file to be written to disk (up to 30 seconds)
    console.log(`Waiting for ${ext} download...`);
    for (let i = 0; i < 300; i++) {
      if (fs.existsSync(expectedPath)) {
        console.log(`Found downloaded file on disk for ${ext} after ${i * 100}ms`);
        break;
      }
      await new Promise(r => setTimeout(r, 100));
    }
    if (!fs.existsSync(expectedPath)) {
      throw new Error(`File ${expectedPath} was not generated or saved on disk within 30s`);
    }
  };

  // Trigger exports
  await clickAndVerify("button:has-text('PNG')", "png");
  await clickAndVerify("button:has-text('JPG')", "jpg");
  await clickAndVerify("button:has-text('Download PDF A4')", "pdf");

  await browser.close();

  // 1. Verify PNG
  console.log("Verifying PNG using identify...");
  const pngInfo = execSync(`identify ${downloadPaths.png}`).toString();
  console.log("PNG Info:", pngInfo.trim());
  if (!pngInfo.includes("PNG")) throw new Error("File is not a valid PNG");
  
  const pngSizeMatch = pngInfo.match(/(\d+)x(\d+)/);
  if (!pngSizeMatch || Number(pngSizeMatch[1]) < 1000 || Number(pngSizeMatch[2]) < 1000) {
    throw new Error(`PNG resolution too low: ${pngSizeMatch ? pngSizeMatch[0] : 'unknown'}`);
  }
  console.log("PNG verification succeeded.");

  // 2. Verify JPG
  console.log("Verifying JPG using identify...");
  const jpgInfo = execSync(`identify ${downloadPaths.jpg}`).toString();
  console.log("JPG Info:", jpgInfo.trim());
  if (!jpgInfo.includes("JPEG")) throw new Error("File is not a valid JPG");
  
  const jpgSizeMatch = jpgInfo.match(/(\d+)x(\d+)/);
  if (!jpgSizeMatch || Number(jpgSizeMatch[1]) < 1000 || Number(jpgSizeMatch[2]) < 1000) {
    throw new Error(`JPG resolution too low: ${jpgSizeMatch ? jpgSizeMatch[0] : 'unknown'}`);
  }
  console.log("JPG verification succeeded.");

  // 3. Verify PDF
  console.log("Verifying PDF using pdfinfo...");
  const pdfInfo = execSync(`pdfinfo ${downloadPaths.pdf}`).toString();
  console.log("PDF Info:\n", pdfInfo);
  if (!pdfInfo.includes("Page size:")) throw new Error("Failed to read PDF page size info");
  
  if (!pdfInfo.includes("A4") && !pdfInfo.includes("595") && !pdfInfo.includes("841")) {
    throw new Error("PDF page size is not A4 dimension");
  }
  console.log("PDF size matches A4 dimensions.");

  console.log("Extracting PDF text via pdftotext...");
  const pdfTextPath = path.join(process.cwd(), "scratch", "test_bill_text.txt");
  execSync(`pdftotext ${downloadPaths.pdf} ${pdfTextPath}`);
  const text = fs.readFileSync(pdfTextPath, "utf8");
  console.log("Extracted Text preview:\n", text.slice(0, 500));
  
  if (!text.includes("R. L. LOGISTICS")) throw new Error("Missing company name in PDF text");
  if (!text.includes("EXPORT VERIFICATION TEST CLIENT")) throw new Error("Missing client name in PDF text");
  if (!text.includes("MH-12-GG-1234")) throw new Error("Missing vehicle number in PDF text");
  if (!text.includes("Rupees Twenty Thousand Only")) throw new Error("Missing correct calculated word total in PDF text");
  
  console.log("PDF text verification succeeded.");
  console.log("=== EXPORT VERIFICATION SUCCESSFUL ===");
}

verify().catch(err => {
  console.error("Verification failed:", err);
  process.exit(1);
});
