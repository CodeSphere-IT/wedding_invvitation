import { Countdown } from "@/components/Countdown";
import { SignInCard } from "@/components/firebase/SignInCard";
import { PhotoUpload } from "@/components/gallery/PhotoUpload";
import { GiftContribution } from "@/components/payments/GiftContribution";
import { RsvpForm } from "@/components/rsvp/RsvpForm";
import { WishesBoard } from "@/components/wishes/WishesBoard";

// ── Placeholder content: replace these values with the real details ─────────
const WEDDING = {
  monogram: "A & N",
  first: "Amal",
  second: "Nadeesha",
  isoDate: "2026-12-12T16:00:00+05:30",
  date: "Saturday, 12 December 2026",
  venue: "The Grand Ballroom, Colombo",
  events: [
    {
      time: "4:00 PM",
      title: "Ceremony",
      place: "The Grand Ballroom",
      note: "Poruwa ceremony, followed by tea",
    },
    {
      time: "7:00 PM",
      title: "Reception",
      place: "The Grand Ballroom",
      note: "Dinner, dancing & speeches",
    },
  ],
};

const NAV = [
  ["details", "Details"],
  ["rsvp", "RSVP"],
  ["wishes", "Wishes"],
  ["gallery", "Gallery"],
  ["gift", "Gifts"],
] as const;

function Section({
  id,
  label,
  title,
  intro,
  children,
  tone = "ivory",
}: {
  id: string;
  label: string;
  title: string;
  intro?: string;
  children: React.ReactNode;
  tone?: "ivory" | "cream";
}) {
  return (
    <section
      id={id}
      className={`scroll-mt-20 border-t border-gold-soft/40 px-5 py-16 sm:px-8 sm:py-20 ${
        tone === "cream" ? "bg-cream/60" : "bg-transparent"
      }`}
    >
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <p className="label-caps">{label}</p>
          <h2 className="mt-3 font-serif text-3xl text-ink sm:text-4xl">{title}</h2>
          <div className="ornament mt-5" aria-hidden="true">
            <span className="text-[0.6rem]">◆</span>
          </div>
          {intro ? (
            <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-ink-muted">{intro}</p>
          ) : null}
        </div>
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      {/* Sticky monogram nav */}
      <div className="sticky top-0 z-20 border-b border-gold-soft/40 bg-ivory/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
          <a href="#top" className="font-serif text-lg tracking-[0.2em] text-ink">
            {WEDDING.monogram}
          </a>
          <nav className="flex gap-1 overflow-x-auto text-xs">
            {NAV.map(([href, label]) => (
              <a
                key={href}
                href={`#${href}`}
                className="whitespace-nowrap rounded-full px-3 py-1.5 text-ink-muted transition hover:bg-blush/70 hover:text-rose-deep"
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
      </div>

      {/* Hero */}
      <header id="top" className="hero-surface relative overflow-hidden px-5 pt-16 pb-20 text-center sm:pt-24">
        <div className="pointer-events-none absolute inset-4 rounded-[2rem] border border-gold-soft/50" aria-hidden="true" />
        <div className="relative mx-auto flex max-w-2xl flex-col items-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full border border-gold/60 bg-white/60 font-serif text-sm tracking-[0.15em] text-gold">
            {WEDDING.monogram}
          </span>
          <p className="label-caps mt-8">Together with their families</p>
          <h1 className="mt-4 font-serif text-[2.75rem] leading-[1.05] text-ink sm:text-7xl">
            {WEDDING.first}
            <span className="mx-3 inline-block text-rose-soft italic">&amp;</span>
            {WEDDING.second}
          </h1>
          <div className="ornament mt-7" aria-hidden="true">
            <span className="text-[0.6rem]">◆</span>
          </div>
          <p className="mt-6 font-serif text-xl text-rose-deep">{WEDDING.date}</p>
          <p className="mt-1 text-sm tracking-wide text-ink-muted">{WEDDING.venue}</p>

          <div className="mt-10 w-full max-w-md rounded-2xl border border-gold-soft/60 bg-white/55 px-5 py-6 backdrop-blur-sm">
            <p className="label-caps mb-4">Counting down</p>
            <Countdown isoDate={WEDDING.isoDate} />
          </div>

          <a
            href="#rsvp"
            className="mt-10 rounded-full bg-rose-deep px-7 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-rose-deep/90"
          >
            RSVP by 30 November
          </a>
        </div>
      </header>

      {/* Details */}
      <Section
        id="details"
        label="When &amp; where"
        title="The celebration"
        intro="Two moments, one beautiful day. Join us for the ceremony and stay for the reception."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {WEDDING.events.map((event) => (
            <article key={event.title} className="card-surface rounded-2xl p-6">
              <p className="label-caps">{event.time}</p>
              <h3 className="mt-2 font-serif text-2xl text-ink">{event.title}</h3>
              <p className="mt-1 text-sm text-ink">{event.place}</p>
              <p className="mt-3 text-sm text-ink-muted">{event.note}</p>
            </article>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-ink-muted">
          <span>Dress code · Garden formal</span>
          <span aria-hidden="true">◆</span>
          <span>Parking available on site</span>
        </div>
      </Section>

      {/* RSVP */}
      <Section
        id="rsvp"
        label="RSVP"
        title="Will you join us?"
        intro="Sign in with Google so your reply, photos and gift stay linked to you. We never post anything on your behalf."
        tone="cream"
      >
        <div className="mx-auto grid max-w-2xl gap-4">
          <SignInCard />
          <RsvpForm />
        </div>
      </Section>

      {/* Wishes */}
      <Section
        id="wishes"
        label="Guest book"
        title="Leave a wish"
        intro="A few words for the couple — they will read every one of them."
      >
        <div className="mx-auto max-w-2xl">
          <WishesBoard />
        </div>
      </Section>

      {/* Gallery */}
      <Section
        id="gallery"
        label="Shared memories"
        title="Guest gallery"
        intro="Snap something lovely during the day? Share it here so everyone can relive it."
        tone="cream"
      >
        <PhotoUpload />
      </Section>

      {/* Gift */}
      <Section
        id="gift"
        label="With love"
        title="Send a gift"
        intro="Your presence is the present — but if you would like to contribute, you can do it securely below."
      >
        <div className="mx-auto max-w-2xl">
          <GiftContribution />
        </div>
      </Section>

      <footer className="border-t border-gold-soft/40 bg-ivory px-5 py-12 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-gold/50 font-serif text-xs tracking-[0.15em] text-gold mx-auto">
          {WEDDING.monogram}
        </span>
        <p className="mt-5 font-serif text-lg text-ink">
          {WEDDING.first} &amp; {WEDDING.second}
        </p>
        <p className="mt-1 text-xs tracking-wide text-ink-muted">{WEDDING.date} · {WEDDING.venue}</p>
        <p className="mt-6 text-[0.625rem] uppercase tracking-[0.3em] text-ink-muted/70">
          With love
        </p>
      </footer>
    </div>
  );
}
