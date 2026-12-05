<script lang="ts">
    import { endCashKey } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import SeatChip from './SeatChip.svelte'

    const gameSession = getGameSession()
</script>

<!-- The end of the game: every seat ranked by cash, the winner outlined, and one plain line
     naming the tiebreak when the most cash was tied. -->
<ol class="ranking" aria-label="Final cash">
    {#each gameSession.ranking as seat (seat.playerId)}
        <li class="seat" class:winner={seat.winner}>
            <span class="place">{seat.place}</span>
            <SeatChip playerId={seat.playerId} size={24} />
            <span class="name">{gameSession.getPlayerName(seat.playerId)}</span>
            <span class="cash"
                >${gameSession.motion.shown(endCashKey(seat.playerId), seat.cash)}</span
            >
        </li>
    {/each}
</ol>
{#if gameSession.tiebreak}
    <p class="tiebreak">{gameSession.tiebreak}</p>
{/if}

<style>
    .ranking {
        display: grid;
        flex: 1 1 100%;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 8px;
        min-width: 0;
        margin: 0;
        padding: 0;
        list-style: none;
    }

    .seat {
        display: flex;
        gap: 8px;
        align-items: center;
        min-width: 0;
        min-height: 38px;
        padding: 4px 10px;
        border: 1px solid var(--sp-line);
        border-radius: 7px;
    }

    .seat.winner {
        border: 2px solid var(--sp-ink);
    }

    .place {
        flex: none;
        color: var(--sp-muted);
        font-weight: 700;
    }

    .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        font-weight: 600;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .cash {
        flex: none;
        font-size: 17px;
        font-weight: 800;
    }

    .tiebreak {
        flex: 1 1 100%;
        margin: 0;
        color: var(--sp-muted);
        font-size: 13px;
    }

    @media (width < 40rem) {
        .ranking {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 6px;
        }

        .seat {
            gap: 5px;
            padding: 4px 7px;
        }

        .cash {
            font-size: 16px;
        }
    }
</style>
