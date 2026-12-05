<script lang="ts">
    import type { EndSummary } from '$lib/model/session.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { railroadsPane } from '$lib/utils/tableLayout.svelte.js'
    import Holdings from './Holdings.svelte'
    import SeatChip from './SeatChip.svelte'

    // The end: the winner in the band, and when a tie was broken who they tied with; below, every
    // seat ranked by score, the winner outlined, with what the limit cost it. On a phone each row
    // also shows the seat's revealed holdings (wider, they sit in the player cards). It does not say
    // which end condition fired.
    let { summary }: { summary: EndSummary } = $props()

    const gameSession = getGameSession()

    const name = (playerId: string) => gameSession.getPlayerName(playerId)

    const tie = $derived(
        summary.tiedWith.length > 0
            ? `Tied with ${summary.tiedWith.map(name).join(' and ')} at ${summary.score}`
            : undefined
    )
</script>

<div class="band">
    <span class="winner">{name(summary.winnerId)} wins</span>
    {#if tie}<span class="tie">{tie}</span>{/if}
</div>
<ol class="ranks" class:phone={railroadsPane.current} aria-label="Final scores">
    {#each summary.rows as row (row.playerId)}
        {@const holdings = gameSession.holdingsOf(row.playerId)}
        <li class="rank" class:win={row.playerId === summary.winnerId}>
            <span class="place">{row.rank}</span>
            <SeatChip playerId={row.playerId} />
            <b class="name" title={name(row.playerId)}>{name(row.playerId)}</b>
            {#if railroadsPane.current && holdings}
                <span class="held"><Holdings {holdings} held label="Holdings" /></span>
            {/if}
            {#if row.penalty > 0}
                <span class="penalty">−{row.penalty}</span>
            {/if}
            <span class="score">{row.score}</span>
        </li>
    {/each}
</ol>

<style>
    .band {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        justify-content: space-between;
        gap: 4px 16px;
        min-height: 36px;
        padding: 7px 12px;
        background: var(--sn-band);
        color: var(--sn-on-band);
        font-size: 16px;
        font-weight: 700;
    }

    .tie {
        font-size: 14px;
    }

    .ranks {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
        gap: 8px;
        margin: 0;
        padding: 9px 12px;
        list-style: none;
    }

    .rank {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        min-height: 38px;
        padding: 4px 10px;
        border: 1px solid var(--sn-line);
        border-radius: 8px;
        background: var(--sn-panel);
        color: var(--sn-ink);
    }

    /* The winner. */
    .rank.win {
        border: 2px solid var(--sn-ink);
    }

    .place {
        flex: none;
        color: var(--sn-muted);
        font-size: 14px;
        font-weight: 700;
    }

    .name {
        min-width: 0;
        overflow: hidden;
        font-size: 15px;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .penalty {
        flex: none;
        margin-left: auto;
        color: var(--sn-over);
        font-size: 14px;
        font-weight: 800;
    }

    .score {
        flex: none;
        margin-left: auto;
        font-size: 19px;
        font-weight: 800;
    }

    .penalty + .score {
        margin-left: 0;
    }

    /* A phone: one row a seat, its holdings beside its name. */
    .ranks.phone {
        grid-template-columns: minmax(0, 1fr);
        gap: 6px;
        padding: 6px 8px;
    }

    .held {
        flex: 1;
        min-width: 0;
    }

    @media (width < 40rem) {
        .band {
            padding: 6px 10px;
            font-size: 15px;
        }
    }
</style>
