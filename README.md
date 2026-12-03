# FitStretch website

Static one-page site for FitStretch, Alex Mauro's kettlebell sport club in Clapham. No build step: plain HTML, CSS and JavaScript, ready for GitHub Pages.

## Booking prototype (for the Wix Studio conversation)
- `book.html` – what customers see: timetable with filters, class pages, tickets, booking form (juniors, health questionnaire), checkout with coupons and gift cards, passes and memberships, gift cards, and “My bookings” to move or cancel.
- `coach.html` – Alex's side: overview, schedule with attendance, change date/time with notifications, cancel a session, create a class, plans, coupons, gift cards, customers.
- `wix-map.html` – every feature mapped to its Wix Studio equivalent, plus questions for the build.
- `booking-data.js`, `book.js`, `coach.js`, `booking.css`, `coach.css` – the prototype's code.

All classes, times and prices are examples. Bookings made in the demo are saved only in the browser that made them, so the customer and coach views stay in step on one device. “Reset demo” in the top bar restores the example data. The yellow “Wix notes” explain how each piece would be built in Wix and can be switched off for a cleaner demo.

## Files
- `index.html` – the page
- `styles.css` – all styling (light and dark mode)
- `script.js` – menu, pace planner and beeper, gallery, contact form
- `404.html` – shown for broken links
- `images/` – optimised photos, logo and icons
- `.nojekyll` – tells GitHub Pages to serve files as they are

## Publish on GitHub Pages
1. Create a new repository on GitHub (for example `fitstretch-site`).
2. Upload everything in this folder to the repository root (drag and drop works, include `.nojekyll`).
3. In the repo go to **Settings → Pages**, set **Source** to *Deploy from a branch*, choose `main` and `/ (root)`, then save.
4. After a minute the site is live at `https://<username>.github.io/<repo-name>/`.

## Connect www.fitstretch.co.uk (when ready)
1. In **Settings → Pages → Custom domain**, enter `www.fitstretch.co.uk` and save (GitHub adds a `CNAME` file).
2. At the domain registrar, add a `CNAME` record for `www` pointing to `<username>.github.io`.
3. For the bare domain `fitstretch.co.uk`, add `A` records to GitHub's Pages IPs (listed in GitHub's "Managing a custom domain" docs).
4. Once DNS has updated, tick **Enforce HTTPS**.

## Make the contact form send emails
Open `script.js` and fill in the `CONFIG` block at the top:
- **Formspree (recommended):** sign up free at formspree.io, create a form, and paste its ID into `formspreeId`. Enquiries arrive by email.
- **Email only:** put Alex's address in `email`. The form opens the visitor's email app with the message filled in.
- **Neither set:** the form prepares the message for the visitor to copy and send on Instagram.

## Things to check or update
- Bio and service descriptions: confirm the wording matches how Alex describes his coaching.
- Add session times and prices to the FAQ when they're settled.
- The bell colour guide uses standard competition colours (8–32 kg).
- When the domain is live, change the `og:image` URL in `index.html` to the full address (`https://www.fitstretch.co.uk/images/og-image.jpg`) so link previews show the photo.
