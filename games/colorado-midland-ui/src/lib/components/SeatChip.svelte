<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    // A seat as a circle in its colour with its initial; the accessible name is the player's name.
    // `now` rings the seat to act in ink.
    let {
        playerId,
        now = false,
        small = false
    }: { playerId: string; now?: boolean; small?: boolean } = $props()

    const gameSession = getGameSession()
</script>

<span
    class="chip"
    class:now
    class:small
    role="img"
    aria-label={gameSession.getPlayerName(playerId)}
    style:--seat={gameSession.colors.getPlayerBgColorValue(playerId)}
    style:--seat-ink={gameSession.colors.getPlayerTextColorValue(playerId)}
    >{gameSession.playerInitial(playerId)}</span
>

<style>
    .chip {
        display: inline-grid;
        flex: none;
        place-items: center;
        width: 24px;
        height: 24px;
        border: 1px solid rgb(0 0 0 / 25%);
        border-radius: 50%;
        background: var(--seat);
        color: var(--seat-ink);
        font-size: 12px;
        font-weight: 800;
        line-height: 1;
    }

    .small {
        width: 18px;
        height: 18px;
        font-size: 10px;
    }

    .now {
        box-shadow:
            0 0 0 2px var(--cm-panel),
            0 0 0 4px var(--cm-ink);
    }
</style>
