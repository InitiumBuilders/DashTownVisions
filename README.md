# Dash.Town

Dash.Town draws the Dash network as a town and puts the treasury vote of the round that is open now in the hall at its centre. It is live at https://www.dash.town, and this repository is its source, open for anyone to read, run and build on.

The pages are plain HTML, CSS and JavaScript with no build step. Two small functions under `api/` read the chain. Nothing a visitor types is sent anywhere.

## What is on the site

- **The film.** August's three-minute film opens the first visit in each browser session. A wide screen gets the wide cut and a tall one gets the tall cut, and turning a phone swaps the cut at the same moment. It plays muted until the visitor turns the sound on, and Skip, Escape or the end of the film opens the town, which builds itself as the film fades. A visitor who asks for less motion or less data sees the film's last title card with a button to play it. If the browser cannot play the film, the visitor goes straight to the town. "Watch the film" at the foot of the page plays it again.
- **The town.** A town of glass at night, drawn in WebGL from the chain's own counts: a house for every masternode, a tower for every evonode, a lot for every proposal on the ballot, the mine at the edge and the road from it to the hall. A light on the streets is a transaction in the newest block.
- **The plan.** The same town from above, with one mark for each house, tower and lot, and a row for each part that says what it is in Dash.
- **The Townhall.** Every proposal on the ballot with its votes, its lead and the lead it needs. The page works out which proposals the next superblock would pay if voting closed now, by the network's own rules. A button puts the voting deadline and the superblock in the visitor's calendar, as a file the page makes itself.
- **Your town.** A visitor marks yes, no or abstain on proposals and the lots light up to match. They can name the town, enter the masternodes and evonodes they vote with to see what their votes would change, copy a link to the town, copy the Dash Core commands that cast the plan, and save a picture.
- **Where things stand.** What is live and what is not.
- **The Shared Vision** (`/vision`). Where the town could go. The treasury drawn as a tree, one ring for each month it has paid, read from the chain: 136 rings and 2,138 payouts, every one pointable. Then the Townhall's empty seats, the loop map, the moves in order, three ways to draw the town, Davara's own ideas for a town started by an app, the rules and the measures. August reads the whole vision aloud (20 minutes, with chapters), and Davara gives a five-minute wrap-up. The text is `the-shared-vision.md`.
- **The not-found page.** An address that is not part of the site shows an empty lot and a way back.

Dash.Town casts no votes. Only a masternode owner can, from Dash Core or a voting tool, and the page says so. Dash Town AI is not open, and the page says that too.

## Where the numbers come from

`api/gov.js` reads the ballot from a Dash Core node through insight.dash.org: each proposal with its votes and payment window, the pass line, the superblock's budget and its height. DashCentral adds each proposal's title and owner and the count of masternodes. If the node cannot be reached the ballot falls back to DashCentral's copy, and the page says so. `api/chain.js` reads the newest blocks.

`js/round.js` holds the arithmetic of a round. A proposal passes when yes leads no by a tenth of all votes, and never by fewer than ten. A superblock pays the passing proposals in order of that lead, each in full while it still fits the budget. It pays a proposal only inside that proposal's payment window. The browser and the checks run the same file.

A visitor's choices are kept in the link and in their browser. The node counts they enter are kept in their browser only.

## Files

| Path | What it is |
|---|---|
| `index.html` | The front page |
| `404.html` | The page an unknown address gets |
| `vision.html`, `css/vision.css`, `js/vision.js` | The Shared Vision page, its styles, and its tree, seats, drawings and players |
| `css/read.css` | The readability layer every page loads last: body text at 19px, labels at 15px, nothing dimmer than #d2cee9 |
| `data/rings.json` | Every treasury payout from 2015-09-07 to superblock 2,575,480, grouped by superblock, read from the chain through Insight and named from DashCentral's archive |
| `data/chapters.json` | Chapter marks for August's reading, placed from a word-timed transcript of the recording |
| `audio/` | August's reading of the vision and Davara's wrap-up |
| `the-shared-vision.md` | The vision, as text |
| `css/town.css` | The site's styles, on top of the Dava-Dark kit |
| `js/dash-town.js` | The engine: one WebGL program that draws the town, the hall and the empty lot |
| `js/round.js` | The arithmetic of a round |
| `js/site.js` | The front page's behaviour |
| `js/lost.js` | The not-found page's behaviour |
| `js/film.js` | The film that opens a visit: which cut and which copy to play, the controls, and the hand-over to the town |
| `film/` | The web copies of August's film and their posters. `film/films.txt` lists each copy with its size and checksum |
| `api/gov.js`, `api/chain.js` | The two readers. `api/_read.js` is what they share |
| `kit/` | A copy of the Dava-Dark kit the site is built from |
| `og.jpg` | The picture shown when the link is shared, drawn by `tools/og.sh` |
| `vercel.json` | Security headers and caching |
| `tools/` | Scripts for serving, capturing, checking, committing, deploying and backing up |

## Working on it

To run the site on this machine with live chain data:

```bash
node tools/serve.cjs 4820
```

`DT_FIXTURE=1` answers from the saved chain data in `tools/fixtures/` instead of the network, with its dates moved to today.

To look at it the way a visitor does, capture it at desktop, tablet and phone size. The frames land in `shots/`:

```bash
bash tools/shoot.sh <tag> dtm
```

`bash tools/shoot-vision.sh <tag> dm` does the same for `/vision`, one frame per section, and reports any console error, any element wider than the screen and any text under 15.5px.

The scripts find Playwright through `DT_PLAYWRIGHT` (or a normal `playwright` install) and run through a browser lock only if `DT_LOCK` names one. Settings for one machine go in `tools/local.env`, which git ignores.

`PLAN=1` makes a few choices first, `NOGL=1` captures the page a device with no WebGL gets, `REDUCE=1` captures the reduced-motion page, `ONLY=0,3` captures only those stops, `FILM=1` lets the film open the page as it does on a first visit, and `DT_URL=<address>` captures another copy, such as the live site. The capture machine draws on a software GPU, so judge glass and speed in a real browser.

One check runs in a test browser. It presses every button and compares what the page shows with the numbers the page was given:

```bash
bash tools/smoke.sh
```

It checks the local copy on saved chain data unless `DT_URL` names another copy.

To ship:

```bash
bash tools/ship.sh <message file>
```

It checks the local copy, commits, deploys and checks the live site, and it stops at the first step that fails. The deploy step alone is `tools/deploy.sh`. It is finished when it prints `LIVE MATCHES <commit>`, after comparing eight live files with the folder byte for byte, checking that each film on the live site is the whole file, and asking both readers for an answer.

`tools/vault.sh <message file>` copies the source into the private backup vault and commits it there. It pushes only when every commit waiting in the vault is this site's own, and leaves other work waiting there for its owner to push.

## Keep

- The films are too big for git, so they are not in it. `bash tools/film.sh` makes them again from August's two originals (`FILM_SRC` names their folder) and writes `film/films.txt`. The deploy stops before uploading anything if a film is missing or differs from that list. A new cut of the film gets new file names (`-v2`), because the live copies are cached for a year.
- Both pages carry the rule for the fade between pages in their own head. Chromium decides whether a page joins the fade before a linked stylesheet has loaded, so the kit's copy of the rule is not enough.
- `kit/` is a copy of the Dava-Dark kit. Change the kit at its source and copy it again.
- The facts about Dash on the page were taken from DashSupport.Team's notes, which cite the Dash docs. Check a new one at docs.dash.org before it goes on the page.

## Words

The closing line, "Let's build a town!!", is August's and stays exactly as written, and so is the film. The rest of the copy is a draft for him to redline.
