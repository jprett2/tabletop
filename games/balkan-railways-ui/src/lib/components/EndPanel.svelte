<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { winnerLine } from '$lib/utils/wording.js'
    import Awards from './Awards.svelte'
    import Band from './Band.svelte'
    import SeatChip from './SeatChip.svelte'

    // Once the game is over: the winner line with "Game over", then the players as the engine
    // ranked them, winners outlined and the removed marked "out". On a phone the awards follow;
    // on a desktop they are in the margin panel on the map.
    let { awards }: { awards: boolean } = $props()

    const gameSession = getGameSession()

    const winners = $derived(
        gameSession.endPlaces
            .filter((place) => place.winner)
            .map((place) => gameSession.getPlayerName(place.playerId))
    )
</script>

<Band prompt={winners.length > 0 ? winnerLine(winners) : 'Game over'} figures="Game over" />
<ol class="ranking" aria-label="Ranking" data-ranking>
    {#each gameSession.endPlaces as place (place.playerId)}
        <li class="place" class:winner={place.winner} data-place={place.playerId}>
            <span class="rank">{place.rank}</span>
            <SeatChip playerId={place.playerId} size={20} out={place.out} />
            <span class="name">{gameSession.getPlayerName(place.playerId)}</span>
            {#if place.out}<span class="out">out</span>{/if}
            <span class="points">{place.victoryPoints}<span class="sr-only"> VP</span></span>
        </li>
    {/each}
</ol>
{#if awards}
    <div class="awards">
        <Awards />
    </div>
{/if}

<style>
    .ranking {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr));
        gap: 6px;
        margin: 0;
        padding: 9px 12px;
        list-style: none;
    }

    .place {
        display: flex;
        min-width: 0;
        align-items: center;
        gap: 7px;
        min-height: 36px;
        padding: 3px 10px;
        border: 1.5px solid var(--br-line);
        border-radius: 7px;
        background: var(--br-panel);
        color: var(--br-ink);
        font-weight: 700;
    }

    .place.winner {
        border: 2.5px solid var(--br-ink);
    }

    .rank {
        flex: none;
        color: var(--br-muted);
        font-size: 13px;
    }

    .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .out {
        flex: none;
        color: var(--br-muted);
        font-size: 12px;
        font-style: italic;
    }

    .points {
        flex: none;
        font-size: 18px;
        font-weight: 800;
    }

    .awards {
        padding: 0 12px 9px;
    }

    @media (width < 40rem) {
        .ranking {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            padding: 8px 10px;
        }

        .awards {
            padding: 0 10px 8px;
        }
    }
</style>
