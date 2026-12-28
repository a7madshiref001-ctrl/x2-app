# X2 GYM · System (demo)

Full system for **X2 GYM** in Beni Suef: men's floor upstairs, ladies' floor on the ground floor, both open at the same time. All data is sample data, generated in the browser around today's date and stored encrypted on the device. Prices are placeholders until X2 confirms them.

- `index.html` — overview page
- `app.html` — staff system (one front desk for both floors, members, money and the drawer, classes, PT, messages, team, activity log, reports, security, settings)
- `coach.html` — coach app (today, clients with programs and logged sets, program builder, earnings, sauna points). Reception and managers who sign in on their phone get their attendance QR only
- `member.html` — member app, kept to the essentials (rotating QR entry card, plan status, renew and pay, classes, workout from the coach, progress)
- `gate.html` — check-in screen for each floor entrance (paired with a manager PIN). The always-on camera window also signs staff in and out with the QR in their own app

Demo PINs (the public demo only): owner `1234` · manager `1111` · reception `2222` or `3333` · coach `6001` · ladies' coach `6006`.
On the real gym these PINs do not survive: anyone who signs in with an easy or demo PIN must choose a new one on the spot, and easy PINs are refused.

Ladies' privacy: women's photos and medical notes are shown only to female staff and the owner.

No server, no external requests. Fonts: Tanker and Cabinet Grotesk (Fontshare), Estedad (OFL). QR: qrcode-generator (MIT), jsQR (Apache-2.0).

Built by ATHR.

## Install page (get.html), 12 Dec 2026

`get.html` is the one link to share for installing the member app: `a7madshiref001-ctrl.github.io/x2-app/get.html`. The website's "Get the app" button opens it, and on computers the site shows a QR code of it. `assets/get.js` works out the device:

- **iPhone or iPad in Safari:** Install opens a three-step guide with a red arrow pointing at Safari's Share button. On iOS 26 the arrow points at the ··· button. Apple allows no app installs from a website outside the App Store, so Add to Home Screen is the only route. The icon then opens `member.html` full screen with a black launch screen (`assets/img/launch/`, 12 iPhone sizes, linked from `get.html` and `member.html`).
- **Chrome on iPhone:** the same guide, with the Share button at the top.
- **Facebook, Instagram or Messenger browser:** these cannot install. The page offers Open in Safari (`x-safari-https:`) or Open in Chrome (an Android intent), plus Copy link.
- **Android:** Download fetches the latest signed APK from the GitHub release and shows the three taps that follow.
- **Computer:** shows a QR code of the page.
- **Opened from the home-screen icon or inside the Android app:** goes straight to `member.html`.

Screenshots in `assets/img/app/shot-*.webp` come from the demo member app; the Plans screen is left out because it shows demo prices.

## Without internet (sw.js), 22 Dec 2026

Live copy only. A device that has opened a page once online can open it again with no internet (`sw.js`, registered by `assets/offline.js`).

- **Reception and gate** open on the gym data already on the device. Work is kept there and sent when the internet returns. Devices do not see each other's work until then.
- **Member app** opens on the entry code only. Payments need a connection.
- **Coach app on a coach's own phone** still needs internet.
- Each reception device holds 60 or more invoice numbers and 20 or more member numbers in reserve. Past that, two devices working offline could repeat a number.
- Online, pages always come from the network first, so nothing needs bumping in `sw.js`. Keep raising `?v=` on changed scripts. A page loading extra files from code needs them in `LATER` in `sw.js`.
- The Synced chip in the system shows "Opens offline: Ready" once the device is prepared.
- If a device was signed out by the server, the chip says "Sign in to sync"; unsent work stays on the device.

## Member app design, 25 Dec 2026

`assets/member.css` follows Apple's Human Interface Guidelines, in X2's colors:

- The phone's own font on the iOS text styles. `1rem` is the Body size (17) and follows the text size set on the phone. Nothing under 11.
- Everything you press takes a touch at least 44 x 44.
- Red is for what you can press or what needs attention. Quiet text is gray; done is green.
- Glass only on what floats: tab bar, page buttons, rest timer, messages.
- Reduce Motion, Reduce Transparency and Increase Contrast on the phone are respected.
