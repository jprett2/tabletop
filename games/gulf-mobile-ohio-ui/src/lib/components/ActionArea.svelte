<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import ActionPanel from './ActionPanel.svelte'
    import AuctionPanel from './AuctionPanel.svelte'
    import Band from './Band.svelte'
    import GameEndPanel from './GameEndPanel.svelte'

    const gameSession = getGameSession()

    const acting = $derived(
        gameSession.choosingAction ||
            gameSession.choosingColour ||
            gameSession.choosingHome ||
            gameSession.building
    )
</script>

<!-- Exactly one of: the history band, the end panel, the action panel for the player acting, or
     the waiting view. -->
{#if gameSession.isViewingHistory}
    <Band>History</Band>
{:else if gameSession.gameState.result !== undefined || gameSession.motion.endAhead}
    <GameEndPanel />
{:else if gameSession.bidding}
    <AuctionPanel />
{:else if acting}
    <ActionPanel />
{:else}
    <!-- For everyone but the player acting: who the table waits for. -->
    <Band>{gameSession.waitingLine}</Band>
    <div class="row"><span class="gmo-hint">Waiting</span></div>
{/if}

<style>
    .row {
        display: flex;
        align-items: center;
        min-height: 52px;
        padding: 8px 12px;
    }

    @media (width < 40rem) {
        .row {
            padding: 8px 10px;
        }
    }
</style>
