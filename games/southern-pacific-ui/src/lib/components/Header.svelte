<script lang="ts">
    import { PlayerName } from '@tabletop/frontend-components'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const gameSession = getGameSession()

    const ended = $derived(
        gameSession.gameState.result !== undefined || gameSession.gameCall !== undefined
    )

    // Undo shows whenever a press would do something; popping a staged pick is local, so only
    // undoing a sent action waits for a save to land.
    const undoShown = $derived(gameSession.hasLocalSelection || gameSession.undoableAction)
    const undoDisabled = $derived(gameSession.busy && !gameSession.hasLocalSelection)
</script>

<div class="header">
    <div class="turn">
        {#if gameSession.isViewingHistory}
            History
        {:else if ended}
            Game over
        {:else if gameSession.isMyTurn}
            Your turn
        {:else if gameSession.actingPlayerId}
            <PlayerName playerId={gameSession.actingPlayerId} possessive /> turn
        {/if}
    </div>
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
        flex: none;
        align-items: center;
        justify-content: space-between;
        height: 44px;
        padding: 0 4px;
        color: var(--sp-ink);
        font-size: 17px;
        font-weight: 600;
        letter-spacing: 0.08em;
        text-transform: uppercase;
    }

    /* A long name is cut short with an ellipsis, on one line; the text keeps the whole name. */
    .turn {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .undo {
        min-height: 34px;
        padding: 0 4px;
        color: var(--sp-ink);
        font-size: 15px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-decoration: underline;
        text-transform: uppercase;
        text-underline-offset: 3px;
    }

    .undo:disabled {
        color: var(--sp-muted);
        cursor: default;
    }

    @media (width < 40rem) {
        .header {
            height: 36px;
            padding: 0 8px;
            font-size: 14px;
        }

        .undo {
            font-size: 13px;
        }
    }
</style>
