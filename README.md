# NJ Nursing CE

A step-by-step guide to the continuing education New Jersey nurses (RN, LPN, APN)
need to renew a license: 30 contact hours every two years.

It asks five questions, makes a list of mostly free classes that adds up to 30
hours, counts the hours as certificates are added, and walks through renewal.
It also has practice questions, which earn no hours.

**Not run by the New Jersey Board of Nursing.** Rules and class links were checked
on December 23, 2026. The Board has the final word: (973) 504-6430. Points that
could not be fully confirmed are marked in the app under New Jersey rules.

## Privacy

There is no account, no server and no tracking. Answers, hours and certificates
stay in the browser's own storage on the device, and the page's security rule
stops it from sending anything anywhere. A backup file moves them to another device.

## Changing it

It is plain HTML, CSS and JavaScript with nothing to build. Put the folder on any
web host with https and open it.

- Classes, rules, sources and renewal steps: `js/data.js`
- Practice questions and their sources: `js/quiz.js`
- Hour count, class list and backup file: `js/core.js`
- Saving on the device: `js/store.js`
- Screens: `js/app.js` and `app.css`

When any file changes, raise `VERSION` in `sw.js` so devices pick up the new copy.
When rules or classes are checked again, update `CHECKED` in `js/data.js`.
