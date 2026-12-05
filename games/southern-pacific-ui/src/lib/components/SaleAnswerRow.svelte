<script lang="ts">
    import type { SaleView } from '$lib/model/session.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { counterStart, withinRange } from '$lib/utils/amounts.js'
    import ActionButton from './ActionButton.svelte'
    import AmountStepper from './AmountStepper.svelte'

    let { sale }: { sale: SaleView } = $props()

    const gameSession = getGameSession()

    let counter = $derived(counterStart(sale.price, sale.counterRange))
    const validCounter = $derived(withinRange(counter, sale.counterRange) && counter !== sale.price)

    function sendCounter() {
        if (validCounter) {
            void gameSession.counterOffer(counter)
        }
    }
</script>

<!-- The answer awaited: Accept the price named, a stepper and Counter with a new price, then
     Decline (the seller) or Withdraw (the buyer, after a counter), last. -->
{#if gameSession.mayAccept}
    <ActionButton onclick={() => gameSession.acceptOffer()} disabled={!gameSession.canAct}
        >Accept ${sale.price}</ActionButton
    >
{/if}
{#if gameSession.mayCounter}
    <AmountStepper
        range={sale.counterRange}
        bind:amount={counter}
        disabled={!gameSession.canAct}
        name="counter-offer"
        onenter={sendCounter}
    />
    <ActionButton onclick={sendCounter} disabled={!gameSession.canAct || !validCounter}
        >{validCounter ? `Counter $${counter}` : 'Counter'}</ActionButton
    >
{/if}
{#if gameSession.mayDecline}
    <ActionButton onclick={() => gameSession.declineOffer()} disabled={!gameSession.canAct}
        >Decline</ActionButton
    >
{/if}
{#if gameSession.mayWithdraw}
    <ActionButton onclick={() => gameSession.withdrawOffer()} disabled={!gameSession.canAct}
        >Withdraw</ActionButton
    >
{/if}
