# Texas & Pacific rulings

The decisions taken where the printed rules are silent or leave a gap, as implemented. This file records decisions only; it does not restate the rules. Each ruling names the tests that hold it.

## Setup

- **The game seats 2 to 6 players, each starting with $120 shared between them:** $60, $40, $30, $24 or $20. Tests: `components/rules.spec.ts` "give each player $60, $40, $30, $24 or $20 for 2 to 6 players", "have no setup for 1 or 7 players"; `definition/info.spec.ts` "seats two to six players and defaults to four (rulings: players and starting cash)"; `definition/setup.spec.ts` "gives each player $60 and no Ranch marker" through "gives each player $20 and no Ranch marker".
- **The first bidder of the GH&H auction is drawn at setup and kept in the game state.** The rules choose that player at random; the draw comes from the game's random stream, so a replay draws the same player. Tests: `definition/setup.spec.ts` "stores the drawn first bidder, who opens the GH&H auction (rulings: the first bidder)", "is drawn from the game’s random stream: the same for a seed, not always the first seat".
- **The map is read from the printed board.** The rules give no hex data, so each hex's kind and value are taken from the board picture and kept as data. Three readings are worth a check on a printed board: the ranch at column 1, row 2 is drawn paler than the rest and counts as a ranch; the hex between Laredo and Corpus Christi is a full, ordinary hex; Dallas is an ordinary city worth 2. Tests: `components/map.spec.ts` "has as many hexes of each kind as the printed board", "has 22 ranch hexes where the board prints them, the paler one at column 1, row 2 among them", "makes the hex between Laredo and Corpus Christi a full, ordinary hex", "makes Dallas, where the T&P starts, an ordinary city worth 2, not a start city".
- **The Decision tracks take 3, 4 and 5 moves to End** for Stock, Ranch and Track, as the board's boxes show. Tests: `components/rules.spec.ts` "take 3, 4 and 5 moves to reach End (rulings: Decision track lengths)".

## Money

- **The bank never runs out.** The money in the box is finite, but no rule covers the bank running dry, so the game keeps no bank balance. Tests: `model/state.spec.ts` "has no bank balance that could run out (rulings: the bank is unlimited)".
- **A minimum bid is the income divided by one more than the certificates sold, rounded up; a dividend is the income divided by the certificates sold, rounded up.** Only certificates held by players count as sold. A railroad with none sold asks its income and pays no dividend. Tests: `model/economy.spec.ts` "is the income divided by one more than the certificates sold, rounded up: $5 for the Katy at 14 with 2 sold", "is the income for a railroad with no certificate sold: $3 for the GH&H’s initial auction", "is the income divided by the certificates sold, rounded up: $6 for the Katy at 16 with 3 sold", "is nothing for a railroad with no certificate sold".
- **The T&P's first certificate asks at least $2**, its income when it opens; the rules give no minimum for that auction, so it follows every other. Tests: `model/economy.spec.ts` "is $2 for the T&P’s first certificate when it opens (rulings: the T&P opening auction)".

## Share auctions

- **Bids are whole dollars, each above the last and at least the minimum. A player who cannot afford the next legal bid is passed out at once.** Tests: `model/economy.spec.ts` "is the minimum before any bid, then a dollar over the high bid", "passes out a bidder who cannot afford it".
- **Stock is offered only when the player can open an auction.** The chooser must make the first bid, at least the minimum, so Stock is available only while some offerable certificate's minimum is within the player's cash; Ranch and Track are always available while their markers are not in End, even when they can do nothing. Tests: `model/economy.spec.ts` "offer Stock only when the player can afford some offerable certificate’s minimum", "leave out Stock when no certificate is left to offer", "always offer Ranch and Track while their markers are not in End, even with no money".
- **Stock may offer any railroad's unsold certificate**, whether or not the chooser holds that railroad, a railroad gone West included; the T&P's only once it has opened. Tests: `model/economy.spec.ts` "are any railroad’s unsold certificates, the T&P’s only once it has opened", "leave out a railroad whose certificates are all sold", "include a railroad gone West".

## Track

- **A railroad builds every cube but two:** its start-city cube and its income marker come from the same supply but are never built, so the buildable track is GH&H 12, Katy 16, MP 18, SP 20 and T&P 14. A railroad gone West has none left. Tests: `components/rules.spec.ts` "build 12, 16, 18, 20 and 14 track: the start cube and the income marker are never built (rulings: buildable track)"; `model/network.spec.ts` "are the buildable track less what has been built: the start cube is never built", "are none once the railroad has gone West"; `model/expansion.spec.ts` "needs a cube left to build".
- **New track connects only through the railroad's own cubes**, and a railroad never puts a second cube in a hex it already holds. Tests: `model/expansion.spec.ts` "is next to a hex already holding its own cube", "never puts a second cube in a hex the railroad already holds".
- **Galveston, Wichita, Little Rock and New Orleans are barred to every railroad but their own**, the T&P included. Tests: `model/expansion.spec.ts` "bars Galveston, Wichita, Little Rock and New Orleans to every railroad but their own, the T&P included".
- **Dallas is open to every railroad, before and after the T&P opens.** It is the T&P's starting hex but not a start city: a railroad there gains its 2, the T&P's opening cube joins any railroads already there, and a later entry costs by every railroad present. Tests: `components/rules.spec.ts` "hold each start city for its own railroad; Dallas is no start city (rulings: Dallas is open)"; `model/expansion.spec.ts` "never bars Dallas: the Katy enters it before the T&P opens and gains 2", "lets the T&P’s opening cube join the Katy in Dallas, and a later entry costs by both".

## Income

- **Income comes from the track:** the start income, each city's printed value, and 1 for each ranch hex held whether or not its Ranch marker is still there; plain and gray hexes add nothing. The T&P's start income is Dallas's 2. Tests: `model/network.spec.ts` "rises by 2 when the Katy enters Oklahoma City", "rises by 1 for a ranch hex, whether or not its Ranch marker is still there", "gains nothing for a plain or gray West hex, and a West city its printed value", "opens the T&P at $2, Dallas’s value" (rulings: income from track).

## Ranches

- **A ranch may be taken wherever any railroad has a cube**, a railroad gone West included; the taker need hold none of its certificates. Tests: `model/economy.spec.ts` "are the ranch hexes still holding a marker where any railroad has a cube", "include a ranch hex where only a railroad gone West has a cube".
