import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import * as z from "zod";
import { VIDEO_CONTENT_TYPES, VIDEO_MAX_BYTES, isOwnedVideoPath } from "@/lib/exercises/video";
import { getSessionUserId } from "@/lib/server/auth";
import { getExercise } from "@/lib/server/exercises";

const ExerciseIdSchema = z.uuid();

export async function POST(request: Request): Promise<Response> {
  let body: HandleUploadBody;
  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return Response.json({ error: "Neplatná požiadavka." }, { status: 400 });
  }

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const userId = await getSessionUserId();
        if (!userId) throw new Error("Nie ste prihlásená.");
        const exerciseId = ExerciseIdSchema.parse(clientPayload);
        if (!(await getExercise(exerciseId))) throw new Error("Cvik neexistuje.");
        if (!isOwnedVideoPath(pathname, userId, exerciseId)) throw new Error("Neplatná cesta k videu.");
        return {
          allowedContentTypes: VIDEO_CONTENT_TYPES,
          maximumSizeInBytes: VIDEO_MAX_BYTES,
          addRandomSuffix: true,
          validUntil: Date.now() + 30 * 60 * 1000,
        };
      },
      onUploadCompleted: async () => {},
    });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Video upload token failed:", error);
    return Response.json({ error: "Video sa nepodarilo pripraviť na nahranie." }, { status: 400 });
  }
}
