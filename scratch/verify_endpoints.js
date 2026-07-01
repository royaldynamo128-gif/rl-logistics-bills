const { DatabaseSync } = require("node:sqlite");
const path = require("path");

const DB_PATH = path.resolve(process.cwd(), "bills.db");
const API_URL = "http://localhost:3000/api/bills";

function getDbConnection() {
  return new DatabaseSync(DB_PATH);
}

async function runStage1() {
  console.log("=== STAGE 1: Testing REST endpoints and DB Verification ===");
  const db = getDbConnection();

  // 1. Verify GET `/api/bills`
  console.log("Testing GET /api/bills...");
  const getRes = await fetch(API_URL);
  if (!getRes.ok) throw new Error("GET /api/bills failed");
  const getData = await getRes.json();
  console.log(`GET /api/bills successful. Found ${getData.bills.length} bills.`);

  // 2. Verify POST `/api/bills`
  const testBillNumber = 99999;
  console.log(`Checking if bill #${testBillNumber} exists in DB before POST...`);
  let dbRowBefore = db.prepare("SELECT * FROM bills WHERE bill_number = ?").get(testBillNumber);
  if (dbRowBefore) {
    console.log(`Cleaning up pre-existing bill #${testBillNumber}`);
    db.prepare("DELETE FROM bills WHERE bill_number = ?").run(testBillNumber);
  }

  const payload = {
    bill_number: testBillNumber,
    bill_date: "2026-07-01",
    client_name: "TEST CLIENT ACCEPTANCE",
    vehicle_no: "MH-46-AA-0000",
    service_tax_payer: "consignor",
    total_amount: 15000,
    advance_amount: 5000,
    balance_amount: 10000,
    amount_in_words: "Rupees Ten Thousand Only",
    items: [{ no: "1", particulars: "TEST GOODS", loading_date: "", weight_mt: 5, rate_per_mt: 3000, amount_rs: 15000, amount_p: 0 }]
  };

  console.log("POSTing new bill...");
  const postRes = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!postRes.ok) {
    const errText = await postRes.text();
    throw new Error(`POST /api/bills failed: ${errText}`);
  }
  const postData = await postRes.json();
  const newId = postData.id;
  console.log(`POST successful. Created Bill ID: ${newId}`);

  // DB Verification after POST
  console.log("Verifying record in database...");
  const dbRowAfter = db.prepare("SELECT * FROM bills WHERE id = ?").get(newId);
  if (!dbRowAfter) throw new Error("Record not found in database after POST");
  if (Number(dbRowAfter.bill_number) !== testBillNumber) throw new Error("Bill number mismatch in DB");
  if (dbRowAfter.client_name !== "TEST CLIENT ACCEPTANCE") throw new Error("Client name mismatch in DB");
  console.log("Database verification after POST successful!");

  // 3. Verify GET `/api/bills/[id]`
  console.log(`GET /api/bills/${newId}...`);
  const getByIdRes = await fetch(`${API_URL}/${newId}`);
  if (!getByIdRes.ok) throw new Error(`GET /api/bills/${newId} failed`);
  const getByIdData = await getByIdRes.json();
  if (getByIdData.client_name !== "TEST CLIENT ACCEPTANCE") throw new Error("GET response details mismatch");
  console.log("GET /api/bills/[id] successful!");

  // 4. Verify PUT `/api/bills/[id]`
  console.log("PUT /api/bills/[id] updating record...");
  const updatedPayload = { ...payload, client_name: "TEST CLIENT ACCEPTANCE UPDATED" };
  const putRes = await fetch(`${API_URL}/${newId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updatedPayload)
  });
  if (!putRes.ok) throw new Error("PUT failed");
  console.log("PUT request successful!");

  // DB Verification after PUT
  const dbRowAfterPut = db.prepare("SELECT * FROM bills WHERE id = ?").get(newId);
  if (dbRowAfterPut.client_name !== "TEST CLIENT ACCEPTANCE UPDATED") {
    throw new Error("Update not persisted in DB");
  }
  console.log("Database verification after PUT successful!");

  // 5. Verify DELETE `/api/bills/[id]`
  console.log("DELETE /api/bills/[id] deleting record...");
  const delRes = await fetch(`${API_URL}/${newId}`, { method: "DELETE" });
  if (!delRes.ok) throw new Error("DELETE failed");
  console.log("DELETE request successful!");

  // DB Verification after DELETE
  const dbRowAfterDelete = db.prepare("SELECT * FROM bills WHERE id = ?").get(newId);
  if (dbRowAfterDelete) throw new Error("Record still exists in DB after DELETE");
  console.log("Database verification after DELETE successful!");

  // 6. Setup Persistence Check across restart
  const persistenceBillNumber = 99998;
  console.log(`Creating persistence test bill #${persistenceBillNumber}...`);
  db.prepare("DELETE FROM bills WHERE bill_number = ?").run(persistenceBillNumber);

  const persPayload = { ...payload, bill_number: persistenceBillNumber, client_name: "PERSISTENCE CHECK CLIENT" };
  const persPostRes = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(persPayload)
  });
  if (!persPostRes.ok) throw new Error("Failed to create persistence test bill");
  const persPostData = await persPostRes.json();
  console.log(`Persistence test bill created with ID ${persPostData.id}. Stage 1 complete.`);
}

async function runStage2() {
  console.log("=== STAGE 2: Verifying Persistence After Restart ===");
  const db = getDbConnection();
  const persistenceBillNumber = 99998;

  // Retrieve bill from DB directly
  console.log("Checking DB directly for persistence bill...");
  const dbRow = db.prepare("SELECT * FROM bills WHERE bill_number = ?").get(persistenceBillNumber);
  if (!dbRow) throw new Error("Persistence bill not found in DB after restart!");
  console.log("Bill still exists in DB.");

  // Retrieve bill from API
  console.log("Checking API for persistence bill...");
  const getRes = await fetch(API_URL);
  if (!getRes.ok) throw new Error("GET /api/bills failed after restart");
  const getData = await getRes.json();
  const found = getData.bills.find(b => b.bill_number === persistenceBillNumber);
  if (!found) throw new Error("Persistence bill not returned by API after restart!");
  if (found.client_name !== "PERSISTENCE CHECK CLIENT") throw new Error("Data mismatch in persisted record after restart");
  console.log("API returned persistence bill correctly.");

  // Clean up
  console.log("Cleaning up persistence check bill...");
  await fetch(`${API_URL}/${found.id}`, { method: "DELETE" });
  console.log("Cleaned up persistence check bill successfully.");
  console.log("=== STAGE 2 SUCCESSFUL ===");
}

const args = process.argv.slice(2);
if (args[0] === "--stage1") {
  runStage1().catch(err => {
    console.error("Stage 1 Error:", err);
    process.exit(1);
  });
} else if (args[0] === "--stage2") {
  runStage2().catch(err => {
    console.error("Stage 2 Error:", err);
    process.exit(1);
  });
} else {
  console.log("Please specify --stage1 or --stage2");
}
