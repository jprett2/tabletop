<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { RAILROAD_STYLE } from '$lib/utils/style.js'

    // The points track: a strip of numbered cells under the map, or, in the phone's pane, two rows
    // under a "Points" heading. Each railroad's cube sits on the cell of its points.
    let { pane = false }: { pane?: boolean } = $props()

    const gameSession = getGameSession()

    const label = $derived(
        gameSession.railroadRows
            .map((row) => `${RAILROAD_STYLE[row.railroadId].name} ${row.points}`)
            .join(', ')
    )
</script>

<section class="points" class:pane aria-label="Points">
    <span class="title" aria-hidden="true">Points</span>
    <ol class="cells" aria-label={label}>
        {#each gameSession.pointsCells as cell (cell.value)}
            <li class="cell" class:fifth={cell.value % 5 === 0} aria-hidden="true">
                {#if cell.value % 5 === 0}<span class="figure">{cell.value}</span>{/if}
                {#if cell.railroadIds.length > 0}
                    <span class="cubes">
                        {#each cell.railroadIds as railroadId (railroadId)}
                            <span
                                class="cube"
                                style:--fill={RAILROAD_STYLE[railroadId].fill}
                                data-railroad={railroadId}
                            ></span>
                        {/each}
                    </span>
                {/if}
            </li>
        {/each}
    </ol>
</section>

<style>
    .points {
        display: flex;
        flex: none;
        gap: 8px;
        align-items: center;
        padding: 6px 8px;
        border: 1px solid var(--sn-line);
        border-radius: 10px;
        background: var(--sn-panel);
        color: var(--sn-ink);
    }

    .title {
        flex: none;
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
    }

    .cells {
        display: grid;
        flex: 1;
        grid-auto-columns: minmax(0, 1fr);
        grid-auto-flow: column;
        gap: 2px;
        min-width: 0;
        margin: 0;
        padding: 0;
        list-style: none;
    }

    .cell {
        position: relative;
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
        height: 34px;
        padding: 1px;
        border: 1px solid var(--sn-cell-edge);
        border-radius: 3px;
        background: var(--sn-cell);
    }

    .cell.fifth {
        background: var(--sn-cell-five);
    }

    .figure {
        position: absolute;
        top: 1px;
        left: 2px;
        color: var(--sn-cell-figure);
        font-family: var(--sn-font-map);
        font-size: 9px;
        font-weight: 700;
        line-height: 1;
    }

    /* Up to six cubes, two across, at the cell's foot. */
    .cubes {
        display: grid;
        grid-template-columns: repeat(2, 6px);
        gap: 1px;
        justify-content: center;
    }

    .cube {
        width: 6px;
        height: 6px;
        border: 0.5px solid var(--sn-ink);
        border-radius: 1px;
        background: var(--fill);
    }

    /* A narrow game column (the sidebar beside it) has no room for 31 cells in a line: two rows
       under the heading, as in the phone's pane. */
    @container (width < 45rem) {
        .points {
            flex-direction: column;
            align-items: stretch;
        }

        .cells {
            grid-auto-flow: row;
            grid-template-columns: repeat(16, minmax(0, 1fr));
        }
    }

    /* In the phone's pane: a heading over two rows of cells. */
    .pane {
        flex-direction: column;
        align-items: stretch;
        padding: 9px 10px;
    }

    .pane .cells {
        grid-auto-flow: row;
        grid-template-columns: repeat(16, minmax(0, 1fr));
    }

    .pane .cell {
        height: 38px;
    }

    .pane .cubes {
        grid-template-columns: repeat(2, 7px);
    }

    .pane .cube {
        width: 7px;
        height: 7px;
    }
</style>
