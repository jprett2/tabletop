<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    // A seat as a circle in its colour with its initial (Prairie Railroads' SeatCircle). The holder
    // names the seat; the circle is decorative.
    let {
        playerId,
        out = false
    }: {
        playerId: string
        // A seat out of an auction: a grey outline, drawn by colour, not opacity.
        out?: boolean
    } = $props()

    const gameSession = getGameSession()

    const name = $derived(gameSession.getPlayerName(playerId))
</script>

<span
    class="seat-circle"
    class:out
    aria-hidden="true"
    style:background={out ? undefined : gameSession.colors.getPlayerUiColor(playerId)}
    style:color={out ? undefined : gameSession.colors.getPlayerTextColorValue(playerId)}
    >{name.slice(0, 1).toUpperCase()}</span
>

<style>
    .seat-circle {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        width: var(--circle-size, 28px);
        height: var(--circle-size, 28px);
        box-sizing: border-box;
        border-radius: 50%;
        box-shadow: inset 0 0 0 1px var(--gmo-ink);
        font-size: var(--circle-font, 14px);
        font-weight: 700;
        line-height: 1;
    }

    .seat-circle.out {
        background: var(--gmo-panel);
        box-shadow: inset 0 0 0 1.5px var(--gmo-out);
        color: var(--gmo-out);
    }
</style>
