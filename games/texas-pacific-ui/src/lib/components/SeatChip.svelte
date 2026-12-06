<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    // A circle in the seat's colour with the player's initial; the name is its accessible name
    // unless the chip sits in a line named as a whole.
    let {
        playerId,
        size = 22,
        named = true
    }: { playerId: string; size?: number; named?: boolean } = $props()

    const gameSession = getGameSession()
</script>

<span
    class="chip"
    role={named ? 'img' : undefined}
    aria-label={named ? gameSession.getPlayerName(playerId) : undefined}
    aria-hidden={named ? undefined : 'true'}
    style:width="{size}px"
    style:height="{size}px"
    style:font-size="{Math.round(size / 2)}px"
    style:background={gameSession.colors.getPlayerBgColorValue(playerId)}
    style:color={gameSession.colors.getPlayerTextColorValue(playerId)}
    data-seat={playerId}>{gameSession.playerInitial(playerId)}</span
>

<style>
    .chip {
        display: inline-grid;
        flex: none;
        place-items: center;
        border: 1px solid var(--tp-cube-edge);
        border-radius: 50%;
        font-weight: 800;
        line-height: 1;
    }
</style>
