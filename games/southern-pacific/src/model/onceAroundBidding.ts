import {
    AuctionType,
    HydratedAuction,
    assert,
    assertExists,
    type AuctionParticipant,
    type BiddingWinner,
    type OnceAroundAuction
} from '@tabletop/common'

// Bidding on one lot in which each player in turn, from the offerer's left with the offerer
// last, bids once above the high bid or passes. Common's once-around auction treats a $0 bid as
// no bid at all, but here $0 is a legal winning bid, so the high bid and winner are kept here.
export class OnceAroundBidding {
    constructor(private readonly bidding: OnceAroundAuction) {}

    static open(id: string, turnOrder: readonly string[], offererId: string): OnceAroundAuction {
        return {
            id,
            type: AuctionType.OnceAround,
            auctioneerId: offererId,
            participants: HydratedAuction.generateBidOrder([...turnOrder], offererId).map(
                (playerId) => ({ playerId, passed: false })
            )
        }
    }

    get remainingPlayerIds(): string[] {
        return this.bidding.participants
            .filter((participant) => !participant.passed)
            .map((participant) => participant.playerId)
    }

    get currentBidderId(): string | undefined {
        return this.bidding.participants.find((participant) => !this.hasActed(participant))
            ?.playerId
    }

    get complete(): boolean {
        return this.bidding.participants.every((participant) => this.hasActed(participant))
    }

    get winner(): BiddingWinner | undefined {
        const highBid = this.bidding.highBid
        if (!this.complete || highBid === undefined) {
            return undefined
        }
        const winner = this.bidding.participants.find((participant) => participant.bid === highBid)
        assertExists(winner, 'The high bid has a bidder')
        return { playerId: winner.playerId, amount: highBid }
    }

    // Whether everyone passed, so nobody buys.
    get unsold(): boolean {
        return this.complete && this.bidding.highBid === undefined
    }

    bid(playerId: string, amount: number): OnceAroundAuction {
        this.assertCurrentBidder(playerId)
        assert(
            this.bidding.highBid === undefined || amount > this.bidding.highBid,
            'A bid must beat the high bid'
        )
        return {
            ...this.bidding,
            highBid: amount,
            participants: this.bidding.participants.map((participant) =>
                participant.playerId === playerId ? { ...participant, bid: amount } : participant
            )
        }
    }

    pass(playerId: string): OnceAroundAuction {
        this.assertCurrentBidder(playerId)
        return this.passing((participant) => participant.playerId === playerId)
    }

    /** Passes every player yet to act whose maximum bid is below the minimum. */
    withdrawBelow(minimum: number, maximumBid: (playerId: string) => number): OnceAroundAuction {
        return this.passing(
            (participant) =>
                !this.hasActed(participant) && maximumBid(participant.playerId) < minimum
        )
    }

    private passing(passes: (participant: AuctionParticipant) => boolean): OnceAroundAuction {
        return {
            ...this.bidding,
            participants: this.bidding.participants.map((participant) =>
                passes(participant) ? { ...participant, passed: true } : participant
            )
        }
    }

    private hasActed(participant: AuctionParticipant): boolean {
        return participant.passed || participant.bid !== undefined
    }

    private assertCurrentBidder(playerId: string) {
        assert(playerId === this.currentBidderId, 'It is not this player’s bid')
    }
}
