<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { describeAction } from '$lib/utils/describeAction.js'
    import { viewedStep } from '$lib/utils/history.js'
    import ActionPanel from './ActionPanel.svelte'
    import AuctionPanel from './AuctionPanel.svelte'
    import Band from './Band.svelte'
    import GameEndPanel from './GameEndPanel.svelte'
    import WaitingView from './WaitingView.svelte'

    const gameSession = getGameSession()

    // In the history view, the step behind the state on screen, in one line.
    const step = $derived.by(() => {
        if (!gameSession.isViewingHistory) return undefined
        const action = viewedStep(gameSession.actions)
        return action
            ? describeAction(action, (playerId) => gameSession.getPlayerName(playerId))
            : undefined
    })
</script>

<!-- One band and one row; the panel follows whose step it is, never the save in flight. -->
{#if gameSession.isViewingHistory}
    <Band title="History" />
    <p class="step" data-testid="history-step">{step ?? 'The game begins'}</p>
{:else if gameSession.gameState.result !== undefined}
    <GameEndPanel />
{:else if gameSession.auction}
    <AuctionPanel auction={gameSession.auction} />
{:else if gameSession.myStep}
    <ActionPanel />
{:else}
    <WaitingView />
{/if}

<style>
    .step {
        margin: 0;
        padding: 8px 12px;
        color: var(--tp-ink);
        font-size: 15px;
        overflow-wrap: anywhere;
    }

    @media (max-width: 639px) {
        .step {
            padding: 6px 10px;
            font-size: 14px;
        }
    }
</style>
