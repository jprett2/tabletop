<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { BOARD_WIDTH, hexCenter } from '$lib/utils/boardGeometry.js'
    import { CHOICE_ANCHOR_ID } from './Board.svelte'
    import RailroadChoicePopup from './board/RailroadChoicePopup.svelte'

    const gameSession = getGameSession()

    const popup = $derived(gameSession.popupRing)
    // The popup opens on the side of the hex with more of the board.
    const side: 'left' | 'right' = $derived(
        popup && hexCenter(popup.hexId).x > BOARD_WIDTH / 2 ? 'left' : 'right'
    )
</script>

<!-- Drawn outside the board's CSS zoom, which would shrink and misplace it, and inside full
     screen's dialog. -->
{#if popup}
    {#key popup.hexId}
        <RailroadChoicePopup
            railroadIds={popup.railroadIds}
            reference="#{CHOICE_ANCHOR_ID}"
            {side}
            disabled={!gameSession.canAct}
            onChoose={(railroadId) => gameSession.chooseRailroad(railroadId)}
        />
    {/key}
{/if}
