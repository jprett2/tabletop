<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import ActionPanel from './ActionPanel.svelte'
    import WaitingView from './WaitingView.svelte'

    const gameSession = getGameSession()

    const acting = $derived(
        gameSession.choosingAction || gameSession.building || gameSession.buying
    )
</script>

<!-- One band and at most one row: the history band, the end, the player's own turn, or who the
     table waits for. -->
{#if gameSession.isViewingHistory}
    <div class="band">History</div>
{:else if gameSession.gameState.result !== undefined || gameSession.gameCall !== undefined}
    <div class="band">Game over</div>
{:else if acting}
    <ActionPanel />
{:else}
    <WaitingView />
{/if}

<style>
    .band {
        min-height: 36px;
        padding: 7px 12px;
        background: var(--sn-band);
        color: var(--sn-on-band);
        font-size: 16px;
        font-weight: 700;
    }

    @media (width < 40rem) {
        .band {
            padding: 6px 10px;
            font-size: 15px;
        }
    }
</style>
