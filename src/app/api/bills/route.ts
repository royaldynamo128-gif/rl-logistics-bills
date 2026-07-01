import { NextResponse } from "next/server";
import { getAllBills, getNextBillNumber, createBill, getBillByNumber } from "@/lib/db";

export async function GET() {
  try {
    const bills = getAllBills();
    const nextBillNumber = getNextBillNumber();
    return NextResponse.json({ bills, nextBillNumber });
  } catch (error: any) {
    console.error("GET /api/bills error:", error);
    return NextResponse.json(
      { error: "Failed to fetch bills", details: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      bill_number,
      bill_date,
      client_name,
      vehicle_no,
      service_tax_payer,
      total_amount,
      advance_amount,
      balance_amount,
      amount_in_words,
      items,
    } = body;

    // Simple validation
    if (!bill_number || !bill_date || !client_name || !vehicle_no) {
      return NextResponse.json(
        { error: "Missing required fields (bill_number, bill_date, client_name, vehicle_no)" },
        { status: 400 }
      );
    }

    const bNum = Number(bill_number);
    if (isNaN(bNum)) {
      return NextResponse.json(
        { error: "Bill number must be a valid integer" },
        { status: 400 }
      );
    }

    // Check if bill number already exists
    const existing = getBillByNumber(bNum);
    if (existing) {
      return NextResponse.json(
        { error: `Bill number ${bNum} already exists in database.` },
        { status: 409 }
      );
    }

    const items_json = JSON.stringify(items || []);

    const newId = createBill({
      bill_number: bNum,
      bill_date,
      client_name,
      vehicle_no,
      service_tax_payer: service_tax_payer || "",
      total_amount: Number(total_amount) || 0,
      advance_amount: Number(advance_amount) || 0,
      balance_amount: Number(balance_amount) || 0,
      amount_in_words: amount_in_words || "",
      items_json,
    });

    return NextResponse.json({ success: true, id: newId });
  } catch (error: any) {
    console.error("POST /api/bills error:", error);
    return NextResponse.json(
      { error: "Failed to create bill", details: error.message },
      { status: 500 }
    );
  }
}
