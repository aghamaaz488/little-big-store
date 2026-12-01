"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Check,
  ExternalLink,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AdminCard, EmptyState } from "@/components/admin/shell";
import {
  deleteCollection,
  saveCollection,
  toggleCollectionFeatured,
} from "@/app/admin/collections/actions";
import { slugify } from "@/lib/format";
import type { Collection } from "@/lib/domain/types";

const WHERE: Record<Collection["world"], string> = {
  little: "Little side",
  big: "Big side",
  both: "Both sides",
};

export interface CollectionWithCount extends Collection {
  liveCount: number;
}

export function CollectionsManager({
  collections,
}: {
  collections: CollectionWithCount[];
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Collection | null>(null);
  const [deleting, setDeleting] = useState<CollectionWithCount | null>(null);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [headline, setHeadline] = useState("");
  const [description, setDescription] = useState("");
  const [world, setWorld] = useState<Collection["world"]>("both");
  const [featured, setFeatured] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function openNew() {
    setEditing(null);
    setName("");
    setSlug("");
    setSlugTouched(false);
    setHeadline("");
    setDescription("");
    setWorld("both");
    setFeatured(false);
    setError(null);
    setDialogOpen(true);
  }

  function openEdit(c: Collection) {
    setEditing(c);
    setName(c.name);
    setSlug(c.slug);
    setSlugTouched(true);
    setHeadline(c.headline);
    setDescription(c.description);
    setWorld(c.world);
    setFeatured(c.featured);
    setError(null);
    setDialogOpen(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await saveCollection({
        id: editing?.id,
        name,
        slug: slug || slugify(name),
        headline,
        description,
        world,
        featured,
      });
      if (res.ok) {
        setDialogOpen(false);
        setNotice(res.message);
      } else {
        setError(res.message);
      }
    });
  }

  function handleToggleFeatured(c: CollectionWithCount) {
    setNotice(null);
    startTransition(async () => {
      const res = await toggleCollectionFeatured(c.id, !c.featured);
      if (res.ok) setNotice(res.message);
      else setError(res.message);
    });
  }

  function handleDelete() {
    if (!deleting) return;
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await deleteCollection(deleting.id);
      if (res.ok) {
        setDeleting(null);
        setNotice(res.message);
      } else {
        setError(res.message);
      }
    });
  }

  const featuredCount = collections.filter((c) => c.featured).length;
  const bare = collections.filter((c) => c.liveCount === 0).length;
  const th =
    "py-2 text-[0.6875rem] font-semibold tracking-[0.12em] text-muted-foreground uppercase";

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-[0.875rem] text-muted-foreground">
          <span data-numeric className="font-medium text-foreground">
            {collections.length}
          </span>{" "}
          collections ·{" "}
          <span data-numeric className="font-medium text-foreground">
            {featuredCount}
          </span>{" "}
          featured
          {bare > 0 && (
            <>
              {" · "}
              <span data-numeric className="font-medium text-foreground">
                {bare}
              </span>{" "}
              empty
            </>
          )}
          .
        </p>

        <button
          type="button"
          onClick={openNew}
          className="btn-tactile inline-flex h-11 items-center gap-2 rounded-md bg-ink px-5 text-[0.75rem] font-semibold tracking-[0.14em] text-[#f2efe9] uppercase"
        >
          <Plus className="size-4" aria-hidden="true" />
          Add collection
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="mb-5 flex items-center gap-2 rounded-md border border-success/30 bg-success/10 px-4 py-3 text-[0.875rem] text-foreground"
        >
          <Check className="size-4 shrink-0 text-success" aria-hidden="true" />
          {notice}
        </div>
      )}

      {collections.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No collections yet"
          body="Create collections like Back to School, Bundles, or Gifts under Rs. 3,000 to group products together."
          action={
            <button
              type="button"
              onClick={openNew}
              className="btn-tactile inline-flex h-11 items-center gap-2 rounded-md bg-ink px-5 text-[0.75rem] font-semibold tracking-[0.14em] text-[#f2efe9] uppercase"
            >
              <Plus className="size-4" aria-hidden="true" />
              Add collection
            </button>
          }
        />
      ) : (
        <AdminCard
          title="Every collection"
          description="Click a name to preview its live storefront page, or edit its wording and featured status below."
        >
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className={`${th} pr-3`}>
                  Collection
                </th>
                <th scope="col" className={`${th} hidden pr-3 md:table-cell`}>
                  Featured
                </th>
                <th scope="col" className={`${th} px-3 text-right`}>
                  Live
                </th>
                <th scope="col" className={`${th} pl-3 text-right`}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {collections.map((c) => (
                <tr key={c.id} className="border-b border-border align-top last:border-0">
                  <td className="py-3 pr-3">
                    <Link
                      href={`/shop/${c.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-[0.9375rem] font-medium underline-offset-4 hover:underline"
                    >
                      {c.name}
                      <ExternalLink
                        className="size-3.5 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </Link>

                    <div className="mt-1 max-w-[48ch]">
                      <p className="font-display text-[0.875rem] text-foreground/90">
                        “{c.headline}”
                      </p>
                      {c.description && (
                        <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">
                          {c.description}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[0.75rem] text-muted-foreground">
                          /shop/{c.slug}
                        </span>
                        <span className="rounded border border-border px-2 py-0.5 text-[0.75rem] text-muted-foreground">
                          {WHERE[c.world]}
                        </span>
                      </div>
                    </div>
                  </td>

                  <td className="hidden py-3 pr-3 align-middle md:table-cell">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => handleToggleFeatured(c)}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-[0.8125rem] font-medium transition-colors ${
                        c.featured
                          ? "border-mango-deep/40 bg-mango/20 text-ink"
                          : "border-border bg-white text-muted-foreground hover:bg-paper-sunk"
                      }`}
                    >
                      <Star
                        className={`size-3.5 ${c.featured ? "fill-mango-deep text-mango-deep" : ""}`}
                        aria-hidden="true"
                      />
                      {c.featured ? "Featured" : "Standard"}
                    </button>
                  </td>

                  <td className="py-3 px-3 text-right align-middle">
                    <span data-numeric className="text-[0.9375rem] font-medium">
                      {c.liveCount}
                    </span>
                    {c.liveCount === 0 && (
                      <p className="text-[0.75rem] text-mango-deep">Empty</p>
                    )}
                  </td>

                  <td className="py-3 pl-3 text-right align-middle">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-white px-3 text-[0.8125rem] font-medium hover:bg-paper-sunk"
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setDeleting(c);
                        }}
                        aria-label={`Delete ${c.name}`}
                        className="grid size-9 place-items-center rounded-md border border-border bg-white text-muted-foreground hover:border-destructive/40 hover:bg-destructive/5 hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminCard>
      )}

      {/* ---------------- Create / Edit dialog ---------------- */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent
          showCloseButton={false}
          className="max-h-[calc(100svh-2rem)] gap-0 overflow-y-auto rounded-lg border border-border bg-white p-0 sm:max-w-[32rem]"
        >
          <DialogHeader className="border-b border-border p-5 pr-14 text-left">
            <DialogTitle className="font-display text-[1.25rem] font-semibold normal-case">
              {editing ? `Edit “${editing.name}”` : "Add a collection"}
            </DialogTitle>
            <DialogDescription className="text-[0.875rem]">
              Each collection gets its own shareable storefront page at /shop/&lt;slug&gt;.
            </DialogDescription>
          </DialogHeader>
          <DialogClose
            aria-label="Close"
            className="absolute top-4 right-4 grid size-10 place-items-center rounded-md text-muted-foreground hover:bg-paper-sunk"
          >
            <X className="size-4" />
          </DialogClose>

          <form onSubmit={handleSubmit} className="space-y-4 p-5">
            <div>
              <label htmlFor="col-name" className="text-[0.8125rem] font-medium">
                Collection name
              </label>
              <input
                id="col-name"
                value={name}
                onChange={(e) => {
                  const val = e.target.value;
                  setName(val);
                  if (!slugTouched) setSlug(slugify(val));
                }}
                placeholder="e.g. Back to School"
                className="mt-1.5 h-11 w-full rounded-md border border-input bg-white px-3 text-[0.9375rem] outline-none focus-visible:border-ring"
                required
              />
            </div>

            <div>
              <label htmlFor="col-slug" className="text-[0.8125rem] font-medium">
                URL link (slug)
              </label>
              <input
                id="col-slug"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(slugify(e.target.value));
                }}
                placeholder="back-to-school"
                className="mt-1.5 h-11 w-full rounded-md border border-input bg-white px-3 font-mono text-[0.875rem] outline-none focus-visible:border-ring"
              />
              <p className="mt-1 text-[0.75rem] text-muted-foreground">
                Live page: <span className="font-mono">/shop/{slug || "…"}</span>
              </p>
            </div>

            <div>
              <label htmlFor="col-headline" className="text-[0.8125rem] font-medium">
                Page headline
              </label>
              <input
                id="col-headline"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Ready for the first bell."
                className="mt-1.5 h-11 w-full rounded-md border border-input bg-white px-3 text-[0.9375rem] outline-none focus-visible:border-ring"
              />
            </div>

            <div>
              <label htmlFor="col-desc" className="text-[0.8125rem] font-medium">
                Description
              </label>
              <textarea
                id="col-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="School bags, insulated lunch boxes, and bottles matched for a full day."
                className="mt-1.5 w-full rounded-md border border-input bg-white px-3 py-2.5 text-[0.9375rem] outline-none focus-visible:border-ring"
              />
            </div>

            <div>
              <span className="text-[0.8125rem] font-medium">Side of the shop</span>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {(
                  [
                    ["little", "Little"],
                    ["big", "Big"],
                    ["both", "Both"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setWorld(id)}
                    className={`h-11 rounded-md border text-[0.875rem] font-medium transition-colors ${
                      world === id
                        ? "border-ink bg-ink text-[#f2efe9]"
                        : "border-border bg-white hover:bg-paper-sunk"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-3 rounded-md border border-border p-3">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="size-4 accent-ink"
              />
              <span>
                <span className="block text-[0.875rem] font-medium">Show first (Featured)</span>
                <span className="block text-[0.75rem] text-muted-foreground">
                  Highlight this collection ahead of standard groups.
                </span>
              </span>
            </label>

            {error && (
              <p role="alert" className="text-[0.8125rem] text-destructive">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <DialogClose className="h-11 rounded-md border border-border px-4 text-[0.875rem] hover:bg-paper-sunk">
                Cancel
              </DialogClose>
              <button
                type="submit"
                disabled={pending}
                className="btn-tactile inline-flex h-11 items-center gap-2 rounded-md bg-ink px-5 text-[0.75rem] font-semibold tracking-[0.14em] text-[#f2efe9] uppercase disabled:opacity-60"
              >
                {pending && <Loader2 className="size-4 animate-spin" />}
                {editing ? "Save changes" : "Create collection"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ---------------- Delete dialog ---------------- */}
      <AlertDialog
        open={!!deleting}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null);
            setError(null);
          }
        }}
      >
        <AlertDialogContent className="rounded-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="normal-case tracking-normal">
              Delete “{deleting?.name}”?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This deletes the collection page. The products inside it stay in your shop
              untouched.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {error && (
            <p role="alert" className="text-[0.8125rem] text-destructive">
              {error}
            </p>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending} className="h-11 normal-case">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              className="h-11 bg-destructive text-white normal-case hover:bg-destructive/90"
            >
              {pending ? "Deleting…" : "Delete collection"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
