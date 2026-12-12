# The Hollow Road and the answering light

**Chapter I · GM reference · contains discoveries and endings**

A bell rings three times in the mist. A branch cracks behind the traveler. The road to the right leads across an old bridge toward a ruined fortress. All travelers hear the same opening. The obvious way to the fortress runs through Gorren’s toll. The patient traveler can follow the current under the road instead.

The original nine locations, characters, objects and beacon choices come from the v0.9.7 game. No earlier complete World Bible was available in the repository. New writing in this chapter includes a tenth site called the Bellrace, the signal bargain, Mara’s rope, the repair bargain, the underwater current, and the traditions below. The map draws the road looking north for orientation. Distances on it are illustrative.

## Field evidence added in v0.10.0

Only after the deer departs can the traveler follow its split hoofprints with their eyes. The separate uphill bootprints hold rain only in their heels. Fresh edges suggest recent passage but give no identity or distance. The smell of pitch carries uphill from camp. Fried onions give way to a faint trace on the empty pot after the meal.

The reeds and foam lean toward the chapel. A hollow gulp beneath the altar invites a deeper probe. Surface observations, including a skim with the tip of a branch, leave the full sounding and Bellrace discovery unearned. Mara and Gorren remember a second showing of the same bowl. Its contents belong in the bowl until pocketed. Gorren takes the full toll in one payment.

## Geography and discoveries

Every path in this table works in both directions. The bridge and the Bellrace are independent approaches to the keep. Both lead to the same stair. Returning does not consume a second toll or key.

| Site | Connected sites | What a careful traveler can establish |
| --- | --- | --- |
| Hollow Road | Valley, bridge, Thornwood | Listening leaves the snap unexplained. Looking toward its source reveals the ivy-antlered deer. It slips away once. |
| Bell-Mist Valley | Road, chapel | A close look through the reeds reveals the bowl. The bowl can travel with its remaining crowns. Only pocketed coins enter the purse. A plain search collects the remainder while the bowl is in the reeds. |
| Sunken Chapel | Valley, Bellrace after discovery | The bell has no visible rope. The open reliquary holds one silver charm. A branch meets a current beneath the collapsed altar. |
| Thornwood | Road, camp, tower | Smoke leads downhill to camp and tracks climb to Starwatch. One straight branch lies along the trail. |
| Hunter’s Camp | Thornwood | Mara keeps her own charts. She can share a copy, a meal and, after an introduction, one coil of hemp. |
| Starwatch Tower | Thornwood | The brass chart gives the alignment. Lighting the signal earns an answering flash from the keep. Reading and lighting are separate acts. |
| Broken Bridge | Road, keep | A missing side wall exposes the ravine. Gorren watches the east landing. Inspection reveals the brake’s condition. |
| Bellrace | Chapel, keep | A carved mark on the masonry shows which way to turn the bronze wheel. The iron grate guards the exit to the keep. |
| Ashen Keep | Bridge, vault, Bellrace through the grate | A message marks the throne. The charm opens the hatch. Forcing it costs up to three health. Opening it alone leaves the traveler upstairs. |
| Moon Vault | Keep | The wall explains the three rings. The pool reaches deeper than a branch can sound. One decision fixes the beacon’s fate. |

## Whose account to trust

Mara saw the keep’s windows light when the bell began ringing. She says the keep stood empty for a century and believes the third moon is a lock. She cannot identify who sent the answering light. Her questions are quiet and precise. Her clearing is the only inhabited settlement on the woodland path in this chapter.

Gorren is an ogre who prefers a short bargain to a long explanation. A good story will do in place of three crowns. He trusts Mara’s mark and remembers what happened at his crossing. He has no automatic knowledge of a conversation at camp. A player’s report enters the ledger as testimony with its actual audience.

**New traditions.** Hunters make spare charts for travelers. River families once answered the last bell with silver. Wardens in the keep once watched Starwatch for light. Riverfolk say a drowned bell keeper still counts the offerings. That last story is an unverified rumor. None of these traditions identifies the owner of the bowl, proves the existence of a ghost or adds a secret road. These are authoring notes for future encounters.

## Bargains and progression

- **The answering light.** Meet Mara, promise her a signal, light the lantern, and return. Mara can mark the charcoal map. Show it to Gorren to earn passage without spending crowns. An unmarked map or an unsupported claim cannot substitute for evidence. Withdrawing the promise costs Mara’s trust.
- **The crossing.** Warn Gorren, put the slab safely down, repair the brake and ask for the toll to be forgiven. A sturdy branch spent on equipment is unavailable for repair. Mara has one coil of rope for a traveler she knows and trusts. A waiver, a payment and evasion leave different records.
- **The bowl (v0.9.9).** Rubbing mud from its rim reveals two figures sounding water by reeds and an arch. This is a clue. It grants neither a branch nor knowledge of an entrance. Mara can explain the marks and remembers the bowl. Gorren will look at it without collecting a toll.
- **The current.** Sound the valley water or the reeds and the flooded chapel with a carried branch. The two findings together reveal a way into the Bellrace beneath the chapel. Study the masonry, then turn the wheel clockwise to raise the grate. Turning it the other way costs an attempt and leaves the gate shut. Passage by water leaves Gorren’s toll unresolved. The vault still has its own lock.
- **Skills and resources.** Progress comes from knowledge, preparations and relationships. The map charts three landmarks. The map lesson, the tower chart or the inscription can supply the alignment. Dried rations restore up to five health and Mara’s sole serving restores up to eight. The charm opens a particular lock and focuses the aligned beacon. No general spellcasting follows. The character panel counts wayfinding, studying the alignment, reading the current and repairing the hoist. Every two lessons add a displayed level. This grants no extra health or equipment.

## Endings

| Choice | Requirement in the undecided vault | Consequence |
| --- | --- | --- |
| Restore | Carried charm and learned alignment | The pool clears, the bell is silent, dawn returns and the traveler keeps the charm. |
| Seal | Close the rings | The tremor stops and the bell is silent. The power remains sealed. |
| Claim | Take the power | The vault goes dark, one shard enters the pack and the bell carries across the land. |

An earned bridge favor changes the closing reflection. Exploration can continue after the decision. Showing the shard to a witness can change what that witness says later.

## Runtime boundary

[world-bible.js](../world-bible.js) is the data reference. Scoped IDs identify the location, object or person. A carried form has its own ID and provenance. The saved inventory establishes actual ownership. Discovery records and soundings contain GM information. The action rules release findings individually. Imported player text, generated prose and rumors cannot change the map.

The map reads `publicRegion(state)`. It distinguishes visited sites, visible destinations and landmarks known only from a chart. The distant keep is visible from the fork. Gorren’s obstruction appears after a visit to the bridge. A chart reveals neither the lower stair nor the Bellrace. The chapel entrance appears after the two soundings. Reaching the waterway reveals the barred exit. Opening it makes the route usable from either side. `regionalObject(state,id)` resolves current quantities, ownership, condition and allowed attempts. `knownExits` filters physical routes by discovery. `routeStatus` describes a directed path. `validateBible()` checks the graph, gates, references, ownership and selected contradictions. Run `node --test tests/atlas.test.mjs` to exercise those checks and the campaign projections.
