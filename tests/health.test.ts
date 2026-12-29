import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/health/route";

describe("smoke test /api/health", () => {
  it("responde 200 OK con payload estructurado", async () => {
    const request = new Request("http://localhost:3000/api/health", {
      method: "GET",
    });
    const response = await GET(request);
    expect(response.status).toBe(200);

    const body = (await response.json()) as {
      status: string;
      service: string;
      database: string;
      timestamp: string;
    };

    expect(body.status).toBe("ok");
    expect(body.service).toBe("bolitero");
    expect(["configured", "unconfigured"]).toContain(body.database);
    expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);
  });
});
