<script lang="ts">
    import type { AuctionShare } from '$lib/model/session.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import AuctionTokens from './AuctionTokens.svelte'
    import BidRow from './BidRow.svelte'
    import ShareCertificate from './ShareCertificate.svelte'
    import WaitingView from './WaitingView.svelte'

    let { share }: { share: AuctionShare } = $props()

    const gameSession = getGameSession()
</script>

<!-- One row for every auction, from the left: the certificate (a desktop only), the bidder's
     stepper, Bid and Pass (or, for anyone else, who the table waits on), then the seats' tokens in
     bidding order (in the band on a phone). -->
<ShareCertificate railroadId={share.railroadId} president={share.president} />
{#if gameSession.bidRange}
    <BidRow range={gameSession.bidRange} />
{:else}
    <WaitingView />
{/if}
<span class="tokens-slot">
    <span class="separator" aria-hidden="true"></span>
    <AuctionTokens tokens={gameSession.auctionTokens} />
</span>

<style>
    .tokens-slot {
        display: flex;
        gap: 10px;
        align-items: center;
        min-width: 0;
    }

    .separator {
        flex: none;
        align-self: stretch;
        width: 1px;
        min-height: 30px;
        margin: 0 4px;
        background: var(--sp-line);
    }

    @media (width < 40rem) {
        .tokens-slot {
            display: none;
        }
    }
</style>
