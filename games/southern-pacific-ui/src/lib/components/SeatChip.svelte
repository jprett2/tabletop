<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    let {
        playerId,
        size = 24,
        ring = 'none'
    }: { playerId: string; size?: number; ring?: 'none' | 'ink' } = $props()

    const gameSession = getGameSession()
</script>

<!-- A seat: its colour and initial; the accessible name carries the player's name. -->
<span
    class="chip"
    class:ring-ink={ring === 'ink'}
    role="img"
    aria-label={gameSession.getPlayerName(playerId)}
    style:width="{size}px"
    style:height="{size}px"
    style:font-size="{Math.round(size * 0.5)}px"
    style:background={gameSession.colors.getPlayerUiColor(playerId)}
    style:color={gameSession.colors.getPlayerTextColorValue(playerId)}
    >{gameSession.playerInitial(playerId)}</span
>

<style>
    .chip {
        display: inline-grid;
        flex: none;
        place-items: center;
        border: 1px solid var(--sp-cube-edge);
        border-radius: 50%;
        font-weight: 800;
        line-height: 1;
    }

    .ring-ink {
        box-shadow:
            0 0 0 2px var(--sp-panel),
            0 0 0 4px var(--sp-ink);
    }
</style>
