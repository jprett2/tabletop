<script lang="ts">
    import { MediaQuery } from 'svelte/reactivity'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import ActionPanel from './ActionPanel.svelte'
    import Band from './Band.svelte'
    import EndPanel from './EndPanel.svelte'
    import WaitingView from './WaitingView.svelte'

    const gameSession = getGameSession()

    // A phone lists the awards under the ranking; a desktop shows them on the map's margin panel.
    const phone = new MediaQuery('(width < 40rem)')
</script>

<!-- Exactly one view: the history band, the end panel, the acting player's panel, or the
     waiting view. -->
{#if gameSession.isViewingHistory}
    <Band prompt={gameSession.historyLine ?? 'History'} />
{:else if gameSession.gameState.result}
    <EndPanel awards={phone.current} />
{:else if gameSession.myStep}
    <ActionPanel />
{:else}
    <WaitingView />
{/if}
