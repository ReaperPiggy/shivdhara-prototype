# ShivDhara: Shiv Kund visit planner (prototype)

A clickable, low-fidelity prototype for **ShivDhara**, a visit planner for the Shiv Kund hot spring temple in Sohna, Haryana. Built for the TIED End-Term (ADUX303) by Nikhil Sharma, B.Des (UX/UI), Semester 5.

Visitors pick a calm time, book a 30-minute bath slot (₹100 a person) with an optional locker (₹50), and get help when the day turns out busier than forecast. A non-AI quiet-hours timetable sits beside the AI planner. The whole app works in **English and Hindi (हिन्दी)**: use the language button at the top of any screen.

> **Prototype only.** The "AI" is simulated with fixed rules and a fixed crowd curve; no model is trained or called. Payments are test-only. Bookings are kept only in your browser's local storage. Prices are concept prices, not current fees.

## Screens (from the Figma file "Shiv Kund (TIED Assignment 2)")

| Figma frame | In the prototype |
|---|---|
| N1 Date and people | Book → step 1 |
| N2 Day full + AI alternatives | Book → pick the date marked **Full** → Continue |
| N3 Pick a time slot | Book → step 2 |
| N4 Review and pay | Book → step 3 (locker, bath rules) |
| N5 Confirm payment | Pay → bottom sheet, UPI or card |
| N6 Payment failed | Pay with UPI the first time: the slot is held for 10 minutes |
| N7 Booking confirmed | Try UPI again / pay by card → bath pass |
| N8 Home with upcoming bath | Home after booking |

Also: **Plan with AI** (simulated suggestions), **Updates** (staff quiet-hours timetable, no AI; simulate a busy day and move slot; report crowd) and **More** (language, reset).

Layouts follow the three Figma sizes: phone (3-step stepper, sticky action bar, bottom sheets), tablet (one scrolling page, centred dialogs) and desktop (top navigation, 8/4 layout with a sticky Review and pay card).

## Run it

No build step and no dependencies. It is plain HTML, CSS and JavaScript.

- Open `index.html` in a browser, or
- serve the folder: `npx http-server . -p 5190` and open http://localhost:5190

## Put it on GitHub Pages

1. Create an empty repository on GitHub, for example `shivdhara-prototype`.
2. From this folder (it is already a git repository on `main`):
   ```
   git add .
   git commit -m "ShivDhara prototype"
   git branch -M main
   git remote add origin https://github.com/<your-username>/shivdhara-prototype.git
   git push -u origin main
   ```
3. On GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / root → Save**.
4. After a minute the prototype is live at `https://<your-username>.github.io/shivdhara-prototype/`.

## Files

```
index.html      page shell, phone frame, tab bar
css/style.css   black-and-white iOS-style UI
js/i18n.js      all interface text, English and Hindi
js/app.js       screens, routing (#/home, #/plan …), simulated planner, local storage
```

## How the simulated planner works

`js/app.js` holds a typical crowd curve by hour (5 am–9 pm), raised on weekends. Each day has 30 half-hour slots of 10 places; places left come from that curve. The coming Monday is set as fully booked so the "day full" screen can be shown. "AI suggests" ranks open slots by expected crowd (nearest days first when a day is full), with a short reason and a confidence label. Access needs only change the reason and are cleared after booking. The first UPI payment always fails so the payment-failed screen can be shown.

## Accessibility notes

- Every control is a real `<button>` with a visible label; tap targets are at least 36–50 px.
- Selected chips and slots use `aria-pressed`; the locker and busy-day toggles are `role="switch"`.
- Alerts use `role="alert"` and confirmations use a polite live region.
- Reduced-motion users get no transitions.
