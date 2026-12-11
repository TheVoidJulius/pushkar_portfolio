"use client";

import { useState } from "react";
import { toast } from "sonner";
import { saveSingleton } from "@/lib/admin/api";
import { fieldErrors, ShelfItemSchema, SponsorSchema, SupportSchema, TestimonialSchema } from "@/lib/admin/schemas";
import type { ShelfItem, Sponsor, SupportSettings, Testimonial } from "@/lib/types";
import { Field, Input, Panel, SaveBar, Textarea, Toggle, useFormState } from "../ui";
import { CollectionEditor } from "./CollectionEditor";

export function TestimonialsEditor({ initial }: { initial: Testimonial[] }) {
  return (
    <CollectionEditor<Testimonial>
      table="testimonials"
      title="Testimonials"
      noun="testimonial"
      description="What people said about you. Ones written on the site arrive here as drafts marked To review: read them, then publish. Featured ones are shown first."
      initial={initial}
      canFeature
      schema={TestimonialSchema}
      blank={(order) => ({
        id: "",
        name: "",
        role: "",
        quote: "",
        avatar_url: null,
        source_url: null,
        source: "",
        contact: "",
        submitted: false,
        featured: true,
        published: false,
        sort_order: order,
      })}
      summary={(t) => ({
        title: t.name || "Untitled",
        subtitle: t.submitted && t.contact ? `${t.contact} · ${t.quote}` : t.quote,
        image: t.avatar_url,
        badge: t.submitted && !t.published ? "To review" : t.submitted ? "From the site" : undefined,
      })}
      fields={[
        { key: "quote", label: "What they said", type: "textarea", rows: 5, max: 1200 },
        { key: "name", label: "Name", type: "text", max: 120 },
        { key: "role", label: "Role", type: "text", max: 160, placeholder: "e.g. Founder at Acme" },
        { key: "source", label: "Where they said it", type: "text", max: 40, placeholder: "X, LinkedIn, Reddit…" },
        { key: "source_url", label: "Link to the original post", type: "url", hint: "Optional, but it makes the quote checkable." },
        { key: "contact", label: "Their email", type: "text", max: 200, hint: "Private. Filled in when they wrote it on the site." },
        { key: "avatar_url", label: "Photo", type: "image", folder: "testimonials", aspect: "aspect-square", hint: "Square · max 5 MB" },
      ]}
    />
  );
}

export function SponsorsEditor({ initial, support }: { initial: Sponsor[]; support: SupportSettings }) {
  return (
    <>
      <SupportPanel initial={support} />
      <div className="mt-12">
        <CollectionEditor<Sponsor & { published: boolean }>
          table="sponsors"
          title="Sponsors"
          noun="sponsor"
          description="People who took a seat. Claims from the Sponsor section arrive hidden, marked “Check payment”. Anyone can fill in the form, so publish only after you find the payment: search the UTR in your UPI app's history, or the name/email on Buy Me a Coffee. If there's no payment, delete it."
          initial={initial.map((s) => ({ ...s, published: Boolean(s.published), contact: s.contact ?? "" }))}
          schema={SponsorSchema}
          blank={(order) => ({ id: "", name: "", url: null, logo_url: null, note: "", contact: "", published: false, sort_order: order })}
          summary={(s) => ({
            title: s.name || "Untitled",
            subtitle: [s.contact, s.url].filter(Boolean).join(" · "),
            image: s.logo_url,
            badge: !s.published && s.contact ? "Check payment" : undefined,
          })}
          fields={[
            { key: "name", label: "Name", type: "text", max: 120 },
            { key: "url", label: "Their link", type: "url" },
            { key: "note", label: "Note", type: "text", max: 300, hint: "Optional, shown on hover." },
            { key: "contact", label: "Private contact / payment reference", type: "text", max: 200, hint: "Only you see this." },
            { key: "logo_url", label: "Logo", type: "image", folder: "sponsors", aspect: "aspect-square", hint: "Square · max 5 MB" },
          ]}
        />
      </div>
    </>
  );
}

