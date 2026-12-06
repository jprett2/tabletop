<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { waitingLine } from '$lib/utils/waiting.js'
    import Band from './Band.svelte'

    const gameSession = getGameSession()

    const line = $derived(
        waitingLine(gameSession.gameState, (playerId) => gameSession.getPlayerName(playerId))
    )
</script>

<div class="waiting-view" data-testid="waiting-view">
    <Band title={line ?? ''} />
</div>
