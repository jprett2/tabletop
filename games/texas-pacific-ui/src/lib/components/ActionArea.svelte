<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import ActionPanel from './ActionPanel.svelte'
    import AuctionPanel from './AuctionPanel.svelte'
    import Band from './Band.svelte'
    import WaitingView from './WaitingView.svelte'

    const gameSession = getGameSession()
</script>

<!-- One band and one row; the panel follows whose step it is, never the save in flight. -->
{#if gameSession.isViewingHistory}
    <Band title="History" />
{:else if gameSession.gameState.result !== undefined}
    <Band title="Game over" />
{:else if gameSession.auction}
    <AuctionPanel auction={gameSession.auction} />
{:else if gameSession.myStep}
    <ActionPanel />
{:else}
    <WaitingView />
{/if}
