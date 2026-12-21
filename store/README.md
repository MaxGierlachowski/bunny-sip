# Store listings

Everything the App Store and Google Play show lives here, so it can be changed in git and uploaded again.

- `metadata/ios/<locale>/`: name, subtitle, promotional text, keywords, description, release notes and URLs.
  `metadata/ios/copyright.txt` and `review_notes.txt` apply to all languages.
- `metadata/android/<locale>/`: title, short and full description, release notes. Contact e-mail, website and
  privacy URL are next to the locale folders.
- `screenshots/ios/<locale>/`: iPhone 6.9 inch (1320 × 2868). `screenshots/android/<locale>/`: phone (1080 × 1920).
  Made from the web build with `app/e2e/store-shots.mjs` (see the comment at its top).
- `graphics/`: Play store icon (512 × 512) and feature graphic (1024 × 500).
- `app-store.md` and `listing.md`: the same texts with the answers for App Privacy, age rating, content rating and
  data safety, which have no API.

Upload with the "Store listings" workflow (Actions → Store listings → Run workflow). It creates the App Store
version from `app/app.json` if needed and commits one Play edit. It never submits for review and never changes a
track, prices or countries.
