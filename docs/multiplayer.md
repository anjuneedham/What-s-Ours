# Playing alone and playing together

> **Owner's decisions, 26 December 2026.** Two-player co-op **stays in *Denny & Neander***; the owner believes it can be the game's hook. Solo launches first, for ages 13 and up. Co-op stays friends-only, with no chat and no strangers.

Researched and tested 26 December 2026. Prices and store rules change: check them again before spending or publishing.

## Short version

- **Alone, the game is in good shape.** The biggest gaps were saves and settings. Three save slots, a backup code, a difficulty setting and a "no shaking" setting are now built.
- **Together, the right shape is two friends, one story:** one is Denny, the other is Neander. We tested that idea instead of assuming it. It works. Its one real weakness was that Neander's player only watched in chapter 1 and in parts of 2, 7 and 16. He now has his own part there.
- **A working version exists**, switched off unless you ask for it. It runs between two windows on one computer, or two devices on the same Wi-Fi. It needs no server, no accounts and no money.
- **Friends in different houses** need a small meeting-point server. For a few thousand pairs a day, expect **$0 to $5 a month**.
- **No chat, no strangers, no accounts.** Players talk with the words Denny and Neander invented, and by pointing. That suits the story, and it avoids most of the safety and legal work that comes with young players.
- **Recommendation:** launch the single-player game first. Try co-op with friends on one Wi-Fi. Pay for a server only if they ask to play again.

## 1. Playing alone

**Solid already:** saves itself as you go; old saves load; chapter select; pause (the wall); sound on or off; lighter picture for slow phones, chosen automatically; touch and keyboard; works offline; the companion follows, fights, and gets back up without you.

**Missing, most useful first:**

| | What | State |
| --- | --- | --- |
| 1 | **More than one save.** One save meant a brother or sister wiped yours. | Built: three |
| 2 | **Not losing progress** with a lost phone or cleared browser. | Built: a backup code to copy somewhere safe. The Android project is also already set to use Google's own [device backup](https://developer.android.com/identity/data/autobackup), free up to 25 MB; needs checking on a real phone. |
| 3 | **Difficulty.** | Built: gentle, as made, hard. Changes how much hits hurt and how fast hunger and cold bite. |
| 4 | **Comfort: no camera shake.** | Built |
| 5 | **Reading and hearing:** larger text; a sign on screen for sounds that matter, such as a growl behind you. | To do |
| 6 | **Hands:** change the keys; tap instead of hold; look speed; left-handed touch layout; game controller. | To do |
| 7 | **Telling the companion what to do.** "Wait" and "go for that one" using their own words. The co-op word buttons already do the player's half of this. | To do |
| 8 | **Separate music and effects volume.** | To do, with the music work |
| 9 | **Saves that follow you between devices.** Google's [Saved Games](https://developer.android.com/games/pgs/savedgames) is free, 3 MB a save, but needs a Google sign-in. | Later, if asked for |

## 2. The ways to play together

| | Fun | Fits the story | Work | Running cost | Risk |
| --- | --- | --- | --- | --- | --- |
| **Shared screen, one device** | High in a room | Good | Medium | None | High on phones: two views mean drawing everything twice, and there is no room for two pairs of thumbs. Fair on a computer with controllers, which the game does not support yet. |
| **Two-player story, two devices** | **Highest** | **Best** | Large; the hard part is built | None on Wi-Fi, small online | Medium: needs upkeep whenever chapters change |
| **Hunts only** | Good, short | Fair: loses the friendship | Small, now that the story version works | Same | Low |
| **Leaving marks for others** (handprints, stones on a cairn, a spear left standing) | Quiet, lovely | Very good: people really did leave marks | Small to medium | About $0 to $5 | Low if marks come from a fixed list |

