<script lang="ts">
    import { bullCardKey, cashKey, statusSeatKey } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { railroadShortName } from '$lib/utils/mapNames.js'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'
    import BullMarketCardMark from './BullMarketCardMark.svelte'
    import SeatChip from './SeatChip.svelte'

    let { compact = false }: { compact?: boolean } = $props()

    const gameSession = getGameSession()

    const progress = $derived(gameSession.progress)
    const holderId = $derived(gameSession.gameState.bullMarketHolderId)
</script>

<!-- Where the game stands: the round, how near each end is, the railroads in order, and each
     seat's cash with the seat to act ringed. -->
<section class="status" class:compact aria-label="Status">
    <div class="lines">
        <div class="round">{progress.label}</div>
        <!-- Each figure whole: a narrow line breaks only between the two. -->
        <div class="ends">
            <span class="figure">Cubes {progress.cubesPlaced} of {progress.cubesTotal} ·</span>
            <span class="figure">Shares {progress.sharesHeld} of {progress.sharesTotal}</span>
        </div>
    </div>
    {#if !compact}
        <div class="strip">
            {#each gameSession.railroadStrip as entry (entry.railroadId)}
                <span class="railroad" class:current={entry.current} class:done={entry.done}>
                    <i style:background={RAILROAD_STYLE[entry.railroadId].fill}></i>
                    {railroadShortName(entry.railroadId)}
                </span>
            {/each}
        </div>
    {/if}
    <div class="seats">
        {#each gameSession.seatCash as seat (seat.playerId)}
            <span class="seat">
                <span
                    class="chip-slot"
                    {@attach gameSession.motion.target(statusSeatKey(seat.playerId))}
                    ><SeatChip
                        playerId={seat.playerId}
                        ring={seat.playerId === gameSession.actingPlayerId ? 'ink' : 'none'}
                    /></span
                >
                {#if seat.playerId === holderId}
                    <span
                        class="card-mark"
                        {@attach gameSession.motion.target(bullCardKey(seat.playerId))}
                        ><BullMarketCardMark width={14} /></span
                    >
                {/if}
                <span class="cash" {@attach gameSession.motion.target(cashKey(seat.playerId))}
                    >${gameSession.motion.shown(cashKey(seat.playerId), seat.cash)}</span
                >
            </span>
        {/each}
    </div>
</section>

<style>
    .status {
        display: flex;
        flex: none;
        flex-direction: column;
        gap: 7px;
        padding: 9px 12px;
        border: 1px solid var(--sp-line);
        border-radius: 10px;
        background: var(--sp-panel);
    }

    .round {
        font-size: 15px;
        font-weight: 800;
    }

    .ends {
        color: var(--sp-muted);
        font-size: 12.5px;
        font-weight: 600;
    }

    .strip {
        display: flex;
        gap: 5px;
    }

    .railroad {
        display: flex;
        flex: 1;
        flex-direction: column;
        gap: 1px;
        align-items: center;
        color: var(--sp-muted);
        font-size: 10px;
        font-weight: 700;
    }

    .railroad i {
        display: block;
        width: 100%;
        height: 12px;
        border: 1px solid var(--sp-cube-edge);
        border-radius: 3px;
    }

    .railroad.done i {
        opacity: 0.35;
    }

    .railroad.current {
        color: var(--sp-ink);
    }

    .railroad.current i {
        box-shadow:
            0 0 0 1.5px var(--sp-panel),
            0 0 0 3.5px var(--sp-ink);
    }

    .seats {
        display: flex;
        gap: 9px;
        align-items: center;
    }

    .seat {
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 1px;
        align-items: center;
    }

    .chip-slot {
        display: flex;
    }

    .card-mark {
        position: absolute;
        top: -6px;
        right: -10px;
    }

    .cash {
        font-size: 12px;
        font-weight: 800;
    }

    .status.compact {
        flex-direction: row;
        gap: 6px;
        align-items: center;
        justify-content: space-between;
        padding: 6px 10px;
    }

    .figure {
        white-space: nowrap;
    }

    .compact .round {
        font-size: 13px;
    }

    .compact .ends {
        font-size: 11.5px;
    }

    .compact .seats {
        gap: 7px;
    }
</style>
