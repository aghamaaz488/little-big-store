"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Check,
  ExternalLink,
  FolderTree,
  Loader2,
  Pencil,
  Plus,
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
import { deleteCategory, saveCategory } from "@/app/admin/categories/actions";
import { slugify } from "@/lib/format";
import type { Category, World } from "@/lib/domain/types";

const WORLDS: { id: World; heading: string; sub: string }[] = [
  {
    id: "little",
    heading: "Little — school and kids",
    sub: "Preschool through secondary. Bags, boxes, bottles and the stationery list.",
  },
  {
    id: "big",
    heading: "Big — work, travel and home",
    sub: "Students, offices, trips, and the bags mums and dads actually carry.",
  },
];

export interface CategoryWithCounts extends Category {
  liveCount: number;
  draftCount: number;
}

export function CategoriesManager({ categories }: { categories: CategoryWithCounts[] }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<CategoryWithCounts | null>(null);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [world, setWorld] = useState<World>("little");
  const [blurb, setBlurb] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function openNew() {
    setEditing(null);
    setName("");
    setSlug("");
    setSlugTouched(false);
    setWorld("little");
    setBlurb("");
    setError(null);
    setDialogOpen(true);
  }

  function openEdit(c: Category) {
    setEditing(c);
    setName(c.name);
    setSlug(c.slug);
    setSlugTouched(true);
    setWorld(c.world);
    setBlurb(c.blurb ?? "");
    setError(null);
    setDialogOpen(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await saveCategory({
        id: editing?.id,
        name,
        slug: slug || slugify(name),
        world,
        blurb,
      });
      if (res.ok) {
        setDialogOpen(false);
        setNotice(res.message);
      } else {
        setError(res.message);
      }
    });
  }

  function handleDelete() {
    if (!deleting) return;
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await deleteCategory(deleting.id);
      if (res.ok) {
        setDeleting(null);
        setNotice(res.message);
      } else {
        setError(res.message);
      }
    });
  }

  const bare = categories.filter((c) => c.liveCount === 0).length;
  const th =
    "py-2 text-[0.6875rem] font-semibold tracking-[0.12em] text-muted-foreground uppercase";

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-[0.875rem] text-muted-foreground">
          <span data-numeric className="font-medium text-foreground">
            {categories.length}
          </span>{" "}
          categories in total
          {bare > 0 && (
            <>
              {" · "}
              <span data-numeric className="font-medium text-foreground">
                {bare}
              </span>{" "}
              with nothing live in them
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
          Add category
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

      {categories.length === 0 ? (
        <EmptyState
          icon={FolderTree}
          title="No categories yet"
          body="Create your first category to organise products across Little and Big shelves."
          action={
            <button
              type="button"
              onClick={openNew}
              className="btn-tactile inline-flex h-11 items-center gap-2 rounded-md bg-ink px-5 text-[0.75rem] font-semibold tracking-[0.14em] text-[#f2efe9] uppercase"
            >
              <Plus className="size-4" aria-hidden="true" />
              Add category
            </button>
          }
        />
      ) : (
        <div className="space-y-6">
          {WORLDS.map((w) => {
            const rows = categories.filter((c) => c.world === w.id);
            return (
              <AdminCard key={w.id} title={w.heading} description={w.sub}>
                {rows.length === 0 ? (
                  <EmptyState
                    icon={FolderTree}
                    title={`Nothing on the ${w.id === "little" ? "Little" : "Big"} side yet`}
                    body="Add a category to this side of your shop."
                  />
                ) : (
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-border">
                        <th scope="col" className={`${th} pr-3`}>
                          Category
                        </th>
                        <th scope="col" className={`${th} hidden pr-3 md:table-cell`}>
                          Link
                        </th>
                        <th scope="col" className={`${th} hidden pr-3 md:table-cell`}>
                          Short line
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
                      {rows.map((c) => (
                        <tr key={c.id} className="border-b border-border align-middle last:border-0">
                          <td className="py-3 pr-3">
                            <Link
                              href={`/shop?category=${c.slug}`}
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
                            <div className="mt-1 md:hidden">
                              <p className="font-mono text-[0.75rem] text-muted-foreground">
                                {c.slug}
                              </p>
                              {c.blurb && (
                                <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">
                                  {c.blurb}
                                </p>
                              )}
                            </div>
                          </td>
                          <td className="hidden py-3 pr-3 md:table-cell">
                            <span className="font-mono text-[0.75rem] text-muted-foreground">
                              {c.slug}
                            </span>
                          </td>
                          <td className="hidden py-3 pr-3 text-[0.875rem] text-muted-foreground md:table-cell">
                            {c.blurb ?? (
                              <span className="text-muted-foreground/50">No short line</span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <span data-numeric className="text-[0.9375rem] font-medium">
                              {c.liveCount}
                            </span>
                            {c.liveCount === 0 && (
                              <p className="text-[0.75rem] text-mango-deep">Empty</p>
                            )}
                            {c.draftCount > 0 && (
                              <p className="text-[0.75rem] text-muted-foreground">
                                {c.draftCount} draft
                              </p>
                            )}
                          </td>
                          <td className="py-3 pl-3 text-right">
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
                )}
              </AdminCard>
            );
          })}
        </div>
      )}

      {/* ---------------- Create / Edit dialog ---------------- */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent
          showCloseButton={false}
          className="gap-0 rounded-lg border border-border bg-white p-0 sm:max-w-[30rem]"
        >
          <DialogHeader className="border-b border-border p-5 pr-14 text-left">
            <DialogTitle className="font-display text-[1.25rem] font-semibold normal-case">
              {editing ? `Edit “${editing.name}”` : "Add a category"}
            </DialogTitle>
            <DialogDescription className="text-[0.875rem]">
              Categories appear in the shop menu and filters immediately after saving.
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
              <label htmlFor="cat-name" className="text-[0.8125rem] font-medium">
                Name
              </label>
              <input
                id="cat-name"
                value={name}
                onChange={(e) => {
                  const val = e.target.value;
                  setName(val);
                  if (!slugTouched) setSlug(slugify(val));
                }}
                placeholder="e.g. School Backpacks"
                className="mt-1.5 h-11 w-full rounded-md border border-input bg-white px-3 text-[0.9375rem] outline-none focus-visible:border-ring"
                required
              />
            </div>

            <div>
              <label htmlFor="cat-slug" className="text-[0.8125rem] font-medium">
                Shop link (slug)
              </label>
              <input
                id="cat-slug"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(slugify(e.target.value));
                }}
                placeholder="school-backpacks"
                className="mt-1.5 h-11 w-full rounded-md border border-input bg-white px-3 font-mono text-[0.875rem] outline-none focus-visible:border-ring"
              />
              <p className="mt-1 text-[0.75rem] text-muted-foreground">
                Link on your store: <span className="font-mono">/shop?category={slug || "…"}</span>
              </p>
            </div>

            <div>
              <span className="text-[0.8125rem] font-medium">Which half of the shop?</span>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {(["little", "big"] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setWorld(w)}
                    className={`h-11 rounded-md border text-[0.875rem] font-medium transition-colors ${
                      world === w
                        ? "border-ink bg-ink text-[#f2efe9]"
                        : "border-border bg-white hover:bg-paper-sunk"
                    }`}
                  >
                    {w === "little" ? "Little (Kids)" : "Big (Adults)"}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="cat-blurb" className="text-[0.8125rem] font-medium">
                Short line (optional)
              </label>
              <input
                id="cat-blurb"
                value={blurb}
                onChange={(e) => setBlurb(e.target.value)}
                placeholder="Built for full school timetables."
                className="mt-1.5 h-11 w-full rounded-md border border-input bg-white px-3 text-[0.9375rem] outline-none focus-visible:border-ring"
              />
            </div>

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
                {editing ? "Save changes" : "Add category"}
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
              This removes the category from your shop. Categories that still contain products
              cannot be deleted until their products are moved.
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
              {pending ? "Deleting…" : "Delete category"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
