<script lang="ts">
    import { incomeKey, loansKey, playerKey } from '$lib/animators/motion.svelte.js'
    import { interestAt } from '$lib/animators/tableAnimator.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { KIND_FILL } from '$lib/utils/hexStyle.js'
    import {
        ACTION_LABEL,
        cubesFigure,
        incomeFigure,
        loansFigure,
        money
    } from '$lib/utils/wording.js'
    import LocomotiveIcon from './LocomotiveIcon.svelte'
    import SeatChip from './SeatChip.svelte'

    // One card a player, in turn order: chip, name and cash; income, loans with the interest due,
    // and cubes left; the last action with its locomotive, the cards held, and the tags. A player
    // out or insolvent has a grey card and a dashed chip, and one who is out has no locomotive.
    const gameSession = getGameSession()
    const motion = gameSession.motion
</script>

<ul class="players" aria-label="Players" data-players-panel>
    {#each gameSession.players as player (player.playerId)}
        {@const grey = player.out || player.insolvent}
        {@const loans = motion.shown(loansKey(player.playerId), player.loans)}
        <li
            class="player"
            class:grey
            class:acting={player.toAct}
            style:--seat={gameSession.colors.getPlayerUiColor(player.playerId)}
            data-player={player.playerId}
            {@attach motion.target(playerKey(player.playerId))}
        >
            <div class="top">
                <SeatChip playerId={player.playerId} size={20} out={grey} />
                <span class="name">{gameSession.getPlayerName(player.playerId)}</span>
                <span class="cash">{money(player.cash)}</span>
            </div>
            <div class="figures">
                <span {@attach motion.target(incomeKey(player.playerId))}
                    >{incomeFigure(motion.shown(incomeKey(player.playerId), player.income))}</span
                >
                <span {@attach motion.target(loansKey(player.playerId))}
                    >{loansFigure(
                        loans,
                        loans === player.loans ? player.interest : interestAt(loans)
                    )}</span
                >
                <span>{cubesFigure(player.cubes)}</span>
            </div>
            <div class="tags">
                {#if !player.out}
                    <span class="last">
                        <LocomotiveIcon playerId={player.playerId} />
                        {ACTION_LABEL[player.lastAction]}
                    </span>
                {/if}
                {#if player.out}
                    <span class="state">Out</span>
                {:else if player.insolvent}
                    <span class="state">Insolvent</span>
                {/if}
                {#if player.claimer}
                    <span class="claim">Orient Express</span>
                {/if}
                {#each player.cards as card (card.cardId)}
                    <span
                        class="card {card.status}"
                        style:--kind={KIND_FILL[card.kind]}
                        data-held-card={card.status}
                    >
                        <span class="card-name">{card.name}</span>
                        {#if card.status === 'paid'}
                            <span aria-hidden="true">✓</span><span class="sr-only">paid</span>
                        {:else if card.status === 'void'}
                            <span class="sr-only">void</span>
                        {/if}
                    </span>
                {/each}
                {#if player.toAct}
                    <span class="to-act">to act</span>
                {/if}
            </div>
        </li>
    {/each}
</ul>

<style>
    .players {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin: 0;
        padding: 0;
        list-style: none;
        color: var(--br-ink);
        text-align: left;
    }

    .player {
        display: flex;
        flex-direction: column;
        gap: 3px;
        min-width: 0;
        padding: 6px 9px 7px 11px;
        border: 1px solid var(--br-line);
        border-left: 5px solid var(--seat);
        border-radius: 8px;
        background: var(--br-panel);
        font-size: 13px;
    }

    .player.acting {
        border-color: var(--seat);
        box-shadow: inset 0 0 0 1px var(--seat);
    }

    .player.grey {
        border-left-color: var(--br-disabled-line);
        background: var(--br-disabled-fill);
        color: var(--br-muted);
    }

    .top {
        display: flex;
        min-width: 0;
        align-items: center;
        gap: 7px;
    }

    .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        font-size: 14px;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-overflow: ellipsis;
        text-transform: uppercase;
        white-space: nowrap;
    }

    .cash {
        flex: none;
        font-size: 17px;
        font-weight: 800;
    }

    .figures {
        display: flex;
        flex-wrap: wrap;
        column-gap: 10px;
        font-weight: 600;
    }

    .tags {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 6px;
        font-size: 12px;
    }

    .last {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        color: var(--br-muted);
    }

    .card {
        display: inline-flex;
        max-width: 9rem;
        align-items: center;
        gap: 3px;
        padding: 0 5px;
        border: 1px solid var(--br-line);
        border-left: 4px solid var(--kind);
        border-radius: 4px;
        background: var(--br-panel);
        color: var(--br-ink);
    }

    .card.paid,
    .card.void {
        color: var(--br-muted);
    }

    .card.void .card-name {
        text-decoration: line-through;
    }

    .card-name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .claim,
    .state {
        padding: 0 7px;
        border: 1.5px solid var(--br-ink);
        border-radius: 999px;
        color: var(--br-ink);
        font-weight: 700;
    }

    .to-act {
        font-style: italic;
        font-weight: 600;
    }
</style>
