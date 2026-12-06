<script lang="ts">
    import { RAILROAD_IDS } from '@tabletop/texas-pacific'
    import PaneHeading from './PaneHeading.svelte'
    import RailroadCard from './RailroadCard.svelte'

    // In a pane of their own (the end column, or a phone's pane) the cards stack under a heading;
    // otherwise they sit in a row under the map.
    let { pane = false }: { pane?: boolean } = $props()
</script>

<section class="railroads" class:pane aria-label="Railroads">
    {#if pane}
        <PaneHeading title="Railroads" />
    {/if}
    <div class="cards">
        {#each RAILROAD_IDS as railroadId (railroadId)}
            <RailroadCard {railroadId} {pane} />
        {/each}
    </div>
</section>

<style>
    .railroads {
        container-type: inline-size;
    }

    /* One row of five under the map; two across where five would be too narrow. */
    .cards {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 8px;
    }

    @container (max-width: 52rem) {
        .cards {
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
    }

    .pane .cards {
        grid-template-columns: 1fr;
        gap: 7px;
        padding: 0 8px 8px;
    }
</style>
