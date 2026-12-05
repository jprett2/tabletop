<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import AuctionRow from './AuctionRow.svelte'
    import AuctionTokens from './AuctionTokens.svelte'
    import Band from './Band.svelte'
    import EndPanel from './EndPanel.svelte'
    import HistoryStep from './HistoryStep.svelte'
    import BuildRow from './BuildRow.svelte'
    import BullMarketOfferRow from './BullMarketOfferRow.svelte'
    import DividendsRow from './DividendsRow.svelte'
    import OfferStockRow from './OfferStockRow.svelte'
    import PurchaseRow from './PurchaseRow.svelte'
    import SaleAnswerRow from './SaleAnswerRow.svelte'
    import WaitingView from './WaitingView.svelte'

    const gameSession = getGameSession()

    const ended = $derived(
        gameSession.gameState.result !== undefined || gameSession.gameCall !== undefined
    )
    const inAuction = $derived(
        !gameSession.isViewingHistory && !ended && gameSession.auctionTokens.length > 0
    )
</script>

<!-- One band and one row of choices, the same box at every step. -->
<section class="action-area" aria-label="Action">
    {#snippet tokens()}
        <AuctionTokens tokens={gameSession.auctionTokens} compact />
    {/snippet}
    <Band band={gameSession.band} phoneLine={inAuction ? tokens : undefined} />
    <div class="row">
        {#if gameSession.isViewingHistory}
            <HistoryStep />
        {:else if gameSession.ranking.length > 0}
            <EndPanel />
        {:else if !gameSession.isViewingHistory && !ended}
            {#if gameSession.auctionShare}
                <AuctionRow share={gameSession.auctionShare} />
            {:else if gameSession.offeringBullShare}
                <BullMarketOfferRow />
            {:else if gameSession.buildingFree}
                <span class="hint">Choose a ringed link</span>
            {:else if gameSession.offeringStock}
                <OfferStockRow />
            {:else if gameSession.buildingTrack && gameSession.purchase}
                <PurchaseRow purchase={gameSession.purchase} />
            {:else if gameSession.buildingTrack}
                <BuildRow />
            {:else if gameSession.payingDividends && gameSession.dividends}
                <DividendsRow dividends={gameSession.dividends} />
            {:else if gameSession.answeringSale && gameSession.sale}
                <SaleAnswerRow sale={gameSession.sale} />
            {:else}
                <WaitingView />
            {/if}
        {/if}
    </div>
</section>

<style>
    .action-area {
        display: flex;
        flex: 1;
        flex-direction: column;
        overflow: hidden;
        border: 1.5px solid var(--sp-ink);
        border-radius: 10px;
        background: var(--sp-panel);
    }

    /* One row at every desktop width the sheet was drawn for; a narrow column wraps it rather
       than cut a control off, inside the box's one height (GameTable), its lines kept together in
       the middle. */
    .row {
        display: flex;
        flex: 1;
        flex-wrap: wrap;
        gap: 6px 8px;
        align-content: center;
        align-items: center;
        padding: 6px 12px;
    }

    .row :global(.hint) {
        color: var(--sp-muted);
        font-style: italic;
        white-space: nowrap;
    }

    @media (width < 40rem) {
        .row {
            gap: 6px;
            min-height: 50px;
            padding: 7px 10px;
        }
    }
</style>
