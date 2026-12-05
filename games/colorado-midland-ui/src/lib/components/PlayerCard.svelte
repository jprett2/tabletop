<script lang="ts">
    import { locomotiveKey, seatNameKey, vpKey } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { districtName } from '$lib/utils/style.js'
    import Locomotive from './Locomotive.svelte'
    import SeatChip from './SeatChip.svelte'
    import ValueBadge from './ValueBadge.svelte'

    // A player's card: the seat chip and name, the Locomotive on the First Player, "to act" on the
    // seat acting, the true VP total, then the Holdings as counts by district, highest value first.
    // The card takes no press: claims are chosen in the action box.
    let { playerId }: { playerId: string } = $props()

    const gameSession = getGameSession()

    const name = $derived(gameSession.getPlayerName(playerId))
    const acting = $derived(gameSession.actingPlayerId === playerId)
    const holdings = $derived(gameSession.holdingsOf(playerId))
</script>

<section
    class="card"
    class:acting
    style:--seat={gameSession.colors.getPlayerBgColorValue(playerId)}
    aria-label={name}
>
    <div class="head">
        <span class="name">
            <SeatChip {playerId} small />
            <span
                class="text"
                title={name}
                {@attach gameSession.motion.target(seatNameKey(playerId))}>{name}</span
            >
            {#if gameSession.firstPlayerId === playerId}<span
                    class="loco-slot"
                    {@attach gameSession.motion.target(locomotiveKey(playerId))}
                    ><Locomotive /></span
                >{/if}
            {#if acting}<span class="to-act">to act</span>{/if}
        </span>
        <span class="vp" {@attach gameSession.motion.target(vpKey(playerId))}
            ><small>VP</small>
            {gameSession.motion.shown(vpKey(playerId), gameSession.vpOf(playerId))}</span
        >
    </div>
    <ul class="holdings" aria-label="Holdings">
        {#each holdings as choice (choice.districtId)}
            <li>
                <ValueBadge value={choice.value} small />
                <span class="district">{districtName(choice.districtId)}</span>
                <b>{choice.count}</b>
            </li>
        {/each}
    </ul>
    <div class="foot">
        <span>Holdings {gameSession.totalHoldings(playerId)}</span>
        <span>Mines on the track {gameSession.minesOnTrack(playerId)}</span>
    </div>
</section>

<style>
    .card {
        padding: 6px 10px;
        border: 1.5px solid var(--cm-line);
        border-left: 7px solid var(--seat);
        border-radius: 6px;
        background: var(--cm-panel);
        color: var(--cm-ink);
    }

    .card.acting {
        border: 2.5px solid var(--seat);
        border-left: 7px solid var(--seat);
    }

    .head {
        display: flex;
        gap: 8px;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 4px;
        padding-bottom: 3px;
        border-bottom: 1px solid var(--cm-line-soft);
    }

    .name {
        display: flex;
        gap: 6px;
        align-items: center;
        min-width: 0;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
    }

    .text {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .to-act {
        flex: none;
        color: var(--cm-muted);
        font-size: 12px;
        font-style: italic;
        font-weight: 600;
        letter-spacing: 0;
        text-transform: none;
    }

    .loco-slot {
        display: inline-flex;
        flex: none;
    }

    .vp {
        flex: none;
        font-size: 17px;
        font-weight: 800;
    }

    .vp small {
        color: var(--cm-muted);
        font-size: 12px;
        font-weight: 500;
    }

    .holdings {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        column-gap: 12px;
        row-gap: 1px;
        margin: 0;
        padding: 0;
        font-size: 12.5px;
        list-style: none;
    }

    .holdings li {
        display: flex;
        gap: 5px;
        align-items: center;
        min-width: 0;
        line-height: 19px;
    }

    .district {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .holdings b {
        margin-left: auto;
    }

    .foot {
        display: flex;
        justify-content: space-between;
        margin-top: 3px;
        padding-top: 2px;
        border-top: 1px solid var(--cm-line-soft);
        color: var(--cm-muted);
        font-size: 12px;
    }
</style>
