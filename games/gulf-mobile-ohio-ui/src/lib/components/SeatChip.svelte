<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import SeatCircle from './SeatCircle.svelte'

    // A seat chip with no name beside it (Colorado Midland's SeatChip): the seat's circle with its
    // initial, ringed in ink while the seat is to act; the accessible name is the player's name.
    let { playerId, now = false }: { playerId: string; now?: boolean } = $props()

    const gameSession = getGameSession()
</script>

<span class="chip" class:now role="img" aria-label={gameSession.getPlayerName(playerId)}>
    <SeatCircle {playerId} />
</span>

<style>
    .chip {
        display: inline-flex;
        flex: none;
        border-radius: 50%;
    }

    .now {
        box-shadow:
            0 0 0 2px var(--gmo-panel),
            0 0 0 4px var(--gmo-ink);
    }
</style>
