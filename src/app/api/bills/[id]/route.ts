import { NextResponse } from "next/server";
import { getBillById, updateBill, deleteBill, getBillByNumber } from "@/lib/db";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const id = Number(resolvedParams.id);
    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid ID parameter" }, { status: 400 });
    }
    const bill = getBillById(id);
    if (!bill) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }
    return NextResponse.json(bill);
  } catch (error: any) {
    console.error("GET /api/bills/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to fetch bill", details: error.message },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const id = Number(resolvedParams.id);
    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid ID parameter" }, { status: 400 });
    }

    const currentBill = getBillById(id);
    if (!currentBill) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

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
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const bNum = Number(bill_number);
    if (isNaN(bNum)) {
      return NextResponse.json({ error: "Bill number must be an integer" }, { status: 400 });
    }

    // Check duplicate bill number (excluding current bill)
    const existing = getBillByNumber(bNum);
    if (existing && existing.id !== id) {
      return NextResponse.json(
        { error: `Bill number ${bNum} is already assigned to another bill.` },
        { status: 409 }
      );
    }

    const items_json = JSON.stringify(items || []);

    updateBill(id, {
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

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("PUT /api/bills/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update bill", details: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const id = Number(resolvedParams.id);
    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid ID parameter" }, { status: 400 });
    }

    const currentBill = getBillById(id);
    if (!currentBill) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

    deleteBill(id);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/bills/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete bill", details: error.message },
      { status: 500 }
    );
  }
}
