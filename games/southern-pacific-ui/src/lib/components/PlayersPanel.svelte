<script lang="ts">
    import { PlayerName } from '@tabletop/frontend-components'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const gameSession = getGameSession()
</script>

<ul class="space-y-2 text-center">
    {#each gameSession.gameState.turnManager.turnOrder as playerId (playerId)}
        <li class="rounded-lg py-1 {gameSession.colors.getPlayerBgColor(playerId)}">
            <PlayerName {playerId} />
        </li>
    {/each}
</ul>
