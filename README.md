# one IP website

Static website for **one IP**, the intellectual property firm of Olaf Kretzschmar. Works on phones, tablets and computers. No build step: upload the files to any web host.

## Files
- `index.html`: homepage (services, approach, technical fields, about, fees, FAQ, contact)
- `legal.html`: legal notice (imprint), privacy policy and disclaimer
- `assets/css/styles.css`, `assets/js/main.js`
- `assets/fonts/`: Inter and Source Serif 4 (SIL Open Font License), hosted locally so visitors' data isn't sent to Google
- `assets/img/favicon.svg`

## Before going live, fill in
Search for `[` to find every placeholder.
- Address, phone, email and office hours (`index.html` contact section, `legal.html`, the JSON-LD block in `index.html`)
- Olaf Kretzschmar's professional title, short biography and a portrait photo (replace the `.portrait` block with an `<img>`)
- Whether the first consultation is free or has a fixed fee (Fees section)
- Legal notice: professional title, chamber, professional rules, VAT ID, liability insurance
- Privacy policy: hosting provider, log retention, date. Have both legal texts reviewed.
- Domain: replace `https://www.example.com/` in the `<head>` of `index.html`
- Contact form email: `FORM_EMAIL` at the top of `assets/js/main.js`
- Check that the listed services and technical fields match what the firm offers

## Contact form
The form validates input, then opens the visitor's email app with the enquiry filled in. To receive submissions directly instead, connect it to a form service or your own server endpoint in `assets/js/main.js`.
