// @ts-ignore
import { DatabaseSync } from "node:sqlite";
import path from "path";

const DB_PATH = path.resolve(process.cwd(), "bills.db");

let dbInstance: DatabaseSync | null = null;

function getDb(): DatabaseSync {
  if (!dbInstance) {
    dbInstance = new DatabaseSync(DB_PATH);
    // Initialize the schema
    dbInstance.exec(`
      CREATE TABLE IF NOT EXISTS bills (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        bill_number INTEGER UNIQUE,
        bill_date TEXT NOT NULL,
        client_name TEXT NOT NULL,
        vehicle_no TEXT NOT NULL,
        service_tax_payer TEXT,
        total_amount REAL NOT NULL,
        advance_amount REAL NOT NULL,
        balance_amount REAL NOT NULL,
        amount_in_words TEXT NOT NULL,
        items_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    // Auto-seed on first connection if database is empty
    const stmtCount = dbInstance.prepare("SELECT COUNT(*) as count FROM bills");
    const countRes = stmtCount.get() as any;
    const count = countRes ? Number(countRes.count) : 0;
    if (count === 0) {
      seedSampleBillsWithDb(dbInstance);
    }
  }
  return dbInstance;
}

export interface BillItem {
  no: string;
  particulars: string;
  loading_date: string;
  weight_mt: number;
  rate_per_mt: number;
  amount_rs: number;
  amount_p: number;
}

export interface Bill {
  id?: number;
  bill_number: number;
  bill_date: string;
  client_name: string;
  vehicle_no: string;
  service_tax_payer: "consignor" | "consignee" | "";
  total_amount: number;
  advance_amount: number;
  balance_amount: number;
  amount_in_words: string;
  items_json: string; // JSON string of BillItem[]
  created_at?: string;
  updated_at?: string;
}

export function initDb() {
  getDb();
  seedSampleBills(false);
}

export function getAllBills(): Bill[] {
  const db = getDb();
  const stmt = db.prepare("SELECT * FROM bills ORDER BY bill_number DESC");
  const rows = stmt.all() as any[];
  return rows.map(row => ({
    ...row,
    bill_number: Number(row.bill_number),
    total_amount: Number(row.total_amount),
    advance_amount: Number(row.advance_amount),
    balance_amount: Number(row.balance_amount),
  }));
}

export function getBillById(id: number): Bill | null {
  const db = getDb();
  const stmt = db.prepare("SELECT * FROM bills WHERE id = ?");
  const row = stmt.get(id) as any;
  if (!row) return null;
  return {
    ...row,
    bill_number: Number(row.bill_number),
    total_amount: Number(row.total_amount),
    advance_amount: Number(row.advance_amount),
    balance_amount: Number(row.balance_amount),
  };
}

export function getBillByNumber(billNumber: number): Bill | null {
  const db = getDb();
  const stmt = db.prepare("SELECT * FROM bills WHERE bill_number = ?");
  const row = stmt.get(billNumber) as any;
  if (!row) return null;
  return {
    ...row,
    bill_number: Number(row.bill_number),
    total_amount: Number(row.total_amount),
    advance_amount: Number(row.advance_amount),
    balance_amount: Number(row.balance_amount),
  };
}

export function getNextBillNumber(): number {
  const db = getDb();
  const stmt = db.prepare("SELECT MAX(bill_number) as max_val FROM bills");
  const result = stmt.get() as any;
  const maxVal = result ? result.max_val : null;
  return maxVal ? Number(maxVal) + 1 : 1660; // Default starts at 1660 as per reference photo
}

export function createBill(bill: Omit<Bill, "id" | "created_at" | "updated_at">): number {
  const db = getDb();
  const now = new Date().toISOString();
  
  const stmt = db.prepare(`
    INSERT INTO bills (
      bill_number, bill_date, client_name, vehicle_no, service_tax_payer,
      total_amount, advance_amount, balance_amount, amount_in_words, items_json,
      created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    )
  `);
  
  stmt.run(
    bill.bill_number,
    bill.bill_date,
    bill.client_name,
    bill.vehicle_no,
    bill.service_tax_payer,
    bill.total_amount,
    bill.advance_amount,
    bill.balance_amount,
    bill.amount_in_words,
    bill.items_json,
    now,
    now
  );

  // Get the last inserted id
  const idStmt = db.prepare("SELECT last_insert_rowid() as last_id");
  const res = idStmt.get() as any;
  return res.last_id;
}

export function updateBill(id: number, bill: Omit<Bill, "id" | "created_at" | "updated_at">): boolean {
  const db = getDb();
  const now = new Date().toISOString();

  const stmt = db.prepare(`
    UPDATE bills SET
      bill_number = ?,
      bill_date = ?,
      client_name = ?,
      vehicle_no = ?,
      service_tax_payer = ?,
      total_amount = ?,
      advance_amount = ?,
      balance_amount = ?,
      amount_in_words = ?,
      items_json = ?,
      updated_at = ?
    WHERE id = ?
  `);

  stmt.run(
    bill.bill_number,
    bill.bill_date,
    bill.client_name,
    bill.vehicle_no,
    bill.service_tax_payer,
    bill.total_amount,
    bill.advance_amount,
    bill.balance_amount,
    bill.amount_in_words,
    bill.items_json,
    now,
    id
  );

  return true;
}

export function deleteBill(id: number): boolean {
  const db = getDb();
  const stmt = db.prepare("DELETE FROM bills WHERE id = ?");
  stmt.run(id);
  return true;
}

export function seedSampleBills(clearFirst = false): void {
  const db = getDb();
  
  if (clearFirst) {
    db.exec("DELETE FROM bills");
    db.exec("DELETE FROM sqlite_sequence WHERE name='bills'");
  } else {
    // Check if we already have bills in the DB
    const stmtCount = db.prepare("SELECT COUNT(*) as count FROM bills");
    const countRes = stmtCount.get() as any;
    const count = countRes ? Number(countRes.count) : 0;
    if (count > 0) return; // Do not overwrite if data exists
  }

  seedSampleBillsWithDb(db);
}

function seedSampleBillsWithDb(db: DatabaseSync): void {
  const clients = [
    "ACME INDUSTRIAL SUPPLIES\n101 WAREHOUSE RD\nKALAMBOLI, NAVI MUMBAI",
    "ISPAT STEEL TRADERS\nSECTOR 4, STEEL MARKET\nKALAMBOLI, NAVI MUMBAI",
    "BAJAJ AUTO LOGISTICS\nAKURDI, PUNE, MAHARASHTRA",
    "MAHARASHTRA METAL CORP\nTALOJA MIDC, NAVI MUMBAI",
    "SUPREME INDUSTRIES LTD\nJALGAON, MAHARASHTRA",
    "JINDAL STEEL & POWER\nGANDHIDHAM, GUJARAT",
    "TATA STEEL PROCESSING\nRANJANGAON MIDC, PUNE",
    "RAIPUR METALS & LOGISTICS\nLOHA BAZAR, RAIPUR"
  ];

  const vehicles = [
    "MH-46-XY-9999", "MH-12-PQ-5555", "MH-43-BB-1234", "GJ-12-ZT-8888",
    "CG-04-JD-4321", "MH-09-Q-7777", "MH-14-EU-3333", "MH-04-GP-8822"
  ];

  const particulars = [
    "INDUSTRIAL MACHINERIES", "HR STEEL COILS", "MS BARS & STRUCTURAL STEEL",
    "PLASTIC RAW MATERIALS", "AUTOMOBILE PARTS", "HEAVY EQUIPMENTS", "ALUMINIUM INGOTS"
  ];

  const rates = [1200, 1500, 1800, 2000, 2200, 2400, 2500, 3000];
  const weights = [8.5, 12.4, 16.5, 20.2, 24.1, 6.8, 15.0, 18.7, 22.0, 26.5];

  const today = new Date();
  
  for (let i = 0; i < 25; i++) {
    const billNumber = 1660 + i;
    
    // Create date subtract (25 - i) days
    const d = new Date(today);
    d.setDate(today.getDate() - (25 - i));
    const billDate = d.toISOString().split("T")[0];

    const clientName = clients[i % clients.length];
    const vehicleNo = vehicles[i % vehicles.length];
    const p = particulars[i % particulars.length];
    const wt = weights[i % weights.length];
    const rt = rates[i % rates.length];
    
    const amt = Math.round(wt * rt * 100) / 100;
    const amount_rs = Math.floor(amt);
    const amount_p = Math.round((amt - amount_rs) * 100);

    const items = [
      {
        no: "1",
        particulars: p,
        loading_date: billDate,
        weight_mt: wt,
        rate_per_mt: rt,
        amount_rs,
        amount_p
      }
    ];

    const advance_amount = Math.round((amt * 0.25) / 100) * 100;
    const balance_amount = amt - advance_amount;
    const amount_in_words = numberToWordsIndian(amt);

    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO bills (
        bill_number, bill_date, client_name, vehicle_no, service_tax_payer,
        total_amount, advance_amount, balance_amount, amount_in_words, items_json,
        created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
      )
    `);
    
    stmt.run(
      billNumber,
      billDate,
      clientName,
      vehicleNo,
      "consignor",
      amt,
      advance_amount,
      balance_amount,
      amount_in_words,
      JSON.stringify(items),
      now,
      now
    );
  }
}

// Indian Currency Words Converter helper for database seeding
function numberToWordsIndian(num: number): string {
  const a = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
    "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"
  ];
  const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  function g(n: number): string {
    if (n < 20) return a[n];
    const digit = n % 10;
    return b[Math.floor(n / 10)] + (digit ? " " + a[digit] : "");
  }

  function c(n: number): string {
    if (n === 0) return "";
    let str = "";
    if (n >= 10000000) {
      str += c(Math.floor(n / 10000000)) + " Crore ";
      n %= 10000000;
    }
    if (n >= 100000) {
      str += g(Math.floor(n / 100000)) + " Lakh ";
      n %= 100000;
    }
    if (n >= 1000) {
      str += g(Math.floor(n / 1000)) + " Thousand ";
      n %= 1000;
    }
    if (n >= 100) {
      str += a[Math.floor(n / 100)] + " Hundred ";
      n %= 100;
    }
    if (n > 0) {
      if (str !== "") str += "and ";
      str += g(n);
    }
    return str.trim();
  }

  const rounded = Math.round(num);
  if (rounded === 0) return "Rupees Zero Only";
  return "Rupees " + c(rounded) + " Only";
}
