<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import ActionPanel from './ActionPanel.svelte'
    import Band from './Band.svelte'
    import EndPanel from './EndPanel.svelte'
    import WaitingView from './WaitingView.svelte'

    const gameSession = getGameSession()
</script>

<!-- Exactly one view: the history band, the end panel, the acting player's panel, or the
     waiting view. -->
{#if gameSession.isViewingHistory}
    <Band prompt={gameSession.historyLine ?? 'History'} />
{:else if gameSession.gameState.result}
    <EndPanel />
{:else if gameSession.myStep}
    <ActionPanel />
{:else}
    <WaitingView />
{/if}
