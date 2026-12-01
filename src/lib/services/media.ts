/**
 * Media upload service.
 *
 * Uploads real image files to `/api/admin/upload` (persisted in `public/uploads/`
 * and tracked in the media library) and returns durable URLs that survive
 * refreshes and render on the live storefront.
 */

export interface UploadedMedia {
  id: string;
  url: string;
  fileName: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  ephemeral: boolean;
}

export interface MediaService {
  upload(files: File[]): Promise<UploadedMedia[]>;
  revoke(media: UploadedMedia): void;
  readonly maxFileBytes: number;
  readonly acceptedTypes: string[];
  readonly isEphemeral: boolean;
}

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_BYTES = 8 * 1024 * 1024;

export class MediaValidationError extends Error {}

function readDimensions(url: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

class LocalServerMediaService implements MediaService {
  readonly maxFileBytes = MAX_BYTES;
  readonly acceptedTypes = ACCEPTED;
  readonly isEphemeral = false;

  async upload(files: File[]): Promise<UploadedMedia[]> {
    const out: UploadedMedia[] = [];

    for (const file of files) {
      if (!ACCEPTED.includes(file.type)) {
        throw new MediaValidationError(
          `${file.name} is not a photo we can use. Please use a JPG, PNG, WEBP or AVIF file.`
        );
      }
      if (file.size > MAX_BYTES) {
        throw new MediaValidationError(
          `${file.name} is too large. Please use a photo under 8 MB.`
        );
      }

      const form = new FormData();
      form.append("file", file);

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: form,
      });

      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        asset?: { id: string; url: string; fileName: string; sizeBytes: number };
      };

      if (!res.ok || !data.ok || !data.asset) {
        throw new MediaValidationError(
          data.message || `Could not upload ${file.name}. Please try again.`
        );
      }

      const dims = await readDimensions(data.asset.url);
      out.push({
        id: data.asset.id,
        url: data.asset.url,
        fileName: data.asset.fileName,
        sizeBytes: data.asset.sizeBytes,
        width: dims?.width,
        height: dims?.height,
        ephemeral: false,
      });
    }

    return out;
  }

  revoke(media: UploadedMedia) {
    if (media.ephemeral) {
      try {
        URL.revokeObjectURL(media.url);
      } catch {
        /* ignore */
      }
    }
  }
}

export const mediaService: MediaService = new LocalServerMediaService();

/** Owner-facing guidance shown beside the uploader. Order matters. */
export const PHOTO_GUIDE = [
  { role: "Front", hint: "The whole product, straight on. This is usually your cover photo." },
  { role: "Angled", hint: "Turned slightly, so it looks three-dimensional." },
  { role: "Back", hint: "The back — straps, panels, anything on the reverse." },
  { role: "Interior", hint: "Open, showing the inside and the pockets." },
  { role: "Detail", hint: "Close up on a zip, a buckle or the stitching." },
  { role: "Lifestyle", hint: "Being used or worn, in a real setting." },
  { role: "Scale", hint: "Next to something familiar, so size is obvious." },
] as const;
