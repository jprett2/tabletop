<script lang="ts">
    import { statusSeatKey, vpKey } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Locomotive from './Locomotive.svelte'
    import SeatChip from './SeatChip.svelte'

    const gameSession = getGameSession()
</script>

<!-- The round and the nearest end condition, the turn order from the Locomotive with the seat to
     act ringed, and the claims out of play. On a phone each chip carries the seat's VP. -->
<section class="status" aria-label="Status">
    <div class="progress">{gameSession.progressLine}</div>
    <div class="order">
        <Locomotive />
        {#each gameSession.turnOrder as playerId (playerId)}
            <span class="seat" {@attach gameSession.motion.target(statusSeatKey(playerId))}>
                <SeatChip {playerId} now={playerId === gameSession.actingPlayerId} />
                <span class="vp" {@attach gameSession.motion.target(vpKey(playerId))}
                    >{gameSession.motion.shown(vpKey(playerId), gameSession.vpOf(playerId))}</span
                >
            </span>
        {/each}
    </div>
    <div class="out">
        {gameSession.setAsideCount} claims set aside · {gameSession.discardCount} discarded
    </div>
</section>

<style>
    .status {
        display: flex;
        flex-direction: column;
        gap: 6px;
        justify-content: center;
        padding: 8px 10px;
        border: 1px solid var(--cm-line);
        border-radius: 10px;
        background: var(--cm-panel);
        color: var(--cm-ink);
    }

    .progress {
        font-size: 14px;
        font-weight: 700;
    }

    .order {
        display: flex;
        gap: 7px;
        align-items: center;
    }

    .seat {
        display: inline-flex;
        flex-direction: column;
        gap: 1px;
        align-items: center;
    }

    .vp {
        display: none;
        font-size: 12px;
        font-weight: 800;
    }

    .out {
        color: var(--cm-muted);
        font-size: 12px;
    }

    @media (width < 40rem) {
        .status {
            flex-direction: row;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            padding: 6px 10px;
        }

        .progress {
            max-width: 150px;
            font-size: 13px;
        }

        .order {
            align-items: flex-start;
        }

        .vp {
            display: block;
        }

        .out {
            display: none;
        }
    }
</style>
