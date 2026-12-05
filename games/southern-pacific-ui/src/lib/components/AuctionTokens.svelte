<script lang="ts">
    import { tokenChipKey, tokenKey } from '$lib/animators/motion.svelte.js'
    import type { AuctionToken } from '$lib/model/session.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import SeatChip from './SeatChip.svelte'

    let { tokens, compact = false }: { tokens: AuctionToken[]; compact?: boolean } = $props()

    const gameSession = getGameSession()

    function bidText(token: AuctionToken): string {
        if (token.passed) {
            return 'Pass'
        }
        return token.bid === undefined ? '–' : `$${token.bid}`
    }
</script>

<!-- The seats in bidding order: the seat's circle, then (on a desktop) its name, and its last bid,
     "Pass", or "–" before it has bid. The seat to bid is ringed in gold, a passed seat is grey and
     the high bid is underlined. -->
<ul class="tokens" class:compact aria-label="Bids">
    {#each tokens as token (token.playerId)}
        <li
            class="token"
            class:to-bid={token.toBid}
            class:passed={token.passed}
            class:high={token.high}
            aria-label="{gameSession.getPlayerName(token.playerId)} {bidText(token)}"
            {@attach gameSession.motion.target(tokenKey(token.playerId))}
        >
            <span
                class="chip-slot"
                {@attach gameSession.motion.target(tokenChipKey(token.playerId))}
                ><SeatChip playerId={token.playerId} size={compact ? 24 : 28} /></span
            >
            <span class="text" aria-hidden="true">
                {#if !compact}
                    <span class="name">{gameSession.getPlayerName(token.playerId)}</span>
                {/if}
                <span class="bid">{bidText(token)}</span>
            </span>
        </li>
    {/each}
</ul>

<style>
    .tokens {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 10px;
        align-items: center;
        min-width: 0;
        margin: 0;
        padding: 0;
        list-style: none;
    }

    .token {
        display: flex;
        gap: 5px;
        align-items: center;
        min-width: 0;
    }

    .text {
        display: flex;
        flex-direction: column;
        min-width: 0;
        line-height: 1.1;
    }

    .name {
        max-width: 7em;
        overflow: hidden;
        font-size: 11.5px;
        font-weight: 700;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .bid {
        font-size: 14px;
        font-weight: 800;
    }

    .to-bid :global(.chip) {
        box-shadow:
            0 0 0 2px var(--sp-panel),
            0 0 0 4.5px var(--sp-gold);
    }

    .chip-slot {
        display: flex;
    }

    .passed :global(.chip) {
        border: 1.5px solid var(--sp-button-off-edge);
        background: var(--sp-button-off) !important;
        color: var(--sp-muted) !important;
    }

    .passed .bid {
        color: var(--sp-muted);
        font-size: 12px;
        font-weight: 600;
    }

    .high .bid {
        text-decoration: underline;
        text-underline-offset: 3px;
    }

    /* On a phone, in the band's second line: circle and bid only, in the band's own text colour. */
    .compact {
        gap: 4px 8px;
    }

    .compact .bid,
    .compact .passed .bid {
        color: inherit;
        font-size: 13px;
    }
</style>
