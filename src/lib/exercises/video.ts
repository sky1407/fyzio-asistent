export const VIDEO_MAX_BYTES = 200 * 1024 * 1024;

export const VIDEO_EXTENSIONS = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
} as const;

export type VideoContentType = keyof typeof VIDEO_EXTENSIONS;

export const VIDEO_CONTENT_TYPES = Object.keys(VIDEO_EXTENSIONS) as VideoContentType[];

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

export function isVideoContentType(value: string): value is VideoContentType {
  return Object.hasOwn(VIDEO_EXTENSIONS, value);
}

export function videoUploadPath(userId: string, exerciseId: string, contentType: VideoContentType): string {
  return `videos/${userId}/${exerciseId}/video.${VIDEO_EXTENSIONS[contentType]}`;
}

export function isOwnedVideoPath(pathname: string, userId: string, exerciseId: string): boolean {
  const match = new RegExp(`^videos/(${UUID})/(${UUID})/video(?:-[A-Za-z0-9]+)?\\.(mp4|webm|mov)$`).exec(pathname);
  return match !== null && match[1] === userId && match[2] === exerciseId;
}

export function videoSizeError(size: number): string | null {
  if (size <= 0) return "Súbor je prázdny.";
  if (size > VIDEO_MAX_BYTES) return `Video je príliš veľké. Maximum je ${VIDEO_MAX_BYTES / 1024 / 1024} MB.`;
  return null;
}
