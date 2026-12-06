<script lang="ts">
    import { MediaQuery } from 'svelte/reactivity'
    import { ActionSpace, IBERIAN_MAP } from '@tabletop/iberian-railways'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { BAR_FILL, isBarKind } from '$lib/utils/hexStyle.js'
    import {
        ACTION_LABEL,
        BUTTON,
        NOT_COMPLETE,
        PROMPT,
        buildLine,
        cardButton,
        insolventAside,
        payOffButton,
        payOffFigures,
        purchaseLine
    } from '$lib/utils/wording.js'
    import Band from './Band.svelte'

    const gameSession = getGameSession()

    // Under 40rem the open cards are also buttons in the row: the cards panel is a swipe away.
    const phone = new MediaQuery('(width < 40rem)')

    const aside = $derived(gameSession.insolvent ? insolventAside(gameSession.myLoans) : undefined)
    const build = $derived(gameSession.stagedBuild)
    const ringed = $derived(gameSession.buildRings.length > 0)
    const purchase = $derived(gameSession.stagedPurchase)
    const offer = $derived(gameSession.payOffOffer)
</script>

{#if gameSession.choosingAction}
    <Band prompt={PROMPT.chooseAction} figures={aside} />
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
{:else if build}
    {@const cubes = build.hexIds.length}
    <Band
        prompt={buildLine({
            action: build.action,
            cubes,
            price: build.price,
            loans: build.loansNeeded,
            income: build.incomeGained
        })}
        figures={aside}
    />
    <div class="row">
        {#if !gameSession.insolvent}
            <button
                type="button"
                class="choice prime"
                disabled={!gameSession.canAct || !build.legal}
                onclick={() => gameSession.buildTrack()}>{BUTTON.build}</button
            >
            {#if cubes > 0 && !build.legal}
                <span class="reason" data-not-complete>{NOT_COMPLETE}</span>
            {/if}
        {/if}
        <button
            type="button"
            class="choice"
            disabled={!gameSession.canAct}
            onclick={() => gameSession.buildNothing()}>{BUTTON.buildNothing}</button
        >
        {#if ringed}
            <span class="hint">{PROMPT.chooseHex}</span>
        {/if}
    </div>
{:else if gameSession.purchasing}
    <Band
        prompt={purchase
            ? purchaseLine({
                  name: purchase.name,
                  value: purchase.value,
                  loans: purchase.loansNeeded,
                  income: purchase.incomeGained
              })
            : ACTION_LABEL[ActionSpace.Purchase]}
        figures={aside}
    />
    <div class="row">
        {#if phone.current && gameSession.canAct}
            {#each gameSession.buyableCards as card (card.cardId)}
                {@const kind = IBERIAN_MAP.kind(card.hexId)}
                <button
                    type="button"
                    class="choice card"
                    class:selected={purchase?.cardId === card.cardId}
                    aria-pressed={purchase?.cardId === card.cardId}
                    data-phone-card={card.cardId}
                    onclick={() => gameSession.pickCard(card.cardId)}
                >
                    <span
                        class="edge"
                        style:background={isBarKind(kind) ? BAR_FILL[kind] : 'var(--br-line)'}
                    ></span>
                    <span class="card-name">{cardButton(card.name, card.value)}</span>
                </button>
            {/each}
        {/if}
        {#if !gameSession.insolvent}
            <button
                type="button"
                class="choice prime"
                disabled={!gameSession.canAct || !purchase}
                onclick={() => gameSession.buy()}>{BUTTON.buy}</button
            >
        {/if}
        <button
            type="button"
            class="choice"
            disabled={!gameSession.canAct}
            onclick={() => gameSession.buyNothing()}>{BUTTON.buyNothing}</button
        >
        {#if !phone.current && gameSession.buyableCards.length > 0}
            <span class="hint">{PROMPT.chooseCard}</span>
        {/if}
    </div>
{:else if gameSession.payingOff && offer}
    <Band prompt={PROMPT.payOff} figures={payOffFigures(offer)} />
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
            onclick={() => gameSession.keepLoans()}>{BUTTON.keepLoans}</button
        >
    </div>
{:else}
    <Band prompt="" />
{/if}

<style>
    /* One row of buttons from the left; on a narrow column beside the sidebar the row wraps
       rather than cutting a button. */
    .row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        min-height: 64px;
        padding: 12px;
        overflow: hidden;
    }

    .choice {
        display: inline-flex;
        flex: none;
        align-items: center;
        gap: 6px;
        min-height: 36px;
        padding: 5px 14px;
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

    /* Gold means selectable: a phone's open card. */
    .choice.card {
        min-height: 34px;
        max-width: 100%;
        padding: 1px 8px 1px 5px;
        border: 2px solid var(--br-gold);
        background: var(--br-gold-fill);
        font-size: 13px;
        gap: 5px;
    }

    .choice.card.selected {
        outline: 2px solid var(--br-ink);
        outline-offset: 1px;
    }

    .edge {
        flex: none;
        width: 4px;
        height: 16px;
        border-radius: 2px;
    }

    .card-name {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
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
        font-style: italic;
        white-space: nowrap;
    }

    @media (width < 40rem) {
        .row {
            gap: 6px;
            min-height: 0;
            padding: 8px 10px;
        }

        .choice {
            padding: 4px 10px;
            font-size: 15px;
        }

        /* Three open cards to a row. */
        .choice.card {
            flex: 1 1 calc((100% - 12px) / 3);
            max-width: calc((100% - 12px) / 3);
            font-size: 12.5px;
        }
    }
</style>
