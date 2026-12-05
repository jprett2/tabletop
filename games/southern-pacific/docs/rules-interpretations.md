# Rules interpretations

Where the rulebook is silent or ambiguous, the implementation makes the choices below. Each names the spec that holds it.

## Track

- **Each railroad has fifteen track cubes.** Of its sixteen cubes, one marks its income and is never placed on a link. A cube a railroad gets back when it sells a link can be placed again. `src/model/ruleTables.spec.ts`.
- **What a railroad reaches.** A railroad reaches its home city from setup, even before it has a link, and every city at either end of its links. Its home city counts toward that city's railroad count for every other railroad, and every link it builds or buys must touch a city it reaches. `src/model/network.spec.ts`.
- **Building costs $5 from the railroad's treasury.** A railroad with less than $5 in its treasury, or with no track cube left, cannot build. `src/model/network.spec.ts`.
- **The free first link leaves the home city.** Right after its initial auction a railroad builds one link out of its home city, chosen by its new President, at no cost; it uses one track cube. `src/model/network.spec.ts`.
- **A sale must leave the seller connected.** After a link is sold, every link the seller still owns must connect to its home city through its own links. A railroad may sell its last link. A link whose sale would break this is not offered for sale. `src/model/network.spec.ts`.

## Income

- **Income follows the rule, not the Build/Buy example.** Every city pays each railroad that reaches it $3, $2 or $1 by how many railroads reach it, and a railroad's income is the sum over the cities it reaches. Income is worked out from the board after every change, for every railroad. In the rulebook's Build/Buy example the MKT ends on $14, not the $13 printed: when it buys McAlester–Sherman, McAlester goes back to paying it $3. `src/model/network.spec.ts`.
