<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    let gameSession = getGameSession()

    let seats = $derived(
        gameSession.gameState.turnManager.turnOrder.map((playerId) => ({
            playerId,
            name:
                gameSession.game.players.find((player) => player.id === playerId)?.name ?? playerId
        }))
    )
</script>

<div class="space-y-2 rounded-lg text-center">
    {#each seats as seat (seat.playerId)}
        <div
            class="rounded-lg px-4 py-1 font-medium {gameSession.colors.getPlayerBgColor(
                seat.playerId
            )} {gameSession.colors.getPlayerTextColor(seat.playerId)}"
        >
            {seat.name}
        </div>
    {/each}
</div>
