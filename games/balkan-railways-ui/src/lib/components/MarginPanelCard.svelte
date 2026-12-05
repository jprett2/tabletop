<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { panelRect } from '$lib/utils/marginPanel.js'
    import MarginPanel from './board/MarginPanel.svelte'

    // A phone's right pane opens with the map's margin panel, drawn by the same group as on the
    // board, in a small surface of its own at the pane's width.
    const gameSession = getGameSession()

    const rect = $derived(panelRect(gameSession.gameState.orientExpress !== undefined))
</script>

<svg
    class="margin-card"
    viewBox="{rect.x - 1} {rect.y - 1} {rect.width + 2} {rect.height + 2}"
    role="group"
    aria-label="Actions and build limit"
    data-pane-margin-panel
>
    <MarginPanel />
</svg>

<style>
    .margin-card {
        display: block;
        width: 100%;
        height: auto;
        margin-bottom: 8px;
    }
</style>
