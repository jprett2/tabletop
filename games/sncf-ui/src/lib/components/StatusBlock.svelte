<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Locomotive from './Locomotive.svelte'
    import SeatChip from './SeatChip.svelte'

    const gameSession = getGameSession()
</script>

<!-- The round and how near the end is; the turn order from the Locomotive, the seat to act ringed,
     each seat's share count under its chip. -->
<section class="status" aria-label="Status">
    <div class="line">{gameSession.statusLine}</div>
    <div class="order">
        <Locomotive />
        {#each gameSession.turnOrder as playerId (playerId)}
            <span class="seat">
                <SeatChip {playerId} now={playerId === gameSession.actingPlayerId} />
                <span class="count">{gameSession.shareCountOf(playerId)}</span>
            </span>
        {/each}
        <span class="label">shares</span>
    </div>
</section>

<style>
    .status {
        display: flex;
        flex-direction: column;
        gap: 7px;
        justify-content: center;
        padding: 9px 12px;
        border: 1px solid var(--sn-line);
        border-radius: 10px;
        background: var(--sn-panel);
        color: var(--sn-ink);
    }

    .line {
        font-size: 14px;
        font-weight: 700;
    }

    .order {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: flex-end;
    }

    .order :global(.loco) {
        align-self: center;
    }

    .seat {
        display: inline-flex;
        flex-direction: column;
        gap: 1px;
        align-items: center;
    }

    .count {
        font-size: 12px;
        font-weight: 800;
    }

    .label {
        color: var(--sn-muted);
        font-size: 12px;
    }

    /* On a phone it is one line: the round and count, then the chips. */
    @media (width < 40rem) {
        .status {
            flex-direction: row;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            padding: 8px 12px;
        }

        .line {
            max-width: 140px;
            font-size: 14px;
        }

        .label {
            display: none;
        }
    }
</style>
