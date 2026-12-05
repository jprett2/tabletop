<script lang="ts">
    import { MediaQuery } from 'svelte/reactivity'
    import type { AuctionSeat } from '$lib/model/session.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { COLOUR_STYLE } from '$lib/utils/style.js'
    import Band from './Band.svelte'
    import BidStepper from './BidStepper.svelte'
    import SeatCircle from './SeatCircle.svelte'
    import ShareCertificate from './ShareCertificate.svelte'

    const gameSession = getGameSession()

    // The certificate is drawn on desktop only; a phone gives its room to the map.
    const desktop = new MediaQuery('(width >= 40rem)')

    const view = $derived(gameSession.auctionView)

    // A chartered railroad's colour: a Common share's band and certificate border.
    const colour = $derived.by(() => {
        const railroad = view ? gameSession.gameState.railroads[view.railroadId] : undefined
        return railroad?.status === 'chartered' ? COLOUR_STYLE[railroad.colour] : undefined
    })

    // What a token shows beside the seat's circle, and what its name says after the seat's name.
    function seatState(seat: AuctionSeat) {
        if (seat.passed) return { shown: '–', said: 'out' }
        if (seat.bid !== undefined) return { shown: `$${seat.bid}`, said: `$${seat.bid}` }
        return { shown: '–', said: 'no bid' }
    }
</script>

<!-- One band, in the railroad's colour once it has one; then one row: the certificate on desktop,
     the stepper with Bid and Drop out, then a round token per seat in bidding order, packed from
     the left. -->
{#if view}
    <div class="auction">
        <Band fill={colour?.fill} text={colour?.text}>
            {view.share === 'charter' ? 'Charter auction' : 'Common share auction'} · {gameSession.railroadName(
                view.railroadId
            )}
        </Band>
        <div class="row">
            {#if desktop.current}
                <div class="cert">
                    <ShareCertificate
                        name={gameSession.railroadName(view.railroadId)}
                        kind={view.share}
                        border={view.share === 'common' && colour ? colour.fill : 'var(--gmo-ink)'}
                        light={view.share === 'common' && colour?.text === 'var(--gmo-ink)'}
                    />
                </div>
            {/if}
            <div class="controls">
                <BidStepper
                    minimum={view.leastBid}
                    maximum={view.cash}
                    disabled={!gameSession.canAct}
                    onbid={(amount) => gameSession.placeBid(amount)}
                />
                <button
                    type="button"
                    class="gmo-btn"
                    disabled={!gameSession.canAct}
                    onclick={() => gameSession.dropOut()}>Drop out</button
                >
            </div>
            <!-- list-style: none drops the list's role in Safari, so the role is stated. -->
            <ul class="seats" role="list">
                {#each view.seats as seat (seat.playerId)}
                    {@const current = seat.playerId === view.currentBidderId}
                    {@const state = seatState(seat)}
                    {@const name = gameSession.getPlayerName(seat.playerId)}
                    <li
                        class="seat"
                        class:current
                        class:passed={seat.passed}
                        aria-current={current ? 'true' : undefined}
                        aria-label="{name}, {state.said}"
                    >
                        <span class="circle"
                            ><SeatCircle playerId={seat.playerId} out={seat.passed} /></span
                        >
                        <b class="amount" aria-hidden="true">{state.shown}</b>
                        <span class="name" aria-hidden="true">{name}</span>
                    </li>
                {/each}
            </ul>
        </div>
    </div>
{/if}

<style>
    .row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 14px;
        padding: 7px 12px;
    }

    /* The share on the block, a little crooked, with a drawn shadow (a box-shadow, no filter). */
    .cert {
        flex: none;
        width: 75px;
        height: 50px;
        margin: 0 2px;
        transform: rotate(-2deg);
        box-shadow: 1px 2px 3px var(--gmo-line);
    }

    .controls {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
    }

    .seats {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 12px;
        margin: 0;
        padding: 0;
        list-style: none;
    }

    /* A round token: the seat's circle with its initial, its bid, and its name on desktop, a long
       name cut with an ellipsis rather than pushing the row wider. */
    .seat {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        min-width: 0;
        white-space: nowrap;
    }

    .circle {
        display: inline-flex;
        border-radius: 50%;
    }

    /* The seat to bid wears the gold ring. */
    .seat.current .circle {
        box-shadow:
            0 0 0 2px var(--gmo-panel),
            0 0 0 4.5px var(--gmo-gold);
    }

    .amount {
        font-size: 15px;
        font-weight: 700;
    }

    .name {
        overflow: hidden;
        min-width: 0;
        color: var(--gmo-muted);
        font-size: 14px;
        text-overflow: ellipsis;
    }

    /* A seat that dropped out turns grey. */
    .seat.passed .amount,
    .seat.passed .name {
        color: var(--gmo-out);
    }

    @media (width < 40rem) {
        .row {
            gap: 8px;
            padding: 8px 10px;
        }

        /* Circle and bid only on a phone, the tokens on a line of their own under the controls. */
        .seats {
            flex-basis: 100%;
            gap: 4px 10px;
        }

        .name {
            display: none;
        }
    }
</style>
