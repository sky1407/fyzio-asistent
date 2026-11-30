import { getSessionUserId } from "@/lib/server/auth";
import { getExerciseVideoPath } from "@/lib/server/exercises";
import { videoPlaybackUrl } from "@/lib/server/videos";

export async function GET(_request: Request, { params }: RouteContext<"/api/cviky/[id]/video">): Promise<Response> {
  if (!(await getSessionUserId())) return new Response("Nie ste prihlásená.", { status: 401 });
  const { id } = await params;
  const pathname = await getExerciseVideoPath(id);
  if (!pathname) return new Response("Video neexistuje.", { status: 404 });
  try {
    const url = await videoPlaybackUrl(pathname);
    return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Video playback URL failed:", error);
    return new Response("Video sa nepodarilo načítať.", { status: 502 });
  }
}
