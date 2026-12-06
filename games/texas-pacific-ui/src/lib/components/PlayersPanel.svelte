<script lang="ts">
    import { PlayerName } from '@tabletop/frontend-components'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const gameSession = getGameSession()
</script>

<div class="flex shrink-0 grow-0 flex-col gap-2">
    {#each gameSession.gameState.players as playerState (playerState.playerId)}
        <div
            class="rounded-lg px-4 py-1 text-center font-medium {gameSession.colors.getPlayerBgColor(
                playerState.playerId
            )} {gameSession.colors.getPlayerTextColor(playerState.playerId)}"
        >
            <PlayerName playerId={playerState.playerId} />
        </div>
    {/each}
</div>
