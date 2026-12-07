<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'
    import RanchIcon from './RanchIcon.svelte'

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
            data-kind={flyer.kind}
            style:transform={`translate(${flyer.at.x}px, ${flyer.at.y}px) translate(-50%, -50%)`}
            style:opacity="0"
            style:--rr={flyer.kind === 'share' ? RAILROAD_STYLE[flyer.railroadId].fill : undefined}
            style:color={flyer.kind === 'share' ? RAILROAD_STYLE[flyer.railroadId].text : undefined}
            {@attach motion.target(flyer.key)}
        >
            {#if flyer.kind === 'figure'}
                {flyer.text}
            {:else if flyer.kind === 'share'}
                {RAILROAD_STYLE[flyer.railroadId].short}
            {:else}
                <RanchIcon size={22} />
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
        white-space: nowrap;
        will-change: transform, opacity;
    }

    .figure {
        padding: 1px 7px;
        border: 1.5px solid var(--tp-ink);
        border-radius: 999px;
        background: var(--tp-panel);
        color: var(--tp-ink);
        font-size: 14px;
        font-weight: 800;
    }

    .share {
        padding: 3px 9px;
        border: 1.5px solid var(--tp-cube-edge);
        border-radius: 5px;
        background: var(--rr);
        font-size: 13px;
        font-weight: 800;
    }

    .ranch {
        display: flex;
    }
</style>
