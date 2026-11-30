import { NextResponse, type NextRequest } from "next/server";
import { cleanupOrphanedImages } from "@/lib/storage-cleanup";

// Weekly job (see vercel.json). Vercel Cron sends `Authorization: Bearer $CRON_SECRET`.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const result = await cleanupOrphanedImages();
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "cleanup failed" }, { status: 500 });
  }
}
