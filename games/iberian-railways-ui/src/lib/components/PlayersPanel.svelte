<script lang="ts">
    import { incomeKey, loansKey, playerKey } from '$lib/animators/motion.svelte.js'
    import { interestAt } from '$lib/animators/tableAnimator.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { BAR_FILL, isBarKind } from '$lib/utils/hexStyle.js'
    import { ACTION_LABEL, PLAYER_FIGURE, money } from '$lib/utils/wording.js'

    // One card a seat, in seat order, with a stripe in the seat colour: the name with "to act",
    // INSOLVENT or OUT, and the cash; then Loans, Interest, Income, Cubes, Last and Cards; then a
    // tag for each card held, ticked once it paid and struck once lost. The acting seat's card has
    // a full border in its colour; a removed player's card stays, faded, with its last figures.
    const gameSession = getGameSession()
    const motion = gameSession.motion
</script>

<ul class="players" aria-label="Players" data-players-panel>
    {#each gameSession.players as player (player.playerId)}
        {@const loans = motion.shown(loansKey(player.playerId), player.loans)}
        {@const name = gameSession.getPlayerName(player.playerId)}
        <li
            class="player"
            class:out={player.out}
            class:acting={player.toAct}
            style:--seat={gameSession.colors.getPlayerUiColor(player.playerId)}
            data-player={player.playerId}
            {@attach motion.target(playerKey(player.playerId))}
        >
            <div class="head">
                <span class="name">{name}</span>
                {#if player.toAct}
                    <span class="to-act">{PLAYER_FIGURE.toAct}</span>
                {/if}
                {#if player.out}
                    <span class="tag out-tag" data-out>{PLAYER_FIGURE.out}</span>
                {:else if player.insolvent}
                    <span class="tag insolvent" data-insolvent>{PLAYER_FIGURE.insolvent}</span>
                {/if}
                <span class="cash">{money(player.cash)}</span>
            </div>
            <dl class="grid">
                <div {@attach motion.target(loansKey(player.playerId))}>
                    <dt>{PLAYER_FIGURE.loans}</dt>
                    <dd>{loans}</dd>
                </div>
                <div>
                    <dt>{PLAYER_FIGURE.interest}</dt>
                    <dd>{money(loans === player.loans ? player.interest : interestAt(loans))}</dd>
                </div>
                <div {@attach motion.target(incomeKey(player.playerId))}>
                    <dt>{PLAYER_FIGURE.income}</dt>
                    <dd>{money(motion.shown(incomeKey(player.playerId), player.income))}</dd>
                </div>
                <div>
                    <dt>{PLAYER_FIGURE.cubes}</dt>
                    <dd>{player.cubes}</dd>
                </div>
                <div>
                    <dt>{PLAYER_FIGURE.last}</dt>
                    <dd>{ACTION_LABEL[player.lastAction]}</dd>
                </div>
                <div>
                    <dt>{PLAYER_FIGURE.cards}</dt>
                    <dd>{player.cards.length}</dd>
                </div>
            </dl>
            {#if player.cards.length > 0}
                <div class="held">
                    {#each player.cards as card (card.cardId)}
                        <span
                            class="card {card.status}"
                            style:--kind={isBarKind(card.kind)
                                ? BAR_FILL[card.kind]
                                : 'var(--br-line)'}
                            data-held-card={card.status}
                        >
                            <span class="card-name">{card.name}</span>
                            {#if card.status === 'paid'}
                                <span aria-hidden="true">✓</span><span class="sr-only">paid</span>
                            {:else if card.status === 'lost'}
                                <span class="sr-only">lost</span>
                            {/if}
                        </span>
                    {/each}
                </div>
            {/if}
        </li>
    {/each}
</ul>

<style>
    .players {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin: 0;
        padding: 0;
        list-style: none;
        color: var(--br-ink);
        text-align: left;
    }

    .player {
        padding: 7px 10px 8px 13px;
        border: 1px solid var(--br-line);
        border-left: 6px solid var(--seat);
        border-radius: var(--br-radius);
        background: var(--br-panel);
    }

    .player.acting {
        border: 2px solid var(--seat);
        border-left-width: 6px;
    }

    .player.out {
        background: var(--br-card-done);
        color: var(--br-muted);
    }

    .head {
        display: flex;
        min-width: 0;
        align-items: center;
        gap: 6px;
    }

    .name {
        min-width: 0;
        overflow: hidden;
        font-size: 14px;
        font-weight: 800;
        letter-spacing: 0.06em;
        text-overflow: ellipsis;
        text-transform: uppercase;
        white-space: nowrap;
    }

    .to-act {
        flex: none;
        color: var(--br-muted);
        font-size: 12px;
        font-style: italic;
    }

    .tag {
        flex: none;
        padding: 0 5px;
        border-radius: 3px;
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 0.05em;
    }

    .insolvent {
        background: var(--br-insolvent);
        color: var(--br-on-ink);
    }

    .out-tag {
        background: var(--br-out);
        color: var(--br-chip-ink);
    }

    .cash {
        flex: none;
        margin-left: auto;
        font-size: 18px;
        font-weight: 800;
    }

    .grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        column-gap: 14px;
        margin: 4px 0 0;
        font-size: 13px;
    }

    .grid div {
        display: flex;
        justify-content: space-between;
        gap: 6px;
    }

    .grid dt {
        color: var(--br-muted);
    }

    .grid dd {
        margin: 0;
        font-weight: 700;
    }

    .held {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-top: 6px;
    }

    .card {
        display: inline-flex;
        max-width: 100%;
        align-items: center;
        gap: 3px;
        padding: 0 5px 0 4px;
        border: 1px solid var(--br-line);
        border-left: 4px solid var(--kind);
        border-radius: 3px;
        font-size: 12px;
        font-weight: 600;
    }

    .card-name {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .card.lost .card-name {
        text-decoration: line-through;
    }

    .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
    }
</style>
