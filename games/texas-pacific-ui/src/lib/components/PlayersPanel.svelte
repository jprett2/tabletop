<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { seatOrderFrom } from '$lib/utils/players.js'
    import PlayerState from './PlayerState.svelte'

    const gameSession = getGameSession()

    // Turn order, starting from the viewer's own seat unless every seat is at this table.
    const order = $derived(
        seatOrderFrom(
            gameSession.gameState.turnManager.turnOrder,
            gameSession.myPlayerId,
            gameSession.primaryGame.hotseat
        )
    )
</script>

<div class="players" data-testid="players">
    {#each order as playerId (playerId)}
        <PlayerState {playerId} />
    {/each}
</div>

<style>
    .players {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 4px 2px 8px;
    }
</style>
