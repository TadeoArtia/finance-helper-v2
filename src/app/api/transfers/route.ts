import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const transfers = await prisma.transfer.findMany({
    where: { userId: session.userId },
    orderBy: { date: "desc" },
  });

  return NextResponse.json(transfers);
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { type, amount, date, note } = body;

  if (!type || !amount || !date) {
    return NextResponse.json({ error: "type, amount, and date are required" }, { status: 400 });
  }

  if (type !== "deposit" && type !== "withdrawal") {
    return NextResponse.json({ error: "type must be deposit or withdrawal" }, { status: 400 });
  }

  if (typeof amount !== "number" || amount <= 0) {
    return NextResponse.json({ error: "amount must be a positive number" }, { status: 400 });
  }

  const transfer = await prisma.transfer.create({
    data: {
      userId: session.userId,
      type,
      amount,
      date: new Date(date),
      note: note || null,
    },
  });

  return NextResponse.json(transfer, { status: 201 });
}
