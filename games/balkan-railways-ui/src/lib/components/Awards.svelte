<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import SeatChip from './SeatChip.svelte'

    // The seven awards as a list, for the phone's end panel: name, points, the winning figure and
    // the winners' chips. Figures only.
    const gameSession = getGameSession()
</script>

<ul class="awards" aria-label="Awards" data-awards>
    {#each gameSession.awards as award (award.award)}
        <li class="award" data-award={award.award}>
            <span class="label">{award.label}</span>
            <span class="points">{award.points}</span>
            {#if award.figure}<span class="figure">{award.figure}</span>{/if}
            <span class="winners">
                {#each award.winners as winner (winner.playerId)}
                    <SeatChip playerId={winner.playerId} size={18} />
                    {#if winner.times > 1}<span class="times">×{winner.times}</span>{/if}
                {/each}
            </span>
        </li>
    {/each}
</ul>

<style>
    .awards {
        display: flex;
        flex-direction: column;
        margin: 0;
        padding: 0;
        list-style: none;
        color: var(--br-ink);
        font-size: 13px;
    }

    .award {
        display: flex;
        align-items: center;
        gap: 6px;
        min-height: 26px;
        border-bottom: 1px solid var(--br-line);
    }

    .award:last-child {
        border-bottom: none;
    }

    .label {
        min-width: 0;
        overflow: hidden;
        font-weight: 700;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .points {
        flex: none;
        font-size: 12px;
        font-weight: 700;
    }

    .figure {
        flex: none;
        color: var(--br-muted);
        font-size: 12px;
    }

    .winners {
        display: inline-flex;
        flex: none;
        align-items: center;
        gap: 3px;
        margin-left: auto;
    }

    .times {
        font-size: 11px;
        font-weight: 700;
    }
</style>
