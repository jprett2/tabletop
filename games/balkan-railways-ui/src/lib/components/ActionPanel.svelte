<script lang="ts">
    import { MediaQuery } from 'svelte/reactivity'
    import { BALKAN_MAP } from '@tabletop/balkan-railways'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { KIND_FILL } from '$lib/utils/hexStyle.js'
    import {
        ACTION_LABEL,
        MERGE_NEEDS_TWO,
        buildButton,
        buildFigures,
        buildPrompt,
        cardButton,
        chooseFigures,
        loanForgivenLine,
        money,
        payOffButton,
        payOffFigures,
        purchaseFigures,
        routeFigures,
        routeGain,
        routeWholePrompt
    } from '$lib/utils/wording.js'
    import Band from './Band.svelte'
    import SeatChip from './SeatChip.svelte'

    const gameSession = getGameSession()

    // Under 40rem the buyable cards are also buttons in the row: the cards panel is a swipe away.
    const phone = new MediaQuery('(width < 40rem)')

    const player = $derived(
        gameSession.myPlayerId
            ? gameSession.gameState.getPlayerState(gameSession.myPlayerId)
            : undefined
    )
    const build = $derived(gameSession.stagedBuild)
    const ringed = $derived(gameSession.buildRings.length > 0)
    const offer = $derived(gameSession.payOffOffer)
</script>

