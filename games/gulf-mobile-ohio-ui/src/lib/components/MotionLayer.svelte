<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { COLOUR_STYLE } from '$lib/utils/style.js'

    const gameSession = getGameSession()
    const motion = gameSession.motion
</script>

<!-- Contract, Animation transients (Colorado Midland's MotionLayer): what travels over the table
     while a change plays, each piece drawn centred on its spot and moved by the state-change
     animator. It takes no press and says nothing to assistive technology, as the table it lands on
     says it. -->
<div class="motion-layer" aria-hidden="true" {@attach motion.attachLayer}>
    {#each motion.flyers as flyer (flyer.key)}
        <div
            class="flyer {flyer.kind}"
            style:transform={`translate(${flyer.at.x}px, ${flyer.at.y}px) translate(-50%, -50%)`}
            style:opacity="0"
            style:background={flyer.kind === 'cube' ? COLOUR_STYLE[flyer.colour].fill : undefined}
            style:width={flyer.kind === 'ring' ? `${flyer.size}px` : undefined}
            style:height={flyer.kind === 'ring' ? `${flyer.size}px` : undefined}
            {@attach motion.target(flyer.key)}
        >
            {#if flyer.kind === 'figure'}{flyer.text}{/if}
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
        white-space: nowrap;
        will-change: transform, opacity;
    }

    /* A figure: "+2" for VP, "+$5" for cash. */
    .figure {
        padding: 1px 7px;
        border: 1.5px solid var(--gmo-ink);
        border-radius: 999px;
        background: var(--gmo-panel);
        color: var(--gmo-ink);
        font-size: 14px;
        font-weight: 800;
    }

    /* A cube in its colour, as the status block draws one. */
    .cube {
        width: 12px;
        height: 12px;
        box-sizing: border-box;
        border: 1px solid var(--gmo-ink);
        border-radius: 2px;
    }

    /* The bidder's gold ring, as the auction's token wears it. */
    .ring {
        border-radius: 50%;
        box-shadow:
            0 0 0 2px var(--gmo-panel),
            0 0 0 4.5px var(--gmo-gold);
    }

    /* The sale marker: its space's ink fill. */
    .marker {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        background: var(--gmo-ink);
    }
</style>
