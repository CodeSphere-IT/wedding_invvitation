import Link from "next/link";

export default function PaymentSuccessPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-6 py-24 text-center">
      <span className="text-4xl">💝</span>
      <h1 className="text-2xl font-semibold text-stone-900">Thank you!</h1>
      <p className="text-sm text-stone-600">
        Your gift contribution was received. The payment confirmation is processed by PayHere and
        stored securely — the couple has been notified.
      </p>
      <Link
        href="/"
        className="mt-2 rounded-full bg-stone-900 px-5 py-2.5 text-sm font-medium text-white"
      >
        Back to the invitation
      </Link>
    </main>
  );
}
