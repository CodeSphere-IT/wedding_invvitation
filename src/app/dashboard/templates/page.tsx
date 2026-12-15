import { TemplateStudio } from "@/components/templates/TemplateStudio";
import { eyebrow, muted } from "@/lib/ui";

// Client-gated pages (AuthGuard) — opt out of instant-navigation validation.
export const instant = false;

export const metadata = { title: "Templates" };

export default function TemplatesPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className={eyebrow}>Designs</p>
        <h2 className="mt-1 font-serif text-2xl tracking-tight text-ink-900">
          Wedding invitation templates
        </h2>
        <p className={`mt-2 ${muted}`}>
          Add your own invitation design — upload the preview, set a name, category, price and
          what it includes — then publish it to the public gallery at <code>/templates</code>.
        </p>
      </div>
      <TemplateStudio />
    </div>
  );
}
