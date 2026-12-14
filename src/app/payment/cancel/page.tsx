import Link from "next/link";

export default function PaymentCancelPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-6 py-24 text-center">
      <span className="text-4xl">🤍</span>
      <h1 className="text-2xl font-semibold text-stone-900">Payment cancelled</h1>
      <p className="text-sm text-stone-600">
        No money was taken. You can try again whenever you like — your presence matters more than
        any gift.
      </p>
      <Link
        href="/"
        className="mt-2 rounded-full border border-stone-300 px-5 py-2.5 text-sm font-medium text-stone-800"
      >
        Back to the invitation
      </Link>
    </main>
  );
}
