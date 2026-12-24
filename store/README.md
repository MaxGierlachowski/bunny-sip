# Store listings

Everything the App Store and Google Play show lives here, so it can be changed in git and uploaded again.

- `metadata/ios/<locale>/`: name, subtitle, promotional text, keywords, description and release notes.
  `metadata/ios/review_notes.txt` is for App Review.
- `metadata/android/<locale>/`: title, short and full description, release notes.
- `store.json`: addresses, categories, contact, and which pictures go where.
- `screenshots/ios/<locale>/`: iPhone 6.9 inch (1320 × 2868). `screenshots/android/<locale>/`: phone (1080 × 1920).
  Made from the web build with `app/e2e/store-shots.mjs` (see the comment at its top).
- `graphics/`: Play store icon (512 × 512) and feature graphic (1024 × 500).
- `app-store.md` and `listing.md`: the same texts with the answers for App Privacy, age rating, content rating and
  data safety, which have no API.

Upload with the "Store listing" workflow (Actions → Store listing → Run workflow). By default it is a dry run that only
lists what would change. It creates the App Store version from `app/app.json` if needed and commits one Play edit. It never
submits for review and never changes a track, prices or countries. The upload and this layout are shared with our other apps:
[app-kit](https://github.com/MaxGierlachowski/app-kit/tree/main/actions/store-listing).
