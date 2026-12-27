# Card boxes

A private tracker for a baseball card collection. The page is hosted on GitHub Pages. The cards are saved in a Google Sheet, the photos in a Google Drive folder, and new cards are read by Gemini. No card data or passwords are stored in this repository.

## Set up (once, on a computer)

1. **Gemini key.** Go to https://aistudio.google.com/apikey and create a free key. Copy it.
2. **Google Sheet.** Open https://sheets.new and name it "Card collection". Choose Extensions > Apps Script, delete what is there, paste all of `Code.gs`, and save.
3. **Card site menu.** Reload the Sheet. A "Card site" menu appears after a few seconds. Choose Card site > Set up. Google asks for permission the first time. Then run Set up again if nothing happens, choose a password, and paste the Gemini key.
4. **Deploy.** Back in Apps Script, choose Deploy > New deployment > Web app. Set "Execute as" to Me and "Who has access" to Anyone. Copy the link that ends in `/exec`.
5. **Connect the page.** Paste the link into `config.js`.
6. **Turn on the page.** In this repository, open Settings > Pages, choose "Deploy from a branch", then `main` and `/ (root)`.

## Changing things later

- New password or key: use the Card site menu in the Sheet. A new password signs out every device.
- After changing `Code.gs`: Deploy > Manage deployments > Edit > New version. This keeps the same link.
- Cards typed straight into the Cards tab show up on the site. Do not edit the hidden columns.
- Every scanned card needs a front and a back. With "Choose photos", take or name the photos in the order front, back, front, back.
- "Scan a table" reads many cards from two photos: all the fronts, then the same cards flipped in place.
- "Scan with camera" finds each card, straightens it and takes the picture by itself. Choose "Front only" there for commons. The edge finding uses OpenCV (Apache 2.0, in `vendor/`).
