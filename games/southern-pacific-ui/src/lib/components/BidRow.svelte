<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import type { AmountRange } from '$lib/utils/amounts.js'
    import { withinRange } from '$lib/utils/amounts.js'
    import ActionButton from './ActionButton.svelte'
    import AmountStepper from './AmountStepper.svelte'

    let { range }: { range: AmountRange } = $props()

    const gameSession = getGameSession()

    let amount = $derived(range.lowest)
    const valid = $derived(withinRange(amount, range))

    function bid() {
        if (valid) {
            void gameSession.placeBid(amount)
        }
    }
</script>

<!-- The bidder's controls, from the left: the stepper, Bid, then Pass when it is allowed. -->
<AmountStepper {range} bind:amount disabled={!gameSession.canAct} name="bid" onenter={bid} />
<ActionButton onclick={bid} disabled={!gameSession.canAct || !valid}
    >{valid ? `Bid $${amount}` : 'Bid'}</ActionButton
>
{#if gameSession.mayPass}
    <ActionButton onclick={() => gameSession.passBid()} disabled={!gameSession.canAct}
        >Pass</ActionButton
    >
{/if}
