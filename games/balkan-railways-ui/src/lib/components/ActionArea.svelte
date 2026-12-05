<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { winnerLine } from '$lib/utils/wording.js'
    import ActionPanel from './ActionPanel.svelte'
    import Band from './Band.svelte'
    import WaitingView from './WaitingView.svelte'

    const gameSession = getGameSession()

    const winners = $derived(
        gameSession.gameState.winningPlayerIds.map((playerId) =>
            gameSession.getPlayerName(playerId)
        )
    )
</script>

<!-- Exactly one view: the history band, the end panel, the acting player's panel, or the
     waiting view. -->
{#if gameSession.isViewingHistory}
    <Band prompt="History" />
{:else if gameSession.gameState.result}
    <Band prompt={winners.length > 0 ? winnerLine(winners) : 'Game over'} figures="Game over" />
{:else if gameSession.myStep}
    <ActionPanel />
{:else}
    <WaitingView />
{/if}
