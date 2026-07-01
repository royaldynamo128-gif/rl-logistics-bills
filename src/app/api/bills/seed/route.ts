import { NextResponse } from "next/server";
import { seedSampleBills } from "@/lib/db";

export async function POST() {
  try {
    seedSampleBills(true); // Force clean and seed 25 bills
    return NextResponse.json({ success: true, message: "Database reset and seeded with 25 bills" });
  } catch (error: any) {
    console.error("POST /api/bills/seed error:", error);
    return NextResponse.json(
      { error: "Failed to seed database", details: error.message },
      { status: 500 }
    );
  }
}
