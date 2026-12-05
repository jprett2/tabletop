<script lang="ts">
    import type { RailroadRow } from '$lib/model/session.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { RAILROAD_STYLE } from '$lib/utils/style.js'

    const gameSession = getGameSession()

    function label(row: RailroadRow): string {
        const box = row.box === 0 ? 'Empty' : `Box ${row.box}`
        return `${RAILROAD_STYLE[row.railroadId].name}: Points ${row.points}, ${box}, Map ${row.onMap}`
    }
</script>

{#snippet face(row: RailroadRow)}
    {@const style = RAILROAD_STYLE[row.railroadId]}
    <span class="name" style:--fill={style.fill} style:--on-fill={style.text}>{style.name}</span>
    <span class="points">{row.points}</span>
    {#if row.box === 0}
        <span class="box empty">Empty</span>
    {:else}
        <span class="box">{row.box}</span>
    {/if}
    <span class="map">{row.onMap}</span>
{/snippet}

<!-- One row a railroad: its colour and name, its points, the cubes in its box and on the map. A
     railroad the player may build is a gold-edged button, the same choice as the action row's; the
     railroad being built has an ink outline. -->
<section class="railroads" aria-label="Railroads">
    <div class="head" aria-hidden="true">
        <span class="title">Railroads</span>
        <span>Points</span>
        <span>Box</span>
        <span>Map</span>
    </div>
    <ul class="rows">
        {#each gameSession.railroadRows as row (row.railroadId)}
            <li>
                {#if row.buildable}
                    <button
                        type="button"
                        class="row pick"
                        aria-label={label(row)}
                        disabled={!gameSession.canAct}
                        onclick={() => gameSession.chooseBuild(row.railroadId)}
                    >
                        {@render face(row)}
                    </button>
                {:else}
                    <div
                        class="row"
                        class:building={row.building}
                        role="group"
                        aria-label={label(row)}
                    >
                        {@render face(row)}
                    </div>
                {/if}
            </li>
        {/each}
    </ul>
</section>

<style>
    .railroads {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 9px 10px;
        border: 1px solid var(--sn-line);
        border-radius: 10px;
        background: var(--sn-panel);
        color: var(--sn-ink);
    }

    /* The box column leaves room for "Empty" clear of a one-digit points figure beside it. */
    .head,
    .row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 54px 60px 40px;
        align-items: center;
    }

    .head {
        color: var(--sn-muted);
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-align: right;
        text-transform: uppercase;
    }

    .head .title {
        text-align: left;
    }

    .rows {
        display: flex;
        flex-direction: column;
        gap: 7px;
        margin: 0;
        padding: 0;
        list-style: none;
    }

    .row {
        width: 100%;
        min-height: 36px;
        overflow: hidden;
        border: 1px solid var(--sn-line);
        border-radius: 6px;
        background: var(--sn-panel);
        color: var(--sn-ink);
        text-align: right;
    }

    /* Gold marks what the player may choose: here, the same railroads as the action row's Build. */
    .row.pick {
        border: 3px solid var(--sn-gold);
        cursor: pointer;
    }

    .row.pick:disabled {
        cursor: default;
    }

    /* The railroad being built. */
    .row.building {
        border: 2px solid var(--sn-ink);
    }

    .name {
        align-self: stretch;
        display: flex;
        align-items: center;
        padding: 0 10px;
        background: var(--fill);
        color: var(--on-fill);
        font-size: 14px;
        font-weight: 800;
        text-align: left;
    }

    .points {
        font-size: 18px;
        font-weight: 800;
    }

    .box,
    .map {
        padding-right: 8px;
        font-size: 14px;
        font-weight: 600;
    }

    .box.empty {
        color: var(--sn-over);
        font-size: 12px;
        font-weight: 800;
    }

    @media (width < 40rem) {
        .row {
            min-height: 40px;
        }

        .name {
            font-size: 15px;
        }
    }
</style>
