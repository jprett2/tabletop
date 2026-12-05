<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { historyRounds, lineForAction } from '$lib/utils/history.js'
    import ActionPanel from './ActionPanel.svelte'
    import EndPanel from './EndPanel.svelte'
    import HistoryLine from './HistoryLine.svelte'
    import WaitingView from './WaitingView.svelte'

    const gameSession = getGameSession()

    const acting = $derived(
        gameSession.choosingAction || gameSession.building || gameSession.buying
    )

    // In History View, the turn that led to the state on screen, as the history panel words it.
    const shownTurn = $derived(
        gameSession.isViewingHistory
            ? lineForAction(
                  historyRounds(gameSession.actions, gameSession.board, (playerId) =>
                      gameSession.getPlayerName(playerId)
                  ),
                  gameSession.currentAction
              )
            : undefined
    )
</script>

<!-- One band and at most one row: the history band and the turn on screen, the end, the player's
     own turn, or who the table waits for. -->
{#if gameSession.isViewingHistory}
    <div class="band">History</div>
    <div class="row">
        {#if shownTurn}
            <span><HistoryLine line={shownTurn} /></span>
        {:else}
            <span class="hint">Setup</span>
        {/if}
    </div>
{:else if gameSession.endSummary}
    <EndPanel summary={gameSession.endSummary} />
{:else if gameSession.gameState.result !== undefined || gameSession.gameCall !== undefined}
    <!-- A game ended by a call has no scores to rank. -->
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

    .row {
        display: flex;
        align-items: center;
        min-height: 54px;
        padding: 9px 12px;
        overflow-wrap: anywhere;
    }

    .hint {
        color: var(--sn-muted);
        font-style: italic;
    }

    @media (width < 40rem) {
        .band {
            padding: 6px 10px;
            font-size: 15px;
        }

        .row {
            min-height: 46px;
            padding: 6px 10px;
        }
    }
</style>
