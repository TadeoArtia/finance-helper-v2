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

  const trade = await prisma.trade.findUnique({ where: { id } });

  if (!trade || trade.userId !== session.userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json();
  const { type, symbol, shares, price, fee, date, note } = body;

  if (!type || !symbol || !shares || !price || !date) {
    return NextResponse.json({ error: "type, symbol, shares, price, and date are required" }, { status: 400 });
  }

  if (type !== "buy" && type !== "sell") {
    return NextResponse.json({ error: "type must be buy or sell" }, { status: 400 });
  }

  if (typeof symbol !== "string" || symbol.trim().length === 0) {
    return NextResponse.json({ error: "symbol must be a non-empty string" }, { status: 400 });
  }

  if (typeof shares !== "number" || shares <= 0) {
    return NextResponse.json({ error: "shares must be a positive number" }, { status: 400 });
  }

  if (typeof price !== "number" || price <= 0) {
    return NextResponse.json({ error: "price must be a positive number" }, { status: 400 });
  }

  if (fee !== undefined && (typeof fee !== "number" || fee < 0)) {
    return NextResponse.json({ error: "fee must be a non-negative number" }, { status: 400 });
  }

  const updated = await prisma.trade.update({
    where: { id },
    data: {
      type,
      symbol: symbol.trim().toUpperCase(),
      shares,
      price,
      fee: fee ?? 0,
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

  const trade = await prisma.trade.findUnique({ where: { id } });

  if (!trade || trade.userId !== session.userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.trade.delete({ where: { id } });

  return NextResponse.json({ success: true });
}
