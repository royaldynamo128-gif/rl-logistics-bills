import { prisma } from "./prisma"

export async function seedUserData(userId: string) {
  return prisma.$transaction(async (tx) => {
    // 0. Ensure user exists to satisfy foreign key constraints
    if (userId) {
      const email = userId === "test-user-uuid-1234"
        ? "testuser@rl-logistics.com"
        : userId === "local-user"
          ? "local@rl-logistics.com"
          : (userId === "guest" ? "guest@local" : `${userId}@test.com`)
      const name = userId === "local-user"
        ? "Owner"
        : userId === "guest"
          ? "Guest User"
          : `Test User ${userId}`
      await tx.user.upsert({
        where: { id: userId },
        update: { email, name },
        create: {
          id: userId,
          email,
          name,
        },
      })
    }

    // 1. Create sample Customers for this user
    const customerNames = [
      "ANUPAM UDYOG",
      "MAHABIR TRANSPORT CO.",
      "SHREE BALAJI LOGISTICS",
      "BHARAT CEMENT AGENCIES",
      "R. K. ENTERPRISES",
    ]

    const customers = []
    for (const name of customerNames) {
      let c = await tx.customer.findUnique({
        where: { name }
      })
      if (!c) {
        c = await tx.customer.create({
          data: {
            name,
            address: `${name}\nIndustrial Area Phase 2, Kolkata`,
            userId,
          },
        })
      } else if (!c.userId) {
        c = await tx.customer.update({
          where: { id: c.id },
          data: { userId },
        })
      }
      customers.push(c)
    }

    // 2. Create 25 sample bills for this user
    const baseBillNumber = 1660
    const vehicles = ["WB23C-4521", "NL01A-9832", "OD02B-7712", "HR55D-2039", "BR06G-8812"]
    const services = ["consignor", "consignee", ""]

    for (let i = 0; i < 25; i++) {
      const billNumber = baseBillNumber + i
      const customer = customers[i % customers.length]
      
      const date = new Date()
      date.setDate(date.getDate() - i)
      const billDate = date.toISOString().split("T")[0]

      const weight = 10 + (i * 0.5)
      const rate = 850 + (i * 10)
      const amount = Math.round(weight * rate)

      const items = [
        {
          no: "1",
          particulars: `Industrial Raw Material Consignment ${i + 1}`,
          loading_date: billDate,
          weight_mt: weight,
          rate_per_mt: rate,
          amount_rs: amount,
          amount_p: 0,
        },
      ]

      // Check if bill exists
      const existing = await tx.bill.findUnique({
        where: { billNumber_userId: { billNumber, userId } }
      })

      if (!existing) {
        await tx.bill.create({
          data: {
            billNumber,
            billDate,
            client_name: customer.name,
            vehicleNo: vehicles[i % vehicles.length],
            serviceTaxPayer: services[i % services.length] as "consignor" | "consignee" | "",
            totalAmount: amount,
            advanceAmount: Math.round(amount * 0.2),
            balanceAmount: amount - Math.round(amount * 0.2),
            amountInWords: `Rupees ${amount} Only`,
            itemsJson: JSON.stringify(items),
            customerId: customer.id,
            userId,
          },
        })
      } else if (!existing.customerId) {
        await tx.bill.update({
          where: { id: existing.id },
          data: { customerId: customer.id },
        })
      }
    }
  })
}
