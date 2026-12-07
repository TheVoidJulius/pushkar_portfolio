"use client";

import { Eye, EyeOff, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import type { z } from "zod";
import { type CollectionTable, deleteRow, removeImage, saveOrder, setField, upsertRow } from "@/lib/admin/api";
import { fieldErrors } from "@/lib/admin/schemas";
import { SortableList } from "../SortableList";
import { Button, EmptyState, Field, ImageUpload, Input, Modal, PageHeader, Panel, Select, Textarea, Toggle, useConfirm } from "../ui";

/**
 * One editor for the simple lists (testimonials, sponsors, shelf items):
 * drag to reorder, publish/unpublish, feature, edit in a modal, delete.
 * Each list describes its form with `fields`; validation is its zod schema.
 */

type Row = { id: string; published?: boolean; featured?: boolean; sort_order: number } & Record<string, unknown>;

export type FieldSpec =
  | { key: string; label: string; type: "text" | "url"; hint?: string; placeholder?: string; max?: number }
  | { key: string; label: string; type: "textarea"; hint?: string; rows?: number; max?: number }
  | { key: string; label: string; type: "select"; options: { value: string; label: string }[]; hint?: string }
  | { key: string; label: string; type: "image"; folder: string; hint?: string; aspect?: string };

type Props<T extends Row> = {
  table: CollectionTable;
  title: string;
  description: ReactNode;
  noun: string;
  initial: T[];
  blank: (order: number) => T;
  fields: FieldSpec[];
  schema: z.ZodType;
  /** Card line: main text, secondary text, thumbnail. */
  summary: (row: T) => { title: string; subtitle?: string; image?: string | null; badge?: string };
  canFeature?: boolean;
  /** Optional tabs that split the list (e.g. shelf kinds). */
  groups?: { key: string; value: string; label: string }[];
  /** Extra note under the list (e.g. how claims arrive). */
  footer?: ReactNode;
};

const URL_KEYS = (fields: FieldSpec[]) => fields.filter((f) => f.type === "url").map((f) => f.key);

export function CollectionEditor<T extends Row>(props: Props<T>) {
  const { table, title, description, noun, initial, blank, fields, schema, summary, canFeature, groups, footer } = props;
  const [items, setItems] = useState(initial);
  const [editing, setEditing] = useState<T | null>(null);
  const [group, setGroup] = useState(groups?.[0]?.value ?? "");
  const { confirm, dialog } = useConfirm();
  const groupKey = groups?.[0]?.key;

  const visible = groupKey ? items.filter((x) => x[groupKey] === group) : items;
  const newRow = () => {
    const row = blank(visible.length);
    if (groupKey) (row as Record<string, unknown>)[groupKey] = group;
    setEditing(row);
  };

  const commitOrder = async (list: T[]) => {
    try {
      await saveOrder(table, list.map((p) => p.id));
      toast.success("New order saved.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save order");
    }
  };

  const reorder = (list: T[]) => {
    if (!groupKey) return setItems(list);
    setItems((all) => [...all.filter((x) => x[groupKey] !== group), ...list]);
  };

  const toggle = async (row: T, key: "published" | "featured") => {
    const value = !row[key];
    setItems((xs) => xs.map((x) => (x.id === row.id ? { ...x, [key]: value } : x)));
    try {
      await setField(table, row.id, { [key]: value });
      toast.success(key === "published" ? (value ? "Now live." : "Hidden (draft).") : value ? "Featured." : "No longer featured.");
    } catch (e) {
      setItems((xs) => xs.map((x) => (x.id === row.id ? { ...x, [key]: !value } : x)));
      toast.error(e instanceof Error ? e.message : "Couldn't update");
    }
  };

  const remove = async (row: T) => {
    const s = summary(row);
    const ok = await confirm({
      title: `Delete this ${noun}?`,
      message: (
        <>
          <strong>{s.title}</strong> will be removed permanently. You can hide it instead by turning it into a draft.
        </>
      ),
      confirmLabel: `Delete ${noun}`,
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteRow(table, row.id);
      for (const f of fields) if (f.type === "image") void removeImage(row[f.key] as string | null).catch(() => undefined);
      setItems((xs) => xs.filter((x) => x.id !== row.id));
      toast.success("Deleted.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't delete");
    }
  };

  const addButton = (
    <Button variant="primary" icon={<Plus className="size-4" />} onClick={newRow}>
      New {groups ? groups.find((g) => g.value === group)?.label.toLowerCase().replace(/s$/, "") : noun}
    </Button>
  );

  return (
    <>
      <PageHeader title={title} description={description} actions={addButton} />

      {groups && (
        <div role="tablist" aria-label={`${title} type`} className="mb-5 flex flex-wrap gap-1.5">
          {groups.map((g) => {
            const count = items.filter((x) => x[g.key] === g.value).length;
            return (
              <button
                key={g.value}
                type="button"
                role="tab"
                aria-selected={group === g.value}
                onClick={() => setGroup(g.value)}
                className={`rounded-full px-4 py-2 text-[14px] transition ${group === g.value ? "bg-ink text-bg" : "bg-surface-2 text-ink-2 hover:text-ink"}`}
              >
                {g.label} <span className="ml-1 opacity-60">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {visible.length === 0 ? (
        <EmptyState title={`Nothing here yet`} description={`Add your first one. It stays a draft until you publish it.`} action={addButton} />
      ) : (
        <SortableList
          items={visible}
          onReorder={reorder}
          onCommit={commitOrder}
          label={(r) => summary(r).title}
          render={(r) => {
            const s = summary(r);
            return (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <div className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-2 text-[15px] font-semibold text-ink-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {s.image ? <img src={s.image} alt="" className="h-full w-full object-cover" /> : s.title.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1 basis-[150px]">
                  <p className="flex items-center gap-2 truncate text-[15px] font-semibold">
                    {s.title}
                    {r.featured && <Star className="size-3.5 shrink-0 fill-amber text-amber" aria-label="Featured" />}
                    {s.badge && <span className="shrink-0 rounded-full bg-amber/15 px-2 py-0.5 text-[11.5px] font-medium text-amber">{s.badge}</span>}
                  </p>
                  {s.subtitle && <p className="truncate text-[13px] text-ink-3">{s.subtitle}</p>}
                </div>
                <span className={`hidden rounded-full px-2.5 py-1 text-[12px] font-medium sm:inline ${r.published ? "bg-mint-soft text-mint" : "bg-surface-2 text-ink-3"}`}>
                  {r.published ? "Live" : "Draft"}
                </span>
                <div className="ml-auto flex">
                  <Button variant="ghost" className="!size-9 !px-0" title={r.published ? "Unpublish" : "Publish"} aria-label={`${r.published ? "Unpublish" : "Publish"} ${s.title}`} onClick={() => toggle(r, "published")}>
                    {r.published ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                  </Button>
                  {canFeature && (
                    <Button variant="ghost" className="!size-9 !px-0" title="Feature" aria-label={`${r.featured ? "Unfeature" : "Feature"} ${s.title}`} aria-pressed={Boolean(r.featured)} onClick={() => toggle(r, "featured")}>
                      <Star className={`size-4 ${r.featured ? "fill-amber text-amber" : ""}`} />
                    </Button>
                  )}
                  <Button variant="ghost" className="!size-9 !px-0" title="Edit" aria-label={`Edit ${s.title}`} onClick={() => setEditing(r)}>
                    <Pencil className="size-4" />
                  </Button>
                  <Button variant="ghost" className="!size-9 !px-0" title="Delete" aria-label={`Delete ${s.title}`} onClick={() => remove(r)}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            );
          }}
        />
      )}

      {footer && <div className="mt-6 text-[14px] text-ink-3">{footer}</div>}

      {editing && (
        <RowForm
          key={editing.id || "new"}
          table={table}
          noun={noun}
          row={editing}
          fields={fields}
          schema={schema}
          canFeature={canFeature}
          titleOf={(r) => summary(r).title}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setItems((xs) => (xs.some((x) => x.id === saved.id) ? xs.map((x) => (x.id === saved.id ? saved : x)) : [...xs, saved]));
            setEditing(null);
          }}
        />
      )}
      {dialog}
    </>
  );
}

function RowForm<T extends Row>({
  table,
  noun,
  row,
  fields,
  schema,
  canFeature,
  titleOf,
  onClose,
  onSaved,
}: {
  table: CollectionTable;
  noun: string;
  row: T;
  fields: FieldSpec[];
  schema: z.ZodType;
  canFeature?: boolean;
  titleOf: (r: T) => string;
  onClose: () => void;
  onSaved: (r: T) => void;
}) {
  const urlKeys = URL_KEYS(fields);
  // Inputs want strings; null URLs become "" while editing
  const [v, setV] = useState<Record<string, unknown>>(() => {
    const out: Record<string, unknown> = { ...row };
    for (const k of urlKeys) out[k] = (row[k] as string | null) ?? "";
    return out;
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = (k: string, val: unknown) => setV((x) => ({ ...x, [k]: val }));
  const isNew = !row.id;
  const str = (k: string) => (v[k] as string | null) ?? "";

  const save = async () => {
    const parsed = schema.safeParse({ ...v, id: v.id || undefined });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error as z.ZodError));
      return;
    }
    setSaving(true);
    try {
      const saved = await upsertRow<T>(table, parsed.data as T);
      toast.success(isNew ? (saved.published ? "Added and published!" : "Saved as a draft.") : "Saved.");
      onSaved(saved);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save");
    } finally {
      setSaving(false);
    }
  };

  const images = fields.filter((f) => f.type === "image");
  const inputs = fields.filter((f) => f.type !== "image");

  return (
    <Modal open onClose={onClose} title={isNew ? `New ${noun}` : `Edit “${titleOf(row)}”`} wide>
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_240px]">
        <div className="space-y-5">
          {inputs.map((f, i) => {
            const id = `row-${f.key}`;
            const err = errors[f.key];
            if (f.type === "select")
              return (
                <Field key={f.key} label={f.label} htmlFor={id} hint={f.hint} error={err}>
                  <Select id={id} value={str(f.key)} onChange={(x) => set(f.key, x)} options={f.options} />
                </Field>
              );
            if (f.type === "textarea")
              return (
                <Field key={f.key} label={f.label} htmlFor={id} hint={f.hint} error={err} count={str(f.key).length} max={f.max}>
                  <Textarea id={id} rows={f.rows ?? 4} value={str(f.key)} onChange={(e) => set(f.key, e.target.value)} invalid={!!err} autoFocus={i === 0} />
                </Field>
              );
            return (
              <Field key={f.key} label={f.label} htmlFor={id} hint={f.hint} error={err}>
                <Input
                  id={id}
                  type={f.type === "url" ? "url" : "text"}
                  value={str(f.key)}
                  maxLength={f.max}
                  placeholder={f.placeholder ?? (f.type === "url" ? "https://" : undefined)}
                  onChange={(e) => set(f.key, e.target.value)}
                  invalid={!!err}
                  autoFocus={i === 0}
                />
              </Field>
            );
          })}
        </div>
        <div className="space-y-5">
          {images.map((f) =>
            f.type === "image" ? (
              <ImageUpload key={f.key} value={(v[f.key] as string | null) ?? null} onChange={(url) => set(f.key, url)} folder={f.folder} label={f.label} hint={f.hint} aspect={f.aspect} />
            ) : null,
          )}
          <Panel>
            <Toggle checked={Boolean(v.published)} onChange={(x) => set("published", x)} label="Published" description="Visible on your site" />
            {canFeature && <Toggle checked={Boolean(v.featured)} onChange={(x) => set("featured", x)} label="Featured" description="Shown on the home page" />}
          </Panel>
        </div>
      </div>
      <div className="sticky bottom-0 -mx-5 mt-6 flex justify-end gap-2 border-t border-line bg-bg-elevated px-5 pt-4 sm:-mx-7 sm:px-7">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" loading={saving} onClick={save}>
          {isNew ? (v.published ? "Add & publish" : "Save draft") : "Save"}
        </Button>
      </div>
    </Modal>
  );
}
