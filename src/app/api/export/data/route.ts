import { getSessionUserId } from "@/lib/server/auth";
import { exportUserData } from "@/lib/server/export";

export async function GET(): Promise<Response> {
  if (!(await getSessionUserId())) return new Response("Nie ste prihlásená.", { status: 401 });
  try {
    const data = await exportUserData();
    return new Response(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="fyzio-asistent-export-${data.exportedAt.slice(0, 10)}.json"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Data export failed:", error);
    return new Response("Export sa nepodaril.", { status: 500 });
  }
}
