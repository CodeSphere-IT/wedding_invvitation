import { SignInCard } from "@/components/firebase/SignInCard";
import { PhotoUpload } from "@/components/gallery/PhotoUpload";
import { GiftContribution } from "@/components/payments/GiftContribution";
import { RsvpForm } from "@/components/rsvp/RsvpForm";
import { WishesBoard } from "@/components/wishes/WishesBoard";

// Placeholder content — replace the names/date/venue with the real details.
const WEDDING = {
  couple: "Amal & Nadeesha",
  date: "Saturday, 12 December 2026",
  venue: "The Grand Ballroom, Colombo",
};

function Section({
  id,
  eyebrow,
  title,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mx-auto w-full max-w-3xl scroll-mt-8 px-6 py-12">
      <p className="text-xs uppercase tracking-[0.2em] text-rose-500">{eyebrow}</p>
      <h2 className="mt-2 font-serif text-2xl text-stone-900">{title}</h2>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-[#fbf7f2] text-stone-800">
      <header className="flex flex-col items-center gap-3 px-6 pt-20 pb-14 text-center">
        <p className="text-xs uppercase tracking-[0.35em] text-stone-500">We&apos;re getting married</p>
        <h1 className="font-serif text-4xl leading-tight text-stone-900 sm:text-5xl">
          {WEDDING.couple}
        </h1>
        <p className="text-sm text-stone-600">{WEDDING.date}</p>
        <p className="text-sm text-stone-500">{WEDDING.venue}</p>
        <nav className="mt-6 flex flex-wrap justify-center gap-2 text-xs">
          {[
            ["rsvp", "RSVP"],
            ["wishes", "Wishes"],
            ["gallery", "Gallery"],
            ["gift", "Gift"],
          ].map(([href, label]) => (
            <a
              key={href}
              href={`#${href}`}
              className="rounded-full border border-stone-300 px-4 py-1.5 text-stone-600 transition hover:border-rose-400 hover:text-rose-600"
            >
              {label}
            </a>
          ))}
        </nav>
      </header>

      <Section id="account" eyebrow="Guest sign in" title="Confirm it's you">
        <div className="max-w-sm">
          <SignInCard />
          <p className="mt-3 text-xs text-stone-500">
            Sign in with Google so your RSVP, photos and gift are linked to you. Guest access only —
            we never post anything on your behalf.
          </p>
        </div>
      </Section>

      <Section id="rsvp" eyebrow="RSVP" title="Will you join us?">
        <RsvpForm />
      </Section>

      <Section id="wishes" eyebrow="Guest book" title="Leave a wish">
        <WishesBoard />
      </Section>

      <Section id="gallery" eyebrow="Shared memories" title="Guest gallery">
        <PhotoUpload />
      </Section>

      <Section id="gift" eyebrow="With love" title="Send a gift">
        <GiftContribution />
      </Section>

      <footer className="mt-auto border-t border-stone-200 px-6 py-8 text-center text-xs text-stone-400">
        {WEDDING.couple} · {WEDDING.date}
      </footer>
    </div>
  );
}
