import { toPatientsCsv } from "@/lib/patients/csv";
import { getSessionUserId } from "@/lib/server/auth";
import { listAllPatients } from "@/lib/server/patients";

export async function GET(request: Request): Promise<Response> {
  if (!(await getSessionUserId())) return new Response("Nie ste prihlásená.", { status: 401 });
  const template = new URL(request.url).searchParams.get("vzor") === "1";
  try {
    const csv = toPatientsCsv(template ? [] : await listAllPatients());
    const name = template ? "pacienti-vzor.csv" : `pacienti-${new Date().toISOString().slice(0, 10)}.csv`;
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${name}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Patient export failed:", error);
    return new Response("Export sa nepodaril.", { status: 500 });
  }
}
