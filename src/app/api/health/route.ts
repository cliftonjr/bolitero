import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const checkDb = url.searchParams.get("checkDb") === "1";
  const dbConfigured = isDatabaseConfigured();

  let databaseStatus: "configured" | "unconfigured" | "connected" | "error" =
    dbConfigured ? "configured" : "unconfigured";

  if (checkDb && dbConfigured) {
    try {
      const db = getDb();
      await db.execute(sql`SELECT 1`);
      databaseStatus = "connected";
    } catch {
      databaseStatus = "error";
      return NextResponse.json(
        {
          status: "degraded",
          service: "bolitero",
          database: databaseStatus,
          timestamp: new Date().toISOString(),
        },
        { status: 503 }
      );
    }
  }

  return NextResponse.json(
    {
      status: "ok",
      service: "bolitero",
      database: databaseStatus,
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
