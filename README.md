# Should I Climb

A 30-second morning check-in for your fingers. It ends in one call: green, yellow or red, with the rule that decided it. All data stays on the phone.

<img src="docs/verdict.png" width="260" alt="A yellow screen that says Climb easy, because stiffness was rated 4 out of 5"> <img src="docs/history.png" width="260" alt="The history screen: 30 colored squares, and a table of how often fingers were sore the next morning">

The history in the picture is made-up data.

## Run it

```sh
npm install
npm start          # development, in Expo Go or a simulator
npm test           # the scoring and database tests, in plain Node
npm run typecheck
npm run phone      # a Release build on a connected iPhone, which works without the Mac
```

`npm run phone` needs Xcode, signed in to your Apple account. A free account's build stops opening after 7 days. The app reminds you on day 6. Run `npm run phone` again and install over the old app. It works over Wi-Fi if the iPhone is unlocked and on the same network as the Mac. Each run asks Apple for a new 7-day signing profile. Do not delete the app first, because that deletes your history. Export a backup before the first rebuild. "Import backup" in Settings adds the days that the phone does not have, and never changes a day that it has.

## Are the calls right?

The proofs show that the rules are consistent, not that the limits fit your fingers. After 30 days with a logged session and a check-in the next morning, History shows how often each call ended in sore fingers. If hard sessions on green days often end sore, make the green limit stricter.

## Where things are

| Path | Contents |
|---|---|
| `src/scoring.ts` | The rules, as one pure file |
| `src/db.ts` | The SQLite table, and saving a check-in |
| `src/reminders.ts` | Notifications and the small settings |
| `src/app/` | The screens |
| `rattle/` | The same rules in Rattle, with their proofs |

## The Rattle rules

`rattle/specs/Lib.antt` states the rules in AnTT, the proof language of [Rattle](https://github.com/anthropics/rattle). AnTT proves these properties of them:

- A hard stop is always red.
- More strain, or a lower finger test, never gives a greener call.
- A finger test never upgrades a call.
- After two hard days the call is never green.

AnTT also evaluates the rules for all 37,500 combinations of ratings, test band and load, and writes them to `rattle/reference.txt`. `npm test` makes sure that `scoring.ts` gives the same calls. The median and the reason text are outside the proofs, and have ordinary tests.

`rattle/src/lib.rt` is the Rattle program, with contracts that say it follows the specification. Nobody has proved those contracts yet, because that needs the full Rattle compiler. It needs x86-64 Linux with 32 GB of memory, and takes four to six hours to build. There, `bazel build //:readiness` in `rattle/` checks them. `MODULE.bazel` has the path of the Rattle checkout.

## Change a rule

1. Edit `rattle/specs/Lib.antt` and `src/scoring.ts`, and increase `SCORING_VERSION`.
2. Run `ANTT=/path/to/rattle-checkout/antt rattle/check.sh`. This works on a Mac. Build the checker first, with `cargo build --release -p antt` in that folder (20 minutes).
3. Run `npm test`.
