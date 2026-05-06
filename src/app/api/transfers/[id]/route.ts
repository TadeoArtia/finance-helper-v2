import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const transfer = await prisma.transfer.findUnique({ where: { id } });

  if (!transfer || transfer.userId !== session.userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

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

  const updated = await prisma.transfer.update({
    where: { id },
    data: {
      type,
      amount,
      date: new Date(date),
      note: note || null,
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const transfer = await prisma.transfer.findUnique({ where: { id } });

  if (!transfer || transfer.userId !== session.userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.transfer.delete({ where: { id } });

  return NextResponse.json({ success: true });
}
