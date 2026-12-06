<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    // A seat's round chip: its initial in the colour the viewer sees for the seat, the name as its
    // accessible name. A player who is out is grey with a dashed edge.
    let {
        playerId,
        size = 18,
        out = false,
        named = true
    }: { playerId: string; size?: number; out?: boolean; named?: boolean } = $props()

    const gameSession = getGameSession()
</script>

<span
    class="chip"
    class:out
    style:width="{size}px"
    style:height="{size}px"
    style:font-size="{Math.round(size * 0.58)}px"
    style:background={out ? 'var(--br-out)' : gameSession.colors.getPlayerUiColor(playerId)}
    style:color={out ? 'var(--br-chip-ink)' : gameSession.colors.getPlayerTextColorValue(playerId)}
    role={named ? 'img' : undefined}
    aria-label={named ? gameSession.getPlayerName(playerId) : undefined}
    aria-hidden={named ? undefined : 'true'}
    data-seat-chip={playerId}>{gameSession.playerInitial(playerId)}</span
>

<style>
    .chip {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        border: 1.2px solid var(--br-ink);
        border-radius: 999px;
        font-family: var(--br-font-ui);
        font-weight: 800;
        line-height: 1;
    }

    .chip.out {
        border-style: dashed;
    }
</style>
