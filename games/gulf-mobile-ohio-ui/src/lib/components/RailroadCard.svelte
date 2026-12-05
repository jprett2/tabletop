<script lang="ts">
    import { cardBandKey, dividendKey, railroadCardKey } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import type { RailroadCardView } from '$lib/utils/railroadCards.js'
    import { COLOUR_STYLE } from '$lib/utils/style.js'
    import SeatCircle from './SeatCircle.svelte'

    // A railroad's card (Wabash Cannonball's company card, with its share circles): the band, in the
    // railroad's colour once chartered, with "+1" where the railroad has it; then a circle per share,
    // the holder's seat circle or a dotted ring while unsold, the Charter's dividend side, and the
    // home city, "All sold", or the start cities. A railroad not yet available is a quiet dashed card
    // naming its start cities. A card the player may pick has a gold edge and chooses the railroad,
    // as its button in the action box does; the railroad in play has an ink edge.
    let { card }: { card: RailroadCardView } = $props()

    const gameSession = getGameSession()
    const motion = gameSession.motion

    const style = $derived(card.colour ? COLOUR_STYLE[card.colour] : undefined)

    // An unsold share's ring: dots on an 18 px circle, fourteen round the ring.
    const RING_RADIUS = 8.25
    const RING_DOT = (2 * Math.PI * RING_RADIUS) / 14

    function holderName(playerId: string | undefined): string {
        return playerId === undefined ? 'unsold' : gameSession.getPlayerName(playerId)
    }

    // The circles carry no names of their own, so the line's one name gives both holders.
    const sharesName = $derived(
        `Charter ${holderName(card.charterHolderId)}, Common ${holderName(card.commonHolderId)}`
    )
</script>

{#snippet share(playerId: string | undefined)}
    {#if playerId === undefined}
        <svg class="share-ring" viewBox="0 0 18 18" aria-hidden="true">
            <circle cx="9" cy="9" r={RING_RADIUS} stroke-dasharray="0 {RING_DOT}"></circle>
        </svg>
    {:else}
        <SeatCircle {playerId} />
    {/if}
{/snippet}

{#snippet face()}
    <span
        class="band"
        style:--fill={style?.fill}
        style:--on-fill={style?.text}
        {@attach motion.target(cardBandKey(card.railroadId))}
    >
        <span class="abbreviation">{card.abbreviation}</span>
        {#if card.plusOne}<span class="plus">+1</span>{/if}
    </span>
    {#if card.status === 'unavailable'}
        <span class="place quiet-place">{card.place}</span>
    {:else}
        <span class="body">
            <span class="shares" role="img" aria-label={sharesName}>
                {@render share(card.charterHolderId)}
                {@render share(card.commonHolderId)}
            </span>
            {#if card.dividend !== undefined}<b
                    class="dividend"
                    {@attach motion.target(dividendKey(card.railroadId))}>${card.dividend}</b
                >{/if}
        </span>
        <span class="place">{card.place}</span>
    {/if}
{/snippet}

{#if card.pickable}
    <button
        type="button"
        class="card pick {card.status}"
        class:in-play={card.inPlay}
        class:chartered={style !== undefined}
        data-railroad={card.railroadId}
        aria-label={gameSession.railroadName(card.railroadId)}
        disabled={!gameSession.canAct}
        {@attach motion.target(railroadCardKey(card.railroadId))}
        onclick={() => gameSession.chooseRailroad(card.railroadId)}>{@render face()}</button
    >
{:else}
    <section
        class="card {card.status}"
        class:in-play={card.inPlay}
        class:chartered={style !== undefined}
        data-railroad={card.railroadId}
        aria-label={gameSession.railroadName(card.railroadId)}
        {@attach motion.target(railroadCardKey(card.railroadId))}
    >
        {@render face()}
    </section>
{/if}

<style>
    .card {
        --circle-size: 16px;
        --circle-font: 9.5px;
        display: flex;
        flex-direction: column;
        min-width: 0;
        margin: 0;
        padding: 0;
        overflow: hidden;
        border: 1px solid var(--gmo-line);
        border-radius: 6px;
        background: var(--gmo-panel);
        color: var(--gmo-ink);
        font: inherit;
        text-align: left;
    }

    button.card {
        cursor: pointer;
    }

    button.card:disabled {
        cursor: default;
    }

    /* The edges are outlines over the card, so a card keeps its size whatever its state. */
    .card.pick {
        outline: 2.5px solid var(--gmo-gold);
        outline-offset: -2.5px;
    }

    .card.in-play {
        outline: 2.5px solid var(--gmo-ink);
        outline-offset: -2.5px;
    }

    /* Not yet available: a quiet dashed card. */
    .card.unavailable {
        border: 1px dashed var(--gmo-tag-quiet-line);
        background: var(--gmo-panel-quiet);
    }

    .band {
        display: flex;
        gap: 4px;
        align-items: center;
        justify-content: space-between;
        min-height: 17px;
        padding: 0 6px;
        background: var(--gmo-panel-quiet);
        color: var(--gmo-ink);
        font-size: 12px;
        font-weight: 800;
        line-height: 1.2;
    }

    .chartered .band {
        background: var(--fill);
        color: var(--on-fill);
    }

    .unavailable .band {
        background: transparent;
        color: var(--gmo-muted);
    }

    .abbreviation {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .plus {
        flex: none;
        font-size: 11.5px;
    }

    .body {
        display: flex;
        gap: 4px;
        align-items: center;
        justify-content: space-between;
        padding: 2px 6px 0;
        line-height: 16px;
    }

    .shares {
        display: inline-flex;
        flex: none;
        gap: 3px;
    }

    /* Drawn, so the ring keeps its dots where a dotted border would snap to whole pixels. */
    .share-ring {
        width: 16px;
        height: 16px;
        flex: none;
    }

    .share-ring circle {
        fill: var(--gmo-panel);
        stroke: var(--gmo-muted);
        stroke-width: 1.5;
        stroke-linecap: round;
    }

    .dividend {
        font-size: 13px;
        font-weight: 800;
        font-variant-numeric: tabular-nums;
    }

    .place {
        overflow: hidden;
        padding: 0 6px 2px;
        color: var(--gmo-muted);
        font-size: 10.5px;
        line-height: 12px;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    /* A card not yet available names its start cities on up to two lines. */
    .quiet-place {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        line-clamp: 2;
        padding-top: 1px;
        white-space: normal;
    }

    /* In a pane of their own the cards have room for larger type. */
    :global(.railroads.pane) .card {
        --circle-size: 22px;
        --circle-font: 12px;
    }

    :global(.railroads.pane) .band {
        min-height: 24px;
        font-size: 14px;
    }

    :global(.railroads.pane) .share-ring {
        width: 22px;
        height: 22px;
    }

    :global(.railroads.pane) .dividend {
        font-size: 15px;
    }

    :global(.railroads.pane) .place {
        font-size: 12.5px;
        line-height: 15px;
    }

    :global(.railroads.pane) .body {
        line-height: 22px;
    }
</style>
