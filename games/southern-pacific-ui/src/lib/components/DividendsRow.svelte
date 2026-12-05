<script lang="ts">
    import type { DividendView } from '$lib/model/session.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { withinRange } from '$lib/utils/amounts.js'
    import { dividendPayouts } from '$lib/utils/shares.js'
    import ActionButton from './ActionButton.svelte'
    import AmountStepper from './AmountStepper.svelte'
    import SeatChip from './SeatChip.svelte'

    let { dividends }: { dividends: DividendView } = $props()

    const gameSession = getGameSession()

    const range = $derived({ lowest: 0, highest: dividends.highest })
    let perShare = $derived(dividends.highest)
    const valid = $derived(withinRange(perShare, range))

    const preview = $derived(
        dividendPayouts({
            holdings: dividends.holdings,
            perShare: valid ? perShare : 0,
            treasury: dividends.treasury,
            income: dividends.income
        })
    )

    function pay() {
        if (valid) {
            void gameSession.payDividends(perShare)
        }
    }
</script>

<!-- The amount a share, what each holder would get and what the treasury keeps, then Pay and
     Skip. -->
<AmountStepper
    {range}
    bind:amount={perShare}
    disabled={!gameSession.canAct}
    name="dividend"
    label="Per share"
    onenter={pay}
/>
<span class="payouts">
    {#each preview.payouts as payout (payout.playerId)}
        <span class="payout">
            <SeatChip playerId={payout.playerId} size={18} />${payout.amount}
        </span>
    {/each}
    <span class="kept">kept ${preview.kept}</span>
</span>
<ActionButton onclick={pay} disabled={!gameSession.canAct || !valid}
    >{valid ? `Pay $${perShare} a share` : 'Pay'}</ActionButton
>
<ActionButton onclick={() => gameSession.skipStep()} disabled={!gameSession.canAct}
    >Skip</ActionButton
>

<style>
    .payouts {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
    }

    .payout {
        display: flex;
        gap: 3px;
        align-items: center;
        font-size: 13.5px;
        font-weight: 800;
    }

    .kept {
        color: var(--sp-muted);
        font-size: 12px;
        font-weight: 600;
        white-space: nowrap;
    }

    /* On a phone the row takes two lines at most: the stepper, Pay and Skip, then the payouts and
       what is kept on a line of their own, which holds five holders. */
    @media (width < 40rem) {
        .payouts {
            flex-basis: 100%;
            order: 1;
            gap: 4px;
        }

        .payout {
            font-size: 12.5px;
        }
    }
</style>