function SupportPanel({ initial }: { initial: SupportSettings }) {
  const f = useFormState({
    ...initial,
    checkout_url: initial.checkout_url ?? "",
    coffee_url: initial.coffee_url ?? "",
    upi_id: initial.upi_id ?? "",
    upi_name: initial.upi_name ?? "",
    inr_amount: initial.inr_amount ?? 300,
  });
  const v = f.values;
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const parsed = SupportSchema.safeParse(v);
    if (!parsed.success) {
      f.setErrors(fieldErrors(parsed.error));
      return;
    }
    setSaving(true);
    try {
      await saveSingleton("support_settings", parsed.data);
      f.setSaved(v);
      toast.success("Sponsor page saved.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Panel title="Sponsor section" description="The Sponsor section on the home page: India pays by UPI, everyone else through a link.">
        <Toggle checked={v.enabled} onChange={(x) => f.set("enabled", x)} label="Show the sponsor section" description="Off hides it from the home page" />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Headline" htmlFor="sp-head" error={f.errors.headline}>
            <Input id="sp-head" value={v.headline} maxLength={120} onChange={(e) => f.set("headline", e.target.value)} />
          </Field>
          <Field label="International price" htmlFor="sp-price" hint="Shown for Buy Me a Coffee or the payment link, e.g. “$5 · one time”">
            <Input id="sp-price" value={v.price_label} maxLength={40} onChange={(e) => f.set("price_label", e.target.value)} />
          </Field>
        </div>
        <Field label="Why sponsor" htmlFor="sp-blurb" count={v.blurb.length} max={800}>
          <Textarea id="sp-blurb" rows={3} value={v.blurb} onChange={(e) => f.set("blurb", e.target.value)} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Payment link" htmlFor="sp-pay" error={f.errors.checkout_url} hint="Optional, for later: a Razorpay or Stripe payment link.">
            <Input id="sp-pay" type="url" placeholder="https://" value={v.checkout_url} onChange={(e) => f.set("checkout_url", e.target.value)} />
          </Field>
          <Field label="Buy Me a Coffee link" htmlFor="sp-coffee" error={f.errors.coffee_url} hint="For sponsors outside India">
            <Input id="sp-coffee" type="url" placeholder="https://buymeacoffee.com/…" value={v.coffee_url} onChange={(e) => f.set("coffee_url", e.target.value)} />
          </Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="UPI ID" htmlFor="sp-upi" error={f.errors.upi_id} hint="Sponsors in India pay this straight. Shown publicly, so use a name@… ID, not your phone number.">
            <Input id="sp-upi" placeholder="name@fam" autoCapitalize="off" spellCheck={false} value={v.upi_id} onChange={(e) => f.set("upi_id", e.target.value)} />
          </Field>
          <Field label="Name on UPI" htmlFor="sp-upi-name" error={f.errors.upi_name} hint="Shown as the payee in their UPI app">
            <Input id="sp-upi-name" maxLength={60} value={v.upi_name} onChange={(e) => f.set("upi_name", e.target.value)} />
          </Field>
          <Field label="Price in India (₹)" htmlFor="sp-inr" error={f.errors.inr_amount}>
            <Input id="sp-inr" type="number" min={1} max={100000} value={v.inr_amount} onChange={(e) => f.set("inr_amount", Number(e.target.value))} />
          </Field>
        </div>
        <Toggle checked={v.claim_enabled} onChange={(x) => f.set("claim_enabled", x)} label="Let sponsors claim their seat" description="After paying, they send their name, link and logo; it arrives below as a draft" />
      </Panel>
      <SaveBar dirty={f.dirty} saving={saving} onSave={save} onReset={f.reset} viewHref="/#sponsor" />
    </div>
  );
}

const KINDS = [
  { key: "kind", value: "book", label: "Books" },
  { key: "kind", value: "bookmark", label: "Bookmarks" },
  { key: "kind", value: "certificate", label: "Certificates" },
];

export function ShelfEditor({ initial }: { initial: ShelfItem[] }) {
  return (
    <CollectionEditor<ShelfItem>
      table="shelf_items"
      title="Shelf"
      noun="item"
      description="Books you've read, links you recommend and certificates you've earned. They appear in the Shelf section of the home page."
      initial={initial}
      groups={KINDS}
      schema={ShelfItemSchema}
      blank={(order) => ({ id: "", kind: "book", title: "", subtitle: "", url: null, image_url: null, spine_url: null, year: "", published: false, sort_order: order })}
      summary={(i) => ({ title: i.title || "Untitled", subtitle: [i.subtitle, i.year].filter(Boolean).join(" · "), image: i.image_url })}
      fields={[
        { key: "kind", label: "Type", type: "select", options: KINDS.map((k) => ({ value: k.value, label: k.label.replace(/s$/, "") })) },
        { key: "title", label: "Title", type: "text", max: 160 },
        { key: "subtitle", label: "Author / site / issuer", type: "text", max: 160 },
        { key: "year", label: "Year", type: "text", max: 12 },
        { key: "url", label: "Link", type: "url", hint: "The book's page, the bookmark, or the credential URL." },
        { key: "image_url", label: "Cover / badge", type: "image", folder: "shelf", aspect: "aspect-[2/3]", hint: "Book covers look best at 2:3" },
        { key: "spine_url", label: "Book spine", type: "image", folder: "shelf", aspect: "aspect-[1/7]", hint: "Books only. A tall, thin spine image; without one the shelf draws a spine from the title." },
      ]}
    />
  );
}
