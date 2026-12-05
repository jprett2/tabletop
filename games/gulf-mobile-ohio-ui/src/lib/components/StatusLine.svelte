<script lang="ts">
    import { vpKey } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import SeatChip from './SeatChip.svelte'

    // A phone's status line under the map: the progress line, then the seat chips in turn order,
    // the seat to act ringed, each with its VP under it. The status block itself is in the right
    // pane, a swipe away.
    const gameSession = getGameSession()

    const view = $derived(gameSession.tableStatus)
    const vpOf = $derived(new Map(gameSession.playerCards.map((card) => [card.playerId, card.vp])))
</script>

<section class="status-line" aria-label="Status">
    <p class="progress">{view.progress}</p>
    <ul class="seats">
        {#each view.seatIds as playerId (playerId)}
            <li>
                <SeatChip {playerId} now={playerId === view.actingId} />
                <b class="vp" {@attach gameSession.motion.target(vpKey(playerId))}
                    >{gameSession.motion.shown(vpKey(playerId), vpOf.get(playerId))}</b
                >
            </li>
        {/each}
    </ul>
</section>

<style>
    .status-line {
        display: flex;
        gap: 10px;
        align-items: center;
        justify-content: space-between;
        padding: 7px 10px 6px;
        border: 1px solid var(--gmo-line);
        border-radius: 10px;
        background: var(--gmo-panel);
        color: var(--gmo-ink);
    }

    .progress {
        min-width: 0;
        margin: 0;
        font-size: 13.5px;
        font-weight: 700;
        line-height: 1.25;
    }

    .seats {
        display: flex;
        flex: none;
        gap: 7px;
        margin: 0;
        padding: 3px 3px 0;
        list-style: none;
    }

    li {
        display: flex;
        flex-direction: column;
        gap: 1px;
        align-items: center;
    }

    .vp {
        font-size: 12.5px;
        font-weight: 800;
        font-variant-numeric: tabular-nums;
        line-height: 1.1;
    }
</style>
