import api from "@/lib/axios";

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const MAX_ANSWER_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB — matches the student-facing limit

export function validateAnswerImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return "Only JPG, PNG, or WebP images are allowed.";
  }
  if (file.size > MAX_ANSWER_IMAGE_BYTES) {
    return "Image must be 10MB or smaller.";
  }
  return null;
}

/**
 * Uploads one picture through the backend's single upload door
 * (POST /api/uploads/images/), which stores it as a resized WebP, and
 * returns its public URL. Nothing is uploaded straight to R2 any more.
 */
export async function uploadImage(file: File): Promise<string> {
  const body = new FormData();
  body.append("file", file, file.name);
  const { data } = await api.post<{ url?: string }>("/api/uploads/images/", body);
  if (!data?.url) {
    throw new Error("Invalid upload response returned by server.");
  }
  return data.url;
}