{#if gameSession.choosingAction && player}
    <Band
        prompt="Choose an action"
        figures={chooseFigures(player.cash, player.income, player.loans)}
    />
    <div class="row">
        {#each gameSession.actionChoices as choice (choice.space)}
            <button
                type="button"
                class="choice"
                disabled={!gameSession.canAct || !choice.enabled}
                onclick={() => gameSession.chooseAction(choice.space)}
                >{ACTION_LABEL[choice.space]}</button
            >
        {/each}
    </div>
{:else if build && player}
    {@const cubes = build.hexIds.length}
    <Band
        prompt={gameSession.mergeStalled
            ? `${ACTION_LABEL[build.action]} · ${MERGE_NEEDS_TWO}`
            : ringed || cubes > 0
              ? buildPrompt({
                    action: build.action,
                    cubes,
                    limit: build.limit,
                    price: build.price,
                    loneApproach: build.loneApproach
                })
              : ACTION_LABEL[build.action]}
        figures={buildFigures({
            cash: player.cash,
            buildLimit: build.limit,
            cubes,
            price: build.price,
            loansNeeded: build.loansNeeded,
            incomeGained: build.incomeGained
        })}
    />
    <div class="row">
        {#if cubes > 0}
            <button
                type="button"
                class="choice prime"
                disabled={!gameSession.canAct || !build.legal}
                onclick={() => gameSession.buildTrack()}>{buildButton(cubes, build.price)}</button
            >
            {#if build.reason}
                <span class="reason">{build.reason}</span>
            {:else if ringed}
                <span class="hint">Choose a ringed hex</span>
            {/if}
        {/if}
        <button
            type="button"
            class="choice"
            disabled={!gameSession.canAct}
            onclick={() => gameSession.buildNothing()}>Build nothing</button
        >
    </div>
{:else if gameSession.purchasing && player}
    <Band prompt="Purchase a Business Interest" figures={purchaseFigures(player.cash)} />
    <div class="row">
        {#if phone.current}
            {#each gameSession.buyableCards as card (card.cardId)}
                <button
                    type="button"
                    class="choice card"
                    disabled={!gameSession.canAct}
                    aria-label={cardButton(card.name, card.value)}
                    onclick={() => gameSession.purchase(card.cardId)}
                >
                    <span class="bar" style:background={KIND_FILL[BALKAN_MAP.kind(card.hexId)]}
                    ></span>
                    <span class="card-name">{card.name}</span>
                    <span class="card-value">{money(card.value)}</span>
                </button>
            {/each}
        {:else}
            <span class="hint">Choose a gold card or ringed hex</span>
        {/if}
        <button
            type="button"
            class="choice"
            disabled={!gameSession.canAct}
            onclick={() => gameSession.purchaseNothing()}>Purchase nothing</button
        >
    </div>
{:else if gameSession.payingOff && offer}
    <Band prompt="Pay off a loan?" figures={payOffFigures(offer)} />
    <div class="row">
        <button
            type="button"
            class="choice prime"
            disabled={!gameSession.canAct}
            onclick={() => gameSession.payOffLoan()}>{payOffButton(offer.price)}</button
        >
        <button
            type="button"
            class="choice"
            disabled={!gameSession.canAct}
            onclick={() => gameSession.keepLoans()}>Not now</button
        >
    </div>
{:else if gameSession.choosingRoute}
    {@const picked = gameSession.routePicked}
    {#if gameSession.routeWhole && gameSession.myPlayerId}
        <Band
            prompt={routeWholePrompt(picked.length)}
            figures={gameSession.loanForgiven
                ? loanForgivenLine(gameSession.getPlayerName(gameSession.myPlayerId))
                : undefined}
        />
        <div class="row">
            <button
                type="button"
                class="choice prime"
                disabled={!gameSession.canAct}
                onclick={() => gameSession.confirmRoute()}>Confirm route</button
            >
            {#each gameSession.routeGains as gain (gain.playerId)}
                {@const line = routeGain(gameSession.getPlayerName(gain.playerId), gain.amount)}
                <span class="token" role="img" aria-label={line} data-route-gain={gain.playerId}>
                    <SeatChip playerId={gain.playerId} size={18} named={false} />
                    <span class="token-text">{line}</span>
                </span>
            {/each}
        </div>
    {:else}
        <Band prompt="Pick the Orient Express route" figures={routeFigures(picked.length)} />
        <div class="row">
            {#each picked as railway, index (`${railway.playerId}|${railway.hexIds[0]}`)}
                {@const line = `${index + 1} ${gameSession.getPlayerName(railway.playerId)}`}
                <span class="token" role="img" aria-label={line} data-route-pick={index + 1}>
                    <span class="token-number" aria-hidden="true">{index + 1}</span>
                    <SeatChip playerId={railway.playerId} size={18} named={false} />
                    <span class="token-text" aria-hidden="true"
                        >{gameSession.getPlayerName(railway.playerId)}</span
                    >
                </span>
            {/each}
            <span class="hint">Choose a gold railway</span>
        </div>
    {/if}
{:else}
    <Band prompt={gameSession.actingStep ?? ''} />
{/if}

<style>
    /* One row of solid buttons from the left, the do-nothing button last but right after the
       others; on a narrow column beside the sidebar the row wraps rather than cutting a button. */
    .row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        min-height: 54px;
        padding: 9px 12px;
        overflow: hidden;
    }

    .choice {
        display: inline-flex;
        flex: none;
        align-items: center;
        gap: 7px;
        min-height: 36px;
        padding: 5px 13px;
        border: 1.6px solid var(--br-ink);
        border-radius: 7px;
        background: var(--br-panel);
        color: var(--br-ink);
        font-weight: 600;
        white-space: nowrap;
    }

    .choice.prime {
        background: var(--br-ink);
        color: var(--br-on-ink);
    }

    .choice:disabled {
        border-color: var(--br-disabled-line);
        background: var(--br-disabled-fill);
        color: var(--br-disabled);
    }

    .choice:focus-visible {
        outline: 2px solid var(--br-ink);
        outline-offset: 2px;
    }

    .choice.card {
        min-height: 34px;
        max-width: 100%;
        padding: 1px 8px 1px 6px;
        border: 2.5px solid var(--br-gold);
        background: var(--br-gold-fill);
        font-size: 13px;
        gap: 5px;
    }

    .bar {
        flex: none;
        width: 5px;
        height: 15px;
        border-radius: 2px;
    }

    .card-name {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .card-value {
        font-weight: 800;
    }

    .hint {
        flex: none;
        color: var(--br-muted);
        font-style: italic;
        white-space: nowrap;
    }

    .reason {
        flex: none;
        color: var(--br-ink);
        font-weight: 700;
        white-space: nowrap;
    }

    .token {
        display: inline-flex;
        min-width: 0;
        max-width: 11rem;
        align-items: center;
        gap: 5px;
        min-height: 30px;
        padding: 2px 10px 2px 5px;
        border: 1.5px solid var(--br-ink);
        border-radius: 999px;
        background: var(--br-panel);
        font-size: 13px;
        font-weight: 700;
    }

    .token-number {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
        border-radius: 999px;
        background: var(--br-ink);
        color: var(--br-on-ink);
        font-size: 11px;
    }

    .token-text {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    @media (width < 40rem) {
        .row {
            flex-wrap: wrap;
            gap: 6px;
            min-height: 0;
            padding: 8px 10px;
        }

        .choice {
            padding: 4px 9px;
            font-size: 15px;
        }
    }
</style>
