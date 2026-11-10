# montana2028.com

Montana 2028 general discussion site (no candidate name on it, Darren's call 2026-10-29). Static site on GitHub Pages (custom domain via `CNAME`, https enforced). Email is karr@montana2028.com (GoDaddy Microsoft 365). DNS at GoDaddy: four A records to GitHub Pages, `www` CNAME to `darkarr11.github.io`, MX to Microsoft 365.

## Pages
- `index.html`: **the Education page is the home page for now (2026-10-26).** Banner is `banner.jpg` (Montana 2028 flag art) with the tagline "Government exists to protect your freedom, not to manage your life." (2026-11-05; overlaid lower right on desktop, a strip under the image below 700px). **No candidate name anywhere (2026-10-29).** Page order: property tax opening with a big headline ("Your property taxes are out of control, and you aren't crazy for feeling it.", 2026-10-30) → Issue 1 Education, sections Teachers, Funding, Socialization, Flexibility, Standards, Buildings → Everybody Wins → The Result → "What am I missing?" → How This Works. Copy rule: no em dashes, hyphens, curly quotes, or AI-sounding phrasing. `style.css` is linked with `?v=<date>`; bump it when CSS changes so browsers don't serve a stale copy.
- `education.html`: redirect to `/`, so links from the Facebook post keep working. The old home page (issue cards + "How this works") is in git history before this change.

## Unlisted: Flux Tax Montana (`flux-tax/`)
Added 2026-11-02 at Darren's request: the Montana version of the Flux Tax (home pitch, the book, the Montana Flux Tax Act). **Not linked from anywhere on the site** and marked `noindex`, so only people with the URL find it (montana2028.com/flux-tax/). This repo is public, so it is unlisted, not secret. Blab docKeys `montana2028_fluxtax_home|book|act`, so the montana2028 rules and emails apply. Uses `../style.css` and `../blab.js`, plus `flux-tax/flux.css`. The general, non-Montana Flux Tax is fluxtax.com (separate repo).

## Visitor stats
GoatCounter (no cookies), dashboard at https://montana2028.goatcounter.com (Darren's personal-email account). Script tag at the bottom of `index.html`.

## Blabbable policy (`blab.js`, `demo.js`)
Readers highlight any passage and blab on it. There is also a General discussion box at the bottom, and words inside any comment can be highlighted and blabbed too. Highlights show a count badge.

- **Storage:** Blabbertree's Firestore (`blabbertree-app`), collection `blabs`, `docKey: montana2028_<issue>`. It uses the same anchor format as BT's `tree.html`, so the blabs also exist in BT.
- **Identity:** anonymous by default, and the name shows as "Anonymous". Google sign-in shows the account name with a ✓, and the author can edit or remove their own blab. A name never comes from a text box.
- **Rules:** the live Firestore ruleset lives in the private blabbertree repo, `firebase-live/firestore.rules` (moved there 2026-11-02). Deploy from there, never from here. Nobody can overwrite or delete anyone's blab.
- **Email alerts:** each new blab POSTs to FormSubmit (`formsubmit.co/ajax/dkarr@mac.com`), which emails Darren "New blab on Montana2028: <policy>" with a `#blab=<id>` link. That link opens the thread and flashes the blab. Pages whose `docKey` ends in `_test` never email.
- **Demo:** "Watch how it works" plays a scripted walkthrough with example comments. Nothing is saved.
- **Moderation:** blabs can't be deleted from the client. Remove one with an admin token against the Firestore REST API, or in the Firebase console.

### Adding an issue page
Copy `index.html` (minus the banner). Change `data-doc="montana2028_<issue>"` and `data-title="<Policy name>"` on `#policy`, then decide where the home page links to it. There is no issues list right now.

## `firebase/`
Excluded from the public site by `_config.yml`.
- `functions/`: an iCloud-SMTP email function. **Not deployed**, because FormSubmit replaced it. Keep it or delete it.

## Open (updated 2026-10-22)
- **Mailbox:** now **karr@montana2028.com** (changed from darren@ on 2026-10-15), opened in Outlook web. On 10/11 the domain wasn't set up on Microsoft's mail side yet; by 10/22 Microsoft's mail server resolves. Not recorded here: whether Meta's political-ads verification is done.
- Google sign-in is configured but hasn't had a live test with a real account.
- Google's sign-in popup names `blabbertree-app.firebaseapp.com`, not montana2028.com.
