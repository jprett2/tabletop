# Rules interpretations

Where the rulebook is silent or ambiguous, the implementation makes the choices below. Each names the specs that hold it. `src/model/rules.spec.ts` walks the rules section by section, checking that each section has its rule method.

## Title

- **Credit.** Designer John Bohrer, publisher Winsome Games, 2018 (BoardGameGeek 253319). `src/definition/info.spec.ts`.
- **Map data.** The cities, track links and home cities are data in code, referred to by stable ids. The current data is provisional and will be replaced by the printed board's. `src/maps/map.spec.ts`.
- **Everything is public.** Cash, shares, treasuries and the board are open to every player, so the game registers no hidden information. `src/model/rules.spec.ts`, `src/definition/definition.spec.ts`.

## Setup

- **Who starts the initial auctions.** The start player is drawn at random when the game is set up, as the first seat of the shuffled seat order, and kept as a fact of the game; with assigned starting positions it is the player in the first position. They open the SP's auction. `src/definition/setup.spec.ts`, `src/definition/competition.spec.ts`, `src/model/rules.spec.ts`.
- **The bank is unlimited.** Income, building costs and dividends come from or go to a bank that never runs out, so the game keeps no bank. `src/model/rules.spec.ts`.

## Auctions

- **Bidding.** Bids are whole dollars, no more than the bidder's cash. Bidding goes clockwise in seat order from the opener, and each bid beats the last by at least $1. A pass is final. A player who cannot afford the next bid is passed out automatically, so nobody waits on a forced pass. The winner pays the bid into the railroad's treasury. `src/model/shares.spec.ts`, `src/definition/openAuctions.spec.ts`, `src/model/rules.spec.ts`.
- **The opener must open.** In an initial auction and in Offer Stock the opener bids first and may not pass; the opening bid may be $0, so the share always sells. `src/model/shares.spec.ts`, `src/definition/openAuctions.spec.ts`, `src/model/rules.spec.ts`.
- **Presidency.** Whenever a player gains a share, they become President if they now hold strictly more shares of that railroad than its President, swapping one ordinary share for the President's share. The President's share counts as one share, and a tie keeps the President. `src/model/shares.spec.ts`, `src/definition/openAuctions.spec.ts`, `src/model/rules.spec.ts`.

## The operation

- **Steps in order, each at most once.** A railroad's President may Offer Stock, then Build/Buy, then Pay Dividends, each at most once and in that order; any of them may be skipped. The railroads operate once each a round, in Railroad Order, each in its President's turn, so a player presiding over several railroads operates each in turn; the Bull Market follows the GH&H. `src/definition/offerStock.spec.ts`, `src/definition/payDividends.spec.ts`, `src/definition/turnFlow.spec.ts`, `src/model/rules.spec.ts`.
- **Offer Stock offers one share.** One unsold share of the operating railroad goes to auction, opened by its President; a railroad with no unsold share has nothing to offer. `src/definition/offerStock.spec.ts`.
- **A new President carries on.** If Offer Stock moves the Presidency, the new President takes the rest of that railroad's operation, in a turn of their own. `src/definition/offerStock.spec.ts`, `src/definition/turnFlow.spec.ts`.

## Track

- **Each railroad has fifteen track cubes.** Of its sixteen cubes, one marks its income and is never placed on a link. A cube a railroad gets back when it sells a link can be placed again. `src/model/network.spec.ts`, `src/model/shares.spec.ts`, `src/definition/buyTrack.spec.ts`.
- **What a railroad reaches.** A railroad reaches its home city from setup, even before it has a link, and every city at either end of its links. Its home city counts toward that city's railroad count for every other railroad, and every link it builds or buys must touch a city it reaches. `src/model/network.spec.ts`, `src/definition/buildTrack.spec.ts`, `src/model/rules.spec.ts`.
- **Building costs $5 from the railroad's treasury.** A railroad with less than $5 in its treasury, or with no track cube left, cannot build. `src/model/network.spec.ts`, `src/definition/buildTrack.spec.ts`, `src/model/rules.spec.ts`.
- **Build and buy limits.** In one operation a railroad builds up to three links and buys up to three, counted apart, in any order. Each link is its own action, and the President ends Build/Buy with Done; it ends without asking once nothing more can be built or bought. `src/definition/buildTrack.spec.ts`, `src/definition/buyTrack.spec.ts`, `src/model/rules.spec.ts`.
- **The buy price.** A link is bought for any whole-dollar price from $0 up to the buyer's treasury, paid into the seller's treasury. The buyer's cube replaces the seller's, which goes back to the seller, and the buyer needs a track cube to place. `src/definition/buyTrack.spec.ts`.
- **How a sale is agreed.** The buyer's President offers a price for a link. The seller's President, answering out of the buyer's turn, accepts, declines or counters with a new price; a counter goes back to the buyer's President, who accepts, counters or withdraws, and so on until one side accepts or gives up. A declined or withdrawn offer uses none of the three buys. Neither side can undo past the other side's answer. `src/definition/buyTrack.spec.ts`, `src/definition/turnFlow.spec.ts`.
- **One President on both sides.** When one player is President of both railroads, the offer makes the sale at once, at any price the buyer can pay. `src/definition/buyTrack.spec.ts`.
- **The free first link leaves the home city.** Right after its initial auction a railroad builds one link out of its home city, chosen by its new President, at no cost; it uses one track cube. When only one home link is free it is built without asking, and when none is free the railroad builds nothing. The President of the railroad just auctioned opens the next railroad's auction. `src/model/network.spec.ts` (the home links), `src/definition/initialAuctions.spec.ts` (the build), `src/model/rules.spec.ts`.
- **A sale must leave the seller connected.** After a link is sold, every link the seller still owns must connect to its home city through its own links. A railroad may sell its last link. A link whose sale would break this cannot be bought. `src/model/network.spec.ts`, `src/definition/buyTrack.spec.ts`, `src/model/rules.spec.ts`.

