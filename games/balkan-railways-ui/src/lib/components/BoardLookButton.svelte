<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    let {
        expanded,
        atFoot
    }: {
        // Full screen, where the zoom bar stands 8 px in from the dialog's corner.
        expanded: boolean
        // On a phone the zoom bar sits at the map's foot.
        atFoot: boolean
    } = $props()

    const gameSession = getGameSession()
</script>

<!-- The player's own board look, one button just past the platform's zoom bar, dressed as it is.
     It changes nothing in the game, so a save in flight does not hold it. The zoom bar is 108 px
     wide: three 24 px buttons 8 px apart, 8 px of padding and a 2 px border each side. -->
<button
    type="button"
    class="board-look"
    class:expanded
    class:at-foot={atFoot}
    aria-label="Board look: {gameSession.boardLook}"
    onclick={() => gameSession.toggleBoardLook()}
    data-board-look-button
>
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16">
        <polygon
            points="8,1 14,4.5 14,11.5 8,15 2,11.5 2,4.5"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
        ></polygon>
        {#if gameSession.boardLook === 'atlas'}
            <path
                d="M3 10c2-1.6 3.5 1.2 5 0s3-1.4 5 0"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
            ></path>
        {/if}
    </svg>
    <span>{gameSession.boardLook === 'atlas' ? 'Atlas' : 'Classic'}</span>
</button>

<style>
    .board-look {
        position: absolute;
        top: 0;
        left: 112px;
        z-index: 1;
        display: flex;
        align-items: center;
        gap: 5px;
        height: 36px;
        padding: 0 10px 0 8px;
        border: 2px solid var(--br-control-edge);
        border-radius: 8px;
        background: var(--br-control);
        color: var(--br-on-control);
        font-size: 13px;
        font-weight: 700;
        touch-action: manipulation;
    }

    .board-look.at-foot {
        top: auto;
        bottom: 0;
    }

    .board-look.expanded {
        top: 8px;
        left: 120px;
    }

    .board-look.expanded.at-foot {
        top: auto;
        bottom: 8px;
    }

    .board-look svg {
        display: block;
    }
</style>
