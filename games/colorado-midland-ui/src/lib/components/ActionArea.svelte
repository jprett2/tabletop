<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import ActionPanel from './ActionPanel.svelte'
    import WaitingView from './WaitingView.svelte'

    const gameSession = getGameSession()

    const acting = $derived(
        gameSession.choosingFirstRailroad ||
            gameSession.placingClaim ||
            gameSession.choosingAction ||
            gameSession.building
    )
</script>

{#if gameSession.isViewingHistory}
    <div class="band">History</div>
{:else if gameSession.gameState.result !== undefined}
    <div class="band">{gameSession.winnerLine}</div>
{:else if acting}
    <ActionPanel />
{:else}
    <WaitingView />
{/if}

<style>
    .band {
        min-height: 36px;
        padding: 7px 12px;
        background: var(--cm-band);
        color: var(--cm-on-band);
        font-size: 16px;
        font-weight: 700;
    }
</style>
