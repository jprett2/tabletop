<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import SeatChip from './SeatChip.svelte'

    const gameSession = getGameSession()
</script>

<!-- For a seat that is not acting: the band above says what is under way; this names who the
     table waits on. -->
<div class="waiting">
    {#if gameSession.actingPlayerId}
        <SeatChip playerId={gameSession.actingPlayerId} />
        <span>Waiting for {gameSession.getPlayerName(gameSession.actingPlayerId)}</span>
    {/if}
</div>

<style>
    .waiting {
        display: flex;
        gap: 8px;
        align-items: center;
        min-width: 0;
        color: var(--sp-muted);
        font-style: italic;
    }

    span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
</style>