## Income

- **Income follows the rule, not the Build/Buy example.** Every city pays each railroad that reaches it $3, $2 or $1 by how many railroads reach it, and a railroad's income is the sum over the cities it reaches. Income is worked out from the board after every change, for every railroad. In the rulebook's Build/Buy example the MKT ends on $14, not the $13 printed: when it buys McAlester–Sherman, McAlester goes back to paying it $3. `src/model/network.spec.ts`, `src/definition/buyTrack.spec.ts` (the same example played through, with Paris for Sherman on the current map), `src/model/rules.spec.ts`.
- **No income cap.** A railroad's income has no maximum. `src/model/rules.spec.ts`.

## Dividends

- **Income is collected only by paying dividends.** Paying dividends first moves the railroad's income from the bank into its treasury; a railroad that skips Pay Dividends collects nothing that round. `src/definition/payDividends.spec.ts`.
- **Only players' shares are paid.** Unsold shares earn nothing; their part stays in the treasury. `src/model/shares.spec.ts`, `src/definition/payDividends.spec.ts`, `src/model/rules.spec.ts`.
- **The dividend amount.** The President chooses a whole dollar amount per share, from $0 up to the treasury, with this round's income added, divided by the shares players hold, rounded down. `src/model/shares.spec.ts`, `src/definition/payDividends.spec.ts`, `src/model/rules.spec.ts`.

## Bull Market

- **The Bull Market card.** After the GH&H operates, the poorest player takes the card. In the first Bull Market a tie goes to the tied player presiding over the earliest railroad in Railroad Order or, when none of them presides over a railroad, to the tied player nearest clockwise from the start player, the start player first. In a later Bull Market a tie goes to the tied player nearest clockwise from the holder's left; the holder keeps the card only when no other player is as poor. `src/definition/bullMarket.spec.ts`, `src/model/rules.spec.ts`.
- **Bull Market offers.** Starting with the card holder and going clockwise, each player in their own turn once offers one unsold share of any railroad, not only one they preside over, or passes. Once no railroad has an unsold share, nothing more is offered. `src/definition/bullMarket.spec.ts`, `src/definition/turnFlow.spec.ts`, `src/model/rules.spec.ts`.
- **Bull Market auctions.** An offered share goes once around, from the offerer's left with the offerer last: each player bids once or passes, each bid above the last, $0 allowed, and the highest bid wins. A player who cannot afford the next bid is passed out. The presidency check follows the sale. `src/definition/bullMarket.spec.ts`.
- **A Bull Market share nobody bids on.** The offerer may pass too; when nobody bids, the share stays unsold. `src/definition/bullMarket.spec.ts`.

## The end

- **End conditions are checked only after the Bull Market.** The game ends then if some railroad has placed all fifteen of its track cubes, or if players hold all thirty shares. A railroad that sold a link back before the check, and so has a cube left, no longer meets the first condition. Otherwise a new round starts with the SP. `src/model/shares.spec.ts`, `src/definition/endOfRound.spec.ts`, `src/definition/playthrough.spec.ts`, `src/model/rules.spec.ts`.
- **Most cash wins; final ties.** Each player scores their cash; shares are worth nothing. Among players tied on the most cash, the Bull Market card holder wins if tied; otherwise the tied player nearest clockwise from the holder wins. Nobody shares a win. `src/definition/endOfRound.spec.ts`, `src/definition/playthrough.spec.ts`, `src/model/rules.spec.ts`.
