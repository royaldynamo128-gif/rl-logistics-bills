import { describe, it, expect, beforeAll, vi } from "vitest"
import fs from "fs"
import path from "path"

// Manually parse and load .env file for the Vitest Node environment
try {
  const envPath = path.resolve(process.cwd(), ".env")
  if (fs.existsSync(envPath)) {
    const envConfig = fs.readFileSync(envPath, "utf-8")
    envConfig.split("\n").forEach((line) => {
      const parts = line.split("=")
      if (parts.length >= 2) {
        const key = parts[0].trim()
        const val = parts.slice(1).join("=").trim().replace(/^['"]|['"]$/g, "")
        if (key && !key.startsWith("#")) {
          process.env[key] = val
        }
      }
    })
  }
} catch (e) {
  console.error("Failed to load .env in tests:", e)
}

import { prisma } from "../lib/prisma"

// 1. Mock NextAuth getServerSession to return a mock authenticated user session
vi.mock("next-auth/next", () => ({
  getServerSession: vi.fn().mockImplementation(async () => {
    return {
      userId: "test-user-uuid-1234",
      accessToken: "mock_test_token_oauth_9876",
      user: {
        name: "Test Auth User",
        email: "testuser@rl-logistics.com",
      },
    }
  }),
}))

// 2. Import Route Handler methods
import { GET as getBills, POST as createBill } from "../app/api/bills/route"
import { GET as getBillId, PUT as updateBillId, DELETE as deleteBillId } from "../app/api/bills/[id]/route"
import { POST as createCustomer } from "../app/api/customers/route"
import { DELETE as deleteCustomerId } from "../app/api/customers/[id]/route"
import { GET as getSettings, POST as saveSetting } from "../app/api/settings/route"
import { GET as getExports, POST as logExport } from "../app/api/exports/route"
import { POST as runSeed } from "../app/api/bills/seed/route"

describe("RL Logistics Backend Systems Integration Tests", () => {
  beforeAll(async () => {
    // Seed mock session user first to satisfy database foreign key checks
    await prisma.user.upsert({
      where: { email: "testuser@rl-logistics.com" },
      update: {},
      create: {
        id: "test-user-uuid-1234",
        name: "Test Auth User",
        email: "testuser@rl-logistics.com",
      },
    })

    // Clear and seed database before running integration assertions
    const seedRes = await runSeed()
    expect(seedRes.status).toBe(200)
  })

  // ────────────────────────────────────────────────────────────────────────
  // A. DATABASE INTEGRITY & SEED VERIFICATION
  // ────────────────────────────────────────────────────────────────────────
  describe("Database Integrity & Seed Checks", () => {
    it("should successfully wipe and seed 25 bills and 5 customers", async () => {
      const billCount = await prisma.bill.count({ where: { isDeleted: false, userId: "test-user-uuid-1234" } })
      const customerCount = await prisma.customer.count({ where: { userId: "test-user-uuid-1234" } })
      
      expect(billCount).toBe(25)
      expect(customerCount).toBe(5)
    })
  })

  // ────────────────────────────────────────────────────────────────────────
  // B. BILL CRUD OPERATIONS
  // ────────────────────────────────────────────────────────────────────────
  describe("Bill CRUD endpoints", () => {
    let createdBillId = ""

    it("should create a new bill and automatically link/create the Customer", async () => {
      const payload = {
        bill_number: 9999,
        bill_date: "2026-07-01",
        client_name: "NEW TEST LOGISTICS INC.",
        vehicle_no: "WB11A-0001",
        service_tax_payer: "consignor",
        total_amount: 15000,
        advance_amount: 3000,
        balance_amount: 12000,
        amount_in_words: "Rupees Fifteen Thousand Only",
        items: [
          {
            no: "1",
            particulars: "Verified Cargo Delivery",
            loading_date: "2026-07-01",
            weight_mt: 15,
            rate_per_mt: 1000,
            amount_rs: 15000,
            amount_p: 0,
          },
        ],
      }

      const req = new Request("http://localhost/api/bills", {
        method: "POST",
        body: JSON.stringify(payload),
      })

      const res = await createBill(req)
      if (res.status !== 200) {
        const errJson = await res.json().catch(() => null)
        throw new Error("DEBUG - createBill failed: " + JSON.stringify(errJson))
      }
      expect(res.status).toBe(200)
      
      const body = await res.json()
      expect(body.success).toBe(true)
      expect(body.id).toBeDefined()
      createdBillId = body.id

      // Verify the Customer was automatically registered in database
      const customer = await prisma.customer.findUnique({
        where: { name: "NEW TEST LOGISTICS INC." },
      })
      expect(customer).not.toBeNull()
      expect(customer?.address).toBe("NEW TEST LOGISTICS INC.")
    })

    it("should reject creating duplicate bill numbers with 409 conflict status", async () => {
      const payload = {
        bill_number: 9999, // same duplicate bill number
        bill_date: "2026-07-01",
        client_name: "ANUPAM UDYOG",
        vehicle_no: "WB11A-9999",
        total_amount: 100,
        advance_amount: 0,
        balance_amount: 100,
        items: [],
      }

      const req = new Request("http://localhost/api/bills", {
        method: "POST",
        body: JSON.stringify(payload),
      })

      const res = await createBill(req)
      expect(res.status).toBe(409)
    })

    it("should read specific bill details via GET /api/bills/[id]", async () => {
      const params = Promise.resolve({ id: createdBillId })
      const res = await getBillId(new Request(`http://localhost/api/bills/${createdBillId}`), { params })
      
      expect(res.status).toBe(200)
      const data = await res.json()
      expect(data.bill_number).toBe(9999)
      expect(data.client_name).toBe("NEW TEST LOGISTICS INC.")
    })

    it("should update bill details via PUT /api/bills/[id]", async () => {
      const payload = {
        bill_number: 9999,
        bill_date: "2026-07-02",
        client_name: "NEW TEST LOGISTICS INC.",
        vehicle_no: "WB11A-9999", // updated vehicle number
        service_tax_payer: "consignee",
        total_amount: 20000,
        advance_amount: 5000,
        balance_amount: 15000,
        amount_in_words: "Rupees Twenty Thousand Only",
        items: [],
      }

      const params = Promise.resolve({ id: createdBillId })
      const res = await updateBillId(
        new Request(`http://localhost/api/bills/${createdBillId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        }),
        { params }
      )

      expect(res.status).toBe(200)

      const updatedRecord = await prisma.bill.findUnique({ where: { id: createdBillId } })
      expect(updatedRecord?.vehicleNo).toBe("WB11A-9999")
      expect(updatedRecord?.totalAmount).toBe(20000)
    })

    it("should soft delete a bill via DELETE /api/bills/[id]", async () => {
      const params = Promise.resolve({ id: createdBillId })
      const res = await deleteBillId(
        new Request(`http://localhost/api/bills/${createdBillId}`, { method: "DELETE" }),
        { params }
      )
      expect(res.status).toBe(200)

      // Verify record is flagged as deleted but still physically present in SQLite
      const bill = await prisma.bill.findUnique({ where: { id: createdBillId } })
      expect(bill).not.toBeNull()
      expect(bill?.isDeleted).toBe(true)

      // Verify it is excluded from search/list endpoints
      const listReq = new Request("http://localhost/api/bills?search=NEW+TEST")
      const listRes = await getBills(listReq)
      const data = await listRes.json()
      const found = (data.bills as Array<{ id: string }>).some((b) => b.id === createdBillId)
      expect(found).toBe(false)
    })

    it("should allow creating a new bill with a previously soft-deleted bill number", async () => {
      const payload = {
        bill_number: 9999,
        bill_date: "2026-07-03",
        client_name: "REUSED BILL CLIENT",
        vehicle_no: "WB11A-8888",
        service_tax_payer: "consignor",
        total_amount: 12000,
        advance_amount: 2000,
        balance_amount: 10000,
        amount_in_words: "Rupees Twelve Thousand Only",
        items: [],
      }

      const res = await createBill(
        new Request("http://localhost/api/bills", {
          method: "POST",
          body: JSON.stringify(payload),
        })
      )
      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.success).toBe(true)

      // Clean up recreated bill
      const delRes = await deleteBillId(
        new Request(`http://localhost/api/bills/${body.id}`, { method: "DELETE" }),
        { params: Promise.resolve({ id: body.id }) }
      )
      expect(delRes.status).toBe(200)
    })
  })

  // ────────────────────────────────────────────────────────────────────────
  // C. CUSTOMERS CRUD
  // ────────────────────────────────────────────────────────────────────────
  describe("Customer CRUD endpoints", () => {
    let customerId = ""

    it("should create a new customer via POST /api/customers", async () => {
      const payload = {
        name: "DYNAMIC CARRIER CO.",
        address: "Kolkata Port Trust Area, Sector 5",
      }

      const res = await createCustomer(
        new Request("http://localhost/api/customers", {
          method: "POST",
          body: JSON.stringify(payload),
        })
      )

      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.success).toBe(true)
      expect(body.customer.id).toBeDefined()
      customerId = body.customer.id
    })

    it("should block deleting customer if they have active bills linked", async () => {
      // Find a customer linked to our seeded bills
      const seededBill = await prisma.bill.findFirst({
        where: { isDeleted: false, userId: "test-user-uuid-1234" },
        select: { customerId: true },
      })
      expect(seededBill?.customerId).not.toBeNull()

      const params = Promise.resolve({ id: seededBill!.customerId! })
      const res = await deleteCustomerId(
        new Request(`http://localhost/api/customers/${seededBill!.customerId}`, { method: "DELETE" }),
        { params }
      )
      
      expect(res.status).toBe(400) // Bad request due to integrity link constraints
    })

    it("should delete customer if no bills are linked", async () => {
      const params = Promise.resolve({ id: customerId })
      const res = await deleteCustomerId(
        new Request(`http://localhost/api/customers/${customerId}`, { method: "DELETE" }),
        { params }
      )
      
      expect(res.status).toBe(200)

      const customer = await prisma.customer.findUnique({ where: { id: customerId } })
      expect(customer).toBeNull()
    })
  })

  // ────────────────────────────────────────────────────────────────────────
  // D. SEARCH, FILTERS & SETTINGS
  // ────────────────────────────────────────────────────────────────────────
  describe("Search, Filter and Settings endpoints", () => {
    it("should support paginate search by vehicle number", async () => {
      const req = new Request("http://localhost/api/bills?search=WB23C-4521")
      const res = await getBills(req)
      expect(res.status).toBe(200)
      
      const body = await res.json()
      expect(body.bills.length).toBeGreaterThan(0)
      expect(body.bills[0].vehicle_no).toBe("WB23C-4521")
    })

    it("should log export history metadata via POST /api/exports", async () => {
      const payload = {
        bill_number: 1665,
        format: "PDF",
        file_name: "bill-1665.pdf",
      }

      const postRes = await logExport(
        new Request("http://localhost/api/exports", {
          method: "POST",
          body: JSON.stringify(payload),
        })
      )
      expect(postRes.status).toBe(200)

      const getRes = await getExports()
      expect(getRes.status).toBe(200)
      const body = await getRes.json()
      expect(body.exports.length).toBeGreaterThan(0)
      expect(body.exports[0].billNumber).toBe(1665)
    })

    it("should save and retrieve database key-value settings", async () => {
      const payload = { key: "transport_tax_rate", value: "5.0" }
      const postRes = await saveSetting(
        new Request("http://localhost/api/settings", {
          method: "POST",
          body: JSON.stringify(payload),
        })
      )
      expect(postRes.status).toBe(200)

      const getRes = await getSettings()
      expect(getRes.status).toBe(200)
      const body = await getRes.json()
      expect(body.settings.transport_tax_rate).toBe("5.0")
    })
  })
})
