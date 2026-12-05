<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'
    import BullMarketCardMark from './BullMarketCardMark.svelte'
    import SeatChip from './SeatChip.svelte'
    import ShareCertificate from './ShareCertificate.svelte'

    const gameSession = getGameSession()
    const motion = gameSession.motion
</script>

<!-- Contract, Animation transients: what travels over the table while a change plays, each piece
     drawn centred on its spot and moved by the state-change animator. It takes no press and says
     nothing to assistive technology, as the table it lands on says it. -->
<div class="motion-layer" aria-hidden="true" {@attach motion.attachLayer}>
    {#each motion.flyers as flyer (flyer.key)}
        <div
            class="flyer {flyer.kind}"
            style:transform={`translate(${flyer.at.x}px, ${flyer.at.y}px) translate(-50%, -50%)`}
            style:opacity="0"
            {@attach motion.target(flyer.key)}
        >
            {#if flyer.kind === 'figure'}
                {flyer.text}
            {:else if flyer.kind === 'cube'}
                <span
                    class="cube"
                    style:width="{flyer.size}px"
                    style:height="{flyer.size}px"
                    style:background={RAILROAD_STYLE[flyer.railroadId].fill}
                ></span>
            {:else if flyer.kind === 'share'}
                <ShareCertificate
                    railroadId={flyer.railroadId}
                    president={flyer.president}
                    flying
                />
            {:else if flyer.kind === 'chip'}
                <SeatChip playerId={flyer.playerId} size={flyer.size} />
            {:else}
                <BullMarketCardMark width={18} />
            {/if}
        </div>
    {/each}
</div>

<style>
    .motion-layer {
        position: fixed;
        z-index: 40;
        inset: 0;
        pointer-events: none;
    }

    .flyer {
        position: absolute;
        top: 0;
        left: 0;
        display: flex;
        white-space: nowrap;
        will-change: transform, opacity;
    }

    .figure {
        padding: 1px 7px;
        border: 1.5px solid var(--sp-ink);
        border-radius: 999px;
        background: var(--sp-panel);
        color: var(--sp-ink);
        font-size: 14px;
        font-weight: 800;
    }

    .cube {
        display: block;
        border: 1.3px solid var(--sp-cube-edge);
        border-radius: 2px;
    }
</style>
