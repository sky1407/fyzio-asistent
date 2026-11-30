import "server-only";
import { del, head, issueSignedToken, presignUrl } from "@vercel/blob";

const PLAYBACK_TTL_MS = 60 * 60 * 1000;

export async function videoPlaybackUrl(pathname: string): Promise<string> {
  const validUntil = Date.now() + PLAYBACK_TTL_MS;
  const token = await issueSignedToken({ pathname, operations: ["get"], validUntil });
  const { presignedUrl } = await presignUrl(token, { operation: "get", pathname, access: "private", validUntil });
  return presignedUrl;
}

export async function videoExists(pathname: string): Promise<boolean> {
  try {
    await head(pathname);
    return true;
  } catch {
    return false;
  }
}

export async function deleteVideo(pathname: string | null): Promise<void> {
  if (!pathname) return;
  try {
    await del(pathname);
  } catch (error) {
    console.error("Deleting video blob failed:", error);
  }
}

export function videosEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}
