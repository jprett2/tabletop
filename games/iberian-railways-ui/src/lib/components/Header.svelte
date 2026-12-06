<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const gameSession = getGameSession()

    const whose = $derived.by(() => {
        if (gameSession.isViewingHistory) {
            return 'History'
        }
        if (gameSession.gameState.result) {
            return 'Game over'
        }
        const acting = gameSession.actingPlayerId
        if (gameSession.isMyTurn || acting === undefined) {
            return 'Your turn'
        }
        return `${gameSession.getPlayerName(acting)}'s turn`
    })
</script>

<div class="header">
    <span class="whose" data-turn-whose>{whose}</span>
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
        min-height: 40px;
        padding: 0 4px;
        color: var(--br-ink);
    }

    .whose {
        overflow: hidden;
        font-size: 14px;
        font-weight: 800;
        letter-spacing: 0.12em;
        text-overflow: ellipsis;
        text-transform: uppercase;
        white-space: nowrap;
    }

    .undo {
        min-height: 34px;
        padding: 2px 14px;
        border: 2px solid var(--br-ink);
        border-radius: 999px;
        background: var(--br-panel);
        color: var(--br-ink);
        font-size: 13px;
        font-weight: 800;
        letter-spacing: 0.12em;
        text-transform: uppercase;
    }

    .undo:disabled {
        border-color: var(--br-disabled-line);
        background: var(--br-disabled-fill);
        color: var(--br-disabled);
    }

    .undo:focus-visible {
        outline: 2px solid var(--br-ink);
        outline-offset: 2px;
    }
</style>
