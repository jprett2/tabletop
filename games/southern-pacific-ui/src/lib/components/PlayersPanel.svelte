<script lang="ts">
    import { bullCardKey, cashKey, playerCardKey } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { railroadShortName } from '$lib/utils/mapNames.js'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'
    import BullMarketCardMark from './BullMarketCardMark.svelte'

    const gameSession = getGameSession()
</script>

<!-- One card per seat, in seat order: the name, the Bull Market card by its holder, cash, a pill
     per railroad held (filled in its colour for a Presidency), and the shares held. The seat to
     act reads "to act" and has a heavy edge in its colour. -->
<ul class="players">
    {#each gameSession.playerCards as card (card.playerId)}
        <li
            class="player"
            class:to-act={card.toAct}
            style:--seat={gameSession.colors.getPlayerUiColor(card.playerId)}
            {@attach gameSession.motion.target(playerCardKey(card.playerId))}
        >
            <div class="head">
                <span class="name">{gameSession.getPlayerName(card.playerId)}</span>
                {#if card.holdsCard}
                    <span
                        class="card-mark"
                        {@attach gameSession.motion.target(bullCardKey(card.playerId))}
                        ><BullMarketCardMark width={18} /></span
                    >
                {/if}
                {#if card.toAct}
                    <span class="to-act-label">to act</span>
                {/if}
                <span class="cash" {@attach gameSession.motion.target(cashKey(card.playerId))}
                    >${gameSession.motion.shown(cashKey(card.playerId), card.cash)}</span
                >
            </div>
            {#if card.holdings.length > 0}
                <div class="pills">
                    {#each card.holdings as holding (holding.railroadId)}
                        {@const style = RAILROAD_STYLE[holding.railroadId]}
                        {@const label = `${railroadShortName(holding.railroadId)}${holding.count > 1 ? ` ×${holding.count}` : ''}`}
                        {#if holding.president}
                            <span
                                class="pill president"
                                style:background={style.fill}
                                style:color={style.text}>{label} <small>PRES</small></span
                            >
                        {:else}
                            <span class="pill"><i style:background={style.fill}></i>{label}</span>
                        {/if}
                    {/each}
                </div>
                <div class="foot">Shares {card.shares}</div>
            {:else}
                <div class="foot">No shares</div>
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
        color: var(--sp-ink);
        list-style: none;
    }

    .player {
        padding: 8px 12px 8px 15px;
        border: 1px solid var(--sp-line);
        border-radius: 7px;
        background: var(--sp-panel);
        box-shadow: inset 4px 0 0 var(--seat);
    }

    .player.to-act {
        border: 2px solid var(--seat);
    }

    .head {
        display: flex;
        gap: 6px;
        align-items: center;
        min-width: 0;
        padding-bottom: 5px;
        border-bottom: 1px solid var(--sp-hairline);
    }

    .name {
        min-width: 0;
        overflow: hidden;
        font-size: 14px;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-overflow: ellipsis;
        text-transform: uppercase;
        white-space: nowrap;
    }

    .to-act-label {
        flex: none;
        color: var(--sp-muted);
        font-size: 12px;
        font-style: italic;
        font-weight: 600;
    }

    .cash {
        flex: none;
        margin-left: auto;
        font-size: 18px;
        font-weight: 800;
    }

    .pills {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        padding: 6px 0;
        border-bottom: 1px solid var(--sp-hairline);
    }

    .pill {
        display: inline-flex;
        gap: 4px;
        align-items: center;
        min-height: 22px;
        padding: 1px 7px;
        border: 1px solid var(--sp-line);
        border-radius: 4px;
        font-size: 12.5px;
        font-weight: 700;
        white-space: nowrap;
    }

    .pill i {
        width: 9px;
        height: 9px;
        border-radius: 2px;
    }

    .pill.president {
        border-color: transparent;
    }

    .pill small {
        font-size: 9.5px;
        font-weight: 800;
        letter-spacing: 0.06em;
    }

    .foot {
        padding-top: 5px;
        color: var(--sp-muted);
        font-size: 12.5px;
    }
</style>
