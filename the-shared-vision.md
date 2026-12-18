# Dash.Town

> THE WORLD'S FIRST CRYPTO TOWN · BUILT ON DASH
>
> the last frame of August's Dash.Town film

*A town that grows like a tree.*
*One ring for every month the DAO has paid for work, since 2015.*
*A house for every masternode. A building for every promise, kept or still waiting.*
*The square stays empty until the town decides what to raise in it.*
*Walk in, and you can read what the DAO has done, and what your vote can still do.*

---

Dash.Town draws the Dash DAO as a town. Half of it already stands at [www.dash.town](https://www.dash.town): a house for every masternode, a tower for every evonode, and a Townhall holding this month's vote, all counted from the chain when you open the page.

The other half is the people who build with Dash. Each builder gets a place under their .dash name. Proposals go up as building sites, and the funded ones become buildings that stay. Builders who know each other settle side by side and can bring a proposal together. Over the years the town becomes the DAO's memory: what it has paid for since 2015, and whether the work got done, standing in front of everyone who votes next.

August's brief for it: "a high leverage self-organization and governance tool for the Dash DAO".

## In August's words

On a call on December 16, 2026, as the speech recognizer heard him:

> I'm kind of thinking, what about a tool for anybody that owns Dash to build a town, like a tiny town around their Dash that they own, and they can allocate it and build their own town, or like companies or projects, and physical buildings can represent their projects. And then people within the Dash community, once they add them as friends on Dash Evolution, can then put their place next to that person's place or join their town, etc. So like a digital town for Dash builders.

When the town began, December 8 and 9, 2026:

> A whole digital town for the Dash DAO and also a whole Townhall experience.

> Make the structure of the town symnonomis and structured and designed like the structure of the Dash DAO and the Dash protocol and token and Dash Evolution.

> make this actually a useful governance tool here where people can build their own Dash town!!

> Let's build a town!!

## Why a town

Dash has paid for work from an on-chain treasury since September 2015: 2,138 payouts worth 811,741.30 DASH, in 135 monthly rounds, to 554 different addresses. Every payout sits in a block anyone can read.

But the record lives in tables. DashCentral, mnowatch.org and gov.dashhq.org list each ballot row by row. What a payout turned into, and whether the work was delivered, is scattered across forum threads, chats and people's memories. An owner who wasn't there has to piece it together before voting.

Donella Meadows told of a suburb near Amsterdam where identical houses were built with the electricity meter either in the basement or in the front hall. The houses with the meter in the hall used 30 percent less electricity. Nobody lectured anyone. The number just moved to where people could see it.

**Dash's meter is in the basement.** Whether a proposal gets paid depends on its votes, the room left in the budget and its payment window. All three are public, but you have to put them together yourself to know.

**Silence votes no.** A proposal passes only when its yes votes lead its no votes by a tenth of all the votes that exist: 318 in the December round. On December 16 the median proposal on the ballot had drawn 326 of the 3,180 votes. Picture the Townhall with 3,180 seats, and most of them dark. Of the 34 proposals, 8 cleared the line. The other 26 asked for 10,233 DASH between them, and three were within 47 votes of it. Had voting closed then, 1,550 DASH of the month's 6,828 DASH budget would never have been minted, and that leftover would have covered all three.

**Dates cost money too.** Dash Core pays a proposal only while its payment window is open. One proposal set up for six monthly payments of 200 DASH has a window that closed on December 16, four days before the December superblock, so its December payment can't be made. On December 12 DashCentral still listed it as funded in the next budget. Dash Core merged a fix for how its wallet sets these windows on November 17, 2026.

The town moves the meter into the front hall.

## The town is the DAO

August asked for a town "designed like the structure of the Dash DAO and the Dash protocol and token and Dash Evolution". Each part of the town is a part of Dash, at the same scale.

**The network half**, standing at www.dash.town since December 9, 2026:

| In the town | In Dash |
|---|---|
| A house | a masternode: 1,000 DASH of collateral and one vote |
| A tower, four houses tall | an evonode: 4,000 DASH and four votes |
| The Townhall | this month's ballot: every proposal, the passing line, the budget and the cutoff |
| Treasury Square, kept empty | the treasury, created only when a superblock pays it; what no proposal claims is never minted |
| The high rail | Dash Platform: .dash names, identities, data contracts and tokens |
| The mine, the road and the streets | miners, the chain, and the payments in each new block |

It is counted from the chain on every visit. The Townhall reads the ballot every two minutes and works out which proposals the next superblock would pay if voting closed that minute. Anyone can mark their own choices and see the town those choices would build. That town is built in their browser, and nothing about them is sent anywhere. Dash Town AI and the map are marked "Not open" until they are real.

**The builders' half**, which this vision adds:

| In the town | In Dash |
|---|---|
| Your place | your .dash name, at name.dash.town |
| A building site | a proposal on the ballot |
| Raising Day | the superblock, every 16,616 blocks (about 30 days) |
| A building | a funded proposal: one floor for each payment, one lit window for each delivery note its builder posts |
| The rings | every payout since 2015, one ring per month (135 so far) |
| Neighbours and towns | DashPay contacts who choose to settle side by side, and builders who bring one proposal together |

## The town grows like a tree

A tree keeps its history in rings, and so will the town.

**The heartwood is 2015**, the first budget payment. **The bark is this month.** Every superblock lays down one new ring at the town's edge, with the buildings it funded standing in it. A ring's width is the DASH it paid out, so you can read the years from the cut: the wide ones, the thin ones, the months when the DAO built a lot and the months it held back.

Wood does not rewrite its years, and neither does a chain. A ring, once laid, stays as it was. The only thing that changes inside it is light: a building's windows light up as its builder posts what was delivered, and stay dark when nothing is posted.

So the town answers two questions at a glance, from the street rather than from a spreadsheet: **What has this DAO grown?** And **what did it keep?**

## The town as a system

The treasury holds nothing. Each month's budget is created as the superblock pays it, and whatever no proposal claims is never minted. What builds up over the years is softer: trust in each team, the work the money bought, and the attention masternode owners can give each round. Those are what the town draws.

```mermaid
flowchart LR
    S["Building site<br/>a proposal"] -->|votes| R["Raising Day<br/>the superblock pays"]
    R --> B["Building<br/>stays in the town"]
    B -->|delivery notes| T["Track record<br/>lit windows"]
    T -->|seen at the next vote| S
    B -->|neighbours settle| N["Towns<br/>builders together"]
    N -->|one proposal, many hands| S
```

- **Delivery and trust (reinforcing).** A team delivers and posts a note. Its building lights up, owners see the light when they vote, and the team's next ask passes more easily. This loop already runs on memory; the town lets everyone see it. It also runs backwards: a building whose notes stop stays dim, and owners can see that before its next payment.
- **Neighbours (reinforcing, and the one that organizes itself).** Builders who trust each other settle side by side. Teams with one goal can bring one proposal where they would have brought several, which asks less of owners' attention and pools the people who back them. Each town that forms gives the next builders an example to copy.
- **The line and owners' attention (balancing).** Owners only have so much time each round, and a proposal they never get to stays short of the line. The meter shows each owner where their vote would change the result, so their time goes to the proposals it can move.
- **The delays.** A proposal waits up to a month for its superblock, and the work comes months after the money. A building site keeps its scaffolding up through the whole wait, so the promise stays in view until it is kept.

## Where to push

Donella Meadows ranked twelve places to intervene in a system. Number 12, changing the numbers, is the weakest, and number 1 is the strongest. Dash.Town changes none of the network's numbers, since the budget, the fee and the passing line belong to the protocol. It works higher up:

| Rung | Lever | What the town changes |
|---|---|---|
| 7 | Reinforcing loops | delivery becomes a track record owners can see when they vote |
| 6 | Information flows | each proposal's standing sits where owners and voters already look |
| 5 | Rules | the town's own rules decide what makes a building grow, and holdings never do |
| 4 | Self-organization | builders form neighbourhoods and towns themselves, and nobody assigns them |
| 3 | Goals | the town counts what got built and delivered |
| 2 | The story | the DAO stops being a table of rows and becomes a place with a memory that people build in |

Rung 6 is where the town starts, because it is the one we can reach in the January round. The rest grow from it, the way the Amsterdam meter did.

## The moves, in order

### Now: the meter and the notice board

For the January round. Voting closes around January 17, 2027, before superblock 2,608,712.

- **The meter** gives every live proposal one plain line: the votes it has drawn, how far it stands from the line, and whether the next superblock would pay it if voting closed now. When the answer is no, the line says why: too few votes, no room left in the budget, or a payment window that misses the superblock. It also warns when a proposal's window will close before its payments are done. The Townhall already works this out for the whole ballot; the meter gives each proposal its own line.
- **The notice board** on the Townhall door lists the next three Raising Days. For each one it shows when voting closes and the payment window a proposal needs to be paid then, along with the passing line, the 1 DASH fee and the limits Dash Core checks: a name of up to 40 letters, digits, hyphens and underscores, and 512 bytes for the whole proposal. Nobody types anything into it, and it hands out nothing to paste.
- **A page and a share card for every proposal,** so its owner has something true to send to voters.

### Next: the town remembers, and your place

- **The rings.** Every treasury payout since 2015 goes up as a floor of the building it funded: 2,138 floors up to November 20, 2026, in 1,059 to 1,196 buildings depending on how the unnamed payouts are grouped. Each building stands in the ring of the month it was first paid. Names from DashCentral's archive cover 89.2% of the payouts and 93.0% of the DASH. The rest stand unnamed, and are marked that way, until a source names them.
- **Raising Day.** Each superblock lays a new ring at its block, with a card for every building it funded.
- **Your place.** Every .dash name has a place at name.dash.town, drawn from public Platform data, the way an ENS name opens through eth.limo. A builder claims a building by writing their .dash name on the page their proposal links to, and adds delivery notes there in their own words. The town reads that page, so nothing is signed or pasted, and each note lights a window.

### Later: towns, the Dash Town AI, and the town on Platform

- **Neighbours and towns,** as August described them: two builders who are DashPay contacts, and who both say yes, can put their places side by side. Builders with one goal can form a town and bring one proposal together.
- **The Dash Town AI.** In August's words: "have your Dash Town AI build a dream town for you based on the data you share or your digital world". It comes in two steps. First it is the Townhall's voice, answering questions about the ballot only from the chain and showing its numbers. Then it builds your dream town from what you choose to share, lists exactly what it read, and keeps nothing unless you say so.
- **The town on Platform.** Your place becomes a document you own on Dash Platform, saved from your own wallet, so anyone could rebuild the town without our server. The first test is whether a visitor can save to Platform from their own wallet today. If not, this move waits.
- **Backing.** Towns putting DASH behind each other's builds. The town never holds money and never shows an address to copy, so this waits until a backer can pay a builder's .dash name from their own wallet. Whether DashPay can do that today is still to check.

## Moves at every scale

The moves above are the town's. These are August's, from the smallest to the largest, each one doable by a person rather than a product.

- **At the door (one person, this week).** Sit with one proposal owner and walk them through their own building site: where it stands, what the line is, when their window closes. One person who sees their own meter is the first proof that the meter works.
- **At the Townhall (one round, January).** Post the meter in the January ballot thread before voting closes, for every proposal at once, ours shown exactly like anyone else's. If owners use it, the town has earned its first ring of trust.
- **On the street (a season).** Light the first window that isn't ours: one team outside DashSupport.Team posts a delivery note, and its building lights up for every voter to see.
- **For the town (a year).** The first town of builders who chose each other, bringing their first proposal together. Nobody assigns it; the town only makes it easy.
- **Beyond the town (the long game).** Any treasury on a public chain could grow a town like this from its own blocks. Dash grew the first. That's a story worth telling the wider world, and a reason for builders to come to Dash first.

## Three ways to draw it

The rules stay the same; the drawing can change. These are three directions for the art, open for August to choose or mix.

- **The Tree Town** (the default above): rings from the heartwood outward, readable like a cut trunk.
- **The Artists' Quarter:** every builder paints their own facade. The town becomes a gallery of work, and walking it is like walking a street of murals, each one signed with a .dash name.
- **The Night Map:** the town seen from above after dark, showing only lit windows. The DAO's delivery becomes a constellation, and you can see at a glance where the light is and where it has gone out.

## The town's rules

1. Every building stands on a fact: the chain, or its builder's own words, marked as theirs.
2. Light comes from delivery. Holding more DASH never makes a building bigger.
3. Every proposal shows how many votes it has drawn, so silence can be seen.
4. Keys stay in your wallet. The town reads public data, never asks anyone to type or paste a key, command or transaction, and hands out no commands.
5. Proposals from the people who build Dash.Town, ours included, are shown exactly like anyone else's.
6. Nothing is called open before it is.
7. The town recommends no proposal and predicts no result. It shows the count as it stands.
8. When the town is wrong, it says so on the page where the mistake stood.

## What could go wrong

Every loop can run the wrong way. These are the ways we expect, with the guard for each.

- **Success to the successful.** Lit buildings draw votes, and a newcomer has no light yet. Every building site stands in the Townhall from its first day with the same line on the meter as any other, and a newcomer's first delivery note lights a window just as a veteran's does.
- **Light for its own sake.** If notes light windows, some notes will be written for the light. A note shows as its builder's words with whatever it links to; owners judge it, and the town ranks no one.
- **Fake neighbours.** One person can make several names to look like a town. A neighbour needs a yes from both sides, and a town's size never touches the count, since only masternodes vote.
- **Copycat pages.** A clone of the town could ask for a key or swap in an address. The town never asks for either, so a page that does is easy to spot.
- **Exposure.** A place could tie a masternode or a payout address to a person. Nothing is tied to a name unless that person ties it, and node counts typed on the page stay in the visitor's browser.

## What we leave out

- a ranking of holders, or any map of wealth
- points, streaks, badges and leaderboards
- custody of anyone's DASH, keys or identity
- a token of its own, or plots sold as NFTs
- staged activity, or a demo dressed as live
- advertising for any team, ours included

## How we'll know it works

The aims are suggestions for August to set.

| Measure | Now | Aim |
|---|---|---|
| Proposal owners who share their own Dash.Town page | 0 | 5 in the January round |
| Passing proposals that lose a payment to a closed window | 1 known (December 2026) | 0 |
| Votes drawn by the median proposal | 326 of 3,180 (December 16, 2026) | reported every round, with no claim about cause |
| Payouts standing in the town at their block | 0 of 2,138 | every payout, named or marked unnamed |
| Builders outside our team with a place in the town | 0 | 25 by March 31, 2027 |
| Towns formed by people outside our team | 0 | the first one, and its first joint proposal |

## Open questions

1. Who is the first person outside our team you picture walking into Dash.Town, and what do they do there? The answer sets the order of everything under Next and Later.
2. A wildcard domain, so every .dash name opens at name.dash.town.
3. Whose name the town carries, and whether it links to DashSupport.Team. The film's credit line reads "OUTLIER.SYSTEMS × MOTUS · FOR THE DASH DAO".
4. Whether and when to ask the DAO to fund the town. We suggest waiting for the January numbers.
5. The live Townhall's "Copy commands" button hands out vote commands to paste into a wallet, which rule 4 rules out. We suggest removing it and pointing owners to the Dash Masternode Tool and the governance tab in Dash Core 23.0 and later.
6. Which way to draw it: the Tree Town, the Artists' Quarter, the Night Map, or a mix.

## Sources

- The live ballot: www.dash.town/api/gov, which reads a Dash Core node through insight.dash.org, with titles from DashCentral. Read on 2026-12-16 at 19:49 UTC: 34 proposals; 2,115 masternodes and evonodes holding 3,180 votes; a passing lead of 318; a budget of 6,828.26 DASH; voting closes at block 2,590,434 (about December 17, 21:10 UTC) for superblock 2,592,096 (about December 20, 21:39 UTC). What would be paid assumes voting closed at that minute.
- The payout history: every treasury payout from the first budget payment on 2015-09-07 to superblock 2,575,480 on 2026-11-20, read from the chain through Insight and named from DashCentral's archive, measured on 2026-12-12 (`dash-town-research/payouts/REPORT.md`).
- The rules of the ballot: docs.dash.org, "Understanding Dash Governance", and Dash Core's source (`src/governance/signing.cpp` for the payment window), as gathered in DashSupport.Team's knowledge base, sections 9 and 26. Section 26 maps the DAO's stocks, flows and loops, and this vision builds on it.
- The closed window: DashCentral's record for dash-growth-marketing-budget, read on 2026-12-12 (six payments of 200 DASH, window ending 2026-12-16 at 06:29 UTC, listed as funded in the next budget), the three payouts the history above shows for it (September 21, October 21 and November 20, 2026), and dashpay/dash pull request 8154, merged on 2026-11-17.
- The meter in the front hall: Donella Meadows, "Leverage Points: Places to Intervene in a System" (1999).
- August's words: his messages of December 8, 9 and 16, 2026, and his Dash.Town film.
