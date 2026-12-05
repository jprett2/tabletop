<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    // The margin panel's locomotive in small, for the players panel; the card names the action.
    let { playerId }: { playerId: string } = $props()

    const gameSession = getGameSession()
</script>

<svg class="locomotive" width="19" height="12" viewBox="0 0 24 15" aria-hidden="true">
    <path
        d="M1 10h19V7h-3V2h-6v5H6V4H3v6z"
        fill={gameSession.colors.getPlayerUiColor(playerId)}
        stroke="var(--br-ink)"
        stroke-width="1"
    ></path>
    <rect
        x="17.5"
        y="0.5"
        width="3"
        height="5"
        fill={gameSession.colors.getPlayerUiColor(playerId)}
        stroke="var(--br-ink)"
        stroke-width="1"
    ></rect>
    <circle cx="6" cy="12" r="2.4" fill="var(--br-ink)"></circle>
    <circle cx="14" cy="12" r="2.4" fill="var(--br-ink)"></circle>
</svg>

<style>
    .locomotive {
        flex: none;
    }
</style>
