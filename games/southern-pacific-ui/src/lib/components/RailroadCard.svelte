<script lang="ts">
    import { railroadDefinition } from '@tabletop/southern-pacific'
    import { incomeKey, presidentKey, railroadCardKey } from '$lib/animators/motion.svelte.js'
    import type { RailroadCardView } from '$lib/model/session.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'
    import { sharesLabel } from '$lib/utils/shares.js'
    import SeatChip from './SeatChip.svelte'

    let {
        card,
        active,
        selectable,
        pane = false,
        onpick = undefined
    }: {
        card: RailroadCardView
        active: boolean
        selectable: boolean
        pane?: boolean
        onpick?: () => void
    } = $props()

    const gameSession = getGameSession()

    const railroad = $derived(railroadDefinition(card.railroadId))
    const style = $derived(RAILROAD_STYLE[card.railroadId])
    const shareLine = $derived(
        sharesLabel(card.shares, (playerId) => gameSession.getPlayerName(playerId))
    )
</script>

<!-- A railroad: its band, its figures, and one circle per share. A card the player may pick is
     edged in gold and takes a press over its whole face. -->
<article
    class="card"
    class:active
    class:selectable
    aria-label={railroad.name}
    {@attach gameSession.motion.target(railroadCardKey(card.railroadId))}
>
    <header class="band" style:background={style.fill} style:color={style.text}>
        <span class="short">{railroad.shortName}</span>
        {#if !pane}
            <span class="full">{railroad.name}</span>
        {/if}
        <span class="president">
            {#if card.presidentId}
                President
                <span
                    class="president-mark"
                    {@attach gameSession.motion.target(presidentKey(card.railroadId))}
                    ><SeatChip playerId={card.presidentId} size={18} /></span
                >
            {:else}
                <span
                    class="president-mark"
                    {@attach gameSession.motion.target(presidentKey(card.railroadId))}
                    >No President</span
                >
            {/if}
        </span>
    </header>
    <div class="line">
        <span>Treasury <b>${card.treasury}</b></span>
        <span
            >Income <b>${gameSession.motion.shown(incomeKey(card.railroadId), card.income)}</b
            ></span
        >
        <span>Cubes left <b>{card.cubesLeft}</b></span>
    </div>
    <div class="line shares" role="img" aria-label={shareLine}>
        <span class="circles" aria-hidden="true">
            {#each card.shares.holders as playerId, index (index)}
                <SeatChip
                    {playerId}
                    size={20}
                    ring={index === 0 && playerId === card.presidentId ? 'ink' : 'none'}
                />
            {/each}
            {#each { length: card.shares.unsold }, index (index)}
                <span class="open"></span>
            {/each}
        </span>
        {#if card.shares.unsold === 0}
            <span class="sold" aria-hidden="true">All sold</span>
        {/if}
    </div>
    {#if selectable && onpick}
        <button
            type="button"
            class="pick"
            aria-label="Offer {railroad.shortName}"
            disabled={!gameSession.canAct}
            onclick={onpick}
        ></button>
    {/if}
</article>

<style>
    .card {
        position: relative;
        display: flex;
        flex: none;
        flex-direction: column;
        overflow: hidden;
        border: 1.5px solid var(--sp-line);
        border-radius: 7px;
        background: var(--sp-panel);
    }

    .card.active {
        border: 2.5px solid var(--sp-ink);
    }

    .card.selectable {
        border: 3px solid var(--sp-gold);
    }

    .pick {
        position: absolute;
        inset: 0;
        border: 0;
        background: transparent;
        cursor: pointer;
    }

    .pick:focus-visible {
        outline: 2px solid var(--sp-ink);
        outline-offset: -5px;
    }

    .band {
        display: flex;
        gap: 6px;
        align-items: center;
        height: 26px;
        padding: 3px 8px;
        font-size: 13px;
        font-weight: 800;
    }

    .short {
        flex: none;
    }

    .full {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        font-size: 11.5px;
        font-weight: 500;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    /* The President's chip swaps in about its own middle (Animation plan). */
    .president-mark {
        display: inline-flex;
        transform-origin: center;
    }

    .president {
        display: flex;
        flex: none;
        gap: 4px;
        align-items: center;
        margin-left: auto;
        font-size: 11px;
        font-weight: 600;
    }

    .line {
        display: flex;
        gap: 4px;
        align-items: center;
        justify-content: space-between;
        padding: 3px 8px 0;
        font-size: 12px;
        white-space: nowrap;
    }

    .line b {
        font-size: 13.5px;
    }

    .line.shares {
        min-height: 26px;
        padding-bottom: 5px;
    }

    .circles {
        display: flex;
        gap: 4px;
        align-items: center;
    }

    .open {
        display: inline-block;
        width: 20px;
        height: 20px;
        border: 1.8px dotted var(--sp-box-edge);
        border-radius: 50%;
    }

    .sold {
        color: var(--sp-muted);
    }
</style>
