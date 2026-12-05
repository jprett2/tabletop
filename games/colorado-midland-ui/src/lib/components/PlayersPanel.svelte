<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import PlayerCard from './PlayerCard.svelte'

    const gameSession = getGameSession()
</script>

<!-- One card a seat, in seat order. -->
<div class="players">
    {#each gameSession.gameState.players as playerState (playerState.playerId)}
        <PlayerCard playerId={playerState.playerId} />
    {/each}
</div>

<style>
    .players {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }
</style>
