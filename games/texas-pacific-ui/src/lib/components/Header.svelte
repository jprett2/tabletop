<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { turnLabel } from '$lib/utils/turnLabel.js'

    const gameSession = getGameSession()

    // Bids hand the table to other players within one player's turn.
    const label = $derived(
        turnLabel({
            viewingHistory: gameSession.isViewingHistory,
            ended: gameSession.gameState.result !== undefined,
            myTurn: gameSession.isMyTurn,
            actingPlayerId:
                gameSession.gameState.activePlayerIds[0] ??
                gameSession.gameState.turnManager.currentTurn()?.playerId
        })
    )

    // Undo shows whenever a press would do something; while a save is in flight only a staged
    // choice may be popped, so it is disabled with nothing staged.
    const undoShown = $derived(
        label.kind !== 'end' &&
            (gameSession.hasLocalSelection || gameSession.undoableAction !== undefined)
    )
    const undoDisabled = $derived(gameSession.busy && !gameSession.hasLocalSelection)
</script>

<div class="header">
    <h2 class="turn">
        {#if label.kind === 'history'}
            History
        {:else if label.kind === 'end'}
            Game over
        {:else if label.kind === 'yours'}
            Your turn
        {:else if label.kind === 'seat'}
            {gameSession.getPlayerName(label.playerId)}’s turn
        {/if}
    </h2>
    {#if undoShown}
        <button
            type="button"
            class="undo"
            disabled={undoDisabled}
            onclick={() => gameSession.undo()}>Undo</button
        >
    {/if}
</div>

<style>
    .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        height: 44px;
        padding: 0 8px;
        color: var(--tp-ink);
    }

    .turn {
        overflow: hidden;
        font-size: 17px;
        font-weight: 600;
        letter-spacing: 0.08em;
        text-overflow: ellipsis;
        text-transform: uppercase;
        white-space: nowrap;
    }

    .undo {
        min-height: 34px;
        padding: 0 4px;
        color: var(--tp-ink);
        font-size: 15px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-decoration: underline;
        text-transform: uppercase;
        text-underline-offset: 3px;
    }

    .undo:disabled {
        color: var(--tp-disabled);
        cursor: default;
    }

    @media (max-width: 639px) {
        .header {
            height: 36px;
            padding: 0 6px;
        }

        .turn {
            font-size: 14px;
        }

        .undo {
            font-size: 13px;
        }
    }
</style>
