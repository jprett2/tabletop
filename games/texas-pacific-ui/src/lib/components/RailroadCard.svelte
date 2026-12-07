<script lang="ts">
    import { Decision, type RailroadId } from '@tabletop/texas-pacific'
    import {
        incomeKey,
        railroadCardKey,
        trackKey,
        treasuryKey
    } from '$lib/animators/motion.svelte.js'
    import { CardMark } from '$lib/model/session.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { cardView, certificatesName } from '$lib/utils/cards.js'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'
    import SeatChip from './SeatChip.svelte'

    // A railroad's figures and a circle per certificate. In the pane the figures spread across
    // the card; under the map they sit closer and wrap on a narrow card.
    let { railroadId, pane = false }: { railroadId: RailroadId; pane?: boolean } = $props()

    const gameSession = getGameSession()

    const style = $derived(RAILROAD_STYLE[railroadId])
    const view = $derived(cardView(gameSession.gameState, railroadId))
    const mark = $derived(gameSession.cardMarks.get(railroadId))
    const held = $derived(
        view.holders.flatMap((holder) =>
            Array.from({ length: holder.shares }, () => holder.playerId)
        )
    )
    const certificates = $derived(
        certificatesName(view, (playerId) => gameSession.getPlayerName(playerId))
    )

    // A pickable card chooses as its button in the action row does.
    function choose() {
        if (gameSession.stagedDecision === Decision.Stock) {
            gameSession.chooseStockRailroad(railroadId)
        } else {
            void gameSession.chooseTrack(railroadId)
        }
    }
</script>

<div
    class="card"
    class:pane
    class:closed={!view.open}
    class:west={view.wentWest}
    class:selectable={mark === CardMark.Selectable}
    class:acting={mark === CardMark.Acting}
    style:--rr={style.fill}
    data-railroad={railroadId}
    {@attach gameSession.motion.target(railroadCardKey(railroadId))}
>
    <div class="band" style:color={view.open ? style.text : 'var(--tp-ink)'}>
        <span class="short">{style.short}</span>
        {#if !view.open}
            <span class="aside">Not open</span>
        {:else if view.wentWest}
            <span class="aside gone">Gone West</span>
        {:else}
            <span class="aside"
                >Treasury <b>${gameSession.motion.shown(treasuryKey(railroadId), view.treasury)}</b
                ></span
            >
        {/if}
    </div>
    <div class="figures" class:muted={!view.open}>
        <span>Income <b>${gameSession.motion.shown(incomeKey(railroadId), view.income)}</b></span>
        {#if view.open}
            <span>Dividend <b>{view.dividend === undefined ? '–' : `$${view.dividend}`}</b></span>
        {/if}
        {#if !view.wentWest}
            <span class="track"
                >Track <i class="cube" style:background={style.fill}></i><b
                    >{gameSession.motion.shown(trackKey(railroadId), view.cubesLeft)}</b
                ></span
            >
        {/if}
    </div>
    <div class="circles" role="img" aria-label={certificates}>
        {#each held as playerId, index (index)}
            <SeatChip {playerId} size={pane ? 22 : 18} named={false} />
        {/each}
        {#each { length: view.unsold }, index (index)}
            <svg class="unsold" class:large={pane} viewBox="0 0 22 22" aria-hidden="true">
                <circle cx="11" cy="11" r="9.6" stroke-dasharray="2.6 2.1"></circle>
            </svg>
        {/each}
        {#if view.unsold === 0}
            <span class="sold">All sold</span>
        {/if}
    </div>
    {#if mark === CardMark.Selectable}
        <button
            type="button"
            class="pick"
            aria-label="Choose {style.short}"
            disabled={!gameSession.canAct}
            onclick={choose}
        ></button>
    {/if}
</div>

<style>
    .card {
        position: relative;
        display: flex;
        flex-direction: column;
        min-width: 0;
        overflow: hidden;
        border: 1.5px solid var(--tp-line);
        border-radius: 7px;
        background: var(--tp-panel);
        color: var(--tp-ink);
    }

    .band {
        display: flex;
        gap: 6px;
        justify-content: space-between;
        padding: 3px 8px;
        background: var(--rr);
        font-size: 13px;
        font-weight: 800;
        white-space: nowrap;
    }

    .aside {
        font-size: 12px;
        font-weight: 700;
    }

    .gone {
        font-size: 11px;
        letter-spacing: 0.06em;
        text-transform: uppercase;
    }

    /* Gone West: the band hatched in the railroad's colour. */
    .west .band {
        background:
            repeating-linear-gradient(135deg, transparent 0 10px, var(--tp-hatch) 10px 20px),
            var(--rr);
    }

    /* The T&P before it opens: a grey band edged in black. */
    .closed .band {
        border-left: 8px solid var(--rr);
        background: var(--tp-disabled-fill);
    }

    .figures {
        display: flex;
        flex-wrap: wrap;
        column-gap: 10px;
        padding: 3px 7px 1px;
        font-size: 11.5px;
        white-space: nowrap;
    }

    .figures b {
        font-weight: 800;
    }

    .muted {
        color: var(--tp-muted);
    }

    .track {
        display: inline-flex;
        gap: 3px;
        align-items: center;
    }

    .cube {
        display: inline-block;
        width: 11px;
        height: 11px;
        border: 1px solid var(--tp-cube-edge);
        border-radius: 2px;
    }

    .circles {
        display: flex;
        flex-wrap: wrap;
        gap: 3px;
        align-items: center;
        min-height: 25px;
        padding: 3px 8px 4px;
    }

    .unsold {
        flex: none;
        width: 18px;
        height: 18px;
        fill: none;
        stroke: var(--tp-unsold-ring);
        stroke-width: 1.7;
    }

    .unsold.large {
        width: 22px;
        height: 22px;
    }

    .sold {
        margin-left: 4px;
        color: var(--tp-muted);
        font-size: 11.5px;
        font-weight: 700;
        white-space: nowrap;
    }

    /* The pane spreads the figures across the card. */
    .pane .band {
        padding: 5px 10px;
        font-size: 15px;
    }

    .pane .aside {
        font-size: 14px;
    }

    .pane .figures {
        justify-content: space-between;
        padding: 4px 10px 1px;
        font-size: 14px;
    }

    .pane .circles {
        padding: 3px 10px 6px;
    }

    /* A pickable card: a solid gold edge; the acting railroad: a dark outline. Drawn over the
       card so nothing inside moves. */
    .selectable::after,
    .acting::after {
        position: absolute;
        inset: 0;
        border-radius: 6px;
        content: '';
        pointer-events: none;
    }

    .selectable::after {
        border: 3px solid var(--tp-gold);
    }

    .acting::after {
        border: 2.5px solid var(--tp-ink);
    }

    .pick {
        position: absolute;
        inset: 0;
        cursor: pointer;
    }
</style>
