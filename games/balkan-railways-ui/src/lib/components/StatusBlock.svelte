<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { incomeFigure, loansFigure, money } from '$lib/utils/wording.js'
    import SeatChip from './SeatChip.svelte'

    // The phone's status block under the map: the viewer's cash, income and loans, then every
    // seat's chip with the cubes it has left, the seat to act ringed in ink.
    const gameSession = getGameSession()

    const mine = $derived(
        gameSession.players.find((player) => player.playerId === gameSession.myPlayerId)
    )
</script>

<section class="status" aria-label="Status" data-status-block>
    {#if mine}
        <div class="mine">
            <span>Cash <b>{money(mine.cash)}</b></span>
            <span>{incomeFigure(mine.income)}</span>
            <span>{loansFigure(mine.loans, mine.interest)}</span>
        </div>
    {/if}
    <div class="cubes">
        <span class="title">Cubes left</span>
        {#each gameSession.players as player (player.playerId)}
            <span class="seat" class:acting={player.toAct} data-cubes-left={player.playerId}>
                <SeatChip playerId={player.playerId} size={20} out={player.out} />
                <span>{player.cubes}</span>
            </span>
        {/each}
    </div>
</section>

<style>
    .status {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-top: 6px;
        padding: 7px 10px;
        border: 1px solid var(--br-line);
        border-radius: 8px;
        background: var(--br-panel);
        color: var(--br-ink);
        font-size: 13px;
    }

    .mine {
        display: flex;
        flex-wrap: wrap;
        column-gap: 12px;
        font-weight: 600;
    }

    .cubes {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 10px;
        font-weight: 700;
    }

    .title {
        color: var(--br-muted);
        font-size: 11.5px;
        font-weight: 800;
        letter-spacing: 0.09em;
        text-transform: uppercase;
    }

    .seat {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 1px;
        border: 2px solid transparent;
        border-radius: 999px;
    }

    .seat.acting {
        border-color: var(--br-ink);
    }
</style>
