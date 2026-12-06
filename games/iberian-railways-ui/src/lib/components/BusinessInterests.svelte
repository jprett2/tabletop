<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { BAR_FILL, isBarKind } from '$lib/utils/hexStyle.js'
    import { PANEL, cardLabel, money } from '$lib/utils/wording.js'
    import SeatChip from './SeatChip.svelte'

    // The sixteen cards as rows, the highest value first: a kind-coloured edge, the value, the
    // city and the holder's chip. A card that paid is a grey row with a tick; a lost one grey and
    // struck through. During the player's Purchase the open cards are gold-edged and pressable,
    // the picked one outlined in ink. In a phone's pane the rows sit in two columns.
    let { pane = false }: { pane?: boolean } = $props()

    const gameSession = getGameSession()

    function holderName(playerId: string | undefined): string | undefined {
        return playerId ? gameSession.getPlayerName(playerId) : undefined
    }
</script>

<section class="cards" class:pane aria-label={PANEL.businessInterests} data-cards>
    <h3 class="title">{PANEL.businessInterests}</h3>
    <ul class="rows">
        {#each gameSession.cards as card (card.cardId)}
            {@const label = cardLabel(card.name, card.value, holderName(card.holder), card.status)}
            {@const edge = isBarKind(card.kind) ? BAR_FILL[card.kind] : 'var(--br-line)'}
            <li>
                {#if card.buyable}
                    <button
                        type="button"
                        class="row buyable"
                        class:selected={card.selected}
                        aria-label={label}
                        aria-pressed={card.selected}
                        disabled={!gameSession.canAct}
                        data-card={card.cardId}
                        data-status={card.status}
                        style:--edge={edge}
                        onclick={() => gameSession.pickCard(card.cardId)}
                        onpointerenter={() => gameSession.highlightCity(card.hexId)}
                        onpointerleave={() => gameSession.highlightCity(undefined)}
                        onfocus={() => gameSession.highlightCity(card.hexId)}
                        onblur={() => gameSession.highlightCity(undefined)}
                    >
                        <span class="value">{money(card.value)}</span>
                        <span class="name">{card.name}</span>
                    </button>
                {:else}
                    <div
                        class="row {card.status}"
                        role="img"
                        aria-label={label}
                        data-card={card.cardId}
                        data-status={card.status}
                        style:--edge={edge}
                    >
                        <span class="value">{money(card.value)}</span>
                        <span class="name">{card.name}</span>
                        {#if card.holder}
                            <SeatChip playerId={card.holder} size={16} named={false} />
                        {/if}
                        {#if card.status === 'paid'}
                            <span class="tick" aria-hidden="true">✓</span>
                        {/if}
                    </div>
                {/if}
            </li>
        {/each}
    </ul>
</section>

<style>
    .cards {
        display: flex;
        flex: 1;
        flex-direction: column;
        min-height: 0;
        padding: 7px 10px;
        border: 1px solid var(--br-line);
        border-radius: var(--br-radius);
        background: var(--br-panel);
        color: var(--br-ink);
    }

    .title {
        flex: none;
        margin: 0 0 4px;
        color: var(--br-muted);
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
    }

    /* The rows share the column's height left, each between 17 and 28 px. */
    .rows {
        display: flex;
        flex: 1;
        flex-direction: column;
        min-height: 0;
        margin: 0;
        padding: 0;
        overflow-y: auto;
        list-style: none;
    }

    .rows > li {
        display: flex;
        flex: 1 1 0;
        min-height: 17px;
        max-height: 28px;
    }

    .row {
        display: flex;
        width: 100%;
        align-items: center;
        gap: 7px;
        min-height: 0;
        padding: 1px 6px 1px 6px;
        border: none;
        border-left: 4px solid var(--edge);
        border-bottom: 1px solid var(--br-line);
        background: var(--br-panel);
        color: var(--br-ink);
        font: inherit;
        font-size: 13px;
        text-align: left;
    }

    .value {
        flex: none;
        width: 1.8rem;
        font-weight: 800;
    }

    .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        font-weight: 600;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .row.paid,
    .row.lost {
        background: var(--br-card-done);
        color: var(--br-muted);
    }

    .row.lost .name {
        text-decoration: line-through;
    }

    .tick {
        flex: none;
        font-weight: 800;
    }

    /* Gold means selectable: an open card during the player's Purchase. */
    .row.buyable {
        border: 2px solid var(--br-gold);
        border-left-width: 4px;
        background: var(--br-gold-fill);
        cursor: pointer;
        border-radius: 4px;
    }

    .row.buyable.selected {
        outline: 2px solid var(--br-ink);
        outline-offset: 0;
    }

    .row.buyable:disabled {
        cursor: default;
    }

    .row.buyable:focus-visible {
        outline: 2px solid var(--br-ink);
        outline-offset: 1px;
    }

    .pane .rows {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        column-gap: 8px;
        overflow: visible;
    }

    .pane .rows > li {
        max-height: none;
    }

    .pane .row {
        min-height: 34px;
    }
</style>
