<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { BUILD_LIMITS } from '$lib/utils/actionTrack.js'
    import { ACTION_LABEL, FINAL, PANEL, turnLabel } from '$lib/utils/wording.js'
    import BusinessInterests from './BusinessInterests.svelte'
    import SeatChip from './SeatChip.svelte'

    // Beside the map (or in a phone's right pane): the turn and seat order, the Actions panel with
    // every remaining player's marker, the Build limit strip, and the Business Interests, which
    // take the rest of the height.
    let { pane = false }: { pane?: boolean } = $props()

    const gameSession = getGameSession()

    const limit = $derived(gameSession.gameState.buildLimit)
</script>

<div class="side" class:pane data-side-column>
    <section class="panel status" aria-label="Turn order" data-turn-order>
        <span class="turn"
            >{gameSession.gameState.result ? FINAL : turnLabel(gameSession.turnNumber)}</span
        >
        <span class="seats">
            {#each gameSession.statusSeats as seat (seat.playerId)}
                <span class="seat" class:acting={seat.acting} class:out={seat.out}>
                    <SeatChip playerId={seat.playerId} size={20} out={seat.out} />
                </span>
            {/each}
        </span>
    </section>
    <section class="panel" aria-label={PANEL.actions} data-actions>
        <h3 class="title">{PANEL.actions}</h3>
        <ul class="rows">
            {#each gameSession.actionRows as row (row.space)}
                <li class="row" data-action-row={row.space}>
                    <span class="label">{ACTION_LABEL[row.space]}</span>
                    <span class="chips">
                        {#each row.playerIds as playerId (playerId)}
                            <SeatChip {playerId} size={18} />
                        {/each}
                    </span>
                </li>
            {/each}
        </ul>
    </section>
    <section class="panel" aria-label={PANEL.buildLimit} data-build-limit={limit}>
        <h3 class="title">{PANEL.buildLimit}</h3>
        <span class="limits">
            {#each BUILD_LIMITS as box (box)}
                <span class="limit" class:current={box === limit} aria-current={box === limit}
                    >{box}</span
                >
            {/each}
        </span>
    </section>
    <BusinessInterests {pane} />
</div>

<style>
    .side {
        display: flex;
        flex-direction: column;
        gap: 8px;
        height: 100%;
        min-height: 0;
    }

    .panel {
        flex: none;
        padding: 7px 10px;
        border: 1px solid var(--br-line);
        border-radius: var(--br-radius);
        background: var(--br-panel);
        color: var(--br-ink);
    }

    .status {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: 40px;
    }

    .turn {
        flex: none;
        font-weight: 700;
    }

    .seats {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-left: auto;
    }

    /* The seat to act is ringed in ink; a removed seat's chip is grey and struck through. */
    .seat {
        display: inline-flex;
        padding: 1px;
        border: 1.5px solid transparent;
        border-radius: 999px;
    }

    .seat.acting {
        border-color: var(--br-ink);
    }

    .seat.out {
        position: relative;
    }

    .seat.out::after {
        position: absolute;
        top: 50%;
        right: -1px;
        left: -1px;
        height: 1.5px;
        background: var(--br-ink);
        content: '';
        transform: rotate(-35deg);
    }

    .title {
        margin: 0 0 4px;
        color: var(--br-muted);
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
    }

    .rows {
        margin: 0;
        padding: 0;
        list-style: none;
    }

    .row {
        display: flex;
        align-items: center;
        gap: 6px;
        min-height: 30px;
        border-bottom: 1px solid var(--br-line);
        font-size: 14px;
    }

    .row:last-child {
        border-bottom: none;
    }

    .label {
        flex: none;
        width: 4.5rem;
    }

    .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 3px;
    }

    .limits {
        display: flex;
        gap: 4px;
    }

    .limit {
        display: inline-flex;
        flex: 1;
        align-items: center;
        justify-content: center;
        height: 24px;
        border: 1px solid var(--br-line);
        border-radius: 4px;
        color: var(--br-muted);
        font-size: 13px;
        font-weight: 600;
    }

    .limit.current {
        border-color: var(--br-ink);
        background: var(--br-ink);
        color: var(--br-on-ink);
    }

    .pane {
        height: auto;
        padding-bottom: 8px;
    }
</style>
