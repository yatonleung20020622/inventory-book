import { uploadDeclutterListingImage } from "@/lib/actions/declutter-images";
import { compressImageFile } from "@/lib/compress-image";

export async function uploadDeclutterImagesWithCompression(
  listingId: string,
  files: File[],
): Promise<{ uploaded: number; failed: number; errors: string[] }> {
  let uploaded = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const file of files) {
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 1600,
        maxHeight: 1600,
        quality: 0.72,
        mimeType: "image/jpeg",
      });
      const formData = new FormData();
      formData.append("file", compressed);
      const result = await uploadDeclutterListingImage(listingId, formData);
      if (!result.ok) {
        failed += 1;
        errors.push(result.message);
        continue;
      }
      uploaded += 1;
    } catch (error) {
      failed += 1;
      errors.push(
        error instanceof Error ? error.message : "Failed to upload image.",
      );
    }
  }

  return { uploaded, failed, errors };
}
