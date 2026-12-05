<script lang="ts">
    import {
        cubesLeftKey,
        cubesRowKey,
        saleSpaceKey,
        statusSeatKey
    } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { COLOUR_STYLE } from '$lib/utils/style.js'
    import SeatChip from './SeatChip.svelte'

    // The status block beside the map (Colorado Midland's StatusBlock): the progress line, the
    // seats in turn order with the seat to act ringed, the Common Share Sale marker, and Cubes left,
    // a figure and a square per cube for each colour. During a charter's colour choice the tied
    // rows are gold-edged and pressable, as the colour buttons are.
    const gameSession = getGameSession()

    const view = $derived(gameSession.tableStatus)
    const SALE_SPACES = ['Start', '1', '2']

    // While a change plays, the marker's space and the cubes left as the change has them.
    const motion = gameSession.motion
    const marker = $derived(motion.saleMarker(view.saleMarker))
</script>

<section class="status" aria-label="Status">
    <p class="progress">{view.progress}</p>
    <div class="seats">
        {#each view.seatIds as playerId (playerId)}
            <span class="seat" {@attach motion.target(statusSeatKey(playerId))}
                ><SeatChip {playerId} now={playerId === view.actingId} /></span
            >
        {/each}
    </div>

    <h3 class="heading">Common share sales</h3>
    <ol class="sales">
        {#each SALE_SPACES as space, index (space)}
            <li
                class="space"
                class:marker={index === marker}
                aria-current={index === marker ? 'step' : undefined}
                {@attach motion.target(saleSpaceKey(index))}
            >
                {space}
            </li>
        {/each}
    </ol>

    <h3 class="heading">Cubes left</h3>
    <ul class="cubes">
        {#each view.cubesLeft as row (row.colour)}
            {@const style = COLOUR_STYLE[row.colour]}
            {@const left = motion.shown(cubesLeftKey(row.colour), row.left)}
            {#snippet line()}
                <span class="sr-only">{style.name}</span>
                <b class="left">{left}</b>
                <span class="squares" aria-hidden="true">
                    {#each { length: left }, index (index)}
                        <span class="square" style:background={style.fill}></span>
                    {/each}
                </span>
            {/snippet}
            <li {@attach motion.target(cubesRowKey(row.colour))}>
                {#if row.tied}
                    <button
                        type="button"
                        class="row tied"
                        disabled={!gameSession.canAct}
                        onclick={() => gameSession.chooseColour(row.colour)}
                        >{@render line()}</button
                    >
                {:else}
                    <span class="row">{@render line()}</span>
                {/if}
            </li>
        {/each}
    </ul>
</section>

<style>
    .status {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 10px 12px 12px;
        border: 1px solid var(--gmo-line);
        border-radius: 10px;
        background: var(--gmo-panel);
        color: var(--gmo-ink);
    }

    .progress {
        margin: 0;
        font-size: 14px;
        font-weight: 700;
        line-height: 1.25;
    }

    .seats {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        padding: 3px 3px 2px;
    }

    /* A chip's own box, which a change may move. */
    .seat {
        display: inline-flex;
    }

    .heading {
        margin: 6px 0 0;
        color: var(--gmo-muted);
        font-size: 11.5px;
        font-weight: 800;
        letter-spacing: 0.1em;
        text-transform: uppercase;
    }

    /* Start, 1 and 2 on a line; the marker's space filled in ink. */
    .sales {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin: 0;
        padding: 0;
        list-style: none;
    }

    .sales::before {
        position: absolute;
        top: calc(50% - 1px);
        right: 0;
        left: 0;
        height: 2px;
        background: var(--gmo-line);
        content: '';
    }

    .space {
        position: relative;
        display: grid;
        place-items: center;
        width: 34px;
        height: 34px;
        border: 2px solid var(--gmo-line);
        border-radius: 50%;
        background: var(--gmo-panel);
        font-size: 12px;
        font-weight: 700;
    }

    .space:first-child {
        width: 40px;
        font-size: 11px;
    }

    .space.marker {
        border-color: var(--gmo-ink);
        background: var(--gmo-ink);
        color: var(--gmo-panel);
    }

    .cubes {
        display: flex;
        flex-direction: column;
        gap: 3px;
        margin: 0;
        padding: 0;
        list-style: none;
    }

    .row {
        display: flex;
        gap: 8px;
        align-items: flex-start;
        width: 100%;
        padding: 2px 4px;
        border: 2px solid transparent;
        border-radius: 6px;
        background: transparent;
        color: var(--gmo-ink);
        font: inherit;
        text-align: left;
    }

    .row.tied {
        border-color: var(--gmo-gold);
        background: var(--gmo-gold-fill);
        cursor: pointer;
    }

    .row.tied:disabled {
        cursor: default;
    }

    .left {
        flex: none;
        width: 22px;
        font-size: 13px;
        font-variant-numeric: tabular-nums;
        line-height: 16px;
        text-align: right;
    }

    .squares {
        display: flex;
        flex-wrap: wrap;
        gap: 2px;
        padding-top: 3px;
    }

    .square {
        width: 8px;
        height: 8px;
        box-sizing: border-box;
        border: 1px solid var(--gmo-ink);
        border-radius: 1.5px;
    }
</style>
