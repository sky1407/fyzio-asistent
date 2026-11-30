import { describe, expect, it } from "vitest";
import { VIDEO_MAX_BYTES, isOwnedVideoPath, isVideoContentType, videoSizeError, videoUploadPath } from "./video";

const USER = "3f2b8c1e-4d5a-4b6c-9e7f-0a1b2c3d4e5f";
const OTHER = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";
const EXERCISE = "11111111-2222-4333-8444-555555555555";

describe("video paths", () => {
  it("builds a path scoped to the user and exercise", () => {
    expect(videoUploadPath(USER, EXERCISE, "video/mp4")).toBe(`videos/${USER}/${EXERCISE}/video.mp4`);
  });

  it("accepts the upload path with or without a random suffix", () => {
    const path = videoUploadPath(USER, EXERCISE, "video/quicktime");
    expect(isOwnedVideoPath(path, USER, EXERCISE)).toBe(true);
    expect(isOwnedVideoPath(`videos/${USER}/${EXERCISE}/video-AbC123.mov`, USER, EXERCISE)).toBe(true);
  });

  it("rejects paths of another user, another exercise or traversal tricks", () => {
    const path = videoUploadPath(USER, EXERCISE, "video/mp4");
    expect(isOwnedVideoPath(path, OTHER, EXERCISE)).toBe(false);
    expect(isOwnedVideoPath(path, USER, OTHER)).toBe(false);
    expect(isOwnedVideoPath(`videos/${USER}/${EXERCISE}/../${OTHER}/video.mp4`, USER, EXERCISE)).toBe(false);
    expect(isOwnedVideoPath(`videos/${USER}/${EXERCISE}/video.exe`, USER, EXERCISE)).toBe(false);
  });
});

describe("video validation", () => {
  it("allows only common video types", () => {
    expect(isVideoContentType("video/mp4")).toBe(true);
    expect(isVideoContentType("video/webm")).toBe(true);
    expect(isVideoContentType("image/png")).toBe(false);
    expect(isVideoContentType("toString")).toBe(false);
  });

  it("checks the file size", () => {
    expect(videoSizeError(0)).not.toBeNull();
    expect(videoSizeError(VIDEO_MAX_BYTES)).toBeNull();
    expect(videoSizeError(VIDEO_MAX_BYTES + 1)).toContain("200 MB");
  });
});
