<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Band from './Band.svelte'
    import WaitingView from './WaitingView.svelte'

    const gameSession = getGameSession()
</script>

<!-- One band and one row; the panel follows whose step it is, never the save in flight. -->
{#if gameSession.isViewingHistory}
    <Band title="History" />
{:else if gameSession.gameState.result !== undefined}
    <Band title="Game over" />
{:else if gameSession.myStep}
    <Band title="Your turn" />
{:else}
    <WaitingView />
{/if}
