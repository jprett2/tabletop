<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Holdings from './Holdings.svelte'
    import Locomotive from './Locomotive.svelte'

    const gameSession = getGameSession()

    // The seat to act, outlined; none once the game is over.
    const acting = $derived(gameSession.gameOver ? undefined : gameSession.actingPlayerId)
</script>

<!-- One card a seat in turn order, the Locomotive's first. The player's own card shows their
     holdings and score; every other card shows only the share count until the end, when every card
     shows its holdings, score and any over-limit loss. -->
<div class="cards">
    {#each gameSession.turnOrder as playerId, index (playerId)}
        {@const name = gameSession.getPlayerName(playerId)}
        {@const mine = playerId === gameSession.myPlayerId}
        {@const holdings = gameSession.holdingsOf(playerId)}
        {@const ended = gameSession.endScores.get(playerId)}
        {@const count = gameSession.shareCountOf(playerId)}
        <section
            class="card"
            class:acting={playerId === acting}
            aria-label={name}
            style:--seat={gameSession.colors.getPlayerBgColorValue(playerId)}
        >
            <div class="head">
                <span class="who">
                    <span class="name" title={name}>{name}</span>
                    {#if index === 0}<Locomotive />{/if}
                    {#if playerId === acting}<span class="to-act">to act</span>{/if}
                </span>
                {#if ended}
                    <b class="score">{ended.score}</b>
                {:else if mine && gameSession.myScore !== undefined}
                    <span class="score"><small>Score now</small> <b>{gameSession.myScore}</b></span>
                {/if}
            </div>
            {#if holdings}
                <Holdings {holdings} label="Holdings" />
            {:else}
                <div class="concealed">Holdings hidden</div>
            {/if}
            <div class="foot">
                <span class:over={count > gameSession.stockLimit}
                    >Shares {count} / {gameSession.stockLimit}</span
                >
                {#if ended && ended.penalty > 0}
                    <span class="over">Over limit −{ended.penalty}</span>
                {:else if mine && !ended}
                    <span class="you">you</span>
                {/if}
            </div>
        </section>
    {/each}
</div>

<style>
    .cards {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .card {
        display: flex;
        flex-direction: column;
        gap: 7px;
        min-width: 0;
        padding: 8px 12px 8px 14px;
        border: 1px solid var(--sn-line);
        border-left: 5px solid var(--seat);
        border-radius: 8px;
        background: var(--sn-panel);
        color: var(--sn-ink);
        text-align: left;
    }

    /* The seat to act. */
    .card.acting {
        border-color: var(--sn-ink);
        border-left-color: var(--seat);
        box-shadow: inset 0 0 0 1px var(--sn-ink);
    }

    .head {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
        min-width: 0;
        padding-bottom: 6px;
        border-bottom: 1px solid var(--sn-hover-tint);
    }

    .who {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
    }

    /* A long name keeps one line, ending in an ellipsis; the card's accessible name is the whole. */
    .name {
        overflow: hidden;
        font-size: 15px;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-overflow: ellipsis;
        text-transform: uppercase;
        white-space: nowrap;
    }

    .to-act {
        flex: none;
        color: var(--sn-ink);
        font-size: 12px;
        font-style: italic;
    }

    .score {
        flex: none;
        font-size: 18px;
        font-weight: 800;
    }

    .score small {
        color: var(--sn-muted);
        font-size: 12px;
        font-weight: 600;
    }

    .concealed {
        color: var(--sn-muted);
        font-size: 13px;
        font-style: italic;
    }

    .foot {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        font-size: 12px;
    }

    .over {
        color: var(--sn-over);
        font-weight: 800;
    }

    .you {
        flex: none;
        color: var(--sn-muted);
        font-style: italic;
    }
</style>
