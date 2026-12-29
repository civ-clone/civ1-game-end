# civ1-game-end

How a game of Civilization ends, as `core-turn-based-game` rules, following v474.05 (OpenCivOne's decompile of it).

## Endings

Each is a named rule, so a ruleset can disable or replace it. The first to apply ends the game (`endGame`), and none
applies again once it has.

- `civ1-game-end:turn/end/conquest`: one civilization is left of a game that started with others. It wins.
- `civ1-game-end:turn/end/date`: the final year has come, `2100 − 20 × level` (2100 on Chieftain, 2020 on Emperor).
- `civ1-game-end:spaceship/landed/game-over`: the first spaceship to land wins.
- `civ1-game-end:player/defeated/destroyed`: a person's civilization is destroyed, and no other person is left in the game.

A host ends the game for `retired` itself, when the player chooses to retire.

`civ1-game-end:player/defeated/respawn` brings a destroyed computer civilization back, until turn
`350 − 50 × level` (v474.05's count, from 0 at 4000 BC): a new civilization (`civ1-player`'s `addPlayer`), with a
Settlers on a site `lib/respawnSite` finds and, half the time each, the advances the human knows that another
civilization knows too. It emits `player:respawned`. While a civilization can still come back, conquest can't happen.

`civ1-game-end:turn/start/retirement-warning` emits `game:retirement-warning` once, on the first turn within 20 years of
the end. `civ1-game-end:game-over/emit` emits `game:over` with the `GameResult`. With nobody playing (every client a
computer player's), `civ1-game-end:game-over/carry-on-unattended` completes the scoring at once, so the game carries on
rather than waiting for someone to choose to keep playing. A host with a client of its own that isn't an `AIClient`
counts as someone playing.

The turn loop waits for the players only at the end of a turn. An ending part-way through one (a spaceship landing, the
last person destroyed) lets the other players finish that turn first. After the last person is destroyed nobody can keep playing,
so the game waits for good.

## Civil war

`Rules/CivilWar/civilWar.ts` is v474.05's civil war (civd `CAPTURE.C` `capunit`, `CIVWAR.C`; civ-clone/web-renderer#125),
on `base-civil-war`. `civ1-game-end:city/captured/civil-war` runs first of a capture's rules (priority 900), and only for
a conquest: a city incited, or one that went over of its own accord (`civ1-unit`'s `Revolt`), starts none. Every
`CivilWar` rule must agree:

- `civ1-game-end:civil-war/computer-player`: the loser is a computer player (and not the barbarians).
- `civ1-game-end:civil-war/capital`: the city has the Palace.
- `civ1-game-end:civil-war/cities`: the loser had more than 4 cities, the one taken included.
- `civ1-game-end:civil-war/outranks-the-person`: the loser ranks above the person playing, whoever took the city (the
  weakest person, with more than one; with none, no empire splits). The rank is `core-power`'s, with the capital's
  citizens counted as the loser's still, as v474.05's ratings are the turn's.

`CIVIL_WAR_WHOSE_RULES` names the first and last, for a rule set that decides whose empire splits another way
(`civ1-enhanced`'s `CIVIL_WAR_BY_CAPTOR`).

The rebels are an unused civilization. `lib/civilWar`'s `rebelCitiesOf` picks their cities as `civil_war` does: every
city off the capital's continent, when that leaves the rebels more than half of what the loyal side holds and no more
than it; otherwise the farthest cities from the capital, more than 1 away, until the rebels hold a third of the
citizens. They take those cities as they are, the units in them and those homed there (`base-civil-war`), and the
`Seceded` rules give them half the gold, the government, the advances and the research so far, sight of their cities,
and contact with the loser, with no treaty, so they are at war. They know no one else. Each side gets a Palace in its
most central city (`centralCity`). `player:civil-war` is emitted with the loser, the rebels and their cities.

With no civilization left for the rebels, or no city for them to take, a computer player's most central city starts
building a Palace instead, as v474.05's does, and only when the empire would otherwise have split. A city that can't
build a Palace (its player has no Masonry) is left as it is. A person's builds are left alone.

Departures from v474.05:

- It never sets the share it would give by rank (`ratio_score` is always 0), so the rebels always take a third, as here.
- Its loop for the farthest cities doesn't stop when none is left more than 1 away, and here it does.
- It can give the rebels every city the loser has left, and then removes the loser. Here the loyal side always keeps
  one, the nearest the capital.
- Its ratings are the turn's. Here the rank is read as the capital falls, with only the capital's citizens put back.
- Continents are walked in the order the game holds its land masses, not by region number.
- A unit that goes over starts afresh, as any unit that changes sides does (`civ1-unit`): v474.05's keeps its status
  and only wakes a sentry.
- Every split adds a civilization while one is unused. v474.05 needs one of its 7 slots free.

## Scoring

`lib/scoring.ts` has the numbers: the end year, the conquest bonus (`400 + 2 × (550 − turn) + 100 × opponents`, which
replaces the Civilization Score when it's higher), the rating (`⌊score × (level + 1) / 50⌋`%) and the famous leader a
rating exceeds. `conquestBonusFor(player, …)` gives the bonus a player has scored, if they conquered the world.

## Shared with other rulesets

The mechanisms are in `base-game-end`, numbered here: the conquest test and its bonus (`lib/conquest`), the last year and
the warning before it (`lib/year`), the numbers that move with the level (`lib/byLevel`) and what a civilization coming
back inherits (`lib/inheritedAdvances`, re-exported from its old path). `lib/respawnSite` and the respawn rule itself
stay here: the site search is v474.05's, on Civ1's terrains and distances, and the rule adds the player with
`civ1-player` and holds off `civ1-science`'s starting advances.