**Is co-op the natural fit?** Mostly yes. We had two test players go through all 30 chapters of the new story. The second player was in control for about 70% of the time. Both were watching a scene for 12%, and the second player was only following Denny for 13%, half of it in chapter 1. The story led Neander by the hand for the rest. (That was before Neander's player had his own parts; the full count has not been taken again.) Walking takes up most of this game, and walking is better with somebody.

**What co-op costs the story:** the computer's Neander is quiet and careful; a friend may run in circles while he is meant to be grieving. So scenes take hold of both characters, and the story keeps Denny's pace. Playing alone should stay the main way to meet it. Two people also have to find the same hours, and few pairs will finish. Good short sessions matter more than a perfect ending.

## 3. What it takes

**Who decides.** Denny's device runs the real game. Neander's device sends what the player does and shows what comes back. Two devices cannot each work it out alone, because the animals use chance and would soon disagree.

**What the game took for granted.** One player, one camera, one save, one hunger and warmth, scenes that freeze everything, and a story that only checks where "me" stands. The co-op layer handles each of these from outside, without rewriting the game.

| Question | How it works now |
| --- | --- |
| Delay | Neander moves at once on his own screen and is quietly corrected. Throws count where the thrower saw the animal. |
| Lost messages | Movement is repeated; important things are resent until they arrive. |
| Someone drops out | After three seconds the computer takes over Neander. He is handed back when the friend returns, even after a reload. |
| Scenes | Both see them. Skipping needs both. |
| Choices | The big ones belong to both (see section 4). Two stay Denny's own secret: the lost tooth, and the ash in chapter 23. |
| New words | Denny's player picks. Neander's can show which one he likes. |
| His own part | While the story is with Denny alone, Neander has his own goals and his own bag in the same world. Nothing he gathers there counts for Denny. If he leaves, her chapter carries on. |
| Marks, tracks and clues | Things the story leaves on the ground appear on both screens. |
| Knocked down | Either can help the other up. Both down means trying again. |
| Pause | Denny's player pauses for both. |
| Saves | Only Denny's device saves. |

**Server.** None for two windows or one Wi-Fi. For play between houses there are two parts: a *meeting point*, where two people type the same short code, and a *relay*, for the pairs whose networks will not let them connect directly. Published measurements put that at roughly [15 to 30%](https://webrtchacks.com/usage-stats/), with [22%](https://medium.com/@fippo/67b185e49765) a common figure.

**Accounts.** None needed. A room code that expires is enough.

### Monthly cost

We measured about 17 kB a second each way; allowing for overhead, about 160 MB for each hour a pair plays.

| | Cost a month | Based on |
| --- | --- | --- |
| Same Wi-Fi | $0 | |
| Meeting point (Cloudflare) | $0, or $5 past the free limit of 100,000 requests a day | [prices, updated 23 Dec 2026](https://developers.cloudflare.com/durable-objects/platform/pricing) |
| Relay (Cloudflare) | $0 for the first 1,000 GB, then $0.05 a GB. If 22% of pairs need it, that is very roughly 28,000 hours of paired play free. | [prices, updated 18 Dec 2026](https://developers.cloudflare.com/realtime/turn/faq/) |
| Everything through one server instead | About $5 for 1,000 pair-hours, about $70 for 10,000 | our sum from the same prices |
| Own small server | About €4 to €6; reports of the price and availability [disagree](https://www.bitdoze.com/hetzner-cloud-cost-optimized-plans/) | third-party pages, 2026 |
| A ready-made game service (Photon) | Free to 100 players at once, then about $95 to $125 | [third-party page, Oct 2026](https://toolradar.com/tools/photon-engine/pricing) |

Photon would also mean rewriting much of this. We do not need it.

### Play Store

- A developer account costs [$25 once, and you must be 18](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en).
- New personal accounts must first run a [closed test: at least 12 people for 14 days in a row](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en). Those people are also ideal co-op testers.
- You must name the ages you are aiming at. If that includes children, the [Families policy](https://support.google.com/googleplay/android-developer/answer/9893335?hl=en) applies. For social features it asks for safety reminders and adult controls, and it bars apps built around chatting with strangers from targeting children. A [July 2026 update](https://support.google.com/googleplay/android-developer/blog/450828050/policy-updates-announced-july-15-2026) tightened the rules on anonymous chat.
- The [Data safety form and a privacy policy](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en) are required even if you collect nothing. Playing alone, nothing leaves the device. An online server would see internet addresses, so the answers must be looked at again before it opens.
- Anything players make that others can see brings [reporting, blocking and moderation duties](https://support.google.com/googleplay/android-developer/answer/9876937?hl=en). Free text and drawings would. A fixed list of words and marks is much safer, but whether it counts is Google's call.
- When the app moves up to Android 17, same-Wi-Fi play needs a [permission question](https://developer.android.com/privacy-and-security/local-network-permission) on the phone.

### Young players

The leads are minors, 14 to 17, so expect players that age and younger. The fixed rules for the story apply to co-op as well: friendship only, modest dress, no gore. **We recommend no typing, no voice, no names, no friend lists, no matching with strangers, no adverts and no tracking.** Friends swap a code in person or in an app they already use.

**Questions for a lawyer, not for us:**

1. Is the game "directed to children" under the US children's privacy law (COPPA)? Its [updated rule](https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule) had a compliance date of 22 April 2026. The [regulator's guide](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions) counts an internet address as personal information, with an exception for simply running the service.
2. What do the UK Children's Code and European privacy law ask of an online version? The UK regulator is [looking at mobile games now](https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2025/12/children-s-online-privacy-in-mobile-games-under-spotlight).
3. Do US state laws on app stores and age apply? They are changing, and [reports conflict](https://qawerk.com/blog/google-play-age-verification-usa-state-laws/). Google offers an [age signal for apps](https://developer.android.com/google/play/age-signals/overview), still in beta.
4. Who writes the privacy policy, and which company or person stands behind it?

## 4. The working version

**Two windows, one computer.** Open the game with `?coop` at the end of the address, in two windows of the same browser. Choose "I am Denny" in one and "I am Neander" in the other. Then start in Denny's window. Keep both in view if you can.

**Two devices, one Wi-Fi.** Open it the same way on both and use the second pair of buttons. Each player gives the other one code of about 120 letters. The code is only for joining, but it can include the device's address on your home network, so give it only to the person you are playing with. This has been tested between two pages on one machine, **not yet between two real phones**.

**It does:** walking, jumping, rolling, crouching, aiming, throwing, jabbing, sprinting and swimming as Neander; shared animals, health, food, water, fires and goals; rafts that carry both; scenes, new words, helping each other up; all 30 chapters, with their choices and clues, and the places on the long road.

**Neander's own parts.** The people and events are invented for this game, like the rest of the story.

| Chapter | While Denny is... | Neander's player... |
| --- | --- | --- |
| 1 | alone in the cave | spends the same day and night with his family: wood, his sister's carved tooth, a hunt, counting everyone, keeping the fire. He sees one light on the hill. |
| 2 | watching his people pass | goes back to look for the tooth. What he finds depends on what Denny did with it. |
| 7 | searching the snow | breaks the ice for a fish, loses his way and falls. Then his answers to her calls are what guide her. |
| 16 | out for willow bark | keeps the fire with hurt ribs, mends her spear, and drives a hyena from the door. |
| 23 | deciding whether to tell him | cuts the horn loose, and is not shown her secret. |

**Settling a choice.** Each player puts a hand on an answer, or points at it. If they agree, it is done. If not, one can go over to the other's answer, or both hold an arm out: whoever lets it drop gives way. If neither does, it goes to the one who gave way last time. Nobody can block the other: if one does nothing for ten seconds, the other can hold an arm out and settle it alone.

**Things that take two.**

- **Drive and wait:** Denny's player drives the herd. Neander's goes to the place she pointed at, lies down, and makes the throw himself.
- **The raft:** Denny steers, Neander has the pole. Without him it moves at under a third of the speed.
- **The torch:** after dark, throwing is unsteady unless the other one stands close with a light.
- **Heavy trunks:** each takes an end, and they walk side by side to a fire or to the water. Worth 12 wood. Only there when two are playing.

**What you meet on the way.** People on the road, their questions, injuries, planned hunts, grass fires and the wind are the same for both. Either player can walk up and settle something. When a stranger wants an answer in hands, Neander's player shows which one he would give, and Denny gives it.

**The people.** Everybody comes from the one register, so both players see the same person with the same body and the same thing in their hand, once. The settlement stands in the same place with the same stores. Only Denny's player can join in its work so far.

**It does not:** have a button in the Android app yet, so for now it is for browsers; connect different houses; let players swap characters; keep progress on Neander's device; carry on if Denny's player leaves.

**On the water,** either player can drink for both, build the raft, get on and step ashore, but Denny steers and Neander pushes. Each player has their own breath. If Neander's player swims until it runs out, he slows down but is not hurt, as Denny would be.

**When chapters change,** the two-player test must be run again. A new kind of thing on screen has to be added to what is sent.

## 5. Steps, and what decides each one

1. **Now:** single-player launch work. Finish the reading and hands items above.
2. **Same-Wi-Fi co-op with people you know.** Two real phones, then the 12 testers. *Go on if pairs ask to play a second time.*
3. **Give Neander a chapter 1.** Built, for two players. It could also become a chapter for one player later.
4. **Room codes between houses.** Legal answers first, then the $0 to $5 server.
5. **Marks left for others,** from a fixed list. Can come before step 4 if co-op proves less popular.

## 6. Only you can decide

**Decided:** ages 13 and up; alone first; friends only; both players share the big choices; Neander's player gets his own opening, and will keep a copy of the progress (still to build).

**Still open:**

1. **Will you pay for a lawyer's hour, and about $5 a month,** if online play goes ahead?

## 7. Where the work stopped, for whoever picks it up

Paused in December 2026, because solo launches first. Everything in section 4 is on main, behind `?coop`.

**How it works.** Denny's game decides everything (`src/net/host.ts`); Neander's draws what it is told (`guest.ts`). `pack.ts` says what is sent and cleans what arrives, `roads.ts` covers the road and the settlement, `props.ts` things on the ground, `own.ts` Neander's own parts, `council.ts` shared choices, `two.ts` things that take two. Neander's game must never create people or places by itself. Raise `PROTOCOL` in `link.ts` when messages change.

**Not finished, on the local branch `coop-later-5-6`.** It type-checks. Do not merge it before the checks below.

1. **Neander's copy.** `keep.ts` (`remember`, `onward`) stores a copy under `denny-neander-with`. When Denny has left, it offers to go on alone in an empty save. *Never run.* Check: leave, go on, his own three saves untouched, all three full, old saves still load.
2. **Joining in the app.** Eight letters over plain sockets: `Near.java`, `NearPlugin.java`, `Near` in `transport.ts`, screens in `coop.ts`. Seven taps on the title show the button (`door`). The socket part passes `scripts/NearTest.java` on a computer. *Never run:* the screens, the plugin inside the app, an Android build, two real phones. Messages are not encrypted, so somebody on the same Wi-Fi could read them; they hold only the game.

**Also left:** play the end of the tooth search, counting the family and sharing the meat with a slowed test player, because the quick one skips them; let Neander join in at the settlement; the voice in the western gap turns only Denny round, so Neander's player hears nothing of his own there; count draw calls in co-op away from the settlement.

**Tests.** `node scripts/coop_test.cjs <name> <address>`, one at a time, against a page from `npm run build:single` served on this machine. Names: `hunt bad drop wifi road choice story own two leave met folk drive`. `choice` needs the development server. `drive <address> 8` repeats the shared hunt and prints how often it ends with a deer.
