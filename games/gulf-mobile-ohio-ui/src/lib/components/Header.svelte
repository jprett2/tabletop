<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const gameSession = getGameSession()

    const label = $derived.by(() => {
        if (gameSession.isViewingHistory) return 'History'
        if (gameSession.gameState.result !== undefined) return 'Game over'
        if (gameSession.isMyTurn) return 'Your turn'
        const playerId = gameSession.actingPlayerId
        return playerId ? `Waiting for ${gameSession.getPlayerName(playerId)}` : ''
    })
</script>

<div class="header">
    <div class="turn">{label}</div>
    {#if gameSession.undoShown}
        <button
            type="button"
            class="undo"
            disabled={gameSession.busy}
            onclick={() => gameSession.undo()}>Undo</button
        >
    {/if}
</div>

<style>
    .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        height: 44px;
        padding: 0 14px;
        color: var(--gmo-ink);
        font-size: 17px;
        font-weight: 600;
        letter-spacing: 0.08em;
        text-transform: uppercase;
    }

    .turn {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .undo {
        flex: none;
        min-height: 34px;
        padding: 0 4px;
        color: var(--gmo-ink);
        font-size: 15px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-decoration: underline;
        text-transform: uppercase;
        text-underline-offset: 3px;
    }

    /* While a save is in flight. */
    .undo:disabled {
        color: var(--gmo-disabled);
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
