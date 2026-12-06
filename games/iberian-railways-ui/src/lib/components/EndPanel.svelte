<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { NOBODY, OUT, afterTurn, victoryPoints, winnerLine } from '$lib/utils/wording.js'
    import Band from './Band.svelte'
    import SeatChip from './SeatChip.svelte'

    // Once the game is over: the winner line with the last turn as its aside, the players as the
    // engine ranked them (winners outlined, the removed last reading "Out"), then one tile per
    // award with its winners' chips, the winning figure and the points. Figures only.
    const gameSession = getGameSession()

    const winners = $derived(
        gameSession.endPlaces
            .filter((place) => place.winner)
            .map((place) => gameSession.getPlayerName(place.playerId))
    )
    const turn = $derived(gameSession.endTurn)
</script>

<Band
    prompt={winners.length > 0 ? winnerLine(winners) : 'Game over'}
    figures={turn === undefined ? undefined : afterTurn(turn)}
/>
<ol class="ranking" aria-label="Ranking" data-ranking>
    {#each gameSession.endPlaces as place (place.playerId)}
        <li class="place" class:winner={place.winner} data-place={place.playerId}>
            <span class="rank">{place.rank}</span>
            <SeatChip playerId={place.playerId} size={20} out={place.out} />
            <span class="name">{gameSession.getPlayerName(place.playerId)}</span>
            <span class="points">{place.out ? OUT : victoryPoints(place.victoryPoints)}</span>
        </li>
    {/each}
</ol>
<ul class="awards" aria-label="Awards" data-awards>
    {#each gameSession.awards as award (award.award)}
        <li class="award" data-award={award.award}>
            <span class="label">{award.label}</span>
            <span class="winners">
                {#each award.winners as winner (winner.playerId)}
                    <SeatChip playerId={winner.playerId} size={16} />
                    {#if winner.times > 1}<span class="times">×{winner.times}</span>{/if}
                {:else}
                    <span class="nobody">{NOBODY}</span>
                {/each}
            </span>
            <span class="figures">
                {#if award.figure}<span class="figure">{award.figure}</span>{/if}
                <span class="vp">{award.points}</span>
            </span>
        </li>
    {/each}
</ul>

<style>
    .ranking {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin: 0;
        padding: 8px 12px 4px;
        list-style: none;
    }

    .place {
        display: flex;
        min-width: 0;
        max-width: 13rem;
        align-items: center;
        gap: 6px;
        min-height: 30px;
        padding: 2px 10px;
        border: 1.5px solid var(--br-line);
        border-radius: 7px;
        background: var(--br-panel);
        color: var(--br-ink);
        font-size: 14px;
        font-weight: 700;
    }

    .place.winner {
        border: 2.5px solid var(--br-ink);
    }

    .rank {
        flex: none;
        color: var(--br-muted);
        font-size: 12px;
    }

    .name {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .points {
        flex: none;
        font-weight: 800;
    }

    .awards {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        gap: 6px;
        margin: 0;
        padding: 4px 12px 10px;
        list-style: none;
        color: var(--br-ink);
    }

    .award {
        display: flex;
        min-width: 0;
        flex-direction: column;
        gap: 2px;
        padding: 4px 6px;
        border: 1px solid var(--br-line);
        border-radius: 6px;
        background: var(--br-panel);
        font-size: 12px;
    }

    .label {
        overflow: hidden;
        color: var(--br-muted);
        font-weight: 700;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .winners {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 3px;
        min-height: 18px;
    }

    .times {
        font-size: 11px;
        font-weight: 700;
    }

    .nobody {
        color: var(--br-muted);
        font-style: italic;
    }

    .figures {
        display: flex;
        justify-content: space-between;
        gap: 4px;
        font-weight: 800;
    }

    @media (width < 64rem) {
        .awards {
            grid-template-columns: repeat(4, minmax(0, 1fr));
        }
    }

    /* On a phone the places go two to a row, and each award is one line: the label at the left,
       then the winners' chips, the figure and the points at the right. */
    @media (width < 40rem) {
        .ranking {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            padding: 8px 10px 4px;
        }

        .place {
            max-width: none;
        }

        .place .points {
            margin-left: auto;
        }

        .awards {
            grid-template-columns: minmax(0, 1fr);
            gap: 0;
            padding: 2px 10px 8px;
        }

        .award {
            flex-direction: row;
            align-items: center;
            gap: 6px;
            min-height: 26px;
            padding: 2px 0;
            border: 0;
            border-radius: 0;
            font-size: 13px;
        }

        .label {
            flex: 1;
            min-width: 0;
            color: var(--br-ink);
        }

        .winners {
            flex: none;
            flex-wrap: nowrap;
        }

        .figures {
            flex: none;
            gap: 6px;
        }
    }
</style>
