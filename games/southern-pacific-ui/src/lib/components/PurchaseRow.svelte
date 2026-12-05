<script lang="ts">
    import type { PurchaseView } from '$lib/model/session.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { withinRange } from '$lib/utils/amounts.js'
    import ActionButton from './ActionButton.svelte'
    import AmountStepper from './AmountStepper.svelte'

    let { purchase }: { purchase: PurchaseView } = $props()

    const gameSession = getGameSession()

    let price = $derived(gameSession.openingPrice)
    const valid = $derived(withinRange(price, purchase.range))
    // One President on both sides buys at once; otherwise the seller's President answers.
    const verb = $derived(purchase.onePresident ? 'Buy for' : 'Offer')

    function offer() {
        if (valid) {
            void gameSession.offerPurchase(price)
        }
    }
</script>

<!-- The buyer names a price for the Buy ring pressed; Undo takes the ring back. -->
<AmountStepper
    range={purchase.range}
    bind:amount={price}
    disabled={!gameSession.canAct}
    name="price"
    onenter={offer}
/>
<ActionButton onclick={offer} disabled={!gameSession.canAct || !valid}
    >{valid ? `${verb} $${price}` : verb}</ActionButton
>
