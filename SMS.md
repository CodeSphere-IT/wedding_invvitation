# SMS

The dashboard has a **Messages** page (`/dashboard/messages`): pick a template,
fill the tokens, see the exact segment count and price, then send. Every send is
recorded in `users/{uid}/messages` so there is a history.

It works **out of the box in mock mode** — nothing is delivered, nothing is
charged, and the price shown is what a real gateway would bill. Switch providers
by editing the environment; no code changes.

```
  ✓ npm run check:sms     → which provider is active and whether its keys exist
```

## Providers

| `SMS_PROVIDER` | Gateway | Keys | Notes |
| --- | --- | --- | --- |
| `mock` (default) | — | — | Logs on the server, marks the record `simulated` |
| `notify` | [Notify.lk](https://www.notify.lk) | `NOTIFY_USER_ID`, `NOTIFY_API_KEY`, `SMS_SENDER_ID` | Free credits on signup, LK numbers, trial sender id `NotifyDEMO`. API is a `GET` with query params |
| `textlk` | [Text.lk](https://text.lk) | `TEXTLK_API_TOKEN`, `SMS_SENDER_ID` | Free demo units + `TextLKDemo` sender, LK numbers |
| `twilio` | [Twilio](https://www.twilio.com) | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | International. A trial account can **not** send custom message bodies |

Sri Lankan gateways only deliver to Sri Lankan numbers. Put the keys in
`.env.local` for local work and in **Vercel → Settings → Environment Variables**
for deployments (they are server-only — never `NEXT_PUBLIC_`). Then push with
`npm run env:push -- .env.local all` or paste them in the dashboard.

## Cost maths (why the estimate matters)

One SMS is **160 characters** in GSM-7 (153 per part once it splits). The moment
a message contains a character outside that alphabet — an emoji, `❤️`, a curly
quote, Sinhala or Tamil — the whole message switches to **UCS-2: 70 characters**
(67 per part). That is how one emoji turns a 1-segment message into a 4-segment
one.

```
Rs 0.75/segment (SMS_RATE_LKR)
  "Hi Kasun, see you on 25 Dec at Grand Ballroom!"      → 1 segment   → Rs 0.75
  "Dear Kasun ❤️ … 📅 … 📍 … https://…"                  → 4 segments  → Rs 3.00
```

Example costs in this app for 200 guests:

| Method | Cost |
| --- | --- |
| SMS, trimmed to one GSM-7 segment | ~Rs 150 |
| SMS with emoji (4 segments) | ~Rs 600 |
| WhatsApp marketing template (LK) | ~Rs 4,400 (Meta fee $0.0732/msg) |
| WhatsApp utility/service reply | ~Rs 0.6/msg, first 1 000 service replies free |

WhatsApp is out of scope for now; the pricing above is here so the comparison is
in one place.

## API

| Method | Route | Body | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/sms` | — | Active provider, rate, last 20 messages |
| `POST` | `/api/sms` | `{ to, message }` | `to` accepts `0771234567`, `+94…`, `947…` |

- Requires a Firebase ID token (`Authorization: Bearer …`).
- Numbers are normalised to E.164 (`src/lib/sms/phone.ts`).
- Messages are limited to 640 characters.
- **Rate limit:** 5 messages per minute per account (in-memory, per server
  instance — good enough to stop a stuck button, not a determined attacker).
- The stored record keeps the segment count, encoding, price, provider id and
  any provider error.

## Files

| Path | What |
| --- | --- |
| `src/lib/sms/segments.ts` | GSM-7 / UCS-2 detection, segment count, cost |
| `src/lib/sms/phone.ts` | E.164 normalisation (LK default) |
| `src/lib/sms/providers.ts` | `mock` / `notify` / `textlk` / `twilio` adapters |
| `src/app/api/sms/route.ts` | `GET` history, `POST` send + rate limit |
| `src/components/messages/SmsComposer.tsx` | Composer, live preview, estimate, history |
