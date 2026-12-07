<script lang="ts">
    import type { AuctionParticipant } from '@tabletop/common'
    import { CERTIFICATE_KEY } from '$lib/animators/motion.svelte.js'
    import type { AuctionView } from '$lib/model/session.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { auctionTerms, seatState, seatStateLabel } from '$lib/utils/auction.js'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'
    import { wideTable } from '$lib/utils/tableLayout.svelte.js'
    import Band from './Band.svelte'
    import BidStepper from './BidStepper.svelte'
    import SeatChip from './SeatChip.svelte'
    import ShareCertificate from './ShareCertificate.svelte'

    // Every seat sees the auction: the band in the railroad's colour, a round token per seat in
    // bidding order, and for the bidder the stepper, Bid and Pass straight after them. The drawn
    // certificate sits in the row's left slot on a desktop only.
    let { auction }: { auction: AuctionView } = $props()

    const gameSession = getGameSession()

    const terms = $derived(auctionTerms(auction.kind, RAILROAD_STYLE[auction.railroadId].short))
    const aside = $derived(
        auction.high
            ? `high $${auction.high.amount} ${gameSession.getPlayerName(auction.high.playerId)}`
            : `minimum $${auction.smallestBid}`
    )

    function label(seat: AuctionParticipant): string {
        const state = seatState(seat, auction.currentBidderId)
        return `${gameSession.getPlayerName(seat.playerId)}, ${seatStateLabel(state)}`
    }
</script>

<Band title={terms.title} kind={terms.kind} {aside} railroadId={auction.railroadId} />
<div class="row" class:wide={wideTable.current}>
    {#if wideTable.current}
        <div class="certificate" aria-hidden="true">
            <div class="lift" {@attach gameSession.motion.target(CERTIFICATE_KEY)}>
                <ShareCertificate railroadId={auction.railroadId} />
            </div>
        </div>
    {/if}
    <div class="tokens">
        {#each auction.seats as seat (seat.playerId)}
            {@const state = seatState(seat, auction.currentBidderId)}
            <span
                class="token"
                class:now={state.kind === 'to-bid'}
                class:passed={state.kind === 'passed'}
                role="img"
                aria-label={label(seat)}
                data-seat={seat.playerId}
            >
                <SeatChip playerId={seat.playerId} size={24} named={false} />
                <b aria-hidden="true">{state.text}</b>
            </span>
        {/each}
    </div>
    {#if gameSession.bidding && gameSession.bidRange}
        <div class="controls">
            {#if gameSession.bidRange.highest >= gameSession.bidRange.lowest}
                <BidStepper
                    range={gameSession.bidRange}
                    disabled={!gameSession.canAct}
                    onbid={(amount) => gameSession.placeBid(amount)}
                />
            {/if}
            <button
                type="button"
                class="tp-btn"
                disabled={!gameSession.canAct}
                onclick={() => gameSession.passBid()}>Pass</button
            >
        </div>
    {/if}
</div>

<style>
    .row {
        display: flex;
        flex-wrap: wrap;
        gap: 7px 12px;
        align-items: center;
        padding: 7px 8px 8px;
    }

    .row.wide {
        flex-wrap: nowrap;
        padding: 6px 12px 6px 6px;
    }

    .certificate {
        flex: none;
        width: 84px;
        height: 56px;
        margin-right: 4px;
        transform: rotate(-2deg);
    }

    /* What moves when the share is won: the certificate inside its tilted slot. */
    .lift {
        width: 100%;
        height: 100%;
        transform-origin: center;
    }

    .tokens {
        display: flex;
        flex-wrap: wrap;
        gap: 5px 7px;
        align-items: center;
        min-width: 0;
    }

    .token {
        display: inline-flex;
        gap: 5px;
        align-items: center;
        padding: 2px 9px 2px 3px;
        border: 1.5px solid transparent;
        border-radius: 20px;
        background: var(--tp-hover-tint);
        font-size: 13px;
        white-space: nowrap;
    }

    .token.now {
        border: 2.5px solid var(--tp-gold);
        background: var(--tp-gold-fill);
    }

    .token.passed {
        border-color: var(--tp-box-line);
        background: var(--tp-panel);
        color: var(--tp-muted);
    }

    .controls {
        display: flex;
        flex-wrap: wrap;
        gap: 7px;
        align-items: center;
    }

    /* A narrow game column drops the certificate and lets the row wrap. */
    @container (max-width: 48rem) {
        .certificate {
            display: none;
        }

        .row.wide {
            flex-wrap: wrap;
        }
    }

    /* On a phone the tokens wrap onto a second line rather than leave the box. */
    @media (max-width: 639px) {
        .token {
            gap: 4px;
            padding: 2px 7px 2px 2px;
            font-size: 12.5px;
        }
    }
</style>
