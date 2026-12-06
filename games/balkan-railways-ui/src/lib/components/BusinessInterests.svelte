<script lang="ts">
    import type { HexId } from '@tabletop/balkan-railways'
    import { cardKey } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import type { PanelCard } from '$lib/model/session.svelte.js'
    import { KIND_FILL } from '$lib/utils/hexStyle.js'
    import { cardLabel, money } from '$lib/utils/wording.js'
    import SeatChip from './SeatChip.svelte'

    // The 19 cards west to east: under the map in rows, or in a pane in two columns. A card the
    // player may buy has a gold edge and buys it when pressed; any card marks its city on the map
    // while pointed at or focused, and a tap marks it until the next.
    let { pane = false }: { pane?: boolean } = $props()

    const gameSession = getGameSession()

    function mark(hexId: HexId) {
        gameSession.highlightCity(hexId)
    }

    function unmark(hexId: HexId) {
        if (gameSession.highlightedHex === hexId) {
            gameSession.highlightCity(undefined)
        }
    }

    function press(card: PanelCard) {
        if (card.buyable) {
            void gameSession.purchase(card.cardId)
        } else {
            mark(card.hexId)
        }
    }
</script>

<section class="cards" class:pane aria-label="Business Interests" data-cards-panel>
    {#if pane}
        <h2 class="heading">Business Interests</h2>
    {/if}
    <div class="grid">
        {#each gameSession.cards as card (card.cardId)}
            <button
                type="button"
                class="card {card.status}"
                class:buyable={card.buyable}
                class:marked={gameSession.highlightedHex === card.hexId}
                disabled={card.buyable && !gameSession.canAct}
                aria-label={cardLabel(
                    card.name,
                    card.value,
                    card.holder ? gameSession.getPlayerName(card.holder) : undefined,
                    card.status
                )}
                data-card={card.cardId}
                data-status={card.status}
                data-buyable={card.buyable}
                onclick={() => press(card)}
                onpointerenter={() => mark(card.hexId)}
                onpointerleave={() => unmark(card.hexId)}
                onfocus={() => mark(card.hexId)}
                onblur={() => unmark(card.hexId)}
                {@attach gameSession.motion.target(cardKey(card.cardId))}
            >
                <span class="bar" style:background={KIND_FILL[card.kind]} aria-hidden="true"></span>
                <span class="name" aria-hidden="true">{card.name}</span>
                {#if card.holder}
                    <SeatChip playerId={card.holder} size={15} named={false} />
                {/if}
                <span class="value" aria-hidden="true"
                    >{money(card.value)}{#if card.status === 'paid'}&nbsp;✓{/if}</span
                >
            </button>
        {/each}
    </div>
</section>

<style>
    .grid {
        display: grid;
        /* Ten a row where they fit (two rows, ten and nine), fewer on a narrow column. */
        grid-template-columns: repeat(
            auto-fill,
            minmax(max(4.6rem, calc((100% - 45px) / 10)), 1fr)
        );
        gap: 5px;
    }

    .pane .grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
    }

    .heading {
        margin: 0 2px 6px;
        color: var(--br-muted);
        font-size: 11.5px;
        font-weight: 800;
        letter-spacing: 0.09em;
        text-transform: uppercase;
    }

    .card {
        display: flex;
        min-width: 0;
        align-items: center;
        gap: 4px;
        min-height: 26px;
        padding: 2px 5px 2px 0;
        overflow: hidden;
        border: 1px solid var(--br-line);
        border-radius: 6px;
        background: var(--br-panel);
        color: var(--br-ink);
        font-size: 13px;
        font-weight: 700;
        text-align: left;
    }

    .pane .card {
        min-height: 34px;
    }

    .card.buyable {
        border: 2.5px solid var(--br-gold);
        background: var(--br-gold-fill);
    }

    .card.buyable:disabled {
        border-color: var(--br-disabled-line);
        background: var(--br-disabled-fill);
    }

    .card.paid,
    .card.void {
        background: var(--br-disabled-fill);
        color: var(--br-muted);
    }

    .card.void .name {
        text-decoration: line-through;
    }

    .card.marked {
        outline: 2px solid var(--br-ink);
        outline-offset: 1px;
    }

    .card:focus-visible {
        outline: 2px solid var(--br-ink);
        outline-offset: 2px;
    }

    .bar {
        flex: none;
        align-self: stretch;
        width: 5px;
    }

    /* The card's city name in the map's face, as on the map. */
    .name {
        flex: 1;
        min-width: 0;
        font-family: var(--br-font-map);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .value {
        flex: none;
        font-weight: 800;
    }
</style>
