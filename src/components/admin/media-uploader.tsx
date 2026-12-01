"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  ImageIcon,
  Loader2,
  Trash2,
  TriangleAlert,
  Upload,
} from "lucide-react";
import {
  MediaValidationError,
  mediaService,
} from "@/lib/services/media";
import type { MediaAsset } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

function fileSize(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb >= 10 ? Math.round(mb) : Number(mb.toFixed(1))} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function typeLabel(mime: string): string {
  const sub = (mime.split("/")[1] ?? mime).toUpperCase();
  return sub === "JPEG" ? "JPG" : sub;
}

export function MediaUploader({ initialAssets = [] }: { initialAssets?: MediaAsset[] }) {
  const router = useRouter();
  const [assets, setAssets] = useState<MediaAsset[]>(initialAssets);
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const accepted = mediaService.acceptedTypes;
  const limitLine = `${accepted.map(typeLabel).join(", ")} — up to ${fileSize(
    mediaService.maxFileBytes
  )} each`;

  async function take(list: FileList | null) {
    const files = list ? Array.from(list) : [];
    if (files.length === 0) return;

    setBusy(true);
    setProblems([]);

    const added: MediaAsset[] = [];
    const rejected: string[] = [];

    for (const file of files) {
      try {
        const [uploaded] = await mediaService.upload([file]);
        if (uploaded) {
          added.push({
            id: uploaded.id,
            url: uploaded.url,
            fileName: uploaded.fileName,
            sizeBytes: uploaded.sizeBytes,
            mimeType: file.type,
            uploadedAt: new Date().toISOString(),
          });
        }
      } catch (err) {
        rejected.push(
          err instanceof MediaValidationError
            ? err.message
            : `${file.name} could not be uploaded. Please try again.`
        );
      }
    }

    if (added.length > 0) {
      setAssets((prev) => [...added, ...prev]);
      router.refresh();
    }
    setProblems(rejected);
    setBusy(false);

    if (inputRef.current) inputRef.current.value = "";
  }

  async function removeOne(asset: MediaAsset) {
    setDeletingId(asset.id);
    try {
      const res = await fetch("/api/admin/upload", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: asset.id }),
      });
      if (res.ok) {
        setAssets((prev) => prev.filter((a) => a.id !== asset.id));
        router.refresh();
      }
    } finally {
      setDeletingId(null);
    }
  }

  async function copyUrl(asset: MediaAsset) {
    try {
      await navigator.clipboard.writeText(asset.url);
      setCopiedId(asset.id);
      setTimeout(() => setCopiedId((prev) => (prev === asset.id ? null : prev)), 1800);
    } catch {
      /* ignore */
    }
  }

  return (
    <div>
      {/* ---------------- pick ---------------- */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void take(e.dataTransfer.files);
        }}
        className={cn(
          "rounded-md border px-5 py-8 text-center transition-colors",
          dragging ? "border-ink bg-paper-sunk" : "border-border bg-paper/50"
        )}
      >
        <ImageIcon className="mx-auto size-6 text-muted-foreground/60" aria-hidden="true" />
        <p className="mt-3 text-[0.9375rem] font-medium">Upload photos to your library</p>
        <p className="mx-auto mt-1 max-w-[44ch] text-[0.875rem] text-muted-foreground">
          Pick from your camera roll or drag photos onto this box. Uploaded photos are saved
          permanently and can be used on any product.
        </p>

        <label
          className={cn(
            "btn-tactile mx-auto mt-5 inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md bg-ink px-6 text-[0.75rem] font-semibold tracking-[0.14em] text-[#f2efe9] uppercase",
            "focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring",
            busy && "opacity-70"
          )}
        >
          {busy ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Uploading…
            </>
          ) : (
            <>
              <Upload className="size-4" aria-hidden="true" />
              Choose photos
            </>
          )}
          <input
            ref={inputRef}
            type="file"
            accept={accepted.join(",")}
            multiple
            disabled={busy}
            onChange={(e) => void take(e.target.files)}
            className="sr-only"
          />
        </label>

        <p className="mt-3 text-[0.75rem] text-muted-foreground">{limitLine}</p>
      </div>

      {/* ---------------- errors ---------------- */}
      {problems.length > 0 && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-destructive/35 bg-destructive/5 p-4"
        >
          <div className="flex items-start gap-2.5">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
            <ul className="space-y-1 text-[0.875rem] text-destructive">
              {problems.map((p, idx) => (
                <li key={idx}>{p}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* ---------------- uploaded grid ---------------- */}
      {assets.length > 0 && (
        <div className="mt-6">
          <p className="mb-3 text-[0.8125rem] font-medium text-muted-foreground">
            <span data-numeric className="text-foreground">
              {assets.length}
            </span>{" "}
            uploaded {assets.length === 1 ? "photo" : "photos"} in your library
          </p>

          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {assets.map((asset) => (
              <li
                key={asset.id}
                className="overflow-hidden rounded-md border border-border bg-white"
              >
                <div className="relative aspect-4/5 bg-paper-sunk">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={asset.url}
                    alt={asset.fileName}
                    className="size-full object-cover"
                  />
                </div>
                <div className="p-2.5">
                  <p className="truncate text-[0.8125rem] font-medium" title={asset.fileName}>
                    {asset.fileName}
                  </p>
                  <p className="mt-0.5 text-[0.75rem] text-muted-foreground" data-numeric>
                    {fileSize(asset.sizeBytes)}
                  </p>
                  <div className="mt-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyUrl(asset)}
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded border border-border bg-white px-2 text-[0.75rem] font-medium hover:bg-paper-sunk"
                    >
                      {copiedId === asset.id ? (
                        <>
                          <Check className="size-3.5 text-success" aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="size-3.5" aria-hidden="true" />
                          Copy URL
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === asset.id}
                      onClick={() => removeOne(asset)}
                      aria-label={`Delete ${asset.fileName}`}
                      className="grid size-8 shrink-0 place-items-center rounded border border-border text-muted-foreground hover:border-destructive/40 hover:bg-destructive/5 hover:text-destructive disabled:opacity-50"
                    >
                      {deletingId === asset.id ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="size-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
