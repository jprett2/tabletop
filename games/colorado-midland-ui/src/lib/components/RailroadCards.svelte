<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import RailroadCard from './RailroadCard.svelte'

    // The six colour groups' cards: a row under the map, or, in a pane of their own (a phone's
    // pane a swipe away, or the end column on a wide screen), under a "Railroads" heading.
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
    /* One row of six under the map; where six do not fit at the cards' least width, two rows. */
    .cards {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(96px, 1fr));
        gap: 6px;
    }

    .pane {
        display: flex;
        flex-direction: column;
        min-height: 0;
        overflow-y: auto;
    }

    .pane .cards {
        grid-template-columns: 1fr;
    }

    .title {
        display: flex;
        align-items: center;
        height: 40px;
        margin: 0;
        color: var(--cm-ink);
        font-size: 14px;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
    }

    /* A phone's pane holds them two across. */
    @media (width < 40rem) {
        .pane .cards {
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .title {
            height: 36px;
            font-size: 13px;
        }
    }
</style>
