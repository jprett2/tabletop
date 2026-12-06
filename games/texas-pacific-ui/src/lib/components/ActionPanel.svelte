<script lang="ts">
    import { Decision, RANCH_MARKERS } from '@tabletop/texas-pacific'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { buildTerms, decisionLabel, goWestLabel } from '$lib/utils/prompts.js'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'
    import { wideTable } from '$lib/utils/tableLayout.svelte.js'
    import Band from './Band.svelte'
    import BidStepper from './BidStepper.svelte'
    import DecisionTrack from './DecisionTrack.svelte'

    // The acting player's step: one band and one row of choices, the controls from the left, the
    // "do nothing" choice last. Every control is off while a save is in flight. On a phone the
    // Decisions draw their tracks small, so all three stay on one row.
    const gameSession = getGameSession()

    const disabled = $derived(!gameSession.canAct)
    const staged = $derived(gameSession.stagedDecision)
    const stockRailroad = $derived(gameSession.stagedStockRailroad)
    const build = $derived(gameSession.build)
</script>

{#if build}
    {@const style = RAILROAD_STYLE[build.railroadId]}
    <Band
        title={style.short}
        kind="Track · {buildTerms(build)}"
        aside="Treasury ${build.treasury}"
        railroadId={build.railroadId}
    />
    <div class="row">
        {#if build.goWestPerShare !== undefined}
            <button
                type="button"
                class="tp-btn fill"
                style:background={style.fill}
                style:color={style.text}
                {disabled}
                onclick={() => gameSession.goWest()}>{goWestLabel(build.goWestPerShare)}</button
            >
        {/if}
        {#if build.canBuild}
            <span class="hint"
                >{build.goWestPerShare !== undefined
                    ? 'or choose a lit hex'
                    : 'Choose a lit hex'}</span
            >
        {/if}
        <button type="button" class="tp-btn" {disabled} onclick={() => gameSession.endTrack()}
            >End track</button
        >
    </div>
{:else if staged === Decision.Stock && stockRailroad !== undefined && gameSession.openingBidRange}
    <Band
        title={RAILROAD_STYLE[stockRailroad].short}
        kind="Stock · One share"
        aside="minimum ${gameSession.openingBidRange.lowest}"
        railroadId={stockRailroad}
    />
    <div class="row">
        <BidStepper
            range={gameSession.openingBidRange}
            {disabled}
            onbid={(amount) => gameSession.openStock(amount)}
        />
    </div>
{:else if staged === Decision.Stock}
    <Band title="Stock" />
    <div class="row">
        {#each gameSession.shareOffers as offer (offer.railroadId)}
            {@const style = RAILROAD_STYLE[offer.railroadId]}
            <button
                type="button"
                class="tp-btn fill"
                style:background={style.fill}
                style:color={style.text}
                {disabled}
                onclick={() => gameSession.chooseStockRailroad(offer.railroadId)}
                >{style.short} <span class="small">min ${offer.minimum}</span></button
            >
        {/each}
    </div>
{:else if staged === Decision.Track}
    <Band title="Track" />
    <div class="row">
        {#each gameSession.trackChoices as choice (choice.railroadId)}
            {@const style = RAILROAD_STYLE[choice.railroadId]}
            <button
                type="button"
                class="tp-btn fill"
                style:background={style.fill}
                style:color={style.text}
                {disabled}
                onclick={() => gameSession.chooseTrack(choice.railroadId)}
                >{style.short} <span class="small">Treasury ${choice.treasury}</span></button
            >
        {/each}
        <button type="button" class="tp-btn" {disabled} onclick={() => gameSession.chooseTrack()}
            >Build nothing</button
        >
    </div>
{:else if staged === Decision.Ranch}
    <Band
        title="Ranch · take a ranch"
        aside="{gameSession.ranchesTaken} of {RANCH_MARKERS} taken"
    />
    <div class="row">
        <span class="hint">Choose a lit ranch</span>
        <button type="button" class="tp-btn" {disabled} onclick={() => gameSession.chooseRanch()}
            >Take no ranch</button
        >
    </div>
{:else}
    <Band title="Pick an action" />
    <div class="row">
        {#each gameSession.decisions as view (view.decision)}
            <button
                type="button"
                class="tp-btn decision"
                aria-label={decisionLabel(view)}
                disabled={disabled || !view.available}
                onclick={() => gameSession.chooseDecision(view.decision)}
            >
                <span>{view.decision}</span>
                <DecisionTrack marker={view.marker} end={view.end} small={!wideTable.current} />
            </button>
        {/each}
    </div>
{/if}

<style>
    .row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
        min-height: 52px;
        padding: 8px 12px;
    }

    .hint {
        color: var(--tp-muted);
        font-style: italic;
    }

    .small {
        font-size: 13px;
        font-weight: 600;
    }

    .decision {
        gap: 10px;
        padding: 5px 12px;
    }

    @media (max-width: 639px) {
        .row {
            gap: 6px;
            padding: 6px;
        }

        .decision {
            flex-direction: column;
            gap: 2px;
            align-items: flex-start;
            padding: 3px 8px 5px;
            line-height: 1.2;
        }
    }
</style>
