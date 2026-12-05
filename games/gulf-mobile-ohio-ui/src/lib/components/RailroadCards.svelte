<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import RailroadCard from './RailroadCard.svelte'

    // Every railroad's card, in the map's order (Colorado Midland's RailroadCards): two rows under
    // the map, or, in a pane of their own, under a "Railroads" heading.
    let { pane = false }: { pane?: boolean } = $props()

    const gameSession = getGameSession()
</script>

<section class="railroads" class:pane aria-label="Railroads">
    {#if pane}
        <h2 class="title">Railroads</h2>
    {/if}
    <div class="cards">
        {#each gameSession.railroadCards as card (card.railroadId)}
            <RailroadCard {card} />
        {/each}
    </div>
</section>

<style>
    /* Under the map: at most twelve a row, each at least 76 px, so the map's whole set takes two
       rows on a desktop and more only on a narrow column. */
    .cards {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(max(76px, calc((100% - 66px) / 12)), 1fr));
        gap: 5px 6px;
    }

    .pane .cards {
        grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
        gap: 8px;
    }

    .title {
        display: flex;
        align-items: center;
        height: 36px;
        margin: 0;
        color: var(--gmo-muted);
        font-size: 13px;
        font-weight: 800;
        letter-spacing: 0.1em;
        text-transform: uppercase;
    }

    /* A phone's pane holds them three across. */
    @media (width < 40rem) {
        .pane .cards {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 6px;
        }
    }
</style>
