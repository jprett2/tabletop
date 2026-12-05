<script lang="ts">
    import type { RailroadId } from '@tabletop/gulf-mobile-ohio'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { COLOUR_STYLE } from '$lib/utils/style.js'

    // A railroad as a pill with its abbreviation, filled in its colour once chartered.
    let { railroadId }: { railroadId: RailroadId } = $props()

    const gameSession = getGameSession()

    const railroad = $derived(gameSession.gameState.railroads[railroadId])
    const style = $derived(
        railroad?.status === 'chartered' ? COLOUR_STYLE[railroad.colour] : undefined
    )
</script>

<span
    class="pill"
    class:filled={style !== undefined}
    style:--fill={style?.fill}
    style:--on-fill={style?.text}
    title={gameSession.railroadName(railroadId)}
    >{gameSession.railroadAbbreviation(railroadId)}</span
>

<style>
    .pill {
        display: inline-block;
        min-width: 26px;
        padding: 1px 5px;
        border: 1px solid var(--gmo-line);
        border-radius: 4px;
        background: var(--gmo-panel-quiet);
        color: var(--gmo-ink);
        font-size: 11.5px;
        font-weight: 800;
        line-height: 15px;
        text-align: center;
        white-space: nowrap;
    }

    .pill.filled {
        border-color: var(--fill);
        background: var(--fill);
        color: var(--on-fill);
    }
</style>
