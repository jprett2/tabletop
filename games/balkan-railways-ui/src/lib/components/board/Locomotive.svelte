<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { PANEL } from '$lib/utils/marginPanel.js'

    // A drawn locomotive in the seat's colour with an ink outline, its top left at the point.
    let { playerId, x, y }: { playerId: string; x: number; y: number } = $props()

    const gameSession = getGameSession()

    // Drawn on a 24 × 15 grid, shown at the panel's locomotive size.
    const SCALE = PANEL.locomotive.width / 24
</script>

<g
    transform="translate({x} {y}) scale({SCALE})"
    role="img"
    aria-label="{gameSession.getPlayerName(playerId)}'s locomotive"
    data-locomotive={playerId}
>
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
</g>
