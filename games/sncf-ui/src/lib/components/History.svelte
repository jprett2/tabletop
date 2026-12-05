<script lang="ts">
    import { PlayerName } from '@tabletop/frontend-components'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const gameSession = getGameSession()
    const newestFirst = $derived(gameSession.actions.toReversed())
</script>

<div class="flex h-full min-h-[300px] flex-col overflow-auto rounded-lg border p-2 text-left">
    {#each newestFirst as action (action.id)}
        <div class="text-sm">
            {#if action.playerId}
                <PlayerName playerId={action.playerId} />
            {/if}
        </div>
    {/each}
</div>
